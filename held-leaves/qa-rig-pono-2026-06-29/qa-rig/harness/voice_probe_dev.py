# <<~ aka lar:///voices.power.disambiguates/@lares/v0.1/harness/voice-probe-dev >>
# voice_probe_dev — EXPLORATORY (DEV, zero-new-data). NOT the pre-registered confirmatory run.
# Refine against the NON-SYAD corpus (operator: the Voices are the oldest layer; the SYAD set is a biased sliver).
# Scans ALL sessions on disk, EXCLUDES the SYAD harness-campaign set, keeps the powered full-cast Voices, and tests
# surface-feature separability: restrict -> features (WITH-red vs WITHOUT-red) -> StandardScaler -> PCA(<=8, escape
# n<<p) -> fixed-k cluster + ARI + perm-null -> pairwise LOOCV logistic probe vs perm-null. Decision: separate -> the
# 13-way null was power; don't -> surface channel is genuinely weak (as register/persona spirits predicted).
import sys, re, glob, itertools
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_corpus_survey import scan_file, CLOSE
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneOut
from sklearn.metrics import adjusted_rand_score, accuracy_score

KEEP = {"Gatekeeper", "Lorekeeper", "Scryer", "Artificer"}   # the non-SYAD powered, functionally-diverse cast
RNG = np.random.default_rng(0)

def braided_blocks(T):
    marks = [(m.start(), r) for m in ve.HEAD.finditer(T) if (r := ve.resolve_role(m.group(1), m.group(2)))]
    out = []
    for i, (pos, v) in enumerate(marks):
        end = marks[i+1][0] if i+1 < len(marks) else len(T)
        c = CLOSE.search(T, pos+2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > 80: out.append((T[pos:end], v))
    return out

def build():
    B, L = [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        if syad: continue                                    # EXCLUDE the SYAD set
        for body, v in braided_blocks(T):
            if v in KEEP: B.append(body); L.append(v)
    return B, L

def matrix(blocks, with_red):
    fds = [vct.features(b) for b in blocks]
    keys = sorted(fds[0].keys())
    if not with_red: keys = [k for k in keys if not k.startswith("red_")]
    return np.array([[fd[k] for k in keys] for fd in fds], float), keys

def reduce(X):
    X = StandardScaler().fit_transform(X)
    nd = max(min(8, X.shape[0] // 5, X.shape[1]), 2)
    return PCA(n_components=nd, whiten=True, random_state=0).fit_transform(X), nd

def cluster_recovery(X, y, k, B=1000):
    pred = KMeans(n_clusters=k, n_init=20, random_state=0).fit_predict(X)
    ari = adjusted_rand_score(y, pred)
    null = np.array([adjusted_rand_score(RNG.permutation(y), pred) for _ in range(B)])
    return ari, (1 + int((null >= ari).sum())) / (B + 1)

def pairwise_probe(X, labels, a, b, B=300):
    idx = [i for i, l in enumerate(labels) if l in (a, b)]
    Xp = X[idx]; yp = np.array([1 if labels[i] == a else 0 for i in idx])
    if min((yp == 0).sum(), (yp == 1).sum()) < 5: return None
    loo = LeaveOneOut()
    def loocv(yy):
        pr = np.zeros(len(yy))
        for tr, te in loo.split(Xp):
            pr[te] = yy[tr][0] if len(set(yy[tr])) < 2 else \
                     LogisticRegression(max_iter=600, C=1.0).fit(Xp[tr], yy[tr]).predict(Xp[te])
        return accuracy_score(yy, pr)
    acc = loocv(yp)
    null = np.array([loocv(RNG.permutation(yp)) for _ in range(B)])
    return acc, (1 + int((null >= acc).sum())) / (B + 1), len(yp), int((yp == 1).sum())

def run():
    blocks, labels = build()
    voices = sorted(set(labels)); k = len(voices)
    print(f"\n=== EXPLORATORY DEV PROBE — NON-SYAD powered cast (refine-against; NOT the gold-gated run) ===")
    print(f"  n={len(blocks)}  k={k}  per-Voice: {dict(Counter(labels))}")
    y = np.array([voices.index(l) for l in labels])
    for with_red in (True, False):
        tag = "WITH-red (braid)" if with_red else "WITHOUT-red (sigil-ablation)"
        X, nd = reduce(matrix(blocks, with_red)[0])
        ari, p = cluster_recovery(X, y, k)
        print(f"\n  --- {tag}: PCA {nd} dims ---")
        print(f"  CLUSTER fixed-k={k}: ARI={ari:.3f}  perm-p={p:.4f}")
        print(f"  PAIRWISE LOOCV logistic-probe (acc vs perm-null; chance=0.50):")
        for a, b in itertools.combinations(voices, 2):
            r = pairwise_probe(X, labels, a, b)
            if r is None: print(f"    {a:10}vs {b:10} — too few"); continue
            acc, pp, n, na = r
            print(f"    {a:10}vs {b:10} acc={acc:.3f} perm-p={pp:.4f} n={n} [{'SEPARATES' if pp<0.05 else 'no-sep'}]")
    print("\n  (EXPLORATORY/DEV — refine-against the non-SYAD corpus; certification stays with the kumu gold-read.)")

if __name__ == "__main__":
    run()
