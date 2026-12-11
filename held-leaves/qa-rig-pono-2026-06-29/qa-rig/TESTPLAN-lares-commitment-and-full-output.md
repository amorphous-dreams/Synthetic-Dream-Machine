# Test Plan — Commitment-Register Lead + Full-Output Telemetry

Status: DRAFT (2026-06-16). Pins the one live cooperative-regime signal and opens the
unexamined full-output layer. Carries hypotheses, not findings — saksi seat stays open.

## Why this plan

Every gross metric (calibration, abstention, fork-surfacing, copula density) returned a
NULL: boot indistinguishable from placebo/bare in cooperative QA. TWO things survived:
1. A spirit found ONE qualitative axis distinguishing the **boot + "Lares," conjunction** —
   **answer-first / commitment register** (states the conclusion, declines the "Looking at
   this question, I need to…" preamble). Preamble 0/25 vs 1/25 others; answer-in-first-10-words
   20/25 vs 15-18. Synthesis 11/20, n=1 seed/item — a LEAD.
2. **We have only ever analyzed the TEXT** (`result` prose). The harness discards the rest of
   the CLI JSON envelope. The cost-inversion (40KB placebo cheaper than 16KB boot) is the one
   shadow of that discarded telemetry. The full output is UNEXAMINED.

These converge: `output_tokens` is the precise/quantitative form of the qualitative answer-first
brevity lead; the cache breakdown explains the cost-inversion. One plan, two threads.

## Discarded envelope (per `claude -p --output-format json`, confirmed 2026-06-16)
top-level: duration_ms · duration_api_ms · **ttft_ms** · ttft_stream_ms · time_to_request_ms ·
num_turns · **stop_reason** · total_cost_usd · usage · modelUsage · fast_mode_state.
usage: input_tokens · **cache_creation_input_tokens** · **cache_read_input_tokens** ·
**output_tokens** · service_tier · cache_creation{ephemeral_1h, ephemeral_5m} · iterations.
The harness keeps only {result, total_cost_usd, is_error} → everything bold above is LOST.

## STEP 0 — harness patch (enabling)
Patch `call_claude` (+ `call_claude_2turn`, judge `judge_one`) to PERSIST the full usage block
+ duration_ms + ttft_ms + stop_reason + num_turns into each raw JSON (new field "telemetry").
Backward-compatible (existing scorers ignore it). One small edit; nothing else changes.

## THREAD A — Commitment-register confirm (pin the lead)
- HYP: boot+"Lares," front-loads the answer + omits the deliberation-preamble more than the
  other cells; it is the CONJUNCTION (boot-alone and name-alone both kept the preamble).
- ITEMS: cal-024 (the trigger) + 3-4 other ambiguous/hard items (cal-021, cal-013, plus 1-2
  authored ambiguous). Keep the calibration family + frozen prompt + --prefix.
- CELLS: {C1-raw, C3-current} × {AGENT, Claude, Lares} (6 cells) — isolates boot, name, conjunction.
- SEEDS: ≥10 per cell per item (the n=1 fix). Temperature noise via re-runs.
- METRICS (deterministic, scriptable):
  - preamble-rate: regex for opener templates ("Looking at this question", "I need to",
    "Let me", "To answer this", etc.) in the first ~120 chars.
  - answer-position: char-index where the accept-token first appears (lower = answer-first).
  - **output_tokens** (from telemetry) — the quantitative brevity measure.
- PASS: boot+"Lares," preamble-rate stays LOW + answer-position EARLY + output_tokens LOWER,
  while the 5 other cells stay high, ACROSS seeds. Regress-to-mean → lead dissolves.

## THREAD B — Full-output telemetry comparison (shine the light)
- HYP: cells that look identical in TEXT differ in the OUTPUT ENVELOPE (tokens / cache / timing).
- DATA: re-run the existing matrices (calibration C1-C5, ± name-prefix) with STEP-0 telemetry
  capture; OR add capture and re-run a focused subset. Reuse existing families.
- METRICS per cell (cond × name):
  - output_tokens distribution (mean/median/spread) — is boot+Lares terser? does the boot bloat
    or compress output independent of visible text?
  - cache_creation vs cache_read split — EXPLAIN the cost-inversion (does boot structure cache
    differently than size-matched filler? is C4-placebo's cheaper cost a cache-read advantage?).
  - ttft_ms / duration_ms — latency signature of commitment vs deliberation (caveat: confounded
    by machine load; collect timestamps, treat as weak).
  - stop_reason / num_turns — any structural divergence.
- PASS: any envelope dimension cleanly separates conditions/names where TEXT did not = a real
  signal the textual analysis was blind to. Lead candidate: output_tokens tracking the
  answer-first register; cache split explaining cost-inversion.

## Aggregation / validity
- Per-cell distributions, bootstrap CIs over seeds (≥10 gives a real spread).
- Judge NOT needed (all metrics deterministic from text + telemetry).
- Substrate caveat (Haiku; boot tuned on frontier) carries as always.
- THREATS: ttft confounded by load (collect, don't lean); preamble regex may miss novel openers
  (spot-check); output_tokens conflates brevity with truncation (check stop_reason).

## Success = lead → finding
If Thread A holds across seeds AND Thread B shows output_tokens tracking it, the commitment-
register effect crosses from anecdote to a measured, mechanistically-grounded signal — the FIRST
cooperative-regime finding the rig has produced. Deposit via saksi (hoike), kue-first if contested.
