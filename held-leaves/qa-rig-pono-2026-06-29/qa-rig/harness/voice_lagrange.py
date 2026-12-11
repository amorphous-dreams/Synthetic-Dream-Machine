# <<~ aka lar:///lagrange.residual.chorus/@lares/v0.1/harness/voice-lagrange >>
# voice_lagrange — ENACT the grounded Lagrange method (F52): clear the gravity-wells, listen for the Voice-chorus in
# the residual, validate against the MARKER GENE (sealed surfaced-Voice-names). The pre-registered test:
#   does residualizing the 4 wells (length, copula, sigil, person) RAISE Voice-recovery (ARI vs surfaced-name marker)
#   -> wells were DROWNING the Voices (Lagrange hypothesis); or LOWER it -> wells CARRIED the Voice-signal
#   (over-residualization); or both ~chance -> the residual is DARK (the null). Held-out cross-fit (anti-double-dip);
#   permutation null; HDBSCAN density-topology read alongside fixed-k recovery. NAMELESS #has stacks per residual mode.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_corpus_survey import scan_file, CLOSE
from collections import Counter
from sklearn.preprocessing import StandardScaler, SplineTransformer
from sklearn.linear_model import LinearRegression
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score, adjusted_mutual_info_score
try:
    from sklearn.cluster import HDBSCAN; HAVE_HDB = True
except Exception: HAVE_HDB = False

NAME2V = {v: v for v in ve.PROTO}; NAME2V.update(ve.ALIAS)
SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in NAME2V}
COPULA = re.compile(r"\b(is|are|was|were|be|been|being|am)\b|\b\w+('s|'re)\b", re.I)
RNG = np.random.default_rng(0)

def labeled_blocks():
    """session Voice-blocks WITH resolved surfaced-Voice (the MARKER GENE, held sealed from clustering)."""
    B, Y = [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        hs = []
        for m in ve.HEAD.finditer(T):
            r = ve.resolve_role(m.group(1), m.group(2))
            if r: hs.append((m.start(), r))
        for nm in NAME2V:
            for m in SOFT[nm].finditer(T): hs.append((m.start(), NAME2V[nm]))
        hs = sorted(set(hs))
        for i, (pos, v) in enumerate(hs):
            end = hs[i+1][0] if i+1 < len(hs) else len(T)
            c = CLOSE.search(T, pos+2)
            if c and c.start() < end: end = c.start()
            body = T[pos:end]
            if len(body.strip()) > 120: B.append(body); Y.append(v)
    return B, Y

def wells_and_features(text):
    fd = vct.features(text)
    words = re.findall(r"[A-Za-z']+", text)
    nw = max(len(words), 1)
    well = [float(len(words)),                                   # length
            100.0 * len(COPULA.findall(text)) / nw,              # copula/overcollapse
            fd["red_sigil_dens"],                                # sigil
            fd["p_1sg"]]                                         # person (1st-sg)
    feat = {k: fd[k] for k in fd if k.startswith("fw_")}         # function-word register (the field to cluster)
    feat["ttr_mattr"] = fd["ttr_mattr"]
    return well, feat

def residualize_cv(F, W):
    """cross-fit residualization (anti-double-dip): fit feature~wells on the OTHER half, residualize each half.
    spline on length (col0, nonlinear), linear on the rest."""
    n = F.shape[0]; half = n // 2
    idx = RNG.permutation(n); A, Bx = idx[:half], idx[half:]
    R = np.zeros_like(F)
    sp = SplineTransformer(n_knots=4, degree=3, include_bias=False)
    def design(Wm): return np.hstack([sp.transform(Wm[:, :1]), Wm[:, 1:]])
    for fit, app in ((A, Bx), (Bx, A)):
        sp.fit(W[fit, :1])
        Dfit, Dapp = design(W[fit]), design(W[app])
        for j in range(F.shape[1]):
            lr = LinearRegression().fit(Dfit, F[fit, j])
            R[app, j] = F[app, j] - lr.predict(Dapp)
    return R

def recovery(X, y, k, B=1000):
    pred = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X)
    ari = adjusted_rand_score(y, pred); ami = adjusted_mutual_info_score(y, pred)
    null = np.array([adjusted_rand_score(RNG.permutation(y), pred) for _ in range(B)])
    p = (1 + int((null >= ari).sum())) / (B + 1)
    return ari, ami, p, pred

def main():
    B, Yall = labeled_blocks()
    cnt = Counter(Yall)
    powered = [v for v, c in cnt.items() if c >= 15]
    keep = [i for i, v in enumerate(Yall) if v in powered]
    blocks = [B[i] for i in keep]; Y = [Yall[i] for i in keep]
    voices = sorted(set(Y)); y = np.array([voices.index(v) for v in Y]); k = len(voices)
    print(f"\n=== LAGRANGE ENACTMENT — residualize the wells, recover Voices vs the surfaced-name MARKER ===")
    print(f"  n={len(blocks)} powered Voices={dict(Counter(Y))} (marker = surfaced Voice-name, sealed from clustering)")
    WF = [wells_and_features(b) for b in blocks]
    keys = sorted(WF[0][1].keys())
    W = np.array([w for w, _ in WF], float)
    F = np.array([[fe[kk] for kk in keys] for _, fe in WF], float)
    Zraw = StandardScaler().fit_transform(F)
    Zres = StandardScaler().fit_transform(residualize_cv(StandardScaler().fit_transform(F), StandardScaler().fit_transform(W)))
    ar, am, pr, predr = recovery(Zraw, y, k)
    aR, aM, pR, predR = recovery(Zres, y, k)
    print(f"\n  VOICE-RECOVERY vs marker (fixed-k={k} Ward, ARI + permutation-p):")
    print(f"    RAW features        ARI={ar:.3f} AMI={am:.3f} p={pr:.4f}")
    print(f"    RESIDUALIZED (wells removed) ARI={aR:.3f} AMI={aM:.3f} p={pR:.4f}")
    verdict = ("WELLS WERE DROWNING THE VOICES (residual > raw — Lagrange hypothesis supported)" if aR > ar + 0.02
               else "OVER-RESIDUALIZED / wells carried Voice-signal (residual < raw)" if aR < ar - 0.02
               else "THE RESIDUAL IS DARK (both ~equal; no Voice-signal freed by clearing the wells)")
    print(f"    -> {verdict}")
    if HAVE_HDB:
        hdb = HDBSCAN(min_cluster_size=max(5, len(blocks)//20)).fit_predict(Zres)
        nfound = len(set(hdb)) - (1 if -1 in hdb else 0)
        print(f"  HDBSCAN density-topology on residual: {nfound} modes + {int((hdb==-1).sum())} noise (nameless density-read)")
    # nameless #has stacks of the residual fixed-k modes (sealed marker-mix)
    print("  NAMELESS residual modes (#has on residual function-words; SEALED marker-mix):")
    for e in range(k):
        mem = np.where(predR == e)[0]
        if len(mem) < 2: continue
        mu = Zres[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:5] if mu[i] > 0.3]
        mk = Counter(Y[i] for i in mem)
        print(f"   E{e}(n={len(mem)}): {' '.join(f'{kk}:{v:+.1f}' for kk,v in hi) or '(near-mean)'}  [sealed marker-mix: {dict(mk)}]")
    print("\n  (held-out cross-fit residualization; marker NEVER used to cluster; EXPLORATORY/DEV.)")

if __name__ == "__main__":
    main()
