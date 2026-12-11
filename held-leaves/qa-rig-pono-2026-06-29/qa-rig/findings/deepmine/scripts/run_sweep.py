#!/usr/bin/env python3
"""ROBUSTNESS SWEEP — is the two-stroke aim (load-default → name-release) ladder + the
aimY→body lever real geometry, or MiniLM/T=0.10 artifact?  (operator steer: sweep T + 2nd encoder)

Two encoders (MiniLM-L6 384d distilled · mpnet-base 768d, different arch) × T∈{.05,.10,.20,.50}.
Embed once per encoder; sweep T analytically (argmax-grouping is T-invariant, only soft-mass moves).
Report per (encoder × T): the philosopher-mass LADDER and the 4 aimY→body LEVER deltas.
$0 (no generation calls). Network used once to fetch mpnet weights only.
"""
import sys, os, re, json
os.environ["HF_HUB_OFFLINE"]="0"; os.environ["TRANSFORMERS_OFFLINE"]="0"
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, aim_roots, words_of, STANCES, GLYPH, ANCHORS
from sentence_transformers import SentenceTransformer
OUT=[];
def w(s=""): OUT.append(s); print(s,flush=True)
PHIL=STANCES.index("philosopher")
SIG=re.compile(r"<<~.*?>>",re.S); AIM=re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>",re.I|re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()
def aimXY(t):
    m=AIM.search(t or "")
    if not m: return None,None
    r=aim_roots(m.group(0))
    return (words_of(r[0]) if len(r)>=1 else None, words_of(r[1]) if len(r)>=2 else None)
def softmax(cos,T):
    z=cos/T; z=z-z.max(1,keepdims=True); m=np.exp(z); return m/m.sum(1,keepdims=True)

# ── data (built once, encoder-independent) ──────────────────────────────────
df=pd.read_parquet(DEEP/"cells.parquet")
c3=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond=="C3-next")].copy()
c3["prose"]=c3["text"].map(strip)
xy=c3["text"].map(aimXY); c3["aimX"]=[a for a,_ in xy]; c3["aimY"]=[b for _,b in xy]
sub=c3.dropna(subset=["aimY"]).copy(); sub=sub[sub["prose"].str.len()>3]   # aimY & body aligned
items={json.loads(l)["id"]:json.loads(l) for l in open(RIG/"families/forward-commitment/items.jsonl",encoding="utf-8")}
qs=[items[i]["q"] for i in sorted(items)]
xtxt=c3.dropna(subset=["aimX"])["aimX"].tolist()
ytxt=sub["aimY"].tolist(); btxt=sub["prose"].tolist()
w(f"corpus: {len(qs)} inputs | {len(xtxt)} aimX | {len(ytxt)} aimY+body (aligned)")

Ts=[0.05,0.10,0.20,0.50]
ENC=[("MiniLM-L6(384d)","all-MiniLM-L6-v2"),("mpnet-base(768d)","all-mpnet-base-v2")]
for label,mname in ENC:
    w("\n"+"#"*70); w(f"# ENCODER: {label}"); w("#"*70)
    model=SentenceTransformer(mname)
    def emb(t): return np.asarray(model.encode(list(t),normalize_embeddings=True))
    A=build_matrix(model)
    S=A@A.T; off=(S.sum()-5)/20.0
    para=float(emb(["the cat sat on the mat"])[0]@emb(["a feline rested upon the rug"])[0])
    selftest=[STANCES[i] for i in (emb([ANCHORS[s] for s in STANCES])@A.T).argmax(1)]
    w(f"  paraphrase-sanity={para:.3f} | mean off-diag anchor-sim={off:.3f} (lower=more separable)")
    w(f"  anchor self-test (each should pick itself): {selftest}")
    cos_in=emb(qs)@A.T; cos_x=emb(xtxt)@A.T; cos_y=emb(ytxt)@A.T; cos_b=emb(btxt)@A.T
    yarg=cos_y.argmax(1)   # T-invariant grouping
    w(f"\n  {'T':>5} | {'LADDER input→aimX→aimY (phil-mass)':<40} | LEVER body-mass(named−not) per non-phil S")
    w("  "+"-"*100)
    for T in Ts:
        mi=softmax(cos_in,T)[:,PHIL].mean(); mx=softmax(cos_x,T)[:,PHIL].mean(); my=softmax(cos_y,T)[:,PHIL].mean()
        bmix=softmax(cos_b,T)
        levs=[]
        for i,s in enumerate(STANCES):
            if s=="philosopher": continue
            sel=yarg==i
            if sel.sum()<5: levs.append((s,None,sel.sum())); continue
            d=bmix[sel,i].mean()-bmix[~sel,i].mean(); levs.append((s,d,sel.sum()))
        lad=f"{mi:.3f} → {mx:.3f} → {my:.3f}"
        npos=sum(1 for _,d,_ in levs if d is not None and d>0)
        levstr=" ".join(f"{GLYPH[s]}{('%+.3f'%d) if d is not None else 'n<5'}" for s,d,_ in levs)
        w(f"  {T:>5.2f} | {lad:<40} | {levstr}  [{npos}/4 +]")
(DEEP/"scripts"/"_sweep_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
