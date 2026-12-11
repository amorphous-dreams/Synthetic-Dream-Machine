#!/usr/bin/env python3
"""FORGE PASS 4 — geometry. Loads SEALED kupono ratings, builds the text×facet matrix, and asks:
do the 5 facets collapse to fewer dimensions? does the formal region = one factor? does private load
WITH philosopher or stand apart? Tools: correlation + PCA (sklearn) + MDS (sklearn). EFA if available. $0."""
import os, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
F=["philosopher","poet","satirist","humorist","private"]
SRC=["_rater_raw_goldkupono_sealed.tsv","_rater_raw_goldv2_sealed.tsv"]  # both kupono, sealed
rows=[]
for fn in SRC:
    p=(DEEP/fn)
    if not p.exists(): continue
    for ln in p.read_bytes().decode("utf-8","replace").replace("\r","").split("\n"):
        c=ln.split("\t")
        if len(c)<3: continue
        m=re.search(r'\{[^{}]*\}',c[-1])
        if not m: continue
        try: o=json.loads(m.group(0))
        except: continue
        if all(f in o for f in F): rows.append([float(o[f]) for f in F])
X=np.array(rows)
print(f"observations (text×judge): {len(X)}  facets: {F}\n")

# correlation matrix
C=np.corrcoef(X.T)
print("=== facet correlation matrix ===")
print("        "+" ".join(f"{f[:4]:>6}" for f in F))
for i,f in enumerate(F):
    print(f"{f[:7]:<7} "+" ".join(f"{C[i,j]:6.2f}" for j in range(len(F))))

# PCA — how many dimensions
from sklearn.decomposition import PCA
Xs=(X-X.mean(0))/X.std(0)
pca=PCA().fit(Xs)
print("\n=== PCA (standardized) — explained variance ratio ===")
print("  "+" ".join(f"PC{i+1}={v:.2f}" for i,v in enumerate(pca.explained_variance_ratio_)))
print(f"  eigenvalues: "+" ".join(f"{e:.2f}" for e in pca.explained_variance_))
print("  (Kaiser: keep components with eigenvalue > 1)")
print("\n=== PCA loadings (first 3 components) ===")
print("        "+" ".join(f"PC{i+1:>4}" for i in range(3)))
for i,f in enumerate(F):
    print(f"{f[:7]:<7} "+" ".join(f"{pca.components_[k,i]:6.2f}" for k in range(3)))

# MDS of the 5 facets (distance = 1 - corr)
from sklearn.manifold import MDS
D=1-C
mds=MDS(n_components=2,dissimilarity="precomputed",random_state=7,normalized_stress="auto")
coords=mds.fit_transform(D)
print("\n=== MDS 2-D map of the facets (proximity = co-occurrence) ===")
for i,f in enumerate(F):
    print(f"  {f:<12} ({coords[i,0]:+.2f}, {coords[i,1]:+.2f})")

# optional EFA
try:
    from factor_analyzer import FactorAnalyzer
    fa=FactorAnalyzer(n_factors=2,rotation="varimax"); fa.fit(Xs)
    print("\n=== EFA (varimax, 2 factors) loadings ===")
    L=fa.loadings_
    print("        F1     F2")
    for i,f in enumerate(F): print(f"{f[:7]:<7} {L[i,0]:6.2f} {L[i,1]:6.2f}")
except Exception as e:
    print(f"\n(EFA skipped: {type(e).__name__} — PCA above carries the dimensionality read)")
