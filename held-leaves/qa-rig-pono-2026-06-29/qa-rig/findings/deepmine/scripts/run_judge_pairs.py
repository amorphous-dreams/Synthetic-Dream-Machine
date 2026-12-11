#!/usr/bin/env python3
"""Per-judge-PAIR correlation — is the panel's agreement family-blind or within-family-tighter?
gpt5.4=OpenAI, opus4.6/haiku4.5=Anthropic. If within-Claude > cross-family, residual family structure
(more non-Claude would help). If ≈, agreement is family-blind (construct robustness). $0.
usage: run_judge_pairs.py <raw1.tsv> [raw2.tsv ...]"""
import os, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
F=["philosopher","poet","satirist","humorist","private"]
FAM={"gpt5.4":"OpenAI","opus4.6":"Anthropic","haiku4.5":"Anthropic"}
prof={}  # (item,judge) -> vec
for fn in sys.argv[1:]:
    for ln in (DEEP/fn).read_bytes().decode("utf-8","replace").replace("\r","").split("\n"):
        c=ln.split("\t")
        if len(c)<3: continue
        m=re.search(r'\{[^{}]*\}',c[-1])
        if not m: continue
        try: o=json.loads(m.group(0))
        except: continue
        if all(f in o for f in F): prof[(c[0]+"@"+fn,c[1])]=[float(o[f]) for f in F]
judges=sorted({k[1] for k in prof})
items=sorted({k[0] for k in prof})
def vec(j): return {it:prof[(it,j)] for it in items if (it,j) in prof}
print(f"items×facet observations; judges: {judges}\n")
print("judge pair                       family      r")
pairs=[]
for i in range(len(judges)):
    for k in range(i+1,len(judges)):
        a,b=judges[i],judges[k]
        va,vb=vec(a),vec(b); common=sorted(set(va)&set(vb))
        if len(common)<3: continue
        x=np.array([va[t] for t in common]).flatten(); y=np.array([vb[t] for t in common]).flatten()
        r=np.corrcoef(x,y)[0,1]
        fam="within-Claude" if FAM[a]==FAM[b]=="Anthropic" else "cross-family"
        pairs.append((fam,r)); print(f"{a:>9} ↔ {b:<9}            {fam:<14}{r:6.2f}")
cf=[r for f,r in pairs if f=="cross-family"]; wc=[r for f,r in pairs if f=="within-Claude"]
print(f"\nmean cross-family r = {np.mean(cf):.2f}   mean within-Claude r = {np.mean(wc):.2f}" if cf and wc else "")
print("read: within-Claude >> cross-family → family structure (more non-Claude helps);")
print("      within-Claude ≈ cross-family → agreement is family-blind (construct robustness).")
