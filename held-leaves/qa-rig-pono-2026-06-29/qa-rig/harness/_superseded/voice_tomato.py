# <<~ aka lar:///tomato.persistence.relief/@lares/v0.1/harness/voice-tomato >>
# voice_tomato — roadmap step 2 (F66): replace GMM+silhouette with ToMATo persistence-topology (the d'Errico/Laio-kin
# instrument). ToMATo gives PRINCIPLED prominence = topological PERSISTENCE of each density peak (birth−death), the
# well-COUNT auto-selected from the persistence GAP (not BIC), and saddle-heights off the diagram. Author-blind nameless
# #has wells, sealed provenance. A sharper prominence-measure than F64's silhouette — and what the later scale-sweep needs.
import sys, re
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_basins_allsource as vba
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from gudhi.clustering.tomato import Tomato

def relief(P, Zi, keys, src, lensname):
    t = Tomato()
    t.fit(P)
    lab = t.labels_; nk = t.n_clusters_
    # persistence diagram: (birth_density, death_density) per peak; prominence = birth - death
    dg = np.asarray(t.diagram_) if getattr(t, "diagram_", None) is not None else np.zeros((0, 2))
    prom = np.sort(dg[:, 0] - dg[:, 1])[::-1] if dg.size else np.array([])
    print(f"\n  ── LENS: {lensname} · ToMATo auto-k={nk} (from persistence gap) ──")
    if prom.size:
        print(f"     persistence ladder (prominence, top peaks): {', '.join(f'{p:.2f}' for p in prom[:8])}")
    rows = []
    for c in sorted(set(lab)):
        mem = np.where(lab == c)[0]
        if len(mem) < 2: continue
        rows.append((len(mem), mem, c))
    rows.sort(key=lambda r: -r[0])
    for sz, mem, c in rows:
        mu = Zi[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:5] if mu[i] > 0.4]
        mix = Counter(src[i] for i in mem)
        bar = "▇" * max(1, int(30 * sz / len(lab)))
        print(f"   [W{c}] n={sz:>4} {bar}")
        print(f"        #has: {' '.join(f'{k}:{v:+.1f}' for k,v in hi) or '(near corpus-mean — the shared plain)'}")
        print(f"        [sealed provenance-mix: {dict(mix)}]")

def main():
    print("\n=== ToMATo PERSISTENCE RELIEF (roadmap step 2; author-blind nameless #has; principled prominence) ===")
    by = vba.collect_all("measure", cap=160)
    blocks, src = [], []
    for s, xs in by.items():
        for b in xs: blocks.append(b); src.append(s)
    print(f"  corpus n={len(blocks)} (sealed provenance={dict(Counter(src))})")
    fds = [vba.feats(b) for b in blocks]; keys = sorted(fds[0])
    Zi = StandardScaler().fit_transform(np.array([[fd[k] for k in keys] for fd in fds], float))
    Pi = PCA(n_components=10, whiten=True, random_state=0).fit_transform(Zi)
    relief(Pi, Zi, keys, src, "INTERPRETABLE (func+surface+red+move-proxy)")
    print("\n  (loading StyleDistance…)")
    from sentence_transformers import SentenceTransformer
    sd = SentenceTransformer("StyleDistance/styledistance")
    emb = sd.encode(blocks, normalize_embeddings=True, show_progress_bar=False)
    Pe = PCA(n_components=10, whiten=True, random_state=0).fit_transform(StandardScaler().fit_transform(emb))
    relief(Pe, Zi, keys, src, "STYLEDISTANCE (register/move; #has via interpretable-of-members)")
    print("\n  ToMATo auto-selects the well-count from the persistence GAP (principled, vs F64's BIC+silhouette).")
    print("  Compare to F64 GMM relief: do the same move/register wells surface with cleaner prominence? EXPLORATORY/DEV.")

if __name__ == "__main__":
    main()
