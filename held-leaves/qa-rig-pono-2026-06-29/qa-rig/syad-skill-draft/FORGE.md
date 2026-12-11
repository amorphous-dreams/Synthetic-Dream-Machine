# The Forge — R/python refinement passes

Each pass takes the current rubric + a **sealed** gold rating run, turns one statistical instrument on it, and
emits a verdict that appends to `EVOLUTION.md`. The forge runs in `../findings/deepmine/` (research, deletable);
`EVOLUTION.md` keeps the surviving record. No pass trusts a rating from an unsealed channel.

**Pass shape:** *question · method (tool) · gate · output.* A refinement ships only when its pass clears the gate.

---

## Pass 1 — Reliability · α + n_eff *(built)*
- **question:** do the judges agree per facet, and how many *independent* votes does the panel really carry?
- **method:** Krippendorff α (interval) per facet; n_eff via mean pairwise correlation (Kish). `score-alpha.py`
  / `scripts/run_rater_alpha.py`.
- **gate:** α ≥ .80 reliable · ≥ .667 tentative · below = unusable. Report n_eff beside every α.
- **output:** the α row + n_eff for the iteration.

## Pass 2 — Validity · known-groups recovery *(built)*
- **question:** does each gold text score highest on its expected facet?
- **method:** per-text panel profile, argmax vs expected. `scripts/run_profile.py` + recovery check.
- **gate:** clean exemplars recover argmax-correct; decoys land where the criterion predicts.
- **output:** the recovery table (the closure run is the current instance).

## Pass 3 — Discrimination · confusion matrix *(build: run_confusion.py)*
- **question:** which facet *pairs* bleed into each other (satirist↔humorist, poet↔private)?
- **method:** cross-facet correlation across the rating matrix + a per-pair confusion read on near-tie items.
- **gate:** no off-criterion pair correlates above a set threshold; flag pairs that do for anchor work.
- **output:** the confusable-pair list → drives the contrastive decoy gallery (Pass 6).

## Pass 4 — Geometry · EFA / MDS *(build: run_geometry.py)*
- **question:** do the 5 facets collapse to fewer dimensions? does the formal region load on one factor? does
  private load *with* philosopher or stand apart? (the manifold, held open since the forward-seed.)
- **method:** exploratory factor analysis (`factor_analyzer`) + MDS (`sklearn.manifold.MDS`) on the
  text×facet matrix; inspect factor count, loadings, the 2-D map.
- **gate:** a stable, interpretable factor structure across two sealed runs.
- **output:** the factor solution — settles facets-as-axes vs facets-as-manifold.

## Pass 5 — Scale A/B · 0–10 ×2 vs 0–20 *(build: rubric variants + Pass 1)*
- **question:** does 0–10 ×2 beat boot-native 0–20 on α, or is the gap negligible? (resolves `#scale-granularity`.)
- **method:** rate ONE sealed gold under both response scales (same anchors), score α per facet each way.
- **gate:** adopt 0–10 only if it lifts α materially on ≥3 facets; else keep 0–20 (boot-native).
- **output:** the verdict on the scale hoike → EVOLUTION step + hoike close.

## Pass 6 — Anchor A/B · within-facet vs +decoy gallery *(build: rubric variants + Pass 1/3)*
- **question:** does a contrastive cross-facet decoy gallery raise α on the confusable pairs (Pass 3)?
- **method:** two rubric variants — 4 within-facet anchors only, vs +~5 interleaved decoys labeled with full
  5-tuples; score α, focused on the confusable pairs.
- **gate:** adopt the gallery only if α rises on the targeted pairs without dropping elsewhere. "Build it to
  disappoint us" — the gallery is the falsifiable bet (evidence for 5-facet panels stays thin).
- **output:** keep / drop the decoy gallery → EVOLUTION step.

## Pass 7 — Length / verbosity control *(build: run_length_control.py)*
- **question:** do facet scores track text length / verbosity rather than the construct? (methodology warning:
  markers chase difficulty + length.)
- **method:** regress each facet score on token length (mixed model); report length-adjusted effects.
- **gate:** the facet signal survives the length covariate; flag any facet that collapses to length.
- **output:** which facets carry construct signal vs length artifact.

## Pass 8 — Structure · crossed mixed-effects *(build: run_mixed.py)*
- **question:** does a cross-condition claim (rubric vA vs vB, boot vs placebo) hold under proper random
  structure, not flat means? (methodology grounding: item + judge random effects, maximal slopes.)
- **method:** crossed mixed-effects model (`pymer4` / `bambi`), item & judge random; power-sim before adding
  seeds.
- **gate:** the effect survives the maximal model with item-as-random; flat-mean significance never counts.
- **output:** the honest backbone for any "vA beats vB" claim → EVOLUTION step.

---

## Discipline
- Every pass runs on a **sealed** rating run (`harness/`). Every verdict appends to `EVOLUTION.md`.
- Tooling lives in Python/R, never an LLM's prose read of its own scores (no judge grades the geometry).
- **Built:** Pass 1, 2 (+ `run_kupono_compare.py` for selective-resort). **Pending:** Pass 3–8.
- A pass that needs new generation costs sealed judge calls — batch and log what it covers, never silently cap.
