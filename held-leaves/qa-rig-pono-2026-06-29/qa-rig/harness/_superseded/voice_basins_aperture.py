# <<~ aka lar:///basins.aperture.gradient/@lares/v0.1/harness/voice-basins-aperture >>
# voice_basins_aperture — basin-first NAMELESS #has stacks (F42) run across the WHOLE APERTURE RANGE, not one
# grain (operator: "use the whole <<~ aperture() >> range bands... gradient grammar tests"). The Aperture ladder is
# a SCALE ladder; register-basins are scale-dependent, so segment the corpus at each band and cluster blind at each:
#   pulse(0-4)  ~ phrase/window  (near/below register resolution — reported as the floor)
#   beat(5-8)   ~ sentence
#   measure(9-12)~ block (Voice-headed/soft segment — F42's grain)
#   arc(13-16)  ~ whole turn
#   theme(17-20)~ whole session (one vector/session)
# At each band: blind silhouette basin-count + a forced finer decomposition -> #has stack per nameless entity.
# The GRADIENT-GRAMMAR TEST: do the basins / their #has signatures change across scale? which channel (red/black)
# carries structure at which grain? Hidden labels NEVER used to cluster or name.
import sys, re, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_corpus_survey import scan_file, CLOSE
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import silhouette_score

NAME2V = {v: v for v in ve.PROTO}; NAME2V.update(ve.ALIAS)
SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in NAME2V}

def gather():
    """non-SYAD: per session, the full assistant text (basin standpoint = the agent corpus, nameless)."""
    sess = []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        if syad or len(T.strip()) < 400: continue
        sess.append((os.path.basename(f)[:8], T))
    return sess

def blocks_of(T):
    hs = []
    for m in ve.HEAD.finditer(T):
        r = ve.resolve_role(m.group(1), m.group(2))
        if r: hs.append((m.start(), r))
    for nm in NAME2V:
        for m in SOFT[nm].finditer(T): hs.append((m.start(), nm))
    hs = sorted(set(hs)); out = []
    for i, (pos, _) in enumerate(hs):
        end = hs[i+1][0] if i+1 < len(hs) else len(T)
        c = CLOSE.search(T, pos+2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > 120: out.append(T[pos:end])
    return out

def units_for(band, sess):
    """segment the corpus at the given aperture grain."""
    if band == "pulse":   # ~12-word windows (near the resolution floor)
        out = []
        for _, T in sess:
            w = T.split()
            for i in range(0, len(w) - 12, 12): out.append(" ".join(w[i:i+12]))
        return out
    if band == "beat":    # sentences
        out = []
        for _, T in sess:
            out += [s for s in re.split(r"(?<=[.!?])\s+", T) if 40 <= len(s) <= 600]
        return out
    if band == "measure": # blocks (F42 grain)
        out = []
        for _, T in sess: out += blocks_of(T)
        return out
    if band == "arc":     # whole turns (split on the opening frame; fallback: big paragraphs)
        out = []
        for _, T in sess:
            parts = re.split(r"(?=<<~\s*lares\s+aim)", T)
            out += [p for p in parts if len(p.strip()) > 200]
        return out
    if band == "theme":   # one vector per session
        return [T for _, T in sess]
    return []

def cap(units, n=1500):
    if len(units) <= n: return units
    idx = np.linspace(0, len(units) - 1, n).astype(int)
    return [units[i] for i in idx]

def has_stack(Z, keys, members, top=5):
    mu = Z[members].mean(0); order = np.argsort(mu)
    hi = [(keys[i], mu[i]) for i in order[::-1][:top] if mu[i] > 0.2]
    return hi

def analyze(band, units):
    units = cap([u for u in units if len(u.strip()) > 20])
    n = len(units)
    if n < 12:
        print(f"  [{band:7}] n={n} — below clustering floor (gradient grammar: this grain too sparse)"); return
    fds = [vct.features(u) for u in units]; keys = sorted(fds[0].keys())
    X = np.array([[fd[k] for k in keys] for fd in fds], float)
    Z = StandardScaler().fit_transform(X)
    nd = max(min(8, n // 5), 2)
    P = PCA(n_components=nd, whiten=True, random_state=0).fit_transform(Z)
    sil = {k: silhouette_score(P, AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(P))
           for k in range(2, min(9, n - 1))}
    bk = max(sil, key=sil.get)
    dk = min(5, max(2, n // 20))                          # forced finer descriptive decomposition
    pred = AgglomerativeClustering(n_clusters=dk, linkage="ward").fit_predict(P)
    # channel mix of the #has signatures (gradient-grammar read: which channel carries structure at this grain)
    red_share = 0; total = 0
    print(f"  [{band:7}] n={n:>4}  blind-k={bk} (sil={sil[bk]:.2f})  forced-k={dk} nameless entities:")
    for e in range(dk):
        mem = np.where(pred == e)[0]
        if len(mem) < 2: continue
        hi = has_stack(Z, keys, mem)
        red_share += sum(1 for k, _ in hi if k.startswith("red_")); total += len(hi)
        tag = " ".join(f"{k}:{v:+.1f}" for k, v in hi[:5]) or "(near corpus-mean)"
        print(f"            E{e}(n={len(mem):>3}): {tag}")
    if total: print(f"            -> #has channel-mix: red {100*red_share//total}% / black {100*(total-red_share)//total}%")

def main():
    sess = gather()
    print(f"\n=== BASIN-FIRST #has across the APERTURE GRADIENT (non-SYAD, {len(sess)} sessions, nameless) ===")
    print(f"  (gradient-grammar test: register-basins are scale-dependent — measured at each Aperture band)\n")
    for band in ("pulse", "beat", "measure", "arc", "theme"):
        analyze(band, units_for(band, sess))
    print("\n  Read the GRADIENT: basin-count + #has signatures across scale; where red carries structure vs black;")
    print("  which grain resolves the most nameless entities. EXPLORATORY/DEV; nameless by construction.")

if __name__ == "__main__":
    main()
