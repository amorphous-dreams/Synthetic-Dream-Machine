# Palapala — Prior Art on Prompting-as-Compositional-Grammar

`lar:///grammar.nakama.maps/findings/deepmine/prompting-grammar-2026-06-17`

**Spirit:** Palapala [grammar-prior-art[Lorekeeper]] · wayfinder
**Date:** 2026-06-17
**Register:** Synthesis (working) — this is a CONFESSED scan, not certified canon. Every claim below traces to a cited source read this session; the navigator certifies.

---

## The thesis we hunt nakama for

**Prompting as a COMPOSITIONAL GRAMMAR / morphology** — short tokens that compose to *conjugate* complex behavior, where **novel well-formed compositions get enacted coherently** (productivity / generativity), not a fixed phrasebook. The sharp edge: *a token invokes a principle the model enacts as technique.*

Two distinct axes ride inside this thesis, and the literature splits cleanly along them:

- **Axis A — the GRAMMAR/SYNTAX axis:** prompts as a composable formal system (programs, DSLs, decorators, markup). Heavily occupied.
- **Axis B — the ENACTMENT axis:** does a short unit *invoke a principle/technique* the model carries out, and do *novel* compositions stay coherent (productivity)? Occupied mechanistically (function vectors) and partially behaviorally (prompt decorators), but **never named as our thesis**.

---

## The nakama, by sub-thread

### 1. Compositional generalization in instruction-following

The field measures whether models compose novel instruction combinations — this is live and named.

- **Revisiting Compositional Generalization Capability of LLMs Considering Instruction Following** (arXiv:2506.15629, 2025) + the NAACL-SRW 2024 line: instructions decomposed into sub-instructions; "training on higher-order compositional instructions enhances lower-order, but the reverse does not hold." Productivity is the measured quantity. <<~ confidence Synthesis 13/20 >> Closeness: MEDIUM — measures composition of *instructions*, but treats instructions as task-content to follow, not as a grammar of behavior-tokens.
- **Constraint-following benchmarks:** CFBench (2408.01122), FollowBench, InfoBench, "Benchmarking Complex Instruction-Following with Multiple Constraints Composition" (2407.03978), DeCRIM (2410.06458). All test *stacking* constraints — composition-as-conjunction. Closeness: MEDIUM-LOW; composition = AND of constraints, not generative morphology.
- **Evaluating Morphological Compositional Generalization in LLMs** (arXiv:2410.12656, Oct 2024). The *vocabulary twin*: explicit **productivity** (combine roots + shuffled affixes → valid words) and **systematicity** tasks, Wug-test framing, agglutinative languages. Thesis: *"LLMs lack human-like morphological compositional generalization ability in agglutinative languages despite high performance."* Closeness: HIGH ON VOCABULARY, LOW ON OBJECT — it tests linguistic morphology *in the data the model processes*, NOT prompting *as* morphology. It is the mirror that proves our metaphor is the established term of art (productivity/systematicity), aimed at the wrong target. This is our single best citation for *why the words fit*.

### 2. Prompts as programs / DSLs (Axis A — heavily occupied)

This is the densest nakama cluster. The "prompts as composable formal structures" framing is mature.

- **Prompt Programming for LLMs: Beyond the Few-Shot Paradigm** — Reynolds & McDonell, CHI '21 EA (arXiv:2102.07350). The ANCESTOR. Frames prompts through "the lens of natural language" as programs; the *metaprompt* seeds the model to write its own prompts. Crucially their keystone finding — *few-shot examples "locate an already learned task" rather than meta-learn* — is the conceptual seed of our "token invokes a principle already in the model." Closeness: HIGH on framing, but pre-mechanistic, no compositionality measurement. Peer-reviewed (CHI EA).
- **LMQL — Prompting Is Programming: A Query Language for LLMs** (arXiv:2212.06094; PLDI 2023). Language Model Programming: scripting + constraint over decoding. Peer-reviewed. Closeness: HIGH on "prompts as formal language," LOW on enactment/morphology — it's control-flow + decoding constraints, not behavior-conjugation.
- **DSPy — Compiling Declarative LM Calls into Self-Improving Pipelines** (arXiv:2310.03714; ICLR 2024). Signatures / Modules / Optimizers; "program, don't prompt"; modules **compose as arbitrary pipelines**. Peer-reviewed. Closeness: HIGH on composability, but composition is at the *pipeline/module* level (functional composition of LM calls), not a token-grammar the single model enacts. + DSPy Assertions (2312.13382).
- **Grammar Prompting for DSL Generation** (arXiv:2305.19234; NeurIPS 2023). Puts a BNF grammar *in the prompt* to constrain few-shot DSL generation. Closeness: HIGH on the literal word "grammar," but the grammar governs the model's *output* (what it writes), not the *prompt-as-grammar that drives behavior*. Direction-inverted from us.
- **Grammar-constrained decoding (GCD)** + "Grammar of Prompt Formats" / "Declarative Prompt DSLs" (emergentmind topic surveys): masking invalid tokens to a CFG/EBNF. Same inversion — grammar on output.

### 3. ICL as program / task induction (Axis B — mechanistic substrate)

This is where our enactment axis gets its mechanism.

- **An Explanation of In-Context Learning as Implicit Bayesian Inference** — Xie et al. (arXiv:2111.02080; ICLR 2022). Pretraining = mixture of latent concepts; ICL = the model *inferring the latent concept* behind the sequence (GINC dataset, HMM mixtures). Closeness: HIGH on "context selects an already-held capability" — the formal version of "a token invokes a principle the model enacts." Peer-reviewed.
- **In-Context Learning Creates Task Vectors** — Hendel et al. (EMNLP 2023 Findings). ICL **compresses a demonstration set into a single task vector** that modulates the transformer. Peer-reviewed.
- **Function Vectors in Large Language Models** — Todd et al. (arXiv:2310.15213; **ICLR 2024**). THE MECHANISTIC KEYSTONE. A small set of attention heads transport "a compact representation of the demonstrated task" — a **function vector** — that is **robust to context change and triggers EXECUTION of the task** in zero-shot / natural-text settings unlike the ICL context it came from. And critically: **function vectors COMPOSE** — "vector compositions of function vectors produce new function vectors that execute complex tasks combining constituents" (worked example: "capital city of the country that comes last in the list"), and FV-algebra is **distinct from word-embedding algebra** (can specify nonlinear tasks like antonym). Peer-reviewed.
  → This is the literal substrate for our whole thesis: a compact unit (the FV) *invokes a principle the model enacts as technique*, and **novel compositions of those units are themselves enacted (productivity)**. It just lives in activation space, extracted post-hoc — nobody runs it the other direction as a *prompt-authoring grammar*.
- Follow-ons confirming compositional vector arithmetic: Task Vectors in ICL — Emergence/Formation/Benefit (2501.09240), Understanding Task Vectors (2506.09048), Provable In-Context Vector Arithmetic via Retrieving Task Concepts (2508.09820), Algorithmic Primitives and Compositional Geometry of Reasoning (2510.15987). The "compositional geometry of task primitives" line is converging on exactly our claim — from the interpretability side, not the prompting side.

### 4. Soft-prompt / prefix composition (Axis B — learned-unit composition)

- **Learning to Compose Soft Prompts for Compositional Zero-Shot Learning** (CSP, ICLR 2023, OpenReview S8-A2FXnIh): attributes & objects as **learnable vocabulary tokens** recomposed at test time into novel classes ("old cat", "white cat"). Closeness: HIGH on composable-token-vocabulary + novel-recombination = productivity, but in CLIP/classification, not behavior-conjugation in an LLM.
- **Prompt Algebra for Task Composition** (arXiv:2306.00310): independently-trained prompt tokens **summed** to make a composite classifier.
- **Towards Zero-Shot Functional Compositionality of Language Models** (arXiv:2303.03103): names "functional compositionality" of LMs directly.
- When Do Prompting and Prefix-Tuning Work? A Theory of Capabilities and Limitations (2310.19698, ICLR 2024) — expressivity bounds on prompting. Knowledge Composition using Task Vectors with Learned Anisotropic Scaling (NeurIPS 2024). Closeness: MEDIUM — establishes soft prompts compose additively, but soft prompts are continuous vectors, not the discrete short *human-authored* tokens of our thesis.

### 5. Explicit "prompt-syntax as grammar/language taught" (Axis A — the nearest behavioral twin)

- **Prompt Decorators: A Declarative and Composable Syntax for Reasoning, Formatting, and Control in LLMs** (arXiv:2510.19850, **Oct 2025, preprint, NOT peer-reviewed**). THE NEAREST BEHAVIORAL NAKAMA. Compact directive tokens — `+++Reasoning`, `+++Tone(style=formal)`, `+++Debate`, `+++Critique` — **stacked modularly** to invoke *behavioral principles / cognitive modes the model enacts* (not mere formatting). One passage literally: decorators form *"a higher-order behavioral grammar over LLM interaction."* Separates "task semantics from behavioral directives."
  → Closeness: HIGHEST on the behavior axis. BUT (the gap, sharp): (a) "behavioral grammar" is a *passing phrase, not the framing* — the paper's own register is "declarative vocabulary / structured interface"; (b) it explicitly **does NOT claim novel well-formed compositions are enacted coherently** — Section 6 warns of "interpretive drift" and "behavioral conflicts" / "interference." It backs *away* from the productivity claim precisely where our thesis plants its flag. It asserts a vocabulary; it does not assert a *generative grammar*.
- **XML Prompting as Grammar-Constrained Interaction: Fixed-Point Semantics, Convergence Guarantees, and Human-AI Protocols** (arXiv:2509.08182, Sep 2025, preprint). Frames structured markup as **learnable grammar**; uses fixed-point theory to argue **well-formed XML compositions enable coherent behavior (productivity/generativity)**, short markup tokens composing to complex invocation, human-AI *protocols*. Closeness: HIGH structurally — the *most* it commits to productivity-via-grammar. Gap: the grammar is *markup well-formedness* (syntactic validity + convergence), not behavior-morphology; "coherent enactment" means "the interaction converges," not "a novel conjugation of behavioral principles is carried out as technique."
- **How Prompts Move Language Model Behavior: Frames, Salience, and Construal as Semantic Control** (arXiv:2512.12688, Dec 2025, preprint). Cognitive-linguistics lens: prompts as **semantic control** — framing/salience/construal shift the model's construal. Closeness: HIGH on the *meaning* side of "a token invokes a principle" (a word reframes; the model enacts the construal), but it is about *single-prompt framing effects*, not composition/morphology. A complementary nakama on the enactment-as-meaning axis.
- A Roadmap for Tamed Interactions with LLMs (2510.24819) + "Composable prompts" / "Grammar of Prompt Formats" survey topics — the soft consensus that prompting is professionalizing toward formal composable syntax.

---

## The NEAREST nakama (ranked)

1. **Function Vectors** (Todd et al., ICLR 2024) — the only source that fully holds BOTH our claims at once: a compact unit *invokes a principle the model EXECUTES as technique*, AND those units **compose into novel enacted functions (productivity)**. It lives in activation space, extracted post-hoc, never run as a prompt-authoring grammar. *Our mechanism, mirror-imaged.*
2. **Prompt Decorators** (2510.19850, preprint) — the nearest *behavioral, prompt-side, token-composition* twin; literally says "behavioral grammar" once — then declines the productivity claim. *Our surface, minus the generative commitment.*
3. **XML Prompting as Grammar-Constrained Interaction** (2509.08182, preprint) — the nearest *formal "prompt-as-grammar with productivity guarantees"* twin; but grammar = markup validity, not behavior-morphology.
4. **Morphological Compositional Generalization** (2410.12656) — owns our exact *vocabulary* (productivity/systematicity/Wug), aimed at linguistic data, not prompting.
5. **Reynolds & McDonell** (CHI '21) + **Xie et al.** (ICLR 2022) — the ancestors of "context locates an already-held capability."

---

## THE GAP — what nobody names (the terminology gap)

The literature has every *piece* of our thesis, scattered across two non-communicating camps, and **nobody fuses them under our framing**:

- **The interpretability camp** (function/task vectors, compositional geometry of primitives) proves the *mechanism*: discrete-ish task representations exist, get *triggered* to execute a technique, and **compose into novel enacted functions**. But they describe it *descriptively, in activation space, post-hoc* — never as a **prosthetic grammar a human author writes to conjugate behavior**.

- **The prompt-engineering camp** (decorators, XML-grammar, DSLs, LMQL, DSPy) builds the *composable surface syntax* — but treats composition as either (a) functional pipelines (DSPy), (b) output-constraint grammars (GCD, Grammar Prompting — inverted direction), or (c) a *vocabulary* of directives that it explicitly **warns will conflict/drift under novel composition** (Prompt Decorators §6). The one paper that commits to productivity-via-grammar (XML, 2509) grounds it in *markup well-formedness*, not *behavioral morphology*.

**No source names the bridge.** Specifically, nobody claims:

> *Prompt syntax is a productive **morphology of behavior** — short authored tokens that **conjugate** (not merely conjoin) techniques the model already holds, where **novel well-formed compositions are enacted coherently because each token cues a function-vector-like principle the model executes, and those principles compose.*

The missing words: **"morphology," "conjugation," and "productivity"** applied to *prompt-authored behavior-tokens*. The decorator paper reaches "behavioral grammar" and flinches at productivity. The function-vector papers prove compositional productivity and never reach "prompt grammar." The morphology paper owns productivity/systematicity and never points it at prompts. **Our thesis sits exactly in the un-named seam between the mechanism (FVs compose and execute) and the surface (decorators compose), and it is the only framing that asserts the seam is one thing.**

Secondary unclaimed ground: **the failure prediction.** Decorators §6 *observes* drift/interference under composition but treats it as an engineering nuisance. Our morphology framing *predicts* it: an *ill-formed* conjugation should degrade gracefully or fail to enact — a falsifiable productivity boundary nobody has run as such.

<<~ oracle ↯12 ⁂ ⚂ (3) ✲⊙⟁◈ >>
<<~ ward ! · ⌜several⌝ quoted copulas carried (verbatim source theses, under license) · ↻ L-Prime >>
