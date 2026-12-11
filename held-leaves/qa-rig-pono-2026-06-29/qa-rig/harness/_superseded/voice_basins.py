# <<~ aka lar:///basins.nameless.surface/@lares/v0.1/harness/voice-basins >>
# voice_basins — THE INVERTED CONTROL (operator). Label-first is the Prover ("the thinker thinks, the prover
# proves" — the 13 names go looking for themselves). So flip it: run the whole targeted DEV corpus through the
# basin-first code, let the register-basins emerge BLIND and NAMELESS, and DON'T english-name them — build a
# #has feature-stack for each nameless entity (and sub-entity). The composable-bundle model (Biber/F38): an
# entity IS its #has stack. Whether any stack later matches a Voice is a SEPARATE question, deliberately deferred.
# The hidden Voice-labels are collected but NEVER used to cluster or name — held sealed for a future, operator-led
# correspondence check only.
import sys, re, glob
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
import voices_enact as ve
from voice_corpus_survey import scan_file, CLOSE
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import silhouette_score

NAME2V = {v: v for v in ve.PROTO}; NAME2V.update(ve.ALIAS)
SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in NAME2V}

def heads(T):
    """all block-heads — bold (role-resolved) AND soft 'Name:' — as (pos, hidden_voice)."""
    hs = []
    for m in ve.HEAD.finditer(T):
        r = ve.resolve_role(m.group(1), m.group(2))
        if r: hs.append((m.start(), r))
    for nm, v in NAME2V.items():
        for m in SOFT[nm].finditer(T):
            hs.append((m.start(), v))
    return sorted(set(hs))

def collect():
    """whole targeted NON-SYAD DEV corpus: block-texts + HIDDEN labels (labels held, never used to cluster/name)."""
    blocks, hidden = [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: continue
        if syad: continue
        hs = heads(T)
        for i, (pos, v) in enumerate(hs):
            end = hs[i+1][0] if i+1 < len(hs) else len(T)
            c = CLOSE.search(T, pos+2)
            if c and c.start() < end: end = c.start()
            body = T[pos:end]
            if len(body.strip()) > 120:
                blocks.append(body); hidden.append(v)
    return blocks, hidden

def has_stack(Z, keys, members, ref_mean=None, top=6):
    """#has stack: the features whose mean most departs (signed) from ref (corpus, or parent for sub-entities).
    Always returns the top-|delta| features (descriptive — no significance gate; this is exploratory shape)."""
    mu = Z[members].mean(axis=0)
    delta = mu - (ref_mean if ref_mean is not None else np.zeros(len(keys)))
    order = np.argsort(delta)
    lacks = [(keys[i], delta[i]) for i in order[:top] if delta[i] < -0.2]
    has = [(keys[i], delta[i]) for i in order[::-1][:top] if delta[i] > 0.2]
    return has, lacks

def fmt(feats):
    return " ".join(f"#has({k}:{d:+.1f})" for k, d in feats) if feats else "#has(—)"

def main():
    blocks, hidden = collect()
    n = len(blocks)
    print(f"\n=== BASIN-FIRST, NAMELESS (#has stacks) — whole targeted non-SYAD DEV corpus, n={n} blocks ===")
    print(f"  (control INVERTED: no 13 labels imposed; entities emerge blind; hidden labels held SEALED, unused.)")
    fds = [vct.features(b) for b in blocks]
    keys = sorted(fds[0].keys())
    X = np.array([[fd[k] for k in keys] for fd in fds], float)
    Z = StandardScaler().fit_transform(X)                  # named z-space (for #has interpretation)
    nd = max(min(8, n // 5), 2)
    P = PCA(n_components=nd, whiten=True, random_state=0).fit_transform(Z)  # reduced space (for stable clustering)
    # blind silhouette (the honest BASIN-COUNT finding — it collapses to k=2: the corpus is ~one register)
    sil = {k: silhouette_score(P, AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(P))
           for k in range(2, min(11, n - 1))}
    blind_k = max(sil, key=sil.get)
    print(f"  BLIND basin-count: silhouette peaks at k={blind_k} ({sil[blind_k]:.3f}) — the corpus is largely ONE")
    print(f"  register-basin (register-synonymy, as predicted). sil-by-k: " +
          " ".join(f"{k}:{v:.2f}" for k, v in sil.items()) + "\n")
    # FORCED finer decomposition (descriptive only) so each nameless sub-entity carries a real #has stack
    DESC_K = min(6, n // 12)
    pred = AgglomerativeClustering(n_clusters=DESC_K, linkage="ward").fit_predict(P)
    print(f"  FORCED descriptive decomposition k={DESC_K} (NOT a basin-count claim — to surface #has sub-structure):\n")
    best_k = DESC_K
    sealed = []                                            # label-mix held SEALED (not printed — no english-naming)
    for e in range(best_k):
        mem = np.where(pred == e)[0]
        has, lacks = has_stack(Z, keys, mem)
        sealed.append((e, len(mem), dict(Counter(hidden[i] for i in mem))))
        print(f"  ┌ ENTITY E{e}  (n={len(mem)})")
        print(f"  │  {fmt(has)}")
        if lacks: print(f"  │  #lacks: " + " ".join(f"({k}:{d:+.1f})" for k, d in lacks))
        if len(mem) >= 10:                                 # sub-entities: split, stack vs PARENT mean
            sub = AgglomerativeClustering(n_clusters=2, linkage="ward").fit_predict(P[mem])
            parent_mu = Z[mem].mean(axis=0)
            for se in (0, 1):
                smem = mem[sub == se]
                if len(smem) < 3: continue
                sh, _ = has_stack(Z, keys, smem, ref_mean=parent_mu, top=4)
                print(f"  │   └ sub E{e}.{se} (n={len(smem)}): {fmt(sh)}")
        print(f"  └\n")
    print("  Each entity stands as its #has stack — NAMELESS. Whether a stack matches a Voice = a SEPARATE,")
    print("  operator-led correspondence step. The hidden label-mix is written SEALED, NOT shown here.")
    with open("qa-rig/findings/hoike/basins_sealed_labelmix.txt", "w", encoding="utf-8") as fh:
        fh.write("SEALED — basin label-composition, for a future operator-led correspondence check ONLY.\n")
        fh.write("These are NOT the entities' names; the entities stand as their #has stacks.\n\n")
        for e, nn, comp in sealed:
            fh.write(f"E{e} (n={nn}): {comp}\n")

if __name__ == "__main__":
    main()
