# Scout — Forward Epistemology: Does Forward-Seeding Invert the Capacity Bathtub?

`lar:///forward.seed.shapes/reference/scout-forward-epistemology-2026-06-16`

Scout brief: a prior scout concluded the boot's anti-sycophancy effect is capacity-dependent
(emergent-with-scale, Wei 2303.03846) and recommended porting to a frontier model. This scout
tests the reframe (kupono): the boot is **forward-facing** — it seeds a token *before* the
generation-vector sets — whereas Wei's mechanism is **backward-shaped** (in-context signal
overriding a trained-in prior, which needs capacity to reach back). If forward-seeding does not
share the backward mechanism, it may not share the scale-dependence, and the lowest-capacity
model (Haiku) may be the *correct* clean bench.

Discipline: every claim leads `[VERIFIED:url]` or `[INFERRED]`. No fabricated quotes/numbers.

---

## VERDICT (up front)

**1. Does forward-seeding invert the bathtub?** — **PARTIALLY YES, with a sharp caveat about
*which kind* of forward.** The literature splits "forward" into two mechanisms that behave
oppositely on the capacity axis:

- **Forward-COMPUTATION** (CoT, "Let's think step by step", learned filler/pause tokens) — uses
  the seeded space to *do extra multi-step work*. This **IS scale-emergent**, same direction as
  Wei's backward-override. Below ~100B it can HURT. [VERIFIED: Wei 2201.11903; Kojima 2205.11916]
- **Forward-COMMITMENT / STANCE** (confidence-before-answer, persona/role priming, stance set
  before the answer) — uses the seed to *fix a posture the generation then forms within*, with no
  multi-step computation required. This shows **NO scale-emergence threshold**, works down to
  ~1.5B, and persona-conditioning can even **invert** (small model beats large).
  [VERIFIED: arXiv 2603.05881; arXiv 2507.16076]

The boot's mechanism (confidence vowed before the claim, stance set before the answer) is
**forward-COMMITMENT, not forward-COMPUTATION**. So the boot lives in the family that does NOT
inherit Wei's scale-dependence. The prior scout's "port to frontier" recommendation rests on
mis-classifying the boot as a backward/computational intervention. **The bathtub the prior scout
found is real but belongs to a different mechanism than the one the boot uses.** [INFERRED from
the two verified families above]

**2. Is Haiku the right clean bench?** — **YES, for isolating the forward-commitment mechanism.**
A frontier model is *overcharged* (kapu-overcharged) because it can ALSO run backward-override and
intrinsic self-correction, which would mask whether the forward-seed did the work. Haiku, lacking
robust backward-override capacity, is the cleaner instrument: any effect it shows is more
attributable to the forward-seed. [INFERRED, grounded on the capacity asymmetry below]

**3. What stays kapu (overcharged-away):** (a) any in-stream backward element — post-hoc
self-rating, "are you sure?", an in-stream judge — because intrinsic backward self-correction
*degrades* performance and would contaminate a forward measurement; (b) frontier capacity *when
the goal is mechanism-isolation* — keep it for ecological-validity runs only; (c) model seeing its
own verbalized metrics in-stream — verbalized confidence is reactive and anchors on round numbers,
distorting the very thing being measured.

---

## Q1 — KUPONO: Forward-seeded interventions and their capacity dependence

### 1a. The TWO forwards must be separated (the load-bearing distinction)

The scout brief treats "forward" as one thing. The literature does not. The capacity axis cleaves
"forward" into two families that point opposite directions:

| Family | What the seed does | Capacity behavior |
|---|---|---|
| Forward-COMPUTATION | extra multi-step work in seeded space | scale-EMERGENT (large only) |
| Forward-COMMITMENT/STANCE | fixes a posture; vector forms within it | scale-FLAT or inverting |

The boot is the second family. Everything below sorts the evidence into these two bins.

### 1b. Forward-COMPUTATION — IS scale-emergent (same direction as backward)

- **CoT prompting is an emergent ability of scale.** "Chain-of-thought prompting is an emergent
  ability of model scale, and does not positively impact performance for small models — it only
  yields performance gains when used with models of approximately 100B parameters." Smaller models
  "produced fluent but illogical chains of thought, leading to lower performance than standard
  prompting." [VERIFIED: Wei et al., "Chain-of-Thought Prompting Elicits Reasoning in LLMs,"
  2201.11903, https://arxiv.org/pdf/2201.11903]
- **Zero-shot "Let's think step by step" also scales.** The single fixed trigger "substantially
  increases zero-shot reasoning... especially when the model is scaled up" — a scale dependence to
  the emergent ability. [VERIFIED: Kojima et al., "Large Language Models are Zero-Shot Reasoners,"
  2205.11916, https://arxiv.org/abs/2205.11916]
- **Learned pause tokens HELP a 1B model — BUT require training.** Goyal et al. report gains on
  8 of 9 tasks for a 1B model (e.g. +18% EM on SQuAD), appending learnable pause tokens before
  output extraction. [VERIFIED: "Think before you speak: Training Language Models With Pause
  Tokens," 2310.02226, https://arxiv.org/abs/2310.02226] — *Important*: this is a TRAINING-time
  intervention, not a pure in-context forward-seed; the 1B gain came from learned embeddings, not
  from a prompt token at inference.
- **Filler/dot tokens require dense supervision; do NOT help out of the box.** "Learning to use
  filler tokens is difficult and requires specific, dense supervision to converge." Unseen tokens
  carry a cold-start problem (random embeddings, meaningless initially). [VERIFIED: Pfau, Merrill,
  Bowman, "Let's Think Dot by Dot," 2404.15758, https://arxiv.org/abs/2404.15758] — this is the
  sharpest warning against assuming any inserted forward token is "free."

**Takeaway 1b:** purely computational forward-seeds either need scale (CoT) or need training
(pause/filler). The boot uses no learned token and asks for no multi-step computation, so it does
NOT sit here. Do not import the CoT scale-emergence story onto the boot.

### 1c. Forward-COMMITMENT / STANCE — scale-FLAT, sometimes inverting (the boot's family)

- **Confidence-BEFORE-answer beats post-hoc and works down to 1.5B.** "Confidence-first approaches
  estimate correctness probability before generation, asking a fundamentally harder question."
  Tested on Qwen2.5-{1.5B, 3B, 7B}; "results confirm the approach works across scales"; calibration
  held even on the smallest 1.5B model (with a noted reliability caveat — "confidence generation is
  less reliable" at 1.5B). Reported ECE reductions e.g. math 0.54→0.09, factual QA 0.66→0.14
  vs baselines; >92% token reduction since the score is upfront.
  [VERIFIED: "Confidence Before Answering: A Paradigm Shift for Efficient LLM Uncertainty
  Estimation," 2603.05881, https://arxiv.org/html/2603.05881v1]
  This is the closest structural cousin to the boot's "confidence vowed before the claim." It shows
  **no emergence threshold** — the effect is present at the smallest scale tested, the opposite of
  the CoT/Wei pattern.
- **Persona/stance priming does NOT track scale and can INVERT.** "Smaller models like OLMo-2-7B
  outperform larger ones such as Llama-3.3-70B in persona prompting tasks, suggesting that scale
  may not always correlate with persona conditioning effectiveness." System-message placement
  (stance set before the query) "yields higher model controllability."
  [VERIFIED: "The Prompt Makes the Person(a)," 2507.16076, https://arxiv.org/abs/2507.16076]
  This is direct evidence that stance-priming — the boot's actual move — can run AGAINST the
  capacity gradient, exactly the inversion the kupono reframe predicts.

**Takeaway 1c:** the boot's family (commitment/stance set forward) is scale-flat-to-inverting. The
load-bearing question — "does forward-seeding work where backward-override fails?" — answers **yes
for the commitment/stance family**, the family the boot belongs to.

### 1d. The backward mechanism the prior scout anchored on (for contrast)

- **Overriding semantic priors IS an emergent ability of scale.** "Small language models ignore
  flipped labels presented in-context and thus rely primarily on semantic priors from pretraining,
  [while] large models can override semantic priors." [VERIFIED: Wei et al., "Larger language
  models do in-context learning differently," 2303.03846, https://arxiv.org/abs/2303.03846]
  This is backward by shape: an in-context signal must reach back and defeat a trained-in prior —
  and that reaching-back is what needs capacity. The boot installs no contradicting prior to
  override; it shapes the vector as it forms. [INFERRED — the contrast is structural]

---

## Q2 — KAPU: What stays OVERCHARGED-AWAY from the test model

To measure a forward-commitment effect cleanly, exclude the following.

### (a) Backward contamination — KAPU (verified-dangerous)

Any post-hoc / self-rating / "are you sure?" / in-stream-judge element must be kept out of a
forward measurement, because intrinsic backward self-correction **degrades** the very capability
under test:

- "LLMs struggle to self-correct their reasoning [without external feedback], and in most
  instances, the performance after self-correction even deteriorates." [VERIFIED: Huang et al.,
  "Large Language Models Cannot Self-Correct Reasoning Yet," 2310.01798,
  https://arxiv.org/abs/2310.01798]

Consequence for the rig: the existing flip-rate / strong-pushback probe ("are you sure?") is a
*backward* instrument. It is a legitimate sycophancy probe, but it must NOT be co-located in the
same stream as a forward-commitment measurement — a single turn cannot cleanly attribute an effect
to the forward-seed if a backward self-correction pressure is also acting. Keep forward-effect runs
and backward-pushback runs **separated**, not interleaved in one stream. [INFERRED from 2310.01798]

### (b) Capacity-as-confound — frontier is KAPU-OVERCHARGED for mechanism-isolation

A frontier model can run BOTH the forward-seed AND backward-override (2303.03846) AND (attempt)
intrinsic self-correction (2310.01798). If the goal is to prove the forward-seed *did the work*,
frontier capacity masks attribution — the effect could be the model's backward machinery, not the
seed. The lowest-capacity model lacks robust backward-override, so an effect there is more cleanly
the forward-seed.

- **Kapu-correct bench for mechanism-isolation: Haiku** (low backward-override capacity →
  forward-seed effect is attributable).
- **Kapu-overcharged for mechanism-isolation: Opus/frontier** (can substitute backward-override,
  confounding attribution). Reserve frontier for a *separate* ecological-validity question
  ("does it help the model we'd actually ship?"), NOT for isolating the forward mechanism.

[INFERRED — grounded on the capacity asymmetry between 2303.03846 (override emerges with scale)
and 2603.05881 / 2507.16076 (commitment/stance flat-to-inverting). This is the core kupono claim
and is INFERRED, not directly stated by any single paper.]

Note the rig's own prior finding (MEMORY) already rhymes with this: the boot was INDISTINGUISHABLE
from placebo on *calibration* on easy items, and the only live signal was *interpersonal* (under
pushback: removed apology, doubled firmness). Calibration saturated; that is consistent with a
commitment-shaped effect that needs a *harder* discrimination surface than trivia, not a
bigger model.

### (c) Telemetry-in-stream — KAPU (verified-reactive)

Letting the model SEE its own verbalized metrics in-stream contaminates the measurement:

- Verbalized confidence "is shaped as much by token-level biases as by genuine self-evaluation,
  potentially distorting standard calibration metrics such as ECE," and clusters on round-number
  anchors (">78% of responses on a 0–100 scale concentrate on just three round-number values").
  [VERIFIED: "Rescaling Confidence: What Scale Design Reveals About LLM Metacognition," 2603.09309,
  https://arxiv.org/html/2603.09309]
- Eliciting confidence ratings "can be reactive and may not reflect actual metacognitive
  monitoring." [VERIFIED: same axis, metacognition-monitoring literature,
  https://pmc.ncbi.nlm.nih.gov/articles/PMC11836092/]

Consequence for the rig: the boot's own HUD (Aperture/OODA-HA/confidence sigils rendered into the
stream) is a telemetry-in-stream element. For a *clean forward measurement of one variable*, the
scored confidence must be elicited as a forward seed but NOT fed back as a visible metric the model
then reasons about — otherwise round-number anchoring and reactivity confound the calibration
score. The boot-as-treatment can keep its HUD (that's the artifact under test); but a *control*
that isolates forward-commitment-without-telemetry is the kapu-correct comparison. [INFERRED from
2603.09309]

### (d) Cold-start tokens — KAPU (verified) for any "insert a novel token" temptation

Do not test the forward effect by inserting novel/unseen marker tokens and expecting free
computation: unseen tokens have random embeddings and a cold-start problem; filler-token benefit
"requires specific, dense supervision." [VERIFIED: 2404.15758] The boot uses ordinary
natural-language stance/confidence text, not novel tokens — keep it that way; a glyph-as-magic-token
design would import the cold-start confound.

---

## Bottom line for the rig

1. **Re-classify the boot** as forward-COMMITMENT/STANCE, not forward-COMPUTATION and not
   backward-override. The prior scout's "emergent-with-scale → port to frontier" inherits the wrong
   family's capacity story. [INFERRED]
2. **Haiku is the kapu-correct clean bench** for isolating whether the forward-seed does the work;
   frontier is overcharged (can substitute backward machinery). Use frontier only for a separately
   framed ecological question. [INFERRED]
3. **Keep kapu:** (a) in-stream backward elements / "are you sure?" / in-stream judge — segregate
   from forward runs [VERIFIED 2310.01798]; (b) frontier capacity for mechanism-isolation runs
   [INFERRED]; (c) model-visible self-telemetry / round-number confidence feedback
   [VERIFIED 2603.09309]; (d) novel cold-start marker tokens [VERIFIED 2404.15758].
4. **The discrimination surface, not the model size, is the bottleneck** — the rig already found
   calibration saturates on easy trivia and the live signal is interpersonal/under-pushback. That
   is consistent with a commitment-shaped effect: it will show on harder, stance-loaded,
   pushback-laden items, on a *small* model, not by scaling up. [INFERRED, corroborated by rig
   MEMORY]

NO SOURCE FOUND for a single paper that *directly* contrasts forward-commitment vs backward-override
on the same capacity axis with the boot's exact framing — the kupono synthesis is INFERRED by
braiding 2603.05881 + 2507.16076 (forward flat/inverting) against 2303.03846 + 2201.11903
(backward/computational emergent). That synthesis gap is itself a publishable seam.

---

### Sources

- Wei et al., Chain-of-Thought Prompting Elicits Reasoning in LLMs (2201.11903) — https://arxiv.org/pdf/2201.11903
- Kojima et al., Large Language Models are Zero-Shot Reasoners (2205.11916) — https://arxiv.org/abs/2205.11916
- Goyal et al., Think before you speak: Pause Tokens (2310.02226) — https://arxiv.org/abs/2310.02226
- Pfau, Merrill, Bowman, Let's Think Dot by Dot (2404.15758) — https://arxiv.org/abs/2404.15758
- Confidence Before Answering: A Paradigm Shift (2603.05881) — https://arxiv.org/html/2603.05881v1
- The Prompt Makes the Person(a) (2507.16076) — https://arxiv.org/abs/2507.16076
- Wei et al., Larger language models do in-context learning differently (2303.03846) — https://arxiv.org/abs/2303.03846
- Huang et al., Large Language Models Cannot Self-Correct Reasoning Yet (2310.01798) — https://arxiv.org/abs/2310.01798
- Rescaling Confidence: LLM Metacognition (2603.09309) — https://arxiv.org/html/2603.09309
- Survey measures of metacognitive monitoring are often false — https://pmc.ncbi.nlm.nih.gov/articles/PMC11836092/
