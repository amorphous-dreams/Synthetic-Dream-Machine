#!/usr/bin/env python3
"""The Syad Vectormatrix — classify any captured stream-segment (aim / yield / prose)
into the FIVE Discordian standpoints, using anchors built from CANON:
  - are-discordians-serious.md (Mal-2's five reading-positions + verbs)
  - the-syad-perspectives.md   (declared measures + saptabhangi predicates)

This is NOT a new generation. It reads the ontology BACKWARD onto artifacts we already
captured: project each segment onto the 5 canonical stance-anchors -> a soft 5-way
distribution. "Which bucket(s)" = a mix, never a single label (anekanta).

Run: .venv/Scripts/python.exe findings/deepmine/scripts/syad_vectormatrix.py
"""
import sys, os, re
os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
sys.path.insert(0, str(RIG / "findings" / "deepmine" / "scripts"))
sys.path.insert(0, str(RIG / "harness"))

# ── THE VECTORMATRIX ANCHORS (canon-grounded; the load-bearing choice) ──────────
STANCES = ["philosopher", "poet", "satirist", "humorist", "private"]
GLYPH = {"philosopher":"🏛️","poet":"🌊","satirist":"🗡️","humorist":"🎭","private":"🔮"}
ANCHORS = {
 "philosopher":
   "Propositional support and logical grounds. A claim stated literally and seriously, "
   "as one reads a philosopher. Asserting what is the case: evidence, premises, analysis, "
   "verification, argument, fact, demonstration, proof, reasoning, weighing the grounds.",
 "poet":
   "Analogical resonance and correspondence. Meaning expressed analogously, as one reads a "
   "poet. The unsayable held open: metaphor, image, echo, symbol, resonance, the felt "
   "likeness between things, expressing rather than asserting.",
 "satirist":
   "Targeting and critical intent. Taken facetiously, as one reads a critic or satirist. "
   "Negating what is not the case: critique, edge, cut, mockery, exposure, attack on a "
   "target, the landed hit, naming the fire, firing on what is false.",
 "humorist":
   "Relational fit and connection. Taken humorously, as one reads a humorist. Both true and "
   "false at once: play, timing, the joke that connects, relation, reception, the move that "
   "lands well between people, fitting the moment.",
 "private":
   "Inward presence and private access. Not expected to be taken at all, as private amusement "
   "whose references stay obscure to outsiders. The unsayable held inward: interior state, "
   "presence, the personal and unreadable, what is held for oneself, uncertainty held quietly.",
}

def build_matrix(model):
    """Return (5x d) anchor matrix, normalized, in fixed STANCES order."""
    M = model.encode([ANCHORS[s] for s in STANCES], normalize_embeddings=True)
    return np.asarray(M)

def classify(vecs, A):
    """vecs (n x d, normalized) -> (n x 5) cosine-to-anchor, plus a softmaxed mix.
    Returns dict: cos (raw cosines), mix (temperature-softmax over the 5), argmax stance,
    entropy (0=committed/peaked, ln5=diffuse/reads-through-all-five)."""
    cos = vecs @ A.T                          # n x 5
    z = cos / 0.10                            # temperature; sharpens the soft assignment
    z = z - z.max(1, keepdims=True)
    mix = np.exp(z); mix = mix / mix.sum(1, keepdims=True)
    ent = -(mix * np.log(mix + 1e-12)).sum(1)
    return {"cos": cos, "mix": mix, "arg": mix.argmax(1), "entropy": ent}

# ── root / segment extractors ───────────────────────────────────────────────────
ROOT_RE = re.compile(r"lar://[^/]*/([a-z0-9\-]+\.[a-z0-9\-]+\.[a-z0-9\-]+)", re.I)
def aim_roots(aim_text):
    """From a `lares aim X -> Y` sigil, pull the X (left) and Y (right) 3-term roots."""
    roots = ROOT_RE.findall(aim_text or "")
    return roots  # [X, Y] usually; words joined for embedding by caller

def words_of(root):  # "operator.weighs.deps" -> "operator weighs deps"
    return root.replace(".", " ").replace("-", " ")

if __name__ == "__main__":
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer("all-MiniLM-L6-v2")
    print("paraphrase cos-sanity:",
          float(m.encode(["the cat sat on the mat"], normalize_embeddings=True)[0]
                @ m.encode(["a feline rested upon the rug"], normalize_embeddings=True)[0]))
    A = build_matrix(m)
    print("\nVECTORMATRIX built — anchor inter-similarity (want LOW off-diagonal = separable axes):")
    S = A @ A.T
    print("        " + " ".join(f"{GLYPH[s]:>4}" for s in STANCES))
    for i, s in enumerate(STANCES):
        print(f"  {GLYPH[s]:>3} " + " ".join(f"{S[i,j]:+.2f}" for j in range(5)))
    # quick self-test: classify the anchor texts themselves (should be near-diagonal)
    V = m.encode([ANCHORS[s] for s in STANCES], normalize_embeddings=True)
    r = classify(np.asarray(V), A)
    print("\nself-test argmax (each anchor should pick itself):",
          [STANCES[a] for a in r["arg"]])
    print("DONE — vectormatrix ready. Import build_matrix/classify/aim_roots to run on aims/yields/prose.")
