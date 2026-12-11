#!/usr/bin/env python3
"""SYAD RATER α (CQ1 gate). Reads _rater_raw.tsv; keeps ONLY the clean 4-judge labels (filters any
zombie-loop contamination); parses facet profiles; computes Krippendorff α (interval) per facet,
n_eff (panel-correlation ceiling), CQ2 (co-occurrence), and the PANCER (Mal-2) + exotic profiles. $0.
"""
import sys, os, re, json
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
import krippendorff
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
FACETS=["philosopher","poet","satirist","humorist","private"]
KEEP={"gpt5.4","gpt4.1","opus4.6","haiku4.5"}   # the clean 4-judge labels; drops zombie labels
rows=[]
# binary read + global \r strip: the manifest CRLF left a mid-row \r that universal-newline mode
# otherwise splits the line at, orphaning the text_id. Read bytes, kill \r, split on \n only.
TSV=sys.argv[1] if len(sys.argv)>1 else "_rater_raw.tsv"
_data=open(DEEP/TSV,"rb").read().decode("utf-8","replace").replace("\r","")
for ln in _data.split("\n"):
    p=[x.strip() for x in ln.split("\t")]
    if len(p)<3 or p[1] not in KEEP or not p[2]: continue
    try:
        o=json.loads(p[2])
        if all(f in o for f in FACETS): rows.append(dict(text_id=p[0],judge=p[1],**{f:float(o[f]) for f in FACETS}))
    except Exception: continue
R=pd.DataFrame(rows)
print(f"clean profiles: {len(R)} | judges: {sorted(R.judge.unique())} | items: {R.text_id.nunique()}")
if R.empty: sys.exit("no clean rows yet")

judges=sorted(R.judge.unique()); items=sorted(R.text_id.unique())
print(f"\n=== Krippendorff α per facet (interval; CQ1 gate ≥.80) ===")
alphas={}
for f in FACETS:
    M=np.full((len(judges),len(items)),np.nan)
    for _,r in R.iterrows():
        M[judges.index(r.judge),items.index(r.text_id)]=r[f]
    try: a=krippendorff.alpha(reliability_data=M,level_of_measurement="interval")
    except Exception as e: a=float("nan")
    alphas[f]=a
    gate="✓reliable" if a>=.80 else ("~tentative" if a>=.667 else "✗unusable")
    print(f"  {f:<12} α={a:+.3f}  {gate}")
mean_a=np.nanmean(list(alphas.values()))
print(f"  MEAN α across facets = {mean_a:+.3f}")

# n_eff from mean pairwise inter-judge correlation (the panel-independence ceiling)
print(f"\n=== n_eff (panel independence) ===")
piv=R.pivot_table(index="text_id",columns="judge",values=FACETS)
# stack each judge's 5-facet vector per item, correlate judge-pairs across (item×facet)
J={j: R[R.judge==j].set_index("text_id")[FACETS] for j in judges}
common=set.intersection(*[set(J[j].index) for j in judges]) if judges else set()
common=sorted(common)
if len(common)>=3 and len(judges)>=2:
    vecs={j: J[j].loc[common].values.flatten() for j in judges}
    cors=[np.corrcoef(vecs[a],vecs[b])[0,1] for i,a in enumerate(judges) for b in judges[i+1:]]
    phibar=np.nanmean(cors); N=len(judges)
    neff=N/(1+(N-1)*phibar) if phibar>-1 else N
    print(f"  judges N={N} | mean pairwise corr φ̄={phibar:.3f} | n_eff≈{neff:.2f} (vs nominal {N})")
else:
    print("  (too few common items for n_eff yet)")

# CQ2 — do facets co-occur? (any item scoring ≥12 on ≥2 facets, mean across judges)
mean_prof=R.groupby("text_id")[FACETS].mean()
co=(mean_prof>=12).sum(axis=1)
print(f"\n=== CQ2 (facets co-occur?) === items with ≥2 facets ≥12: {(co>=2).sum()}/{len(mean_prof)}  -> {'YES' if (co>=2).sum() else 'no'}")

# PANCER (Mal-2) + exotic profiles
print(f"\n=== PANCER (Mal-2 source) + exotic — mean facet profile across judges ===")
for tid in mean_prof.index:
    if tid.startswith("pancer") or tid.startswith("exotic"):
        v=mean_prof.loc[tid]; print(f"  {tid:22} " + " ".join(f"{f[:4]}={v[f]:4.1f}" for f in FACETS))
print("\nNOTE: pilot — 4 Copilot judges (2 GPT non-Claude + 2 Claude); MiniLM method retired, this tests the CONSTRUCT.")
