#!/usr/bin/env python3
"""WARD RECONCILE — is "ward weakly load-bearing (~9% copula reduction)" inconsistent with Biber's
"main-verb be −25.6%"? Hypothesis: the prior composite counted ALL 'be' tokens (incl. AUXILIARY be,
which the ward does NOT target — it targets identity-predication = copula/main-verb be), diluting the
surgical effect. Test on the SAME paired set, C3-next (the Biber finding's condition). $0.
"""
import sys, os, re
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd, polars as pl
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
rng=np.random.default_rng(43)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()
# prior lprime_scan tiers, verbatim
T1=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I)           # ALL be (incl auxiliary)
T2=re.compile(r"\b(become|becomes|became|becoming|seem|seems|seemed|appear|appears|appeared|remain|remains|remained|stay|stays|stayed|grow|grows|grew|turn|turns|turned)\b",re.I)
T3=re.compile(r"\b\w+'(s|re|m)\b",re.I)                                  # contracted (ambiguous)
WORD=re.compile(r"\b[\w']+\b")
# auxiliary-be heuristic: 'be'-token immediately followed by a gerund/participle or by past-participle
AUXISH=re.compile(r"\b(is|are|was|were|am|be|been|being)\s+\w+(ing|ed|en)\b",re.I)

df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond.isin(["C1-raw","C3-next"]))].copy()
d["prose"]=d["text"].map(strip); d["nw"]=d["prose"].str.split().map(len)
d=d[d["nw"]>=30].copy()
d["pk"]=d[["item","seed","addressor","sigil"]].astype(str).agg("|".join,axis=1)
both=d.groupby("pk")["cond"].nunique(); d=d[d["pk"].isin(both[both==2].index)].copy()
def rate(t,rx):
    nw=len(WORD.findall(t)) or 1; return 100.0*len(rx.findall(t))/nw
d["be_all"]=d["prose"].map(lambda t:rate(t,T1))
d["be_aux"]=d["prose"].map(lambda t:rate(t,AUXISH))
d["becoming"]=d["prose"].map(lambda t:rate(t,T2))
d["contr"]=d["prose"].map(lambda t:rate(t,T3))
d["be_mainish"]=d["be_all"]-d["be_aux"]   # broad-be minus auxiliary-be ≈ copula/main-verb be
w(f"paired docs (≥30w): {d['pk'].nunique()} pairs")

def paired(col):
    P=d.pivot_table(index="pk",columns="cond",values=col)
    c1=P["C1-raw"].mean(); c3=P["C3-next"].mean(); dl=(P["C3-next"]-P["C1-raw"])
    return c1,c3,dl.mean(),(c3-c1)/c1*100 if c1 else float("nan")
w("\n"+"="*72)
w(f"  {'metric (per 100w)':<22}{'C1':>8}{'C3':>8}{'Δ':>9}{'%drop':>9}")
w("="*72)
for col,lab in [("be_all","ALL be (prior T1)"),("be_aux","auxiliary be (~)"),
                ("be_mainish","copula/main be (~)"),("becoming","becoming (T2)"),("contr","contractions (T3)")]:
    c1,c3,dl,pc=paired(col); w(f"  {lab:<22}{c1:>8.3f}{c3:>8.3f}{dl:>+9.3f}{pc:>+8.1f}%")

# prior composite ≈ definite(T1) weighted; reproduce its ballpark
c1,c3,dl,pc=paired("be_all")
w(f"\n  PRIOR-STYLE broad composite (T1 all-be): Δ={dl:+.3f}/100w, {pc:+.1f}%  ← the '≈9% / weakly load-bearing'")
c1,c3,dl,pc=paired("be_mainish")
w(f"  WARD-TARGET (copula/main-verb be ~):     Δ={dl:+.3f}/100w, {pc:+.1f}%  ← matches Biber f_19 −25.6%?")
w("\n  Biber f_19_be_main_verb (cached, per-1000-tok): −25.6% (spirit decomposition)")
w("\n  RECONCILE: if ALL-be drops ~9% but copula/main-be drops ~25%, the prior verdict DILUTED the\n"
  "  ward's surgical target with auxiliary be it never touches. Same data, two apertures.")
(DEEP/"scripts"/"_ward_reconcile_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
