#!/usr/bin/env python3
"""Per-text 5-facet panel profile from a raw tsv. argv[1]=raw file. Clean panel. $0."""
import os, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
KEEP={"gpt5.4","opus4.6","haiku4.5"}; F=["philosopher","poet","satirist","humorist","private"]
raw=(DEEP/sys.argv[1]).read_bytes().decode("utf-8","replace").replace("\r","")
rows={}
for ln in raw.split("\n"):
    p=ln.split("\t")
    if len(p)<3 or p[1] not in KEEP: continue
    m=re.search(r'\{[^{}]*\}',p[2])
    if not m: continue
    try: d=json.loads(m.group(0))
    except: continue
    rows.setdefault(p[0],{f:[] for f in F})
    for f in F:
        if f in d and isinstance(d[f],(int,float)): rows[p[0]][f].append(d[f])
def mean(xs): return sum(xs)/len(xs) if xs else float("nan")
print(f"{'text':<22} "+" ".join(f"{f[:4]:>5}" for f in F)+"   argmax")
for g,fac in rows.items():
    ms={f:mean(fac[f]) for f in F}
    am=max(ms,key=ms.get)
    print(f"{g:<22} "+" ".join(f"{ms[f]:5.1f}" for f in F)+f"   {am}")
