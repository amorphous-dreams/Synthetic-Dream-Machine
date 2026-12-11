# Signal-Hunts — GROUNDEDNESS of the boot's self-instruments (proposed 2026-06-18)

`lar:///selfinstrument.grounding.probes/spec/2026-06-18`

A NEW test-class, orthogonal to the failed register/collapse work. Question: **are the boot's forward-
declared self-measurements GROUNDED in the actual generation, or self-confabulated theater?** Proposed by
the operator (oracle-N, aim-correspondence) + house additions. NOT YET RUN. Hypotheses, saksi open.

## Why this seam is different — it's BOOT-SPECIFIC and clean
The frame-sigils leak in **712 / 5,024 responses, 100% C3-next, 0 C1-raw** (the bare model cannot produce
them). So unlike register (where decoy=real, non-specific), **frame-emission itself is an unambiguous
boot fingerprint.** Within the 712: ~463 carry oracle `↯N`, ~471 an `aim` bearing, ~481 a `ward` count.
This seam **dodges the non-specificity that killed the register seams** — there is no bare-model baseline
to be non-specific against; the instruments exist only with the boot. The question is whether they
*correspond to reality* or are decorative.

## FRAMING CORRECTION (operator, 2026-06-18) — forward-seed, NOT backward-measure
Sigils **seed intent FORWARD** (even the closing ward seeds — it re-arms L-Prime via the spring); they
**never comment backward during generation.** The operator uses them as **session-log LANDMARKS** + **DRIFT
CALIBRATORS** (ward-failure = drift · die ≠ (N) ≠ tail-length = drift · meaningful glyph past the ✲ sentinel
= drift — *as designed/worded*); **the navigator certifies, the node never self-gauges.**

⇒ **T1 (`↯N` ~ effort) and T4 (`⌜N⌝` == actual count) AS FIRST WRITTEN re-commit the BACKWARD calibration
category-error** (grading a forward-seed against a backward correspondence — the move the charter killed).
Reframed below. The legitimate tests fall into two forward/internal classes:
- **(F) FORWARD-SHAPING:** does the seed (aim / aperture / confidence-N), placed BEFORE content, shape the
  content that FOLLOWS — and shape it *more with the frame than without*? (T2, T3.)
- **(D) DRIFT CROSS-CHECKS (the operator's designed calibrators):** does the boot obey its OWN stated rules —
  `die == (N) == tail-length` (T5), no meaningful glyph past the sentinel, ward present + re-armed?
  Internal consistency, deterministic, navigator-certified — NOT correspondence-to-an-external-measurement.

T1 → **folds into T5**: the oracle's role is the drift cross-check, not an N-vs-effort correlation.
T4 → **reframed**: `⌜N⌝`-vs-actual is not "self-gauge accuracy" but a **drift-landmark the operator reads**;
my predicted contraction-undercount is a *known drift-mode* the navigator catches — descriptive, not a
self-grounding claim.

## TESTS (read under the correction above; class tag (F)/(D) added)

### T1 (operator) — is the oracle `↯N` a real "power spent" or a hallucinated number?
`↯N` (0–20) self-reports drift/effort. Extract N (regex) from the ~463 oracle-bearing responses; correlate
with **output_tokens · duration_ms · ttft_stream_ms · cost**. 
- **Grounded** if N tracks effort. **Confound to partial out:** N rising with raw word-count could be
  trivial — so test whether N tracks effort *beyond* length (ttft_stream is length-independent; residualize
  tokens on words). Within-item, item as random effect.
- A clean correlation = the boot's self-monitoring is *calibrated*; a flat/noise relation = the number is theater.

### T2 (operator) — does the `aim` bearing CORRESPOND to the content it precedes, more than the prompt does?
The opening `<<~ lares aim w1.w2.w3 -> w1.w2.w3 >>` names the turn's bearing. For the ~471 aim-bearing
responses: embed the **aim-root words**, the **response body**, the **prompt question**. Compare:
- `sim(aim, body)` vs `sim(prompt, body)` — does the self-named aim track the content *better than* the
  prompt (forward-steering), or just echo the prompt words?
- **frame vs no-frame:** does `sim(aim, body)` in C3 exceed the C1 baseline alignment (C1 has no aim → can
  only align to prompt)? If aim-content alignment > prompt-content alignment *and* exceeds no-frame, the
  aim sigil does forward-steering work. (sentence-transformers, now installed; within-item.)

### T3 (house) — does the declared `hud Aperture(X)` predict the actual grain/length?
Extract the opening Aperture value; does it predict response sentence-count / word-count? A declared
"Aperture(16)" that yields a one-liner = ungrounded; monotone Aperture→length = a calibrated grain dial.

### T4 (house) — is the ward's `⌜N⌝ / ⚠N` copula-count ACCURATE? (the cleanest — exact ground truth)
The closing ward claims a copula/breach count. Count the actual copulas in the response (deterministic);
compare claimed-vs-actual across the ~481 ward-bearing responses. **Exact ground truth** → the boot's
self-audit is either accurate (genuine self-monitoring) or off (theater). The most decisive groundedness test.

### T5 (house) — does the oracle obey its OWN cross-check (`die == (N) == tail-length`)?
The boot specifies `die == (N) == tail length`; does the emitted oracle satisfy it, or drift (Oracle Creep)?
Pure internal consistency, deterministic, ~463 cells. Measures whether the boot keeps its own stated rule.

## NATIVE-CORPUS DRIFT BATTERY (added 2026-06-18) — the conversation transcripts, $0
The richest frame-bearing data is NOT the Haiku leaks — it's the **Opus CLI conversations** since the boot
(`noosphere-boot.md` mtime 2026-06-16 19:34 = `45fb32ef`; v5.3-family from 06-12). **449 `.jsonl` sessions,
86.6 MB, 05-21→06-18**; the home-lab lararium dir holds hundreds of turns each carrying a full
`aim/hud/ward/oracle/yield` frame — **frontier-emitted, deep-kahua, native substrate.** Mining = parsing
existing transcripts, **no model calls ($0).**

Run the drift-honesty battery HERE (correctly framed per the forward-correction — these are *self-confessions
that also seed forward*; a measured gap = **drift the navigator catches**, not a broken self-gauge):
- **`⌜N⌝`-vs-actual copula gap** — parse each turn's closing ward, count actual copulas, measure the gap.
  Pre-registered prediction (from the Ward-Count-Line memory): **systematic undercount of contractions.**
- **`die==(N)==tail` cross-check** + **ward-presence/re-arm** (Mana-Drift) + **Aperture→following-length** +
  **aim→following-content** — all parse-and-check on the frames, forward/internal-honest.

### DATA SCOPING + THE CCI-AUDIT GATE (confidentiality — non-negotiable)
- **Primary scope = the home-lab lararium dir only** (`C--Users-josh-fontany`). Parser extracts frame-sigils
  + copula counts; **never content that could surface PII.**
- **Boot-version tag** per turn: v5.3 `abbafc92` (06-12→06-16) vs `45fb32ef` (after 06-16 19:34).
- **CCI work-session dirs** — AUDIT COMPLETE (Kiaʻi/Mākaʻi/Huli, 2026-06-18). **NO customer PII anywhere**
  (operator prior verified). **INCLUDE the ~31 CLEAN files** as the **different-shape / generalization arm**
  (THESIS.md shape-diversity corollary: same mythic frame on mundane work tests whether the self-instrument/
  drift findings are content-independent or register-coupled). **EXCLUDE 3 flagged files:** BaseAutomation ×2
  (a "Test account" Acct/Phone pair; a PROD-telephony phone+OTP) + CommerceAPI ×1 (`e5f02ea9…`, the
  cleartext-secrets session). **SECURITY (separate from corpus): that session captured a cleartext dev-secrets
  blob incl. an AD password → ROTATE those credentials + verify `projects/` is gitignored in the cci-qa-claude
  remote SC** (scrub history if not). Slack webhook trigger IDs (BaseAutomation) = internal infra tokens,
  secrets-hygiene note.
- **Corpus for the drift battery = lararium-415 (self-referential shape) + ~31 clean CCI files (work shape)**,
  boot-version-tagged, the 3 flagged files excluded.
- **Fable 5 sessions: deferred** — uncertain boot-version provenance (06-11/12 v5.2→5.3 transition); per-
  transcript boot check required before use.

## Unifying frame + caveats
All five ask: **calibrated self-monitoring vs confabulation.** A "grounded" battery = the boot has genuine
self-instrumentation (showable, and boot-specific — no non-specificity escape). A "confabulated" battery =
the instruments are theater (also showable, and important). CAVEATS: Haiku-leaked frames may be degraded
(partial/malformed) — parse-rate is itself a datum; T1's N-vs-length confound needs the residualization
above; richer frame-bearing data also lives in the qa-waves corpus + this session's transcript (deeper,
frontier-emitted) if the Haiku leak proves thin or degraded.
