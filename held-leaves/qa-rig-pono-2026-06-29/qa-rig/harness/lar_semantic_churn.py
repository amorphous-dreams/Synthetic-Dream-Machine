# lar_semantic_churn — the GRADIENT version of the drift-gradient test (operator: "not just literal churn").
# Literal change-rate (changed/not) is BINARY; SEMANTIC churn (cosine distance between consecutive slot-embeddings)
# is the true continuous gradient. Embeds each Ha/Ka/Ba slot-phrase per turn (sentence-transformers, CPU) and
# measures mean turn-to-turn cosine distance per slot — does Ba move FARTHER in meaning than Ha, not just differ?
import sys, re, statistics as st
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
from lar_uri_analyzer import turns_from, LAR, root_slots

def bearing_seq(path):
    seq=[]
    for t in turns_from(path):
        threes=[r for r in (root_slots(x) for x in LAR.findall(t)) if r and len(r)==3]
        if threes: seq.append(tuple(threes[-1]))
    return seq

def phrase(term):  # hyphenated compound -> words
    return term.replace("-", " ").replace("_", " ").strip()

def analyze(path, model):
    import numpy as np
    seq=bearing_seq(path); n=len(seq)
    print(f"\n=== {path.split('/')[-1]}: {n} three-term bearings ===")
    if n<4: print("  (too few for semantic churn)"); return
    labels=["Ha(heading)","Ka(angle)","Ba(dynamic)"]
    out={}
    for i,lab in enumerate(labels):
        phrases=[phrase(s[i]) for s in seq]
        emb=model.encode(phrases, normalize_embeddings=True, show_progress_bar=False)
        # consecutive cosine distance = 1 - dot (already normalized)
        dists=[1.0 - float(np.dot(emb[j], emb[j+1])) for j in range(len(emb)-1)]
        out[lab]=(st.mean(dists), st.median(dists))
        print(f"  {lab:14} mean cosine-distance turn→turn = {st.mean(dists):.3f} (median {st.median(dists):.3f})")
    ha=out["Ha(heading)"][0]; ka=out["Ka(angle)"][0]; ba=out["Ba(dynamic)"][0]
    mono = ha < ka < ba
    print(f"  → SEMANTIC drift-gradient: Ha {ha:.3f} {'<' if ha<ka else '≥'} Ka {ka:.3f} {'<' if ka<ba else '≥'} Ba {ba:.3f}"
          f"  — {'MONOTONIC Ha<Ka<Ba (boot claim CONFIRMED semantically)' if mono else ('Ha-slowest holds' if ha<ba and ha<ka else 'gradient NOT clean — investigate')}")

if __name__=="__main__":
    paths=sys.argv[1:] or ["qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md"]
    print("loading sentence-transformer (CPU)…")
    from sentence_transformers import SentenceTransformer
    model=SentenceTransformer("all-MiniLM-L6-v2")
    for p in paths: analyze(p, model)
