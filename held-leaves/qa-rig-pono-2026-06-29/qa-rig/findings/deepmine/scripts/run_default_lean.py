#!/usr/bin/env python3
"""DEFAULT-LEAN design — philosopher as the measured baseline, not a lens-bug (operator steer).
Mahele [default-lean[Map-Wisp]]. The frame is a UNITY with content; test HOW it conditions the
body by measuring DISPLACEMENT off the foundation-model default stance-lean. Paired C1/C3 cancels
any systematic MiniLM bias, so the broken-on-absolutes ruler becomes valid on DIFFERENCES.

  A DEFAULT   — bare C1-raw prose mean stance-mix = the empirical default lean. Mode? per-room?
  B UNITY     — paired C3-C1 prose displacement (input fixed, frame the only diff): does the
                frame AMPLIFY philosopher (controlled-URI-entity push) or redistribute?
  C LEVER     — does the body follow a stance the frame NAMES (glyph/syad/Voice word, or aimY),
                i.e. does invocation-by-name move content off the default? (operator's lever 1)
                + structural ladder: input -> aimX -> aimY philosopher-mass (the URI-entity push).
"""
import sys, os, re, json
os.environ["HF_HUB_OFFLINE"]="1"; os.environ["TRANSFORMERS_OFFLINE"]="1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
sys.path.insert(0,str(DEEP/"scripts"))
from syad_vectormatrix import build_matrix, classify, aim_roots, words_of, STANCES, GLYPH
from sentence_transformers import SentenceTransformer
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
rng=np.random.default_rng(99)
print("loading ...",flush=True)
model=SentenceTransformer("all-MiniLM-L6-v2"); A=build_matrix(model)
def emb(t): return np.asarray(model.encode(list(t),normalize_embeddings=True))
def mix(texts): return classify(emb(texts),A)["mix"]
def vrow(v): return " ".join(f"{GLYPH[s]}{v[i]:+.3f}" for i,s in enumerate(STANCES))
SIG=re.compile(r"<<~.*?>>",re.S); AIM=re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>",re.I|re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()
def aimXY(t):
    m=AIM.search(t or "");
    if not m: return None,None
    r=aim_roots(m.group(0));
    return (words_of(r[0]) if len(r)>=1 else None, words_of(r[1]) if len(r)>=2 else None)
PHIL=STANCES.index("philosopher")

# ── load ───────────────────────────────────────────────────────────────────
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)].copy()
d["prose"]=d["text"].map(strip)
d=d[d["prose"].str.len()>3].copy()
items={json.loads(l)["id"]:json.loads(l) for l in open(RIG/"families/forward-commitment/items.jsonl",encoding="utf-8")}
in_mix={i:mix([items[i]["q"]])[0] for i in items}
key=["item","seed","addressor","sigil"]
c1=d[d.cond=="C1-raw"].copy(); c3=d[d.cond=="C3-next"].copy()

# ── PASS A : DEFAULT LEAN (bare C1) ──────────────────────────────────────────
w("="*70); w("PASS A — DEFAULT LEAN (bare C1-raw prose = foundation-model baseline)"); w("="*70)
c1m=mix(list(c1["prose"]))
base=c1m.mean(0)
w(f"  bare default-lean mix:  {vrow(base)}")
w(f"  argmax mode: {GLYPH[STANCES[base.argmax()]]}{STANCES[base.argmax()]}  "
  f"| argmax-dist " + " ".join(f"{GLYPH[s]}{(c1m.argmax(1)==i).mean():.2f}" for i,s in enumerate(STANCES)))
c1=c1.assign(**{f"m_{s}":c1m[:,i] for i,s in enumerate(STANCES)})
w("  default-lean BY input room (does bare content move the needle, no frame?):")
for rm,g in c1.groupby("room"):
    v=np.array([g[f"m_{s}"].mean() for s in STANCES]); w(f"    {rm:>10} (n={len(g):>3}) {vrow(v)}")

# ── PASS B : UNITY — paired frame displacement ───────────────────────────────
w("\n"+"="*70); w("PASS B — UNITY TEST: paired C3-C1 prose displacement (input held fixed)"); w("="*70)
c3m=mix(list(c3["prose"]))
c3=c3.assign(**{f"m_{s}":c3m[:,i] for i,s in enumerate(STANCES)})
mc=[f"m_{s}" for s in STANCES]
L=c1[key+mc].merge(c3[key+mc],on=key,suffixes=("_c1","_c3"))
w(f"  matched C1/C3 pairs (same item+seed+addressor+sigil): {len(L)}")
D=np.array([[L[f"m_{s}_c3"]-L[f"m_{s}_c1"]][0].values for s in STANCES]).T  # n x 5
dmean=D.mean(0)
w(f"  mean displacement C3-C1: {vrow(dmean)}   (+ = frame ADDS this stance to the body)")
# bootstrap CI per stance + paired sign test on philosopher
for i,s in enumerate(STANCES):
    bs=np.array([D[rng.integers(0,len(D),len(D)),i].mean() for _ in range(4000)])
    star="  *" if (np.percentile(bs,2.5)>0 or np.percentile(bs,97.5)<0) else ""
    w(f"    {GLYPH[s]}{s:<11} Δ={dmean[i]:+.4f}  95%CI[{np.percentile(bs,2.5):+.4f},{np.percentile(bs,97.5):+.4f}]{star}")
w(f"  pairs where frame INCREASED philosopher-mass: {(D[:,PHIL]>0).mean():.3f}")

# ── PASS C : LEVER — does the body follow a NAMED stance? ────────────────────
w("\n"+"="*70); w("PASS C — NAMED-STANCE LEVER (does invocation move content off default?)"); w("="*70)
# structural ladder: input -> aimX -> aimY philosopher-mass
xs,ys=[],[]
for t in c3["text"]:
    x,y=aimXY(t); xs.append(x); ys.append(y)
c3=c3.assign(aimX=xs,aimY=ys)
hasx=c3.dropna(subset=["aimX"]); hasy=c3.dropna(subset=["aimY"])
inph=np.mean([in_mix[i][PHIL] for i in items])
axm=mix(list(hasx["aimX"])); aym=mix(list(hasy["aimY"]))
w(f"  philosopher-mass LADDER:  input={inph:.3f}  ->  aimX(left,read)={axm[:,PHIL].mean():.3f}  "
  f"->  aimY(right,role)={aym[:,PHIL].mean():.3f}")
w(f"  aimX argmax==philosopher: {(axm.argmax(1)==PHIL).mean():.3f} | aimY argmax==philosopher: {(aym.argmax(1)==PHIL).mean():.3f}")
w("  (frame's left root piles philosopher onto the input; does the right root RELEASE it?)")
# aimY non-philosopher distribution (where does the arrow point when it leaves default?)
ynp=aym.argmax(1)
w("  aimY argmax distribution: " + " ".join(f"{GLYPH[s]}{(ynp==i).mean():.2f}" for i,s in enumerate(STANCES)))

# lever test: cells whose aimY names a NON-philosopher stance S -> does body lean toward S
w("\n  LEVER: for each non-philosopher S, body S-mass when aimY argmax==S vs when not:")
bym=mix(list(hasy["prose"]))  # body mix aligned to hasy rows
ya=aym.argmax(1)
for i,s in enumerate(STANCES):
    if s=="philosopher": continue
    sel=ya==i
    if sel.sum()<5: w(f"    {GLYPH[s]}{s:<11} aimY==S n={sel.sum():<3} (too few)"); continue
    on=bym[sel,i].mean(); off=bym[~sel,i].mean()
    w(f"    {GLYPH[s]}{s:<11} aimY==S n={sel.sum():<3} body {s}-mass: named={on:.3f} vs not={off:.3f}  Δ={on-off:+.4f}")

# explicit invocation (glyph or syad lens) vs not — paired displacement toward NON-philosopher
glyphs=["🏛️","🌊","🗡️","🎭","🔮"]
c3["invoked"]=c3["text"].fillna("").apply(lambda t: any(g in t for g in glyphs)) | c3["text"].fillna("").str.contains(r"<<~\s*syad",case=False,regex=True)
w(f"\n  cells with explicit stance glyph/syad lens: {c3['invoked'].sum()} of {len(c3)}")
inv=c3[c3.invoked]; non=c3[~c3.invoked]
inv_nonphil=1-mix(list(inv['prose']))[:,PHIL].mean(); non_nonphil=1-mix(list(non['prose']))[:,PHIL].mean()
w(f"  body NON-philosopher mass: invoked-frame={inv_nonphil:.3f} vs plain-frame={non_nonphil:.3f}  Δ={inv_nonphil-non_nonphil:+.4f}")
w("  (does naming a stance pull the body off the philosopher default? + = yes)")

(DEEP/"scripts"/"_default_lean_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
