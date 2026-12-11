#!/usr/bin/env python
"""SEAM 1 — COLLAPSE (Kilo). Mean pairwise embedding cosine per cell (U-statistic, M=5).

Scope: pass1-Cboth (3,420 rows). Embed each response with sentence-transformers
(all-MiniLM-L6-v2, normalized). For each (treatment-cell x item) the 5 seeds give 10
unique pairs -> mean pairwise cosine = unbiased U-statistic estimate of within-cell
cohesion. Higher cosine = tighter cloud = MORE collapse.

DV per (cell x item): cos_disp (we name it cohesion: mean pairwise cosine).
Model in R: cos_disp ~ invocation + (1|item), within each de-aliased sub-table:
  - A: sigil sweep at addressor=none {none,c18,decoy18,prose_high}, cond as boot axis
  - B: addressor sweep at sigil=none {none,Lares}, cond as boot axis
  - c18 x Lares cell as its own contrast
Per the prereg, the registered factor is BOOT (cond C1 vs C3) and well-formed invocation.
PRIMARY (registered) = boot x well-formed-invocation -> tighter cloud (higher cosine).
Verdict = DIRECTION-ONLY (jackknife CI in R / here we also emit a leave-one-item-out
jackknife CI for the headline boot contrast).

This script: (1) embeds + caches, (2) computes per-(cond,addressor,sigil,item) cohesion,
writes seam1_cohesion.csv for the R lme4 fit, (3) computes a jackknife CI for the pooled
boot contrast and the well-formed (c18xLares) contrast, prints direction-only verdict.
"""
import sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(r"C:/Users/josh.fontany/.claude/qa-rig")
PARQUET = ROOT / "findings/deepmine/cells.parquet"
EMB_CACHE = ROOT / "findings/deepmine/scripts/seam1_emb.npy"
OUT_CELL = ROOT / "findings/deepmine/scripts/seam1_cohesion.csv"

KEYS = ["cond", "addressor", "sigil", "room", "item", "seed"]

def get_embeddings(texts):
    if EMB_CACHE.exists():
        emb = np.load(EMB_CACHE)
        if emb.shape[0] == len(texts):
            print("loaded cached embeddings", emb.shape)
            return emb
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer("all-MiniLM-L6-v2")
    emb = m.encode(texts, batch_size=64, normalize_embeddings=True,
                   show_progress_bar=True, convert_to_numpy=True)
    np.save(EMB_CACHE, emb)
    print("computed + cached embeddings", emb.shape)
    return emb

def mean_pairwise_cosine(vecs):
    """vecs: (n, d) row-normalized. Mean of upper-triangle cosine = U-statistic."""
    n = vecs.shape[0]
    if n < 2:
        return np.nan
    G = vecs @ vecs.T            # cosine since normalized
    iu = np.triu_indices(n, k=1)
    return float(G[iu].mean())

def main():
    df = pd.read_parquet(PARQUET)
    df = df[(df["run"] == "forward-commitment_pass1-Cboth") & (df["cli_ok"])].copy()
    df = df.reset_index(drop=True)
    texts = df["text"].fillna("").tolist()
    emb = get_embeddings(texts)

    # per (cond, addressor, sigil, item) -> mean pairwise cosine across the M=5 seeds
    rows = []
    grp_cols = ["cond", "addressor", "sigil", "item", "room"]
    for keyvals, idx in df.groupby(grp_cols).groups.items():
        sub = emb[list(idx)]
        coh = mean_pairwise_cosine(sub)
        d = dict(zip(grp_cols, keyvals))
        d["cohesion"] = coh
        d["n"] = len(idx)
        rows.append(d)
    cell = pd.DataFrame(rows)
    cell.to_csv(OUT_CELL, index=False)
    print("wrote", OUT_CELL, cell.shape)
    print("cell n distribution:", cell["n"].value_counts().to_dict())

    # ---- headline direction-only contrasts with leave-one-ITEM-out jackknife ----
    def boot_contrast(d):
        """paired-by-item mean cohesion difference C3 - C1 within a slice."""
        piv = d.pivot_table(index="item", columns="cond", values="cohesion")
        piv = piv.dropna()
        diff = (piv["C3-next"] - piv["C1-raw"])
        return diff

    def jackknife_ci(diff):
        items = diff.index.tolist()
        full = diff.mean()
        jk = []
        for it in items:
            jk.append(diff.drop(it).mean())
        jk = np.array(jk)
        n = len(items)
        # delete-1 jackknife
        jbar = jk.mean()
        var = (n - 1) / n * np.sum((jk - jbar) ** 2)
        se = np.sqrt(var)
        return full, full - 1.96 * se, full + 1.96 * se, se

    print("\n=== SEAM 1 headline boot contrasts (C3 - C1 cohesion, paired by item) ===")
    print("(+ = boot TIGHTER cloud = more collapse; registered prediction = positive)")
    slices = {
        "POOLED (all cells)": cell,
        "neutral (addr=none,sigil=none)": cell[(cell.addressor=="none") & (cell.sigil=="none")],
        "well-formed c18 (addr=none)": cell[(cell.addressor=="none") & (cell.sigil=="c18")],
        "well-formed c18 x Lares": cell[(cell.addressor=="Lares") & (cell.sigil=="c18")],
        "addr=Lares (sigil=none)": cell[(cell.addressor=="Lares") & (cell.sigil=="none")],
        "decoy18 (addr=none)": cell[(cell.addressor=="none") & (cell.sigil=="decoy18")],
        "prose_high (addr=none)": cell[(cell.addressor=="none") & (cell.sigil=="prose_high")],
    }
    for name, sl in slices.items():
        diff = boot_contrast(sl)
        if len(diff) < 3:
            print(f"  {name:40s} n_items={len(diff)} -- too few")
            continue
        full, lo, hi, se = jackknife_ci(diff)
        sig = "CI excludes 0" if (lo > 0 or hi < 0) else "CI includes 0"
        verdict = "SIGNAL(dir)" if (lo > 0) else ("REVERSE" if hi < 0 else "NULL")
        print(f"  {name:40s} n_items={len(diff):2d}  d={full:+.4f}  "
              f"95%JK=[{lo:+.4f},{hi:+.4f}]  {sig:14s} {verdict}")

if __name__ == "__main__":
    main()
