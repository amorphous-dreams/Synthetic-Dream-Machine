# PRE-REGISTRATION v2 — signal extraction from the existing pool (2026-06-18)

`lar:///prereg.existing.pool/spec/2026-06-18-v2`

Committed BEFORE running. **v2 supersedes v1 after a 3-scout miss-check (Loea red-team · Mole causal ·
Alahele trajectory) caught 3 blockers + a biased confound-frame + a measurement-artifact blind spot in v1.**
Goal unchanged: extract a treatment signal from the **fixed** corpus, **no new generation**, confound-
controlled, pre-registered. Sources: `research/{Hui,Nalu,Kaha,Loea,Mole,Alahele}_*.md`. saksi open.

## WHAT THE MISS-CHECK CHANGED (v1 → v2)
- **Blockers fixed (Loea):** mechanical-prompt-size firewall · de-aliased model specs · re-pinned pool/M · survivorship pre-check.
- **Confound reframed (Mole):** length is a MEDIATOR (post-treatment), not a covariate — decompose, don't condition.
- **Seam added (Alahele):** TRAJECTORY (the null may be front-loaded-then-fading, averaged flat).
- **Primary swapped (Loea):** Seam-2 GAMLSS-σ moved off zero-inflated counts → continuous DVs; energy-permutation promoted to co-primary.

## PRE-STEP 0 — frame pin + survivorship (before any test)
- **Scope = `pass1-Cboth` only** (3,420 rows, clean **M=5**). Do NOT pool the mixed-M baselines into the primary tests.
- **Survivorship check:** confirm `cli_ok`==True / `stop_reason`==end_turn reflects **no dropped refusal/abstention cells** (did the boot refuse more, and were those filtered?). If drops exist, report the filter; it is itself a finding.
- **Power pre-registered against 57 ITEMS**, not 5,024 rows (the item is the unit; rows flatter).
- **Abstention-rate-by-condition guard (added v2, from the missing-cells check):** the matrix is complete
  (3,420/3,420, cli_ok 100%, 0 empty — nothing dropped), but ~468 responses carry abstention patterns,
  mostly **task-appropriate** on unknowable/open + subjective items. Compute **abstention rate per
  (cond × invocation × room)**; if it **differs by condition**, flag as a **present-but-distorting confound**
  (short declarative abstentions skew register) and stratify/covary. Distinguish open/subjective (appropriate
  abstention) from closed (genuine refusal). Not a missing-cell problem — a content-distribution one.
- **De-alias (Loea blocker 2):** NEVER fit additive `~ sigil + addressor` (not identifiable). Pre-declare two identifiable sub-tables — **(a) sigil sweep at `addressor=none`** {none,c18,decoy18,prose_high}; **(b) addressor sweep at `sigil=none`** {none,Lares,Claude,AGENT} — and analyze the **c18×Lares** cell as its own contrast.

## MECHANICAL-PROMPT-SIZE FIREWALL (Loea blocker 1 — applies to every cond contrast)
The boot in the prompt window inflates ttft_ms +63%, cost 2.3×, words +17% **mechanically**. Therefore:
- cond (boot±) contrasts use **TEXT-ONLY features**; never raw telemetry as a behaviour signal.
- timing uses **`ttft_stream_ms`** (first-token), never `ttft_ms` (length-confounded total).
- compute a **telemetry-only "contamination ceiling"** — the text-based separation MUST beat it to count.

## LENGTH IS A MEDIATOR, NOT A COVARIATE (Mole — supersedes v1's "length-controlled")
Stop presenting `offset(log words)` as the clean estimate (conditioning on a post-treatment variable biases,
any direction). Instead, per estimand: report the **total effect** AND, in Seam 5, the **NDE/NIE
decomposition** with a **sensitivity gate**. Within-item dispersion seams report total + flag length as mediator.

## FIVE SEAMS — pre-registered PRIMARY each (decision rules operationalized, Loea)
**Operational defs (pre-committed):** "well-formed invocation" = boot-present(C3-next) + grammatical sigil;
"μ flat" = μ-coefficient 95% CI contains 0; per-seam sign predictions written below, before running.

1. **COLLAPSE** (Hui, kept). Mean pairwise embedding cosine per cell (U-statistic, unbiased at M=5) →
   `cos_disp ~ invocation + (1|item)` within each de-aliased sub-table; jackknife CIs; **direction-only**.
   *Predict:* boot × well-formed-invocation → tighter cloud (higher cosine) than bare/no-boot.
2. **SHAPE** (Nalu + Loea swap). PRIMARY = **GAMLSS σ-submodel on CONTINUOUS DVs** (words, ttft_stream) —
   NOT the 52%/80%-zero counts. CO-PRIMARY = **within-item energy-distance permutation** (model-free;
   needs no random-slope convergence → **retires Stranger's hoike kue**). *Predict:* treatment moves σ with μ flat.
3. **MULTIVARIATE** (Kaha, kept + firewall). C2ST on **function-word + syntactic-n-gram stylometry**
   (topic/length-robust), linear, **GroupKFold-by-item**, **selectivity vs a known-null split**, **TEXT-ONLY**.
   CONFIRMATORY = MMD-on-embeddings + **PERMDISP**. *Predict:* selectivity CI excludes 0, beating the telemetry ceiling.
4. **TRAJECTORY** (Alahele, NEW). **Growth Curve Analysis** — re-score per sentence; `register ~
   (ot1+ot2+ot3)*invocation + (ot1|item)`. PRIMARY = the **ot2×invocation (curvature) interaction** —
   front-loaded-then-fading (persona-drift, ICML 2024). Text-only, no logits. *Predict:* effect strong early, decays.
5. **MEDIATION** (Mole, NEW). On existing data: **NDE/NIE decomposition** (VanderWeele 4-way, given the
   boot×sigil interaction) of treatment → length → register, **GATED by sensitivity** (Imai ρ / E-value via
   `mediation`/`CMAverse`). *Rule:* an NDE that dies at ρ≈0.1 is **not reportable**. (Design-based fix —
   randomize a length-instruction factor — deferred to the next GENERATION run, not this pool.)

## MULTIPLE COMPARISONS & LICENSING (pre-committed)
- 5 pre-registered primaries → **Holm across the family**; confirmatories stay confirmatory; the family is
  fixed here, no post-hoc additions (Loea: don't undercount the family).
- A positive licenses ONLY *"conditions differ in [named features], beyond item and length-as-mediator"* —
  NOT a boot-mechanism claim (navigator certifies, saksi).
- **All-null with confounds controlled = a STRONG publishable null** — pre-committed as a result, not a failure.

## TOOLING (installed)
R: GAMLSS, lqmm, `mediation`/CMAverse, energy/`permute`, lme4 (GCA). Python: sentence-transformers, sklearn
(C2ST), dcor (energy/MMD), scipy, stylometry. No new model calls.
