# <<~ aka lar:///gate.nested.hardened/@lares/v0.1/harness/voice-nested-cv >>
# voice_nested_cv — ENACT the high-confidence upgrade (F66 top pick): HARDEN the marker-recovery gate with NESTED CV.
# The F59 claim ("the MOVE channel beats function-words") evaluated each channel separately on held-out folds — but
# the honest claim is "DATA-DRIVEN channel SELECTION generalizes": inner-CV picks the best channel on train folds,
# outer-CV scores that selection on UNTOUCHED folds. If the inner loop reliably selects the move-channel AND its
# outer-fold recovery holds, the result survives the strongest leakage test. Outer/inner folds are disjoint, so
# selection-markers ≠ scoring-markers by construction (F66's leakage caveat honored). sklearn-only, CPU.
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
from sklearn.model_selection import StratifiedKFold
from sklearn.metrics import adjusted_rand_score

HEAD_STRIP = re.compile(r"^\s*\*\*[^*]+\*\*\s*[—:\-]?\s*|^\s*[A-Z][\w-]+\s*\([^)]+\)\s*:?\s*|^\s*[A-Z][\w-]+:\s*")
CONN = {"additive": "and also moreover furthermore besides".split(), "adversative": "but however yet although though whereas".split(),
        "causal": "because since therefore thus hence so".split(), "temporal": "then when after before while finally".split()}
WH = set("what why how when where who which".split())

def proxy(b):
    nw = max(len(re.findall(r"[A-Za-z']+", b)), 1); low = b.lower()
    f = {f"c_{c}": sum(len(re.findall(r'\b'+w+r'\b', low)) for w in ws)/nw*100 for c, ws in CONN.items()}
    sents = [s for s in re.split(r"(?<=[.!?])\s+", b) if s.strip()]
    f["q"] = sum(1 for s in sents if s.strip().endswith("?") or (s.split() and s.split()[0].lower() in WH))/max(len(sents), 1)
    f["x"] = sum(1 for s in sents if s.strip().endswith("!"))/max(len(sents), 1)
    return f

def cluster_ari(X, y, k):
    return adjusted_rand_score(y, AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X))

def main():
    print("loading StyleDistance…")
    from sentence_transformers import SentenceTransformer
    sd = SentenceTransformer("StyleDistance/styledistance")
    B, Yall = vl.labeled_blocks()
    cnt = Counter(Yall); pw = [v for v, c in cnt.items() if c >= 15]
    keep = [i for i, v in enumerate(Yall) if v in pw]
    bodies = [HEAD_STRIP.sub("", B[i], count=1) for i in keep]; Y = [Yall[i] for i in keep]
    voices = sorted(set(Y)); y = np.array([voices.index(v) for v in Y]); k = len(voices)
    print(f"n={len(bodies)} k={k} {dict(Counter(Y))}")
    fwk = sorted(x for x in vct.features(bodies[0]) if x.startswith("fw_"))
    FUNC = StandardScaler().fit_transform(np.array([[vct.features(b)[x] for x in fwk] for b in bodies], float))
    emb = sd.encode(bodies, normalize_embeddings=True, show_progress_bar=False)
    STYLE = PCA(n_components=min(15, len(bodies)//5), random_state=0).fit_transform(StandardScaler().fit_transform(emb))
    pf = [proxy(b) for b in bodies]; pk = sorted(pf[0])
    PROXY = StandardScaler().fit_transform(np.array([[p[x] for x in pk] for p in pf], float))
    chans = {"FUNC": FUNC, "STYLE": STYLE, "PROXY": PROXY, "STYLE+PROXY": np.hstack([STYLE, PROXY])}

    print("\n=== NESTED-CV hardened marker-recovery (inner selects channel, outer scores untouched) ===")
    outer = StratifiedKFold(5, shuffle=True, random_state=0)
    nested_ari, selected = [], []
    for tr, te in outer.split(bodies, y):
        # INNER: pick channel maximizing mean inner-CV ARI on TRAIN only
        inner = StratifiedKFold(3, shuffle=True, random_state=1)
        best, bestc = -2, None
        for cn, X in chans.items():
            iar = [cluster_ari(X[tr][itr], y[tr][itr], k) for itr, _ in inner.split(tr, y[tr])]
            if np.mean(iar) > best: best, bestc = np.mean(iar), cn
        # OUTER: score the inner-selected channel on the UNTOUCHED test fold
        nested_ari.append(cluster_ari(chans[bestc][te], y[te], k)); selected.append(bestc)
    print(f"  NESTED outer-fold ARI (inner-selected channel): {np.mean(nested_ari):.3f} ± {np.std(nested_ari):.3f}")
    print(f"  channel SELECTED per outer fold: {Counter(selected)}  (does inner reliably pick the move-channel?)")
    # baselines: each channel's own outer-fold ARI (no selection) for comparison
    print("  vs fixed-channel outer-fold ARI (no selection):")
    for cn, X in chans.items():
        a = [cluster_ari(X[te], y[te], k) for _, te in outer.split(bodies, y)]
        print(f"    {cn:12} {np.mean(a):.3f} ± {np.std(a):.3f}")
    print("\n  (nested-CV: selection-markers ⊥ scoring-markers by disjoint folds; the hardened gate. EXPLORATORY.)")

if __name__ == "__main__":
    main()
