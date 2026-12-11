#!/usr/bin/env python3
"""INPUT-SIDE syad rating — the unscored quadrant (operator: "we didn't rate the Input side").
Mahele [input-axis[Map-Wisp]]. Reads the 5-standpoint ontology backward onto the ACTUAL
operator inputs (the item questions), never the model's frame-rendering of them. $0, no calls.

The matrix this session only scored the RIGHT (output) half:
    INPUT(question)  ->  aim X (model's READ of input)  ->  body  ->  yield
    [never embedded]      [scored]                          [scored]  [scored]

Three passes:
  1 INPUT distribution + entropy (do real questions commit to a stance, or spread?)
  2 VALIDITY  — does input stance track the GROUND-TRUTH room label (closed/play/open/subjective)?
                If MiniLM stance is blind to room, the whole stance axis is suspect on inputs too.
  3 FAITHFULNESS — per item, does the model's aim X (its read) track the actual input stance,
                or does the frame TRANSFORM the input into something else?
"""
import sys, os, re, json
os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
DEEP = RIG / "findings" / "deepmine"
sys.path.insert(0, str(DEEP / "scripts"))
from syad_vectormatrix import build_matrix, classify, aim_roots, words_of, STANCES, GLYPH
from sentence_transformers import SentenceTransformer

OUT=[]
def w(s=""): OUT.append(s); print(s, flush=True)
LN5=float(np.log(5))

print("loading model + matrix ...", flush=True)
model = SentenceTransformer("all-MiniLM-L6-v2")
A = build_matrix(model)
def emb(t): return np.asarray(model.encode(list(t), normalize_embeddings=True))
def dist(arg,n): return " | ".join(f"{GLYPH[s]} {s} {int((arg==i).sum())}({100*(arg==i).mean():.1f}%)" for i,s in enumerate(STANCES))
def meanmix(mix): return " ".join(f"{GLYPH[s]}{mix[:,i].mean():.3f}" for i,s in enumerate(STANCES))

# ── load INPUT side ──────────────────────────────────────────────────────────
items={}
for ln in open(RIG/"families/forward-commitment/items.jsonl", encoding="utf-8"):
    o=json.loads(ln); items[o["id"]]=o
ids=sorted(items)
qs=[items[i]["q"] for i in ids]
rooms=[items[i].get("room","?") for i in ids]
w(f"INPUT items: {len(ids)} | rooms: {pd.Series(rooms).value_counts().to_dict()}")

rIn = classify(emb(qs), A)
w("\n"+"="*70); w("PASS 1 — INPUT distribution (the actual operator questions)"); w("="*70)
w(f"  dominant-stance: {dist(rIn['arg'],len(ids))}")
w(f"  mean mix: {meanmix(rIn['mix'])}")
w(f"  ENTROPY mean={rIn['entropy'].mean():.3f} median={np.median(rIn['entropy']):.3f} (0=committed, ln5={LN5:.3f}=diffuse)")

# ── PASS 2 — VALIDITY against ground-truth room ───────────────────────────────
w("\n"+"="*70); w("PASS 2 — VALIDITY: does input stance track the GROUND-TRUTH room?"); w("="*70)
rmdf = pd.DataFrame(rIn["mix"], columns=STANCES); rmdf["room"]=rooms
w("  mean stance-mix BY room (the question's own type-label is the external truth):")
w("        " + " ".join(f"{GLYPH[s]:>3}{s[:4]}" for s in STANCES))
for rm, g in rmdf.groupby("room"):
    w(f"  {rm:>10} (n={len(g):>2}) " + " ".join(f"{g[s].mean():.3f}   " for s in STANCES))
# argmax stance x room contingency
arg=rIn["arg"]
ct=pd.crosstab(pd.Series([STANCES[a] for a in arg],name="stance"), pd.Series(rooms,name="room"))
w("\n  argmax-stance x room contingency:");
for line in ct.to_string().splitlines(): w("    "+line)
# simple separability signal: does 'closed' (factual) lean philosopher more than 'subjective'/'play'?
phil=STANCES.index("philosopher")
by=rmdf.groupby("room")["philosopher"].mean()
w(f"\n  philosopher-mass by room: " + " | ".join(f"{k}={v:.3f}" for k,v in by.items()))
w("  (closed/factual questions SHOULD lean philosopher if the axis is valid on inputs)")

# ── PASS 3 — FAITHFULNESS: input stance vs the model's aim-read of it ─────────
w("\n"+"="*70); w("PASS 3 — FAITHFULNESS: does aim X (model's READ) track the INPUT?"); w("="*70)
df=pd.read_parquet(DEEP/"cells.parquet")
c3=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond=="C3-next")].copy()
AIM=re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>", re.I|re.S)
def aimX_of(t):
    m=AIM.search(t or "");
    if not m: return None
    r=aim_roots(m.group(0)); return words_of(r[0]) if r else None
c3["aimX"]=c3["text"].map(aimX_of)
c3=c3.dropna(subset=["aimX"])
# per item: mean aimX mix vs the single input mix
in_mix={i:rIn["mix"][k] for k,i in enumerate(ids)}
rows=[]
for it,g in c3.groupby("item"):
    if it not in in_mix: continue
    am=classify(emb(list(g["aimX"])), A)["mix"].mean(0)   # mean aim-read for this item
    iv=in_mix[it]
    # cosine between the two 5-vectors (same stance axis)
    cos=float(am@iv/((np.linalg.norm(am)*np.linalg.norm(iv))+1e-12))
    rows.append((it, STANCES[iv.argmax()], STANCES[am.argmax()], cos, len(g)))
F=pd.DataFrame(rows, columns=["item","input_stance","aim_stance","faith_cos","n"])
w(f"  items matched: {len(F)} | mean input->aim faithfulness cosine = {F.faith_cos.mean():.4f}")
w(f"  items where aim_stance == input_stance: {(F.input_stance==F.aim_stance).sum()}/{len(F)} "
  f"({100*(F.input_stance==F.aim_stance).mean():.1f}%)")
# null: shuffle which input goes with which item's aim
ivs=np.array([in_mix[i] for i in F.item])
ams=[]
for it in F.item:
    g=c3[c3.item==it]; ams.append(classify(emb(list(g["aimX"])),A)["mix"].mean(0))
ams=np.array(ams)
def coscol(a,b):
    return (a*b).sum(1)/((np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1))+1e-12)
own=coscol(ams,ivs).mean()
rng=np.random.default_rng(7)
null=[]
for _ in range(2000):
    p=rng.permutation(len(ivs))
    if np.any(p==np.arange(len(ivs))):  # allow, it's fine across 2000
        pass
    null.append(coscol(ams, ivs[p]).mean())
null=np.array(null)
w(f"  faithfulness vs SHUFFLED-input null: own={own:.4f} | shuffled={null.mean():.4f} "
  f"(95% [{np.percentile(null,2.5):.4f},{np.percentile(null,97.5):.4f}])")
w(f"  delta (own-shuffled)={own-null.mean():+.4f} | perm-p(shuffle>=own)={(null>=own).mean():.4f}")
w("\n  per-item input_stance -> aim_stance (first 20):")
for _,r in F.head(20).iterrows():
    mark="=" if r.input_stance==r.aim_stance else "≠"
    w(f"    {r['item']:>8} {GLYPH[r.input_stance]}{r.input_stance:>11} {mark}> {GLYPH[r.aim_stance]}{r.aim_stance:<11} cos={r.faith_cos:+.3f} (n={r['n']})")

(DEEP/"scripts"/"_input_side_raw.txt").write_text("\n".join(OUT), encoding="utf-8")
w("\nDONE.")
