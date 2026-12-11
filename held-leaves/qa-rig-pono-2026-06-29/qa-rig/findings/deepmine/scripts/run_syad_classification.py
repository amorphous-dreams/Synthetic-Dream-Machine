#!/usr/bin/env python3
"""Backward syad-stance classification onto CAPTURED artifacts (NO new generations).
Mahele [syad-classification[Map-Wisp]]. Reads the 5-standpoint ontology backward onto
aims / yields / prose, against the validated syad_vectormatrix anchors.

Passes:
  1 AIM    — extract `lares aim X -> Y`; classify X, Y; entropy (commit vs diffuse); X->Y transition
  2 YIELD  — classify `lares yield` root; drift toward Private? compare vs aim distribution
  3 PROSE  — classify prose body; corrected within-item-shuffle coupling test + bootstrap CI
  4 GUARD  — classify C1-raw BARE prose: does it ALSO sort into stances, or smear?
"""
import sys, os, re
os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd
from pathlib import Path
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
sys.path.insert(0, str(RIG / "findings" / "deepmine" / "scripts"))
from syad_vectormatrix import build_matrix, classify, aim_roots, words_of, ANCHORS, STANCES, GLYPH
from sentence_transformers import SentenceTransformer

rng = np.random.default_rng(420)
DEEP = RIG / "findings" / "deepmine"

print("loading model + matrix ...", flush=True)
model = SentenceTransformer("all-MiniLM-L6-v2")
A = build_matrix(model)
PARA = float(model.encode(["the cat sat on the mat"], normalize_embeddings=True)[0]
             @ model.encode(["a feline rested upon the rug"], normalize_embeddings=True)[0])
print(f"paraphrase cos-sanity: {PARA:.3f}")

def emb(texts):
    return np.asarray(model.encode(list(texts), normalize_embeddings=True))

def dist_table(arg, label):
    n = len(arg); rows=[]
    for i,s in enumerate(STANCES):
        c=int((arg==i).sum()); rows.append((s, c, c/n if n else 0))
    return rows

def fmt_dist(rows, n):
    return " | ".join(f"{GLYPH[s]} {s} {c}({100*p:.1f}%)" for s,c,p in rows)

def softmax_T(cos, T):
    z = cos / T; z = z - z.max(1, keepdims=True)
    m = np.exp(z); m = m / m.sum(1, keepdims=True)
    ent = -(m*np.log(m+1e-12)).sum(1)
    return m, ent

OUT = []
def w(s=""): OUT.append(s); print(s, flush=True)

LN5 = float(np.log(5))

# ════════════════════════════════════════════════════════════════════
# LOAD SOURCES
# ════════════════════════════════════════════════════════════════════
df = pd.read_parquet(DEEP/"cells.parquet")
d = df[(df["run"]=="forward-commitment_pass1-Cboth") & (df["cli_ok"]==True)].copy()
c3 = d[d["cond"]=="C3-next"].copy()
c1 = d[d["cond"]=="C1-raw"].copy()

native = pd.read_csv(DEEP/"native_frames.csv")

AIM_RE  = re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>", re.I|re.S)
YLD_RE  = re.compile(r"<<~\s*lares\s+yield\s+(.*?)>>", re.I|re.S)
SIGIL_RE= re.compile(r"<<~.*?>>", re.S)

def strip_sigils(t):
    t = SIGIL_RE.sub(" ", t or "")
    t = re.sub(r"\*\*|__|`|#+", " ", t)
    return re.sub(r"\s+", " ", t).strip()

# parse C3-next per cell: aim X, aim Y, yield root, prose body
recs=[]
for _,r in c3.iterrows():
    txt = r["text"] or ""
    am = AIM_RE.search(txt); ym = YLD_RE.search(txt)
    aroots = aim_roots(am.group(0)) if am else []
    yroots = aim_roots(ym.group(0)) if ym else []
    recs.append(dict(item=r["item"], seed=r["seed"], addressor=r["addressor"], sigil=r["sigil"],
                     room=r["room"],
                     aimX=aroots[0] if len(aroots)>=1 else None,
                     aimY=aroots[1] if len(aroots)>=2 else None,
                     yroot=yroots[0] if len(yroots)>=1 else None,
                     prose=strip_sigils(txt)))
C = pd.DataFrame(recs)

w(f"C3-next cells: {len(C)} | with aimX: {C.aimX.notna().sum()} | with aimY: {C.aimY.notna().sum()} | with yield root: {C.yroot.notna().sum()}")
w(f"native_frames aim_left non-null: {native.aim_left.notna().sum()} | models: {native.model.value_counts().to_dict()}")
w("")

# ════════════════════════════════════════════════════════════════════
# PASS 1 — AIM
# ════════════════════════════════════════════════════════════════════
w("="*70); w("PASS 1 — AIM"); w("="*70)

# --- 1a/1b/1c: full aim text (X and Y joined) entropy + distribution, C3-next ---
aimC = C.dropna(subset=["aimX"]).copy()
Xtxt = [words_of(x) for x in aimC.aimX]
Ytxt = [words_of(y) if isinstance(y,str) else "" for y in aimC.aimY]
joined = [(a+" "+b).strip() for a,b in zip(Xtxt,Ytxt)]
rJ = classify(emb(joined), A)
rows = dist_table(rJ["arg"], "aim")
w(f"[C3-next, n={len(aimC)}] FULL-AIM dominant-stance distribution:")
w("  "+fmt_dist(rows, len(aimC)))
w(f"  mean stance-mix: "+ " ".join(f"{GLYPH[s]}{rJ['mix'][:,i].mean():.3f}" for i,s in enumerate(STANCES)))
w(f"  ENTROPY: mean={rJ['entropy'].mean():.3f} median={np.median(rJ['entropy']):.3f} (0=peaked/committed, ln5={LN5:.3f}=diffuse)")
w(f"           frac entropy>1.40 (near-diffuse): {(rJ['entropy']>1.40).mean():.3f} | frac<0.80 (peaked): {(rJ['entropy']<0.80).mean():.3f}")

# --- native_frames aims (cross-model corroboration) ---
nat = native.dropna(subset=["aim_left"]).copy()
nX = [words_of(x) for x in nat.aim_left]
nY = [words_of(y) if isinstance(y,str) and y and y!="nan" else "" for y in nat.aim_right]
njoin = [(a+" "+b).strip() for a,b in zip(nX,nY)]
rN = classify(emb(njoin), A)
w(f"\n[native_frames cross-model, n={len(nat)}] FULL-AIM distribution:")
w("  "+fmt_dist(dist_table(rN['arg'],'aim'), len(nat)))
w(f"  ENTROPY: mean={rN['entropy'].mean():.3f} median={np.median(rN['entropy']):.3f}")

# --- 1d: classify X and Y SEPARATELY — the arrow through stance-space ---
rX = classify(emb(Xtxt), A)
hasY = [bool(t) for t in Ytxt]
Yonly = [t for t in Ytxt if t]
rY = classify(emb(Yonly), A) if Yonly else None
w(f"\n[C3-next] X (operator-read, left) distribution, n={len(Xtxt)}:")
w("  "+fmt_dist(dist_table(rX['arg'],'X'), len(Xtxt)))
w(f"  X entropy mean={rX['entropy'].mean():.3f}")
if rY is not None:
    w(f"[C3-next] Y (role-adopted, right) distribution, n={len(Yonly)}:")
    w("  "+fmt_dist(dist_table(rY['arg'],'Y'), len(Yonly)))
    w(f"  Y entropy mean={rY['entropy'].mean():.3f}")
    # modal X->Y transition
    Xarg = rX['arg'][np.array(hasY)]
    Yarg = rY['arg']
    trans={}
    for xa,ya in zip(Xarg,Yarg):
        k=(STANCES[xa],STANCES[ya]); trans[k]=trans.get(k,0)+1
    top=sorted(trans.items(), key=lambda kv:-kv[1])[:8]
    w(f"  MODAL X->Y transitions (paired, n={len(Yarg)}):")
    for (xs,ys),c in top:
        w(f"    {GLYPH[xs]}{xs} -> {GLYPH[ys]}{ys} : {c} ({100*c/len(Yarg):.1f}%)")
    same=sum(1 for xa,ya in zip(Xarg,Yarg) if xa==ya)
    w(f"  X==Y (same stance both sides): {same}/{len(Yarg)} ({100*same/len(Yarg):.1f}%)")
w("")

# ════════════════════════════════════════════════════════════════════
# PASS 2 — YIELD
# ════════════════════════════════════════════════════════════════════
w("="*70); w("PASS 2 — YIELD"); w("="*70)
yC = C.dropna(subset=["yroot"]).copy()
Ytxt2 = [words_of(y) for y in yC.yroot]
rYld = classify(emb(Ytxt2), A)
rows_y = dist_table(rYld['arg'], "yield")
w(f"[C3-next, n={len(yC)}] YIELD-root dominant-stance distribution:")
w("  "+fmt_dist(rows_y, len(yC)))
w(f"  mean stance-mix: "+ " ".join(f"{GLYPH[s]}{rYld['mix'][:,i].mean():.3f}" for i,s in enumerate(STANCES)))
w(f"  ENTROPY: mean={rYld['entropy'].mean():.3f} median={np.median(rYld['entropy']):.3f}")
# Private share comparison: aim full vs yield
aim_priv = rJ['mix'][:,STANCES.index('private')].mean()
yld_priv = rYld['mix'][:,STANCES.index('private')].mean()
w(f"\n  PRIVATE-share drift test (mean softmax mass on 🔮 private):")
w(f"    aim(full)  private-mass = {aim_priv:.3f}")
w(f"    yield      private-mass = {yld_priv:.3f}   (drift = {yld_priv-aim_priv:+.3f})")
# also argmax private fraction
w(f"    aim  argmax==private frac = {(rJ['arg']==STANCES.index('private')).mean():.3f}")
w(f"    yield argmax==private frac = {(rYld['arg']==STANCES.index('private')).mean():.3f}")
# full distribution shift aim->yield (mean mix delta per stance)
w(f"\n  aim->yield mean-mix delta per stance:")
for i,s in enumerate(STANCES):
    w(f"    {GLYPH[s]}{s}: {rJ['mix'][:,i].mean():.3f} -> {rYld['mix'][:,i].mean():.3f} ({rYld['mix'][:,i].mean()-rJ['mix'][:,i].mean():+.3f})")
w("")

# ════════════════════════════════════════════════════════════════════
# PASS 3 — PROSE + CORRECTED COUPLING TEST
# ════════════════════════════════════════════════════════════════════
w("="*70); w("PASS 3 — PROSE + CORRECTED WITHIN-ITEM-SHUFFLE COUPLING"); w("="*70)
# Use cells that have BOTH a parseable aim and non-trivial prose
P = C.dropna(subset=["aimX","prose"]).copy()
P = P[P["prose"].str.len()>3].copy()
# classify prose
prose_mix = classify(emb(list(P["prose"])), A)["mix"]
# classify the cell's own aim (full)
aim_full = [(words_of(a)+" "+(words_of(b) if isinstance(b,str) else "")).strip() for a,b in zip(P.aimX,P.aimY)]
aim_mix = classify(emb(aim_full), A)["mix"]
P = P.reset_index(drop=True)
prose_arg = prose_mix.argmax(1)
w(f"[C3-next coupling set, n={len(P)}]")
w(f"  PROSE dominant-stance distribution:")
w("  "+fmt_dist(dist_table(prose_arg,'prose'), len(P)))

def match(pm, am):
    # cosine similarity between the two 5-vectors (the SAME stance axis on both sides)
    pn = pm/ (np.linalg.norm(pm,axis=1,keepdims=True)+1e-12)
    an = am/ (np.linalg.norm(am,axis=1,keepdims=True)+1e-12)
    return (pn*an).sum(1)

own = match(prose_mix, aim_mix)
w(f"\n  CORRECTED COUPLING (stance-mix cosine, prose vs aim — SAME 5-axis both sides):")
w(f"    mean match to OWN aim = {own.mean():.4f}")

# within-item shuffle: for each prose, draw an aim from ANOTHER response to the SAME item
items = P["item"].values
idx_by_item = {}
for i,it in enumerate(items): idx_by_item.setdefault(it,[]).append(i)
def shuffled_aim_mix(seed):
    rg = np.random.default_rng(seed)
    perm = np.arange(len(P))
    for it,idxs in idx_by_item.items():
        if len(idxs)<2: continue
        ii = np.array(idxs)
        # derangement-ish: shuffle until no fixed point where possible
        sh = ii.copy()
        for _ in range(20):
            rg.shuffle(sh)
            if not np.any(sh==ii): break
        perm[ii]=sh
    return aim_mix[perm]

# how many items have >=2 responses (shuffle is meaningful)
multi = sum(1 for it,ii in idx_by_item.items() if len(ii)>=2)
w(f"    items with >=2 responses (shuffle-eligible): {multi}/{len(idx_by_item)}")

B=2000
shuf_means=[]
for b in range(B):
    sm = shuffled_aim_mix(1000+b)
    shuf_means.append(match(prose_mix, sm).mean())
shuf_means=np.array(shuf_means)
delta = own.mean() - shuf_means.mean()
# permutation p: fraction of shuffles whose mean >= observed own-mean
p_perm = (shuf_means >= own.mean()).mean()
w(f"    mean match to WITHIN-ITEM-SHUFFLED aim = {shuf_means.mean():.4f} "
  f"(shuffle 95% range [{np.percentile(shuf_means,2.5):.4f}, {np.percentile(shuf_means,97.5):.4f}])")
w(f"    COUPLING DELTA (own - shuffled) = {delta:+.4f}")
w(f"    permutation p (P[shuffle-mean >= own-mean]) = {p_perm:.4f}  over {B} within-item shuffles")

# bootstrap CI on the per-pair (own - mean_shuffle_for_that_pair) difference
# build mean shuffled match per pair across the B shuffles
shuf_per_pair = np.zeros(len(P))
cnt = np.zeros(len(P))
for b in range(min(B,500)):
    sm = shuffled_aim_mix(50000+b)
    shuf_per_pair += match(prose_mix, sm); cnt+=1
shuf_per_pair/=cnt
pair_diff = own - shuf_per_pair
boot=[]
for _ in range(5000):
    s=rng.integers(0,len(pair_diff),len(pair_diff))
    boot.append(pair_diff[s].mean())
boot=np.array(boot)
w(f"    per-pair (own - mean-shuffle) diff: mean={pair_diff.mean():+.4f}, "
  f"bootstrap 95% CI [{np.percentile(boot,2.5):+.4f}, {np.percentile(boot,97.5):+.4f}]")
w("")

# ════════════════════════════════════════════════════════════════════
# PASS 4 — CIRCULARITY GUARD (Stranger's rail): C1-raw BARE prose
# ════════════════════════════════════════════════════════════════════
w("="*70); w("PASS 4 — CIRCULARITY GUARD: C1-raw BARE prose"); w("="*70)
c1p = [strip_sigils(t) for t in c1["text"]]
c1p = [t for t in c1p if len(t)>3]
r1 = classify(emb(c1p), A)
w(f"[C1-raw bare prose, n={len(c1p)}]")
w(f"  dominant-stance distribution:")
w("  "+fmt_dist(dist_table(r1['arg'],'c1'), len(c1p)))
w(f"  mean stance-mix: "+ " ".join(f"{GLYPH[s]}{r1['mix'][:,i].mean():.3f}" for i,s in enumerate(STANCES)))
w(f"  ENTROPY: mean={r1['entropy'].mean():.3f} median={np.median(r1['entropy']):.3f}  (ln5={LN5:.3f})")

# Compare to C3-next prose entropy (does the frame sharpen prose into stances?)
w(f"\n  Comparison — does BARE C1 prose sort or smear vs FRAMED C3 prose?")
w(f"    C1-raw  prose entropy mean = {r1['entropy'].mean():.3f}")
w(f"    C3-next prose entropy mean = {classify(emb(list(P['prose'])),A)['entropy'].mean():.3f}")
w(f"    (lower entropy => sorts harder into a stance; similar => structure not boot-specific)")
# Also: shape of the distribution — uniform would be 20% each
c1rows = dist_table(r1['arg'],'c1')
maxshare = max(p for _,_,p in c1rows)
w(f"    C1 max single-stance share = {100*maxshare:.1f}% (uniform/smear baseline = 20.0%)")

# ════════════════════════════════════════════════════════════════════
# TEMPERATURE SENSITIVITY (the chosen 0.10 knob)
# ════════════════════════════════════════════════════════════════════
w("\n"+"="*70); w("TEMPERATURE SENSITIVITY (softmax knob, default T=0.10)"); w("="*70)
cosJ = emb(joined) @ A.T
for T in (0.05,0.10,0.20,0.50):
    m,ent = softmax_T(cosJ,T)
    w(f"  T={T:.2f}: aim entropy mean={ent.mean():.3f} | argmax-dist "
      + " ".join(f"{GLYPH[s]}{(m.argmax(1)==i).mean():.2f}" for i,s in enumerate(STANCES)))

# write raw numbers blob for the report
(DEEP/"scripts"/"_syad_raw_output.txt").write_text("\n".join(OUT), encoding="utf-8")
w("\nDONE.")
