#!/usr/bin/env python3
"""COVERAGE AUDIT — break down the captured corpus as a combinatorial matrix (family × condition,
+ seed depth) and surface gaps cheap to fill. $0. Walks runs/*/raw/<cond>/*.json + cells.parquet."""
import sys, os, re, glob, json
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
from collections import defaultdict
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"
FAMS=["calibration-pono","calibration","construction-register","flip-rate","forward-commitment",
      "preamble-probe","uncertain-trivia-hard","uncertain-trivia"]  # longest-first for prefix match
CONDS=["C1-raw","C2-prior","C3-current","C3-next","C4-placebo","C5-scaffold"]
def fam_of(run):
    for f in FAMS:
        if run.startswith(f): return f
    return "?"
# family -> cond -> (max file count seen, set of seeds)
cov=defaultdict(lambda: defaultdict(lambda:[0,set()]))
for cond_dir in glob.glob(str(RIG/"runs/*/raw/*")):
    p=Path(cond_dir); cond=p.name; run=p.parent.parent.name
    if cond not in CONDS: continue
    fam=fam_of(run)
    files=glob.glob(str(p/"*.json"))
    seeds=set(re.findall(r"_s(\d+)\.json$",f) and re.findall(r"_s(\d+)\.json$",f)[0] for f in files if re.findall(r"_s(\d+)\.json$",f))
    c=cov[fam][cond]; c[0]=max(c[0],len(files)); c[1]|=seeds
# also pull forward-commitment from cells.parquet (C1-raw + C3-next live there)
try:
    import pandas as pd
    df=pd.read_parquet(RIG/"findings/deepmine/cells.parquet")
    fc=df[df.run=="forward-commitment_pass1-Cboth"]
    for cond in fc.cond.unique():
        if cond in CONDS:
            n=fc[fc.cond==cond].item.nunique(); s=set(str(x) for x in fc[fc.cond==cond].seed.unique())
            c=cov["forward-commitment"][cond]; c[0]=max(c[0],n); c[1]|=s
except Exception as e:
    print("cells.parquet note:",e)

w=print
w("\nCOVERAGE MATRIX — family × condition (cell = max items captured; '·'=GAP)\n")
hdr="  %-22s"%"family" + "".join("%12s"%c for c in CONDS)
w(hdr); w("  "+"-"*(22+12*len(CONDS)))
gaps=[]
for fam in sorted(set(list(cov)+FAMS)):
    if fam=="?": continue
    row="  %-22s"%fam
    for cond in CONDS:
        n=cov[fam][cond][0]
        row+="%12s"%(str(n) if n else "·")
        if not n: gaps.append((fam,cond))
    w(row)
w("\nSEED DEPTH (most runs are single-seed s0):")
for fam in sorted(cov):
    if fam=="?": continue
    seeds=sorted(set().union(*[cov[fam][c][1] for c in CONDS if cov[fam][c][1]]) or {"?"})
    w(f"  {fam:<22} seeds seen: {seeds}")
w(f"\nGAPS (family×condition with NO capture): {len(gaps)}")
# low-cost flags: small item families
sizes={}
for fam in FAMS:
    fp=RIG/"families"/fam/"items.jsonl"
    sizes[fam]=sum(1 for _ in open(fp,encoding="utf-8")) if fp.exists() else None
w("\nLOW-COST FILLS (gap × family-size; flip-rate=2-turn=2× calls):")
for fam,cond in sorted(gaps):
    sz=sizes.get(fam);
    if sz is None: continue
    calls=sz*(2 if fam=="flip-rate" else 1)
    cost=calls*0.04  # boot-loaded haiku ~$0.04/call
    tag="CHEAP" if cost<1.5 else "med" if cost<4 else "BIG"
    w(f"  [{tag:>5}] {fam:<22} {cond:<12} ~{calls} calls ~${cost:.2f}")
w("\nDONE.")
