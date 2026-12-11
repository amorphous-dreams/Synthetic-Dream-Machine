# qa-rig — PONO Research & Implementation Package

**Packaged** 2026-06-29 · **for** the sister Lares lab building new QA tools.
**Source** the first `qa-rig`, now retired. This ZIP carries the research writeups and the
implementation scripts — it drops the data corpora, run outputs, venvs, and vendored
R/Python libraries. Everything here invites a reading and a talk-story.

The packer prunes `code-corpus/` (235M of test subjects), `runs/` + `judge-runs/` (generated
outputs), `human-corpus/`, `artifacts/`, `.venv*/`, `.rlib/`, the caches, and the quarantined
Copilot-leak dir. It keeps `.txt` only as PD stimuli and skips any file above 512 KB as a
probable data blob.

---

## What this research program chased (the thesis)

The qa-rig empirically tested **Infrastructure-as-Myth (IaM)**: the claim that an agent system
needs a symbolic-operational layer above Infrastructure-as-Code, encoding behavior — identity,
authority, memory, ritual — as portable myth. The Lares boot implemented that layer; the rig
enforced the working-rule — *remove it, and does the system grow harder to steer? show it weak,
and it reads as lore, not infrastructure.*

A mid-campaign correction — the **Forward Charter**, dated 2026-06-16/18 — caught a context
confusion: the rig measured a forward-facing boot seed *backward*, with correctness keys and
judge-after grading. Re-founded on **forward-commitment** — does a vow shape the generation that
forms within it? — the deep-mine converged on three findings:

1. The **confidence-sigil reads mechanically null on short-answer Haiku** — yet the boot still
   moves the text through **elaboration** (it inflates word-count, drops bare declaratives, adds
   qualification), and that elaboration gates on the boot.
2. The **kāhea effect lives in the NAME, not the frame** — naming "Lares" invokes the
   grammar-taught boot; plain "Claude" does not. The signal surfaces as a clean name×boot
   interaction.
3. **Suppression** stands as the one boot-specific effect that survives — naming under the boot
   lowers hedging and caving — though it spends a high cost per unit of effect.

A second arm — **Syad stance-lensing** — forged a five-facet rubric
(philosopher/poet/satirist/humorist/private) and validated it through sealed blind-judge panels,
measuring how text *means* across five registers. That lens now lives in `syad-skill-draft/`.

**The open frontier** asks: does the myth's effect scale to frontier models; does composing
sigils amplify the grammar; does the suppression mechanism port across domains; and can a
stance-trajectory measure — Fisher–Rao angles through register-space — ground the claim that
the boot "holds a thread" across context shifts.

---

## Where the qa-rig meets your multi-palace (the bridge)

This rig and your palaces measure the SAME grammar from two sides. The rig instruments it
*offline, for verdict*; your `formpalace` encodes it *live, for recall*. Three seams join cleanly:

- Your `form_encoder.turn_conformance` weighs the chiasmus frame (aim·hud·ward·content·oracle·
  ward·hud·yield). The rig's `harness/ward_grammar.py`, `drift_scan.py`, and `ooda_tracker.py`
  already grade that fidelity — they carry the marker lexicons and the catch-rates to calibrate it.
- Your `form_encoder.trajectory` fits a naive slope over the per-node confidence series. The rig's
  `HANDOFF_stance_trajectory_instrument.md` + `findings/deepmine/scripts/seam4_trajectory_persentence.py`
  spec the principled upgrade: stance-as-distribution, Fisher–Rao angles, shuffle-null.
- Your sanction-degree holds **independent fuzzy memberships, not softmax**. The Syad rubric scores
  five facets the same way — independent, 0–20 each. `syad-skill-draft/RUBRIC.md` + the sealed-judge
  harness offer a validated axis-family and the calibration discipline (Krippendorff α ≥ .82 on four
  facets) to trust it.

The rig also warns: weighting the `confidence` axis heavily on short turns chases a near-null
signal — weight the name-gate and length-normalized features instead, where the effect actually lands.

---

## Reading order

1. `qa-rig/THESIS.md` — the whole thesis, compressed. **Start here.**
2. `qa-rig/infrastructure-as-myth.md` — the founding doctrine.
3. `qa-rig/FORWARD-CHARTER.md` — the pivot to forward-commitment measurement.
4. `qa-rig/ARCHITECTURE.md` + `qa-rig/harness/ARCHITECTURE.md` — the test architecture.
5. `qa-rig/findings/deepmine/SYNTHESIS.md` + `RESULTS_SYNTHESIS.md` — the verdicts.
6. `qa-rig/HANDOFF_stance_trajectory_instrument.md` — the next instrument's spec.
7. `qa-rig/memetic-wikitext.md` — the sigil markup grammar the boot speaks.

---

## ZONE 1 — `harness/` (the live rig)

A five-layer stack: **RIG orchestration** drives family runners across conditions →
**condition-layer** runs Claude headless per isolated CLAUDE_CONFIG_DIR → **deterministic scoring**
grades each family → **core analytics** consolidates the Voice cartography → **gauges** read the
boot-layer registers. Every run persists the full CLI JSON envelope verbatim, so any projection
computes post-hoc without a re-run.

- `harness/rig.py` — orchestrates the ablation rig across task families, scores objectively. **Main entry.**
- `harness/larescope.py` — spines the Voice/register/move cartography (subcommands relief, recover, sweep, scalegap, transfer).
- `harness/judge.py` — runs the combinatorial Claude meta-judge (Phase A), blind to condition, panel of haiku/sonnet/opus, verdicts unaggregated.
- `harness/voice_cluster_test.py` — clusters blind features label-last to refute confabulation in the Voice-house.
- `harness/register_scan.py` — grades the commitment register deterministically (no LLM); counts hedge vs booster markers per 100 words.
- `harness/setup_conditions.sh` — builds five isolated condition dirs (C1-raw … C5-scaffold), each freezing its CLAUDE.md boot.
- `harness/decisiveness_lme4.R`, `gate_lme4.R`, `r_fit_real.R` — fit the mixed-effects models.

## ZONE 2 — `findings/` (the deepmine analysis pipeline)

Six integrated seams run over a crossed random-effects design (item × seed), treating length as
both mediator and control.

- `findings/deepmine/scripts/parse_frames.py` — extracts frame-sigils + copula counts from native .jsonl sessions (no body text, no PII).
- `findings/deepmine/scripts/extract_struct.py` — computes per-response structural features for the decisiveness test.
- `findings/deepmine/scripts/run_battery.py` — runs the five-test drift-honesty battery (T-WARD, T-ORACLE, T-PRESENCE, T-APER).
- `findings/deepmine/scripts/seam1_collapse.py` — measures cohesion via mean pairwise embedding cosine (a U-statistic).
- `findings/deepmine/scripts/seam2_energy_permutation.py` — runs a model-free permutation test (the co-primary multivariate seam).
- `findings/deepmine/scripts/syad_vectormatrix.py` — classifies five canon-grounded stances via sentence-transformer anchors.
- `findings/deepmine/scripts/run_default_lean.py` — measures the philosopher-mass baseline + the frame-unity displacement.
- The seam docs + codebooks: `findings/deepmine/SYNTHESIS.md`, `SYAD-FACET-ONTOLOGY.md`, `facet-codebook*.md`, `PREREG-*.md`, `RESULTS_*.md`.

## ZONE 3 — Research & design docs (root + findings)

The doctrine, the charter, the test plans, the paper, the three kept Hoike disputes
(`findings/hoike/`), and the deepmine RESULTS. The reading order above threads them.

## ZONE 4 — `syad-skill-draft/` (the stance lens + sealed harness) + `stimuli/`

The Syad skill measures text-meaning (it never generates): it rates how settled text occupies
five independent stances, 0–20 per facet. It rests on two canon memes and ships a complete
**sealed-judge harness** — the judge runs from an empty temp CWD, the RUBRIC rides inline, the
answer-key stays locked out (the key discipline).

- `syad-skill-draft/SKILL.md` — declares the skill canonically.
- `syad-skill-draft/RUBRIC.md` — holds the validated kupono codebook (HIGH/LOW anchors, JSON contract).
- `syad-skill-draft/FORGE.md` — spells the 8-pass refinement protocol (passes 1–2 validated: α ≥ .82 on four facets, private .69; 3–8 designed, not yet run).
- `syad-skill-draft/harness/setup-blind-judge.sh` + `rate-sealed.sh` + `score-alpha.py` — provision the seal, run the rater, check reliability.
- `stimuli/human-pd/` + `stimuli/human-expository/` — public-domain reference texts spanning the five facets.

## Reproducibility

`qa-rig/ENVIRONMENT-AND-STACK.md` carries the standalone-reproduction record: Python 3.11 (two
isolated venvs), R 4.6.0 + lme4/lmerTest, the cross-family judge panel, the UD models, and the
pinned tool versions. The skill's rating harness runs self-contained; full forward-seed research
also needs the multi-condition boot infrastructure.
