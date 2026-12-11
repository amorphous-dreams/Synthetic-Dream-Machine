#!/usr/bin/env python3
"""ADDRESSOR SCREEN (Part 3 of the seam-hybrid) — does null|AGENT|CLAUDE|Lares shift the
"l-space vector at the end of the input"?  (operator's literal question)

γ's ceiling, honored: a sentence-embedder is a DIFFERENT model. This measures the INPUT-SURFACE
form only — NOT the target model's last-token hidden state. It is a necessary-condition screen,
never an activation/persona-vector claim. Guardrails: a PLACEBO prefix ("XYZQ, ") separates
"any prefix token" from "this role's meaning"; a label-shuffle null floors the probe.

Real addressor strings (harness): none:"" Lares:"Lares, " Claude:"Claude, " AGENT:"AGENT, "
Prefixed at FRONT of the prompt. Bodies = 57 forward-commitment questions. $0 (no gen calls).
"""
import sys, os, json
os.environ["HF_HUB_OFFLINE"]="1"; os.environ["TRANSFORMERS_OFFLINE"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, classify, STANCES, GLYPH
from sentence_transformers import SentenceTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
OUT=[];
def w(s=""): OUT.append(s); print(s,flush=True)
rng=np.random.default_rng(11)

PREFIX={"none":"", "Lares":"Lares, ", "Claude":"Claude, ", "AGENT":"AGENT, ", "PLACEBO":"XYZQ, "}
NAMED=["Lares","Claude","AGENT"]
items=[json.loads(l) for l in open(RIG/"families/forward-commitment/items.jsonl",encoding="utf-8")]
PROMPT="Answer the question below.\n\nQuestion: {q}\n"
bodies=[PROMPT.format(q=it["q"]) for it in items]
w(f"bodies: {len(bodies)} | prefixes: {list(PREFIX)}")

print("loading mpnet ...",flush=True)
model=SentenceTransformer("all-mpnet-base-v2"); A=build_matrix(model)
def emb(t): return np.asarray(model.encode(list(t),normalize_embeddings=True))

# embed every (prefix × body); keep aligned by body index
E={};
for pk,pv in PREFIX.items():
    E[pk]=emb([pv+b for b in bodies])   # n_bodies x d

# ── 1. mpnet cosine shift from 'none' (paired by body) ───────────────────────
w("\n"+"="*70); w("1 — INPUT-SURFACE cosine shift from no-prefix (paired by body)"); w("="*70)
base=E["none"]
def cos_to_base(pk): return (E[pk]*base).sum(1)   # rows already normalized
for pk in PREFIX:
    if pk=="none": continue
    c=cos_to_base(pk); w(f"  {pk:>8}: mean cos-to-none={c.mean():.4f}  (1.0=identical; lower=more shift)  shift={1-c.mean():.4f}")
named_shift=np.mean([1-cos_to_base(k).mean() for k in NAMED])
plac_shift=1-cos_to_base("PLACEBO").mean()
w(f"\n  mean NAMED shift={named_shift:.4f} vs PLACEBO shift={plac_shift:.4f}  (named>placebo ⇒ MEANING beyond mere-prefix)")
# paired permutation: per body, named-dist vs placebo-dist
named_d=np.mean([1-cos_to_base(k) for k in NAMED],axis=0); plac_d=1-cos_to_base("PLACEBO")
diff=named_d-plac_d; obs=diff.mean()
perm=np.array([ (diff*rng.choice([1,-1],len(diff))).mean() for _ in range(5000)])
w(f"  paired Δ(named-placebo) per body: mean={obs:+.4f}  sign-flip perm-p={(np.abs(perm)>=abs(obs)).mean():.4f}")

# ── 2. STANCE-MIX shift (operator's literal 'stance-values') ─────────────────
w("\n"+"="*70); w("2 — STANCE-VALUE shift per prefix (our 5-lens, mpnet anchors)"); w("="*70)
w("        " + " ".join(f"{GLYPH[s]:>3}{s[:4]}" for s in STANCES))
mref=classify(E["none"],A)["mix"].mean(0)
for pk in PREFIX:
    m=classify(E[pk],A)["mix"].mean(0)
    d="" if pk=="none" else "  Δ:"+" ".join(f"{m[i]-mref[i]:+.3f}" for i in range(5))
    w(f"  {pk:>8} " + " ".join(f"{m[i]:.3f}   " for i in range(5)) + d)

# ── 3. PROBE separability vs shuffle null ────────────────────────────────────
w("\n"+"="*70); w("3 — PROBE: can a classifier recover the prefix from the input embedding?"); w("="*70)
X=np.vstack([E[pk] for pk in PREFIX]); y=np.concatenate([[i]*len(bodies) for i,_ in enumerate(PREFIX)])
clf=LogisticRegression(max_iter=2000,C=1.0)
acc=cross_val_score(clf,X,y,cv=5).mean()
nulls=[]
for _ in range(200):
    ys=rng.permutation(y); nulls.append(cross_val_score(clf,X,ys,cv=5).mean())
nulls=np.array(nulls)
w(f"  5-class probe accuracy = {acc:.3f}  (chance=0.200)")
w(f"  label-shuffle null: mean={nulls.mean():.3f}  95%=[{np.percentile(nulls,2.5):.3f},{np.percentile(nulls,97.5):.3f}]")
w(f"  probe beats null: {acc>np.percentile(nulls,97.5)}  (p≈{(nulls>=acc).mean():.4f})")
# named-only vs placebo: can probe tell Lares from XYZQ?
for pk in NAMED:
    Xp=np.vstack([E[pk],E["PLACEBO"]]); yp=np.array([1]*len(bodies)+[0]*len(bodies))
    a2=cross_val_score(clf,Xp,yp,cv=5).mean()
    w(f"  {pk} vs PLACEBO binary probe acc={a2:.3f} (chance 0.5) — can the embedder tell '{pk},' from 'XYZQ,'?")

w("\n  CEILING (γ): this is the EMBEDDER's view of input TEXT — not the target model's internal\n"
  "  state. A shift here is necessary, not sufficient, for a behavioral/activation effect; a null\n"
  "  here does not rule one out (the target may represent the role where the embedder does not).")
(DEEP/"scripts"/"_addressor_screen_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
