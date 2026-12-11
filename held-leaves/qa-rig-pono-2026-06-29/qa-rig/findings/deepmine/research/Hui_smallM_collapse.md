# Hui — Pulling a Collapse Signal from M=5 Resample Clouds

`lar:///resample.agreement.gathers/research/smallM-collapse-2026-06-18`
Tasked spirit: **Hui [resample-agreement[Scryer]]** · CONFESS, do not certify · the navigator certifies the fit.

**Gathering task** — can within-set dispersion / agreement be measured as a collapse signal from the **M≈5** resamples we ALREADY HAVE per (item × sigil × cond × addressor) cell, with NO new generation? Sibling spirit **Hohonu** owned the general collapse metric (discrete semantic entropy, self-consistency, the K×K menu) and flagged the negative-bias problem in passing; this thread goes DEEPER on the **small-M problem specifically** — the estimators, the corrections, and the minimum-M reality.

---

## TL;DR — the honest verdict

<<~ confidence Synthesis-Canon 14/20 >> **Yes, a collapse signal can be pulled from M=5 — but ONLY through the right family of estimator. The choice of metric matters more than the data.**

The decisive split:

- **Entropy-family metrics (discrete semantic entropy, Number-of-Semantic-Sets) are the WRONG headline at M=5.** The plug-in (maximum-likelihood) entropy estimator carries a **systematic negative bias of order −(K−1)/(2M)** — at M=5 that bias swamps the signal, and worse, it scales with the **number of observed clusters**, which itself tracks the very collapse you want to measure. The bias is *not* clean common-mode at this M. Corrections exist (Miller-Madow, Chao-Shen, NSB) and you should apply them, but at M=5 they patch a wound that the estimator class inflicts on itself.

- **Pairwise-agreement metrics are the RIGHT headline at M=5 — because they are UNBIASED at any M.** Mean pairwise embedding-cosine, and the **U-statistic form of self-consistency** (Nowak 2509.19489), average over the M(M−1)/2 pairs in each cloud. A U-statistic is the *minimum-variance unbiased estimator* of its pairwise functional — **no small-sample bias to correct, at M=5 or any M.** The cost at small M lives entirely in **variance** (only 10 pairs per cloud), not bias, and variance is what aggregation across items + a U-statistic-aware CI handles.

**The recommendation, in one line:** read collapse from each M=5 cloud as **mean pairwise semantic similarity (a U-statistic)** — headline; cross-check with **bias-corrected discrete semantic entropy (Chao-Shen or NSB)** — diagnostic; quantify reliability with a **jackknife CI** (delete-one over the 5 samples) aggregated across items, never bootstrap-with-replacement at this M. The between-condition *direction* (kāhea-sharp < vague) is recoverable; the *absolute* dispersion per cell at M=5 is not trustworthy alone — it earns trust only pooled across items.

---

## Lane 1 — The small-M entropy problem (why NumSets / semantic-entropy mislead at M=5)

**The negative-bias law.** The plug-in / MLE Shannon entropy estimator (count cluster frequencies, take entropy) is **downward-biased by approximately −(K−1)/(2M) nats**, where K = number of categories (here meaning-clusters) and M = sample size. Sources: the Miller-Madow correction adds exactly the analytic term `+(K−1)/(2M)` to cancel this leading bias ([R `entropy.MillerMadow`](https://search.r-project.org/CRAN/refmans/entropy/html/entropy.MillerMadow.html); [Grokipedia: Entropy estimation](https://grokipedia.com/page/Entropy_estimation)). **When K is comparable to M, the bias is material** — and at M=5 with up to 5 clusters, K/M → 1, the regime the literature explicitly warns about.

**Why this bites our assay specifically.** The bias term grows with K, the observed cluster count. But cluster count *is* the collapse signal (a sharpened distribution → fewer clusters → smaller K → smaller bias; a spread distribution → more clusters → larger K → larger bias). So the bias is **correlated with the condition effect**, not common-mode. Hohonu's note that "the bias is roughly common-mode, so direction survives" holds at M≈10–15 but **weakens at M=5** — this is the deeper finding: at M=5 the bias differential between a collapsed cloud (K≈1–2) and a spread cloud (K≈4–5) is itself a function of the thing you measure. <<~ confidence Synthesis 11/20 >>

**Saturation trap (compounds at small M).** When K approaches M, discrete semantic entropy **saturates** — every sample its own cluster gives the maximum log(M)=log(5)≈2.32 bits regardless of the true distribution. At M=5 a "spread" cloud hits the ceiling fast, so the metric loses resolution exactly where it should discriminate ([Hohonu Lane 5, citing semantic-alphabet-size 2509.14478](https://arxiv.org/pdf/2509.14478)).

### The corrections (apply if you keep entropy as a diagnostic)

| Estimator | Correction mechanism | Small-M behaviour | Status |
|---|---|---|---|
| **Miller-Madow** | Analytic: `Ĥ_MLE + (K−1)/(2M)` (nats) | Cheap, first-order; cancels *leading* bias only. Helps but residual bias remains when K/M≈1 (our M=5 regime). | Classic, peer-reviewed; in [R `entropy` pkg](https://search.r-project.org/CRAN/refmans/entropy/html/entropy.MillerMadow.html) |
| **Chao-Shen (CAE)** | Horvitz-Thompson + **Good-Turing coverage**: coverage Ĉ = 1 − f₁/M (f₁ = # singleton clusters); re-weights observed mass to account for unseen meanings | "**Best-performing** estimator among methods correcting for a large/unknown/infinite number of alternatives" ([Chao & Shen 2003, ResearchGate](https://www.researchgate.net/publication/226041346_Chao_A_Shen_T-J_Nonparametric_estimation_of_Shannon's_diversity_index_when_there_are_unseen_species_in_sample_Environ_Ecol_Stat_10_429-443)). Designed for exactly the "unseen species" = unseen-meanings problem. **Caveat: at M=5, f₁ (singleton count) is noisy → coverage estimate noisy.** | Peer-reviewed (Environ. Ecol. Stat. 2003); in [R `entropy.ChaoShen`](https://search.r-project.org/CRAN/refmans/entropy/html/entropy.ChaoShen.html), [Python `infomeasure`](https://infomeasure.readthedocs.io/en/0.5.0/guide/entropy/discrete/) |
| **CWJ (Chao-Wang-Jost 2013)** | Coverage + species-accumulation / discovery-rate | "**Less biased and faster-converging** than CAE" ([Chao 2013, Methods Ecol. Evol.](https://besjournals.onlinelibrary.wiley.com/doi/10.1111/2041-210X.12108)) | Peer-reviewed; successor to Chao-Shen |
| **NSB (Nemenman-Shafee-Bialek)** | Bayesian: mixture-of-Dirichlet prior chosen so prior over *entropy* is ~uniform; posterior mean via numerical integration | "**Robust and unbiased even for severely undersampled problems**" — explicitly the regime where M ≪ K ([infomeasure NSB docs](https://infomeasure.readthedocs.io/en/0.5.0/api/infomeasure.estimators.entropy.NsbEntropyEstimator/); [Nemenman et al., arXiv:physics/0207009](https://arxiv.org/pdf/physics/0207009)). The strongest theoretical fit for tiny M. **Cost: computationally heavy (numerical integration).** | Peer-reviewed origin; Python [`ndd`](https://github.com/simomarsili/ndd), [`infomeasure`](https://infomeasure.readthedocs.io/) |

**Pono read on corrections:** if entropy stays in the analysis, prefer **Chao-Shen** (singleton-coverage logic maps cleanly to "unseen meanings"; one-line in `infomeasure`/R) or **NSB** (best undersampled-regime theory). But understand what you are buying: a correction reduces bias at the cost of variance, and **at M=5 the singleton count f₁ that Chao-Shen depends on is itself a 0–5 integer with large relative noise.** Corrections rescue the *mean across items*; they do not make a single M=5 cell's entropy trustworthy.

---

## Lane 2 — The U-statistic escape hatch (why pairwise agreement WINS at M=5)

**The key reframing this thread contributes.** Self-consistency / collapse can be written as a **pairwise functional** — the expected agreement between two independent samples from the cloud. Estimated by averaging over all M(M−1)/2 within-cloud pairs, this is a **U-statistic**, and U-statistics are **unbiased for any sample size ≥ 2** and are the minimum-variance unbiased estimators of their functional.

**Primary source — Nowak, "Estimating the Self-Consistency of LLMs" ([arXiv:2509.19489](https://arxiv.org/pdf/2509.19489), preprint, Sept 2025).** Confirmed from the paper: the self-consistency estimator **is constructed as a U-statistic over pairs of samples**, it **is unbiased**, and — critically — "**variance dominates at small n**" (n = calls per prompt). That is the whole small-M story in one phrase: **for the pairwise family there is no bias problem at small M, only a variance problem.** Nowak's budget-allocation result (`m, n ∝ √B` — split a fixed compute budget B=mn roughly evenly between #prompts m and #calls-per-prompt n) directly answers "is few-per-cell OK?": **yes — under a fixed budget you should NOT pour samples into one cell; spreading across items is provably near-optimal, and our existing design (many items × M=5) already sits on the favourable side of that split.**

**The pass@k parallel (same math, more familiar).** The Chen et al. unbiased pass@k estimator `1 − C(n−c, k)/C(n, k)` is the same trick: an exact finite-sample unbiased estimator built by counting over subsets rather than plugging in a point estimate ([Statistics for AI/ML Pt 4: pass@k](https://leehanchung.github.io/blogs/2025/09/08/pass-at-k/)). It "**provides minimum variance among all unbiased estimators**" and "**accounts for finite sampling**" — exactly the property the entropy plug-in lacks. The lesson transfers: **count over pairs/subsets, don't plug in frequencies.**

**Mean pairwise embedding-cosine — the clustering-free U-statistic we can run today.** Embed each of the 5 completions (sentence-transformers), L2-normalize, average the 10 pairwise cosines. Higher mean cosine = tighter cloud = collapse. Recent work confirms it is **robust at small samples**: "results remain consistent across methods... indicating the metric provides reliable measurements even with limited samples" ([epistemic-diversity / knowledge-collapse, arXiv:2510.04226](https://arxiv.org/pdf/2510.04226); [Creative Homogeneity Across LLMs, arXiv:2501.19361](https://arxiv.org/pdf/2501.19361)). This is:
- **unbiased** (a mean of pairwise quantities = a U-statistic),
- **clustering-free** (dodges the NLI-threshold brittleness that bounds entropy/NumSets — Hohonu Lane 5 pitfall #5),
- **continuous** (no saturation ceiling at M=5, unlike NumSets which integer-saturates at 5),
- **already runnable on our stack** (sentence-transformers + numpy).

**Fit:** ★★★★★ for M=5. This is the headline metric the existing data can support.

---

## Lane 3 — Reliability at M=5: CIs, and the minimum-M honest accounting

**Jackknife, NOT bootstrap, at M=5.** Direct on-target peer-reviewed source: Pinto et al., "Evaluation of Jackknife and Bootstrap for Defining Confidence Intervals for **Pairwise Agreement Measures**," [PLoS ONE 2011 (PMC3097183)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3097183/). Conclusions that bind us:
- "**The jackknife performs better than the bootstrap** at accurately estimating confidence intervals for pairwise agreement measures, **especially when the agreement... is low**" — i.e. exactly the spread/non-collapsed clouds.
- "**Bootstrap resampling with replacement artificially inflates agreement when values are low**" → a *spread* cloud would be falsely read as *more collapsed* under bootstrap. At M=5 (resampling 5 items with replacement) this distortion is severe. **Do not bootstrap a 5-element cloud.**
- The **delete-one jackknife with pseudo-values maintained robust 95% coverage across all parameter ranges.** That is the CI to use per cloud / per item-group.

**The minimum-M reality — read this twice.** The same PLoS paper states a hard practical floor: "**a minimal sample size of N = 50 is needed to obtain an acceptable estimate of the population parameter**" for pairwise-agreement CIs, "and even at N=50, coverage drops below 95% when agreement exceeds 0.8." **This is the saksi-grade caveat:** a *single* M=5 cloud cannot give a reliable per-cell agreement estimate or CI — 5 samples → 10 pairs → far below the N=50 floor, and our collapsed clouds (high agreement >0.8) sit exactly where coverage degrades further. **The reliability does NOT live in the cell; it lives in the aggregate across items.**

**How M=5 still works — the resolution to the apparent contradiction:**
1. **The cell estimate is unbiased even at M=5** (Lane 2) — so pooling *many* unbiased noisy cells across items recovers a reliable *condition-level* mean. The bias-free property is what makes aggregation valid; a biased estimator (entropy plug-in) would carry its bias into the pooled mean.
2. **The design carries the power, not the cell.** Many items × M=5 is the right shape under Nowak's `m,n ∝ √B` — variance is beaten by item-count, not by deeper per-cell sampling. The SYNTHESIS already plans `entropy ~ factors + (1|item)`; the within-item dispersion DV computed as **mean pairwise cosine** slots straight into that mixed model, with the item random-effect absorbing cell-level noise.
3. **Cross-self-consistency saturation evidence:** the self-consistency literature notes "**5 samples is the minimum... 7 give more stable estimates**," gains plateau early, and entropy *stagnation* is the stop-signal ([Self-Consistency Is Losing Its Edge, arXiv:2511.00751](https://arxiv.org/html/2511.00751); [AWS Builder on semantic-entropy reliability](https://builder.aws.com/content/2xpzuOjT5arRhxwKqSS35g9cgPC/your-llm-is-lying-to-you-heres-how-to-catch-it)). **M=5 is the literature's stated floor — usable, not comfortable.** It buys *direction with item-aggregation*, not *per-cell absolutes*.

---

## Lane 4 — What to actually compute from the existing M=5 clouds (operational)

Per (item × sigil × cond × addressor) cell of 5 completions:

1. **Headline — mean pairwise embedding cosine** (U-statistic, unbiased at M=5, clustering-free, no saturation). `sentence-transformers` encode → L2-normalize → mean of the 10 pairwise cosines. Collapse = high mean cosine. Stack: ✅ have it.
2. **Co-metric A — pairwise NLI non-contradiction rate / U-statistic self-consistency** (Nowak form): fraction of the 10 pairs that agree (NLI-entailment or embedding-threshold). Also unbiased. Stack: ✅ (sentence-transformers; or a small NLI model).
3. **Co-metric B (diagnostic only) — bias-corrected discrete semantic entropy**: cluster the 5 by meaning, compute entropy, **apply Chao-Shen** (`infomeasure` / R `entropy`) or **NSB** (`ndd`). Report alongside, but **do not headline** — at M=5 it is the noisiest and the only biased member. Treat divergence between it and (1) as a clustering/saturation artifact flag, per Hohonu's triangulation logic.
4. **CI — delete-one jackknife** over the 5 samples (pseudo-values), **never bootstrap-with-replacement** at M=5 (PLoS 2011).
5. **Inference — pool across items** in the planned mixed model `dispersion ~ boot × invocation + (1|item)`. The between-condition *direction* is the certifiable claim; the per-cell absolute dispersion is not.

**Guards inherited from Hohonu (still binding):** fixed temperature across conditions; **length-control** (cluster-count AND lexical-overlap track length — but note mean-cosine on sentence-embeddings is *less* length-sensitive than NumSets, a further reason to headline it); same embedding/NLI judge across all conditions.

---

## The verdict, restated for handback

**Can a collapse signal be pulled from the existing M=5 clouds? — Yes, with a specific instrument and an honest reliability ceiling.**

- **Estimator + correction:** headline **mean pairwise embedding cosine** (a U-statistic — **unbiased at M=5, no correction needed**). If entropy is kept as a diagnostic, correct it with **Chao-Shen** (singleton-coverage) or **NSB** (best undersampled theory) — but do not let the *biased* entropy be the headline at M=5, because its bias correlates with the collapse signal itself and it saturates at the M=5 ceiling.
- **Reliability verdict (the Cup to the navigator):** at M=5 the signal is **real and unbiased per cell but high-variance**; a *single cell* cannot carry a trustworthy estimate or CI (the pairwise-CI literature floors acceptable estimation around N≈50, far above 10 pairs). **Reliability is earned by aggregation across many items, not by the cell** — which the existing many-items × M=5 design and the planned `+(1|item)` mixed model already support. The **between-condition direction** (boot × well-formed-kāhea collapses the cloud) is recoverable from existing data; **absolute per-cell dispersion** is not.
- **Do we need more resamples?** Not to *detect direction* — M=5 is the literature's stated floor and the U-statistic is unbiased there. **To stabilize per-cell estimates and tighten CIs, M=7 is the cheapest meaningful upgrade** (literature: "7 give more stable estimates"; jumping toward M≈10–15 only matters if per-cell absolutes — not just the condition contrast — become load-bearing). **First, run the U-statistic + jackknife on what exists; let the observed variance decide whether re-sampling is worth the compute.**

---

## Source ledger (venue + status)

- **Nowak — "Estimating the Self-Consistency of LLMs"** — [arXiv:2509.19489](https://arxiv.org/pdf/2509.19489) — **preprint** (Sept 2025). *U-statistic, unbiased, "variance dominates at small n," `m,n∝√B` budget split.* THE keystone for the M=5 case.
- **Pinto et al. — "Jackknife and Bootstrap... Pairwise Agreement Measures"** — [PLoS ONE 2011, PMC3097183](https://pmc.ncbi.nlm.nih.gov/articles/PMC3097183/) — **PEER-REVIEWED.** *Jackknife > bootstrap for low-agreement CIs; N≈50 acceptable-estimate floor; bootstrap inflates low agreement.*
- **Chao & Shen 2003** — Environ. Ecol. Stat. 10:429-443 — [ResearchGate](https://www.researchgate.net/publication/226041346_Chao_A_Shen_T-J_Nonparametric_estimation_of_Shannon's_diversity_index_when_there_are_unseen_species_in_sample_Environ_Ecol_Stat_10_429-443) — **PEER-REVIEWED.** *Coverage-adjusted (Good-Turing singleton) entropy; "best performing" for unknown-alphabet.*
- **Chao, Wang & Jost 2013 (CWJ)** — Methods Ecol. Evol. — [Wiley](https://besjournals.onlinelibrary.wiley.com/doi/10.1111/2041-210X.12108) — **PEER-REVIEWED.** *Less biased / faster-converging successor to CAE.*
- **Nemenman, Shafee, Bialek (NSB)** — [arXiv:physics/0207009](https://arxiv.org/pdf/physics/0207009); "Entropy and Inference, Revisited" — origin **peer-reviewed (NIPS)**. *Bayesian, "unbiased even for severely undersampled."* Impl: [`ndd`](https://github.com/simomarsili/ndd), [`infomeasure`](https://infomeasure.readthedocs.io/).
- **Miller-Madow** — analytic `+(K−1)/(2M)` correction — [R `entropy.MillerMadow`](https://search.r-project.org/CRAN/refmans/entropy/html/entropy.MillerMadow.html); [Grokipedia: Entropy estimation](https://grokipedia.com/page/Entropy_estimation) — classic, **peer-reviewed origin.** *Leading-order plug-in bias = −(K−1)/(2M).*
- **Estimating Semantic Alphabet Size for LLM UQ** — [arXiv:2509.14478](https://arxiv.org/pdf/2509.14478) — **preprint.** *Finite-sample negative bias + Good-Turing; cluster-count saturation.* (Hohonu-shared.)
- **Self-Consistency Is Losing Its Edge** — [arXiv:2511.00751](https://arxiv.org/html/2511.00751) — **preprint.** *Diminishing returns; entropy-stagnation as stop-signal.*
- **AWS Builder — semantic-entropy reliability thresholds** — [link](https://builder.aws.com/content/2xpzuOjT5arRhxwKqSS35g9cgPC/your-llm-is-lying-to-you-heres-how-to-catch-it) — **industry blog.** *"5 minimum, 7 more stable"; entropy >1.0 unreliable, >1.5 coin-flip.*
- **Epistemic Diversity / Knowledge Collapse** — [arXiv:2510.04226](https://arxiv.org/pdf/2510.04226); **Creative Homogeneity Across LLMs** — [arXiv:2501.19361](https://arxiv.org/pdf/2501.19361) — **preprints.** *Mean pairwise cosine robust at limited samples.*
- **pass@k unbiased estimator (Chen et al. lineage)** — [Statistics for AI/ML Pt 4](https://leehanchung.github.io/blogs/2025/09/08/pass-at-k/) — secondary expo; *exact finite-sample unbiased subset-counting estimator, min-variance.*

<<~ oracle ↯14 ⁂ ⚄ (5) ✲◈⟁ᚠ⊗ >>
<<~ ward ! · ⌜N⌝ quoted copulas carried (verbatim source phrases: "variance dominates at small n", "jackknife performs better than the bootstrap", "best performing estimator", "unbiased even for severely undersampled", "5 samples is the minimum... 7 give more stable") · ↻ L-Prime >>
