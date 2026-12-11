#!/usr/bin/env python3
"""CONVERGENT VALIDITY (gold set 3) — do the LLM-panel facet-grades track INDEPENDENT operationalizations
(MiniLM embedding-stance-mix; Biber D1) across texts, or only LLM-echo? Per facet: corr(panel_K, embed_K).
Reads a rater tsv + the matching rater_prompts dir (to recover each text). $0.
Usage: run_convergent.py <rater_tsv> <prompts_dir>   (default v0.1 condensed)"""
import sys, os, re, json
os.environ["HF_HUB_OFFLINE"]="1"; os.environ["TRANSFORMERS_OFFLINE"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, classify, STANCES, GLYPH
from sentence_transformers import SentenceTransformer
TSV=sys.argv[1] if len(sys.argv)>1 else "_rater_raw.tsv"
PROMPTS=sys.argv[2] if len(sys.argv)>2 else "rater_prompts"
FACETS=["philosopher","poet","satirist","humorist","private"]
KEEP={"gpt5.4","gpt4.1","opus4.6","haiku4.5"}
# panel grades: mean per text per facet
data=open(DEEP/TSV,"rb").read().decode("utf-8","replace").replace("\r","")
rows=[]
for ln in data.split("\n"):
    p=[x.strip() for x in ln.split("\t")]
    if len(p)<3 or p[1] not in KEEP or not p[2]: continue
    try:
        o=json.loads(p[2])
        if all(f in o for f in FACETS): rows.append(dict(tid=p[0],**{f:float(o[f]) for f in FACETS}))
    except: continue
R=pd.DataFrame(rows); panel=R.groupby("tid")[FACETS].mean()
# recover each text from its prompt file via the manifest
manf=DEEP/("rater_manifest"+(PROMPTS.replace("rater_prompts","")+".tsv" if PROMPTS!="rater_prompts" else ".tsv"))
man={}
for ln in open(manf,encoding="utf-8",errors="replace"):
    q=[x.strip() for x in ln.replace("\r","").split("\t")]
    if len(q)>=2: man[q[1]]=q[0]
def text_of(tid):
    f=DEEP/PROMPTS/f"{man[tid]}.txt"
    if not f.exists(): return None
    t=f.read_text(encoding="utf-8")
    m=re.search(r"=== TEXT TO RATE ===\n(.*?)\n=== END TEXT ===",t,re.S)
    return m.group(1).strip() if m else None
tids=[t for t in panel.index if t in man and text_of(t)]
texts=[text_of(t) for t in tids]
print(f"texts matched: {len(tids)}")
# independent op 1: MiniLM embedding 5-facet mix
model=SentenceTransformer("all-MiniLM-L6-v2"); A=build_matrix(model)
emb_mix=classify(np.asarray(model.encode(texts,normalize_embeddings=True)),A)["mix"]  # n x 5
P=panel.loc[tids][FACETS].values  # n x 5
print("\n=== CONVERGENT: panel-grade vs MiniLM-embedding, per facet (Pearson r across texts) ===")
for i,f in enumerate(FACETS):
    r=np.corrcoef(P[:,i],emb_mix[:,i])[0,1]
    tag="converges" if r>0.4 else ("weak" if r>0.2 else "✗ no convergence")
    print(f"  {GLYPH[f]} {f:<12} r={r:+.3f}  {tag}")
# independent op 2: Biber D1 vs panel philosopher (informational↔involved; expect philosopher↑ ~ D1↓ informational)
try:
    import polars as pl, spacy, glob as _g
    from pybiber import PybiberPipeline
    nlp=spacy.load("en_core_web_sm")
    feats=PybiberPipeline(nlp).run(pl.DataFrame({"doc_id":tids,"text":texts})).to_pandas().set_index("doc_id")
    L=pd.read_csv(_g.glob(str(RIG/".venv/**/pybiber/data/biber_loadings.csv"),recursive=True)[0])
    fc=[c for c in feats.columns if c.startswith("f_")]
    Z=(feats[fc]-feats[fc].mean())/(feats[fc].std(ddof=0)+1e-9)
    pos=[x for x in L[L.factor_1>=0.35].feature if x in Z.columns]; neg=[x for x in L[L.factor_1<=-0.35].feature if x in Z.columns]
    D1=(Z[pos].sum(1)-Z[neg].sum(1)).loc[tids].values
    r=np.corrcoef(P[:,0],D1)[0,1]
    print(f"\n  Biber D1 (Involved+/Informational-) vs panel 🏛️ philosopher: r={r:+.3f}")
    print(f"  (negative expected: philosopher-prose = Informational = low D1)")
except Exception as e:
    print(f"\n(Biber D1 convergent skipped: {e})")
print("\nNOTE: convergence = construct tracks an INDEPENDENT signal, not just LLM-panel echo. r>0.4 = real triangulation.")
