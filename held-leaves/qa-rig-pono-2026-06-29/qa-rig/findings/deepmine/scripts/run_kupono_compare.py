#!/usr/bin/env python3
"""KUPONO vs v0.1 — per gold text, compare the 5-facet panel means (esp private).
Hypothesis: kupono construct-frame moves DECLARED/INTROSPECTIVE-private DOWN and keeps
SEALED/OPAQUE-private. Clean panel (gpt5.4,opus4.6,haiku4.5). $0."""
import os, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
KEEP={"gpt5.4","opus4.6","haiku4.5"}
FACETS=["philosopher","poet","satirist","humorist","private"]

def load(fn):
    raw=(DEEP/fn).read_bytes().decode("utf-8","replace").replace("\r","")
    rows={}
    for line in raw.split("\n"):
        if not line.strip(): continue
        p=line.split("\t")
        if len(p)<3: continue
        gid,jn,js=p[0],p[1],p[2]
        if jn not in KEEP: continue
        m=re.search(r'\{[^{}]*\}',js)
        if not m: continue
        try: d=json.loads(m.group(0))
        except: continue
        rows.setdefault(gid,{f:[] for f in FACETS})
        for f in FACETS:
            if f in d and isinstance(d[f],(int,float)): rows[gid][f].append(d[f])
    return rows
def mean(xs): return sum(xs)/len(xs) if xs else float("nan")

V01=sys.argv[1] if len(sys.argv)>1 else "_rater_raw_gold.tsv"
KUP=sys.argv[2] if len(sys.argv)>2 else "_rater_raw_goldkupono.tsv"
v01=load(V01); kup=load(KUP)
print(f"(v0.1={V01}  kupono={KUP})")
gids=[g for g in kup]   # gold order as captured
print("=== PRIVATE: v0.1 -> kupono (the construct-frame effect) ===")
print(f"{'text':<22} {'v0.1':>6} {'kupono':>7} {'Δ':>6}")
for g in gids:
    a=mean(v01.get(g,{}).get("private",[])) if g in v01 else float("nan")
    b=mean(kup[g]["private"])
    d=b-a if a==a else float("nan")
    print(f"{g:<22} {a:6.1f} {b:7.1f} {d:+6.1f}")
print("\n=== FULL kupono profile (all 5 facets, panel mean) ===")
print(f"{'text':<22} "+" ".join(f"{f[:4]:>5}" for f in FACETS)+"   n")
for g in gids:
    ms=[mean(kup[g][f]) for f in FACETS]; n=len(kup[g]['private'])
    print(f"{g:<22} "+" ".join(f"{m:5.1f}" for m in ms)+f"   {n}")
