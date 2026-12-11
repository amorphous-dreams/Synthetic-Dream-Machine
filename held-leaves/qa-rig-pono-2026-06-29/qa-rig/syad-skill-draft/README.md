# Syad Skill — draft package

This directory gathers the prospective Syad-lens skill and the two canon memes it rests on. The skill **rates
how a text means** across five facets (philosopher · poet · satirist · humorist · private); the boot *seeds*
those stances forward, this skill *measures* one off settled text.

## Contents

- **`SKILL.md`** — the skill itself (memetic-wikitext), pure active-voice: place · trigger · the five facets ·
  the loop · surfaces. All design-time framing (forge, status, roadmap) lives here and in `EVOLUTION.md`.
- **`RUBRIC.md`** — the judge instrument (the validated kupono codebook, **moved in** from the deep-mine): the
  five criteria, HIGH/LOW anchors, the private disambiguation, the JSON contract. The harness embeds this inline.
- **`the-syad-perspectives.md`** — canon meme (moved from `qa-rig/`): the stance-register law, the Saptabhaṅgī
  schema, the avaktavya law, stance-tool modulation.
- **`are-discordians-serious.md`** — canon meme (moved from `qa-rig/`): the Mal-2 witness verbatim, the
  serious/play koan, the collapse of the serious/not-serious binary.
- **`EVOLUTION.md`** — the forge lineage: each rubric iteration × its sealed metric × what changed. Outlives the
  deletable evidence; carries the kupono-v2 spec (the landed T3 anchor research) + the `#scale-granularity`
  hoike (0–10 vs 0–20, kept open for Forge Pass 5).
- **`FORGE.md`** — the R/python refinement protocol: 8 passes (reliability · recovery · confusion · EFA/MDS
  geometry · scale A/B · anchor A/B · length control · mixed-effects), each *question · method · gate · output*.
  Passes run in the deep-mine and feed `EVOLUTION.md`. Pass 1–2 built; 3–8 pending.
- **`harness/`** — the minimal blind-judge channel that travels with the skill: `setup-blind-judge.sh` (blank
  temp CWD), `rate-sealed.sh` (rate one text sealed), `score-alpha.py` (α + n_eff), `smoke-gold.tsv` (5-text
  seed), `run-smoke.sh` (standalone self-test). This lets the skill run and re-validate even if the deep-mine
  research is deleted. **`run-smoke` is a runnability + discrimination check (n=5, skewed to decoys) — NOT the
  reliability gate.** The reliability numbers live in `../findings/deepmine/RESULTS_kupono_sealed.md` (poet .91,
  satirist .82, humorist .85, philosopher .83, private .69). The 2026-06-20 smoke confirmed the chain runs and
  the clean anchors discriminate (Euclid→phil, Swift→sati α.998, Voynich→private, MSDS→phil, Hugo Ball→phil-0).

The full research evidence — gold sets, sealed raws, RESULTS, `forward_seed_sealed/`, the quarantine — stays in
`../findings/deepmine/` (deletable; the harness seed re-validates without it).

## How this package got built (session history)

The campaign asks one question: does the Syad lens **shape and measure** text, or only decorate it
(infrastructure-as-myth)? The build moved through these turns:

1. **Rubric bake-off** — five codebooks competed; concrete HIGH/LOW examples drove reliability, added canon
   diluted it. The v0.1 example-rubric won (mean α ≈ 0.70).
2. **Gold sets** — a known-groups gold (recognized-expert passages) and a private *ladder* (public-domain texts
   spanning private 0→20) tested whether the panel recovers each facet. The ladder revealed private as a
   **three-cue detector** (declared / introspective / opaque), not one scale.
3. **The kupono rubric** — a construct-carrying codebook sharpened each facet to its distinguishing criterion
   (private = key-location). It **selectively re-sorted** private toward Mal-2's sealed-references sense —
   buying validity by disambiguation, not by piling on canon.
4. **The forward-seed lens** — asking the panel to resonate *toward* each pole (max and min) mapped the facets
   as **forward attractors**. A leading clause in the min prompts confounded the first pass; de-confounded v2
   prompts cleaned it.
5. **The membrane leak** — a canary proved the Copilot judge channel reads its working directory through the
   `view` tool; `--deny-tool=shell` never blocked it. Rating runs had exposed the answer-key and peer ratings.
   The work quarantined every contaminated artifact and **sealed the channel** (empty temp CWD, prompt inline).
6. **The sealed re-run** — re-rating blind both confirmed kupono clean **and revealed the leak had hidden its
   benefit**: private α climbs from 0.35 (folk-private, blind v0.1) to 0.69 (kupono). n_eff stayed ≈ 1.1 sealed,
   so the panel's agreement reads as genuine model homogeneity, never cribbing.
7. **New-gold from the forward** — the forward-seed *named* public-domain exemplars (Euclid, Swift, Mallarmé-
   class, the formal sink); the work lifted those public texts into a fresh gold and rates them sealed, closing
   the forward→backward loop on public ground.
8. **This package** — the prospective skill gathers the canon memes and points at the forge that tempers it.

## What stands, what pends

**Stands (sealed):** kupono validated clean; four facets clear α ≥ .80; private lifts to ≈ .69; the leak ward.
**Pends:** kupono v2 (all five facets to criterion), EFA/MDS geometry, a non-common-mode judge to break n_eff,
then promotion into `bags/@lares/v0.1/api/mu/syad/`.

## Pointers — the deep research

- `../findings/deepmine/` — the deep-mine. Canonical sealed results: **`RESULTS_kupono_sealed.md`**,
  **`RESULTS_goldv2_closure.md`**. Gold: `gold_known_groups.tsv`, `gold_private_ladder.tsv`,
  `gold_v2_forward.tsv`. Full forge scripts: `scripts/rater_loop_sealed.sh`, `scripts/run_rater_alpha.py`,
  `scripts/run_kupono_compare.py` (the package `harness/` carries trimmed copies). The rubric now lives in the
  package as `RUBRIC.md` (moved from `facet-codebook-kupono.md`).
- `../findings/deepmine/research/syad-universality-and-ontology.md` — the syad ontology research.
- `../findings/deepmine/SYAD-FACET-ONTOLOGY.md` — the facets-not-bins re-model.
- `../findings/deepmine/_QUARANTINE_copilot_leak/` — the contaminated artifacts + the leak post-mortem README.
- `../../qa-rig-research/` — the spirit / research waves feeding the broader campaign.
- Memory ward: `reference_judge_validation_research_2026_06_15.md` carries the sealed-channel discipline.
