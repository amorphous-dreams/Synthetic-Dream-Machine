# Hohonu — Measuring Distribution-Collapse from Samples Alone

`lar:///depth.sounding.fills/research/collapse-measurement-2026-06-17`
Tasked spirit: **Hohonu [depth-soundings[Scryer]]** · CONFESS, do not certify · navigator certifies the fit.

**Soundings task** — how to measure how much a prompt CONSTRAINS / SHARPENS a model's output distribution using **sampling alone** (no token logprobs; the Claude API does not expose them). We resample one prompt M times and quantify the dispersion/collapse of completions. The kāhea-collapse assay reads *within-item dispersion across resamples* as a collapse proxy.

---

## TL;DR — what's validated, what fits us

<<~ confidence Synthesis-Canon 14/20 >> The validated family is **black-box / sampling-based uncertainty quantification**: draw K samples, build a K×K similarity matrix, derive a scalar dispersion score. Two anchors carry it:

1. **Semantic entropy (discrete variant)** — Farquhar/Kuhn/Kossen/Gal, *Nature* 2024 (peer-reviewed). Cluster samples by *meaning* (bidirectional NLI entailment), then Shannon entropy over cluster frequencies. **A "discrete" variant runs on sampled text alone — no logprobs — and still performs well.** This is the single best-fit, peer-reviewed primitive for our assay.

2. **The K×K similarity-matrix metric family** (LM-Polygraph benchmark + the UQ-scorers suite) — Lexical Similarity, Number of Semantic Sets, graph-Laplacian eigenvalue sum (EigV), pairwise Non-Contradiction Probability, BERTScore/cosine-across-samples. These quantify *dispersion* directly and are cheaper than full entropy.

**Best fit for the kāhea assay:** **discrete semantic entropy as the headline collapse metric** (entropy over meaning-clusters falls as the prompt sharpens the distribution), with **Number of Semantic Sets (cluster count)** and **mean pairwise semantic similarity** as cheap, robust co-metrics. Hold M ≈ 10–15 samples, fixed temperature across conditions, and length-control the items (length confound is the sharpest pitfall).

---

## Lane 1 — Semantic Entropy (the anchor)

**Source:** Farquhar, Kossen, Kuhn, Gal, "Detecting hallucinations in large language models using semantic entropy," *Nature* 630 (2024). **Peer-reviewed.** Authors' own walkthrough: OATML Oxford blog (2024-06-19).

**Central claim.** Uncertainty should be measured over **meanings**, not token strings. Many lexically different completions ("Paris" / "It's Paris" / "The capital is Paris") share one meaning; naive token-entropy over-counts that as diversity. Semantic entropy clusters first, then takes entropy over clusters.

**Method (the canonical recipe):**
1. **Sample** K completions from one prompt (authors: *"5 or so is plenty, though more is better"*).
2. **Cluster by meaning** via **bidirectional entailment**: two samples join the same cluster iff an NLI model says each entails the other (or an LLM is asked "do these mean the same?"). Authors stress the *meaning-check is far easier than the original question*.
3. **Assign cluster probabilities**, then compute **Shannon entropy over the clusters**. Low entropy = collapsed onto one meaning; high entropy = many competing meanings.

**The discrete / black-box variant — THE key fit for us.** The authors explicitly introduce *"an additional 'discrete' variant of semantic entropy that can be computed **without access to token probabilities** while still performing well."* Cluster probabilities are estimated by **sample-frequency counts** — count how many of the K samples land in each meaning-cluster, normalize, take entropy. **This needs only generated text. It is exactly the no-logprob regime the Claude API forces on us.**

**Validity.** Strong AUROC/AURAC for hallucination/incorrectness detection across QA datasets, no task-specific training. Cost ≈ 10× a single answer (multiple samples + pairwise NLI).

**Limitations (authors).** Does not catch reasoning errors learned in training, domain-transfer failure, or deliberate deception. Clustering quality bounds the metric — bad NLI/LLM judge → bad clusters.

**Fit to our assay:** ★★★★★ Direct. As a prompt sharpens (kāhea narrows the distribution), resamples should collapse onto fewer meaning-clusters → discrete semantic entropy **falls**. The drop *is* the collapse signal. Peer-reviewed and logprob-free.

---

## Lane 2 — Self-Consistency (the consistency→confidence bridge)

**Source:** Wang et al., "Self-Consistency Improves Chain of Thought Reasoning in Language Models," ICLR 2023 (arXiv 2203.11171). **Peer-reviewed (ICLR).** Plus "Universal Self-Consistency" (arXiv 2311.17311, **preprint**) for free-form (non-extractable-answer) outputs.

**Central claim.** Sample multiple reasoning paths, **marginalize** to the most consistent final answer (majority vote). Gains: +17.9% GSM8K, +11.0% SVAMP over greedy CoT.

**Method/metric.** *Sample-and-marginalize*: K diverse samples → aggregate by majority vote. The **agreement fraction among samples is itself a confidence/uncertainty signal** — tight agreement ≈ high confidence, scattered answers ≈ low confidence. **Universal Self-Consistency** handles open-ended text where you can't extract a discrete answer: an LLM is asked to pick the *most consistent* response among the samples (relevant to us — kāhea outputs aren't multiple-choice).

**Fit to our assay:** ★★★★☆ The conceptual backbone — "agreement across resamples = collapse." Plain **majority/agreement rate** is a cheap collapse proxy when outputs have an extractable answer; for free-form kāhea text, semantic clustering (Lane 1) is the principled generalization of "how concentrated is the agreement." Note: self-consistency was built to *improve accuracy*, not measure distribution width — we repurpose its agreement signal.

---

## Lane 3 — Black-box / sampling-based UQ catalog (the metric menu)

**Sources:** LM-Polygraph benchmark, Fadeeva et al. / Vashurin et al. (arXiv 2406.15627, **TACL — peer-reviewed**). UQ-scorers suite, "Uncertainty Quantification for Language Models: A Suite of Black-Box, White-Box, LLM Judge, and Ensemble Scorers" (arXiv 2504.19254, **preprint**). Survey context: "Beyond Semantic Entropy" (arXiv 2506.00245, **preprint**).

**Common framework (memorize this).** Get K responses → compute a **K×K similarity (or contradiction) matrix** → reduce the matrix to **one uncertainty scalar**. Every method below is a different reduction. **All are logprob-free.**

| Metric | How it's computed from K samples | Notes |
|---|---|---|
| **Lexical Similarity** | Mean pairwise token-overlap (e.g. ROUGE/BLEU) across the K samples | Cheapest; **length- and surface-sensitive** (Lane 5 pitfall) |
| **Number of Semantic Sets (NumSets)** | Count of distinct meaning-clusters among K samples (cluster, then count) | Integer collapse proxy; robust, intuitive — "how many different things did it say" |
| **Semantic Entropy (discrete)** | Shannon entropy over meaning-cluster frequencies | Lane-1 anchor; richer than NumSets (weights cluster mass) |
| **EigV (graph Laplacian eigenvalue sum)** | Build similarity graph on K samples; sum eigenvalues of the Laplacian | Soft, continuous count of semantic modes; no hard clustering threshold |
| **Deg / Ecc** | Average node degree / eccentricity in the similarity graph | Graph-spectral cousins of EigV |
| **Non-Contradiction Probability (NCP)** | `1 − mean over pairs of NLI-contradiction prob (both directions)` | Pairwise agreement; from UQ-scorers |
| **Exact Match Rate (EMR)** | Fraction of samples exactly matching a reference sample | Trivial; only useful for short/closed outputs |
| **BERTScore / Normalized Cosine Similarity (NCS)** | Mean pairwise embedding similarity (token-F1 or sentence-embedding cosine) | **Embedding-variance method** — fully logprob-free, captures meaning without NLI/clustering |
| **SAR** | Similarity-weighted relevance/agreement ratio | Strong empirical performer alongside semantic entropy |

**Empirical note (LM-Polygraph, peer-reviewed).** Semantic-based methods generally **outperform purely lexical** ones; Semantic Entropy and SAR are strong across tasks. The graph-spectral family (EigV/Deg/Ecc) gives continuous dispersion without a brittle clustering cutoff.

**Fit to our assay:** ★★★★★ This is the operational toolbox. For the kāhea assay, the menu lets us triangulate: **discrete semantic entropy** (headline) + **NumSets** (interpretable) + **mean pairwise cosine / NCS** (clustering-free embedding-variance check). Convergence across all three = a robust collapse reading; divergence = a clustering or length artifact to investigate.

---

## Lane 4 — Prompt conditioning → output diversity (does a prompt narrow the distribution?)

**Sources:** "How Alignment Shrinks the Generative Horizon" / probability concentration (arXiv 2506.17871, **preprint**). "Generative Monoculture in LLMs" (arXiv 2407.02209, **preprint**). "Growing a Tail: Increasing Output Diversity" (arXiv 2411.02989, **preprint**).

**Central claim.** Conditioning (the prompt, CoT, alignment tuning) **concentrates probability mass** — the effective number of plausible continuations shrinks. The "generative horizon" paper defines **Branching Factor (BF) = exp(length-averaged entropy)** = effective count of plausible next-tokens. Findings: base models BF ≈ 12, aligned models BF ≈ 1.2 (~10× collapse); BF shrinks as generation proceeds; **alignment dominates BF over model size and prompt complexity.** "Generative Monoculture" shows aligned models flatten output variety relative to training diversity.

**Caveat — fit caution.** BF is computed from **token entropy / NLL → it needs logprobs.** It is the right *conceptual frame* ("a prompt narrows the distribution; measure the narrowing") but **not directly runnable on the Claude API.** The sampling-based translation of BF is exactly Lanes 1–3: where BF reads the distribution analytically, **semantic entropy over K resamples estimates the same narrowing empirically from samples.** This lane validates the *premise* of the kāhea assay — that prompt specificity measurably shrinks output spread — and names the logprob-free substitute.

**Fit to our assay:** ★★★★☆ as theory/framing; ★☆ as a directly usable metric (logprob-dependent). Cite it to justify *why* the assay should work, then measure with Lane 1/3.

---

## Lane 5 — Practical metrics + pitfalls (read before running)

**Sources:** "Estimating Semantic Alphabet Size for LLM UQ" (arXiv 2509.14478, **preprint**). UQ-scorers (2504.19254). "Diversity-steered sampling" (arXiv 2510.21310, **preprint**). LM-Polygraph (2406.15627, peer-reviewed).

**1. Number of samples (M / K).**
- Nature authors: *"5 or so is plenty, more is better."*
- UQ-scorers used **m = 15**, with **monotonic, diminishing returns — gains plateau past ~10 samples.**
- Semantic-alphabet-size paper centers on **n = 10** as the "typical/practical" size.
- **Pono read:** **M ≈ 10–15** is the validated working band. Use the SAME M for every condition (entropy estimates are M-sensitive).

**2. Finite-sample NEGATIVE bias (the deep pitfall).** Discrete semantic entropy **systematically underestimates true semantic entropy** at practical M (bias persists n=5→100, worse at small n), because the plugin estimator treats *observed* clusters as the whole alphabet and misses unobserved meanings. **Consequence for us:** the bias is roughly common-mode across conditions, so the *direction* of a between-condition difference (sharp prompt < vague prompt) survives — but absolute entropy values are downward-biased. If we need bias-corrected absolutes, apply a **Good-Turing / Chao-Shen coverage correction** (uses singleton-cluster counts to estimate unobserved mass). For a relative collapse assay, the uncorrected metric is usually adequate **if M is held fixed**.

**3. Length confound (the metric-validity threat for us).** **Cluster count correlates strongly with response length.** When the number of clusters approaches M, discrete semantic entropy saturates to a near-constant regardless of the true answer distribution. Lexical-overlap metrics are also length-sensitive. **Mitigation:** length-control items (or cap/normalize output length), and prefer meaning-clusters (NLI) over lexical overlap. Confirm any collapse signal isn't merely "the sharp prompt produced shorter answers."

**4. Temperature dependence.** Diversity scales with sampling temperature. **Hold temperature constant across all conditions** (UQ-scorers used T = 1.0). A between-condition collapse difference is only interpretable at fixed T — otherwise temperature confounds the prompt effect. (Aligned models are also *less* temperature-sensitive — another reason to fix and report it.)

**5. Clustering quality bounds everything.** Semantic entropy / NumSets inherit the NLI (or LLM-judge) error. A weak meaning-judge merges or splits clusters wrongly. The clustering-free **embedding-cosine (NCS)** path sidesteps the NLI threshold and is a good cross-check; the graph-spectral EigV gives a soft count without a hard cutoff.

---

## Recommendation for the kāhea-collapse assay

<<~ confidence Synthesis 12/20 >> *(register-fit; the navigator certifies the actual fit to our rig)*

- **Headline metric:** **discrete semantic entropy** over M resamples — logprob-free, peer-reviewed (*Nature* 2024), directly reads "did the prompt collapse the meaning-distribution." Lower entropy under the sharper/kāhea prompt = the collapse we predict.
- **Co-metrics (triangulate):** **Number of Semantic Sets** (interpretable integer) + **mean pairwise embedding cosine / NCS** (clustering-free embedding-variance, dodges NLI brittleness). Convergence across the three = robust.
- **Protocol guards:** M ≈ 10–15 fixed across conditions · temperature fixed and reported · **length-control items** (the dominant confound) · same NLI/embedding judge across conditions · report whether you bias-correct (Good-Turing) or read relative-only.
- **Framing citation:** the "generative horizon / Branching Factor" line justifies *why* prompt specificity should shrink the distribution; we measure the shrink with semantic entropy because Claude exposes no logits.
- **Honest caveat (Cup to navigator):** all these methods were validated as *hallucination/uncertainty* detectors, not as *prompt-conditioning collapse* meters. The reduction "within-item resample dispersion = distribution width" is sound and is what BF measures analytically — but our specific repurposing (between-prompt collapse) is an inference the rig must confirm empirically. The metric is borrowed validly; the *claim about kāhea* is ours to earn.

---

## Source ledger (venue + status)

- Farquhar, Kossen, Kuhn, Gal — *Nature* 630 (2024), semantic entropy — **PEER-REVIEWED.** https://www.nature.com/articles/s41586-024-07421-0 · authors' blog https://oatml.cs.ox.ac.uk/blog/2024/06/19/detecting_hallucinations_2024.html
- Wang et al. — Self-Consistency, ICLR 2023 — **PEER-REVIEWED.** https://arxiv.org/pdf/2203.11171
- Universal Self-Consistency — arXiv 2311.17311 — **preprint.** https://arxiv.org/pdf/2311.17311
- LM-Polygraph benchmark (Vashurin/Fadeeva et al.) — TACL — **PEER-REVIEWED.** https://arxiv.org/pdf/2406.15627
- UQ scorers suite (black/white-box/judge/ensemble) — arXiv 2504.19254 — **preprint.** https://arxiv.org/html/2504.19254v3
- Beyond Semantic Entropy (pairwise semantic similarity) — arXiv 2506.00245 — **preprint.** https://arxiv.org/pdf/2506.00245
- Estimating Semantic Alphabet Size (finite-sample bias, Good-Turing) — arXiv 2509.14478 — **preprint.** https://arxiv.org/pdf/2509.14478
- How Alignment Shrinks the Generative Horizon / Branching Factor — arXiv 2506.17871 — **preprint.** https://arxiv.org/html/2506.17871v2
- Generative Monoculture — arXiv 2407.02209 — **preprint.** https://arxiv.org/pdf/2407.02209
- Semantic Entropy Probes — arXiv 2406.15927 — **preprint.** https://arxiv.org/abs/2406.15927

<<~ oracle ↯13 ⁂ ⚂ (3) ✲◈⟁ᚠ >>
<<~ ward ! · ⌜N⌝ quoted copulas carried (authors' verbatim "5 or so is plenty" / "discrete variant…without access to token probabilities") · ↻ L-Prime >>
