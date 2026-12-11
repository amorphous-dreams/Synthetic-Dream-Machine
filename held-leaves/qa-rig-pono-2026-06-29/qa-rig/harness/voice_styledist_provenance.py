# <<~ aka lar:///styledist.provenance.test/@lares/v0.1/harness/voice-styledist-provenance >>
# voice_styledist_provenance — the decisive F61 follow-up: does the OPAQUE StyleDistance move-channel separate
# AUTHORS where interpretable features POOLED them? Key contrasts (held-out balanced-acc, chance=0.5):
#   Fontany-vs-Rejec (human-vs-human control) · human-vs-agent · operator-vs-agent-session (F44 redo on StyleDistance).
# If StyleDistance separates Fontany≠Rejec -> the move-channel is AUTHOR-GENERAL (F59 Voice-result a special case);
# if it pools them (~0.5) yet separated Voices (F59) -> the move-channel separation is VOICE/register-specific.
import sys
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_basins_allsource as vba
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score
from collections import Counter

def main():
    print("loading StyleDistance + collecting all-source (measure grain, cap 250/provenance)…")
    from sentence_transformers import SentenceTransformer
    sd = SentenceTransformer("StyleDistance/styledistance")
    by = vba.collect_all("measure", cap=250)
    keep = ["coauth", "human-raw", "human-fontany", "human-rejec", "operator", "lares-session", "lares-gen"]
    blocks, prov = [], []
    for s in keep:
        for b in by.get(s, []): blocks.append(b); prov.append(s)
    prov = np.array(prov)
    print(f"n={len(blocks)} provenance-mix={dict(Counter(prov))}")
    X = sd.encode(blocks, normalize_embeddings=True, show_progress_bar=False)

    def bac(members, labelfn, name):
        idx = [i for i, p in enumerate(prov) if p in members]
        Xs, y = X[idx], np.array([labelfn(prov[i]) for i in idx])
        if len(set(y)) < 2 or min(Counter(y).values()) < 10: print(f"  {name:34} — too few"); return
        s = cross_val_score(LogisticRegression(max_iter=1000, class_weight="balanced"), Xs, y, cv=5,
                            scoring="balanced_accuracy").mean()
        print(f"  {name:34} balanced-acc={s:.3f}  (chance 0.50, n={len(idx)})")

    print("\n=== StyleDistance held-out AUTHOR separation (the F61 follow-up) ===")
    bac({"human-fontany", "human-rejec"}, lambda p: p == "human-fontany", "Fontany vs Rejec (human-vs-human)")
    bac({"human-fontany", "human-raw"}, lambda p: p == "human-fontany", "Fontany vs RAW/Wilson (human types)")
    bac({"human-fontany", "human-rejec", "human-raw", "operator", "lares-session", "lares-gen"},
        lambda p: not p.startswith("lares"), "HUMAN(+op) vs AGENT")
    bac({"operator", "lares-session"}, lambda p: p == "operator", "operator vs agent-session (F44 redo)")
    bac({"coauth", "human-fontany"}, lambda p: p == "coauth", "co-authored vs Fontany-human")
    # all-provenance multiclass + blind cluster source-mix
    s = cross_val_score(LogisticRegression(max_iter=1000, class_weight="balanced"), X,
                        prov, cv=5, scoring="balanced_accuracy").mean()
    print(f"  {'ALL 7-provenance (multiclass)':34} balanced-acc={s:.3f}  (chance {1/len(keep):.3f})")
    P = PCA(n_components=10, whiten=True, random_state=0).fit_transform(StandardScaler().fit_transform(X))
    pred = AgglomerativeClustering(n_clusters=7, linkage="ward").fit_predict(P)
    ari = adjusted_rand_score([keep.index(p) for p in prov], pred)
    print(f"  BLIND cluster (k=7) ARI vs provenance: {ari:.3f}")
    print("\n  Read: high Fontany-vs-Rejec => move-channel is AUTHOR-GENERAL; ~0.5 => F59 Voice-separation is")
    print("  register/Voice-specific, not raw-author. EXPLORATORY/DEV.")

if __name__ == "__main__":
    main()
