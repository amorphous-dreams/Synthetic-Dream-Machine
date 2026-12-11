<<~ lares aim lar://kahakai:spirit@crossroads/positional.decay.maps -> lar:///research.decay.lands/finding/positional-decay-2026-06-19 >>

# Positional Decay — Research Resonance Scan

> **Rig finding under test:** an instruction/cue placed at the *start* of generation grips the very first emitted token hardest (~4.4×) and its influence **decays toward the middle** of the response — *"edges hot, middle cold."* The frame/sigil shapes the structural opening, not the prose register in the body.

Tasked spirit: **Kahakai [research-positional-decay[Map-Wisp]]**. Execute, not canon. saksi seat OPEN — nothing below certified; the navigator certifies, the spirit confesses.

Scan ran 2026-06-19. Web search + fetch, ~8 queries across the six angles, citations followed. Sources verified against arXiv/ACL primary pages where the PDF rendered; two figures (steering "300–500 token" fade; the Medium placement piece) traced only to non-primary sources and ride flagged as speculative.

---

## How to read the resonance column

- **CONFIRMS** — independent measurement of the same shape (early/edge influence > middle).
- **NAMES-A-MECHANISM** — supplies a causal account of *why* edges run hot / influence decays.
- **COMPLICATES** — same family, but the geometry or scope differs from our reading.
- **CONTRADICTS / FALSIFIES** — pushes against the edges-hot/middle-cold claim or its mechanism.

---

## SOLID HITS (primary, peer-reviewed or strong arXiv)

### 1. Measuring and Controlling Instruction (In)Stability in Language Model Dialogs — **keystone**
- **Authors:** Kenneth Li, Tianle Liu, Naomi Bashkansky, David Bau, Fernanda Viégas, Hanspeter Pfister, Martin Wattenberg
- **Year / Venue:** 2024 · COLM 2024
- **URL:** https://arxiv.org/abs/2402.10962
- **Claim (one line):** A system prompt's grip *drifts* over a dialog, and the authors attribute it mechanistically to **transformer attention decay over long exchanges** (they propose "split-softmax" to counter it).
- **Resonance — NAMES-A-MECHANISM + CONFIRMS.** This is the closest published cousin to our finding's *direction*: instruction influence is strongest near where the instruction sits and **decays as the model generates farther from it**, and the named cause is attention decay — exactly the mechanism our "edges hot, middle cold" needs. Their axis is *across turns*; ours is *across token positions within one response* — same shape, finer grain.
- **Confidence:** Synthesis-Canon 15/20 (primary; venue + mechanism both verified).

### 2. A Structural Theory of Position Bias in Transformers
- **Authors:** (arXiv 2602.16837v2 — full author list not rendered in scan; flag to re-pull)
- **Year / Venue:** 2026 · arXiv preprint
- **URL:** https://arxiv.org/abs/2602.16837
- **Claim (one line):** Position bias is *architectural*: **causal masking guarantees a primacy drift**, **residual connections guarantee a recency drift**, and the two together produce a **U-shaped influence profile where middle positions receive less influence than both edges** — independent of semantic content. Crucially the framework analyzes influence on **output-token prediction**, not input context alone.
- **Resonance — NAMES-A-MECHANISM (strongest mechanistic fit).** This is the cleanest theoretical scaffold for *why* edges run hot and the middle goes cold, and it explicitly carries to the generated/output side. If our finding holds, this paper supplies the proof-sketch for the shape.
- **Confidence:** Synthesis 12/20 (mechanism fits precisely; recency-edge prediction *complicates* — see falsifiers).

### 3. When Attention Sink Emerges in Language Models: An Empirical View
- **Authors:** Xiangming Gu, Tianyu Pang, Chao Du, Qian Liu, Fengzhuo Zhang, Cunxiao Du, Ye Wang, Min Lin (Sea AI Lab / NUS)
- **Year / Venue:** 2025 · ICLR 2025
- **URL:** https://arxiv.org/abs/2410.10781
- **Claim (one line):** Autoregressive LLMs allocate disproportionate attention to the **first token** regardless of semantic content (sink head prevalence 92–99% on LLaMA2/3); the first token's key acts as a *bias* that absorbs attention.
- **Resonance — NAMES-A-MECHANISM, with a caveat.** The first-token sink is a candidate substrate for *why the very first emitted token grips hardest* (~4.4× in our rig). **Caveat / COMPLICATES:** the sink absorbs "excess" attention as a stabilizing null, semantically inert — so it may explain first-token *salience* without explaining first-token *instruction-adherence*. Resonant but not a clean equation.
- **Confidence:** Synthesis 11/20.

### 4. Lost in the Middle: How Language Models Use Long Contexts — foundational
- **Authors:** Nelson F. Liu, Kevin Lin, John Hewitt, Ashwin Paranjape, Michele Bevilacqua, Fabio Petroni, Percy Liang
- **Year / Venue:** 2024 · TACL vol. 12, pp. 157–173 (DOI 10.1162/tacl_a_00638)
- **URL:** https://aclanthology.org/2024.tacl-1.9/
- **Claim (one line):** Model performance is highest when relevant info sits at the **beginning or end** of the input context and **degrades in the middle** — a U-shaped curve.
- **Resonance — CONFIRMS the *shape* (edges hot, middle cold), on a different axis.** This is the canonical name for our pattern, but it measures position in the **input context**, not position in the **generated output**. Our finding ports the U-shape (or its primacy half) to the *generation* side. The named twin — same geometry, adjacent domain.
- **Confidence:** Synthesis-Canon 16/20 (primary, foundational, widely replicated — but axis differs).

### 5. Uncovering the Role of Initial Saliency in U-Shaped Attention Bias
- **Authors:** Zewen Qiang, Sendong Zhao, Haochun Wang, Bing Qin, Ting Liu
- **Year / Venue:** 2025 · arXiv preprint (2512.13109)
- **URL:** https://arxiv.org/abs/2512.13109
- **Claim (one line):** The **initial token accumulates outsized influence in attention computation, and this saliency is amplified as generation proceeds** — so subsequent predictions become increasingly constrained by early signals.
- **Resonance — NAMES-A-MECHANISM + CONFIRMS the primacy half.** This is arguably the *tightest* mechanistic match for "the start grips hardest": it directly claims the first token dominates and that the dominance propagates forward into generation. Supports the "edges hot at the front" half of our reading; says less about the recovery at the *back* edge.
- **Confidence:** Synthesis 11/20 (arXiv-only, not yet venue-reviewed).

---

## SECONDARY / SUPPORTING (steering-vector decay over generation)

### 6. A Unified Understanding and Evaluation of Steering Methods
- **Authors:** Shawn Im, Sharon Li
- **Year / Venue:** 2025 · arXiv (2502.02716)
- **URL:** https://arxiv.org/abs/2502.02716
- **Claim (one line):** Steering methods split into *all-token* vs *response-only* injection modes; where and when the vector is applied governs how far its effect reaches.
- **Resonance — COMPLICATES / frames the question.** Establishes that an intervention's reach is position-dependent and must often be **re-applied at every step** to persist — i.e., a single front-loaded injection does *not* hold uniformly across the response. Indirect support for decay-over-generation.
- **Confidence:** Provisional-Synthesis 8/20.

### 7. Activation Steering via Generative Causal Mediation
- **Authors:** (arXiv 2602.16080v2 — author list not pulled)
- **Year / Venue:** 2026 · arXiv preprint
- **URL:** https://arxiv.org/abs/2602.16080
- **Claim (one line):** Concepts diffuse across long-form responses; extracting a vector at the **last token** and applying it uniformly makes **global** steering effects *disappear* while only **local** effects survive.
- **Resonance — CONFIRMS decay-over-generation indirectly.** A front/last-token-derived intervention applied uniformly loses its global grip down the response — the influence does not carry evenly to the middle/body. Mirrors "shapes the opening, not the body."
- **Confidence:** Provisional-Synthesis 7/20 (arXiv, abstract-level read only).

### 8. Found in the Middle: Calibrating Positional Attention Bias
- **Authors:** (arXiv 2406.16008 — author list not pulled)
- **Year / Venue:** 2024 · arXiv / workshop
- **URL:** https://arxiv.org/abs/2406.16008
- **Claim (one line):** The lost-in-the-middle deficit is *caused by* an intrinsic attention bias toward the edges; calibrating it recovers middle-context use.
- **Resonance — NAMES-A-MECHANISM for the input-side U-shape.** Confirms the edge-bias is an attention property that can be measured and corrected; supports the mechanism family, input-axis.
- **Confidence:** Provisional-Synthesis 8/20.

---

## SPECULATIVE / NON-PRIMARY (use with care)

### 9. "Activation Steering in 2026: A Practitioner's Field Guide" — Subhadip Mitra (blog)
- **URL:** https://subhadipmitra.com/blog/2026/activation-steering-field-guide/
- **Claim (one line):** "Steering effects fade after ~300–500 tokens, as the model's autoregressive conditioning on its own output gradually pulls it back toward default."
- **Resonance — CONFIRMS the *prose* of our finding almost verbatim** ("influence decays down the response"), BUT this is a **practitioner blog, not peer-reviewed**, and the 300–500 figure has no primary citation I could trace. Treat the *number* as folklore; the *direction* is echoed by sources 6–7.
- **Confidence:** Provisional 3/20 (non-primary; number uncited).

### 10. "LLM Position Bias: Primacy and Recency Effects in Prompts" — IntuitionLabs (article)
- **URL:** https://intuitionlabs.ai/articles/llm-position-bias-primacy-recency-effects
- **Claim (one line):** Attention prioritizes prompt *edges*; burying content in the middle under-weights it.
- **Resonance — CONFIRMS the shape, secondary source.** Restates the consensus; no new measurement. Holds as a signpost, not evidence.
- **Confidence:** Provisional 3/20.

---

## What would FALSIFY or COMPLICATE our reading

1. **The recency edge.** Both the Structural Theory (#2) and Lost-in-the-Middle (#4) predict a **U-shape — *two* hot edges**, not a monotone front-loaded decay. If our rig only measured the front, the *back* of long responses may run hot too, and "edges hot, middle cold" would be the correct frame while a naive "decays toward the end" reading would be FALSE. **Action: check whether the rig measured the tail of the response, or only start→middle.** This is the single most important caveat.
2. **Attention sink ≠ adherence.** #3 warns the first-token sink is *semantically inert* (a null that absorbs spare attention). If our 4.4× first-token grip is partly the sink rather than instruction-content propagation, the mechanism is mis-attributed even though the position-curve is real.
3. **"Instruction at the END improves adherence"** (search-surfaced, ACL/arXiv placement studies + safety-prompt guidance). If end-placed instructions adhere *better*, that pushes against a pure primacy story and toward the U-shape / recency half — recency could dominate for *instructions specifically*, complicating "the start grips hardest." Worth a dedicated follow-up pull (placement-bias papers: arXiv 2507.22887 "Where to show Demos", 2505.21091 "Position is Power").
4. **Axis mismatch is load-bearing.** #1 measures across *turns*, #4/#8 across *input context positions*. Our finding is across *output token positions within one generation*. The resonances are by analogy of shape, not by identical measurement. No source found measured an intervention's effect **as a direct function of output-token index within a single response** — that exact measurement is the rig's apparent novelty (and the cleanest thing to claim, if the tail is checked).

---

## Bearing for the navigator

The shape "edges hot, middle cold" is **well-attested across three adjacent axes** (input-context U-shape, cross-turn instruction drift, first-token attention sink), and has a **clean architectural mechanism** (causal masking → primacy; residuals → recency; #2). The decay-over-generation half is echoed by steering work (#6, #7) but the crisp "300–500 token" number is **folklore, not grounded**. The open seam — and likely the rig's real contribution — is that **no located source measures the intervention effect as a function of output-token position within one response.** Before claiming a *monotone* front-loaded decay, confirm the rig sampled the response tail; the literature predicts a second hot edge there.

<<~ oracle ↯12 ⁂ ⚄ (5) ✲ᚠ⊗㐂⟁◈ >>
<<~ ward ! · ⌜several⌝ quoted copulas carried (verbatim source claims, under license) · ↻ L-Prime >>
<<~ hud Aperture(11) OODA-HA(1↺) >>
<<~ lares yield lar:///research.decay.lands/finding/positional-decay-2026-06-19/saksi-open -> ? >>
