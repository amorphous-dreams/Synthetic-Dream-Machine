#!/usr/bin/env python3
"""SYAD CCA FIRST CUT (prereg §5) — relate the 5-stance block to the Biber-dim block WITHOUT 1:1 binding.
Reports: per-stance SPANNING R² ("stance K is X% spanned, (1-X)% unique"), CCA canonical correlations,
and the stance×dim cross-loading matrix (P3: directions-not-buckets). Tests committed P1 (private = the
misfit, lowest spanning) + P3. Embedding-stance = MiniLM (the flagged single method). Biber from cache. $0.
"""
import sys, os, re
os.environ["HF_HUB_OFFLINE"]="1"; os.environ["TRANSFORMERS_OFFLINE"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd, polars as pl, glob
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, classify, STANCES, GLYPH
from sentence_transformers import SentenceTransformer
from sklearn.cross_decomposition import CCA
from sklearn.linear_model import LinearRegression
OUT=[];
def w(s=""): OUT.append(s); print(s,flush=True)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t): return re.sub(r"\s+"," ",re.sub(r"\*\*|__|`|#+"," ",SIG.sub(" ",t or ""))).strip()

# rebuild the SAME corpus run_biber_unity used (so cache doc_id idx aligns to prose)
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond.isin(["C1-raw","C3-next"]))].copy()
d["prose"]=d["text"].map(strip); d["nw"]=d["prose"].str.split().map(len); d=d[d["nw"]>=30].copy()
d["pk"]=d[["item","seed","addressor","sigil"]].astype(str).agg("|".join,axis=1)
both=d.groupby("pk")["cond"].nunique(); d=d[d["pk"].isin(both[both==2].index)].copy().reset_index(drop=True)

feats=pl.read_parquet(DEEP/"biber_feats_unity.parquet").to_pandas().set_index("doc_id")
# Biber 6 dims per doc (Y block)
L=pd.read_csv(glob.glob(str(RIG/".venv/**/pybiber/data/biber_loadings.csv"),recursive=True)[0])
fc=[c for c in feats.columns if c.startswith("f_")]
Z=(feats[fc]-feats[fc].mean())/(feats[fc].std(ddof=0)+1e-9)
DIMS=[f"factor_{i}" for i in range(1,7)]
DIMN={"factor_1":"D1 Involved↔Inform","factor_2":"D2 Narrative","factor_3":"D3 Explicit-ref",
      "factor_4":"D4 Persuasion","factor_5":"D5 Abstract","factor_6":"D6 Elaboration"}
Y=pd.DataFrame(index=feats.index)
for f in DIMS:
    pos=[x for x in L[L[f]>=0.35].feature if x in Z.columns]; neg=[x for x in L[L[f]<=-0.35].feature if x in Z.columns]
    Y[f]=Z[pos].sum(axis=1)-Z[neg].sum(axis=1)

# prose per doc_id via the idx prefix; align
idx=[int(i.split("__")[0]) for i in Y.index]
prose=[d.iloc[k]["prose"] for k in idx]
w(f"aligned docs: {len(prose)} (corpus n={len(d)})")

# 5-stance mix (X block) — MiniLM
model=SentenceTransformer("all-MiniLM-L6-v2"); A=build_matrix(model)
emb=np.asarray(model.encode(prose,normalize_embeddings=True))
X=classify(emb,A)["mix"]   # n x 5
Yv=Y.values                # n x 6

# ── per-stance SPANNING R² (regress each stance-mix on all 6 Biber dims) ──
w("\n"+"="*64); w("PER-STANCE SPANNING — R² of stance ~ 6 Biber dims  (P1 test)"); w("="*64)
spans=[]
for i,s in enumerate(STANCES):
    r2=LinearRegression().fit(Yv,X[:,i]).score(Yv,X[:,i])
    spans.append((s,r2)); w(f"  {GLYPH[s]} {s:<11} spanned={100*r2:5.1f}%   unique={100*(1-r2):5.1f}%")
lo=min(spans,key=lambda t:t[1])
w(f"\n  MISFIT (lowest spanning / most unique): {GLYPH[lo[0]]} {lo[0]} ({100*lo[1]:.1f}% spanned)")
w(f"  P1 predicted: 🔮 private = misfit  ->  {'CONFIRMED' if lo[0]=='private' else 'NOT confirmed (P1 fails)'}")

# ── CCA canonical correlations (overall block relationship, not identity) ──
w("\n"+"="*64); w("CCA — canonical correlations (5-stance block ↔ 6-dim block)"); w("="*64)
cca=CCA(n_components=5); Xc,Yc=cca.fit_transform(X,Yv)
rhos=[np.corrcoef(Xc[:,k],Yc[:,k])[0,1] for k in range(5)]
w("  ρ_i: "+" ".join(f"{r:.3f}" for r in rhos)+f"   (max shared-direction corr={max(rhos):.3f})")

# ── stance × dim cross-loading matrix (P3: directions, not buckets) ──
w("\n"+"="*64); w("STANCE × BIBER-DIM correlation (P3: cross-load = direction, not bucket)"); w("="*64)
w("            "+" ".join(f"{DIMN[f].split()[0]:>6}" for f in DIMS))
for i,s in enumerate(STANCES):
    cors=[np.corrcoef(X[:,i],Yv[:,j])[0,1] for j in range(6)]
    w(f"  {GLYPH[s]} {s:<9} "+" ".join(f"{c:+6.2f}" for c in cors))
# P3 check: does each stance correlate |>.2| with >1 dim?
multi=0
for i,s in enumerate(STANCES):
    n_strong=sum(1 for j in range(6) if abs(np.corrcoef(X[:,i],Yv[:,j])[0,1])>0.2)
    if n_strong>1: multi+=1
w(f"\n  stances correlating |>.2| with >1 dim (cross-loading): {multi}/5  -> P3 {'supported' if multi>=3 else 'weak'}")
w("\n  NOTE: MiniLM single method (flagged weak); spanning %s are provisional pending the rater-panel MTMM.")
(DEEP/"scripts"/"_syad_cca_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
