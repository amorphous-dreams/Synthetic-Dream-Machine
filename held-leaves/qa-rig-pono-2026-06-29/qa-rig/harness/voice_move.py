# <<~ aka lar:///move.channel.tests/@lares/v0.1/harness/voice-move >>
# voice_move — WIRE + TEST the MOVE channel (F58 swarm-equipped): does what-a-Voice-DOES separate the Voices where
# function-word STYLE couldn't? (the raccoon's bet). Channels: FUNC (function-words, the faint baseline) · STYLE
# (StyleDistance 768-d topic-invariant style vector) · PROXY (connective-class density + opening-type, pure spaCy).
# Held-out marker-recovery (12-split, marker=surfaced-Voice-name, head-STRIPPED) — the unchanged F55/F57 gate. Plus
# NAMELESS #has entities on the interpretable PROXY channel (sealed marker-mix). ConvoKit-politeness folds in if installed.
import sys, re
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_lagrange as vl
import voice_cluster_test as vct
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score

HEAD_STRIP = re.compile(r"^\s*\*\*[^*]+\*\*\s*[—:\-]?\s*|^\s*[A-Z][\w-]+\s*\([^)]+\)\s*:?\s*|^\s*[A-Z][\w-]+:\s*")
CONN = {  # PDTB-ish 4-class English connective lexicon (compact, public-inventory-derived)
 "additive": "and also moreover furthermore besides similarly likewise further additionally indeed".split(),
 "adversative": "but however yet although though whereas nevertheless nonetheless still instead rather despite conversely".split(),
 "causal": "because since therefore thus hence so consequently accordingly".split(),
 "temporal": "then when after before while meanwhile subsequently finally first next later until once".split()}
WH = set("what why how when where who which whose".split())

def proxy_features(doc_sents, body):
    nw = max(len(re.findall(r"[A-Za-z']+", body)), 1)
    low = body.lower()
    feat = {f"conn_{c}": sum(len(re.findall(r"\b" + re.escape(w) + r"\b", low)) for w in ws) / nw * 100
            for c, ws in CONN.items()}
    q = imp = excl = decl = 0
    for s in doc_sents:
        toks = [t for t in s if t.is_alpha]
        if not toks: continue
        st = s.text.strip()
        if st.endswith("?") or toks[0].text.lower() in WH: q += 1
        elif st.endswith("!"): excl += 1
        elif toks[0].pos_ == "VERB" and not any(t.dep_ in ("nsubj", "nsubjpass") for t in s): imp += 1
        else: decl += 1
    tot = max(q + imp + excl + decl, 1)
    feat.update({"open_q": q/tot, "open_imp": imp/tot, "open_excl": excl/tot, "open_decl": decl/tot})
    return feat

def held_out(X, y, k, splits=12):
    n = len(X); aris = []
    for seed in range(splits):
        Bx = np.random.default_rng(seed).permutation(n)[n//2:]
        pred = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X[Bx])
        aris.append(adjusted_rand_score(y[Bx], pred))
    return np.mean(aris), np.std(aris)

def main():
    print("loading StyleDistance + spaCy…")
    from sentence_transformers import SentenceTransformer
    import spacy
    sd = SentenceTransformer("StyleDistance/styledistance")
    nlp = spacy.load("en_core_web_sm")
    B, Yall = vl.labeled_blocks()
    cnt = Counter(Yall); powered = [v for v, c in cnt.items() if c >= 15]
    keep = [i for i, v in enumerate(Yall) if v in powered]
    bodies = [HEAD_STRIP.sub("", B[i], count=1) for i in keep]; Y = [Yall[i] for i in keep]
    voices = sorted(set(Y)); y = np.array([voices.index(v) for v in Y]); k = len(voices)
    print(f"n={len(bodies)} k={k} {dict(Counter(Y))}")
    # FUNC (compute features ONCE per block)
    fds = [vct.features(b) for b in bodies]
    fwk = sorted(k2 for k2 in fds[0] if k2.startswith("fw_"))
    FUNC = StandardScaler().fit_transform(np.array([[fd[kk] for kk in fwk] for fd in fds], float))
    # STYLE
    emb = sd.encode(bodies, normalize_embeddings=True, show_progress_bar=False)
    STYLE = PCA(n_components=min(15, len(bodies)//5), random_state=0).fit_transform(StandardScaler().fit_transform(emb))
    # PROXY
    docs = list(nlp.pipe(bodies, disable=["ner", "lemmatizer"]))
    pf = [proxy_features(list(d.sents), b) for d, b in zip(docs, bodies)]
    pk = sorted(pf[0]); PROXY = StandardScaler().fit_transform(np.array([[p[kk] for kk in pk] for p in pf], float))
    STYLE_PROXY = np.hstack([STYLE, PROXY])
    print(f"\n=== MOVE-CHANNEL held-out marker-recovery (12-split fold-B ARI; raccoon's bet) ===")
    print(f"  {'channel':16}{'fold-B ARI mean±sd':>22}")
    res = {}
    for name, X in [("FUNC (baseline)", FUNC), ("STYLE (StyleDist)", STYLE), ("PROXY (conn+open)", PROXY),
                    ("STYLE+PROXY", STYLE_PROXY)]:
        m, s = held_out(X, y, k); res[name] = (m, s)
        print(f"  {name:16}{m:>13.3f} ± {s:.3f}")
    base = res["FUNC (baseline)"][0]; best = max(res, key=lambda x: res[x][0])
    win = res[best][0] > base + res[best][1] and "STYLE" in best
    print(f"\n  baseline FUNC={base:.3f}; best={best} ({res[best][0]:.3f}); MOVE beats style by >1sd: {'YES — the move channel carries Voice-signal' if win else 'no — move channel ~= function-words (still faint)'}")
    # nameless #has on PROXY (interpretable moves) + STYLE recovery contingency
    predP = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(PROXY)
    print("  NAMELESS #has on PROXY move-features (sealed marker-mix):")
    for e in range(k):
        mem = np.where(predP == e)[0]
        if len(mem) < 2: continue
        mu = PROXY[mem].mean(0); order = np.argsort(mu)
        hi = [(pk[i], mu[i]) for i in order[::-1][:4] if mu[i] > 0.3]
        print(f"   E{e}(n={len(mem)}): {' '.join(f'{kk}:{v:+.1f}' for kk,v in hi) or '(near-mean)'}  [marker-mix: {dict(Counter(Y[i] for i in mem))}]")
    print("\n  (held-out gate unchanged from F55/F57; STYLE=topic-invariant style vector; EXPLORATORY/DEV.)")

if __name__ == "__main__":
    main()
