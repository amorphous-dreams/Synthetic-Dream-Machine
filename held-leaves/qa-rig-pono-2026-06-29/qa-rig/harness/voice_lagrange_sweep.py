# <<~ aka lar:///lagrange.volume.sweep/@lares/v0.1/harness/voice-lagrange-sweep >>
# voice_lagrange_sweep — the GRADIENT correction of F53 (operator: "we removed the wrong saddle-wells / signal-gradient
# pono"). F53 slammed the residualization knob to α=1 (DELETE the wells) and read the resulting chance as "null." But
# "turn the volume DOWN" is a KNOB (0<α<1 attenuation), not a kill-SWITCH (α=1 deletion); and the raw faint-significant
# (ARI .015, p=.003) is a gradient reading, not a null. So SWEEP α∈[0,1] on the residualization STRENGTH:
#   F_α = F - α·(F predicted from the wells).  α=0 = raw (wells full); α=1 = F53's full-removal.
# Read marker-recovery (ARI vs surfaced-Voice-name) ACROSS α. Monotonic-down => wells CARRY the faint signal (don't
# remove them). Interior peak => the Lagrange point lives in METHOD-SPACE (a sweet-spot volume, not off, not full-loud).
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_lagrange as vl   # reuse labeled_blocks, wells_and_features
from sklearn.preprocessing import StandardScaler, SplineTransformer
from sklearn.linear_model import LinearRegression
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score
from collections import Counter
RNG = np.random.default_rng(0)

def predicted_from_wells(F, W):
    """cross-fit prediction of each feature from the wells (spline on length col0, linear rest) — F53's pred term."""
    n = F.shape[0]; half = n // 2; idx = RNG.permutation(n); A, Bx = idx[:half], idx[half:]
    P = np.zeros_like(F); sp = SplineTransformer(n_knots=4, degree=3, include_bias=False)
    def design(Wm): return np.hstack([sp.transform(Wm[:, :1]), Wm[:, 1:]])
    for fit, app in ((A, Bx), (Bx, A)):
        sp.fit(W[fit, :1]); Dfit, Dapp = design(W[fit]), design(W[app])
        for j in range(F.shape[1]):
            P[app, j] = LinearRegression().fit(Dfit, F[fit, j]).predict(Dapp)
    return P

def main():
    B, Yall = vl.labeled_blocks()
    cnt = Counter(Yall); powered = [v for v, c in cnt.items() if c >= 15]
    keep = [i for i, v in enumerate(Yall) if v in powered]
    blocks = [B[i] for i in keep]; Y = [Yall[i] for i in keep]
    voices = sorted(set(Y)); y = np.array([voices.index(v) for v in Y]); k = len(voices)
    WF = [vl.wells_and_features(b) for b in blocks]; keys = sorted(WF[0][1].keys())
    W = StandardScaler().fit_transform(np.array([w for w, _ in WF], float))
    F = StandardScaler().fit_transform(np.array([[fe[kk] for kk in keys] for _, fe in WF], float))
    P = predicted_from_wells(F, W)
    print(f"\n=== LAGRANGE VOLUME-KNOB SWEEP (gradient correction of F53) — n={len(blocks)}, k={k} Voices ===")
    print(f"  α = residualization STRENGTH (0=raw/wells-full, 1=F53 full-removal). Marker = surfaced Voice-name.")
    print(f"  {'α':>5}{'ARI':>9}{'perm-p':>9}   read")
    best = (-1, None)
    for a in [0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.0]:
        Fa = StandardScaler().fit_transform(F - a * P)
        pred = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(Fa)
        ari = adjusted_rand_score(y, pred)
        null = np.array([adjusted_rand_score(RNG.permutation(y), pred) for _ in range(600)])
        p = (1 + int((null >= ari).sum())) / 601
        if ari > best[0]: best = (ari, a)
        print(f"  {a:>5.2f}{ari:>9.3f}{p:>9.4f}   {'<-- peak' if False else ''}")
    print(f"  PEAK recovery ARI={best[0]:.3f} at α={best[1]}")
    if best[1] == 0.0:
        print("  READ: monotonic-down — the wells CARRY the faint signal; turning them down LOSES it (F53's removal was the error).")
    elif best[1] == 1.0:
        print("  READ: peak at full-removal — wells were nuisance after all (F53 stands).")
    else:
        print(f"  READ: INTERIOR PEAK at α={best[1]} — the Lagrange point lives in METHOD-SPACE: a sweet-spot VOLUME (turn down, not off).")
    print("\n  (gradient: α is a knob not a switch; faint-significant raw (.015/p=.003) is a reading not a null. EXPLORATORY.)")

if __name__ == "__main__":
    main()
