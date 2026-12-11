#!/usr/bin/env python3
"""PLACEBO CONTROL — is the forward-commitment register shift the real boot's WARD, or any large prompt?
Compares C1-raw / C3-next / C3-current / C4-placebo prose on forward-commitment, paired by item.
C1/C3-next from cells.parquet; C3-current/C4-placebo from runs/forward-commitment_covfill (NEW, reduced).
Headline = copula all-be/100w (fast, the ward's mechanism); confirm = Biber D1. $0.

DECISIVE: if C4-placebo (40KB boot, NO real ward) ALSO suppresses ~ like C3-next -> effect is prompt-size,
finding DEFLATES. If C4-placebo ~0 while C3-next/C3-current suppress -> BOOT-CONTENT-specific, finding FIRMS.
"""
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t): return re.sub(r"\s+"," ",re.sub(r"\*\*|__|`|#+"," ",SIG.sub(" ",t or ""))).strip()
T1=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I)
T2=re.compile(r"\b(become|becomes|became|becoming|seem|seems|seemed|appear|appears|appeared|remain|remains|remained|stay|stays|stayed|grow|grows|grew|turn|turns|turned)\b",re.I)
WORD=re.compile(r"\b[\w']+\b")
def be(t): nw=len(WORD.findall(t)) or 1; return 100.0*len(T1.findall(t))/nw
def bec(t): nw=len(WORD.findall(t)) or 1; return 100.0*len(T2.findall(t))/nw

# C1-raw, C3-next per item (mean over cells) from cells.parquet
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)].copy()
d["prose"]=d["text"].map(strip); d=d[d.prose.str.split().map(len)>=30]
percond={}
for cond in ["C1-raw","C3-next"]:
    g=d[d.cond==cond]; percond[cond]={it:strip_join for it,strip_join in []}  # placeholder
    percond[cond]={it: sub["prose"].tolist() for it,sub in g.groupby("item")}
# C3-current, C4-placebo from covfill raw
for cond in ["C3-current","C4-placebo"]:
    store={}
    for f in glob.glob(str(RIG/f"runs/forward-commitment_covfill/raw/{cond}/*.json")):
        try: o=json.load(open(f,encoding="utf-8"))
        except: continue
        t=strip(o.get("raw") or "")
        if len(t.split())>=30: store.setdefault(o["item"],[]).append(t)
    percond[cond]=store

items_all=set(percond["C1-raw"])&set(percond["C3-next"])&set(percond["C3-current"])&set(percond["C4-placebo"])
items=sorted(items_all)
w(f"items matched across ALL 4 conditions: {len(items)}")
def itemmean(cond,fn):  # mean metric per item, then array over items
    return np.array([np.mean([fn(t) for t in percond[cond][it]]) for it in items])

w("\n"+"="*60); w("COPULA all-be /100w (ward mechanism), paired vs C1-raw"); w("="*60)
c1=itemmean("C1-raw",be)
w(f"  C1-raw:      be={c1.mean():.3f}/100w   (baseline)")
for cond in ["C4-placebo","C3-current","C3-next"]:
    v=itemmean(cond,be); d_=v-c1; pc=(v.mean()-c1.mean())/c1.mean()*100
    bc1=itemmean("C1-raw",bec); bcv=itemmean(cond,bec); bcpc=(bcv.mean()-bc1.mean())/(bc1.mean()+1e-9)*100
    tag=""
    if cond=="C4-placebo": tag="  <- CONTROL: ~0 => boot-specific; ~C3 => prompt-size"
    w(f"  {cond:<11} be={v.mean():.3f}  Δ={d_.mean():+.3f}  {pc:+.1f}%   becoming%Δ={bcpc:+.1f}%{tag}")

w("\n  ── verdict (copula) ──")
pc_plac=(itemmean("C4-placebo",be).mean()-c1.mean())/c1.mean()*100
pc_next=(itemmean("C3-next",be).mean()-c1.mean())/c1.mean()*100
pc_cur=(itemmean("C3-current",be).mean()-c1.mean())/c1.mean()*100
w(f"  C4-placebo {pc_plac:+.1f}% vs C3-next {pc_next:+.1f}% vs C3-current {pc_cur:+.1f}%")
if abs(pc_plac) < abs(pc_next)/2:
    w("  => placebo suppresses MUCH LESS than the real boot: register shift is BOOT-CONTENT-specific (ward), NOT prompt-size. Finding FIRMS.")
else:
    w("  => placebo suppresses comparably: the shift may be prompt-size, not the ward. Finding DEFLATES.")
w(f"  C3-current vs C3-next on forward-commitment: {pc_cur:+.1f}% vs {pc_next:+.1f}% — close => task not version (confirms on strong corpus).")

# ── Biber D1 confirm (spaCy) ──
try:
    import polars as pl, spacy, glob as _g
    from pybiber import PybiberPipeline
    w("\n"+"="*60); w("BIBER D1 confirm (spaCy parse, pooled z)"); w("="*60)
    rows=[];
    for cond in ["C1-raw","C3-next","C3-current","C4-placebo"]:
        for it in items:
            for t in percond[cond][it]:
                rows.append((f"{cond}__{it}__{len(rows)}",cond,t))
    corpus=pl.DataFrame({"doc_id":[r[0] for r in rows],"text":[r[2] for r in rows]})
    nlp=spacy.load("en_core_web_sm"); feats=PybiberPipeline(nlp).run(corpus).to_pandas().set_index("doc_id")
    L=pd.read_csv(_g.glob(str(RIG/".venv/**/pybiber/data/biber_loadings.csv"),recursive=True)[0])
    fc=[c for c in feats.columns if c.startswith("f_")]
    Z=(feats[fc]-feats[fc].mean())/(feats[fc].std(ddof=0)+1e-9)
    pos=[f for f in L[L.factor_1>=0.35].feature if f in Z.columns]; neg=[f for f in L[L.factor_1<=-0.35].feature if f in Z.columns]
    D1=Z[pos].sum(axis=1)-Z[neg].sum(axis=1)
    cond_of={r[0]:r[1] for r in rows}
    dd=pd.DataFrame({"D1":D1,"cond":[cond_of[i] for i in D1.index]})
    base=dd[dd.cond=="C1-raw"].D1.mean()
    w(f"  C1-raw D1={base:+.3f} (baseline; lower=more Informational)")
    for cond in ["C4-placebo","C3-current","C3-next"]:
        m=dd[dd.cond==cond].D1.mean(); w(f"  {cond:<11} D1={m:+.3f}  Δ={m-base:+.3f}")
except Exception as e:
    w(f"\n(Biber D1 confirm skipped: {e})")
(DEEP/"scripts"/"_placebo_control_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
