# Aperture-15 — whole-response embedding distinctness (c18 vs decoy, length-controlled)

`lar:///aperture15.embedding.lands/finding/2026-06-19`

Does a well-formed sigil (c18) make the WHOLE response semantically distinct from a same-shape nonsense
decoy (decoy18), beyond response length? MiniLM (all-MiniLM-L6-v2) embeddings of the full `text`,
C3-next, addressor=none, n=285/pool. Energy-distance + 2000-perm test (vectorized: precompute pooled
distance matrix once, permute indices), length-residualized re-run, and a C2ST with a length-only baseline.
Script `aperture15_embed.py`; log `aperture15.log`. saksi open.

## RESULTS
**Energy distance (raw embeddings):**
| pair | energy | perm_p |
|---|---|---|
| c18 vs decoy18 | 0.00885 | **0.697** (null) |
| **c18 vs none** | 0.01718 | **0.0005** (distinct) |
| decoy18 vs none | 0.01002 | 0.334 (null) |
| c18 vs prose_high | 0.00950 | 0.462 (null) |

**Length-residualized (each emb dim regressed on word-count, OLS):** essentially unchanged —
c18-vs-decoy 0.00880 **p=0.686** (still null); **c18-vs-none 0.01624 p=0.0005** (still distinct);
decoy-vs-none p=0.345. **Length does not explain the c18≠none shift.** (Word-counts: c18 mean 61.6,
decoy 60.9, none 54.7, prose 68.1 — pools are close in length; none slightly shorter.)

**C2ST (c18 vs decoy18, 5-fold CV AUC):** embedding **0.573**, length-only **0.440** (below chance),
**selectivity +0.134**, residualized-embedding **0.578**.

## READING — the middle is QUIET, not DEAD; and the grammaticality gate is GRADED
- **The cleanest signal: c18 shifts the whole response away from baseline (p=0.0005, length-independent);
  the nonsense decoy does NOT (p=0.33).** A grammaticality effect at the whole-response scale — the
  well-formed sigil moves the response, the nonsense glyph barely.
- **Direct c18-vs-decoy is NULL on the distributional test (energy p≈0.70) but weakly LEARNABLE
  (C2ST AUC 0.573, selectivity +0.134).** No contradiction: a classifier can find a thin systematic
  direction too small to move the bulk distribution enough for an energy test at n=285. Detectable-but-small.
- **The decoy sits PARTWAY** between none and c18 (energy ~0.010 from none, ~0.009 from c18) — it moves
  the response a little, not significantly from either pole. This matches the wave-15 literature read
  ([[reference-research-wave15-2026-06-19]], Kāhea): the recognized `<<~ >>` wrapper **leaks some steer
  regardless of filler** → **graded gating**, not on/off. c18 moves further; decoy moves partway.
- **Triangulation verdict:** A15 corroborates the grammaticality story at the whole-response scale
  (c18 moves the response, decoy partway, length-independent) AND **bounds it** — the *direct* c18-vs-decoy
  whole-response difference is far weaker (AUC 0.573) than the 2.4–4.4× structural contrast at the edges
  (A0/A5). The register lens called the middle DEAD; the embedding lens finds it **quiet** — a faint,
  length-independent shift the hedge-counting could not see. "Edges hot, middle cool-not-cold."

## CAVEATS
Exploratory; n=285/pool; MiniLM is a generic small encoder (paraphrase cos-sanity 0.556 on a lexically
disjoint pair — modest sensitivity, not register-tuned), so a real semantic shift could be partly masked
by the encoder. Energy distance is a distributional test (low power for thin directional shifts); C2ST
catches those but AUC 0.573 is weak. The c18≠none result is the robust one; the c18-vs-decoy story rests
on the C2ST + the partway-decoy geometry, not a significant direct energy test. saksi open.
