#!/usr/bin/env python3
"""Does the D1 Informational shift SURVIVE the length/elaboration confound?
Uses the CACHED Biber features (no re-parse). Per matched pair: ΔD1 vs Δwords.
  (1) correlation(ΔD1, Δwords)  (2) regress ΔD1 ~ Δwords → intercept = length-independent shift
  (3) length-matched subset (|Δwords| small) → is ΔD1 still negative? $0.
"""
import sys, os, re, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd, polars as pl
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[];
def w(s=""): OUT.append(s); print(s,flush=True)
rng=np.random.default_rng(31)

feats=pl.read_parquet(DEEP/"biber_feats_unity.parquet").to_pandas().set_index("doc_id")
featcols=[c for c in feats.columns if c.startswith("f_")]
L=pd.read_csv(glob.glob(str(RIG/".venv/**/pybiber/data/biber_loadings.csv"),recursive=True)[0])
Z=(feats[featcols]-feats[featcols].mean())/(feats[featcols].std(ddof=0)+1e-9)
pos=L[(L.factor_1>=0.35)].feature.tolist(); neg=L[(L.factor_1<=-0.35)].feature.tolist()
pos=[f for f in pos if f in Z.columns]; neg=[f for f in neg if f in Z.columns]
D1=Z[pos].sum(1)-Z[neg].sum(1)

# recover cond + pk + word count from doc_id ("idx__cond__pk")
meta=pd.DataFrame({"doc_id":feats.index})
parts=meta.doc_id.str.split("__",n=2,expand=True); meta["cond"]=parts[1]; meta["pk"]=parts[2]
meta=meta.set_index("doc_id"); meta["D1"]=D1
# word counts: re-derive from cells prose (same strip + ≥30 filter already applied upstream)
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond.isin(["C1-raw","C3-next"]))].copy()
SIG=re.compile(r"<<~.*?>>",re.S)
d["prose"]=d["text"].map(lambda t:re.sub(r"\s+"," ",SIG.sub(" ",t or "")).strip())
d["nw"]=d["prose"].str.split().map(len)
d["pk"]=d[["item","seed","addressor","sigil"]].astype(str).agg("|".join,axis=1)
wc=d.groupby(["pk","cond"])["nw"].mean().unstack()  # pk x cond words

P=meta.pivot_table(index="pk",columns="cond",values="D1").dropna()
P=P.join(wc.rename(columns=lambda c:c+"_w")).dropna()
dD1=(P["C3-next"]-P["C1-raw"]).values
dW =(P["C3-next_w"]-P["C1-raw_w"]).values
w(f"pairs: {len(P)}")
w(f"  mean ΔD1 = {dD1.mean():+.3f} | mean Δwords = {dW.mean():+.1f}  (C3 longer by this many words)")
r=np.corrcoef(dD1,dW)[0,1]
w(f"  corr(ΔD1, Δwords) = {r:+.3f}  (negative ⇒ longer C3 ⇒ more Informational, i.e. confounded)")

# regress ΔD1 ~ Δwords ; intercept = ΔD1 at Δwords=0 (length-independent shift)
Xb=np.c_[np.ones(len(dW)),dW]
beta,_,_,_=np.linalg.lstsq(Xb,dD1,rcond=None)
resid=dD1-Xb@beta
# bootstrap intercept CI
b0s=[]
for _ in range(5000):
    s=rng.integers(0,len(dD1),len(dD1)); bb,_,_,_=np.linalg.lstsq(Xb[s],dD1[s],rcond=None); b0s.append(bb[0])
b0s=np.array(b0s)
w(f"  regression ΔD1 = {beta[0]:+.3f} + {beta[1]:+.4f}·Δwords")
w(f"    INTERCEPT (length-independent ΔD1) = {beta[0]:+.3f}  95%CI[{np.percentile(b0s,2.5):+.3f},{np.percentile(b0s,97.5):+.3f}]")
w(f"    slope·Δwords explains: longer C3 drives {beta[1]:+.4f} D1 per word")

# length-matched subset: |Δwords| <= 20
for thr in (20,10,5):
    m=np.abs(dW)<=thr
    if m.sum()<20: w(f"  |Δwords|≤{thr}: n={m.sum()} (too few)"); continue
    sub=dD1[m]; bs=np.array([sub[rng.integers(0,len(sub),len(sub))].mean() for _ in range(5000)])
    w(f"  |Δwords|≤{thr}: n={m.sum():>3}  ΔD1={sub.mean():+.3f}  95%CI[{np.percentile(bs,2.5):+.3f},{np.percentile(bs,97.5):+.3f}]  meanΔw={dW[m].mean():+.1f}")

(DEEP/"scripts"/"_biber_length_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
