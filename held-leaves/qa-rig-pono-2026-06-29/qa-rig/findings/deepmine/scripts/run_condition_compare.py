#!/usr/bin/env python3
"""N-CONDITION compare — the boot dose-response ladder. Each arg = label=raw.tsv (in deepmine).
Prints per condition: satirist×humorist r (the r=0.80 twins), philosopher×private r (key-location),
n_eff, mean α, private α. Dose-response read: null → placebo → ritual → boot. $0.
usage: run_condition_compare.py null=_rater_raw_X_nb_sealed.tsv placebo=..._placebo_... ritual=... boot=..."""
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
def stat(rows):
    X=np.array([r[2] for r in rows]); judges=sorted({r[1] for r in rows}); items=sorted({r[0] for r in rows})
    if len(X)<4: return None
    C=np.corrcoef(X.T)
    al={}
    for f in F:
        M=np.full((len(judges),len(items)),np.nan)
        for tid,jn,v in rows: M[judges.index(jn),items.index(tid)]=v[F.index(f)]
        try: al[f]=krippendorff.alpha(reliability_data=M,level_of_measurement="interval")
        except Exception: al[f]=float("nan")
    J={j:{r[0]:r[2] for r in rows if r[1]==j} for j in judges}
    common=sorted(set.intersection(*[set(J[j]) for j in judges])) if len(judges)>1 else []
    neff=float("nan")
    if len(common)>=3:
        v={j:np.array([J[j][t] for t in common]).flatten() for j in judges}
        cors=[np.corrcoef(v[a],v[b])[0,1] for i,a in enumerate(judges) for b in judges[i+1:]]
        pb=float(np.nanmean(cors)); N=len(judges); neff=N/(1+(N-1)*pb)
    return dict(n=len(rows),sh=C[2,3],pp=C[0,4],neff=neff,mean_a=float(np.nanmean(list(al.values()))),priv=al["private"])
conds=[(a.split("=",1)[0],a.split("=",1)[1]) for a in sys.argv[1:]]
S={lbl:stat(load(fn)) for lbl,fn in conds}
print(f"{'condition':<10}{'n':>4}{'sati×humo':>11}{'phil×priv':>11}{'n_eff':>8}{'mean α':>9}{'priv α':>9}")
for lbl,_ in conds:
    s=S[lbl]
    if not s: print(f"{lbl:<10}  (no data)"); continue
    print(f"{lbl:<10}{s['n']:>4}{s['sh']:>11.2f}{s['pp']:>11.2f}{s['neff']:>8.2f}{s['mean_a']:>9.3f}{s['priv']:>9.3f}")
print("\nprediction: if multitude is infrastructure, sati×humo DROPS and n_eff RISES from null→placebo→ritual→boot;")
print("if any-preamble explains it, placebo moves as much as ritual/boot; if lore, all four sit flat.")
