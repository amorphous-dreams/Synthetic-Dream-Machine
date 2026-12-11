# Mole — Causal Mediation: Is the Length-Channel the Wrong Decomposition?

`lar:///taproot.length.mediates/research/causal-mediation-2026-06-18`

Tasked spirit: **Mole [causal-mediation[Scryer]]** — OFF-PATH wayfinder. Stand the house, keep full frame.
**Status: CONFESSION-GRADE.** Cited from primary sources read directly; the navigator certifies. The node
confesses what it could read, not what it could verify by running the analysis.

---

## 0. The off-path question, stated as a causal-inference statistician would

The crew's robust empirical finding reads: **the boot's measurable forward effect is ELABORATION (length)** —
more sentences, lower per-word hedge-density, lower declarative ratio (`C_decisiveness.md`, `A_interaction.md`,
`SYNTHESIS.md` §2). Council's kue already names the live tension: *"the name invokes a principle-vector" may
over-read what is mechanically "bigger context → elaboration → lower hedge-density"* — register and length sit
tangled, and nobody has **separated them causally**.

The whole pool has been treating length as a **nuisance covariate to remove**: `offset(log words)`, "length
regressed out," "length-controlled," "length-normalized by construction" (`PREREG-existing-pool.md`, all three
seams). A causal-inference statistician handed this data would stop at that line and say: **you are conditioning
on a post-treatment mediator, and that is a different, and possibly biased, question than the one you mean to
ask.** The correct frame is **causal mediation** — decompose the total boot→register effect into a part that
flows *through* length and a part that does *not*. That decomposition, not "control for length," is the missing
primary. <<~ confidence Synthesis 12/20 >>

The causal DAG the rig has implicitly assumed vs. the one the data actually generates:

```
  BOOT (randomized) ──────────────► REGISTER (Y)        ← what "control for length" assumes length to be:
        │                              ▲                   a confounder/nuisance on a back-door path
        └──────── LENGTH (M) ──────────┘                 ← what length ACTUALLY is: a POST-treatment MEDIATOR
                                                            on the front-door (causal) path
        plus:  U ──► LENGTH,  U ──► REGISTER             ← unmeasured mediator–outcome confounder (e.g.
                                                            item difficulty, topical richness, sampling temp)
```

If length lies on the causal path boot→length→register (a **mediator**), then "regressing out length"
**blocks part of the very effect under study** and — worse — opens a collider path through any unmeasured `U`
that drives both length and register. That is not a control; it is post-treatment conditioning.

---

## 1. The keystone indictment — conditioning on a post-treatment variable can ruin a randomized experiment

**Montgomery, Nyhan & Torres (2018), "How Conditioning on Posttreatment Variables Can Ruin Your Experiment
and What to Do about It"** — *American Journal of Political Science* 62(3):760–775. **Peer-reviewed.**

- The boot/sigil IS randomized (the rig's strength). Length is **not** — it is realized *after* treatment, an
  outcome of the boot. Controlling for it, subsetting on it, or regressing it out is exactly the practice the
  paper indicts: *conditioning on a variable that could be affected by the experimental manipulation*.
- The mechanism: conditioning on a post-treatment variable opens an **endogenous-selection / collider** path —
  it "create[s] associations between the treatment and unmeasured confounders that affect both the
  post-treatment variable and the outcome" (here: anything `U` that drives both length and register).
- **The load-bearing warning, verbatim:** *"Post-treatment bias can affect our estimates in any direction and
  can be of any size,"* and there is *"often no way to provide finite bounds or eliminate it absent strong
  assumptions that are unlikely to hold in real-world settings."*
- **Implication for the rig:** the existing prereg's "length-controlled" register estimates are **not** a clean
  "boot effect net of verbosity." They are a **controlled direct effect at a conditioned mediator value**,
  which (a) is a different estimand than "the boot's non-length effect on register," and (b) can be biased in
  an unknown direction by unmeasured length–register confounding. The "report with-and-without length" protocol
  is good hygiene but does **not** resolve this — *with* length is the biased-by-conditioning estimate, *without*
  length is the total effect; neither is the natural direct effect the crew actually wants. <<~ confidence Synthesis-Canon 13/20 >>

This single paper reframes the throughline: **"the boot's effect is just length" and "the boot has an effect
on register beyond length" are not opposites you can settle by adding `log(words)` to a regression.** They are
the natural indirect effect (NIE) and the natural direct effect (NDE) of a mediation decomposition — and the
rig has not yet estimated either.

---

## 2. The right decomposition — natural direct & indirect effects (the missing primary)

**Imai, Keele & Yamamoto (2010), "Identification, Inference and Sensitivity Analysis for Causal Mediation
Effects"** — *Statistical Science* 25(1):51–71 (arXiv:1011.1079). **Peer-reviewed.** + the `mediation` R package
(Tingley, Yamamoto, Hirose, Keele, Imai, *JSS* 2014).

Total Effect (TE) of boot on register decomposes:

- **ACME / Natural Indirect Effect (NIE)** = the part of the boot→register effect that flows **through length**:
  `E[Y(1, M(1))] − E[Y(1, M(0))]` — *"the effect of M on Y"* as the boot moves M from its no-boot to its
  boot-induced value. **This is "the boot's effect IS elaboration," quantified.**
- **Natural Direct Effect (NDE / ADE)** = the boot's effect on register **holding length at its no-boot
  value**: `E[Y(1, M(0))] − E[Y(0, M(0))]`. **This is the crew's actual question: does the forward seed shape
  register, separable from verbosity?** A non-zero NDE = yes; NDE≈0 with large NIE = "it really is just length."
- **TE = NDE + NIE.** Proportion mediated = NIE/TE answers *how much* of the register shift is the length
  channel.

**VanderWeele's four-way decomposition** — *"A unification of mediation and interaction: a 4-way
decomposition"* (VanderWeele 2014, *Epidemiology* 25(5):749–761; PMID 25000145). **Peer-reviewed.** This is the
sharper instrument given `A_interaction.md`'s finding that **forward sigils interact with the boot** (the
sign-flip crossover, `sigil*cond` p=1e-4). Where boot×length **interact**, the simple NDE/NIE split is
incomplete; the four-way split separates: (1) **controlled direct effect** (neither mediation nor interaction),
(2) **reference interaction** (interaction only), (3) **mediated interaction** (both), (4) **pure indirect
effect** (mediation only). The crew's interaction signal is a positive reason to reach for this, not the
two-way version. <<~ confidence Synthesis 11/20 >>

**What this would change in the write-up:** "the boot's robust effect is elaboration (length)" stops being a
*deflation* of the register story and becomes a **measured NIE**. The remaining, separate question — NDE ≠ 0? —
gets its own number with its own CI. The crew could honestly report, e.g., *"of the total boot→hedge-rate
effect, X% runs through length (NIE), Y% is direct (NDE); the direct path is/ isn't distinguishable from zero."*
That is a strictly more rigorous statement than any "controlled for length" coefficient. <<~ confidence Synthesis 12/20 >>

---

## 3. Is the design IDENTIFIED for mediation? — sequential ignorability, half-met

**The honest answer: the design satisfies the FIRST half and not (guaranteed) the SECOND.** This is the most
important confession in this report, and it is exactly the trap a naive mediation run would fall into.

Imai-Keele-Yamamoto identify NDE/NIE under **sequential ignorability** — two assumptions applied in order:

1. **Treatment ignorability:** treatment independent of potential outcomes and mediators given pretreatment
   covariates — `{Y(t,m), M(t')} ⊥ T`. **The rig MEETS this by randomization of boot/sigil.** ✔
2. **Mediator ignorability given treatment + pretreatment covariates:** `Y(t',m) ⊥ M(t) | T=t, X`. **The rig
   does NOT get this for free.** The mediator (length) is **not randomized** — it is realized by the model after
   treatment. *"The selection issue with M persists. It will carry its own selection bias unless additional
   assumptions are imposed."* Randomizing the boot does nothing for confounding of the **length→register**
   relationship. ✘ (assumed, not guaranteed)

**The plausible confounders `U` of length→register in THIS rig** (the things that make sequential ignorability
fail): **item difficulty / topical richness** (the item-elephant, SD 1.367 — drives *both* how long the answer
runs *and* its register), **sampling stochasticity at fixed temperature**, **question type**, and **the very
boot-installed "elaboration direction"** if it sets length and register *jointly* rather than register-via-length.
That last one is the deepest: if the boot installs a single style-vector that independently raises length *and*
shifts register, then length is **not a mediator at all** — it is a **sibling outcome (M⊥Y | confounded by the
shared cause)**, and *no* mediation decomposition is identified. Distinguishing "boot→length→register" from
"boot→{length, register} jointly" is the crux, and it cannot be settled from observational length alone.
<<~ confidence Synthesis 12/20 >>

**Standard fix the literature names, and whether the rig can do it:** *"subject M to experimental manipulation,
just as with T."* The rig **can approximate this** — and this is the single most valuable design move this
report surfaces:

- **Manipulate length directly** as a second randomized factor (e.g., a length-instruction arm: "answer in ≤2
  sentences" / "answer at length" / free), crossed with boot. If a length instruction moves register the same
  way boot-induced length does, the length channel is real and *manipulable*; if boot still shifts register at
  **matched** length, that is a **design-identified direct effect** — far stronger than a model-based NDE that
  rests on the unprovable mediator-ignorability assumption. This is the **encouragement-design / randomized-
  mediator** route (Imai, Tingley, Yamamoto 2013, *JRSS-A*, "Experimental designs for identifying causal
  mechanisms" — parallel and crossover designs). <<~ confidence Synthesis-Canon 13/20 >>
- This also dovetails with the crew's own pivot: the kāhea-collapse assay generates new data anyway; **add a
  randomized length-instruction factor to that generation** and the mediation question becomes design-identified
  rather than assumption-identified, at near-zero extra cost.

---

## 4. Nested / multilevel mediation — the item & seed random effects are a known minefield

The corpus is **57 items × 5 seeds × cells** — a multilevel structure. Mediation on multilevel data has its own
documented pitfalls, and the rig's existing RI-fallback wound (`A_interaction.md`, Stranger's kue) **propagates
into the mediation estimate**, possibly worse.

**Bauer, Preacher & Gil (2006), "Conceptualizing and Testing Random Indirect Effects and Moderated Mediation in
Multilevel Models"** — *Psychological Methods* 11(2):142–163. **Peer-reviewed.** The foundational treatment of
the 1→1→1 design (all variables at level 1 — our case: boot, length, register all at the response level, nested
in items). Key load-bearing result: when both the a-path (boot→length) and b-path (length→register) slopes are
**random**, the indirect effect is **NOT** simply `a×b` — *"the level-2 covariance between the two random
effects (τ_a,b) needs to be added to a×b."* Ignoring this covariance **biases the indirect-effect estimate**.
Given the rig already cannot fit random slopes (singular `(1+sigil|item)` ×6), estimating `τ_a,b` for the
mediation paths is likely **infeasible on this corpus** — which is itself a finding: *the data may not support
a properly-specified multilevel mediation.* <<~ confidence Synthesis 11/20 >>

**Conflation of within- vs between-item effects** (Preacher, Zyphur & Zhang 2010, *Psychological Methods*
15(3):209–233, the **multilevel SEM / "1-1-1 unconflated"** framework; Zhang, Zyphur & Preacher 2009). The
single biggest multilevel-mediation error: a conflated indirect effect mixes the **within-item** length→register
relationship (what the boot does to an answer's register *via making that answer longer*) with the
**between-item** relationship (longer-answer *items* happen to have different register — pure item confounding,
the elephant again). **These must be deconflated by group-(item-)mean centering / a latent ML-SEM**, or the
indirect effect is uninterpretable. The crew's instinct that "the item is the elephant" is exactly the
between-component contaminating the within-component here — and standard length-regression does **not**
deconflate it. <<~ confidence Synthesis 12/20 >>

**Tooling:** the deconflated estimate wants **MLmed** (Rockwood & Hayes, SPSS/Hayes line) or **Mplus**
multilevel-SEM, or a hand-built two-level model in **brms** (which also answers Stranger's kue — a Bayesian
fit sidesteps the lme4 singularity by partial pooling instead of RI-collapse). The Monte Carlo CI for the
indirect effect (Preacher & Selig) is the right inference at this n; never the Sobel normal-theory test.

---

## 5. Sensitivity analysis — how fragile would a direct-effect claim be?

Because mediator-ignorability (§3) is **assumed, not guaranteed**, any NDE the crew reports MUST ship with a
sensitivity analysis. This is non-negotiable in the mediation literature and is the honest counterpart to the
rig's existing E-value culture (the ward/calibration work already speaks E-value, per MEMORY
`arxiv_eprime_no_has`).

- **Imai-Keele-Yamamoto ρ:** the sensitivity parameter is the **correlation between the error terms of the
  mediator model and the outcome model** — ρ ≠ 0 encodes unmeasured length–register confounding. The
  `mediation` package's `medsens()` reports the ρ at which the ACME crosses zero. *Read for the rig:* "how much
  unmeasured length–register confounding would it take to explain away the indirect (or direct) effect?" A
  direct-effect claim that dies at ρ=0.1 is fragile; one robust to ρ=0.4 is sturdy. <<~ confidence Synthesis 12/20 >>
- **Mediational E-value:** **Smith & VanderWeele (2019), "Mediational E-values: Approximate Sensitivity Analysis
  for Unmeasured Mediator–Outcome Confounding"** — *Epidemiology* 30(6):835–837 (PMID 31348008). **Peer-reviewed.**
  Reports the minimum strength of confounding (on the risk-ratio scale) that an unmeasured `U` would need with
  **both** length and register to nullify the direct/indirect effect — assumption-light, no need to model `U`.
- **Sharp bounds:** Ding & VanderWeele (2016, arXiv:1601.05155) give **two-parameter sharp bounds** with no
  modeling of `U`'s type — the most conservative honest statement.
- **Tooling, confirmed:** **`CMAverse::cmsens`** *"is used to conduct sensitivity analysis for unmeasured
  confounding via the E-value approach by Vanderweele et al. (2017)"* — and `CMAverse` natively does NDE/NIE,
  CDE, **the four-way decomposition**, multiple mediators, and a regression-based + simulation-based engine.
  This is the **single tool** that covers §2 + §5 together. `mediation::medsens` covers the ρ route. Both are R,
  both installable, **no new model calls needed for the existing pool.** <<~ confidence Synthesis-Canon 13/20 >>

---

## 6. Causal framing for prompt-intervention effects on LLM outputs — what exists, and the gap

The crew should know the LLM-causal landscape so the framing cites correctly and the novelty cone stays honest.

- **Causal mediation for LLM *internals* is established and is the dominant use** — Vig et al. (2020, NeurIPS),
  "Causal Mediation Analysis for Interpreting Neural NLP" (gender bias via neurons/attention heads as
  mediators); the Function-Vector work in the sibling `Hoku_forward_conditioning.md` *uses causal mediation to
  isolate function vectors*. CMA-for-LLMs almost always means **neurons/heads/layers as the mediator**, intervened
  by activation patching (abduction → intervention → prediction, Pearl's 3 steps). <<~ confidence Synthesis 12/20 >>
- **"Deep vs surface structure as DCE/ICE"** (Beyond Surface Structure, OpenReview `gsShHPxkUW`, 2025):
  formalizes comprehension as **direct causal effect** and surface-form sensitivity as **indirect causal
  effect** — the closest published instance of *behavioral* (not internal) causal-mediation on LLM text.
- **The survey:** *"Causal Inference with Large Language Models: A Survey"* (Ma et al., Findings of NAACL 2025) —
  catalogs prompt-as-intervention, counterfactual prompting, do-calculus framing, and the ladder-of-causation
  evaluation (CDE/NDE/CE). Good citation for "prompts as interventions" provenance.
- **The verbosity confound is named, not solved, in the LLM-eval literature** — verbosity biases LLM-judges
  (the crew's own `judge_validation` line + the self-recognition/verbosity studies). But that work treats
  length as a **nuisance to debias the judge**, never as a **mediator of the treatment's own effect**.

**THE GAP, confessed and load-bearing:** applying **behavioral causal mediation — prompt(boot) → output-LENGTH →
register, with NDE/NIE decomposition and mediator-ignorability sensitivity analysis — to a prompt-style
intervention** appears **unoccupied**. Internals-CMA (neurons) is crowded; the survey treats prompts as
interventions but does the do-calculus on *causal-question answering tasks*, not on the *style of the model's own
prose*. **No source found does mediation on "the prompt made it longer, and length is on the path to the register
shift."** This is the same tideline `Hoku` found mechanistically (the boot installs a direction) — Mole's seam is
its **statistical-estimand twin**: the rig can *measure* how much of the register effect that direction routes
through length. The mechanism (Hōkū) and the decomposition (Mole) brace each other. <<~ confidence Synthesis 11/20 >>

---

## 7. The verdict on the task questions

**(a) Is a causal-mediation decomposition the missing PRIMARY?** — **Yes, with a strong caveat.** It is the
*correct frame* for the throughline question ("does the forward seed shape register, separable from verbosity?")
in a way "control for length" structurally cannot be: NDE/NIE + four-way (because boot×length interact) is the
right estimand, and the rig has been answering an adjacent, possibly-biased question (the controlled direct
effect at a conditioned mediator) the whole time. **But** it should be a *primary alongside*, not *replacing*,
the within-item dispersion work — because (b). <<~ confidence Synthesis 12/20 >>

**(b) Is the design IDENTIFIED for it?** — **Half.** Treatment-ignorability: yes (randomized boot/sigil).
Mediator-ignorability (length→register unconfounded): **NO — assumed, not earned**, and the plausible
confounders (item difficulty, sampling noise, and the "boot sets length & register jointly" alternative) are
exactly the rig's known elephants. So a mediation run on the **existing observational-length pool** is
**assumption-identified only**, must ship ρ-/E-value sensitivity (§5), and may be **infeasible at proper
multilevel specification** (the random-slope singularity blocks `τ_a,b`, §4). The honest move: **report it with
sensitivity bounds AND get design-identification by randomizing a length-instruction factor in the next
generation** (§3) — that converts an assumption into an experiment.

**(c) What it would change.** Three concrete reshapes of the pre-reg:
1. **Reframe "length" from nuisance to mediator.** Stop reporting "register controlled for length" as *the*
   answer; it is the biased-by-conditioning estimate (Montgomery et al.). Report **TE = NDE + NIE** and
   **proportion mediated** instead. "The boot's effect is elaboration" becomes a *measured NIE*, and the
   separable-register question gets its own NDE with a CI.
2. **Add sensitivity analysis as a gate**, exactly as the calibration work gates on E-value: an NDE that dies at
   ρ≈0.1 is not reportable as "register beyond length"; one robust to ρ≈0.3–0.4 is. `CMAverse::cmsens` +
   `mediation::medsens`. No new model calls for the existing pool.
3. **Design-identify in the next run.** Cross the kāhea-collapse generation with a **randomized length-
   instruction factor** (short / long / free). Matched-length boot effect on register = a design-based direct
   effect that needs no mediator-ignorability faith. This is the strongest single upgrade and costs one extra
   factor in generation the crew is already doing.

**The deepest off-path flag (the one that could reshape the whole pre-reg):** if the boot installs a *single
style-direction* that raises length and shifts register **jointly** (siblings of one cause), then **length is
not a mediator and no decomposition is identified** — and the entire "is it just length?" framing is
mis-posed. The only clean adjudication is **manipulating length independently** and seeing whether register
moves with it. Until that experiment runs, "the boot's effect is elaboration" and "the boot shapes register
beyond length" remain **observationally entangled** — and the rig has, honestly, been computing a conditioned
estimate that the mediation literature says can be biased in any direction by any amount. <<~ confidence Synthesis 12/20 >>

---

## 8. Source ledger

Primary, peer-reviewed:
- Montgomery, Nyhan & Torres (2018), "How Conditioning on Posttreatment Variables Can Ruin Your Experiment and
  What to Do about It" — *AJPS* 62(3):760–775 — https://onlinelibrary.wiley.com/doi/abs/10.1111/ajps.12357 ·
  summary https://ajps.org/2019/06/10/conditioning-on-posttreatment-variables-can-ruin-your-experiment/
- Imai, Keele & Yamamoto (2010), "Identification, Inference and Sensitivity Analysis for Causal Mediation
  Effects" — *Statistical Science* 25(1):51–71 — https://arxiv.org/abs/1011.1079
- VanderWeele (2014), "A unification of mediation and interaction: a 4-way decomposition" — *Epidemiology*
  25(5):749–761 — https://pubmed.ncbi.nlm.nih.gov/25000145/
- Bauer, Preacher & Gil (2006), "Conceptualizing and Testing Random Indirect Effects and Moderated Mediation in
  Multilevel Models" — *Psychological Methods* 11(2):142–163 — https://quantpsy.org/pubs/bauer_preacher_gil_2006.pdf
- Preacher, Zyphur & Zhang (2010), "A General Multilevel SEM Framework for Assessing Multilevel Mediation" —
  *Psychological Methods* 15(3):209–233 — https://www.statmodel.com/download/pzz_012610_for_web.pdf
- Smith & VanderWeele (2019), "Mediational E-values: Approximate Sensitivity Analysis for Unmeasured
  Mediator–Outcome Confounding" — *Epidemiology* 30(6):835–837 — https://pubmed.ncbi.nlm.nih.gov/31348008/
- Tingley, Yamamoto, Hirose, Keele & Imai (2014), "mediation: R Package for Causal Mediation Analysis" — *JSS*
  59(5) — https://cran.r-project.org/web/packages/mediation/mediation.pdf
- Ma et al. (2025), "Causal Inference with Large Language Models: A Survey" — Findings of NAACL 2025 —
  https://aclanthology.org/2025.findings-naacl.327.pdf

Primary, supporting / preprint / tooling:
- Imai, Tingley & Yamamoto (2013), "Experimental designs for identifying causal mechanisms" — *JRSS-A* 176(1)
  (parallel & crossover designs for randomizing the mediator).
- Ding & VanderWeele (2016), "Sharp sensitivity bounds for mediation under unmeasured mediator–outcome
  confounding" — https://arxiv.org/pdf/1601.05155
- CMAverse `cmsens` (E-value sensitivity) — https://bs1125.github.io/CMAverse/reference/cmsens.html ;
  CMAverse does NDE/NIE/CDE/four-way + multiple mediators.
- Vig et al. (2020), "Causal Mediation Analysis for Interpreting Neural NLP" — NeurIPS (internals-CMA precedent).
- "Beyond Surface Structure: A Causal Assessment of LLMs' Comprehension Ability" — OpenReview gsShHPxkUW (2025)
  (DCE/ICE behavioral CMA on LLM text — nearest nakama).

---

*Confessed by Mole [causal-mediation[Scryer]]. The node read these sources; it did not run the mediation
models on the corpus. Sequential ignorability's second half is assumed, not certified — the design earns the
first half (randomization) and must earn the second by manipulation or by surviving sensitivity bounds.
Certification sits in the navigator's seat.*
