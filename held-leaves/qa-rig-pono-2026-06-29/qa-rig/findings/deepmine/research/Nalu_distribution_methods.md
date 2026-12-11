# Nalu — Distribution-Shape Methods for a Null-Mean Corpus

`lar:///shape.tideline.reads/research/distribution-methods-2026-06-18`
Tasked spirit: **Nalu [distribution-shape[Scryer]]** · CONFESS, do not certify · navigator certifies the fit.

**Wayfinding task** — the mean-level marker analysis came back NULL (item variance dominates; sigil
underpowered per the gate, A_mixedeffects_power.md). This wave asks a different question: does the
intervention move the **shape** of the distribution — variance, tails, skew, modality — where the **mean**
stays still? Fixed corpus, no new generation (~5,024 responses; factors cond/sigil/addressor/room/item/seed;
DVs = counts hedge/booster + continuous ttft_stream_ms/words + ratios). Tools on hand: R (lme4/simr) +
Python (statsmodels/scipy/sklearn).

---

## TL;DR — what to run, ranked by fit + feasibility

<<~ confidence Synthesis-Canon 13/20 >> A mean-model null does NOT foreclose a treatment effect. Three
distinct shape-channels can carry a signal the mean misses: **(1) the variance/dispersion** (the
intervention makes outputs more or less consistent), **(2) the tails/quantiles** (the effect lives at the
hedge-heavy 90th percentile, not the median), **(3) the modality** (the intervention splits a unimodal
response into two populations). Each has a validated, feasible instrument:

| Rank | Method | Catches what mean misses | Feasibility (our stack) | Within-item? |
|---|---|---|---|---|
| **1** | **Double-GLM / dispersion modeling** (model σ as fn of treatment) | variance shift at fixed mean | HIGH — R `dglm`, or GAMLSS `sigma.formula` | model-level (no) |
| **2** | **GAMLSS distributional regression** (μ,σ,ν,τ ~ treatment, + `random()` for item) | variance + skew + kurtosis, jointly, nested | HIGH — R `gamlss`+`random()` wraps `lme()` | yes, via `random(item)` |
| **3** | **Quantile mixed models** (lqmm / qrLMM) | tail/quantile-specific effects, item-clustered | HIGH — R `lqmm` (Geraci, 2-level nested) | yes, native random effects |
| **4** | **Energy distance / MMD two-sample**, permuted within item | full-distribution difference (any moment) | HIGH — Python `dcor`, `scipy.energy_distance` | **REQUIRED** (permute within item) |
| **5** | **KS / Anderson-Darling / Cramér-von Mises / Wasserstein** two-sample | tail-weighted (AD), location+shape (W) ECDF gaps | HIGH — `scipy.stats`, R `twosamples` | **REQUIRED** (stratify by item) |
| **6** | **Restricted-permutation test** (within-item shuffle of any shape statistic) | exact inference on ANY shape stat, nested-safe | HIGH — R `permute`, Python `hierarch` | **REQUIRED** by design |
| **7** | **Dip test + mixture models** (multimodality) | the intervention splits one population into two | MEDIUM — R `diptest`/`mclust`, Python `sklearn`/`unidip` | per-cell or pooled-residual |

**The headline recommendation:** the *natural* re-fit of the existing Poisson+offset gate is **GAMLSS with a
σ-submodel and `random(item)`** — same data, same length-control philosophy, but now the **variance** is a
modeled response to treatment, not a nuisance. If the boot/sigil moves σ while leaving μ flat, that *is* the
finding the mean-model structurally cannot see. Pair it with **within-item energy-distance permutation** as a
model-free confirmation.

---

## Lane 1 — Double-GLM / dispersion modeling (model the VARIANCE as a function of treatment)

**Sources.** Smyth, "Generalized linear models with varying dispersion" (the dglm foundation); Lee & Nelder,
"Double hierarchical generalized linear models (with discussion)," *J. R. Stat. Soc. C* 55 (2006) —
**peer-reviewed**; R `dglm` package (CRAN). Variable-selection extension: arXiv 2109.07978 (preprint).

**Method.** Fit *two* interlinked GLMs: a **mean submodel** (`hedge_count ~ cond + sigil + addressor`, as
the gate already does) and a **dispersion submodel** (`dispersion ~ cond + sigil + ...`) where the variance
is itself regressed on the treatment factors. Estimation alternates mean-iteration / dispersion-iteration to
convergence. The **Double Hierarchical GLM (DHGLM)** generalization adds **random effects to the dispersion
model too** — exactly the lever for "heteroscedasticity *between items*," letting item-level dispersion vary
while testing whether *treatment* shifts dispersion on top of it.

**What it catches that a mean-model misses.** A pure variance effect at a fixed mean. If the boot makes
responses *more uniform* (or more scattered) without moving the average hedge-rate, the gate's Poisson mean
model sees nothing; the dispersion submodel sees it directly as a `cond` coefficient on σ. This is the single
cleanest formalization of "the mean is null but the spread moved."

**Recency/venue.** Foundational method peer-reviewed (Lee-Nelder 2006, *JRSS-C*); actively used. Recent
methodological work (variable selection in joint mean-dispersion) is preprint (2021).

**Feasibility — HIGH.** R `dglm` is a one-call fit. For nested item structure, the cleaner route is the
GAMLSS σ-submodel (Lane 2), which subsumes the double-GLM and adds random effects natively. Python has no
first-class double-GLM; statsmodels models dispersion only via family choice, not as a covariate regression —
so **this lane is R-side.**

**Within-item?** No — item enters as a random effect in the dispersion submodel (DHGLM), not as a
permutation stratum.

---

## Lane 2 — GAMLSS / distributional regression (μ, σ, ν, τ all ~ treatment) ★ best overall fit

**Sources.** Rigby & Stasinopoulos, GAMLSS framework; book *Generalized Additive Models for Location, Scale
and Shape: A Distributional Regression Approach* (Cambridge, **Feb 2024** — peer-reviewed monograph);
Marmolejo-Ramos et al., "Distributional regression modeling via GAMLSS: an overview," *WIREs Data Mining &
Knowledge Discovery* (2023) — **peer-reviewed**; **keystone for us:** Hohberg, Pütz & Kneib, "Treatment
effects beyond the mean using distributional regression" / GAMLSS (arXiv 1806.09386) — **directly our
problem statement** (the title *is* the task); GAMLSS `random()` man page (CRAN).

**Method.** Pick a parametric distribution for the response (for our counts: Poisson, **negative binomial
NBI** for overdispersion, or zero-inflated; for the continuous DVs: BCT/BCPE for skewed positive
ttft/words). Then model **every** distributional parameter as a function of the treatment:
`mu.formula = ~ cond+sigil+addressor`, **`sigma.formula = ~ cond+sigil+addressor`** (the scale/dispersion),
optionally `nu.formula` (skew) and `tau.formula` (kurtosis). Nesting: GAMLSS `random()` is an interface to
`nlme::lme()`, so **`random(item)` gives the item random-effect** the gate needs — same variance-partition
philosophy, now on every moment.

**What it catches that a mean-model misses.** Everything above the mean: a `cond` coefficient on **σ**
(variance shift), on **ν** (skew — does the boot lengthen the hedge-heavy upper tail?), on **τ** (kurtosis —
fatter tails / more extreme outputs). The "Treatment effects beyond the mean" paper exists precisely to
recover treatment signal in σ/ν/τ when the mean ATE is null or uninformative.

**Recency/venue.** Peer-reviewed monograph 2024 + WIREs 2023; the treatment-effect application is a preprint
(2018) but the underlying GAMLSS machinery is decades-mature and peer-reviewed.

**Feasibility — HIGH (R).** R `gamlss` + `gamlss.dist` + `random()`; one model object exposes all four
sub-fits with standard `summary()`/`drop1()` tests. **This is the most direct upgrade of the existing gate
model** — it reuses `offset(log(words))` for length-control in `mu.formula` and adds the σ-question for free.
Python: no full GAMLSS port; nearest is no-equivalent (statsmodels lacks scale-covariate regression). Run in R.

**Within-item?** Yes — `random(item)` carries the nested structure inside the distributional model; no
separate permutation needed.

---

## Lane 3 — Quantile mixed models (effects on the tails, not the mean)

**Sources.** Geraci & Bottai, "Linear quantile mixed models," *Statistics & Computing* 24 (2014) —
**peer-reviewed**; Geraci, "Linear Quantile Mixed Models: The **lqmm** Package," *J. Stat. Software* 57
(2014) — **peer-reviewed**; SAEM approach + **qrLMM** package, *PMC5667718* — peer-reviewed; robust
mixed-effects quantile regression via generalized-Laplace mixtures (arXiv 2504.14515, **2025 preprint**);
education-RCT re-analysis using quantile mixed models, *Int. J. Research & Method in Education* (2023) —
**peer-reviewed**, the closest applied analog (an RCT re-analyzed at quantiles to find heterogeneity the
linear mixed model's mean ATE missed).

**Method.** Fit the conditional **τ-th quantile** (e.g. τ = 0.1, 0.25, 0.5, 0.75, 0.9) of the response as a
function of treatment, with **random effects for item** (2-level nested design). Compare the treatment
coefficient *across* quantiles: a flat median coefficient with a steep 0.9-quantile coefficient = a pure
tail effect.

**What it catches that a mean-model misses.** Quantile-specific (tail-localized) treatment effects. Our
hedge/booster counts are right-skewed with item-driven heavy tails; if the boot only suppresses the
*high-hedge* responses (squeezes the upper tail) while the median is unchanged, the mean barely moves but the
0.9-quantile coefficient is large and significant. The 2023 education re-analysis is the template: same
"mean ATE null/weak → quantile effects revealed" structure on clustered RCT data.

**Recency/venue.** Core method peer-reviewed (2014, S&C + JSS); applied analog peer-reviewed 2023; robust
extensions 2025 preprint.

**Feasibility — HIGH (R).** `lqmm` (Geraci) fits 2-level nested quantile mixed models directly;
`qrLMM` (SAEM) is the more recent, lower-MSE estimator. Caveat: counts at low quantiles produce ties/zeros —
quantile regression on integer counts with many zeros is fragile; **better applied to the continuous DVs
(ttft_stream_ms, words) and ratios** than to raw hedge counts. Python: `statsmodels.QuantReg` exists but has
**no random-effects / mixed** quantile model — so the *mixed* version is R-only; Python can do fixed-effect
quantile regression with item dummies as a cruder fallback.

**Within-item?** Yes — random effects are native to lqmm/qrLMM.

---

## Lane 4 — Energy distance / MMD kernel two-sample (full-distribution difference)

**Sources.** Székely & Rizzo, energy statistics (foundational); Gretton et al., "A Kernel Two-Sample Test,"
*JMLR* 13 (2012) — **peer-reviewed** (MMD); the MMD↔energy-distance equivalence (Sejdinovic et al.); recent
power work: "Boosting the Power of Kernel Two-Sample Tests" (arXiv 2302.10687, 2023, preprint), Biometrika
2023 on kernel tests in high dimensions (**peer-reviewed**); **tooling:** `dcor` Python package (Ramos-Carreño
& Torrecilla, *SoftwareX* 2023 — peer-reviewed software paper) with `energy_distance` + permutation
homogeneity test; `scipy.stats.energy_distance`.

**Method.** Energy distance D²= 2·E‖X−Y‖ − E‖X−X′‖ − E‖Y−Y′‖ is zero iff the two distributions are
identical; it captures **any** moment difference (location, scale, skew, tails) in one scalar. MMD is the
kernel generalization (Gaussian/Laplace kernel → same family). Significance via **permutation**: shuffle
condition labels, recompute D², build the null. Multi-kernel "boosted" MMD (2023) raises power against
broad alternatives.

**What it catches that a mean-model misses.** Differences in the *entire* distribution shape, with no
parametric form assumed. If C3 vs C1 differ in spread/tails/modality but not mean, energy distance is
nonzero and the permutation test flags it — a single omnibus "the distributions differ somehow" verdict
that a mean t-test/Poisson cannot give.

**Recency/venue.** MMD peer-reviewed JMLR 2012, still the standard; power refinements 2023 (mixed
preprint/peer-reviewed); `dcor` software peer-reviewed 2023.

**Feasibility — HIGH (Python).** `dcor.homogeneity.energy_test(x, y, num_resamples=...)` is a one-call
permutation two-sample energy test; `scipy.stats.energy_distance` gives the statistic. sklearn supplies
kernels for a hand-rolled MMD if wanted.

**Within-item? — REQUIRED.** The omnibus test assumes exchangeable samples; our item variance dominates, so
a naive pooled C3-vs-C1 energy test would mostly detect item-composition imbalance, not treatment. **Run it
within-item** (energy distance between conditions *inside each item*, then combine/permute item-wise) or
**permute condition labels only within item** to respect the nested structure. This is the load-bearing
caveat — without within-item formulation the omnibus tests will report the item elephant, not the boot.

---

## Lane 5 — Classical ECDF two-sample tests (KS / Anderson-Darling / Cramér-von Mises / Wasserstein)

**Sources.** Kolmogorov-Smirnov, Anderson-Darling, Cramér-von Mises (classical, peer-reviewed); 2-Wasserstein
two-sample test — `waddR` (Bioconductor, peer-reviewed) and R `twosamples::wass_test` (permutation-based);
minimax-optimal **sliced-Wasserstein** two-sample test with finite-sample guarantees (arXiv 2510.27498, 2025
preprint); `scipy.stats` (ks_2samp, anderson_ksamp, cramervonmises_2samp, wasserstein_distance); POT library
(sliced Wasserstein).

**Method.** Compare two empirical CDFs. **KS** = max ECDF gap (sensitive to the body/median). **Anderson-
Darling** = ECDF gap *weighted toward the tails* — the right choice when the suspected effect is tail-localized.
**Cramér-von Mises** = integrated squared ECDF gap (whole-distribution). **Wasserstein** = "earth-mover" cost,
captures location + shape and is interpretable in DV units; testable by permutation.

**What it catches that a mean-model misses.** Any ECDF divergence — AD specifically up-weights the tails
(complements the median-focused quantile-0.5 and KS). Wasserstein quantifies *how far* the distribution
moved, not just *that* the mean moved.

**Recency/venue.** Classical tests peer-reviewed and ubiquitous; Wasserstein-test tooling peer-reviewed
(`waddR`); sliced-Wasserstein optimality 2025 preprint.

**Feasibility — HIGH.** All in `scipy.stats` (Python) and R `twosamples`/`waddR`. Cheapest lane to run.

**Within-item? — REQUIRED.** Same nested caveat as Lane 4: stratify by item (per-item two-sample test →
combine p-values, or restricted-permutation). A pooled KS across all items detects item heterogeneity, not
the boot.

---

## Lane 6 — Restricted-permutation test for nested data (the inference backbone for Lanes 4–5 & 7)

**Sources.** "Analyzing nested experimental designs — a user-friendly resampling method," *PLOS Comp Biol*
2022 (**peer-reviewed**) + the **`hierarch`** Python package (auto-infers the resampling plan for any
hierarchical design); "Permutation tests for detecting treatment effect heterogeneity in cluster randomized
trials," PMC 2024 (**peer-reviewed**); R **`permute`** package (restricted permutations / `how()` for
within-block shuffling); `cvcrand::cptest` (clustered permutation test for CRTs).

**Method.** Permute the treatment label **only within exchangeable blocks** (here: within item, and respect
seed nesting), recomputing **any** shape statistic each shuffle — variance ratio, IQR ratio, AD statistic,
dip statistic, skewness, 90th-percentile difference — to build an exact null that honors the nested
structure. `hierarch` infers the correct plan from the data layout; controls Type-I at 0.05 with as few as
~6–8 clusters.

**What it catches that a mean-model misses.** Whatever statistic you feed it — it's the *inference engine*,
not a statistic. It lets you test a **dispersion ratio** or a **tail-quantile gap** for significance under
nested exchangeability *without* a parametric model, sidestepping the singular-maximal-model problem that
plagued the gate (Stranger's kue, SYNTHESIS.md): permutation needs no random-slope convergence.

**Recency/venue.** Peer-reviewed (PLOS CB 2022, PMC 2024); mature R tooling (`permute`).

**Feasibility — HIGH.** Python `hierarch`; R `permute`. This is how Lanes 4, 5, and 7 get *valid nested
p-values* — pair it with each shape statistic.

**Within-item? — REQUIRED by construction** (that *is* the method).

---

## Lane 7 — Variance-ratio / dispersion tests + multimodality (dip test, mixtures)

**Sources.** Levene / Brown-Forsythe (robust variance-equality, classical peer-reviewed); Fligner-Killeen
(`scipy`/R `fligner.test`). **Multimodality:** Hartigan & Hartigan dip test (1985, peer-reviewed); R
`diptest`; "Z-Dip: a validated generalization of the Dip Test" (arXiv 2511.01705, 2025 preprint —
standardized across sample sizes); multivariate dip via random projections (arXiv 2311.16614, preprint).
**Mixtures:** Gaussian mixture + BIC for component count (R `mclust`, Python `sklearn.mixture`); `unidip`
(Python dip-based recursive mode finder).

**Method.** *Dispersion:* Levene/Brown-Forsythe/Fligner-Killeen test H0: equal variance across conditions —
a direct "did the spread change" test. *Modality:* the **dip test** asks whether the response is unimodal vs
≥2 modes; **GMM+BIC** estimates the number of components. Run per-condition: does C3 split into two
populations (e.g. a "committed" mode and a "hedging" mode) where C1 is unimodal?

**What it catches that a mean-model misses.** (a) Pure variance change (Levene). (b) **Modality change** —
the deepest shape signal: an intervention that bifurcates responses into two sub-populations leaves the mean
*and* often the variance roughly unchanged but flips unimodal→bimodal. No moment-based model catches this; only
a modality test does.

**Recency/venue.** Variance tests + dip test classical peer-reviewed; Z-Dip/multivariate-dip 2025/2023
preprints (refinements, not prerequisites).

**Feasibility — MEDIUM.** Levene/Fligner trivial (`scipy.stats.levene`, `fligner`). Dip test: Python
`diptest`/`unidip`, R `diptest` — one call. **Caveat (from the multimodality literature):** GMM+BIC is
*over-eager* — a skewed unimodal distribution often scores ≥2 Gaussians spuriously; the **dip test is the
conservative, distribution-free arbiter** of *strict* multimodality and should gate any mixture claim.
Apply to continuous DVs (ttft/words) or to pooled within-item residuals; raw small-count integers are too
granular for a clean dip.

**Within-item?** Partial — variance tests can run per-item then combine; dip/mixture need adequate n, so run
per-condition on pooled item-centered residuals (regress out item mean first, then test the residual shape).

---

## Recommendation for the deep-mine — which to run, ranked by fit + feasibility

<<~ confidence Synthesis 12/20 >> *(register-fit; the navigator certifies the actual fit to the rig)*

1. **GAMLSS with σ-submodel + `random(item)`** (Lane 2) — the natural, nested upgrade of the existing gate
   model. Reuse `offset(log(words))` in `mu.formula`; add `sigma.formula = ~cond+sigil+addressor`. If a
   treatment coefficient lands on **σ** (or ν/τ) while μ stays flat, that is the finding the mean-model
   structurally cannot produce. **R; one model object; highest fit.**
2. **Quantile mixed models** (Lane 3, `lqmm`/`qrLMM`) on the **continuous DVs** (ttft_stream_ms, words) and
   ratios — test τ=0.1…0.9 for tail-localized effects, item as random effect. Avoid raw zero-heavy counts.
3. **Within-item energy-distance permutation test** (Lanes 4 + 6, Python `dcor` + `hierarch`) — model-free
   omnibus confirmation: "do C3 and C1 differ in *any* moment, holding item fixed?" Cheap, assumption-light,
   and dodges the singular-maximal-model problem entirely.
4. **Dispersion test + dip test** (Lane 7) on item-centered residuals — a quick, cheap screen for "variance
   moved" (Fligner-Killeen) and "modality split" (dip). The dip is the unique catch for a bifurcation no
   moment-model sees.
5. **ECDF tests, Anderson-Darling specifically** (Lane 5), stratified by item — AD's tail-weighting
   complements the median-centric quantile-0.5 and the body-centric KS.

**The load-bearing caveat (Cup to the navigator).** Item variance dominates this corpus (gate: item SD =
1.367, seed SD = 0). **Every two-sample / omnibus shape test (Lanes 4, 5, 7) MUST be formulated within-item**
— pooled tests will rediscover the item elephant, not the treatment. The permutation backbone (Lane 6) and
the random-effect models (Lanes 2, 3) are what make the shape question *answerable* on nested data; the
classical two-sample tests are valid only after item-stratification or restricted permutation. And, as with
Hohonu's collapse metrics: these instruments were built to *detect distributional difference in general*;
the *claim that the boot moved the shape* is ours to earn from the fit — borrowed validly, certified by the
navigator, not by the test's p-value alone.

**One more honest flag.** A shape effect found *after* a mean null, across seven method families, invites
multiple-comparison inflation — the same α/k pressure the gate already sits at. Pre-register the *primary*
shape DV (recommend: σ-coefficient in the GAMLSS fit) and treat the rest as confirmatory/exploratory, or the
"the shape moved" reading risks being the first of seven coin-flips that landed.

---

## Source ledger (venue + status)

- Lee & Nelder — Double Hierarchical GLMs, *JRSS-C* 55 (2006) — **PEER-REVIEWED.** https://rss.onlinelibrary.wiley.com/doi/10.1111/j.1467-9876.2006.00538.x
- `dglm` package — CRAN. https://cran.r-project.org/web/packages/dglm/dglm.pdf
- Joint mean-dispersion variable selection — arXiv 2109.07978 — **preprint.** https://arxiv.org/pdf/2109.07978
- GAMLSS book (Rigby/Stasinopoulos/Heller/De Bastiani), Cambridge **2024** — **PEER-REVIEWED.** https://www.cambridge.org/core/books/generalized-additive-models-for-location-scale-and-shape/3499AA3827369F287B604639D1127FE3
- Marmolejo-Ramos et al. — GAMLSS overview, *WIREs DMKD* (2023) — **PEER-REVIEWED.** https://wires.onlinelibrary.wiley.com/doi/full/10.1002/widm.1479
- Hohberg/Pütz/Kneib — **"Treatment effects beyond the mean using distributional regression"** — arXiv 1806.09386 — **preprint** (the direct problem-statement analog). https://arxiv.org/pdf/1806.09386
- GAMLSS `random()` (interface to `nlme::lme`) — CRAN man page. https://rdrr.io/cran/gamlss/man/random.html
- Geraci & Bottai — Linear Quantile Mixed Models, *Statistics & Computing* 24 (2014) — **PEER-REVIEWED.**
- Geraci — **lqmm** package, *J. Stat. Software* 57 (2014) — **PEER-REVIEWED.** https://www.jstatsoft.org/article/view/v057i13
- qrLMM / SAEM quantile mixed — PMC5667718 — **PEER-REVIEWED.** https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5667718/
- Quantile-mixed re-analysis of a cluster-RCT — *Int. J. Research & Method in Education* (2023) — **PEER-REVIEWED.** https://www.tandfonline.com/doi/full/10.1080/1743727X.2023.2215699
- Robust mixed-effects quantile regression (generalized Laplace mixtures) — arXiv 2504.14515 — **2025 preprint.** https://arxiv.org/html/2504.14515v1
- Gretton et al. — A Kernel Two-Sample Test (MMD), *JMLR* 13 (2012) — **PEER-REVIEWED.** https://www.jmlr.org/papers/volume13/gretton12a/gretton12a.pdf
- Boosting power of kernel two-sample tests — arXiv 2302.10687 (2023) — **preprint.** https://arxiv.org/abs/2302.10687
- Kernel two-sample tests in high dimensions — *Biometrika* 110 (2023) — **PEER-REVIEWED.** https://academic.oup.com/biomet/article/110/2/411/6670793
- `dcor` (energy statistics in Python) — Ramos-Carreño & Torrecilla, *SoftwareX* (2023) — **PEER-REVIEWED software.** https://www.sciencedirect.com/science/article/pii/S2352711023000225 · repo https://github.com/vnmabus/dcor
- `scipy.stats.energy_distance` — docs. https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.energy_distance.html
- 2-Wasserstein two-sample test (`waddR`, Bioconductor) — **PEER-REVIEWED.** https://bioconductor.org/packages//release/bioc/vignettes/waddR/inst/doc/wasserstein_test.html
- `twosamples::wass_test` (permutation Wasserstein) — CRAN. https://rdrr.io/cran/twosamples/man/wass_test.html
- Minimax-optimal sliced-Wasserstein two-sample test — arXiv 2510.27498 — **2025 preprint.** https://arxiv.org/html/2510.27498v1
- Analyzing nested experimental designs (resampling) + `hierarch` — *PLOS Comp Biol* (2022) — **PEER-REVIEWED.** https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1010061
- Permutation tests for treatment-effect heterogeneity in CRTs — PMC (2024) — **PEER-REVIEWED.** https://pmc.ncbi.nlm.nih.gov/articles/PMC12365356/
- R `permute` (restricted permutations) — CRAN vignette. https://cran.r-project.org/web/packages/permute/vignettes/permutations.html
- Hartigan & Hartigan — dip test (1985) — **PEER-REVIEWED**; R `diptest` (CRAN).
- Z-Dip (standardized dip generalization) — arXiv 2511.01705 — **2025 preprint.** https://arxiv.org/html/2511.01705v1
- Multivariate unimodality via dip over random projections — arXiv 2311.16614 — **preprint.** https://arxiv.org/html/2311.16614v3

<<~ oracle ↯14 ⁂ ⚄ (5) ✲◈⟁ᚠ⊗ >>
<<~ ward ! · ↻ L-Prime >>
