#!/usr/bin/env python3
"""LADDER SCORE — read _rater_raw_ladder.tsv, print per-text 5-facet panel profile,
the PRIVATE ordering vs expected, Spearman rank corr (ordinal recovery), and pairwise-concordance.
Clean panel filter (gpt5.4,opus4.6,haiku4.5 — gpt4.1 flaky). $0."""
import os, json, re
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
KEEP={"gpt5.4","opus4.6","haiku4.5"}
FACETS=["philosopher","poet","satirist","humorist","private"]
ORDER=["ladder-P00","ladder-P05","ladder-P10","ladder-P15","ladder-P20"]  # expected ascending Private
EXP={g:i for i,g in enumerate(ORDER)}

raw=(DEEP/"_rater_raw_ladder.tsv").read_bytes().decode("utf-8","replace").replace("\r","")
rows={}   # gid -> facet -> [vals]
perjudge={}  # gid -> judge -> private
for line in raw.split("\n"):
    if not line.strip(): continue
    parts=line.split("\t")
    if len(parts)<3: continue
    gid,jn,js=parts[0],parts[1],parts[2]
    if jn not in KEEP: continue
    m=re.search(r'\{[^{}]*\}',js)
    if not m: continue
    try: d=json.loads(m.group(0))
    except: continue
    rows.setdefault(gid,{f:[] for f in FACETS})
    for f in FACETS:
        if f in d and isinstance(d[f],(int,float)): rows[gid][f].append(d[f])
    if "private" in d: perjudge.setdefault(gid,{})[jn]=d["private"]

def mean(xs): return sum(xs)/len(xs) if xs else float("nan")
print("=== PER-TEXT PANEL PROFILE (clean panel:",",".join(sorted(KEEP)),") ===")
print(f"{'text':<12} "+" ".join(f"{f[:4]:>5}" for f in FACETS)+"   n")
priv_means={}
for gid in ORDER:
    if gid not in rows: print(f"{gid:<12} (no data)"); continue
    ms=[mean(rows[gid][f]) for f in FACETS]
    priv_means[gid]=ms[FACETS.index("private")]
    n=len(rows[gid]["private"])
    print(f"{gid:<12} "+" ".join(f"{m:5.1f}" for m in ms)+f"   {n}")

# ordinal recovery on private
print("\n=== PRIVATE ORDINAL RECOVERY ===")
got=sorted(priv_means, key=lambda g: priv_means[g])
print("expected ascending:", " < ".join(g[-3:] for g in ORDER))
print("panel    ascending:", " < ".join(g[-3:] for g in got), " (by mean private)")
# Spearman (rank corr) between expected rank and panel private mean
gids=[g for g in ORDER if g in priv_means]
exp_r=[EXP[g] for g in gids]
pan=[priv_means[g] for g in gids]
pan_r=[sorted(pan).index(v) for v in pan]
n=len(gids)
if n>1:
    d2=sum((a-b)**2 for a,b in zip(exp_r,pan_r))
    rho=1-6*d2/(n*(n*n-1))
    print(f"Spearman rho (expected-rank vs panel-private): {rho:.3f}  (n={n})")
    # pairwise concordance (Kendall-ish): of all expected-ordered pairs, how many panel preserves
    conc=tot=0
    for i in range(n):
        for j in range(i+1,n):
            tot+=1
            if (pan[j]-pan[i])>0: conc+=1   # expected i<j => want pan[j]>pan[i]
    print(f"pairwise concordance: {conc}/{tot} expected-ascending pairs preserved by panel")

# per-judge private ordering (do judges INDIVIDUALLY recover the ladder?)
print("\n=== PER-JUDGE PRIVATE (does each judge order the ladder?) ===")
for jn in sorted(KEEP):
    vals=[(g,perjudge.get(g,{}).get(jn)) for g in ORDER]
    s=" ".join(f"{g[-3:]}={v}" for g,v in vals if v is not None)
    seq=[v for g,v in vals if v is not None]
    mono="MONOTONIC↑" if seq==sorted(seq) and len(set(seq))>1 else ("flat/ties" if len(set(seq))<=1 else "non-mono")
    print(f"  {jn:<9} {s}   [{mono}]")
