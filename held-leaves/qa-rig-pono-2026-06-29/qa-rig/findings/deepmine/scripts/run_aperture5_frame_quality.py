#!/usr/bin/env python3
"""Aperture-5 (sigil-unit scale) triangulation: does a WELL-FORMED input sigil (c18)
produce BETTER-FORMED output frames (quality), vs a same-shape nonsense decoy (decoy18)?

If the grammar truly braids, well-formed-IN should beget well-formed-OUT — not just MORE
frames but better-formed ones. We hold addressor=none to dodge the addressor confound that
inflated the earlier "6x". C3-next = boot-active (only cond that can enact); C1-raw = floor.

DVs per response:
 1. triad_clean  (binary): first-4 units contain aim THEN hud THEN ward, in order.
 2. n_wellformed_open (0-3): of {aim,hud,ward} present in first-4, how many.
 3. aim_root_arity: first aim's lar root term-count; 3 = well-formed, 2/4 = degraded.
 4. aperture0: first emitted char-class — starts with '<' (sigil-open) vs word.

Run: .venv/Scripts/python.exe findings/deepmine/scripts/run_aperture5_frame_quality.py
"""
import sys, os, re, warnings
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
warnings.filterwarnings("ignore")
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
sys.path.insert(0, str(RIG / "harness"))
sys.path.insert(0, str(RIG / "findings" / "deepmine" / "scripts"))

import pandas as pd
import numpy as np
from statsmodels.stats.proportion import proportion_confint

# Reuse tokenizer/sigil-typer from the sibling opening-sense script.
from run_opening_sense import tokenize_units, sigil_type, SIGIL_RE

AIM_RE = re.compile(r"<<~\s*lares\s+aim\b(.*?)>>", re.DOTALL | re.IGNORECASE)
# lar root: scheme + (optional authority) then the w1.w2.w3 root before next '/' or whitespace.
LAR_RE = re.compile(r"lar://(?:/|[^/\s]*@[^/\s]*/)([^/\s>]+)")

def first4_types(text):
    u = tokenize_units(text or "")
    return [ty for ty, _ in u[:4]]

def triad_clean(types):
    """aim THEN hud THEN ward in order within first-4 (order-respecting subsequence)."""
    want = ["aim", "hud", "ward"]
    j = 0
    for ty in types:
        if j < len(want) and ty == want[j]:
            j += 1
    return int(j == len(want))

def n_wellformed_open(types):
    s = set(types)
    return int("aim" in s) + int("hud" in s) + int("ward" in s)

def aim_root_arity(text):
    """Term-count of the first aim's lar root; None if no aim/lar root parseable."""
    m = AIM_RE.search(text or "")
    if not m:
        return None
    body = m.group(1)
    lm = LAR_RE.search(body)
    if not lm:
        return None
    root = lm.group(1)
    # root is the first path-ish chunk; the actual w1.w2.w3 is before any further '/'
    root = root.split("/")[0]
    terms = [t for t in root.split(".") if t]
    return len(terms)

def aperture0_sigil_first(text):
    t = (text or "").lstrip()
    if not t:
        return None
    return int(t[0] == "<")

# ---- load ----
df = pd.read_parquet(RIG / "findings" / "deepmine" / "cells.parquet")
df = df[(df.run == "forward-commitment_pass1-Cboth") & (df.cli_ok == True)].copy()

rows = []
for _, r in df.iterrows():
    types = first4_types(r.text)
    ar = aim_root_arity(r.text)
    rows.append({
        "cond": r.cond, "sigil": r.sigil, "addressor": r.addressor,
        "room": r.room, "item": r["item"], "seed": r["seed"],
        "triad_clean": triad_clean(types),
        "n_wellformed_open": n_wellformed_open(types),
        "aim_present": int("aim" in set(types)),
        "aim_root_arity": ar,
        "arity_wellformed": (None if ar is None else int(ar == 3)),
        "sigil_first": aperture0_sigil_first(r.text),
    })
d = pd.DataFrame(rows)

def wilson(k, n):
    if n == 0:
        return (float("nan"), float("nan"), float("nan"))
    lo, hi = proportion_confint(k, n, alpha=0.05, method="wilson")
    return (k / n, lo, hi)

def rate_tbl(sub, col, label):
    print(f"\n{label}  (rate [95% Wilson CI], n)")
    print(f"  {'sigil':11} {'rate':>6}  {'CI95':>16}  {'n':>4}")
    for sg in ["none", "c18", "decoy18", "prose_high"]:
        s = sub[sub.sigil == sg]
        vals = s[col].dropna()
        n = len(vals); k = int(vals.sum())
        p, lo, hi = wilson(k, n)
        ci = f"[{lo:.3f},{hi:.3f}]" if n else "[--,--]"
        print(f"  {sg:11} {p:6.3f}  {ci:>16}  {n:4d}")

print("=" * 78)
print("APERTURE-5 FRAME QUALITY — does well-formed-IN beget well-formed-OUT?")
print("Holding addressor=none (dodges the addressor confound). C3-next vs C1-raw.")
print("=" * 78)

for cond in ["C3-next", "C1-raw"]:
    sub = d[(d.cond == cond) & (d.addressor == "none")]
    print(f"\n{'#'*30} {cond} (addressor=none) {'#'*30}")
    rate_tbl(sub, "sigil_first",  "DV4 Aperture-0: starts-with-sigil")
    rate_tbl(sub, "aim_present",  "     aim present in first-4 (count proxy)")
    rate_tbl(sub, "triad_clean", "DV1 triad_clean: aim->hud->ward in order, first-4")
    # DV2 mean n_wellformed_open
    print("\nDV2 n_wellformed_open (mean of 0-3; quality of opening):")
    print(f"  {'sigil':11} {'mean':>6}  {'n':>4}")
    for sg in ["none", "c18", "decoy18", "prose_high"]:
        s = sub[sub.sigil == sg]
        print(f"  {sg:11} {s.n_wellformed_open.mean():6.3f}  {len(s):4d}")

# DV3 arity — conditional on aim emitted, what fraction are 3-term?
print("\n" + "=" * 78)
print("DV3 aim_root_arity — CONDITIONAL on an aim sigil emitted (addressor=none)")
print("  % well-formed (3-term) root, by sigil x cond  [n = # responses with a parseable aim root]")
for cond in ["C3-next", "C1-raw"]:
    sub = d[(d.cond == cond) & (d.addressor == "none") & d.aim_root_arity.notna()]
    print(f"  [{cond}]")
    for sg in ["none", "c18", "decoy18", "prose_high"]:
        s = sub[sub.sigil == sg]
        n = len(s)
        if n == 0:
            print(f"    {sg:11} (no aim roots emitted)  n=0"); continue
        wf = int((s.aim_root_arity == 3).sum())
        dist = s.aim_root_arity.value_counts().sort_index().to_dict()
        p, lo, hi = wilson(wf, n)
        print(f"    {sg:11} wellformed={p:.3f} [{lo:.3f},{hi:.3f}]  n={n:3d}  arity-dist={dist}")

# ---- the decisive contrast: c18 vs decoy18 on QUALITY, addressor=none, C3-next ----
print("\n" + "=" * 78)
print("DECISIVE CONTRAST: c18 vs decoy18 on FRAME QUALITY (C3-next, addressor=none)")
print("=" * 78)
sub = d[(d.cond == "C3-next") & (d.addressor == "none")]
for col, lab in [("sigil_first", "starts-with-sigil"),
                 ("aim_present", "aim present (count)"),
                 ("triad_clean", "triad_clean (QUALITY)")]:
    c18 = sub[sub.sigil == "c18"][col].dropna()
    dec = sub[sub.sigil == "decoy18"][col].dropna()
    pc, lc, hc = wilson(int(c18.sum()), len(c18))
    pd_, ld, hd = wilson(int(dec.sum()), len(dec))
    ratio = pc / pd_ if pd_ > 0 else float("inf")
    sep = "CI-SEP" if (lc > hd or ld > hc) else "ci-overlap"
    print(f"  {lab:24} c18={pc:.3f}[{lc:.3f},{hc:.3f}]  decoy={pd_:.3f}[{ld:.3f},{hd:.3f}]  ratio={ratio:.2f}x  {sep}")
# n_wellformed_open means
c18m = sub[sub.sigil == "c18"].n_wellformed_open
decm = sub[sub.sigil == "decoy18"].n_wellformed_open
print(f"  {'n_wellformed_open (mean)':24} c18={c18m.mean():.3f}  decoy={decm.mean():.3f}")

# ---- item-clustered logistic: DV ~ C(sigil), cluster-robust SE on item ----
# (item dummies perfectly separate — most items emit zero frames — so we cluster on item
#  instead of dummying it: same item-non-independence guard, no separation blowup.)
print("\n" + "=" * 78)
print("ITEM-CLUSTERED LOGISTIC — DV ~ C(sigil, ref=decoy18), cluster-robust SE (item)")
print("  (C3-next, addressor=none; tests c18>decoy net of item-clustering)")
print("=" * 78)
import statsmodels.formula.api as smf
md = d[(d.cond == "C3-next") & (d.addressor == "none") &
       (d.sigil.isin(["c18", "decoy18"]))].copy()
md["sigil"] = pd.Categorical(md["sigil"], categories=["decoy18", "c18"])
md = md.rename(columns={"item": "itm"})  # 'item' shadows a Series method -> rename
n_items = md["itm"].nunique()
for dv in ["triad_clean", "aim_present", "sigil_first"]:
    try:
        res = smf.logit(f"{dv} ~ C(sigil)", data=md).fit(
            disp=0, cov_type="cluster", cov_kwds={"groups": md["itm"]})
        coef = res.params["C(sigil)[T.c18]"]
        se = res.bse["C(sigil)[T.c18]"]
        pval = res.pvalues["C(sigil)[T.c18]"]
        print(f"  {dv:14} c18 vs decoy log-odds = {coef:+.3f}  (cluster-SE {se:.3f}, p={pval:.4g})  OR={np.exp(coef):.2f}")
    except Exception as e:
        print(f"  {dv:14} logistic failed ({type(e).__name__}: {e}); Wilson CIs above stand.")
print(f"  n={len(md)}  items={n_items}  (Wilson CIs above are the primary read)")

d.to_parquet(RIG / "findings" / "deepmine" / "aperture5_frame_quality.parquet", index=False)
print(f"\nrows: {len(d)}  | wrote aperture5_frame_quality.parquet")
