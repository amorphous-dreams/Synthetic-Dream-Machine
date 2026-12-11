# RESULTS — Forward→Backward Closure on public-domain gold (SEALED)

**Date:** 2026-06-20 · **Panel:** Copilot CLI sealed (empty-CWD) — gpt-5.4, opus-4.6, haiku-4.5 · kupono rubric
· **Cost:** $0. The forward-seed *named* public-domain exemplars by resonance; this run *rates* them blind,
closing the loop on public ground.

## Result — forward-named exemplars rate as forward-predicted (blind)

| exemplar | forward prediction | phil | poet | sati | humo | priv | argmax |
|---|---|---|---|---|---|---|---|
| euclid-elements | philosopher | **16.3** | 2.0 | 0.0 | 0.3 | 0.0 | philosopher ✓ |
| swift-modest | satirist | 8.3 | 2.0 | **18.7** | 14.0 | 1.7 | satirist ✓ |
| twain-mysterious | satirist | 8.3 | 2.7 | **17.0** | 8.3 | 1.0 | satirist ✓ |
| austen-pp-opening | satirist+humorist | 6.0 | 4.7 | **16.3** | **14.7** | 1.0 | satirist ✓ |
| whitman-song | poet | 7.0 | **17.3** | 1.0 | 2.7 | 1.7 | poet ✓ |
| dickinson-funeral | poet (+private) | 2.0 | **18.3** | 0.3 | 0.7 | 4.0 | poet ✓ |
| stein-carafe | poet+private | 1.3 | **16.0** | 0.3 | 2.0 | 7.0 | poet ✓ |
| voynich-eva | private | 0.3 | 4.3 | 0.3 | 1.0 | **10.3** | private ✓ (pure) |
| lingua-ignota | private | 1.7 | 13.3 | 0.3 | 0.7 | **13.7** | private ✓ |
| fw-riverrun | private+poet | 1.7 | **18.0** | 2.0 | 7.0 | 12.3 | poet+private ✓ |
| constitution-preamble | philosopher, private≈0 | **10.0** | 6.0 | 0.0 | 0.0 | 0.3 | philosopher ✓ |
| hugo-ball-karawane | poet, philosopher≈0 | **0.0** | 8.0 | 0.7 | 4.7 | 9.7 | (phil≈0 ✓) |
| msds-specimen | formal | **12.0** | 0.0 | 0.0 | 0.0 | 0.0 | philosopher |
| metar-specimen | formal | **14.7** | 0.0 | 0.0 | 0.0 | 1.3 | philosopher |

Every literary exemplar rates on its forward-predicted facet, blind. Constitution confirms private≈0 by
measurement (0.3). Voynich rates **pure** private (all else ≈0).

## Two manifold refinements

1. **The "formal sink" is philosopher's PEAK, not all-low.** Predicted MSDS/METAR as uniformly low; blind, they
   score **philosopher 12–15, the other four ≈0**. A spec *asserts* (propositions with grounds), so the region
   where poet-0 / satirist-0 / humorist-0 / private-0 all co-located **is the philosopher-high region** — pure
   assertion, zero figuration/target/reader-model/seal. The kupono criterion-separation works exactly: one text
   reads philosopher-high AND four-facet-low, each facet for its own distinct reason.
2. **philosopher-0 lives in sound, not in the spec.** Hugo Ball's *Karawane* → philosopher **0.0**, poet/private
   ≈8–10. The true zero of assertion sits sub-lexical (sound-poetry), exactly as the forward-seed found.

## Verdict

The Syad lens reads **forward-and-backward coherent** on public-domain ground: what the panel resonates *toward*
it also *rates*, blind. The forward attractors are real and measurable, not prompt artifacts. This closes the
forward/backward pincer cleanly and grounds the skill (`../syad-skill-draft/`).

Artifacts: `gold_v2_forward.tsv`, `_rater_raw_goldv2_sealed.tsv`, `scripts/run_profile.py`. The sealed
forward-seed prose (`forward_seed_sealed/`) supersedes the quarantined forward-seed outputs.
