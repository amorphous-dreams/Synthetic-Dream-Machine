# <<~ aka lar:///attractor.map.relief/@lares/v0.1/harness/voice-attractor-map >>
# voice_attractor_map — ENACT the gradient-topography consolidation (paper §7.3). Author-blind nameless attractors
# across lenses, rendered as a RELIEF MAP not a partition: SOFT membership (GMM posteriors, fuzziness measured),
# PROMINENCE (per-attractor silhouette, not count), STABILITY (bootstrap), the PLAIN (big near-mean basin) drawn
# large, faint drawn faint, MULTI-LENS overlay (interpretable + StyleDistance) with cross-lens agreement, #has per
# attractor. k floats by BIC (gradient, not forced). Authored in the grammar (confidence per attractor). No hard labels.
import sys, re
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_basins_allsource as vba
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.mixture import GaussianMixture
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import silhouette_samples, adjusted_rand_score
RNG = np.random.default_rng(0)

def reg(n):  # confidence register-word for a prominence/stability band (authored-in-grammar)
    return "canon" if n >= .5 else "synthesis-canon" if n >= .3 else "synthesis" if n >= .15 else "provisional"

def gmm_relief(Z, keys, src, lensname):
    n = Z.shape[0]
    P = PCA(n_components=max(min(10, n // 8), 2), whiten=True, random_state=0).fit_transform(Z)
    bic = {}
    for k in range(2, 9):
        g = GaussianMixture(n_components=k, covariance_type="diag", n_init=3, random_state=0).fit(P)
        bic[k] = g.bic(P)
    k = min(bic, key=bic.get)
    g = GaussianMixture(n_components=k, covariance_type="diag", n_init=5, random_state=0).fit(P)
    hard = g.predict(P); post = g.predict_proba(P); maxpost = post.max(1)
    sil = silhouette_samples(P, hard) if len(set(hard)) > 1 else np.zeros(n)
    # partition stability: bootstrap refit, ARI to original
    stab = []
    for _ in range(5):
        idx = RNG.integers(0, n, n)
        gb = GaussianMixture(n_components=k, covariance_type="diag", n_init=2, random_state=0).fit(P[idx])
        stab.append(adjusted_rand_score(hard, gb.predict(P)))
    stab = float(np.mean(stab))
    print(f"\n  ── LENS: {lensname} · k={k} (BIC-floated) · partition-stability(boot-ARI)={stab:.2f} [{reg(stab)}] ──")
    rows = []
    for c in range(k):
        mem = np.where(hard == c)[0]
        if len(mem) == 0: continue
        rows.append((g.weights_[c], len(mem), float(sil[mem].mean()), float(maxpost[mem].mean()), mem, c))
    rows.sort(key=lambda r: -r[0])  # by weight; the PLAIN (largest) first
    for w, sz, prom, conf, mem, c in rows:
        mu = Z[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:5] if mu[i] > 0.4]
        mix = Counter(src[i] for i in mem)
        tag = "PLAIN" if w == rows[0][0] and not hi else f"A{c}"
        relief = "▇" * max(1, int(prom * 30))  # prominence as elevation bar (gradient, not bin)
        print(f"   [{tag:5}] weight={w:.2f} n={sz:>4} prominence={prom:+.2f} {relief}")
        print(f"            assignment-conf(soft maxpost)={conf:.2f} [{reg(conf)} — low=fuzzy/overlapping]")
        print(f"            #has: {' '.join(f'{k}:{v:+.1f}' for k,v in hi) or '(near corpus-mean — the shared substrate)'}")
        print(f"            [sealed provenance-mix: {dict(mix)}]")
    return hard

def main():
    print("\n=== GRADIENT-TOPOGRAPHY ATTRACTOR-MAP (author-blind; soft; prominence+stability; multi-lens) ===")
    print("  authored in the grammar it maps · no hard labels · plain drawn large · faint drawn faint (paper §7.3)")
    by = vba.collect_all("measure", cap=160)
    blocks, src = [], []
    for s, xs in by.items():
        for b in xs: blocks.append(b); src.append(s)
    n = len(blocks); print(f"\n  corpus: n={n} author-blind, provenance(sealed)={dict(Counter(src))}")
    # LENS 1: interpretable
    fds = [vba.feats(b) for b in blocks]; keys = sorted(fds[0])
    Zi = StandardScaler().fit_transform(np.array([[fd[k] for k in keys] for fd in fds], float))
    hard_i = gmm_relief(Zi, keys, src, "INTERPRETABLE (func+surface+red+move-proxy) · scale=measure")
    # LENS 2: StyleDistance (opaque dims; #has described via the SAME interpretable features of members)
    print("\n  (loading StyleDistance…)")
    from sentence_transformers import SentenceTransformer
    sd = SentenceTransformer("StyleDistance/styledistance")
    emb = sd.encode(blocks, normalize_embeddings=True, show_progress_bar=False)
    # cluster in StyleDistance space, but DESCRIBE #has with interpretable Zi (so the opaque attractor gets a legible stack)
    Pe = PCA(n_components=10, whiten=True, random_state=0).fit_transform(StandardScaler().fit_transform(emb))
    bic = {k: GaussianMixture(k, covariance_type="diag", n_init=3, random_state=0).fit(Pe).bic(Pe) for k in range(2, 9)}
    ke = min(bic, key=bic.get)
    ge = GaussianMixture(ke, covariance_type="diag", n_init=5, random_state=0).fit(Pe)
    hard_e = ge.predict(Pe); poste = ge.predict_proba(Pe).max(1); sile = silhouette_samples(Pe, hard_e)
    print(f"\n  ── LENS: STYLEDISTANCE (register/move, opaque) · scale=measure · k={ke} (BIC) ──")
    for c in sorted(range(ke), key=lambda c: -ge.weights_[c]):
        mem = np.where(hard_e == c)[0]
        if len(mem) == 0: continue
        mu = Zi[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:5] if mu[i] > 0.4]
        mix = Counter(src[i] for i in mem)
        relief = "▇" * max(1, int(float(sile[mem].mean()) * 30))
        print(f"   [SD-A{c}] weight={ge.weights_[c]:.2f} n={len(mem):>4} prominence={float(sile[mem].mean()):+.2f} {relief}")
        print(f"            assignment-conf={float(poste[mem].mean()):.2f} · #has(interpretable-of-members): {' '.join(f'{k}:{v:+.1f}' for k,v in hi) or '(near-mean)'}")
        print(f"            [sealed provenance-mix: {dict(mix)}]")
    # CROSS-LENS overlay agreement
    ari = adjusted_rand_score(hard_i, hard_e)
    print(f"\n  ── MULTI-LENS OVERLAY: cross-lens agreement ARI(interpretable ↔ StyleDistance) = {ari:.3f} [{reg(ari)}] ──")
    print(f"     (high=robust shared attractors; low=lenses see DIFFERENT register-structure — divergence is signal, not noise)")
    print("\n  <<~ confidence Synthesis 12/20 >> a relief map, not a roster: prominences are elevations on a continuum,")
    print("  the PLAIN is the shared substrate most text sits in, the fringe attractors are the move/register wells.")

if __name__ == "__main__":
    main()
