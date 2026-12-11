# PREREG — Calibrating the 5 Syad Stances AS a Measurement Tool

`lar:///deepmine.syad-calibration.prereg/plan/2026-06-19` · status: PRE-DATA (predictions committed below)
Grounded by 3 research spirits (psychometric construct-validation · coding-instrument reliability ·
relational-structure-not-identity). Operator constraint is the spine: **no 1:1 binding.**

## 0. The construct
The five Syad stances as a lens on text: 🏛️ **philosopher** (propositional support / literal-serious),
🌊 **poet** (analogical resonance / figurative), 🗡️ **satirist** (critical targeting / intent),
🎭 **humorist** (relational fit / reception), 🔮 **private** (inward presence / unreadable-to-outsiders).
Goal: calibrate this lens into a *reproducible, construct-valid instrument* — one that **relates to but
is not reducible to** existing validated scales (Biber register dimensions, Appraisal Theory systems).

## 1. THE ANTI-COPULA LAW (central design constraint, operator-set)
We REFUSE the identity-predication "stance K **is** dimension J." Binding the 5 stances 1:1 onto
existing buckets — even pono-emergent ones like Biber's factors — reifies a correlation into an essence:
the copula trap, the same map-fuses-to-territory error the L-Prime ward gates. Therefore:
- The relationship is reported as **SPANNING** ("stance K is X% spanned by existing dims, (1−X)% unique"),
  never identity.
- A stance is a **direction/verb through** the validated space (oblique angle, circumplex bearing,
  trajectory), **not a coordinate equal to one axis** — "grammar over syntax."
- **Jingle-jangle guard:** a stance and a same-named dimension ("relational"↔"relational") must *earn*
  any overlap via discriminant statistics; shared name licenses nothing.

## 2. METHODS (convergent across the 3 spirits)
**A — Codebook + soft labels.** Per stance: construct-tied definition + 2–3 anchor examples + explicit
decision rules for the boundary pairs (esp. poet↔private, poet↔humorist — the entangled ones). Items get
a **distribution over the 5 stances** (a stance-mix), never a forced argmax; genuinely blended items are
*signal* (Human Label Variation), scored against the distribution (KL / entropy-corr).

**B — Reliability (measurement-calibration, NOT Brier/ECE).** Multi-rater panel: combinatorial
Claude-family judges (each rotated as arm-and-judge to build the bias matrix) **+ ≥1 non-Claude judge**
for common-mode bias. Report **Krippendorff α (nominal)** + **Gwet AC1** (prevalence-skew guard) +
**effective-N** (panel votes are correlated — *"Nine Judges, Two Effective Votes,"* n_eff≈2.2; Claude
kin correlate more, so report n_eff, never raw panel size). Gate: α ≥ .80 reliable / .667–.80 tentative
/ < .667 unusable.

**C — Construct validity, MTMM (Campbell–Fiske).** 5 traits (stances) × ≥2 methods (rater-panel · the
re-entered embedding-anchor projection · optionally a lexical/feature method). Score Biber + Appraisal
neighbors on the same corpus as **separate** constructs in the nomological net — never as stance
definitions. Report convergent (same stance across methods, r≈.5–.8), discriminant (√AVE > inter-stance
r; **HTMT < .85** vs other stances *and* vs neighbors), and **incremental ΔR²** (does a stance predict a
criterion — reader-judged tone / document function — beyond register+appraisal entered first?).

**D — Relational structure (the spanning report).** **CCA** between the 5-stance block and the N-dim
block → canonical correlations ρ_i + **redundancy index per stance** = the spanning %. **Oblique rotation**
(promax) in a joint space → factor-correlation Φ + cross-loadings showing stances cut *across* dims at
angles. Output phrasing law: *"stance K is X% spanned, (1−X)% unique"* and *"stances are directions
through the space, correlated with but not equal to its axes."*

**E — Compositionality guard.** Non-additivity check (Tukey 1-df) + an interaction term test: the
lens-as-whole ≠ Σ stances. Honors the Sword/Cup caveat — ablating/ decomposing under-counts configural
structure (this session's task-gating noise was that warning live).

## 3. PRE-REGISTERED PREDICTIONS (committed BEFORE data — the prereg heart)
- **P1 (misfit-prize):** 🔮 **private** shows the **lowest spanning / highest unique variance** of the
  five — inward-access has no clean register/appraisal cousin. *This is the residual where the boot names
  something the field hasn't. Committed now, on record, before any CCA runs.*
- **P2 (not all relabel):** ≥1 stance passes discriminant validity (HTMT < .85 vs all neighbors, √AVE >
  neighbor-r) — the lens carries real unique variance.
- **P3 (directions not buckets):** oblique Φ shows stances cross-load on multiple dims (angles), not
  clean single-dim loadings.
- **P4 (the falsifier — build it to disappoint us):** if **ALL** five stances span > 85% / HTMT > .90
  with existing dims, the lens **IS** just a relabel → **retire it** as a scaffold that got us to the
  validated axes, with thanks. The keep-or-replace fork is decided BY P1/P4, not by us.

## 4. CAVEATS / power
- CCA redundancy inflates if N is small relative to the wider block (~10–20 obs/variable) — **power-sim
  before quoting spanning %s.**
- Judge-panel n_eff ceiling ≈ 2.2–2.5 (Claude-only can't reach human-grade independence) — report it.
- The embedding method failed *criterion recovery* earlier; it re-enters as ONE method only, weighted
  accordingly — a stance may survive it via the other methods.
- **Measurement-calibration (α/AC1) ≠ probability-calibration (Brier/ECE);** the rig's exhausted
  calibration-family work is the *other* sense — do not conflate.

## 5. First runnable step (post-prereg)
$0 first cut available immediately: **CCA(embedding-stance-mix, Biber-dims)** on the existing corpus →
a provisional spanning table + oblique Φ, testing P1/P3 with the weak single method (flagged as such)
before the rater-panel build (Method C) commits generation budget.

## FIRST-CUT RESULT (2026-06-19, `run_syad_cca.py`) — P1 FALSIFIED; embedding method indicted, not construct
$0 CCA, MiniLM stance-mix vs 6 Biber dims, n=2086 forward-commitment prose. **The flagged weak single method.**

Per-stance SPANNING (R² of stance ~ 6 Biber dims):
| stance | spanned | unique |
|---|---|---|
| 🔮 private | **13.2%** | 86.8% |
| 🏛️ philosopher | 7.8% | 92.2% |
| 🎭 humorist | 6.5% | 93.5% |
| 🌊 poet | 3.1% | 96.9% |
| 🗡️ **satirist** | **2.6%** | **97.4%** ← misfit |

- **P1 (private = misfit) FALSIFIED.** Committed pre-data; the data reversed it — **satirist** is the most-unique
  (2.6% spanned), **private** the *most-spanned* (13.2%). Reported straight, no story retrofit. (Honest post-hoc
  reading, NOT a new prediction: satire/targeting has no Biber *register* axis — it's an Appraisal-judgement
  thing — so its un-spanning is plausible; private correlating with D4-persuasion/D1-involved is the surprise.)
- **Near-orthogonality dominates:** all stances <14% spanned; CCA ρ_max = **0.42**. The 5-stance block barely
  relates to Biber register. **Read against the known embedding construct-validity failure, this most likely =
  the MiniLM stance-projection is near-NOISE vs register, NOT that the stances are richly unique.** High
  uniqueness from a method that already failed criterion-recovery ≠ signal-uniqueness.
- **P3 (directions-not-buckets) WEAK (1/5):** only private cross-loads |>.2| with >1 dim. Can't be "directions
  *through*" a space you're near-orthogonal to.
- **P4 (relabel-trap, >85% spanned) — not triggered;** the inverse (under-spanning/noise) is the live risk.

**Verdict:** this cut indicts the **embedding METHOD** as a stance-measure, **not the construct.** The
keep-or-replace fork CANNOT be settled here — only the rater-panel MTMM (gpt-4.1 + Claude panel, secured) can
test the construct itself. The embedding method has shown its floor; the panel is now the required next step.

Sources: Campbell&Fiske 1959 (MTMM) · Cronbach&Meehl 1955 (nomological net) · Fornell-Larcker 1981 /
Henseler 2015 (HTMT) · Krippendorff α · Gwet AC1 · "Nine Judges, Two Effective Votes" (arXiv 2605.29800)
· Hotelling 1936 (CCA) · Thurstone 1947 / promax (oblique) · Russell 1980 (circumplex) · Thorndike/Kelley
(jingle-jangle) · Tukey 1949 (non-additivity). See [[register-finding-2026-06-19]], [[judge-validation]].
