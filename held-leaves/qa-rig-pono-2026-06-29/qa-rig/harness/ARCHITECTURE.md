# lares cartography toolchain — architecture (read this first)

The Voice/register/move cartography toolchain, consolidated (F69 YIN pass). Reads as one whole:
**`larescope.py` is the core; everything else is a primitive it imports, a distinct gauge, or a superseded script.**

## CORE — `larescope.py`
One unifying facade, five sections top-to-bottom: **CORPUS → VOICES → LENSES → TOPO → CLI**.
- **library:** `from larescope import collect, labeled_voice_blocks, lens_matrix, relief, marker_recovery, tomato, ward, pca`
- **CLI (the SKILL entry):** `python larescope.py relief --scope ALL --grain measure --lens both` · `python larescope.py recover --lens all`
- It IMPORTS the canonical primitives (does not recopy them) and HOMES the machinery the build-out scripts duplicated
  (provenance-aware `collect` + `SCOPE`, `segment`, `voice_blocks`, the move-proxy + CONN lexicon, a lazy lru-cached
  `styledist_encode`, the TOPO helpers, a uniform `LENS` registry).

## CANONICAL PRIMITIVES (imported by larescope — keep)
- `voice_cluster_test.py` — `features()` (function-word + surface + red-channel feature dict). The feature canon.
- `voices_enact.py` — Voice-house `PROTO`/`ALIAS`, `resolve_role()`, `HEAD` regex, the braided block extractor.
- `register_scan.py` · `overcollapse_detect.py` — register (hedge/boost/copula) + observer-erasure gauges.

## SUPERSEDED by `larescope relief` (archived → `_superseded/`)
- `voice_basins.py`, `voice_basins_aperture.py`, `voice_attractor_map.py` → all were "collect + cluster + #has".
  Equivalent now: `larescope relief [--scope --grain --lens]` (aperture sweep = loop `--grain beat|measure|arc`).

## SHARED-DEP — migrate-then-archive (the remaining increment; NOT done — would break importers)
- `voice_basins_unified.py` (imported by `corpus_panel_lean.py`) and `voice_basins_allsource.py` (imported by
  `voice_tomato`, `voice_authorpanel`, `voice_styledist_provenance`) act as de-facto shared collectors.
  **Migration:** their `collect_all(grain, cap) -> {src: [texts]}` maps to `larescope.collect(grain, scope, cap) ->
  (texts, tags)` (flat + provenance-tags); `vba.feats` ≡ `larescope.lens_interpretable`. Rewrite the importers to the
  larescope API + re-test (the StyleDistance importers are slow to re-test), THEN archive these two. Deferred to avoid
  rushing breakage.

## DISTINCT GAUGES — unique logic NOT yet in larescope (keep; wire to CLI incrementally)
- residualize / α-sweep: `voice_lagrange.py`, `voice_lagrange_sweep.py` — the Lagrange/gravity-well residualization.
- validation: `voice_nested_cv.py` (nested-CV gate) · `voice_calibration_v2.py`, `voice_basins_bothhands.py` (positive control).
- author/cross-model: `voice_authorpanel.py`, `voice_styledist_provenance.py`, `voice_crossmodel.py` (provenance/author panels).
- channels: `voice_move.py` (≈ `larescope recover`), `voice_syad_combine.py`, `voice_probe_dev.py`.
- topology: ToMATo relief — RETIRED into `larescope relief --topo tomato` (F70); `voice_tomato.py` archived → `_superseded/`.
- scale-as-axis: `larescope sweep` (F71 scale-family — relief across beat/measure/arc, persistence-ladder comparison).
- presence/survey: `voice_presence.py` (stage-band gradient), `voice_corpus_survey.py` (per-session survey display).
- panels: `corpus_panel.py`, `corpus_panel_lean.py` (overcollapse C1-raw-vs-boot panel).
- ontology-layer gauges (each measures a boot layer): `drift_scan` · `ooda_tracker` · `lar_uri_analyzer` ·
  `lar_semantic_churn` · `mu_carry` · `syad_stance` · `ward_grammar` · `ward_act_audit`.
- pre-existing rig (not this session): `rig.py`, `judge.py`, `lprime_scan.py`, `bias_matrix.py`, `mine_crosschannel.py`,
  `build_dataframe.py`, `gen_placebo.py`, `analyze_preamble.py`, `combine_lprime.py`.

## MIGRATION STATUS
- [x] core (`larescope.py`) built + proven (recover/relief re-derive F59/F64) + committed (f3f0f39).
- [x] 3 standalone-redundant basin scripts archived.
- [x] architecture mapped (this file).
- [x] ToMATo + hdbscan wired (`relief --topo tomato|hdbscan`, F70/F72) + `voice_tomato` archived. Encode chunked+disk-cached.
- [x] scale-as-axis wired: `sweep` (F71) + `scalegap` (F77 — gap-from-null over the 5 Aperture bands pulse..theme,
      column-permuted null, token-covariate). `segment()` extended to all 5 canonical bands.
- [x] HARDENED gate wired: `recover --nested` (F73 — nested-CV channel selection in-core, `nested_recover`).
- [x] AFFIRMATIVE author-blindness wired: `transfer` (F74 — leave-one-provenance-out basin transfer, conf-ratio + Δll
      generalization vs reg-mix-JS diagnostic; author-blind by PRESENCE, conf-ratio 0.99 both lenses).
- [x] MULTI-MODEL embedding lenses wired: `st_encode(model_key,...)` DRYs styledist + `code` (UniXcoder, F78) + `multi`
      (multilingual-e5, F79); `normalize_hawaiian` (NFC+ʻokina). Within-family only (F75 caveat). `_st_model` caps seq=512.
- [x] CORPUS expanded to 14 provenances (F75): + code-tw5/lua/mudlet, human-poetry/liturgy/hawaiian (the Kumulipo).
      Data dirs `code-corpus/` + `human-corpus/` gitignored; sources in `_CODE_SRC`/`_HUMAN_ADD`.
- [ ] MFDFA arm (the scale-sweep's DEEPER second arm — NOT built): `MFDFA` pkg (LRydin) on inter-delimiter interval
      series per register; shuffle+IAAFT surrogates. Tests the punctuation-LRC mechanism (Drożdż) behind the sigil-crystal.
- [ ] shared-dep importers migrated to `larescope.collect` → archive `voice_basins_unified` + `voice_basins_allsource` (defer: SD-slow).
- [ ] lift the larescope CLI to the `lares` SKILL toolchain (verbs now: relief · recover[--nested] · sweep · scalegap · transfer).

## LIFTS TO
`lares` CLI SKILL: `larescope.py`'s argparse subcommands are the skill's verbs. Each remaining distinct gauge becomes
a subcommand over the same CORPUS/LENSES/TOPO core — one toolchain, one grammar.
