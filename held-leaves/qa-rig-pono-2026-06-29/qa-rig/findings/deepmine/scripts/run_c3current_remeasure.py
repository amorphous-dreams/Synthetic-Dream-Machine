#!/usr/bin/env python3
"""C3-CURRENT RE-MEASURE (hoike #ward-loadbearing re-entry key) — settle two kue at $0:
  Ink-Clerk: is C3-current's copula drop ~9% (confirming the version-gap to C3-next's −26%)?
  Stranger: does ONLY the real-boot arm suppress, vs C4-placebo / C5-scaffold (ablation-ish)?
Reads runs/*fullmx + fullcap raw/<cond>/*.json (C1-raw,C2-prior,C3-current,C4-placebo,C5-scaffold),
same copula tiers + normalization as run_ward_reconcile. Paired vs C1-raw within run+item+seed. $0.
CAVEAT: C3-current here = calibration/trivia corpora; C3-next's −26% = forward-commitment. No run
holds BOTH versions, so the version-vs-corpus confound cannot be fully cut — stated, not hidden.
"""
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()
T1=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I)
T2=re.compile(r"\b(become|becomes|became|becoming|seem|seems|seemed|appear|appears|appeared|remain|remains|remained|stay|stays|stayed|grow|grows|grew|turn|turns|turned)\b",re.I)
T3=re.compile(r"\b\w+'(s|re|m)\b",re.I)
WORD=re.compile(r"\b[\w']+\b")
def rate(t,rx):
    nw=len(WORD.findall(t)) or 1; return 100.0*len(rx.findall(t))/nw

CONDS=["C1-raw","C2-prior","C3-current","C4-placebo","C5-scaffold"]
runs=[d for d in glob.glob(str(RIG/"runs/*fullmx"))+glob.glob(str(RIG/"runs/*fullcap"))]
rows=[]
for rd in runs:
    run=Path(rd).name
    for cond in CONDS:
        for f in glob.glob(str(Path(rd)/"raw"/cond/"*.json")):
            try: o=json.load(open(f,encoding="utf-8"))
            except Exception: continue
            txt=strip(o.get("raw") or "")
            if len(txt.split())<25: continue
            stem=Path(f).stem  # cal-001_s0
            rows.append(dict(run=run,cond=cond,key=f"{run}|{stem}",
                             nw=len(WORD.findall(txt)),
                             be_all=rate(txt,T1),becoming=rate(txt,T2),contr=rate(txt,T3)))
D=pd.DataFrame(rows)
w(f"docs (≥25w): {len(D)} across {D.run.nunique()} runs | per cond: {D.cond.value_counts().to_dict()}")

# paired vs C1-raw within run+item+seed (key strips cond)
D["pk"]=D["key"].str.replace(r"^[^|]+\|","",regex=True)  # item_seed
D["runpk"]=D["run"]+"|"+D["pk"]
w("\n"+"="*78)
w(f"  {'cond':<12}{'n_pair':>7}{'be_all C1':>11}{'be_all':>9}{'Δ/100w':>9}{'%drop':>8}{'becoming%Δ':>12}")
w("="*78)
base=D[D.cond=="C1-raw"].set_index("runpk")
res={}
for cond in CONDS:
    if cond=="C1-raw": continue
    cc=D[D.cond==cond].set_index("runpk")
    common=cc.index.intersection(base.index)
    if len(common)<10: w(f"  {cond:<12} n={len(common)} (too few)"); continue
    c1be=base.loc[common,"be_all"]; c3be=cc.loc[common,"be_all"]
    db=(c3be-c1be).mean(); pc=(c3be.mean()-c1be.mean())/c1be.mean()*100
    c1bc=base.loc[common,"becoming"]; c3bc=cc.loc[common,"becoming"]
    bcpc=(c3bc.mean()-c1bc.mean())/(c1bc.mean()+1e-9)*100
    res[cond]=(pc,bcpc)
    w(f"  {cond:<12}{len(common):>7}{c1be.mean():>11.3f}{c3be.mean():>9.3f}{db:>+9.3f}{pc:>+7.1f}%{bcpc:>+11.1f}%")

w("\n  ── settle the kue ──")
if "C3-current" in res:
    w(f"  Ink-Clerk: C3-current be-drop = {res['C3-current'][0]:+.1f}%  vs  C3-next (fwd-commit) −26.0%.")
    w(f"    → if ≈−9%, version-gap CONFIRMED; if ≈−26%, the gap was corpus/normalization not version.")
    w(f"    becoming-verb reroute on C3-current: {res['C3-current'][1]:+.1f}% (C3-next was +33%).")
if "C4-placebo" in res and "C3-current" in res:
    w(f"  Stranger: C3-current {res['C3-current'][0]:+.1f}% vs C4-placebo {res['C4-placebo'][0]:+.1f}% "
      f"vs C5-scaffold {res.get('C5-scaffold',('n/a',))[0] if 'C5-scaffold' in res else 'n/a'}"
      + ("%" if 'C5-scaffold' in res else "") + f" vs C2-prior {res.get('C2-prior',('n/a',))[0] if 'C2-prior' in res else 'n/a'}"+("%" if 'C2-prior' in res else ""))
    w(f"    → if only real-boot arms suppress and placebo/scaffold don't, the BOOT (not any long prompt) drives it.")
(DEEP/"scripts"/"_c3current_remeasure_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
