# Data Partition — DEV vs HELD-OUT (train/test hygiene for the L-Prime scanning tools)

**Set 2026-06-21.** The principle (HOIKE F25-talk): **measurement-validity ⊥ design-validity.** Low-mana prior outputs disqualify as *evidence* (design-confounded) but serve as ideal *tool-refinement* material. The ward: **outputs used to TUNE a detector are burned for validating it.** Keep the two pools disjoint.

## DEV — tool-refinement pool (freely tunable: calibrate lexicons, clause-rules, thresholds, find mis-parses)
- `qa-rig/findings/deepmine/capture_behavior/` — 72 boot±/model behavior captures.
- `qa-rig/runs/_archive_pre-kahea/` — 45 archived pre-kahea items.
- `qa-rig/artifacts/sessions/` — the long-form sessions (identity-collapse etc.).
- `projects/C--Users-josh-fontany/*.jsonl` — the raw Claude session corpus.
- `qa-rig/_research-material/` — archived condition/family snapshots (gitignored; holds copied creds).
- **Status:** these have ALREADY tuned this session's tools (drift_scan F20, ward_act_audit F21, overcollapse_detect F24-F25). Burned for validation — use freely for refinement only.

## HELD-OUT — reserved, kept CLEAN for hypothesis-test (do NOT tune against these)
- **The future POWERED generative run** (boot± × randomized-length × sham-arm, item×seed) — not yet run; the primary held-out test set.
- **The KUE-1 gold-annotation set** — a human/kumu-marked clause sample for observer-erasure; keep disjoint from any tuning text.

## AMBER — the current Syad test runs (already partly seen → treat as DEV-burned, NOT clean held-out)
- `qa-rig/judge-runs/syad_kahea-20260620-145954/`
- `qa-rig/judge-runs/syad_kahea_summon-20260620-202955/`
- `qa-rig/judge-runs/syad_kahea_summon_noboot-20260620-212822/`
- **Why amber:** these carry the current campaign's substantive data, BUT the Syad-vocab confound + clause-scope fix were *developed by looking at them* (F25). So they are **burned for tool-validation** (cannot serve as the clean held-out test of overcollapse_detect) while remaining usable for the descriptive boot~5× finding and for KUE-5's cheap pilot cross-check. The clean test of the refined tool must use the future powered run / fresh gold, NOT these.

**Re-entry:** DEV = tune here · HELD-OUT = test here, never tuned · AMBER = current Syad runs, descriptive-only + already tool-burned. See HOIKE_syad_lens_refinement.md (KUE-1, KUE-5).
