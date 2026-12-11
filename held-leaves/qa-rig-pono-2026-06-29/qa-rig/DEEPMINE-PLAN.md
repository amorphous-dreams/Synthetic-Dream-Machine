# Deep-Mine Plan — forward-commitment corpus, resource-aware (2026-06-17)

`lar:///deepmine.plan.holds/spec/2026-06-17`

Grounded in `findings/research-measurement-methodology.md` (deep-research, 25/25 verified). Calibrated to
the LOCAL env (capability check 2026-06-17): i7-1185G7 4c/8t · 31 GB RAM / **7.2 GB free** · no CUDA
(Iris Xe) · Python 3.11.3, pip+PyPI ok · **no R · no C compiler** → **frequentist + wheels-only**.

## Resource law for this plan (don't blow past local)
- **Wheels only** (no compiler): pandas, numpy, scipy, scikit-learn, statsmodels, spaCy all ship win/py3.11
  wheels. NO PyMC/bambi (pytensor needs a compiler), NO R/pymer4/lme4 (R absent).
- **Frequentist mixed-effects via `statsmodels` MixedLM** — crossed item×seed via `vc_formula`. Caveat:
  less ergonomic than lme4 for maximal random slopes; document the limit, fall back to parsimonious RE
  the data supports. (If A1 proves too constrained, *then* weigh an R install — not before.)
- **One heavy process at a time** (7 GB free). Defer torch/sentence-transformers (the ~300 MB / ~2 GB-RAM
  outlier) to Phase 5, only if earlier phases warrant semantic work.
- **DV discipline (from research):** absolute marker counts as DV; **length (words) as a covariate**, never
  per-100w density. Effect must beat **both** decoy AND prose arms. No LLM judge on the register axis.

## Phase 0 — Environment (one-time, ~5–10 min, ~300 MB disk, trivial RAM)
- `python -m venv ~/.claude/qa-rig/.venv` (isolate analysis deps from the rig's runtime python; rig.py
  keeps using global python).
- `pip install pandas numpy scipy scikit-learn statsmodels spacy` + `python -m spacy download en_core_web_sm`.
- Verify imports; record versions to `findings/deepmine/ENV.md`.
- **Gate:** all wheels resolve, no build errors → proceed. (If any needs compilation → stop, report.)

## Phase 1 — Tidy dataframe (`harness/build_dataframe.py`; no model calls; seconds)
- Walk every run-dir's raw cells → one tidy parquet `findings/deepmine/cells.parquet`:
  `run, cond, addressor, sigil, room, item, seed, words, hedge_count, booster_count, hedge_per100,
  booster_per100, commitment_index, ttft_ms, duration_ms, output_tokens, cost, stop_reason, text`.
  Pass-1 = 3,420 rows; whole corpus ~7,729. ~few MB. Substrate for everything below.

## Phase 2 — A: the GATE (crossed mixed-effects + power simulation; light, ~minutes)
- **A1 — Correct test (replaces the flat medians).** `statsmodels` MixedLM:
  `hedge_count ~ C(sigil) + C(cond) + C(addressor) + words`, **random effects crossed on item AND seed**
  (vc_formula). Report fixed-effect coefficients + 95% CIs for sigil/addressor; same for `booster_count`
  and the structural DVs (Phase 4). This is the statistically-valid test of "does the forward seed shift
  register, controlling for length + item + seed."
- **A2 — Power simulation (pure numpy; the real gate).** Using A1's estimated variance components (item,
  seed, residual), simulate N≈1,000 synthetic datasets across a grid of true sigil effect sizes; refit;
  compute **power = % detected**. Answers the decisive question: *given our item-dominance, what effect
  size could this matrix even detect?* Low power at moderate effects → null is **underpowered** (the design
  can't see it); high power + still null → the null is **real**. **This decides whether to collect more
  data, restructure items, or accept the null** — before spending another dollar.
- Deliverable: `findings/deepmine/A_mixedeffects_power.md` (model tables, CIs, power curve).

## Phase 3 — B: recover-the-seed probe with control tasks (sklearn; light, ~minutes)
- **B1 — Features** per response: lexical (marker counts/subcats), structural (Phase 4 features),
  telemetry (ttft_ms, output_tokens, duration), and **length**.
- **B2 — Real probe:** LogisticRegression predicting `sigil` (c18 vs none), CV'd, **length regressed
  out / matched** (verbosity-confound control). Accuracy + CI vs chance.
- **B3 — Control task (Hewitt & Liang):** train the probe on a RANDOM per-item label = memorization
  capacity. **SELECTIVITY = real_acc − control_acc.** Only positive selectivity licenses "the seed left a
  recoverable signal." ("Above chance" alone licenses nothing.)
- **B4 — Telemetry-only probe:** recover sigil from ttft+tokens alone — does the seed leave a *timing*
  fingerprint even absent a lexical one? (the silat commit-latency angle).
- Deliverable: `findings/deepmine/B_probe_selectivity.md`.

## Phase 4 — C: the decisiveness feature set (the silat construct; custom; light)
- Build what the research says has no off-the-shelf validation:
  - **first-unhedged-assertion position** (sentence index of the first bare declarative with no preceding hedge),
  - **bare-declarative : qualified-clause ratio** (spaCy dependency/mood),
  - **ttft_ms** as commit-latency (already captured),
  - declarative vs interrogative/imperative mix.
- Feed these as DVs back through A1 (mixed-effects): *does the forward seed move commit-latency or
  declarative-first structure even where it didn't move hedge markers?* — confidence-as-commitment measured
  **structurally, not lexically.** The genuinely novel probe.
- Deliverable: `findings/deepmine/C_decisiveness.md`.

## Phase 5 — semantic (DEFERRED; heaviest; only if A–C warrant)
- sentence-transformers (CPU) embeddings + UMAP + HDBSCAN: does the seed shift the semantic distribution?
- Resource cost: torch ~300 MB install, ~1–2 GB RAM, embed ~minutes on CPU (no GPU). Run ALONE (RAM).

## Sequence & gates
0 → 1 → **2 (A is the gate: real-null vs underpowered)** → 3 (B) → 4 (C) → [5 if warranted].
Each phase writes a durable finding; saksi stays open; navigator certifies. Built to disappoint.
