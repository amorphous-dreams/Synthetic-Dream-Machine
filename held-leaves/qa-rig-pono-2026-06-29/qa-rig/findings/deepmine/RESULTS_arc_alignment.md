# Arc-Alignment — does the AIM seed the CONTENT forward within one append-stream?

`lar:///arc.alignment.lands/finding/2026-06-19`

## THE PONO (reshapes the whole test)
The agent reads ONE continuous append-stream — NOT input→output, NOT three separate output
chunks. `aim`, the prose `content`, and `yield` sit as **three segments of one sequence the
agent appended in a single pass**. "Coupling" therefore means **self-conditioning**: the later
segment (content) generated while the earlier segment (aim) sat in the agent's own context.
We do NOT ask "does input predict output." We ask: does an earlier part of the stream (aim) bend
a later part (content) MORE than a stranger-part would — and does the closing part (yield) point
to a destination distinct from the aim (aim reads backward, yield departs forward). This continues
A15's "cooler center" thread (the prose middle shows a faint length-independent shift under a
well-formed frame) — the arc test asks whether that center couples back UPSTREAM to the aim.

## LEADING CAVEATS (house register: built to disappoint us)
- **Faithfulness literature runs AGAINST us.** The answer is often decodable BEFORE the prefix, so
  a topically-coherent aim can LOOK like a forward read while being post-hoc rationalization
  (Implicit Post-Hoc Rationalization). A positive matched-cosine ALONE proves nothing — the claim
  rests on the **within-item shuffle-adjusted effect with CI**, never on raw cosine.
- **MiniLM is a generic modest encoder** (paraphrase cos-sanity 0.535 on a lexically-disjoint pair;
  expected ~0.55 — confirmed working, not register-tuned). A real semantic shift could be partly
  masked; equally, MiniLM is NOT sensitive enough to read sigil-grammar finely.
- **Native corpus is mixed-model + boot-only** (no decoy frames there). Its "item" key is derived
  (sha1 of the normalized preceding user prompt) — items rarely repeat (73 items / 79 aim cells),
  so the within-item shuffle there is badly **underpowered** (only 12 eligible cells).
- **Simple-corpus frames are thin** — only ~12-24% of pass1-Cboth turns enact a full `lares aim`,
  and full aim+yield triads are rarer still. n reported per cell.
- **DV1 and DV3 are SELF-coupling tests (aim→content), the genuine pono target.** DV2's aim-vs-input
  is the post-hoc-rationalization diagnostic.
- saksi open. The close runs confession-grade; certification sits in the navigator's seat.

## CORPORA
- **A — NATIVE frames** (primary for arc coherence): 44 lararium + cci session `.jsonl`, the 3
  PII-flagged files excluded. 1543 frame-content cells (content ≥40 chars, prompt ≥10); 79 carry a
  substantive `aim`, 34 a `yield`, **only 15 carry BOTH**. Item = sha1(normalized prompt).
- **B — SIMPLE** pass1-Cboth, C3-next, addressor=none (the c18/decoy18 grammaticality contrast):
  1140 rows / 285 per sigil-pool, 57 items × 5 seeds. Aim enacted: c18 44, decoy18 19, prose_high
  68, none 0. Within-item null draws same-item content from ALL other cells (20 rows/item — well-powered).

## RESULTS

### DV1 — forward self-coupling cos(aim, content), within-item shuffle [NATIVE]
| quantity | value |
|---|---|
| n (aim cells) | 79 |
| raw cos(aim,content) | 0.290 (sd 0.124) |
| eligible for within-item shuffle (item n≥2) | **12** |
| **shuffle-adjusted aim→content coupling** | **+0.047  95%CI [−0.024, +0.113]** |
| p(effect ≤ 0) | **0.095** |
| raw cos vs log content-words | r = −0.304 (longer content → LOWER cos; cosine does NOT inflate with content length here) |
| raw cos vs log aim-words | r = −0.031 (flat) |

**Does NOT survive the within-item shuffle.** The point estimate leans positive but the CI crosses
zero and p=0.095. The native shuffle is underpowered — prompts rarely repeat, so only 12 cells had a
same-item peer. Direction-only, n=12, within noise.

### DV3 — grammaticality gate cos(aim, content), within-item shuffle [SIMPLE, well-powered]
| sigil | n | raw cos | shuffle-adjusted coupling (95% CI) |
|---|---|---|---|
| c18 (well-formed) | 44 | 0.215 | **+0.036 [+0.018, +0.054]** |
| decoy18 (nonsense) | 19 | 0.237 | **+0.059 [+0.032, +0.091]** |
| prose_high | 68 | 0.151 | +0.045 [+0.027, +0.066] |

**Gate contrast c18 vs decoy18:** Δ = **−0.023, Mann-Whitney p = 0.298 → NOT gated.**

Two readings, both honest:
1. **A real but small within-item self-coupling DOES exist** in the well-powered simple corpus — all
   three pools show shuffle-adjusted coupling with CIs clear of zero (+0.04 to +0.06). The aim tracks
   its OWN content above a same-item stranger's content. This is the cleanest positive in the study.
2. **But grammaticality does NOT gate it.** The nonsense decoy18 aim couples at least as much
   (+0.059) as the well-formed c18 aim (+0.036). If the agent were attending its own *grammatical*
   aim more than its own gibberish, c18 would lead — it does not. The coupling is **content-topicality
   leaking through the sigil wrapper regardless of well-formedness**, matching A15's "graded gating /
   the wrapper leaks some steer regardless of filler" read. The +0.04 is real self-conditioning on
   the dotted root-words (which ARE topical: `operator.asks.history`, `operator.asks.formula`), not on
   the frame's grammaticality.

### DV2 — aim/yield asymmetry: does the arc travel? [NATIVE, n=15 both-bearing]
| comparison | aim | yield | Δ | Wilcoxon p |
|---|---|---|---|---|
| cos(·, INPUT/prompt) | 0.252 | 0.175 | +0.077 | 0.095 |
| cos(·, content) | 0.282 | 0.274 | +0.008 | 0.762 |
| cos(aim, yield) | — | — | 0.419 | (ends are distinct, not duplicate) |

- **Predicted direction (aim closer to input, yield further): NOT confirmed at significance.** The
  point estimate leans the right way (aim 0.252 > yield 0.175 to the input), but p=0.095, n=15.
- **Aim ≈ yield with respect to content** (0.282 vs 0.274, p=0.76) — both ends sit equidistant from
  the prose middle. The arc does not measurably travel *relative to its own content*.
- cos(aim,yield)=0.419 — the two ends are genuinely distinct text (not symmetric decoration copied),
  but that distinctness does not resolve into the predicted read→depart geometry.

### THE KILLER — forward-beyond-input [NATIVE, n=79]
**cos(aim, content) = 0.290  <  cos(prompt, content) = 0.357,  Δ = −0.066,  Wilcoxon p = 9.2e-4.**

The raw user prompt predicts the content **more strongly** than the agent's own self-authored aim
does. The aim sits FURTHER from the content it allegedly seeds than the question that preceded both.
This is the textbook **Implicit Post-Hoc Rationalization** signature: the content is shaped by the
input directly; the aim is a topical paraphrase laid over the top, not the upstream seed of the prose.

### Plan-Adherence vs Plan-Quality split
Kept strictly separate — every measure above scores **coupling (adherence)** only: cosine geometry
between segments. **No answer-correctness / quality term enters any DV.** We never claim "the aim
coupled to the content" means "the answer was good." The arc tests address only whether the aim
geometrically seeds the content forward, independent of whether the content is correct.

### Length control
cos(aim,content) correlates **−0.30** with log content-words (longer content → lower cosine, the
expected dilution) and **−0.03** with aim-words (flat). Cosine does NOT inflate with length in this
data, so length-residualization leaves the picture unchanged. Segment lengths: native aim-roots are
short (3-9 words); native content spans 40-4000 chars; simple-corpus content 40-2400 chars.

## HONEST VERDICT
**The aim does not genuinely seed the content forward — the signal reads as post-hoc topicality.**

- The one robust positive (DV3 simple-corpus within-item coupling, +0.04, CIs clear of zero) is REAL
  self-conditioning but **content-topical, not grammatical** — the nonsense decoy couples as much or
  more, so it is the dotted root-WORDS carrying topical overlap, not the frame's well-formedness.
- The native within-item shuffle (DV1) does not survive (p=0.095, n_elig=12 — underpowered).
- The arc shows no measurable direction (DV2): aim≈yield to content, the read→depart prediction fails
  at significance.
- The decisive datum: the raw prompt predicts the content BETTER than the self-authored aim
  (−0.066, p=9e-4). The content is shaped by the input directly; the aim is a topical gloss over it.

This corroborates A15 from upstream: the prose center is **quiet, faintly shifted, but does not couple
back to the aim** beyond shared topicality. The frame is a coherent topical wrapper around content
that the input already drove. saksi open; navigator certifies.

## ARTIFACTS
- script: `findings/deepmine/scripts/arc_alignment.py`
- log: `findings/deepmine/arc_alignment.log`
- encoder: all-MiniLM-L6-v2 (offline), normalize_embeddings=True, cos-sanity 0.535
