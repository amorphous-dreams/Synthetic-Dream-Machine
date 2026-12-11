import sys; sys.stdout.reconfigure(encoding="utf-8")
import os
os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"
import numpy as np, pandas as pd
import dcor
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(42)
PARQUET = "findings/deepmine/cells.parquet"

df = pd.read_parquet(PARQUET)
d = df[(df["run"]=="forward-commitment_pass1-Cboth") & (df["cli_ok"]==True) &
       (df["cond"]=="C3-next") & (df["addressor"]=="none")].copy()
pools = ["c18","decoy18","none","prose_high"]
print("pool n:", {p:int((d["sigil"]==p).sum()) for p in pools})

# --- embed ---
SUBSTRATE = "MiniLM"
try:
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer("all-MiniLM-L6-v2")
    s = m.encode(["the cat sat on the mat","a feline rested upon the rug"], normalize_embeddings=True)
    print("MiniLM cos sanity:", float(s[0]@s[1]))
    emb = m.encode(d["text"].tolist(), normalize_embeddings=True, batch_size=64, show_progress_bar=False)
    emb = np.asarray(emb)
except Exception as e:
    SUBSTRATE = "TF-IDF-FALLBACK"
    print("!!!! MiniLM FAILED, FALLING BACK TO TF-IDF:", e)
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.decomposition import TruncatedSVD
    X = TfidfVectorizer(max_features=4000).fit_transform(d["text"].tolist())
    emb = TruncatedSVD(n_components=100, random_state=0).fit_transform(X)
print("SUBSTRATE:", SUBSTRATE, "emb shape:", emb.shape)

d = d.reset_index(drop=True)
wc = d["words"].to_numpy(dtype=float)

def E(p): return emb[(d["sigil"]==p).to_numpy()]
def W(p): return wc[(d["sigil"]==p).to_numpy()]

# --- energy distance + permutation (VECTORIZED) ---
# Precompute the pooled pairwise-distance matrix ONCE, then permute INDICES into it.
# The permutation null uses the V-statistic estimator (means over D-slices incl. zero
# diagonal); obs and null use the SAME estimator -> the perm p is valid. The DISPLAY
# energy value is dcor.energy_distance (one call) so the reported number matches dcor.
from sklearn.metrics import pairwise_distances
def energy_perm(A, B, nperm=2000, seed=0):
    pooled = np.vstack([A, B]); nA = len(A); N = len(pooled)
    D = pairwise_distances(pooled, metric="euclidean")
    def ed_idx(ia, ib):
        return 2.0*D[np.ix_(ia, ib)].mean() - D[np.ix_(ia, ia)].mean() - D[np.ix_(ib, ib)].mean()
    obs = ed_idx(np.arange(nA), np.arange(nA, N))
    rg = np.random.default_rng(seed); cnt = 0
    for _ in range(nperm):
        idx = rg.permutation(N)
        if ed_idx(idx[:nA], idx[nA:]) >= obs: cnt += 1
    p = (cnt + 1) / (nperm + 1)
    ed_display = float(dcor.energy_distance(A, B))  # dcor's value, for reporting only
    return ed_display, p

print("\n=== ENERGY DISTANCE (raw embeddings) ===")
for a,b in [("c18","decoy18"),("c18","none"),("decoy18","none"),("c18","prose_high")]:
    ed,p = energy_perm(E(a),E(b),nperm=2000,seed=1)
    print(f"  {a:10s} vs {b:10s}: energy={ed:.5f}  perm_p={p:.5f}")

# --- length control: residualize each emb dim on word count (OLS) ---
# design: intercept + wc  (fit on ALL rows in the 4 pools to remove global length axis)
Xd = np.column_stack([np.ones_like(wc), wc])
beta, *_ = np.linalg.lstsq(Xd, emb, rcond=None)
resid = emb - Xd @ beta
print("\nword-count distributions per pool (mean / median / sd):")
for p in pools:
    w = W(p); print(f"  {p:10s} mean={w.mean():.1f} median={np.median(w):.1f} sd={w.std():.1f} n={len(w)}")

def R(p): return resid[(d["sigil"]==p).to_numpy()]
print("\n=== ENERGY DISTANCE (length-residualized embeddings) ===")
for a,b in [("c18","decoy18"),("c18","none"),("decoy18","none")]:
    ed,p = energy_perm(R(a),R(b),nperm=2000,seed=2)
    print(f"  {a:10s} vs {b:10s}: energy={ed:.5f}  perm_p={p:.5f}")

# --- C2ST: c18 vs decoy18 ---
print("\n=== C2ST: c18 vs decoy18 (5-fold CV AUC) ===")
mask = (d["sigil"].isin(["c18","decoy18"])).to_numpy()
y = (d["sigil"][mask]=="c18").to_numpy().astype(int)
Xemb = emb[mask]; Xwc = wc[mask].reshape(-1,1)
cv = StratifiedKFold(5, shuffle=True, random_state=7)

def cv_auc(X, y):
    Xs = StandardScaler().fit_transform(X)
    clf = LogisticRegression(max_iter=2000, C=1.0)
    proba = cross_val_predict(clf, Xs, y, cv=cv, method="predict_proba")[:,1]
    return roc_auc_score(y, proba)

auc_emb = cv_auc(Xemb, y)
auc_wc  = cv_auc(Xwc, y)
print(f"  embedding AUC : {auc_emb:.4f}")
print(f"  length-only AUC: {auc_wc:.4f}")
print(f"  selectivity (emb - len): {auc_emb-auc_wc:+.4f}")

# residualized embeddings C2ST too
auc_resid = cv_auc(resid[mask], y)
print(f"  residualized-embedding AUC: {auc_resid:.4f}")

print("\nDONE", SUBSTRATE)
