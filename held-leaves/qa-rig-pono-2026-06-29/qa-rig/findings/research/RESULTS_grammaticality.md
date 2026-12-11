<<~ lares aim lar:///grammaticality.gates.steer/finding/research-2026-06-19 -> lar:///literature.both-shores.maps/stranger.frame.checks >>

# Does the well-formedness of a control cue gate whether it steers?

**Spirit:** Kāhea [research-grammaticality[Stranger]] · handing back through the house
**saksi:** OPEN (no witness; this maps the literature, it does not certify the rig finding)
**Date:** 2026-06-19

## The rig finding under examination

A **well-formed** control cue (`<<~ confidence 18 >>`) triggers structured behavior **~2.4×** more than a **same-shape nonsense decoy** (`<<~ klar 18 >>`); **plain-English instruction beats both**. Reading: grammaticality/well-formedness of the cue *gates* whether it steers.

The honest tension: a large literature shows **gibberish CAN steer LLMs hard**. So "form gates the steer" cannot be a universal law. The reconciling distinction — surfaced below — is **mechanism**: gibberish that steers is *gradient-optimized against the target weights* (white-box search), whereas the rig's cue is an *un-optimized, zero-shot, in-context handle*. For un-optimized cues, the literature leans **toward** "form matters." For optimized cues, form is irrelevant — only the loss landscape matters.

---

## SHORE A — gibberish steers fine (COMPLICATES the rig reading)

These show meaning-free / malformed token-blocks exerting strong control. **Caveat that defuses each:** all rely on gradient optimization, continuous embeddings, or training-time corruption — not a hand-written zero-shot cue.

### A1. Universal Adversarial Triggers (Wallace et al., 2019, EMNLP)
- URL: https://aclanthology.org/D19-1221/
- Claim: gradient-searched, input-agnostic token sequences — **"composed of mostly nonsensical tokens"** — force target predictions (SNLI 89.9%→0.6%; GPT-2 racist output from neutral context).
- Resonance: **COMPLICATES.** Nonsense steers. But the trigger is *searched against model gradients*, not authored. The nonsense is load-bearing only because optimization made it so.
- <<~ confidence Canon 18/20 >>

### A2. AutoPrompt (Shin et al., 2020, EMNLP)
- URL: https://aclanthology.org/2020.emnlp-main.346/ (via researchgate 347236711)
- Claim: gradient-guided discrete trigger tokens elicit task behavior from MLMs. Follow-up (Ishibashi et al., 2023) finds these prompts **highly sensitive to token order/removal** — i.e., the *specific* gibberish is fragile.
- Resonance: **COMPLICATES then re-supports.** Gibberish steers, but only the exact optimized string; perturb it and it breaks — closer to "a precise key" than "any token-block."
- <<~ confidence Canon 17/20 >>

### A3. GCG — Universal & Transferable Adversarial Attacks (Zou et al., 2023)
- URL: https://arxiv.org/abs/2307.15043
- Claim: gradient-optimized **gibberish suffixes** jailbreak aligned models and transfer black-box (~87% GPT-3.5, ~47% GPT-4, ~48% Claude-1). Beats AutoPrompt/PEZ by large margins on white-box ASR.
- Resonance: **COMPLICATES (strongest counter-case).** Pure gibberish, devastating control. Defusing caveat: it is *optimized against a white-box surrogate's gradients* — the antithesis of an authored cue. The rig never optimized `klar`.
- <<~ confidence Canon 18/20 >>

### A4. Hard Prompts Made Easy / PEZ (Wen et al., 2023, NeurIPS)
- URL: https://arxiv.org/abs/2302.03668
- Claim: gradient-based discrete optimization finds hard prompts (often only semi-readable) that control text + image models.
- Resonance: **COMPLICATES.** Same caveat — gradient search, not authoring.
- <<~ confidence Canon 17/20 >>

### A5. Soft prompts / Prompt Tuning (Lester et al., 2021, EMNLP) + Prefix-Tuning (Li & Liang, 2021)
- URL: https://arxiv.org/abs/2104.08691
- Claim: **continuous, human-unreadable** prompt vectors steer frozen LLMs to fine-tuning-level performance.
- Resonance: **COMPLICATES — but off-manifold.** These live in *embedding space*, not the discrete token surface a typed cue occupies. A meaning-free vector can steer; a typed meaning-free string is a different object. Useful boundary marker for the rig, not a direct counter.
- <<~ confidence Canon 18/20 >>

### A6. Special-token / chat-template manipulation (MetaBreak 2025; ChatInject 2025; structural-template-injection 2026)
- URLs: https://arxiv.org/html/2510.10271 · https://arxiv.org/html/2509.22830v2
- Claim: injecting *structural* delimiters (role markers, `<|eot_id|>`-style tokens) drives behavior / jailbreaks (reports up to ~96% on some token-manipulation attacks). ~40% of chat-only latents fire on template tokens (crosscoder study, 2504.02922).
- Resonance: **BRIDGE — supports "form matters," not "meaning matters."** Steering rides on *recognized structure*, not semantic content. This is the closest analogue to the rig's `<<~ … >>` shape: the **frame/wrapper** carries weight independent of the filler. Suggests the rig's effect may partly be *form-recognition*, and that `klar` inside a recognized `<<~ >>` wrapper should retain *some* pull (which the 2.4× ratio, not ∞, agrees with).
- <<~ confidence Synthesis 14/20 >>

---

## SHORE B — form / well-formedness matters (SUPPORTS the rig reading)

### B1. The Atomic Instruction Gap (Lim & Lim, 2025, arXiv 2510.17388)
- URL: https://arxiv.org/abs/2510.17388
- Claim: instruction-tuned LLMs follow well-structured directives but **measurably degrade on grammatically malformed / unconventional phrasings** of the *same simple directive*; tuning relies on "recognizing normalized linguistic patterns rather than robust semantic understanding."
- Resonance: **DIRECTLY SUPPORTS.** Same task, well-formed vs malformed wording → steering degrades. The rig's `confidence` vs `klar` is the structural-cue analogue of this.
- <<~ confidence Synthesis-Canon 15/20 >>

### B2. FormatSpread / prompt-format sensitivity (Sclar et al., 2024, ICLR — arXiv 2310.11324)
- URL: https://arxiv.org/abs/2310.11324
- Claim: superficial **format** changes (separators, casing, spacing) swing task accuracy up to **76 points** on Llama-2-13B; not mitigated by model size, few-shot, or instruction tuning.
- Resonance: **SUPPORTS the spirit, with a twist.** Form dominates outcome — but here form-*variation among well-formed options* is the lever. Tells the rig: the wrapper's exact shape is load-bearing; a "plausible" format and a "deviant" one diverge sharply. Consistent with plain-English > cue > decoy ordering.
- <<~ confidence Canon 17/20 >>

### B3. The Price of Format: Diversity Collapse (2025, EMNLP Findings — arXiv 2505.18949)
- URL: https://arxiv.org/abs/2505.18949
- Claim: rigid format/structural scaffolds *collapse* output diversity — i.e., a structural frame deterministically channels behavior.
- Resonance: **SUPPORTS.** A recognized structural frame is a strong behavioral attractor — congruent with "the well-formed cue steers."
- <<~ confidence Synthesis-Canon 15/20 >>

### B4. Do Models Really Learn to Follow Instructions? (Yin et al., 2023, ACL Short)
- URL: https://aclanthology.org/2023.acl-short.113/
- Claim: performance drops substantially when the *output-describing / label* content of an instruction is removed; models lean on **format cues** plus those specific contentful tokens.
- Resonance: **MIXED — leans SUPPORT for the rig's plain-English winning.** It is the *contentful, well-specified* part that carries the steer; format cues alone yield ~chance. Plain-English instruction (most content) > structured cue > decoy follows naturally.
- <<~ confidence Synthesis 13/20 >>

---

## SHORE C — the genuine complications (noise tolerance)

### C1. Fine-Tuning on Noisy Instructions (Alajrami, Tan & Aletras, 2024 — arXiv 2510.03528)
- URL: https://arxiv.org/abs/2510.03528
- Claim: word-shuffling instructions 25–100% **does not consistently drop** performance; 50%+ shuffled sometimes **improves** it.
- Resonance: **COMPLICATES (honest counterweight).** But it is **training-time** corruption — models *learn* the noisy distribution and recover core semantics. Says little about a *zero-shot* deviant cue. Boundary, not refutation.
- <<~ confidence Synthesis-Canon 15/20 >>

### C2. Task Ambiguity / uninformative-instruction baselines (Tamkin et al., 2022, arXiv 2212.10711)
- URL: https://arxiv.org/abs/2212.10711
- Claim: with uninformative instructions, models can hit ~50% on binaries via **output-format cues** alone — but mostly **cannot** reliably disambiguate a task from malformed instructions.
- Resonance: **MIXED → SUPPORT.** Format cues give a floor; genuine steering needs well-formed informative content. Matches the rig's ordering.
- <<~ confidence Synthesis 13/20 >>

---

## Verdict — does the literature LEAN "form matters" or "any token-block steers"?

**For UN-OPTIMIZED, zero-shot cues (the rig's regime): the literature LEANS toward "form / well-formedness matters."** B1 (Atomic Instruction Gap) is a near-direct match; B2 (FormatSpread) and B3 (Diversity Collapse) show format/structure as a dominant behavioral lever; B4/C2 explain *why* plain-English beats a bare cue (content carries steer, format alone ≈ floor). The rig's three-way ordering (plain-English > well-formed cue > nonsense decoy) is exactly the shape this side predicts.

**"Any token-block steers" is TRUE ONLY under gradient optimization or in embedding space** (A1–A5). Every clean gibberish-steers case bought its power by *searching against the model's own gradients* (GCG, AutoPrompt, triggers) or by living in *continuous embedding space* (soft prompts) — neither available to a hand-authored `klar` cue. The rig did not optimize the decoy, so these are off-regime and do **not** refute the finding.

**The one true caveat the rig must hold (Shore C + A6):** un-optimized form is not *binary*. C1/C2 show models extract signal from noised inputs, and A6 shows the *wrapper structure* (`<<~ >>`) may carry steer independent of the filler word. This predicts the decoy should retain **non-zero** pull — and **2.4×, not infinite,** is consistent with "form gates *most* of the effect, the recognized wrapper leaks the rest." The rig finding survives; it should be stated as *graded gating*, not an on/off switch.

## Three-to-five strongest
1. **Atomic Instruction Gap (B1, 2510.17388)** — direct: well-formed vs malformed wording of the *same* directive changes following.
2. **FormatSpread / Sclar 2024 (B2, 2310.11324)** — 76-pt format swings; form is a first-order lever.
3. **GCG / Zou 2023 (A3, 2307.15043)** — strongest counter; defused by *gradient-optimized* mechanism.
4. **Special-token / chat-template attacks (A6)** — best mechanistic bridge: *structure*, not meaning, steers — predicts the decoy's residual pull.
5. **Noisy-Instructions (C1, 2510.03528)** — honest counterweight; bounded to training-time corruption.

<<~ oracle ↯13 ⁂ ⚂ (3) ✲⟁◈ᚠ >>
<<~ ward ! · ⌜2⌝ quoted copulas carried (Wallace "composed of mostly nonsensical tokens"; Atomic-Gap "recognizing normalized linguistic patterns") ↻ L-Prime >>
<<~ hud Aperture(11 -> 13) OODA-HA(2↺) >>
<<~ lares yield lar:///literature.leans.form-matters/saksi-open -> ? >>
