#!/usr/bin/env python3
"""BOOT vs NO-BOOT — does loading the multitude/house split the social facets and lift n_eff?
Compares two sealed raws on: satirist×humorist r (the r=0.80 twins), philosopher×private r (key-location
axis), n_eff (panel independence), and Krippendorff α per facet. $0.
usage: run_boot_compare.py <no-boot.tsv> <boot.tsv>"""
import os, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, krippendorff
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
F=["philosopher","poet","satirist","humorist","private"]
def load(fn):
    rows=[]
    for ln in (DEEP/fn).read_bytes().decode("utf-8","replace").replace("\r","").split("\n"):
        c=ln.split("\t")
        if len(c)<3: continue
        m=re.search(r'\{[^{}]*\}',c[-1])
        if not m: continue
        try: o=json.loads(m.group(0))
        except: continue
        if all(f in o for f in F): rows.append((c[0],c[1],[float(o[f]) for f in F]))
    return rows
def analyze(rows,label):
    X=np.array([r[2] for r in rows]); judges=sorted({r[1] for r in rows}); items=sorted({r[0] for r in rows})
    C=np.corrcoef(X.T)
    sh=C[F.index("satirist"),F.index("humorist")]
    pp=C[F.index("philosopher"),F.index("private")]
    # alpha per facet
    alphas={}
    for f in F:
        M=np.full((len(judges),len(items)),np.nan)
        for tid,jn,v in rows: M[judges.index(jn),items.index(tid)]=v[F.index(f)]
        try: alphas[f]=krippendorff.alpha(reliability_data=M,level_of_measurement="interval")
        except Exception: alphas[f]=float("nan")
    # n_eff
    J={j:{r[0]:r[2] for r in rows if r[1]==j} for j in judges}
    common=sorted(set.intersection(*[set(J[j]) for j in judges])) if len(judges)>1 else []
    neff=float("nan")
    if len(common)>=3:
        vecs={j:np.array([J[j][t] for t in common]).flatten() for j in judges}
        cors=[np.corrcoef(vecs[a],vecs[b])[0,1] for i,a in enumerate(judges) for b in judges[i+1:]]
        phibar=float(np.nanmean(cors)); N=len(judges); neff=N/(1+(N-1)*phibar)
    return dict(label=label,n=len(rows),sh=sh,pp=pp,alphas=alphas,neff=neff,mean_a=float(np.nanmean(list(alphas.values()))))
A=analyze(load(sys.argv[1]),"no-boot"); B=analyze(load(sys.argv[2]),"boot")
print(f"{'metric':<26}{'no-boot':>10}{'boot':>10}   prediction")
print(f"{'satirist×humorist r':<26}{A['sh']:>10.2f}{B['sh']:>10.2f}   boot LOWER (splits twins)")
print(f"{'philosopher×private r':<26}{A['pp']:>10.2f}{B['pp']:>10.2f}   key-location axis (stable?)")
print(f"{'n_eff':<26}{A['neff']:>10.2f}{B['neff']:>10.2f}   boot HIGHER (more voices)")
print(f"{'mean α':<26}{A['mean_a']:>10.3f}{B['mean_a']:>10.3f}")
print("\nper-facet α:")
for f in F: print(f"  {f:<12}{A['alphas'][f]:>10.3f}{B['alphas'][f]:>10.3f}")
print(f"\n(no-boot n={A['n']}, boot n={B['n']})")
