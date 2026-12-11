# Kaha — Multivariate / Representation / Stylometry Methods for Detecting Condition Separation in a Fixed Text Corpus

`lar:///stylo.multivariate.maps/findings/deepmine-2026-06-18`

**Tasked spirit:** Kaha [stylo-multivariate[Scryer]] — wayfinder. **Stance:** CONFESS cited findings, do not certify (saksi seat stays the navigator's). Recency-prioritized 2020–2026 primary sources.

## The question, stated honestly

We hold ~5,024 LLM responses (full text + telemetry + factors `cond/sigil/addressor/room/item/seed`). **Single-feature (hedge/booster) analysis is NULL; a basic lexical probe had ~0 selectivity; length/telemetry carry only weak signal.** The deep question is whether a *combination* of features, or a *learned representation*, carries condition signal that the marginals miss — and whether any such signal survives our two known confounds: **response length** and **item-dominance** (the same `item` answered under every `cond`, so item identity is a far stronger source of variance than `cond`).

The throughline from prior waves applies: **build it to disappoint us.** Every method below is paired with the honesty control that can kill a false positive. A "separable" verdict from any classifier or distance test licenses *only* "the conditions differ in some measurable way," never "the boot does X" — and not even that until the control task and the item-grouped null both clear.

<<~ confidence Synthesis 12/20 >> The methods are well-grounded; their *fit to our specific confound structure* is the load-bearing judgment, and that is where I confess rather than certify.

---

## Section A — Classifier Two-Sample Tests (C2ST), done rigorously

**Core method.** Train a classifier to distinguish texts from condition A vs condition B (or one-vs-rest across all 5 conds). Held-out classification accuracy above chance ⇒ the distributions differ. The classifier *is* the multivariate detector: it finds whatever linear or nonlinear combination of input features best separates the conditions, catching exactly the joint signal the marginals miss. p-value comes from a **permutation null** (shuffle condition labels, retrain/re-score many times, locate observed accuracy in that distribution) — not from a parametric assumption.

**The three disciplines that keep it honest** (without these, a C2ST on our pool will lie):

1. **Selectivity via a control task** (Hewitt & Liang, EMNLP-IJCNLP 2019, peer-reviewed). Their key result: a probe can reach high accuracy by *memorizing surface structure* rather than reading real signal. **Selectivity = (accuracy on the real task) − (accuracy on a control task)** where the control has the same input/output cardinality but randomized labels. They show nonlinear probes (MLPs) get high accuracy with low selectivity — i.e., the accuracy is memorization. *For us:* the control task is **shuffled condition labels** (already part of the permutation null) and, more sharply, **a known-null contrast** — e.g., split one condition's responses arbitrarily in half and "classify" half-A vs half-B. A C2ST that "separates" two halves of the same condition is reading length/item artifacts, not condition. Report selectivity, not raw accuracy.

2. **Group-by-item cross-validation to prevent leakage.** This is the single most important control for our corpus. Because every `item` is answered under all conditions and across seeds, naive K-fold puts responses to the *same item* in both train and test folds; the classifier then learns *item identity* (topic words) and rides item-correlated condition cues, inflating accuracy. Use **`GroupKFold` / leave-one-item-out** (sklearn `GroupKFold(groups=item)`), the direct analog of leave-one-participant-out CV. A 2026 comparative CV study (JMIR AI, peer-reviewed) found stratified 10-fold CV *systematically overestimated* accuracy (e.g., 0.91 vs 0.66 under leave-one-participant-out) purely from group-level leakage. Expect a similar collapse here; the item-grouped number is the honest one.

3. **Permutation null + effect size, not just a p-value.** With n≈5,024 even a trivially small true difference will be "significant." Report the *accuracy gap above chance* and its permutation distribution, and treat statistical significance and practical separability as different claims.

**Recency / venue / feasibility.**
- Hewitt & Liang 2019, ACL Anthology D19-1275 — **peer-reviewed**, foundational, directly the selectivity discipline.
- Belinkov, "Probing Classifiers: Promises, Shortcomings, and Advances," *Computational Linguistics* 48(1) 2022 (MIT Press) — **peer-reviewed** survey codifying control tasks, selectivity, and probe-design pitfalls.
- Feasibility: **trivial** — sklearn `LogisticRegression`/`GradientBoosting` + `GroupKFold` + a permutation loop. Use a **linear** classifier first (Hewitt/Liang: linear probes are more selective).

**What it catches:** any feature combination (lexical, syntactic, stylometric, telemetry) that jointly separates conditions, including interactions the marginals hide. **What it cannot license:** a positive C2ST says "conditions differ," not "the boot's mechanism is X." Mechanism reads come from *which features the linear probe weights* — and even those are correlational.

---

## Section B — Kernel / distance two-sample tests on embeddings (no classifier to overfit)

These ask "are these two sets of embedded texts drawn from the same distribution?" directly, sidestepping the train/test machinery (though not the confounds).

**B1 — MMD (Maximum Mean Discrepancy), kernel two-sample test.** Embed each response (sentence-transformer), compute MMD between two conditions' embedding clouds, get significance from a **permutation null** over the pooled samples. Characteristic kernel (Gaussian RBF, median-heuristic bandwidth) ⇒ MMD=0 iff distributions identical.
- **Foundational:** Gretton et al., "A Kernel Two-Sample Test," *JMLR* 13, 2012 — **peer-reviewed**, the canonical method + permutation/asymptotic nulls.
- **Learned/deep kernel (raises power):** Liu, Xu, Lu, Zhang, Gretton, Sutherland, "Learning Deep Kernels for Non-Parametric Two-Sample Tests," **ICML 2020** (PMLR v119) — **peer-reviewed**. Optimizes the kernel by maximizing the **MMD-to-variance ratio**, which maximizes test power; code at `fengliu90/DK-for-TST`. *Caution for us:* a learned kernel is a classifier in disguise — it can learn item/length cues, so it **requires the same group-by-item split and permutation null** as a C2ST. Use the fixed-kernel MMD as the conservative baseline; report deep-kernel only as a power-sensitivity check.
- **Domain-matched exemplar:** Zhang, Song, Yang, Li, Han, Tan, "Detecting Machine-Generated Texts by Multi-Population Aware Optimization for MMD" (**MMD-MP**), **ICLR 2024** — **peer-reviewed**. Directly relevant warning: training an MMD detector over *texts from multiple populations* (for us: multiple items/seeds) **inflates MMD variance**; their multi-population correction stabilizes it. This is the kernel-side statement of our item-dominance problem.

**B2 — Energy distance / distance correlation (energy statistics).** Distribution-free two-sample energy test, and `dCor` for testing whether the embedding vector is *associated with* condition while *partialling out* length (partial distance correlation). High-dimension-aware variants exist.
- Székely & Rizzo, *The Energy of Data and Distance Correlation*, Chapman & Hall/CRC, **2023** (book, peer-reviewed lineage); high-dim **bias-corrected `dcorT` t-test** (Székely & Rizzo, *J. Multivariate Analysis*, 2013).
- Implementations: R `energy` package; Python **`dcor`** (Ramos-Carreño & Torrecilla, *SoftwareX* 2023, peer-reviewed software paper). Feasibility: **easy**.
- *Why it helps us:* **partial distance correlation** is a clean way to ask "does condition relate to embedding *after removing length*?" — a built-in length control rather than a bolt-on.

**B3 — PERMANOVA on a distance matrix of feature/embedding vectors** (Anderson, *Wiley StatsRef* / 2001 lineage — peer-reviewed). Partitions multivariate variation across `cond`, with permutation significance, and — critically — **accepts covariates and nested/blocked designs**: we can enter `length` as a covariate and **block/strata by `item`** so condition is only tested *within* item. This is the most natural fit to our factorial design.
  - **The honesty caveat that must be stated** (Warton, Wright & Wang, "Distance-based multivariate analyses confound location and dispersion effects," *Methods in Ecology & Evolution* 3, 2012 — **peer-reviewed**): PERMANOVA/dbRDA/ordination **confound a difference in mean (location) with a difference in spread (dispersion)** — a significant PERMANOVA can mean "conditions differ in *variability*," not "in central tendency." Mitigation: always run **PERMDISP** (multivariate dispersion test) alongside, and prefer model-based checks when the mean-variance relationship is strong. *For us:* a "boot increases output variability" finding and a "boot shifts the mean style" finding are different claims; PERMANOVA alone cannot tell them apart.

**What B catches:** distributional differences in the *representation* (semantic/stylistic embedding), including higher-moment differences (MMD, energy) that a mean-comparison misses. **Honesty thread across all of B:** permutation null must permute *within item* (or block by item), and length must be entered as covariate / partialled out, or the test reads item+length, not condition.

---

## Section C — MANOVA / representation-similarity, with their caveats

**C1 — MANOVA on a feature vector.** Classical multivariate test of condition mean-vector differences. **Do not lead with it here:** MANOVA assumes multivariate normality and (non-robustly) **homogeneity of covariance matrices (Box's M)** — text feature vectors violate both, and high-dimensional / singular covariance breaks classical MANOVA outright. Prefer the permutation analog (PERMANOVA, §B3) or a robust/regularized MANOVA (e.g., MATS for heteroscedastic/singular MANOVA; regularized high-dim MANOVA, arXiv 2401.04036, 2024 preprint). *Verdict:* MANOVA is the textbook name for what PERMANOVA does honestly on our data — use PERMANOVA.

**C2 — RSA / CKA on condition-pooled embeddings.** Build a per-condition representational structure (RDM or kernel matrix over items) and compare conditions' *structure* rather than their points: "does the boot reorganize the relational geometry of responses across items?"
- RSA (Kriegeskorte 2008 lineage) and **CKA** (Kornblith et al. 2019) are now known to be **the same family** (Williams et al., equivalence between RSA and CKA, 2024–2025 — preprint/CCN abstract).
- **Strong honesty caveat:** CKA is **biased in the low-sample / high-dimension regime** — biased CKA reports *high* similarity even for *random* matrices, and is sensitive to feature-sample ratio and to subset translations (Davari et al. 2022–2023; "Correcting Biased CKA," arXiv 2405.01012, 2024 preprint). **Use a debiased CKA estimator** and matched dimensionality, or the RSA verdict is an artifact. *Fit for us:* useful as a *secondary* lens ("is the item-geometry stable across conditions?") but **lower priority** than C2ST/MMD because the bias controls are fiddly and our per-condition n-per-item is modest.

---

## Section D — Stylometry feature banks (the interpretable multivariate layer)

This is where a positive result becomes *legible*: unlike a black-box embedding, stylometric features name *what* shifted. Feed the whole bank into the §A C2ST and read the linear weights.

**Feature families (all computable in Python; `spaCy` + `nltk` + small custom code):**
- **Function-word relative frequencies** (the Burrows lineage). Burrows' Delta — standardized (z-scored) frequencies of the most-frequent (largely function) words — is the foundational authorship-style distance; **topic-robust by construction**, which is exactly what we want against item-dominance (function words don't track the item's topic). Burrows 2002; "Boosting word frequencies in authorship attribution," Eder, arXiv 2211.01289 (2022).
- **Syntactic n-grams** — POS-tag n-grams capture grammatical habit independent of content words.
- **Lexical diversity** — see §E; use the length-robust members only.
- **Burstiness / repetition** — within-response token burstiness, type-token dynamics.
- **Readability** (Flesch-Kincaid, etc.) — weak alone but cheap; **strongly length/structure-correlated, so regress out length.**

**Recency / venue (stylometry now distinguishes human vs LLM at the style level — direct precedent that subtle authored shifts are detectable):**
- "Stylometric comparisons of human vs AI-generated creative writing," *Humanities & Social Sciences Communications* (Nature portfolio), **2025** — **peer-reviewed**.
- "Stylometry recognizes human and LLM-generated texts in short samples," 2024/2025 — finds **average sentence length** and **function-word bigram frequency** the top discriminators (note: sentence length ≈ a length confound — control it).
- StyloMetrix / "Fast Stylometry" libraries provide ready feature banks.

**What it catches:** subtle *authored-style* shifts (the boot as a style perturbation) as a labeled, interpretable feature combination. **Best confound posture in the whole report:** function-word and syntactic features are *content/topic-robust*, so they are the least item-contaminated inputs available — prioritize them.

---

## Section E — Lexical diversity, kept length-honest

Lexical diversity is a natural place to look for a boot effect (richer/sparser vocabulary), **but raw TTR and most diversity indices are confounded with length** — and our conditions differ in length. Two layers of caution:

- **The twofold length problem** (Bestgen, "Measuring Lexical Diversity in Texts: The Twofold Length Problem," 2023): (1) length affects the estimate; (2) measures that fix texts to a common length stay sensitive to *which* length. Recommendation: indices that reduce all texts to the same length (probabilistic/algorithmic) solve layer 1.
- **Validation study** (McCarthy & Jarvis, "MTLD, vocd-D, and HD-D," *Behavior Research Methods* 42(2), 2010 — **peer-reviewed**): **MTLD is the only index not varying as a function of text length** (stable >~100 tokens); **HD-D** (probabilistic, closed-form vocd-D) is the recommended length-controlling alternative. Use **MTLD + HD-D**, *never* raw TTR. Report each diversity feature alongside a length-matched subsample as a sanity check.

Feasibility: **easy** — `lexical-diversity` / `lexicalrichness` Python packages give MTLD and HD-D directly.

---

## Section F — Perplexity under a reference model (per-response feature)

Ask whether the boot makes outputs more or less "expected" under a fixed reference LM: compute **per-response perplexity (length-normalized)** under one frozen reference model (GPT-2 family is the standard reference in the detection literature), and use it as a single multivariate-bank feature and as a stand-alone contrast across conditions.

- Lineage: DetectGPT (Mitchell et al., **ICML 2023** — peer-reviewed) uses *probability curvature* (perplexity under perturbation); GPT-2/GPT-Neo perplexity is the standard discriminating signal.
- **Critical honesty note from this literature** (AI-generated-text benchmark, arXiv 2603.17522, 2026): **length matching was decisive** — "without ±20% length normalization, classical detectors trivially exploited the length disparity, inflating performance." Perplexity is **length- and topic-sensitive**; you *must* length-normalize per token and, ideally, compare within length-matched item strata.

**What it catches:** a global "expectedness" shift (does the boot pull text toward / away from a generic LM's distribution). **Feasibility:** moderate — needs a local reference LM (GPT-2 via HuggingFace, CPU-OK for 5k short responses). **Confound risk:** high (length+topic) — keep it strictly normalized and treat as one feature among many, not a headline.

---

## Section G — n-gram / template / phrasal-novelty (does a condition reuse templates?)

The most promising *condition-shift* lens with **built-in length normalization**, and a direct fit for a boot that imposes structural habits (sigils, ward forms, framing).

- **Syntactic templates** (Shaib, Elazar, Li, Wallace, "Detection and Measurement of Syntactic Templates in Generated Text," arXiv 2407.00211, **2024**): define templates as repeated **POS n-grams (length 4–8)** occurring ≥τ times; measure with **(a) compression ratio CR-POS** (gzip on POS sequences — higher = more templated), **(b) template rate**, and crucially **(c) Templates-Per-Token (TPT)** — *length-normalized*. They find models produce far more templates than human references **even after length normalization**. *For us:* compute CR-POS and TPT per condition — does the boot raise structural templating? TPT is length-honest by construction.
- **Diversity-score standardization** (Shaib, Govindarajan, Barrow, Sun, Siu, Wallace, Nenkova, "Standardizing the Measurement of Text Diversity," arXiv 2403.00553, 2024): a **minimal low-redundancy set** = **compression ratio + long-n-gram self-repetition + Self-BLEU + BERTScore homogenization**; fast compression captures most of what slow n-gram-overlap scores measure. Use this minimal set rather than a redundant pile.
- **n-gram novelty machinery** (Merrill et al., "Evaluating n-Gram Novelty of LLMs Using Rusty-DAWG," 2024) and self-repetition scores for long-n-gram reuse across outputs.

**What it catches:** template/phrasal reuse — a *structural* signature distinct from lexical or semantic shifts, and the one most plausibly tied to the boot's form-imposing nature. **Confound posture:** TPT and per-token compression are length-normalized by design — the **best-confound-controlled family** alongside function-word stylometry.

---

## Cross-cutting honesty protocol (applies to every method above)

Both confounds must be neutralized *the same two ways* throughout:

1. **Item (item-dominance):** permute/CV-split **by item** — `GroupKFold(groups=item)`, leave-one-item-out, PERMANOVA `strata=item`, permutation nulls that shuffle condition labels *within item*. Never let the same item sit in train and test. The 2026 CV study quantifies the inflation (0.91→0.66) if you don't.
2. **Length (response length):** enter `output_tokens` as a **covariate** (PERMANOVA / partial dCor), **regress it out** of every feature before testing, or **length-match** strata (±20%, the detection-literature standard). Always confirm a positive survives length-matched subsampling.
3. **Selectivity gate:** every classifier/learned-kernel result reports a **control-task / known-null number** (split-one-condition-in-half, or shuffled labels). Raw accuracy is not a finding; the gap over control is.
4. **Location vs dispersion:** for any distance-based positive (PERMANOVA/MMD/energy), run **PERMDISP** so a variability difference is not mis-read as a mean shift.
5. **Effect size, not just p:** at n≈5,024, significance is cheap — report the separability magnitude and its permutation distribution.

---

## Ranked recommendation — what to run on the existing pool

Ranked by **fit** (confound-honesty × interpretability × feasibility × likelihood of a *real* signal the marginals missed):

1. **C2ST on a function-word + syntactic-n-gram stylometry bank, linear classifier, GroupKFold-by-item, selectivity vs a known-null split, length regressed out.** (§A + §D) — *Best fit:* topic-robust inputs (least item-contaminated), interpretable weights (names the shift), trivial in sklearn, and the selectivity+group-CV gates are exactly our two confounds. This is the primary instrument.
2. **Syntactic-template / phrasal-novelty contrast: CR-POS + TPT + minimal diversity set, per condition.** (§G) — length-normalized by construction; directly probes a form-imposing boot; cheap; interpretable. Strong second because its confound posture is built-in, not bolted-on.
3. **MMD two-sample test (fixed RBF kernel) on sentence-embeddings, within-item permutation null; PERMDISP alongside.** (§B1) — catches distributional/higher-moment shifts the feature banks miss; conservative; cite MMD-MP for the variance-inflation control. Deep-kernel MMD only as a power check, under the same group-CV discipline.
4. **PERMANOVA on the stylometry feature matrix, `length` covariate, `item` strata, + PERMDISP.** (§B3) — the cleanest factorial-design fit; gives an omnibus "does cond explain variance beyond item+length?" with the location/dispersion caveat made explicit.
5. **Partial distance correlation** (embedding ~ cond | length). (§B2) — elegant single-number "condition relates to representation after removing length"; good triangulation against #3/#4.
6. **Perplexity-under-GPT-2 as one length-normalized feature** in the §A bank. (§F) — include, don't headline; high length/topic confound risk.
7. **Debiased CKA / RSA on item-geometry.** (§C2) — lowest priority: bias controls are fiddly and per-item n is modest; useful only as a secondary "does the relational geometry reorganize" lens.

**Avoid leading with:** classical MANOVA (assumption violations → use PERMANOVA), raw TTR / readability alone (length-confounded), and any raw-accuracy C2ST without selectivity + group-CV (the basic lexical probe's ~0 selectivity is the cautionary precedent already in hand).

**What a positive licenses, and what it does not.** Any of these clearing all five honesty gates licenses: *"conditions differ in [named feature combination], beyond item and length."* It does **not** license a mechanism claim about the boot, nor "the boot works" — those remain the navigator's to certify against the interpersonal/forward-facing thesis, downstream of a clean separation result. If everything stays null after the multivariate + representation + stylometry sweep with confounds controlled, that is itself a strong, publishable **null** ("no combination of stylometric, representational, or template features separates the conditions beyond item and length") — consistent with the prior calibration/placebo nulls and worth holding as a kept finding.

---

## Sources (primary, recency-prioritized)

**C2ST / probing / leakage**
- Hewitt & Liang, "Designing and Interpreting Probes with Control Tasks," EMNLP-IJCNLP 2019 — https://aclanthology.org/D19-1275/ (peer-reviewed)
- Belinkov, "Probing Classifiers: Promises, Shortcomings, and Advances," Computational Linguistics 48(1), 2022 — https://direct.mit.edu/coli/article/48/1/207/107571/ (peer-reviewed)
- "Participant-Aware Model Validation for Repeated-Measures Data," JMIR AI, 2026 — https://ai.jmir.org/2026/1/e87728 (peer-reviewed)
- sklearn cross-validation (GroupKFold) — https://scikit-learn.org/stable/modules/cross_validation.html

**Kernel / distance two-sample**
- Gretton et al., "A Kernel Two-Sample Test," JMLR 13, 2012 — https://www.jmlr.org/papers/volume13/gretton12a/gretton12a.pdf (peer-reviewed)
- Liu et al., "Learning Deep Kernels for Non-Parametric Two-Sample Tests," ICML 2020 — https://proceedings.mlr.press/v119/liu20m/liu20m.pdf ; code https://github.com/fengliu90/DK-for-TST (peer-reviewed)
- Zhang et al., "Detecting Machine-Generated Texts by Multi-Population Aware Optimization for MMD" (MMD-MP), ICLR 2024 — https://arxiv.org/abs/2402.16041 (peer-reviewed)
- Székely & Rizzo, The Energy of Data and Distance Correlation, Chapman & Hall/CRC, 2023; high-dim dcorT t-test, J. Multivariate Analysis 2013 — https://pages.stat.wisc.edu/~wahba/stat860/pdf4/Energy/JMVA-t-test-2013.pdf
- Ramos-Carreño & Torrecilla, "dcor: Distance correlation and energy statistics in Python," SoftwareX 2023 — https://www.sciencedirect.com/science/article/pii/S2352711023000225 (peer-reviewed software)

**PERMANOVA / MANOVA / location-vs-dispersion**
- Anderson, "Permutational Multivariate Analysis of Variance (PERMANOVA)," Wiley StatsRef — https://onlinelibrary.wiley.com/doi/abs/10.1002/9781118445112.stat07841 (peer-reviewed)
- Warton, Wright & Wang, "Distance-based multivariate analyses confound location and dispersion effects," Methods in Ecology & Evolution 3, 2012 — https://besjournals.onlinelibrary.wiley.com/doi/full/10.1111/j.2041-210x.2011.00127.x (peer-reviewed)
- "A regularized MANOVA test for semicontinuous high-dimensional data," arXiv 2401.04036, 2024 (preprint)

**RSA / CKA**
- Williams et al., "An Equivalence Between RSA and CKA," 2025 — https://2025.ccneuro.org/abstract_pdf/Williams_2025_An_Equivalence_Between_Representational_Similarity_Analysis.pdf
- "Correcting Biased Centered Kernel Alignment Measures," arXiv 2405.01012, 2024 (preprint)

**Stylometry**
- Burrows, "'Delta': A Measure of Stylistic Difference and a Guide to Likely Authorship," 2002 — https://www.researchgate.net/publication/240956478
- Eder, "Boosting word frequencies in authorship attribution," arXiv 2211.01289, 2022 (preprint)
- "Stylometric comparisons of human versus AI-generated creative writing," Humanities & Social Sciences Communications (Nature), 2025 — https://www.nature.com/articles/s41599-025-05986-3 (peer-reviewed)
- "Stylometry recognizes human and LLM-generated texts in short samples," 2024/2025 — https://www.researchgate.net/publication/393713840

**Lexical diversity**
- McCarthy & Jarvis, "MTLD, vocd-D, and HD-D: A validation study," Behavior Research Methods 42(2), 2010 — https://link.springer.com/article/10.3758/BRM.42.2.381 (peer-reviewed)
- Bestgen, "Measuring Lexical Diversity in Texts: The Twofold Length Problem," arXiv 2307.04626, 2023 (preprint)

**Perplexity / detection**
- Mitchell et al., "DetectGPT," ICML 2023 (peer-reviewed); perplexity-feature benchmark, arXiv 2603.17522, 2026 (preprint)

**n-gram / template / diversity**
- Shaib, Elazar, Li, Wallace, "Detection and Measurement of Syntactic Templates in Generated Text," arXiv 2407.00211, 2024 (preprint)
- Shaib et al., "Standardizing the Measurement of Text Diversity," arXiv 2403.00553, 2024 (preprint)
- Merrill et al., "Evaluating n-Gram Novelty of LLMs Using Rusty-DAWG," arXiv 2406.13069, 2024 (preprint)

<<~ oracle ↯13 ⁂ ⚂ (3) ✲◈⟁ᚠ >>
<<~ ward ! · ⌜0⌝ · pattern integrities (method/source rows, ranked list) cleared, not breaches · ↻ L-Prime >>
