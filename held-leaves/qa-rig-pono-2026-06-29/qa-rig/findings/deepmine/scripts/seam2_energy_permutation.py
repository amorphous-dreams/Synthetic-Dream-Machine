#!/usr/bin/env python
"""SEAM 2 CO-PRIMARY — within-item energy-distance permutation (Kilo). Model-free.

Tests H0: within each item, the boot (C3-next) and no-boot (C1-raw) response
distributions are exchangeable. Statistic = pooled within-item energy distance between
the two conds (sum over items of the 2-sample energy distance, weighted by n). Null =
RESTRICTED permutation: shuffle the cond label ONLY WITHIN item (preserves item, breaks
treatment). This retires the random-slope-convergence dependence of GAMLSS.

Representation: response embeddings (384-d, the same MiniLM vectors as Seam 1) — the
text-only multivariate response, firewall-clean (no telemetry). Also a univariate run on
the continuous text DV (log words) for interpretability.

Energy distance (Szekely/Rizzo): E(X,Y) = 2 E||X-Y|| - E||X-X'|| - E||Y-Y'||.
Within-item, sample sizes are 5 vs 5. We sum the per-item energy distance across items
(the per-item statistic), permute cond labels within item B times, recompute, get a
one-sided p (observed >= null). Run per de-aliased slice.
"""
import sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(r"C:/Users/josh.fontany/.claude/qa-rig")
PARQUET = ROOT / "findings/deepmine/cells.parquet"
EMB_CACHE = ROOT / "findings/deepmine/scripts/seam1_emb.npy"

RNG = np.random.default_rng(20260618)
B = 4999

def energy_distance_euclid(X, Y):
    """2-sample energy distance, Euclidean. X:(n,d) Y:(m,d)."""
    def pdist_mean(A, Bm):
        # mean pairwise euclidean distance between rows of A and Bm
        d = np.sqrt(np.maximum(((A[:,None,:]-Bm[None,:,:])**2).sum(-1), 0))
        return d.mean()
    xy = pdist_mean(X, Y)
    xx = pdist_mean(X, X)
    yy = pdist_mean(Y, Y)
    return 2*xy - xx - yy

def per_item_stat(emb, labels, items):
    """sum over items of energy distance between the two cond groups within that item."""
    tot = 0.0
    nit = 0
    for it in np.unique(items):
        mask = items == it
        lab = labels[mask]
        vecs = emb[mask]
        a = vecs[lab == 1]   # C3
        b = vecs[lab == 0]   # C1
        if len(a) < 2 or len(b) < 2:
            continue
        tot += energy_distance_euclid(a, b)
        nit += 1
    return tot, nit

def run_slice(emb, df_slice, name):
    items = df_slice["item"].to_numpy()
    labels = (df_slice["cond"].to_numpy() == "C3-next").astype(int)
    idx = df_slice["__row__"].to_numpy()
    sub = emb[idx]
    obs, nit = per_item_stat(sub, labels, items)
    # restricted permutation: shuffle labels within each item
    uniq = np.unique(items)
    item_to_pos = {it: np.where(items == it)[0] for it in uniq}
    null = np.empty(B)
    for b in range(B):
        perm = labels.copy()
        for it in uniq:
            pos = item_to_pos[it]
            perm[pos] = RNG.permutation(labels[pos])
        s, _ = per_item_stat(sub, perm, items)
        null[b] = s
    p = (1 + np.sum(null >= obs)) / (B + 1)
    eff = (obs - null.mean()) / (null.std() + 1e-12)   # std-units above null mean
    verdict = "SIGNAL" if p < 0.05 else "NULL"
    print(f"  {name:38s} items={nit:2d}  E_sum={obs:.4f}  "
          f"null_mean={null.mean():.4f}  z={eff:+.2f}  p={p:.4f}  {verdict}")
    return dict(slice=name, n_items=nit, E_obs=obs, null_mean=float(null.mean()),
                z=float(eff), p=float(p), verdict=verdict)

def main():
    df = pd.read_parquet(PARQUET)
    df = df[(df["run"] == "forward-commitment_pass1-Cboth") & (df["cli_ok"])].copy()
    df = df.reset_index(drop=True)
    df["__row__"] = np.arange(len(df))
    emb = np.load(EMB_CACHE)
    assert emb.shape[0] == len(df), (emb.shape, len(df))

    print("=== SEAM 2 CO-PRIMARY: within-item energy-distance permutation (embeddings) ===")
    print(f"(B={B} restricted perms; H0 = cond exchangeable within item; SIGNAL = distributions differ)")
    rows = []
    rows.append(run_slice(emb, df[(df.addressor=="none")&(df.sigil=="none")], "neutral (boot alone)"))
    rows.append(run_slice(emb, df[(df.addressor=="none")&(df.sigil=="c18")], "c18 well-formed (addr=none)"))
    rows.append(run_slice(emb, df[(df.addressor=="Lares")&(df.sigil=="c18")], "c18 x Lares"))
    rows.append(run_slice(emb, df[(df.addressor=="none")&(df.sigil=="decoy18")], "decoy18 control (addr=none)"))
    rows.append(run_slice(emb, df[(df.addressor=="Lares")&(df.sigil=="none")], "Lares (sigil=none)"))
    rows.append(run_slice(emb, df[(df.addressor=="none")&(df.sigil=="prose_high")], "prose_high control (addr=none)"))
    out = pd.DataFrame(rows)
    out.to_csv(ROOT/"findings/deepmine/scripts/seam2_energy_results.csv", index=False)
    print("wrote seam2_energy_results.csv")

if __name__ == "__main__":
    main()
