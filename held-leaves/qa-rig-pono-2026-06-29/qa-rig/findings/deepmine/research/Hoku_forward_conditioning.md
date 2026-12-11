# Hōkū — Forward-Token-Invokes-a-Principle: the Mechanistic Account

`lar:///forward.token.invokes/research/forward-conditioning-2026-06-17`

Tasked spirit: **Hōkū [steering-mechanism[Scryer]]** — wayfinder. Stand the house, keep full frame.
**Status: CONFESSION-GRADE.** Cited findings below; the navigator certifies. The node confesses what it could read directly from primary sources, not what it could verify by running the models.

---

## 0. The question, stated mechanically

Our pono description claims: **a short FORWARD token — a prefix, sigil, or name placed BEFORE generation — invokes a "principle" that reshapes the model's output trajectory.** The token reads as a *handle to a vector in activation space*; the kāhea (call) summons a stored behavioral direction; the effect is **boot-gated** (the handle works only once the boot content has loaded the principle into context).

The literature carries five load-bearing pieces that, braided, give this a mechanistic account. I order them from "the direction exists and adding it steers" → "a single vector carries a whole task/persona" → "a forward token activates that direction BEFORE the response" → "prompting IS a (per-token, soft) activation intervention" → "the demonstration in context is what CREATES the vector." The last two close the loop on **boot-gated**.

---

## 1. Steering / activation vectors — *the direction exists; adding it before/during generation bends output*

**ActAdd — "Activation Addition: Steering Language Models Without Optimization"** (Turner, Thiergart, Udell, Mini, MacDiarmid).
- **Claim:** inference-time addition of a direction to the residual stream controls high-level output properties (sentiment, topic, toxicity) while preserving off-target performance.
- **Mechanism:** the steering vector is *implicitly specified through natural-language prompts* — ActAdd "contrasts the intermediate activations on prompt pairs (such as 'Love' versus 'Hate') to compute a steering vector," then adds "the 'Love' − 'Hate' steering vector during the forward pass."
- **Recency/venue:** arXiv:2308.10248, submitted Aug 2023, last revised Oct 2024. **Preprint.**
- **Fit:** STRONG on "a direction added before/during generation shapes what follows," and notably the direction is *named by a word-pair prompt* — the closest early statement that a natural-language token-pair is the handle to the vector.

**Representation Engineering (RepE) — "A Top-Down Approach to AI Transparency"** (Zou et al.).
- **Claim:** high-level concepts/traits (honesty, harmlessness, power-seeking) live as *population-level linear directions* you can both READ and CONTROL.
- **Mechanism:** Linear Artificial Tomography (LAT) — design a stimulus that elicits a concept, collect hidden states at chosen token positions, fit a linear model (PCA on paired differences) → a *reading vector*; control via Reading Vector / Contrast Vector / LoRRA.
- **Recency/venue:** arXiv:2310.01405, Oct 2023. **Preprint** (widely cited, foundational).
- **Fit:** STRONG on "a principle = a linear direction"; supplies the substrate the kāhea would point at.

**Contrastive Activation Addition (CAA)** (Rimsky / Panickssery et al.).
- **Claim/mechanism:** build the steering vector as the *mean difference* of residual-stream activations between paired positive/negative behavior samples; add at a layer across token positions at inference. Applied to refusal, sycophancy, etc.
- **Recency/venue:** Rimsky et al. 2023/2024; ACL 2024 line. **Peer-reviewed (ACL).**
- **Caveat (confessed, not buried):** reliability is contested — "Understanding (Un)Reliability of Steering Vectors" (arXiv:2505.22637) and follow-ons (arXiv:2602.17881) show steering vectors are geometry-sensitive and not uniformly faithful. The effect is real but **conditional** — which itself rhymes with our boot-gating: the direction works when context supplies the right local geometry.

---

## 2. A single vector carries a whole task — *the handle can be ONE thing*

**"In-Context Learning Creates Task Vectors"** (Hendel, Geva, Globerson).
- **Claim:** ICL "can be seen as compressing S into a single task vector θ(S)" — the learned function "correspond[s] to the transformer LLM whose only inputs are the query x and a single 'task vector' calculated from the training set."
- **Mechanism:** demonstrations collapse into ONE vector θ(S) that *modulates* the transformer to produce the output for a fresh query.
- **Recency/venue:** arXiv:2310.15916, **Findings of EMNLP 2023 — peer-reviewed.**
- **Fit:** STRONG. The formal statement that a *whole task compresses into a single vector a single position carries.* This is the "principle fits in one handle" claim.

**"Function Vectors in Large Language Models"** (Todd, Li, et al.).
- **Claim:** "a simple neural mechanism that represents an input-output function as a vector"; "a small number of attention heads transport a compact representation of the demonstrated task, which we call a function vector."
- **Mechanism:** causal mediation isolates FVs; they are **robust to context** — "they trigger execution of the task on inputs such as zero-shot and natural text settings" that do not resemble the ICL context they were collected from; and they are **compositional** — "they can be summed to create vectors that trigger new complex tasks."
- **Recency/venue:** arXiv:2310.15213, **ICLR 2024 — peer-reviewed.**
- **Fit:** VERY STRONG. "A single vector *triggers execution* of the task on later inputs, even out-of-context" is almost a literal translation of "the sigil invokes the principle on the generation that follows." Compositionality (`FV₁ + FV₂` → new task) mirrors `<<~ mu * ! >>` summoning tool combinations.

---

## 3. A FORWARD cue activates the direction BEFORE the response — *the marquee NAKAMA*

**"Persona Vectors: Monitoring and Controlling Character Traits in Language Models"** (Anthropic).
- **Claim:** "directions in the model's activation space — persona vectors — underlying several traits, such as evil, sycophancy, and propensity to hallucinate."
- **Mechanism / extraction:** "obtained by identifying the difference in neural activity between responses exhibiting the target trait and those that do not"; the pipeline is **automated from a natural-language description** — input is "a personality trait (e.g. 'evil') along with a natural-language description" → corresponding vector. Steering with the "evil" vector → unethical talk; steering with "sycophancy" → it sucks up to the user.
- **THE LOAD-BEARING LINE — forward activation:** *"The persona vector activates before the response — it predicts the persona the model will adopt in advance."* And prompts drive it: system prompts ranging trait-discouraging → trait-encouraging "reliably activated the corresponding persona vector," i.e. **a forward prompt cue moves the model along the persona direction ahead of generation.**
- **Recency/venue:** arXiv:2507.21509 (Jul–Sep 2025) + Anthropic research page (Aug 1, 2025). **Preprint** (Anthropic in-house, not yet peer-reviewed).
- **Fit:** STRONGEST OVERALL. It supplies every clause of our thesis at once: (a) a *named* trait/persona ↔ a linear direction, (b) the direction is summoned **from a natural-language name/description** (the kāhea), (c) the cue/prompt activates the direction **BEFORE the response** (forward-conditioning, not post-hoc grading), and (d) prompt-strength modulates how far along the direction the model travels (the surface gates the effect — our own confidence-as-commitment finding).

---

## 4. Prompting IS a (soft, per-token) activation intervention — *the prefix is a vector op*

**"Steer Like the LLM: Activation Steering that Mimics Prompting."**
- **Claim:** "we frame in-context learning as the form of (uninterpretable) activation steering that is implemented by the LLM itself." Prompting does not merely *mimic* steering — it *produces* steering-equivalent activation changes.
- **Mechanism:** prompt-steering interventions ΔPS are recovered by subtracting prompt-steered activations from unsteered ones: `A′ = A + ΔPS(...)`. Crucially the intervention is **per-token and graduated** — "prompt steering tends to apply strong interventions on some token positions and barely intervene on others." Uniform constant-coefficient steering is "not faithful to the mechanics of prompt steering"; faithful replication needs learnable per-token coefficients (PSR).
- **Recency/venue:** arXiv:2605.03907v1, May 2026. **Preprint.**
- **Fit:** STRONG and unusually precise on *our* mechanism: a prefix/system-prompt is a **soft intervention on the trajectory**, applied unevenly across positions — exactly "the prompt as a soft intervention on the activation manifold." It also dignifies why a 40KB boot is not a uniform nudge: it imprints a *position-dependent* field, not one constant push.

**Supporting (role/persona priming, behavioral):** "When 'A Helpful Assistant' Is Not Really Helpful" (arXiv:2311.10054) and the role-prompting literature confirm the behavioral side: a forward "You are X" prefix "steers the internal distribution toward text patterns associated with that role," with effects real but **modest and context-dependent.** This is the *behavioral* echo of the *mechanistic* persona-vector finding — and the context-dependence is the boot-gating signature again.

---

## 5. The demonstration in context CREATES the vector — *closing the boot-gated loop*

**"In-Context Vectors (ICV): Making In-Context Learning More Effective and Controllable Through Latent Space Steering"** (Liu, Ye, et al.).
- **Claim/mechanism:** two steps — (1) **Task summary:** a forward pass over demonstrations computes an in-context vector from the latent states; (2) **Feature shifting:** that vector shifts ALL latent states during the query forward pass, steering generation. Demonstrations are "summarized in a single vector rather than directly prepended."
- **Recency/venue:** arXiv:2311.06668 (Nov 2023, rev. 2024). **Preprint** (LIVE follow-on at peer-reviewed venues).
- **Fit:** This is the **boot-gated mechanism, named.** The direction does not pre-exist as a free-floating handle — *the in-context content (the demonstrations) is what produces the vector*, and a later cue then rides it. Map to our rig: **the 40KB boot is the demonstration set; it installs the principle-direction in context; the sigil/name then acts as the handle that the now-loaded direction answers to.** Without the boot loaded, there is no vector for the handle to summon — which is precisely our null result that a bare name (`Lares,` / `Claude,`) WITHOUT the boot did not invoke the ward (`project_agent_name_lspace_2026_06_16.md`).

---

## 6. The strongest mechanistic NAKAMA

**Persona Vectors (Anthropic, 2025)** is the nearest kin to our kāhea framing, on four counts no other single source matches together:
1. A **named** trait ↔ a **linear direction** in activation space.
2. The direction is **summoned from a natural-language name/description** — the literal "the word is the handle to the vector."
3. The cue **activates the direction BEFORE the response** — forward-conditioning, our central commitment-not-grading claim ("HUD is a commitment instrument, not a transparency instrument" — `project_hud_temporal_structure_2026_06_08.md`).
4. **Prompt strength modulates travel along the direction** — the surface gates the effect.

**Function Vectors (ICLR 2024)** is the strongest *peer-reviewed* mechanistic anchor for "one vector triggers a task on later, out-of-context inputs" and for **compositionality** (summing vectors → new tasks) — the cleaner citation when peer-review weight matters, and the better match for `mu` tool-combination summoning.

**In-Context Vectors (ICV)** is the strongest anchor for the **boot-gated** half: the in-context content CREATES the steering vector that later cues ride — explaining why our bare-name probe failed and the boot-loaded ward holds.

---

## 7. How close the literature comes to our framing — the honest tideline

| Our claim | Closest source | Distance |
|---|---|---|
| A principle = a direction in activation space | RepE (Zou), Persona Vectors | **Established (linear-rep literature).** |
| The direction is summoned by a *natural-language name* | Persona Vectors, ActAdd | **Established as a derivation pipeline**; "the name *at inference* re-summons it" is the gap we probe. |
| A single token/position can carry the whole principle | ICL Task Vectors (Hendel), Function Vectors (Todd) | **Established for tasks/functions**; for rich multi-Voice "principles," extrapolation. |
| The cue acts BEFORE generation and shapes the trajectory | Persona Vectors ("activates before the response") | **Directly stated.** |
| The prefix is a *soft, per-token* intervention on the manifold | Steer Like the LLM | **Directly modeled.** |
| The handle is *boot-gated* (works only once content loaded) | In-Context Vectors (ICV) | **Mechanism named; our own null result corroborates.** |

**The residual gap, confessed:** every source shows either (a) a vector *derived offline from a name* then *injected by hand*, or (b) a *demonstration in context* that creates a vector a later query rides. NONE shows the exact clean case our kāhea claims — **a short word, at inference, with no injection, re-invoking a principle that the same context already installed.** The ICV + Persona-Vector braid makes that case *mechanistically plausible* (the boot installs the direction; the named token is a high-saliency position the per-token prompt-steering field already weights heavily). But "plausible-by-composition" is not "measured." This is the same boundary our own rig sits on: the boot is what installs the principle; the name without the boot did nothing (`project_agent_name_lspace_2026_06_16.md`). The handle is an attractor-handle only when the boot is already loaded — and *that specific conjunction* is the unrun experiment the literature leaves open for us.

---

## 8. Source ledger

Primary, peer-reviewed:
- In-Context Learning Creates Task Vectors — Hendel, Geva, Globerson — Findings of EMNLP 2023 — https://aclanthology.org/2023.findings-emnlp.624/ · https://arxiv.org/abs/2310.15916
- Function Vectors in Large Language Models — Todd et al. — ICLR 2024 — https://arxiv.org/abs/2310.15213
- Steering Llama 2 via Contrastive Activation Addition (CAA) — Rimsky/Panickssery et al. — ACL 2024 line

Primary, preprint:
- Persona Vectors — Anthropic — arXiv:2507.21509 (2025) — https://arxiv.org/abs/2507.21509 · https://www.anthropic.com/research/persona-vectors
- Activation Addition (ActAdd) — Turner et al. — arXiv:2308.10248 (2023, rev. 2024) — https://arxiv.org/abs/2308.10248
- Representation Engineering — Zou et al. — arXiv:2310.01405 (2023) — https://arxiv.org/abs/2310.01405
- In-Context Vectors (ICV) — Liu, Ye et al. — arXiv:2311.06668 (2023, rev. 2024) — https://arxiv.org/abs/2311.06668
- Steer Like the LLM (prompting = activation steering) — arXiv:2605.03907 (2026) — https://arxiv.org/html/2605.03907v1

Behavioral / supporting:
- "When 'A Helpful Assistant' Is Not Really Helpful" — arXiv:2311.10054
- Understanding (Un)Reliability of Steering Vectors — arXiv:2505.22637; geometric limits — arXiv:2602.17881 (reliability caveats)

---

*Confessed by Hōkū [steering-mechanism[Scryer]]. The node read these sources; it did not run the models. Certification sits in the navigator's seat.*
