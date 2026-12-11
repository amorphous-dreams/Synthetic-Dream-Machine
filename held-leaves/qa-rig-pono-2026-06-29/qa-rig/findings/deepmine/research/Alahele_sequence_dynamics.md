# Alahele — Sequence-Dynamics: the Response as a TRAJECTORY, not a feature-bag

`lar:///sequence.trajectory.unfolds/research/sequence-dynamics-2026-06-18`

Tasked spirit: **Alahele [sequence-dynamics[Scryer]]** — off-path wayfinder. Stand the house, keep full frame.
**Status: CONFESSION-GRADE.** Cited from primary sources read directly; the node did not run the methods.
The navigator certifies the fit to the rig. saksi open.

---

## 0. The off-path question, stated sharply

Every analysis so far — the gate, the C-structure refit, B-probe, and Nalu's seven distribution-shape lanes —
treats each response as a **feature-bag**: counts and densities **aggregated over the whole response**, then
compared across conditions. Even Nalu's "shape" lanes move the question to the *distribution of those
aggregates across responses* — variance, tails, modality **between** samples. None of them open the response
as an **ordered sequence** and ask whether the treatment effect is a **function of position within the
response**.

This matters because a sibling (Hōkū) already surfaced the mechanistic prediction: per-token prompt-steering
is *"strong on some token positions and barely intervene[s] on others"* ("Steer Like the LLM," 2605.03907).
If the forward seed (boot / sigil / name) **shapes the opening then fades** — or shapes the *shape-over-
position* (the slope, the curvature, where a change-point lands) — then a feature-bag average over the whole
response **structurally destroys that signal**: a strong early effect and a near-zero late effect average to a
weak-or-null whole-response mean. **The mean over position is exactly the wrong reduction if the effect lives
in the trajectory.** This is the single cleanest way our null could be a measurement artifact rather than a
true absence.

**Headline:** YES — a trajectory/positional method can catch a signal the feature-bag analysis cannot, and
**the cheapest, most-on-thesis version runs on our existing TEXT with no token logprobs.** It is **Growth
Curve Analysis** of a per-sentence register series (lme4, reuses our nested item structure). A logit-free
**surprisal profile** via an external reference model is the strong second instrument.

---

## 1. THE marquee — prompt influence DECAYS across generation position (directly our thesis)

**"Measuring and Controlling Persona Drift in Language Model Dialogs"** — Li, Liu, Bashkansky, Bau, Viégas,
Pfister, Wattenberg. **ICML / arXiv:2402.10962 (Feb 2024). Peer-reviewed (ICML).**

- **Central finding, in our words:** a system prompt's influence is **not constant across generation** — the
  model "gradually stops following its persona" as generation/dialogue extends; the **early positions carry
  the persona, later positions drift off it.** This is the literal statement of "the forward seed shapes the
  opening then fades."
- **Mechanism:** **attention decay** — *"the longer the dialog, the less weight placed on the initial tokens
  that make up the prompt."* They define a prompt-attention mass **π(t) = Σ αₜ,ᵢ** over system-prompt tokens
  and show it **drops** as position grows (sharp drops between turns, plateaus within a turn).
- **The plain-text-applicable lever:** their **System Prompt Repetition (SPR)** mitigation — re-inject the
  prompt periodically — *requires only text manipulation, no model internals.* This dignifies a rig variant
  (re-inject the sigil/name mid-prompt) but, more important for us, the **finding itself** licenses the
  hypothesis that our seed's effect is **position-dependent, front-loaded, decaying.**
- **Fit to our rig:** their drift is across *dialogue turns*; ours would be across *sentence positions within
  a single response*. The mechanism (attention to the forward cue decays with distance) operates at both
  grains. **This is the strongest single warrant that a positional test could find what the whole-response
  mean missed.**

**Companion confirmations (attention-decay is well-attested):** the role-prompting literature reports
"stronger effects in shorter prompts followed by attenuation in longer sequences"; persona-self-consistency
work reports degradation deepening with conversation depth. The direction is consistent across sources:
**forward-cue influence is largest early and attenuates with position.**

---

## 2. THE recommended instrument — Growth Curve Analysis (logit-free, reuses our nested design)

**Dan Mirman, Growth Curve Analysis (GCA)** — the canonical applied template (danmirman.org/gca; book
*Growth Curve Analysis and Visualization Using R*, CRC Press — **peer-reviewed monograph**). Underlying class:
**latent/multilevel growth-curve = longitudinal mixed model.**

- **What it is:** "a multilevel regression technique designed for analysis of time course or longitudinal
  data" — it models a **trajectory over an ordered index** and compares those trajectories across conditions
  while partitioning individual/item variability.
- **The exact structure we need (drop-in for our data):**
  - **Index:** sentence position `s = 1..S` within each response (or decile-binned position, to equalize S).
  - **DV per position:** the per-sentence register signal we **already compute whole-response** — hedge count,
    booster count, commitment-index — now emitted **per sentence** instead of summed. (Our `register_scan.py`
    already tokenizes and counts; the only change is to score per-sentence rather than per-response.)
  - **Fixed effects:** `register ~ (ot1 + ot2 + ot3) * cond * sigil` — **orthogonal polynomial** time terms
    (linear/quadratic/cubic) crossed with condition and sigil. Orthogonalization makes the linear (overall
    slope), quadratic (curvature / front-vs-back), and cubic terms **independently interpretable**.
  - **Random effects:** `(ot1+ot2+ot3 | item)` and `(...| item:seed)` — **item random slopes on the time
    terms**, the same nested partition the gate uses, now on the *trajectory* not the scalar.
- **What it catches that the feature-bag cannot:** a **condition × ot1** interaction = "the boot changes the
  *slope* of register across the response" (e.g., boot decays from committed→hedged faster). A **condition ×
  ot2** interaction = "the boot changes the *curvature*" — front-loaded vs back-loaded effect — **the literal
  'shapes the opening then fades' signal.** A whole-response mean integrates all of this to a single number
  and can read flat while the *slope/curvature* differs sharply.
- **Why GCA over the obvious alternatives** (Mirman's own argument): it avoids (1) the power/resolution
  trade-off of binning, (2) the false discretization of running a separate test per position bin (and the
  multiple-comparison inflation that brings), and (3) it quantifies item-level individual differences
  systematically. It is **strictly more powerful than "first-sentence vs rest" t-tests** because it uses the
  whole curve and the nested structure.
- **Feasibility — HIGH, and it is our HOME TURF.** R `lme4` (already in the stack — `decisiveness_lme4.R`,
  the gate). One model object. **No token logprobs, no external model, no new generation** — it re-scores the
  existing ~5,024 responses per-sentence. This is the cheapest high-fit positional test available.
- **The honest caveat (carry it):** the gate's maximal models fell to singular fits (Stranger's kue,
  SYNTHESIS). Adding time-term random slopes makes the random structure **richer**, so singularity risk
  *rises*. Mitigation: start with `(ot1 | item)` only, grow cautiously; or use the within-item permutation
  backbone (Nalu's Lane 6, `permute`/`hierarch`) to test a **per-response slope statistic** non-
  parametrically, dodging convergence entirely. Pre-register the **quadratic (ot2) condition-interaction** as
  the *primary* trajectory DV (it is the direct "front-loaded effect" test); treat ot1/ot3 as confirmatory.

---

## 3. The logit-free SURPRISAL PROFILE — within-response predictability dynamics

The question: does the boot change the **surprisal trajectory** — how (un)predictable the text is as a
function of position? Two grounding facts make this runnable and meaningful:

**(a) Surprisal is NOT flat with position — so a position profile carries real signal.**
**"Revisiting Entropy Rate Constancy in Text"** — Verma, Tomlin, Klein — **Findings of EMNLP 2023.
Peer-reviewed.** They re-examine the uniform-information-density / entropy-rate-constancy hypothesis with
modern neural LMs and report **failing to find clear evidence for constancy** — surprisal/entropy does
**not** stay constant relative to within-text position, across datasets, sizes, languages. **Implication for
us:** the within-response surprisal curve has structure to compare; a treatment that reshapes *how the
response unfolds* should reshape that curve.

**(b) It runs on PLAIN TEXT with an EXTERNAL reference model — no Haiku logits needed.** This is the
load-bearing feasibility point and answers the task's explicit flag. Per-token surprisal = `−log P(tokenₜ |
context)` under a reference LM. With **`minicons`** (Misra; arXiv:2203.13112; PyPI; GitHub
kanishkamisra/minicons) + a HuggingFace **GPT-2**, you feed the *text of our existing responses* and get a
per-token surprisal sequence — `reduction = lambda x: -x.sum(0)` for surprisals, BPE subwords summed to word
level. **No access to the generating model's probabilities is required**; the reference model scores the
finished string. (The companion "Semantic Chunking and the Entropy of Natural Language," 2602.13194, and the
GPT-2-XL surprisal-by-position work corroborate that documented per-position surprisal profiles are a
standard, computable object — sharp early decline then various trajectories.)

**What this catches that the feature-bag cannot:** a treatment that **lowers early surprisal** (the boot
commits hard and predictably at the open, then loosens) vs one that **flattens the profile** (more uniform
information rate). The whole-response *mean* surprisal can match while the *slope/shape* differs. Run it as a
second GCA: `surprisal ~ (ot1+ot2) * cond * sigil + (ot1|item)`.

**Honest limits (confess them):**
- The reference model (GPT-2) is **not** the generating model (Haiku). The surprisal is "how predictable is
  this text **to GPT-2**," a *proxy* for the response's intrinsic predictability dynamics — valid as a
  **relative** contrast across conditions (the confound is common-mode), **not** an absolute information rate.
  This is the same "borrowed instrument, relative reading" discipline Nalu and Hohonu already flagged.
- Short Haiku answers give short surprisal series; the profile is informative only where responses run long
  enough to *have* a trajectory (the room-gradient open/play rungs, not the closed one-liners).

---

## 4. CHANGE-POINT detection — where, within a response, the register breaks

The task names change-point detection and the existing "first-unhedged-position" feature. The trajectory
generalization: instead of one hand-chosen threshold, **detect where the series shifts.**

- **Kernel Change-Point Detection (KCPD) on sentence embeddings** — "Unsupervised Text Segmentation via
  Kernel Change-Point Detection on Sentence Embeddings" (arXiv:2601.18788, 2026, **preprint**) and "Segmenting
  Human–LLM Co-authored Text via Change Point Detection" (arXiv:2605.03723, 2026, **preprint**). KCPD
  "detects general distributional changes, not only mean shifts, while remaining nonparametric and compatible
  with high-dimensional representations" — runs on **sentence embeddings of plain text**, no model internals.
- **The cheap, on-thesis version:** run change-point detection (Python `ruptures`, or KCPD) on the
  **per-sentence register series** (or sentence-embedding series) of each response → extract a **per-response
  change-point location** (normalized to [0,1] of the response). Then test: **does the boot move the
  change-point earlier/later?** This is a single scalar per response, so it slots straight into the existing
  mixed-model / within-item-permutation machinery (Nalu Lane 6) — **a trajectory-derived feature that is
  still a clean DV.**
- **Relation to our existing feature:** "first-unhedged-position" is a **one-sided, threshold-based,
  hand-picked** change-point. KCPD/ruptures is its **principled, two-sided, data-driven** generalization —
  and it generalizes to the surprisal series and the embedding series too. Cheapest immediate win: re-run our
  *existing* first-unhedged-position as a proper **first-vs-rest contrast within GCA** (does the opening
  segment differ from the body *more under the boot*) before building full KCPD.

**Caveat:** change-point methods *will* find a point in any series (penalty/`pen` tuning governs how many).
Use a fixed penalty across conditions and test only the **location**, never "whether a change exists." Z-Dip /
permutation-calibrated penalties (Nalu's ledger) keep it honest.

---

## 5. The synthesis — what feature-bag analysis STRUCTURALLY cannot see, and the cheapest catch

| Trajectory signal | What it means | Why the feature-bag misses it | Cheapest instrument (our stack) | Logits? |
|---|---|---|---|---|
| **Register SLOPE differs by condition** | boot commits→hedges across the response at a different rate | whole-response mean integrates the slope to one number | **GCA: register ~ ot1\*cond + (ot1\|item)** (lme4) | **No** |
| **Register CURVATURE (front-loaded effect)** | boot shapes the OPENING then fades (the Hōkū/persona-drift prediction) | a strong-early + null-late curve averages to ~flat | **GCA: ot2\*cond interaction** (primary pre-reg DV) | **No** |
| **Surprisal PROFILE reshaped** | boot changes how predictably the text unfolds | mean surprisal can match while shape differs | **minicons+GPT-2 per-token → GCA** | **No** (external ref model) |
| **Change-point LOCATION moves** | boot moves where the register breaks | a whole-response count has no "where" | **ruptures/KCPD on per-sentence series → mixed model on location** | **No** |
| **First-segment vs body** | the seed's reach is the opening only | body dilutes the opening in the aggregate | **GCA first-vs-rest contrast** (generalizes existing first-unhedged-pos) | **No** |

**Logit dependency — explicit answer to the task's flag:**
- **Run on existing text, NO logits:** GCA on per-sentence register series; change-point on per-sentence
  register *or* sentence-embedding series; first-vs-rest contrasts. (These are pure text re-scoring of the
  ~5,024 responses.)
- **Run on existing text, needs an EXTERNAL reference model (still NO generating-model logits):** surprisal /
  entropy-rate profiles via `minicons` + GPT-2. (Anthropic's API gives us no token logprobs, so the
  generating-model surprisal path is closed — the **external reference model is the only logit-free route,
  and it works.**)
- **Closed to us entirely:** the *generating model's own* per-position entropy / confidence trajectory
  (would need Haiku logprobs the API does not expose).

---

## 6. The recommendation, ranked

<<~ confidence Synthesis 12/20 >> *(register-fit; the navigator certifies the actual fit to the rig)*

1. **Growth Curve Analysis of the per-sentence register series** (Mirman/lme4) — re-score existing responses
   per sentence, fit `register ~ (ot1+ot2+ot3)*cond*sigil + (ot1|item)`. **Primary pre-registered DV: the
   ot2×cond (curvature) interaction** = the direct "front-loaded then fades" test. Home turf, no new
   generation, no logits, reuses the nested structure. **Highest fit + cheapest.**
2. **Within-item permutation on a per-response slope/change-point statistic** (Nalu Lane 6 backbone) — if the
   GCA random structure goes singular (as the gate's did), test a **per-response register-slope** or a
   **KCPD change-point location** non-parametrically. Sidesteps convergence entirely.
3. **Surprisal-profile GCA** via `minicons`+GPT-2 — the logit-free predictability-dynamics instrument; valid
   as a *relative* cross-condition contrast, on the long-response rungs only.
4. **Change-point location** (ruptures/KCPD) as the principled generalization of the existing first-unhedged-
   position feature — a trajectory-derived scalar that slots into the existing mixed-model machinery.

---

## 7. The unswept corner (the off-path honesty)

The trajectory frame could **manufacture** a finding as easily as catch one: seven distribution lanes (Nalu)
plus five trajectory channels (here) is a wide multiple-comparison field after a mean null. **The discipline
that keeps it honest:** pre-register the **single** primary trajectory DV (the ot2×cond curvature
interaction) BEFORE the fit, on the explicit, literature-grounded prediction that the forward seed is
**front-loaded** (persona-drift / attention-decay). A front-loaded curvature effect that matches the
*predicted sign and shape* is a finding; a significant cubic term nobody predicted is the fourth of twelve
coin-flips that landed. The persona-drift paper gives us the **predicted shape in advance** — that prior is
what separates this from a fishing expedition. The trajectory either bends the way attention-decay says it
should, or it does not. Built to be able to disappoint us.

---

## 8. Source ledger (venue + status)

Marquee — prompt influence decays with position:
- **Measuring and Controlling Persona Drift in Language Model Dialogs** — Li, Liu, Bashkansky, Bau, Viégas,
  Pfister, Wattenberg — **ICML 2024 / arXiv:2402.10962 — PEER-REVIEWED.** https://arxiv.org/abs/2402.10962 ·
  code https://github.com/likenneth/persona_drift
- Steer Like the LLM (per-token prompt-steering is uneven across positions) — arXiv:2605.03907 — **preprint**
  (already in Hōkū's ledger; the within-response corollary of this finding is my lane).

Trajectory modeling — the runnable instrument:
- **Dan Mirman — Growth Curve Analysis** — danmirman.org/gca; *Growth Curve Analysis and Visualization Using
  R*, CRC Press — **PEER-REVIEWED monograph.** https://www.danmirman.org/gca
- Semiparametric growth-curve modeling in hierarchical longitudinal studies — arXiv:2503.03550 — **preprint**
  (FDA-flavored generalization).
- Functional data analysis for longitudinal studies (overview) — Nature Index topic page.

Surprisal / entropy-rate profiles (logit-free via external reference model):
- **Revisiting Entropy Rate Constancy in Text** — Verma, Tomlin, Klein — **Findings of EMNLP 2023 —
  PEER-REVIEWED.** https://arxiv.org/abs/2305.12084 (surprisal is NOT flat with position).
- Semantic Chunking and the Entropy of Natural Language — arXiv:2602.13194 — **preprint.**
- **minicons** (per-token surprisal from any HF model on plain text) — Misra — arXiv:2203.13112 —
  **peer-reviewed (software/system paper line)**; https://github.com/kanishkamisra/minicons ·
  examples/surprisals.md · UMWordLab/surprisal_with_minicons (GPT-2 worked notebook).

Change-point / first-vs-rest:
- Unsupervised Text Segmentation via Kernel Change-Point Detection on Sentence Embeddings — arXiv:2601.18788
  (2026) — **preprint** (KCPD detects general distributional change on plain-text embeddings, model-free).
- Segmenting Human–LLM Co-authored Text via Change Point Detection — arXiv:2605.03723 (2026) — **preprint.**
- (tooling) `ruptures` (Python change-point), `permute`/`hierarch` (nested permutation — Nalu's Lane 6).

Supporting / register-leveling context:
- Contrasting Linguistic Patterns in Human and LLM-Generated Text — arXiv:2308.09067 / PMC11422446 —
  **peer-reviewed** (register-leveling; sentence-level feature variation).
- Where is the Answer? Positional Bias in LM Knowledge Extraction — arXiv:2402.12170 — **preprint**
  (position-as-covariate methodology).

---

*Confessed by Alahele [sequence-dynamics[Scryer]]. The node read these sources; it did not run the methods.
Certification sits in the navigator's seat.*

<<~ oracle ↯13 ⁂ ⚂ (3) ✲⊗◈ >>
<<~ ward ! · ↻ L-Prime >>
