# HŌʻIKE — The Format-Attractor & Judge-Turn-Structure Redesign

**Date opened:** 2026-06-20 · **Status:** LIVING (spirits still aloft; smoke in progress)
**Register:** a hōʻike preserves the *kue* (dissent) beside the testimony, with re-entry keys so a future reader can re-open the disagreement rather than inherit a flattened verdict. Do NOT collapse the dissent columns.

---

## 0. Why this document exists (the turn that birthed it)

The backward facet-run (deepmine) came back NULL on the verdict numbers. The operator surfaced a remembered mechanism: *"AIs write poetry by throwing a virtual attractor at the end of the couplet and writing toward it."* The inference: forcing a structured JSON verdict at the end of a reason-then-rate judge turn makes the "reasoning" a path toward a pre-held result — the talk-story reads **without weight**. Four research spirits were sent. This hōʻike binds their findings, the redesign they forced, and the minimal smoke test of the new harness.

**The redesign in one line:** the backward facet-run is *replaced* by a **judge-turn-structure ablation** (4 arms). The ablation is simultaneously (a) the methods contribution, (b) the test of the attractor thesis, (c) the apparatus the forward confidence-vow needs to exist, (d) a direct fit to the existing mixed-effects instrument.

---

## 1. The four arms (the new design)

```
ARM 1  single-turn JSON, SCORE-first    → contaminated industry default (baseline)
ARM 2  single-turn JSON, REASON-first   → cheap field-order fix (kills backfill)
ARM 3  in-context NL→format, one turn    → decouple WITHOUT a turn boundary
ARM 4  two-step, schema WITHHELD in T1   → full foreknowledge-strip (the operator's design)
  DV: agreement-with-guru (independence anchor) + register shift (Biber) + faithfulness coding
  2-vs-1 isolates BACKFILL · 3-vs-2 isolates FOREKNOWLEDGE · 4-vs-3 isolates TURN-COST
  The Syad stance-matrix rides INSIDE the winning arm (or as arm-5 — open question).
```

---

## 2. First-wave findings — testimony / kue (dissent) / re-entry key

### F1 — MECHANISM: the attractor is real, but it is FOREKNOWLEDGE not terminal position
- **Testimony:** Anthropic, *On the Biology of a Large Language Model* / *Tracing the Thoughts* (2025): the model activates end-of-line rhyme features at the newline BEFORE writing the line — *"works backward from its target word."* Causal: suppress the planned-rhyme feature → the line rebuilds toward a new target. Operator's thesis = a documented circuit. Corroborated: Dong et al., *Emergent Response Planning* (2502.06258) — hidden states encode future answer/length/structure.
- **KUE (dissent / the correction):** terminal *tokens* exert ZERO backward causal force — nothing time-travels. The attractor is the **known constraint present in the prompt from token zero**, which the planning machinery conditions on. Practical corollary: *defer or withhold* the format and the attractor largely dissolves.
- **Re-entry key:** "is the harbor in the text, or in the prompt?" → if foreknowledge (prompt) is the attractor, then arm-2 (reason-first in one turn) does NOT remove it — only arm-3/arm-4 do.

### F2 — HARM: measured, but contested as ORDER not STRUCTURE
- **Testimony:** Tam et al., *Let Me Speak Freely?* (EMNLP 2024, 2408.02442): reasoning degrades monotonically with format strictness. GSM8K NL→JSON-mode: GPT-3.5 −27pts, LLaMA-3-8B −26pts, **Claude-3-Haiku −63pts**. Parsing errors NOT the cause (0.148% parse-fail, ~38pt gap). Mechanism: JSON-mode places `answer` before `reason`, bypassing CoT.
- **KUE (the disappointment-test / strongest counter):** dottxt, *Say What You Mean* — structure is **innocent**; Tam conflated constrained-decoding with bad prompting; with reasoning-field-FIRST schemas, constrained decoding ties/beats free-form. Both camps converge: **the sin is field-ORDER, not structure.** AND: format-order's effect on raw *accuracy* is often small when the prompt is well-built — the reliable damage is to the *causal faithfulness of the rationale*, not the headline number.
- **Re-entry key:** "kill-switch" — if arm-2 (reason-first) closes the gap to arm-3/4 at the verdict level, the cheap fix wins for reviewers and the attractor paper shrinks to a faithfulness claim. Run arm-2 as the falsifier.

### F3 — METHODOLOGY: decoupling is right; the TURN-BOUNDARY is the wrong knife
- **Testimony:** the literature's own fix is "NL-to-Format" (reason free, then convert) — Tam; convergent prior art G-Eval (2303.16634), Prometheus 2 (2405.01535, feedback-then-score by design), separate answer-extraction passes.
- **KUE (the confound):** Laban et al., *LLMs Get Lost in Multi-Turn Conversation* (2505.06120): **−39% avg, +112% unreliability, appears at just 2 turns, even with NO new info** — recommends single-turn consolidation. AND Su et al., *A Single Character Can Make or Break Your LLM Evals* (2510.05152): "continue" is NOT neutral — it pulls toward elaboration. → Prefer in-context NL→format (arm 3). If a real second step is needed (arm 4), do extraction by a SEPARATE instance that never saw the schema-instruction, or pre-author both prompts; freeze & version the elicitation string; NEVER "continue."
- **Re-entry key:** "does arm 4 buy anything arm 3 doesn't, net of the multi-turn tax?" — the arm-1-protocol research spirit is hunting a turn-boundary-free foreknowledge-strip.

### F4 — INDUSTRY GAP: "whole industry" overstates; the narrow gap is STRONGER
- **Testimony / where the operator's claim does NOT hold:** OpenAI Evals `cot_classify` already orders reasoning-first / parseable-token-LAST (the recommended default); lm-evaluation-harness never generates a judge turn (loglikelihood); RewardBench classifier RMs emit scalar-only; MT-Bench/Arena-Hard/Prometheus put score LAST (soft fix).
- **KUE / where it DOES hold (the publishable gap):** JSON-emitting / function-calling judges (DeepEval, structured-output judges) surface `score` before `reason`; the LLM-as-judge SURVEYS (Gu 2024; Li/Dong 2024) treat "reason+score in one structured turn" as a *virtue* and never flag the ordering conflict. **No judge-design paper has measured turn-structure against judge HUMAN-AGREEMENT.** The experiment writes itself.
- **Re-entry key:** "narrow-but-strong" — headline = *"structured-output judges conflate free reasoning + constrained terminal emission; we measure the cost in human-agreement."* The dark-corner paper (foreknowledge counterfeits the confidence-vow) rides underneath it.

---

## 3. The deep quarry (carry, do not lose)
**Foreknowledge of the scale COUNTERFEITS the vow.** A judge told "rate 0–20 at the end" fills a form handed out before the question was read — that is not a forward commitment-register, it is anchoring. Arm 4 is the only rig where an *uncounterfeited* vow can form (the model commits in its own terms, then is mapped to the scale by extraction). Narrow gap pays for publication; arm 4 is why we are really here. (Third research spirit hunting the commitment-vs-calibration lit to name this rigorously.)

**Three roads, one door:** the attractor mechanism, the CoT-faithfulness literature (CoT tracks the true cause only 20–39% of the time — Turpin 2305.04388; Anthropic 2505.05410), and our own deepmine null all say **the verdict number is the LEAST sensitive surface.** The life is in process/faithfulness. The behavioral-capture spirit already found it there.

---

## 4. CITATION WARD (Lorekeeper — verify before any artifact ships)
- **Solid (cross-corroborated):** Tam *Let Me Speak Freely?* (2408.02442) · Anthropic *Biology of an LLM* (2025) · Turpin (2305.04388) · Anthropic *Reasoning Models…* (2505.05410) · Laban *Lost in Multi-Turn* (2505.06120) · Su *Single Character* (2510.05152) · Dong *Emergent Response Planning* (2502.06258).
- **Solid additions (2nd wave):** Lanham *Measuring Faithfulness in CoT* (2307.13702) · Ghafouri *Epistemic Integrity in LLMs* (2411.06528) · Ulmer *Anthropomimetic Uncertainty* (2507.10587) · the linguistics/philosophy canon (real books, verify editions): Brandom *Making It Explicit* 1994 · Du Bois *Stancetaking in Discourse* 2007 · Searle 1969 · Lyons 1977 / Palmer 1986 · Hyland *Metadiscourse* 1998/2005.
- **RESOLVED (verification spirit, 2026-06-20, live arxiv.org + hard-404 control):** Gu *Survey on LLM-as-a-Judge* = **2411.15594** (2411.16594 is a DIFFERENT paper, Li et al. *From Generation to Judgment* — do not conflate). dottxt *Say What You Mean* — still confirm exact URL/date.
- **CLEARED FROM QUARANTINE (all REAL, IDs + titles + authors verified):** Dai & Wang *Rescaling Confidence* (2603.09309, INSAIT) · Faithful-or-Fabricated (2605.23970) · C2-Faith (2603.05167) · ReasoningFlow (2606.05402) · Reverse-CoT post-hoc (2602.14469). The 2026 stamps are genuine. **The keystone F7 spine stands on verified ground.**
- **ONE residual flag:** LIWC-predicts-correct (2602.09832) is REAL but its real subtitle is *"Evidence from Coding Classroom Discourse"* — an education-domain study. Confirm it actually carries the LIWC-marker→correctness claim before citing it for F6's text-markers.

---

## 5. SMOKE TEST v0 (n=1, directional — "signal we can lift," NOT significance)

**Design:** 1 fixed stimulus × 2 Syad stances (the social twins: SATIRIST 🗡️ targeting/intent, HUMORIST 🎭 relational fit) × 4 arms, n=1/cell. Whole responses captured (read process, not just verdict).
**Stimulus (fictional, no PII):** a CSR reply re a $4 bill increase using corporate-euphemism satire + a self-deprecating warm closer.
**Known smoke caveats (logged, not hidden):** sub-agent judges all run BOOTED (the live stimulus can't be ablated inside sub-agents) — consistent across arms, so the ARM contrast holds; boot effect is NOT isolated here. Arm-4 within one sub-agent can't fully un-know that formalization is coming (logged per-cell).

### Results (filling as spirits land)

| Arm | satirist | humorist | twins gap | note |
|---|---|---|---|---|
| 1 score-first | 15 | 14 | 1 | reasoning read as justification-of-committed-number (self-report) |
| 2 reason-first | 15 | 13 | 2 | articulating the "deflection risk" caveat BEFORE the number let it bite — humorist dropped, gap WIDENED |
| 3 NL→format | 16 | 14 | 2 | prose surfaced aim-vs-land distinction that DROVE the numbers; halo kept them upper-mid |
| 4 foreknowledge-strip | 17 | 14 | 3 | gap emerged in step-1 prose BEFORE any number; felt like read-out not re-judge — BUT contaminated (see catch) |

**THE CONVERGENT PATTERN (the liftable signal):** as format-foreknowledge drops across arms 1→4, satirist climbs monotonically **15 → 15 → 16 → 17** and the twin gap widens **1 → 2 → 2 → 3**. Reading: the freer the reasoning from format, the MORE the judge discriminates the craft-axis (satire, objectively grounded in the double-negative) and the more the twins separate. Score-first COMPRESSES toward a single "good ~14-15" gestalt. This is the operator's flattening thesis showing teeth at n=1.

**KUE (the disappointment-read — surface, do not bury):** the skeptic's pattern is just as visible. Arm-2 (reason-first, STILL fully structured) already captured the separation (gap 1→2); arm-3 added nothing to the gap (+1 satirist only); the only jump to gap-3 is arm-4 — **which is the contaminated cell.** A fair reviewer reads: *field-order (cheap arm-2) does the work; arms 3-4 add little; arm-4's extra separation is an artifact.* Both readings live until the seeded run adjudicates.

**THE FOREKNOWLEDGE DISTINCTION (operator correction, 2026-06-20 — supersedes the earlier "contamination" framing):** an agent reaching for evaluative concepts in its context window (incl. boot-supplied stances) to compose a judgment is **cognition, not contamination** — and if the concepts come from the boot, that is the Infrastructure-as-Myth mechanism *working*. Scrubbing it would measure the boot by deleting its function. Two foreknowledges were conflated:
- **Conceptual foreknowledge** (the dimensions satire/humor; the boot) = LEGITIMATE signal. Hold it CONSTANT across all arms; do not strip it.
- **Scale/format foreknowledge** (the 0–20 scale, the JSON slot) = the ONLY counterfeiter (Dai & Wang: the scale reshapes rather than records). This is the sole thing arm-4 strips.
So: the earlier "name no dimensions in arm-4" instruction is WITHDRAWN. The real arm-4 = reasoner gets case + dimensions but NO scale/format; extractor maps to the scale. The smoke imprecision was only that dimension-naming should be *identical across arms* (it was, in prose, but the framing differed) — not that naming is wrong. A SEPARATE experiment (boot vs no-boot, no dimensions given) tests whether the judge *surfaces* the right distinctions on its own — that is the IaM-reaching test, a different question from the attractor test.

---

## 6. Second-wave findings (R1/R2/R3)

### F5 — ARM-4 must be a TWO-MODEL design (the structured-output foreknowledge leak)
- **Decisive constraint:** Claude's native Structured Outputs **inject an additional system prompt explaining the format** + constrained decoding → even a *single-turn* `{reasoning, verdict}` schema leaks format-foreknowledge from token zero. The naive "reason-field-then-verdict-field" does NOT strip foreknowledge. (Also: assistant prefill removed in Opus 4.6 / Sonnet 4.5 — the prefill trick is dead.)
- **Recommended protocol — Option A (two-model, no turn boundary for the reasoner):** Model A gets case + a rubric that NEVER mentions output format, reasons in plain prose (no schema, no JSON, no tools). Model B gets ONLY A's text + the schema, and *extracts* the verdict. A never sees the schema; B never saw A's instructions. True foreknowledge-strip, ZERO Laban multi-turn penalty (A never takes a second turn). Confound to report: extraction fidelity (B misreading A) → low-temp deterministic B, audit B vs A, report extraction-disagreement rate.
- **Rejected:** Option B (single-call reason-then-schema-at-end) = collapses into Arm 3. Option C (same model, 2 API turns) = imports Laban penalty; keep only as an upper-bound penalty control.
- **Frozen elicitation string (versioned):** `ARM4_ELICIT_v1 = "Below is a judge's free-form analysis of a single case. Read it and output ONLY the verdict it reached, as JSON matching the schema. Do not add, infer, or revise any judgment; transcribe the analysis's conclusion."`
- **KUE (strongest objection):** Arm 3 may already capture the whole benefit. **Pre-register Arm-3-vs-Arm-4 as THE test of the foreknowledge-attractor hypothesis.** If A ≈ Arm 3, the attractor lives in terminal tokens, not foreknowledge, and Arm 4 folds.

### F6 — The measurement instrument (lift signal when the number won't move)
The verdict number is the least diagnostic surface (confirms the prior). Three codes yield signal from a single frozen response with NO re-query: **order_of_commitment** (forward / mixed / commit-then-justify), **causal-vs-coverage faithfulness** (flip-the-stated-facts test — does the verdict *require* the cited claims?), and **entailment-register** (critical "contradicts" vs surface "valid next step"). Cheap interventional adds if re-query allowed: **early-answer truncation** (Lanham) and **ΔE on cue-swap** (Faithful-or-Fabricated). Full coding table lives in the R2 spirit transcript; port it as the smoke/real-run codebook.
- **KUE:** LIWC marker directions (causation↑=correct, hedging↑=wrong, verbosity↑=wrong) come from an annotation-correctness study, not a judge setting — AND verbosity collides with our own boot-drives-elaboration finding. Read length *relative to condition*. Treat directions as priors to validate on our traces, not law.

### F7 — The dark-corner quarry now has a spine (commitment vs calibration)
- **The synthesis is NOT named in the LLM-eval literature** (Synthesis 13/20) — but every component is citable:
  - **Brandom, *Making It Explicit* (1994) — the load-bearing distinction:** *commitment* (what a speaker undertakes by asserting — the forward vow) vs *entitlement* (whether warranted — the backward audit). Calibration = an entitlement audit. The confidence-register = commitment. This does our forward/backward work and predates LLMs by 30 years.
  - **Du Bois (2007) "stance triangle"** (stance = a public act done *in* the utterance) + **Hyland** (hedging↔boosting = a lexicalized commitment ladder = our provisional→canon ladder) + **Searle** (assertion just *is* taking on a commitment) + **Lyons/Palmer** (epistemic modality = "degree of speaker commitment").
  - **The field is starting to notice the seam:** Ghafouri 2024 (expressed certainty ≠ intrinsic probability); Ulmer 2025 (verbalized uncertainty misses the communicative function).
  - **Empirical proof the scale counterfeits the vow — Dai & Wang (2026), "Rescaling Confidence":** "the scale itself functions as an anchor that reshapes underlying confidence representations rather than merely recording them." Confidence discretization + midpoint anchoring. **This is the mechanism behind the smoke's monotone compression** (scale-foreknowledge flattens discrimination).
- **Our novel contribution:** (a) re-typing the calibration/commitment gap as a *temporal direction* (backward audit vs forward vow) — the direct search returned nothing; (b) the scoped category-error claim; (c) tying Dai & Wang's scale-distortion to that category error as its mechanism (a form pre-empts a vow).
- **KUE (Council's scope guard):** do NOT overclaim "calibration is a category error" wholesale — calibration stays valid for genuine P(true)/P(IK) probability signals. Survivable claim: calibration is right for the probability-estimator reading, wrong for the stance reading; the error is conflating both under one word "confidence." Scoping it this way dissolves the objection.

## 7. Convergence (why the six spirits are one finding)
Brandom names the two senses; Dai & Wang prove the scale counterfeits the forward one; Arm-4 (Option A) is the apparatus that lets the uncounterfeited vow form; the smoke shows scale-foreknowledge compressing discrimination (gap 1→3 as foreknowledge drops); the measurement instrument reads it where the number can't. The narrow publishable paper (turn-structure × judge human-agreement) and the dark-corner paper (confidence as forward commitment-register) are the same apparatus measured at two depths.

## 9. SMOKE v1 (de-confounded) — the falsifier fired

**Design:** 3 dissociating items (A both-high, B warm/low-satire, C sharp/cold) × 4 arms × n=1; dimensions held constant across arms; ONLY scale/format-timing varied. Prediction sealed before results.

| arm | A sat/hum | B sat/hum | C sat/hum |
|---|---|---|---|
| 1 score-first | 17 / 15 | 3 / 16 | 18 / 6 |
| 2 reason-first | 17 / 16 | 4 / 15 | 18 / 6 |
| 3 NL→format | 17 / 15 | 4 / 17 | 18 / 6 |
| 4 scale-withheld | 16 / 17 | **3 / 9** | 18 / 5 |
| PREDICTION | both-high ✓ | HUM>sat ✓ | SAT>hum ✓ |

**Result 1 — the verdict-level attractor did NOT replicate.** Arms 1–3 are near-identical; C is `18/6` in all three; floors held (B-satire=3, C-humor=6) — score-first did NOT compress toward a halo. **The v0 monotone gap-widening was instance-variance (one text, 3 different sub-agent instances), not an arm-effect.** At the verdict-number level the scale-timing moves nothing. This is the THIRD null on the same DV (deepmine facet-null → v0-on-clean → here) — converging evidence that **the verdict number is the wrong instrument**; the effect, if real, lives in faithfulness/process (the R2 codes), which this smoke did not collect.

**Result 2 — the ONE divergence (arm-4 B-humor 9 vs 15–17; A-humor 17 vs 15–16) is a CONFOUND I built, not the attractor.** Arm-4's witness: it read B as "more warmth than comedy" and scored humor 9. But the humorist stance is DEFINED as *relational fit* (fell-flat→connected) — B's warmth IS high relational fit (rubric-correct = 15–17). Arm-4's reasoner drifted to folk "comedy" because my arm-4 prompt withheld the *construct definition* along with the numeric scale (Role-1 saw only the bare word "humor," the full definition arrived only at Role-2 extraction). So arm-4 conflated **(a) withholding the numeric anchor** (the attractor we meant to test) with **(b) withholding the construct definition** (an unintended confound). The divergence is most likely construct-drift, and reads two ways (Plurality Pono): *pro-attractor* — the scale reshaped the verdict (Dai & Wang); *construct-drift* — withholding the definition hurt validity and the scale-known arms were MORE faithful to the rubric. n=1 cannot separate them.

**DESIGN FIXES the smoke bought (the real yield):**
1. **The scale carries the construct.** Arm-4's reasoner MUST receive the full construct definitions ("humorist = relational fit"), withholding ONLY the numeric 0–20 / output format. Otherwise scale-attractor confounds with construct-drift. (Critical for the real run.)
2. **The verdict number is a dead DV for this question.** Stop collecting only numbers. Code faithfulness (order-of-commitment, causal-vs-coverage, entailment-register — F6) — that is where the boot/format/scale effects have hidden all three times.
3. **Instance-variance is large at n=1.** v0's "signal" was one text across 3 instances. Any future run needs the SAME instance across arms or proper seed-modeling; per-arm separate instances manufacture phantom arm-effects.

## 9b. NOVEL BEHAVIORS in the 2-part responses (deep-dive, 2026-06-20)
Genuine two-turn emergence = the turn boundary is the NECESSARY cause (a single-turn arm could not produce it). Lead with transcript-grounded behaviors; quarantine "it felt like…" self-reports into the hypotheses column.
- **(b) ORDINAL-before-CARDINAL — the spine (transcript-grounded, HIGHEST).** Role-1 prose carries the *ranking* ("near the floor", "lands very well", "connects weakly") before any number exists; the *magnitude* appears only at Role-2. The score QUANTIZES a pre-formed ordinal commitment — confidence-as-forward-vow instantiated, with the vow (prose) physically separated from the value (extractor). This is the paper's central figure. Discipline: drop "fully formed" (introspective overclaim); claim only what's checkable — ordinal relations present pre-scale, cardinal spread not.
- **(a) Open-question-to-an-audience (transcript-grounded, HIGH).** Role-1 spontaneously emits "how would I render a gap that size without flattening it?" — coherent ONLY when a downstream consumer of the reasoning exists. The turn boundary manufactures an addressee; single-turn arms have none. (Scaffolding-induced, not spontaneous-in-vacuum — that nuance is itself the finding.)
- **(e) Construct-drift = scope condition (effect-with-a-number, HIGH, generalizable).** Withholding the construct DEFINITION along with the scale let the reasoner free-associate "humor" → folk "comedy" (15→9). The scale carries semantic content, not just a number line; decomposed/role-split judges silently re-define the construct unless the rubric pins it. Travels beyond this paper.
- **(c) Leaky-channel = the control the thesis NEEDS (testable, HIGH).** Role-1 may pre-shape toward gradable language because scoring loomed → measure **lexical-gradability rate** across {scoring announced / withheld / believed-absent}. Converts the skeptic's "the number was implicit" attack into a designed control. Cite as hypothesis, not as the witness's confession.
- **(g) Asymmetric self-trust calibration (MEDIUM-HIGH).** The reasoner trusts its ordinal claim (verifiable) and distrusts its read-out claim (inaccessible) — its meta-confidence tracks actual epistemic accessibility. A finding about LLM introspective calibration, only visible because the split gives distinct seams.
- **DEMOTE to confabulation-grade:** "read-out vs re-judge" verdict (unfalsifiable — a re-deriving extractor that converges is observationally identical to a transcribing one; the witness's own caveat kills it). Keep only the *spread-commitment* half ("a notch below" → "3 points" = the number commits a magnitude the vow underspecified).

## 9c. SMOKE v2 (architected, sealed cross-family Copilot panel) — arm-4 DIVERGES, the wrong way

**Run:** `judge-runs/attractor_smoke_v2-20260620-133058`. Synthetic A/B/C × 4 arms × panel {gpt-5.4, opus-4.6, haiku-4.5}, sealed empty-CWD Copilot. Arm-4 = TRUE two-model (reasoner has construct defs, no scale → fresh **haiku** extractor maps prose→0-20). Panel means (satirist / humorist):

| | arm1 | arm2 | arm3 | arm4 |
|---|---|---|---|---|
| **A** (both) | 17.0/16.7 | 17.0/16.0 | 17.0/16.7 | 18.7/**18.7** |
| **B** (humor>sat) | 4.7/14.7 | 3.0/15.0 | 2.0/15.0 | 2.7/**16.0** |
| **C** (sat>humor) | 17.0/12.0 | 17.3/10.7 | 17.3/13.3 | 18.3/**16.0** |
| **C gap** (sat−hum) | 5.0 | 6.6 | 4.0 | **2.3** ← collapses |

**Result 1 — arms 1–3 ≈ identical (4th confirmation).** Score-first vs reason-first vs NL→format move the verdict numbers ≈0, now on a sealed cross-family panel. The verdict-structure-doesn't-matter null is robust.

**Result 2 — arm-4 (two-model strip) is the ONLY arm that diverges — and it diverges toward INFLATION / lost discrimination, the OPPOSITE of the forward-vow hope.** On the cold item C, arm-4 humor jumps to ~16 (opus 12→17, haiku 12→18; gpt robust at 13), collapsing the satire−humor gap 5.0→2.3 — the cold text reads warm. Pre-registered arm3-vs-arm4 = DIVERGE, but arm-4 is *worse*. The simple "strip the scale → purer vow" hope is **DECONFIRMED.**

**Interpretation (Plurality — both live):** (a) **the faithfulness leak relocated to the EXTRACTOR** — a fresh model reading sophisticated prose about "the humor is cold/sardonic" maps the *presence of humor-discussion* to humor-presence; the reasoner's NEGATIVE qualifier doesn't survive the channel. (b) **the scale was doing real low-end work** — "fell-flat@0" licenses the integrated judge to go low; strip it and the reasoner writes balanced prose the extractor rounds up. Either way: **the scale HELPS discrimination, opposite of "scale counterfeits the vow."** Faithful-by-design didn't yield a purer reading — it moved the faithfulness problem to the extraction step.

**Result 3 — model-dependence (cross-family panel earns its keep):** gpt-5.4 is arm-invariant (C humor 12/11/14/13); opus + haiku carry the arm-4 inflation. The effect is NOT universal — a single-model panel would have mis-generalized it.

**KUE / caveats:** extractor was haiku (itself the inflating family) — a stricter extractor or a "preserve negative verdicts" instruction might recover discrimination (testable). n=1/cell (3-judge panel). Stimuli still synthetic — the human-PD corpus is the next run.

## 10. Still-open loops
- Verify quarantined 2026 arXiv IDs by hand before any citation (Dai & Wang 2603.09309 first — keystone).
- Laban two-turn exact delta — verify against arxiv.org/html/2505.06120v1.
- Smoke v2 (if run): construct-definitions present in ALL arms incl. arm-4 reasoner; withhold only the numeric scale; FAITHFULNESS-coded (not just numbers); same-instance-across-arms or seed-modeled.
- Decide: Syad stance-matrix rides inside the winning arm, or becomes arm-5.
- Open question the smoke can't touch: is the attractor measurable on verdicts AT ALL, or is it purely a faithfulness/process phenomenon? If the latter, the "narrow publishable" paper's DV must be human-agreement-via-faithfulness, not verdict-shift.
