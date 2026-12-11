# Data Hygiene & Gap-Fill Plan (2026-06-16)

Triggered by the full-verbatim-capture change: `call_claude`/`call_claude_2turn`/`judge_one`/
`bias_matrix.gen` now persist the COMPLETE CLI JSON envelope (`full`) on every call. Prior runs
captured TEXT ONLY (`result` + cost + ok) — the envelope (output_tokens, cache split, ttft_ms,
stop_reason, num_turns, modelUsage) was discarded.

## Q1 — throw away existing data? NO (with a correction)
- The text-only data is VALID for what it measured. Every text-level finding stands: calibration
  null, copula scans, the answer-first/commitment lead, flip-rate, abstention/fork nulls.
- CORRECTION to the framing: the envelope strip was **universal** — EVERY condition lost it, not
  just the Lares/boot ones. So we don't single out boot runs for deletion; the boot/Lares text
  runs are in fact VALID and hold the live lead — we KEEP them and RE-CAPTURE them with full
  envelope, never delete them.
- The envelope GAP is filled by RE-RUNNING (full capture now on), NOT by deletion.

## Q2 — delete un-pono, reorganize, fill the gap

### (a) DELETE — un-pono (buggy / superseded / cruft)
- DONE: 5 empty dry-run stamp-collision dirs + `calibration_captest` (1-item verification).
- PENDING CONFIRM:
  - `calibration_smoke`, `calibration_smoke-030957Z` — first throwaway smokes, superseded.
  - `calibration_full25-031559Z` — OLD norm + the cp1252 encoding bug (cal-010 mojibake source);
    superseded by `calibration_rep2` (fixed norm). The bug is documented in memory; raw not needed.
  (These are the genuinely "un-pono" sets. runs/ is gitignored → local-only deletion, irreversible.)

### (b) KEEP — text-level archive (fixed-norm, signal-bearing)
baselines, c3fresh, rep2, pono ponomatrix, pono rep2, flip pilot, flip strongpush, uncertain
phaseD, uncertain-hard phaseDhard, nameL-{agent,claude,lares}. These remain the text-level record;
re-runs add the envelope, they don't replace the text findings.

### (c) REORGANIZE
- Tag the store: text-only runs → `runs/_archive-text-only/` (moved, kept); full-capture runs stay
  top-level in `runs/`. A `runs/MANIFEST.md` indexes each run: family, conditions, prefix, scorer-
  version (old-norm vs fixed), capture-level (text-only vs full), and which finding it backs.
- This makes capture-level legible at a glance so no future analysis mistakes text-only for full.

### (d) FILL THE GAP — re-capture with full envelope
- Re-run the LIVE experiments only (not the nulls/superseded), all with full capture now on:
  - Thread A (commitment-register confirm): {C1,C3}×{AGENT,Claude,Lares}, cal-024 + ambiguous, ≥10 seeds.
  - Thread B (full-output telemetry): calibration C1-C5 ± name-prefix, full envelope.
- Going forward EVERY run captures full → the gap never reopens.
- Old text-only runs stay as the text-level archive; we do not back-fill envelope onto dead nulls.

## Net
No wholesale deletion. Cut only un-pono (buggy/superseded/cruft). Keep all valid text data as the
text-level archive, legibly tagged. Fill the envelope gap by re-running the live threads with the
new full capture — the gap closes going forward by construction.
