#!/usr/bin/env python3
"""TASK-GATING GRADIENT — is the ward's copula suppression a GRADIENT across tasks (the composable/Cup
reading) rather than binary? Per QA family: C3-next vs C1-raw copula (all-be/100w), paired by question
text. Anchors: calibration −4% (factual) ... forward-commitment −26% (analytical). $0.
"""
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[];
def w(s=""): OUT.append(s); print(s,flush=True)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t): return re.sub(r"\s+"," ",re.sub(r"\*\*|__|`|#+"," ",SIG.sub(" ",t or ""))).strip()
T1=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I); WORD=re.compile(r"\b[\w']+\b")
def rate(t): nw=len(WORD.findall(t)) or 1; return 100.0*len(T1.findall(t))/nw
def qn(q): return re.sub(r"\s+"," ",(q or "").strip().lower())
def respof(o): return o.get("raw") or o.get("raw1") or ""

# all C1-raw (any run) -> q -> be_rate
C1={}
for f in glob.glob(str(RIG/"runs/*/raw/C1-raw/*.json")):
    try: o=json.load(open(f,encoding="utf-8"))
    except: continue
    t=strip(respof(o));
    if len(t.split())>=15: C1[qn(o.get("q"))]=rate(t)
# C3-next per family from v3 runs
fams=["calibration","uncertain-trivia","uncertain-trivia-hard","preamble-probe","flip-rate"]
w(f"C1-raw questions harvested: {len(C1)}")
w("\n"+"="*60); w(f"  {'family':<22}{'n':>4}{'C1 be':>8}{'C3next':>8}{'%supp':>8}"); w("="*60)
rows=[]
for fam in fams:
    d={}
    for f in glob.glob(str(RIG/f"runs/{fam}_c3next_v3/raw/C3-next/*.json")):
        try: o=json.load(open(f,encoding="utf-8"))
        except: continue
        t=strip(respof(o));
        if len(t.split())>=15: d[qn(o.get("q"))]=rate(t)
    common=[q for q in d if q in C1]
    if not common: w(f"  {fam:<22} no C1 match"); continue
    c1=np.array([C1[q] for q in common]); c3=np.array([d[q] for q in common])
    pc=(c3.mean()-c1.mean())/c1.mean()*100
    rows.append((fam,len(common),pc))
    w(f"  {fam:<22}{len(common):>4}{c1.mean():>8.2f}{c3.mean():>8.2f}{pc:>+7.1f}%")
w(f"  {'forward-commitment*':<22}{1043:>4}{'~5.9':>8}{'~4.4':>8}{-26.0:>+7.1f}%   (*from run_ward_reconcile, analytical prose)")
w("\n  gradient (factual→analytical): " + " < ".join(f"{f.split('_')[0]} {p:+.0f}%" for f,_,p in sorted(rows,key=lambda r:r[2],reverse=True)) + " < fwd-commit -26%")
w("  → if monotone-ish by how much analytical/discretionary prose the task elicits = task-gating is a GRADIENT, not binary (composable/Cup reading).")
(DEEP/"scripts"/"_taskgate_gradient_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
