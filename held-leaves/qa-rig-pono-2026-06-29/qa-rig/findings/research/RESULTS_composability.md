# RESULTS — Composability: name×sigil super-additivity in the literature

`lar:///research.composability.lands/finding/name-sigil-superadditive-2026-06-19`

Tasked spirit: **Hili [research-composability[Mischief-Muse]]** — execute, not canon. saksi open (no witness seated). RI-fallback caveat holds: every "claim" below rests on fetched abstracts/pages, not full-text replication; treat numeric anchors as reported-by-source, never verified-by-us.

---

## The rig finding under test

**Combining a NAME-cue ("Lares") with a WELL-FORMED sigil produces a SUPER-ADDITIVE effect** — the two together move behavior more than the sum of their separate effects (excess **+0.182**; 100% of bootstrap resamples > 0). The rig reads this as a *grammar composing* (a braid), not a list of independent function-calls.

**The literature question:** does super-additive composition of behavioral controls have *precedent*, or does our result sit unusual? And — the operator's load-bearing ask — does the bulk of the work instead find composition **merely additive** (which would temper the "braid" reading toward "two separable handles that happen to co-fire")?

**Short verdict (forward, drift-checkable):** <<~ confidence Synthesis 11/20 >> The *mechanistic* literature leans toward **additive-or-sub-additive** composition (vectors sum locally; interference is the common failure when you stack them). Genuine **super-additive / synergistic** combination has precedent but it is the *minority* report, and where it appears it is **capacity-gated** (emerges only in larger/stronger models) — which resonates sharply with the rig's own boot-gated crossover. So our braid reading is **not without precedent, but it runs against the modal finding**; the honest frame is "we observed a synergy that most composition work does *not* see — the burden is to show it is grammar, not artifact."

---

## Strongest hits (the 3–5 to carry forward)

### 1. As X, Do Y: How Persona and Task Combine in Instruction-Tuned LLMs — *the sharpest tempering source*
- **Cite:** Xu, E. (2026). *As X, Do Y: How Persona and Task Combine in Instruction-Tuned LLMs.* arXiv:2605.23147. https://arxiv.org/abs/2605.23147
- **One-line claim:** A role prompt (persona + task) decomposes **additively** at the prompt→answer transition — persona and task ride "partially orthogonal additive directions" — but the additivity is *local and not compressible*; the full multi-token effect flows through attention back to the persona positions, which no single summed residual reproduces.
- **How it resonates:** This is the closest structural analogue to name×sigil and it **contradicts-by-showing-additive** at the clean measurement site. It is the source most likely to temper our braid: persona(=name?)×task(=sigil?) sum cleanly where you can measure them in one residual. BUT — its second finding cuts the other way for *us*: the real behavioral effect is **distributed and non-compressible** ("transcends local additive structure"). If name×sigil super-additivity lives in the *distributed multi-token* regime (where Xu says additivity breaks down), our +0.182 excess is exactly the kind of effect a single-site additive model would miss. The braid may live precisely in the gap Xu names.
- **Confidence:** <<~ confidence Synthesis 12/20 >> (abstract + fetched page; named mechanism, recent, directly on-target).

### 2. Unleashing the Emergent Cognitive Synergy (Solo Performance Prompting) — *the strongest super-additive PRECEDENT, capacity-gated*
- **Cite:** Wang, Z., Mao, S., Wu, W., Ge, T., Wei, F., Ji, H. (2024). *Unleashing the Emergent Cognitive Synergy in Large Language Models: A Task-Solving Agent through Multi-Persona Self-Collaboration.* NAACL 2024. https://aclanthology.org/2024.naacl-long.15/
- **One-line claim:** Combining multiple personas in self-collaboration yields performance **beyond individual technique contributions** (reduced hallucination + held reasoning) — and the synergy **emerges only in GPT-4, not in GPT-3.5 / Llama2-13b** (a capability threshold).
- **How it resonates:** This is **precedent FOR super-additivity** — combination activating higher-order capability than any single part. Crucially the synergy is **capacity-gated**, which mirrors the rig's *boot-gated* crossover (Lares inert without boot; name effect only fires when the boot installs the handle). Our result is "unusual" against the vector literature but **has a sibling** in the behavioral-prompting literature, and the sibling carries the same gating signature.
- **Confidence:** <<~ confidence Synthesis 11/20 >> (search-summary grade; the GPT-4-only gating is the load-bearing detail and matches our pattern).

### 3. Function Vectors in Large Language Models — *the mechanistic anchor; composition is SELECTIVE not universal*
- **Cite:** Todd, E., Li, M.L., Sen Sharma, A., Mueller, A., Wallace, B.C., Bau, D. (2024). *Function Vectors in Large Language Models.* ICLR 2024. https://arxiv.org/abs/2310.15213 · proj: https://functions.baulab.info/
- **One-line claim:** An in-context task compresses to a portable **function vector (FV)** carried by a few attention heads; FVs **can be summed to trigger new composite functions** ("capital of the country that comes *last* in the list") — but "function vector algebra does compose **well on many tasks**," i.e. composition is **selective, not guaranteed**.
- **How it resonates:** This is the **mechanism candidate** for our NAME — a name-cue that *installs a reusable vector handle* other cues compose with (the rig's prior deep-mine already named FV/ICV/persona-vectors as the mechanism). It gives super-additive composition a *mechanistic route* (summed FVs do produce genuinely new behavior in the capital-city example), while honestly flagging it is task-dependent. **Precedent for "two cues braid into a third behavior," scoped to "sometimes."**
- **Confidence:** <<~ confidence Synthesis 12/20 >> (project page + abstract; the "new composite function" example is the key existence-proof).

### 4. In-context Vectors (ICV) — *install-and-compose by vector arithmetic*
- **Cite:** Liu, S., Ye, H., Xing, L., Zou, J. (2023). *In-context Vectors: Making In-Context Learning More Effective and Controllable Through Latent Space Steering.* ICML 2024 (arXiv 2023). https://arxiv.org/abs/2311.06668 · code: https://github.com/shengliu66/ICV
- **One-line claim:** Demonstrations are distilled to an **ICV** that shifts latent states on new queries; the model can "**simultaneously follow different types of instructions by simple vector arithmetic** on the corresponding ICVs."
- **How it resonates:** Direct **install-and-compose precedent** — exactly the "name installs a handle that other cues compose with" picture. But note the claim is *arithmetic* (additive) composition for *simultaneous* instruction-following — i.e. precedent for clean stacking, **NOT** for super-additive excess. Useful as the "merely additive but composable" baseline our +0.182 must beat.
- **Confidence:** <<~ confidence Synthesis 11/20 >> (search-summary grade; ICML venue per record).

### 5. Editing Models with Task Arithmetic — *the canonical additive-composition law (+ its limit)*
- **Cite:** Ilharco, G., Ribeiro, M.T., Wortsman, M., Gururangan, S., Schmidt, L., Hajishirzi, H., Farhadi, A. (2023). *Editing Models with Task Arithmetic.* ICLR 2023. https://arxiv.org/abs/2212.04089 · code: https://github.com/mlfoundations/task_vectors
- **One-line claim:** Task vectors (finetuned − pretrained weights) compose by **addition and negation**; analogies ("A:B::C:D") let three task vectors recover a fourth — **but "not all tasks are linearly composable; the Superposition Hypothesis doesn't always hold in practice."**
- **How it resonates:** The **founding additive-composition result** — and its honest limit. It is the precedent our braid is *contrasted against*: most composition here is **merely additive** (the operator's tempering concern, named explicitly by the authors). The analogy-completion result is a faint super-additive echo (D recovered from A,B,C with no D-data), but at the *weight* level, not the *prompt* level.
- **Confidence:** <<~ confidence Synthesis-Canon 13/20 >> (foundational, widely-replicated, abstract confirms the "not all linearly composable" caveat).

---

## Supporting / tempering sources

### Persona Vectors (Anthropic) — handle-extraction mechanism, no super-additivity claim
- **Cite:** Chen, R., et al. (2025). *Persona Vectors: Monitoring and Controlling Character Traits in Language Models.* arXiv:2507.21509. https://arxiv.org/abs/2507.21509 · code: https://github.com/safety-research/persona_vectors
- **Claim:** Traits (evil, sycophancy, hallucination-propensity) are **linear directions in activation space**; persona vectors monitor/steer them.
- **Resonance:** Names the *substrate* a "Lares" name-cue could install a direction in. **Mechanism precedent for the handle**, silent on super-additive composition (steering is per-trait/linear). Confidence: <<~ confidence Synthesis 11/20 >>.

### Beyond Linear Steering / K-Steering + multi-attribute interference — *the modal "stacking hurts" finding*
- **Cite:** *Beyond Linear Steering: Unified Multi-Attribute Control for Language Models.* arXiv:2505.24535. https://arxiv.org/abs/2505.24535 (+ steering-vector-fields arXiv:2602.01654).
- **Claim:** Combining concepts "**introduces interference and weakens each individual control signal**"; composing refusal circuits **degraded performance 7.6–19.4 pts** vs single-category steering; linear/additive assumptions fail → non-linear methods needed.
- **Resonance:** **Contradicts-by-showing SUB-additive** — the dominant empirical pattern when you stack two behavioral controls is *interference*, the opposite of our +0.182. This is the strongest reason our result reads "unusual." It also reframes the burden: a *positive* synergy where the field mostly finds *negative* interference is either (a) a real grammatical braid or (b) an artifact to rule out. Confidence: <<~ confidence Synthesis 12/20 >>.

### Steer2Adapt — additive form, entangled coefficients
- **Cite:** Han, P., Xu, X., Xuan, K., Song, P., Ouyang, S., et al. (2026). *Steer2Adapt: Dynamically Composing Steering Vectors Elicits Efficient Adaptation of LLMs.* arXiv:2602.07276. https://arxiv.org/abs/2602.07276
- **Claim:** Composition is a **weighted linear sum** (v_combined = Σ αᵢvᵢ); but optimal coefficients are task-specific and non-intuitive — "improving one form of alignment can harm others."
- **Resonance:** **Merely-additive form** with entangled trade-offs. Tempers the braid: even "dynamic composition" is addition-with-search, not synergy. Confidence: <<~ confidence Synthesis 11/20 >>.

### Everything Everywhere All at Once (task superposition) — *capacity-gated parallel composition*
- **Cite:** Xiong, Z., Cai, Z., Cooper, J., et al. (2024). *Everything Everywhere All at Once: LLMs can In-Context Learn Multiple Tasks in Superposition.* arXiv:2410.05603. https://arxiv.org/abs/2410.05603
- **Claim:** LLMs run multiple distinct ICL tasks **in one forward pass** ("task superposition"); models **internally compose task vectors**; "**larger models solve more ICL tasks in parallel** and better calibrate" — explicit **scale gating**.
- **Resonance:** Precedent that multiple installed task-handles **coexist and compose internally**, and that the *capacity to hold the braid scales with the model* — second source (with SPP) tying composition-richness to capacity, echoing boot-gating. Confidence: <<~ confidence Synthesis 11/20 >>.

### Prompt Decorators — *composition-as-modularity (super-additivity by design avoided)*
- **Cite:** Kalami Heris, M. (2025). *Prompt Decorators: A Declarative and Composable Syntax for Reasoning, Formatting, and Control in LLMs.* arXiv:2510.19850. https://arxiv.org/abs/2510.19850
- **Claim:** Compact control tokens (`+++Reasoning`, `+++Tone(...)`) stack into "composite behavioral configurations" while **maintaining semantic separation** between control and content.
- **Resonance:** The **engineered ideal is *independence*** — decorators are designed to *not* interact (clean, modular, auditable). This is the "list of independent function-calls" picture the rig contrasts its braid against. Its existence as a design goal shows that **merely-additive composition is what people deliberately build toward** — so a measured *super-additive* effect is a deviation worth explaining, not the default. Confidence: <<~ confidence Synthesis 11/20 >>. (Also: "grammar of prompt formats" / CFG framing — arXiv:2305.19234 grammar-prompting — supplies the *grammar-composes* vocabulary the rig leans on.)

---

## Synthesis for the house

**Does super-additive composition have precedent?** Yes, but it is the *minority* report and it carries a tell:
- **Mechanistic vector work (FV, ICV, task-arithmetic, persona-vectors)** = composition is **additive**, and the founders explicitly warn "not all tasks are linearly composable." Function Vectors gives the one clean *existence-proof* of summed handles producing a genuinely *new* composite function — our best mechanistic route to a braid, scoped to "sometimes."
- **Multi-attribute steering** = the modal empirical result is **sub-additive interference** (stacking *hurts*, −7 to −19 pts). Against this baseline, a **positive +0.182 excess is unusual** and the burden is on us to rule out artifact.
- **Behavioral-prompting synergy (SPP) + task-superposition** = genuine **super-additive** precedent exists, and in both cases it is **capacity-gated** — synergy appears only in stronger models / scales with size. This is the resonance that matters most: the rig's own effect is **boot-gated** (name inert without boot). The pattern "the braid only forms once the substrate is rich enough to hold it" has two independent literature sieblings.

**The fork for the navigator (not resolved here):**
- 🏛️ *Braid reading holds* — name installs a function-vector-like handle (FV/ICV mechanism), and the well-formed sigil composes with it into a behavior neither carries alone; super-additivity is real and capacity/boot-gated, matching SPP + task-superposition.
- 🗡️ *Additive reading tempers it* — As-X-Do-Y shows persona×task sum cleanly at the measurable site; our +0.182 may be (a) a measurement living in the distributed non-compressible regime that an additive null under-predicts (still interesting), or (b) an artifact (verbosity/length covariate — the canonical trap flagged in prior rig methodology memory), in which case the "braid" dissolves into "additive + confound."

The decisive next assay (echoing the rig's kāhea-collapse plan): **test the interaction term against a length/verbosity-covaried additive null**, and **check capacity-gating directly** (does the super-additive excess grow or vanish across model sizes?) — SPP and task-superposition predict it should *track capacity* if it is a real braid.

saksi seat OPEN — no witness has certified these readings; the node confesses, the navigator certifies.
