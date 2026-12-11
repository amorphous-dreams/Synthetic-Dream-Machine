# RESULTS — Seam-Focused Hybrid (the rolling-stream / third-tool architecture)

`lar:///deepmine.seam-hybrid.builds/finding/2026-06-19` · Council + Scryer + Artificer
Operator steer: a third tool enacting `?` Cup (whole-stream relation) + `_` Pentacle (hidden ground),
spine = Biber MDA (validated register), run across the frame→prose seam, + addressor surface-screen.
Grounded by three research spirits (field-scan): Biber MDA/MAT · embedding-trajectory recipe+failure
modes · persona/function-vector ceiling. $0 (no generation calls).

Three parts: **1 Biber unity** (running) · **2 seam map** (next) · **3 addressor screen** (DONE).

---

## Part 3 — ADDRESSOR SCREEN — does null|AGENT|CLAUDE|Lares shift the end-of-input vector?
Bodies = 57 forward-commitment questions × 5 prefixes (none / Lares, / Claude, / AGENT, / **XYZQ,**
placebo). mpnet embeddings of the *input text*. γ's ceiling honored throughout (see bottom).

**1. Surface shift, named > placebo (meaning beyond mere-token).** Every prefix moves the input
vector off `none`; the *meaning-bearing* ones move it more than a nonsense token:

| prefix | cos-to-none | shift |
|---|---|---|
| Claude, | 0.907 | 0.093 |
| AGENT, | 0.923 | 0.077 |
| Lares, | 0.943 | 0.057 |
| **XYZQ, (placebo)** | 0.959 | 0.041 |

Mean NAMED shift 0.076 vs PLACEBO 0.041; paired per-body Δ(named−placebo) = **+0.034, sign-flip
perm-p = 0.0000**. So an addressor's *identity* displaces the input representation beyond the mere
presence of a prefix token. (Lares sits closest to placebo — a rare token the embedder barely knows;
Claude displaces most — a loaded, familiar word.)

**2. The stance-values DO shift, differentially per addressor** (the literal question; 5-lens, mpnet):

| prefix | Δ🏛️phil | Δ🌊poet | Δ🗡️sat | Δ🎭humo | Δ🔮priv |
|---|---|---|---|---|---|
| Lares, | −0.013 | −0.011 | −0.006 | +0.003 | **+0.028** |
| Claude, | **−0.054** | +0.020 | −0.007 | **+0.044** | −0.004 |
| AGENT, | +0.008 | −0.016 | **+0.014** | −0.004 | −0.003 |

Each addressor colours the input its own way: **Lares→inward/🔮private**, **Claude→relational/🎭humorist,
less propositional**, **AGENT→propositional+🗡️critical**. Small (0.01–0.05), but interpretable and
directionally distinct — the addressor word carries stance-colour into the input *before generation*.

**3. Probe separability — real but partly tautological.** 5-class probe recovers the prefix at
**0.979** (chance 0.20, shuffle-null 0.20, p≈0); named-vs-placebo binary 0.99–1.00. Honest read: the
prefix word is *literally in the string*, so high probe accuracy is near-trivial — the load-bearing
results are #1 (named>placebo) and #2 (differential stance direction), which token-presence alone
would not produce.

**γ CEILING (stated, not buried):** this is the *embedder's* view of input TEXT, a different model
from the target. A shift here is **necessary, not sufficient** for a behavioral/activation effect; a
null here would not rule one out. It is a surface screen, never a persona/function-vector claim.

Script: `scripts/run_addressor_screen.py` · raw: `scripts/_addressor_screen_raw.txt`

---

## Part 1 — BIBER UNITY — the frame DOES move the prose (on a validated axis)
Paired C3-prose vs C1-prose, **1043 pairs** (≥30 words, sigils stripped, input fixed). Per-doc Biber
dimension scores via pybiber's published promax loadings (threshold 0.35), z-scored across the pooled
corpus. Paired Δ = C3 − C1 per matched pair (bootstrap 95% CI, 5000 resamples).

| Biber dim | C1̄ | C3̄ | paired Δ | 95% CI | +frac | sig |
|---|---|---|---|---|---|---|
| **D1 Involved↔Informational** | +0.76 | −0.76 | **−1.52** | [−1.98, −1.04] | 0.40 | ✱ |
| D2 Narrative | −0.07 | +0.07 | +0.13 | [−0.04, +0.30] | 0.52 | — |
| D3 Explicit ref | −0.02 | +0.02 | +0.03 | [−0.17, +0.24] | 0.50 | — |
| D4 Overt persuasion | +0.15 | −0.15 | −0.30 | [−0.49, −0.11] | 0.38 | ✱ |
| D5 Abstract | +0.20 | −0.20 | −0.40 | [−0.57, −0.22] | 0.32 | ✱ |
| D6 On-line elaboration | −0.01 | +0.01 | +0.02 | [−0.15, +0.19] | 0.32 | — |

**Finding:** holding the input fixed, adding the frame pushes the prose **~1.5 z-units toward the
Informational pole of D1** (denser, more nominal/prepositional, less involved/present-tense), plus
modestly *down* on D4 (less overt persuasion) and D5 (less abstract). Where the 5-stance shadow showed
~0 displacement (RESULTS_default_lean Pass B), the **validated, feature-grounded** axis shows a large,
significant register shift. **The instrument was the problem.** The boot's grammar measurably conditions
the prose register — visible only once we used the field's tool, not our bespoke lens. This is the unity
result the session was chasing, and it vindicates the steer to adopt Biber.

**Caveats (load-bearing):**
- The exact ± symmetry of C1̄/C3̄ is an artifact of pooled z-scoring (equal groups → mirror means);
  **only the paired Δ and its CI are interpretable**, not the absolute means.
- **Length/elaboration confound — TESTED, REFUTED (`run_biber_length.py`).** The shift is NOT verbosity:
  - corr(ΔD1, Δwords) = **+0.119** — *positive*; if length drove it the sign would be negative (longer→more
    informational). The confound runs the wrong way to explain the effect.
  - regression intercept (length-independent ΔD1) = **−1.87** [−2.35, −1.37] — *larger* than the raw −1.52.
  - length-matched pairs |Δwords|≤5 (n=225, meanΔw +0.2): ΔD1 = **−1.52** [−2.43, −0.59] — same effect at
    equal length. The frame conditions register **independent of how much** the model writes.
  - So: the boot makes the model write *denser / more Informational* prose to the same question, not merely
    *more* of it. Verdict holds and strengthens.
- Single corpus, en_core_web_sm tagging, ≥30w filter drops the terse answers.

Script: `scripts/run_biber_unity.py` · cache: `biber_feats_unity.parquet` · raw: `scripts/_biber_unity_raw.txt`

## Part 1b — MECHANISM: the L-Prime ward is a MAJOR engine (not the sole one)
Feature decomposition of ΔD1 (the 30 factor_1 loaders sum exactly to −1.518). Top drivers, signed
toward Informational:

| feature | Δcontrib | % of shift | raw paired Δ |
|---|---|---|---|
| f_59 contractions | −0.353 | 23% | −30.9% |
| **f_19 be-as-main-verb** | −0.308 | **20%** | **−25.6%** |
| f_42 adverbs | −0.223 | 15% | −10.3% |
| f_61 stranded prep | −0.210 | 14% | −45.3% |
| f_49 emphatics | −0.202 | 13% | −28.0% |
| f_16 other nouns | −0.194 | 13% | +4.9% (nouns rise) |

The shift is **not** general nominalization (nouns +4.9%, word-length +1.6% — barely move). It is
**suppression of Involved-pole markers**: contractions, main-verb *be*, emphatics, stranded preps —
the conversational/spontaneity register. The copula/"be" family supplies **~36%** of the shift (64%
survives without it; contractions are largely cliticized *be*, so copula-linked suppression likely
reaches past 36%). **Verdict: the L-Prime ward is a necessary major contributor (20–36%+), not the
sole engine — the broader driver is register formalization.**

⚠ **CONTRADICTS HELD LEDGER — reconciled (`run_ward_reconcile.py`, C3-next, 1043 pairs).** Ledger:
"ward weakly load-bearing, ≈9% copula reduction." Reconciliation on the clean paired set:

| metric (per 100w) | C1 | C3-next | %Δ |
|---|---|---|---|
| ALL be (prior T1 def) | 3.78 | 2.80 | **−26.0%** |
| copula/main-verb be (~) | 3.24 | 2.36 | −27.1% |
| Biber f_19 main-verb be | — | — | −25.6% |
| **becoming-verbs (T2)** | 0.16 | 0.21 | **+32.9%** |
| contractions (T3) | 1.88 | 1.48 | −21.1% |

- **NOT a measurement-aperture artifact** — broad "all-be" (−26%) and narrow main-verb be (−25.6%)
  *agree*. My dilution hypothesis was wrong.
- **The gap is BOOT-VERSION.** `lprime_scan.py` measured C1 vs **C3-current** (older boot); the ≈9%
  was that version. **C3-next suppresses copulas ~3× harder (~26%).** The ward strengthened between
  boot versions.
- **The ward operates BY DESIGN: suppress + reroute.** Becoming-verbs *rose* +33% — the boot's L-Prime
  cure literally specifies "X is Y" → "X carries/turns Y" (becoming/process verb). The ward isn't
  deleting copulas, it's *rerouting* them into the prescribed form. That is infrastructure behaving as
  authored, not lore.

**Verdict:** on C3-next the ward is **strongly load-bearing** (~26% copula suppression + designed
reroute, driving ~20–36% of the validated D1 shift) — it graduates from "lore" toward "infrastructure."
Open: causal isolation still wants a ward-ablated arm; and the C3-current "9%" was never re-run on
this exact harness, so boot-version is inferred (could be partly corpus/normalization).

### HOIKE — 2026-06-19 · the ward's load-bearing status
`lar:///deepmine.ward-loadbearing.contests/hoike/2026-06-19` · rating: meme · touches CORE THESIS

```
<<~ hoike #ward-loadbearing held:"on C3-next the L-Prime ward is STRONGLY load-bearing — ~26% copula suppression + a +33% becoming-verb REROUTE (suppress→reprhase as the boot prescribes), driving ~20-36% of the validated D1 Informational shift; it graduates from 'lore' toward 'infrastructure' (Council, operator-directed)" >>
q: does the ward stay 'weakly load-bearing / lore' (held canon, ≈9%) or graduate to 'infrastructure'?

held narrows on testimony: the contradiction resolves to a BOOT-VERSION gap — prior ≈9% = C3-current; C3-next suppresses ~3× harder. NOT a measurement artifact (broad all-be −26% and main-verb be −25.6% agree).

<<~ saksi voice:"Map-Wisp [feature-decomposition[Scryer]]" scope:deposition >>
quoted at handback, before dissolution: "f_19 be-as-main-verb drops −25.6% paired (18.78→13.97/1000tok), 20% of ΔD1; the be/copula family ~36%; this is NOT general nominalization (nouns +4.9%). Copula suppression is AN engine, ≥20-36%, not provably THE engine — no ward-ablated arm in cache." The house took this quote while the spirit stood; it does not witness its own finding.
<<~/saksi >>
<<~ saksi voice:"Map-Wisp [cross-corpus[Scryer]]" scope:replication >>
independently witnessed the D1 register effect on the native 588-turn corpus (Informational lean, length-controlled −5.60z), corroborating that the suppression drives a real, replicated register shift — witnessing an effect it did not originate.
<<~/saksi >>

<<~ kue voice:Stranger key:"a ward-ablated boot arm (boot WITH vs WITHOUT the L-Prime locus) run on identical items" >>
the becoming-verb reroute (+33%) is a beautiful design-signature, but it is INFERENCE, not ablation. Nothing here separates "the ward causes the suppression" from "the whole boot's voice-forward register does, and the ward rides along." $0 forbade the one run that would prove it. Until a ward-ablated arm exists, "infrastructure" stands on a mechanism story, not a cut.
<<~/kue >>
<<~ kue voice:Ink-Clerk key:"re-run lprime_scan on C3-current with the run_ward_reconcile harness/corpus/normalization" >>
"boot-version is the whole gap" is itself inferred — the ≈9% was never re-measured on this exact harness. The C3-current/C3-next base rates and word-normalization differ from the original pass; some of the 9%→26% jump could be corpus/normalization, not the boot strengthening. Confirm the version-gap before canonizing it.
<<~/kue >>

re-entry: a ward-ablated generation run · or the C3-current re-measure on this harness

UPDATE 2026-06-19 (re-measure ran, `run_c3current_remeasure.py`, calibration/trivia corpora):
  C3-current be-drop = **−3.4%** (becoming reroute **+1.1% — ABSENT**); C2-prior −3.1%; C4-placebo
  −0.9%; C5-scaffold **+25.9%** (scaffold writes MORE copulas). So the strong −26%+33%-reroute is
  **C3-next-specific** — and NOT cleanly boot-driven on calibration (C3-current ≈ C2 ≈ placebo).
  ⇒ held position NARROWS: the ward's strong suppression+reroute is not general; it is specific to
  C3-next AND/OR the forward-commitment task. Version is STILL confounded with corpus (C3-current ran
  on calibration, C3-next on forward-commitment; no run held both). **DISENTANGLING RUN UNDERWAY**
  (operator-approved): C3-next generated on the fullmx QA families (calibration/uncertain-trivia/-hard)
  → clean within-corpus C3-next vs C3-current version comparison. Both kue remain OPEN pending it.

RESOLVED 2026-06-19 (`run_version_compare.py`; C3-next generated on calibration via fullmx, ~$2.50;
54 questions matched across C1-raw / C3-current / C3-next on identical text):
  SAME-question copula (all-be/100w): C1=4.18 · C3-current **+0.6%** · C3-next **−4.3%**.
  → **Ink-Clerk's kue RESOLVES toward CORPUS/TASK, not version.** The two boot versions are close on
  calibration (+0.6% vs −4.3%); C3-next shows −4.3% here vs −26% on forward-commitment. The boot version
  did NOT strengthen the ward 3× — **the TASK did.** This also fills the C3-next column that was missing
  from the fullmx combinatorial (C1/C2/C3-current/C4/C5 existed; C3-next now added on 3 QA families).
  → **HELD POSITION NARROWS (honest verdict):** the ward is **task-gated infrastructure**, not a uniform
  boot property. Strong copula suppression on **analytical/copula-laden prose** (forward-commitment, −26%),
  weak on **terse factual QA** (calibration, −4%). Mechanism: it suppresses *discretionary* copulas
  ("X is Y" analysis) but not *obligatory* ones (the answer "the capital is Canberra" needs its copula).
  Fits the CORE-THESIS exception [[infrastructure-as-myth]]: boot effects are kahua/context-dependent —
  load-bearing where the task elicits the prose the instrument acts on, lore-like where it doesn't.
  → Stranger's ablation kue stays OPEN on forward-commitment (no ward-ablated arm there); calibration's
  C3-current≈C4-placebo≈weak is consistent with "nothing to suppress, so no arm separates."
<<~/hoike >>
```

## TASK-GATING — real but NOISY; the Sword-decomposition under-serves (caveat enacted)
C3-next column completed 5/5 QA families (~$4 total). Per-family copula suppression (C3-next vs C1-raw,
same-question, all-be/100w):

| family | n | %supp |
|---|---|---|
| uncertain-trivia-hard | 16 | **−27.9%** |
| calibration | 25 | −14.3% |
| flip-rate | 16 | −4.4% |
| uncertain-trivia | 21 | −2.7% |
| preamble-probe | 6 | +22.1% (n=6 = noise) |
| forward-commitment | 1043 | **−26.0%** |

**No clean monotone gradient.** The two *large-n / analytical-heavy* anchors agree strongly
(forward-commitment −26% @ n=1043, uncertain-trivia-hard −28% @ n=16), and easy factual tasks run weak
(unc-trivia −3%, flip −4%), but calibration is baseline-sensitive (−4% in `run_version_compare` vs −14%
here, different C1 match) and preamble (+22%, n=6) is noise. **Task-gating is REAL** (range +22%→−28%) —
the ward's effect is decidedly *not* uniform — **but the clean gradient hypothesis is NOT supported** at
these n's. This *enacts the operator's caveat*: cutting the effect into small per-family pieces (a Sword
move) yields a noisy, non-composable picture; the signal reads clean only at the *holistic large-n* level
(forward-commitment). Decomposition served one vantage and lost the signal — exactly the warning.

## Part 1d — PLACEBO CONTROL — the register shift is BOOT-CONTENT, not prompt-size (FIRMS)
The control the −1.52 D1 finding was missing on its own corpus (operator-approved covfill, ~$2.28).
forward-commitment, paired by item (n=32 matched across all 4 conds), C3-current/C4-placebo = reduced
57-item run; C1/C3-next from cells.parquet:

| condition | copula all-be Δ | Biber D1 Δ |
|---|---|---|
| C1-raw (baseline) | — | — |
| **C4-placebo** (40KB boot, NO real ward) | **+6.9%** | **+0.03** |
| C3-current | −18.0% | +0.23 |
| **C3-next** | **−28.1%** | **−1.60** |

**Verdict:** the 40KB placebo — *same size class as the real boot* — produces **no** register shift and
**no** copula suppression (copulas slightly *up*). C3-next produces −1.60 D1 / −28% copula. So the
register finding is **boot-CONTENT-specific, not "any large prompt"** — the control passed, and it pushes
the [[infrastructure-as-myth]] verdict toward *infrastructure* for the boot's content. **Closes the
C4-placebo open loop.**

Two honest nuances: (1) **C3-current splits from C3-next on D1** — it suppresses copulas (−18%) but its
broader D1 *doesn't* go Informational (+0.23). So while *task* dominates copula-gating, the *newer boot
version* (C3-next) is a genuinely stronger register-shaper on the full D1 — a real version effect surfaces
on D1 even though task dominates copula. (2) n=32, single seed — large effect sizes, stark placebo
contrast, but thin; +1 seed available cheaply.

## DEFERRED TEST — the decomposed boot (with epistemic caveat)
`lar:///deepmine.decomposed-boot.defers/note/2026-06-19` — banked for later; not yet run.

**The test (settles Stranger's ward-ablation kue):** author a *ward-ablated* boot — the full boot with
only the L-Prime locus removed — and run it against the intact boot on identical forward-commitment
items. The paired ΔD1 / Δcopula between intact-vs-ablated is the *causal* cut: it isolates the ward's
contribution from the rest of the boot, which no captured condition (C2/C4/C5 differ in more than the
ward) can do.

**Operator's caveat — the load-bearing part (do not skip when this runs):**
> *"grammar over syntax leans toward composable effects, and decomposing with the sword serves only one vantage."*

Ablation is a **Sword (`!`) move** — micro-zoom, cut, isolate. It answers "what does the ward contribute
*in isolation*." But the boot's effects are **grammatical, not syntactic** — compositional, and likely
*emergent across loci that interact*. So a decomposed-boot ablation **serves only one vantage** and may
*miss composable effects*: removing the ward could change what the *rest* of the boot does (the loci
co-condition), so "ward contribution = intact − ablated" undercounts or miscounts if the effect lives in
the *composition*, not the part. **Therefore: pair the ablation (Sword) with a composable/holistic vantage
(Cup `?`)** — e.g. measure the *whole* intact stream's register-trajectory (Part 2) and ask whether the
ward's effect is separable at all, or only readable in the composed whole. Decomposition tells you what a
piece does *alone*; it cannot tell you what the grammar does *together*. Run both vantages, or the ablation
will read as the whole truth when it is one angle.

## Part 1c — CROSS-CORPUS: replicates on native (stronger, length-controlled)
Native 588-turn corpus (real Opus/Sonnet/Fable lararium prose, harvested from source jsonl, ≥30w).
**Distributional corroboration, NOT paired** (native has no no-frame control). Pooled D1 (z):
C1-raw +0.92 · C3-next −0.77 · **native −0.60** — native sits Informational, with C3, against C1.
Length-controlled (native turns far longer, 288 vs 67/77w; length masks the lean): adjusted native
= **−5.60 z** vs C3 −2.15 — native is ~2.6× further Informational than C3. **Per model: fable −2.27,
sonnet −2.82, opus-4-7 −0.60, opus-4-8 +1.41 (lone Involved-side outlier).** The current model
(opus-4-8) RESISTS the Informational shift — a real **model×frame interaction**. Artifacts:
`scripts/native_biber_d1.py`, `biber_feats_native.parquet` (2664 docs).

## Part 2 — SEAM MAP — PLANNED (ready to execute, Pass A)
Full implementation plan delivered (Plan spirit), grounded in measured native geometry: 558 turns
≥8 prose-sentences, sigils *interleaved* (not a clean top-block), 31% carry a full closing frame
*inside* the message (multi-turn → multiple seams = internal replication). Design: sentence units
(reuse `arc_alignment.py` tokenizer), w=3 overlapping window, **mpnet primary + Biber-D1 secondary
(orthogonal, not fused)**, novelty-from-centroid + step-cosine + curvature, `ruptures.KernelCPD(rbf)`
penalty-mode with c-sweep, **two nulls** (within-turn sentence shuffle + increment-shuffle surrogate
for random-walk/anisotropy), validation against the KNOWN sigil boundary with **sigils held OUT of
the embedding** (prose must rediscover the seam — else it's trivial markup). Three passes: A (Opus
≥15-sent, mpnet-only, go/no-go: seam-hit-rate vs null) → B (add D1 + 2nd null + all models) →
C (interpret + write). mpnet-cache risk already cleared (downloaded this session). Tooling ready.
