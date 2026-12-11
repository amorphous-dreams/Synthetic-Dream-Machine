# Measurement Methodology — cited research grounding for the deep-mine (2026-06-17)

`lar:///research.methodology.grounds/reference/measurement-2026-06-17`

Deep-research harness (111 agents, 28 primary sources, 25/25 claims verified 3-0, 0 killed). Grounds
the next-stage mining of the forward-commitment corpus in field-validated method. Maps each axis to the
rig's own two findings (verbosity confound + item-dominance). Reference, not house-canon.

## THE TWO HEADLINES (both vindicate + redirect the rig)

### 1. Our flat means/medians were INVALID — the correct test is crossed mixed-effects
- Flat means/medians over nested item/seed data introduce systematic bias; **random-intercepts-only
  models inflate Type I error to 40–60%** false positives (Barr et al. 2013 "Keep it maximal", JML;
  Schad/Nicenboim/Vasishth 2024, *Psych Methods*, arXiv:2203.02361).
- Remedy: **crossed random effects for BOTH item AND seed, with maximal-justified random SLOPES** on
  non-aggregated trials. Unmodeled random *slope* variance is confounded with the treatment effect and
  **can manufacture a spurious forward-prompt effect** — the formal mechanism behind our item-dominance.
- **Treating items as fixed inflates false positives, and it WORSENS as the sample grows** (DeBruine &
  Barr lmem_sim; Clark 1973 language-as-fixed-effect fallacy; "Can We Count on LLMs? Fixed-Effect
  Fallacy" 2024). ⇒ **MORE SEEDS WILL NOT FIX IT — could make it worse.** Item dominance is the *normal*
  state of LLM eval (EWoK, arXiv:2405.09605: 20 models × 4,374 items, large systematic domain variance).
- Qualifier: Barr "keep it maximal" is *qualified* (not refuted) by Matuschek et al. 2017 — consensus =
  maximal-by-design, fall back to data-supported parsimony only when models won't converge.

### 2. Our construct ("confidence as commitment") is legitimate — but markers ≠ internal confidence
- Commitment/**linguistic assertiveness is a real, separately-measurable construct**, distinct from
  internal certainty AND from accuracy ("Epistemic Integrity in LLMs", arXiv:2411.06528). ⇒ licenses
  "confidence as commitment, not hedging." Commitment (high-MIC) and hedging (low-MIC) are **separable
  axes** (supports our separate hedge/boost) — but high-MIC assertive markers may be deployed
  **"automatically"** regardless of intrinsic state (the commitment axis is the *cheaper* one; a forward
  prompt could trip cheap boosters without genuine restructuring — a confound to guard).
- **Text markers are poor proxies for internal confidence; they TRACK ITEM DIFFICULTY/ACCURACY**
  (Liu & Cohan arXiv:2605.28778; "Revisiting Epistemic Markers" arXiv:2505.24778, ACL 2025). ⇒ this is
  *exactly why* our marker density rode item difficulty — **item-dominance was predictable, not anomalous.**
- **CONSTRUCT BOUNDARY (do not conflate):** "markers don't reflect internal state" is about measuring
  internal confidence — it does **NOT** undercut our actual question, *does the forward prompt SHAPE the
  produced text*. That question is legitimate and unmeasured in the literature. Conflating the two would
  itself be a construct-validity error. Report them apart.

## OTHER VERIFIED CONSTRAINTS

- **Verbosity/length is THE canonical trap** — our finding (densities shifted by word-count, absolute
  counts flat) is textbook length-bias. Golden rule: **report ABSOLUTE marker counts + model length as a
  covariate; never per-100w density alone.** (We reached this independently — vindicated.)
- **Probes license nothing on accuracy alone** — need **control tasks + selectivity** (real minus
  control-task accuracy); "above chance" is uninterpretable without them (Hewitt & Liang 2019, EMNLP;
  Belinkov 2022). Length must be matched/regressed before any probe claim. MDL probes (Voita) an option.
  ⇒ our "recover-the-seed classifier" needs a control-task split + selectivity + length-matching to mean
  anything.
- **Verbalized confidence is not calibrated by default; it depends on the elicitation prompt**
  (arXiv:2412.14737; Xiong 2306.13063). ⇒ control arms must **equalize elicitation**; an effect counts
  only if it separates from BOTH the decoy AND the prose arm.
- **Do NOT use an LLM judge for the register axis** — judges penalize the *presence* of epistemic
  markers, **asymmetrically harder against uncertainty than confidence** (EMBER, NAACL 2025,
  arXiv:2410.20774) — bias runs exactly along the axis we measure.

## FIT-FOR-PURPOSE TOOLING (medium-confidence — engineering inference; no source named a library)
- **Feature extraction:** Python **spaCy** (POS/dependency/structural; matches the words+POS hedge model
  arXiv:2405.13319). Custom lexicon scored as **absolute counts + length-covariate rate**.
- **Mixed-effects:** statsmodels MixedLM handles crossed effects only awkwardly → prefer **R lme4/brms**,
  or from Python **pymer4** (lme4 wrapper) / **bambi+PyMC** for Bayesian crossed item×seed w/ random slopes.
- **Probes:** **scikit-learn** LogisticRegression + explicit control-task split + selectivity.
- **Embeddings/clustering:** **sentence-transformers + UMAP + HDBSCAN**.
- **Node.js has NO mature mixed-effects ecosystem** — keep Node for orchestration/telemetry (the harness);
  run ALL inferential statistics in Python/R.

## OPEN QUESTIONS THE RESEARCH HANDS US (next-move shaping)
1. **Operationalize commit-latency / structure** — no validated off-the-shelf feature set for decisiveness
   beyond marker presence/POS. Custom: **position of first unhedged assertion**, **ratio of bare
   declaratives to qualified clauses**, and **ttft_ms** (we already capture it — commit-latency).
2. **POWER FIRST, not seeds** — run a power simulation (lmem_sim-style) on the rig's OWN variance
   components: can a crossed mixed model recover a small forward-prompt main effect given within-condition
   variance ≈ mean? Answers "is the matrix underpowered" *before* spending on more data.
3. Does any signal survive length-held-constant AND separation from BOTH control arms? (novel/unmeasured)
4. Is a marker-based commitment measure even valid given automatic high-MIC deployment?

## KEY SOURCES
2411.06528 (Epistemic Integrity) · 2605.28778 + 2505.24778 (markers track difficulty) · 2412.14737
(verbalized-confidence prompt-dependence) · Barr 2013 + 2203.02361 + lmem_sim (crossed random effects) ·
2405.09605 EWoK (item dominance) · Hewitt & Liang 2019 + Belinkov 2022 (probe control tasks) · EMBER /
2410.20774 (judge marker-bias) · 2405.13319 (words+POS hedge detection).
