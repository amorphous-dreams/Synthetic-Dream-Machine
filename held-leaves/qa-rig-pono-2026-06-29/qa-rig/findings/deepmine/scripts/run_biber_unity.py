#!/usr/bin/env python3
"""BIBER UNITY TEST (Part 1 of the seam-hybrid) — the unity test on a VALIDATED, feature-grounded
register axis instead of the MiniLM stance-shadow. (operator: seam-focused hybrid; Biber spine)

Pass B redone right: paired C3-next prose vs C1-raw prose, SAME item+seed+addressor+sigil (input
fixed, frame the only difference). Does adding the frame shift the PROSE's register on Biber's
published dimensions (esp. D1 Involved↔Informational)? Per-doc dimension scores via the canonical
Biber method: z-score the 67 features across the corpus, then signed-sum the features that load
|≥0.35| on each factor (pybiber's packaged biber_loadings.csv). $0 (no generation calls).
"""
import sys, os, re
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd, polars as pl, spacy
from importlib import resources
from pathlib import Path
from pybiber import PybiberPipeline
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
rng=np.random.default_rng(23)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()

MINW=30  # Biber features unstable on short spans (α/β warning) — require ≥30 words
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond.isin(["C1-raw","C3-next"]))].copy()
d["prose"]=d["text"].map(strip); d["nw"]=d["prose"].str.split().map(len)
d=d[d["nw"]>=MINW].copy()
# keep only pairs present in BOTH conds (same item+seed+addressor+sigil)
keycols=["item","seed","addressor","sigil"]
d["pk"]=d[keycols].astype(str).agg("|".join,axis=1)
both=d.groupby("pk")["cond"].nunique()
keep=both[both==2].index
d=d[d["pk"].isin(keep)].copy()
w(f"paired docs (≥{MINW}w, both conds): {len(d)} = {d['pk'].nunique()} pairs × 2 conds")
w(f"  cond split: {d.cond.value_counts().to_dict()}")

d=d.reset_index(drop=True)
d["doc_id"]=[f"{i}__{r.cond}__{r.pk}" for i,r in d.iterrows()]
corpus=pl.DataFrame({"doc_id":d["doc_id"].tolist(),"text":d["prose"].tolist()})

CACHE=DEEP/"biber_feats_unity.parquet"
if CACHE.exists():
    w(f"loading cached feature matrix {CACHE.name} ...")
    feats=pl.read_parquet(CACHE)
    # keep only docs in current corpus (cache may hold a superset)
    feats=feats.filter(pl.col("doc_id").is_in(corpus["doc_id"].to_list()))
else:
    w("parsing with spaCy (slow step) ...")
    nlp=spacy.load("en_core_web_sm")
    pipe=PybiberPipeline(nlp)
    feats=pipe.run(corpus)            # polars: doc_id + 67 features
    feats.write_parquet(CACHE)
    w(f"cached parse -> {CACHE.name}")
w(f"feature matrix: {feats.shape}")
F=feats.to_pandas().set_index("doc_id")
featcols=[c for c in F.columns if c.startswith("f_")]

# published Biber promax loadings (same file mda_biber uses) — direct path, avoids importlib quirk
import glob as _glob
L=pd.read_csv(_glob.glob(str(RIG/".venv/**/pybiber/data/biber_loadings.csv"),recursive=True)[0])
factor_cols=[c for c in L.columns if c.startswith("factor_")]
featkey=[c for c in L.columns if c not in factor_cols][0]
w(f"loadings: {L.shape} | factors: {factor_cols} | feature-key col: {featkey}")

# z-score features across corpus, then signed-sum loaders per factor (threshold .35)
Z=(F[featcols]-F[featcols].mean())/(F[featcols].std(ddof=0)+1e-9)
TH=0.35
dim=pd.DataFrame(index=F.index)
for fc in factor_cols:
    pos=L[(L[fc]>=TH)][featkey].tolist(); neg=L[(L[fc]<=-TH)][featkey].tolist()
    pos=[f for f in pos if f in Z.columns]; neg=[f for f in neg if f in Z.columns]
    dim[fc]=Z[pos].sum(axis=1)-Z[neg].sum(axis=1)
    w(f"  {fc}: +{len(pos)} loaders, -{len(neg)} loaders")

# pair C3 vs C1
meta=d.set_index("doc_id")[["cond","pk"]]
dim=dim.join(meta)
piv={fc:dim.pivot_table(index="pk",columns="cond",values=fc) for fc in factor_cols}
w("\n"+"="*70); w("PAIRED C3−C1 register displacement (frame minus no-frame, input fixed)"); w("="*70)
w("  factor_1 = Biber D1 (Involved[+] ↔ Informational[−]); higher loaders list confirms polarity")
for fc in factor_cols:
    P=piv[fc].dropna()
    delta=(P["C3-next"]-P["C1-raw"]).values
    bs=np.array([delta[rng.integers(0,len(delta),len(delta))].mean() for _ in range(5000)])
    lo,hi=np.percentile(bs,[2.5,97.5]); star="  *" if (lo>0 or hi<0) else ""
    w(f"  {fc}: n={len(delta):>4}  C1̄={P['C1-raw'].mean():+.3f} C3̄={P['C3-next'].mean():+.3f}  "
      f"Δ={delta.mean():+.4f}  95%CI[{lo:+.4f},{hi:+.4f}]  +frac={np.mean(delta>0):.3f}{star}")

(DEEP/"scripts"/"_biber_unity_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
