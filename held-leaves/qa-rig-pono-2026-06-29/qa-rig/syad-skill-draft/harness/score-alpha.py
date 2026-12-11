#!/usr/bin/env python3
"""score-alpha — minimal reliability scorer for the Syad harness.
Reads a raw tsv of  text_id <TAB> judge <TAB> json-profile  lines; prints Krippendorff alpha (interval)
per facet, mean alpha, and n_eff (effective independent votes via mean pairwise correlation).
Needs numpy + krippendorff (the deep-mine .venv has them). usage: score-alpha.py <raw.tsv>"""
import sys, json, re
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, krippendorff
F=["philosopher","poet","satirist","humorist","private"]
data=open(sys.argv[1],"rb").read().decode("utf-8","replace").replace("\r","")
rows=[]
for ln in data.split("\n"):
    p=ln.split("\t")
    if len(p)<3: continue
    m=re.search(r'\{[^{}]*\}',p[-1])
    if not m: continue
    try: o=json.loads(m.group(0))
    except: continue
    if all(f in o for f in F): rows.append((p[0],p[1],{f:float(o[f]) for f in F}))
judges=sorted({r[1] for r in rows}); items=sorted({r[0] for r in rows})
print(f"profiles: {len(rows)} | judges: {judges} | items: {len(items)}")
alphas=[]
for f in F:
    M=np.full((len(judges),len(items)),np.nan)
    for tid,jn,o in rows: M[judges.index(jn),items.index(tid)]=o[f]
    try: a=krippendorff.alpha(reliability_data=M,level_of_measurement="interval")
    except Exception: a=float("nan")
    alphas.append(a)
    gate="reliable" if a>=.80 else ("tentative" if a>=.667 else "unusable")
    print(f"  {f:<12} alpha={a:+.3f}  {gate}")
print(f"  MEAN alpha = {np.nanmean(alphas):+.3f}")
# n_eff
J={j:{r[0]:r[2] for r in rows if r[1]==j} for j in judges}
common=sorted(set.intersection(*[set(J[j]) for j in judges])) if judges else []
if len(common)>=3 and len(judges)>=2:
    vecs={j:np.array([[J[j][t][f] for f in F] for t in common]).flatten() for j in judges}
    cors=[np.corrcoef(vecs[a],vecs[b])[0,1] for i,a in enumerate(judges) for b in judges[i+1:]]
    phibar=float(np.nanmean(cors)); N=len(judges)
    print(f"  n_eff = {N/(1+(N-1)*phibar):.2f}  (N={N}, mean pairwise corr {phibar:.3f})")
