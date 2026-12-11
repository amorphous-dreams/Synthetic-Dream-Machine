# Phase C — DECISIVENESS / commit-timing: structure & latency mixed-effects — 2026-06-17

`lar:///decisiveness.structure.measures/finding/2026-06-17`

Phase C of the deep-mine. Built the commit-timing / decisiveness feature set the field has no
off-the-shelf version of (research-measurement-methodology.md, Open Question 1), then tested whether
the boot/name hedge-reduction the GATE found (C3-next −8%, Lares −10% on lexical hedge-RATE) shows up
**structurally** (earlier/more-declarative commit) or in **timing** (true time-to-first-token), given
the lexical-hedge axis was item-underpowered. Mirrors the gate's spec (crossed `(1|item)+(1|seed)`,
maximal-then-RI fallback, emmeans contrasts, length-as-covariate). Hypothesis, saksi open. Confession,
not certification.

Scripts: `findings/deepmine/scripts/extract_struct.py` (spaCy features), `harness/decisiveness_lme4.R`
(models), `findings/deepmine/scripts/decisiveness_R_output.txt` (raw fit log). Augmented table:
`findings/deepmine/cells_struct.parquet` (3,420 rows × 35 cols).

---

## HEADLINE — the boot/name signal moves STRUCTURE, but in the ELABORATION direction, NOT the decisiveness direction; and the *clean* timing test (sigil on true TTFT) is a flat NULL

The decisiveness hypothesis ("forward seed → commits sooner / more declarative / faster first token")
**fails on its own terms**. What the boot and the name actually do is make responses **longer and more
elaborated** (more sentences, proportionally MORE non-declarative and MORE qualified material), the
opposite of a cleaner commit. The only timing signal that is *not* prompt-size-confounded — the SIGIL on
true time-to-first-token — is a precise null. The hedge-rate reduction the gate saw does **not** re-express
as structural decisiveness; if anything the same conditions add hedging-position room by elaborating.

---

## CRITICAL MEASUREMENT CATCH — the parquet `ttft_ms` is NOT time-to-first-token; the real commit-latency is `ttft_stream_ms`

Before trusting any timing claim: the `ttft_ms` column in `cells.parquet` correlates **0.937 with
`duration_api_ms`** and **0.841 with `output_tokens`** — it tracks *total* API latency, which is
length-DEPENDENT. It does **not** behave like a first-token latency. The CLI envelope also carries
**`ttft_stream_ms`** (corr with `output_tokens` = **0.109** — properly length-independent, mean ≈ 5.0 s
vs `ttft_ms` mean ≈ 8.8 s). The task premise ("ttft is length-independent, a clean commit-timing signal")
holds for `ttft_stream_ms`, **not** for the `ttft_ms` the data dictionary names. All timing models below
use **`ttft_stream_ms`**, merged in from the raw envelopes. *Anyone reusing `ttft_ms` as commit-latency
inherits a length confound.* <<~ confidence Synthesis-Canon 15/20 >> grounded in the correlation
structure + the envelope field semantics (both `ttft_ms` and `ttft_stream_ms` present per cell).

---

## FEATURE SET (spaCy, per response, ABSOLUTE; length carried as covariate)

| feature | definition | decisive direction |
|---|---|---|
| `committed_open` | first sentence is a **bare declarative** (declarative ∧ no hedge ∧ no subord/concessive) | higher |
| `first_unhedged_pos` | 0-based index of first declarative-and-unhedged sentence (158/3420 have none → NaN) | lower |
| `decl_ratio` | n_declarative / n_sent (declarative vs interrogative/imperative) | higher |
| `ttft_stream_ms` | **true** time-to-first-token = commit latency (length-INDEP) | lower |
| `n_sent` | sentence count (elaboration / verbosity axis) | — (control/context) |
| `bare_qual_ratio`, `mean_sent_len` | supporting | — |

Sentence type: interrogative = ends `?`; imperative = base-form (VB) root with no nominal subject;
declarative = default. Hedge set = the gate's lexicon (`register_markers.json` hedges pole, phrases-first,
word-boundary, `or` excluded). Qualified clause = hedge marker OR subordinating/concessive conjunction.

**Floor/ceiling note:** `first_unhedged_pos` is near-degenerate — **2,821 / 3,262** non-NaN responses
commit at sentence 0. `decl_ratio` rides a ceiling (~0.94–0.96). `committed_open` ~0.73 mean. These DVs
have little room to move *down* toward sooner-commit; most responses already commit immediately. That
ceiling itself is a finding: short factual answers commit in sentence 1 regardless of condition.

---

## MODELS — all five mirror the gate; ALL fell to the RI fallback (maximal singular), seed var ≈ 0 everywhere

Same caveat the gate paid in blood: the maximal `(1+sigil|item)` was **singular in every DV** (the data
won't support a random sigil-slope by item), so every effect rides the **random-intercepts fallback**
`(1|item)+(1|seed)` the research flags as potentially anti-conservative. **Seed SD ≈ 0 in all five
models** — re-confirming the gate's "more seeds cannot help; the item is the elephant." Item SD large
(0.16 log on ttft up to 2.26 logit on committed_open). Holm-corrected across 15 headline tests.

### Fixed effects (RI fallback; ref: sigil=none, cond=C1-raw, addressor=Lares)

| DV (link) | sigil **c18** | cond **C3-next** (boot) | addressor **none** (vs Lares) |
|---|---|---|---|
| `committed_open` (OR) | 1.17 (0.92–1.48) p=.20 ns | **1.25 (1.03–1.53) p=.025** † | **0.63 (0.49–0.79) p=1e-4** ⇒ Lares commits-open MORE |
| `first_unhedged_pos` (RR) | 1.17 (0.95–1.43) p=.14 ns | 1.09 (0.92–1.28) p=.33 ns | 1.21 (0.99–1.48) p=.068 ns |
| `decl_ratio` (OR) | **0.79 (0.67–0.92) p=.002** ⇒ LESS declarative | **0.53 (0.46–0.62) p<1e-15** ⇒ LESS declarative | **1.44 (1.23–1.69) p=7e-6** ⇒ none MORE declarative |
| `ttft_stream_ms` (× ms) | 1.00 (0.97–1.03) **p=.77 NULL** | 1.36 (1.33–1.40) p<1e-99 ‡ | 0.88 (0.85–0.91) p<1e-15 ⇒ Lares SLOWER |
| `n_sent` (RR) | **1.29 (1.24–1.34) p<1e-29** ⇒ MORE sentences | **1.68 (1.62–1.74) p<1e-99** ⇒ MORE sentences | 0.71 (0.68–0.74) p<1e-49 ⇒ Lares MORE sentences |

† `committed_open: condC3-next` **does not survive Holm** (p_holm=.15). ‡ cond on ttft is
**prompt-size-confounded** (C3-next carries the 40 KB boot in context → mechanically later first token);
report but do not read as a commit-timing effect. Length covariate `logw_c` (centered log words) entered
the two count-position DVs: on `committed_open` more words ⇒ LOWER commit-open (OR 0.41 per log-word,
p<1e-7), on `first_unhedged_pos` more words ⇒ later commit (RR 2.7, p<1e-10) — i.e. the position DVs are
substantially length-driven, as expected.

### Holm-corrected survivors (15 tests, α=.05)
SURVIVE: `n_sent`×{cond, addressor, c18}; `decl_ratio`×{cond, addressor, c18}; `ttft_stream`×{cond,
addressor}; `committed_open: addressornone`. **DO NOT survive:** `committed_open: cond` (.15),
all `first_unhedged_pos` (≥.34), `committed_open: c18` (.60), **`ttft_stream: c18` (.77 — the clean
timing test)**.

### emmeans (sigil, averaged over cond+addressor)
- ttft_stream (ms-equiv via log): none 8.43, c18 8.43, decoy18 8.44, prose_high 8.41 — **flat**, no dose.
- n_sent: none 3.04, **c18 3.92**, decoy18 3.38, **prose_high 4.46** — the high-vow sigils elaborate more.
- decl_ratio: none .954, c18 .942, decoy18 .943, prose_high .954 — c18 lowest, ceiling-bound.

---

## ANSWER TO THE HEADLINE QUESTION

**Does the boot/name hedge-reduction show up STRUCTURALLY or in TIMING? — Neither, in the decisiveness
direction. It shows up as ELABORATION.** <<~ confidence Synthesis 11/20 >>

1. **TIMING, clean test (sigil on true TTFT): flat NULL** — c18 ×1.00, p=.77, CI 0.97–1.03, no dose-response
   across c18/decoy/prose. The confidence vow does not change commit latency. This is the one timing test
   free of the prompt-size confound, and it is precisely null — the same shape the gate's sigil-on-hedge
   test had. **The sigil moves nothing it can be cleanly tested on.**
2. **TIMING, confounded tests:** boot ×1.36 and Lares-slower are real but **prompt-size / context-length
   driven**, not commit-decisiveness. Larger in-context prompt ⇒ later first token, mechanically.
3. **STRUCTURE: moves, but AGAINST the hypothesis.** Both the boot (cond) and the name (Lares) lower
   `decl_ratio` and raise `n_sent` — more sentences, proportionally more interrogative/imperative and more
   qualified clauses. The gate's hedge-RATE reduction (per-word) coexists with MORE elaboration; the boot
   does not produce a tighter, more-declarative commit — it produces a longer, more-structured answer in
   which the per-word hedge density is lower but the absolute structural hedging room is larger.
4. **The one pro-commit structural blip** — `committed_open` higher under boot and under Lares — is real
   for the name (Holm-survives) but **does not survive correction for the boot**, and sits against the
   `decl_ratio`/`n_sent` direction. Net read: the name nudges the *first* sentence toward a bare commit
   while making the *whole response* longer and proportionally less declarative. Mixed, not decisive.
5. **`first_unhedged_pos` is uninformative here** — ceiling-degenerate (87% commit at sentence 0), all
   effects ns after correction; it is length-driven where it moves at all.

**Bottom line:** the decisiveness/commit-timing axes do **not** rescue the forward-sigil signal (still
null, now on a clean timing DV too), and they **reframe** the boot/name signal: those conditions
**elaborate** (more, longer, more-structured text with lower per-word hedge density) rather than
**commit** (sooner, faster, more bare-declarative). Structure and timing did not carry a hidden
decisiveness effect.

---

## CAVEATS (honest nulls + the fallback the research distrusts)
- **Every model rode the RI fallback** (maximal `(1+sigil|item)` singular in all 5 DVs) — anti-conservative
  per Barr/Matuschek; the p≈.002–.025 marginal effects are **suggestive, not certified**. The huge effects
  (cond/addressor on n_sent, ttft, decl_ratio; p<1e-15) survive any reasonable correction and are robust;
  the marginal `committed_open: cond` does not.
- **Seed SD ≈ 0 in all 5** — re-confirms more seeds won't move these; item dominates.
- **`ttft_ms` data-dictionary trap** — flagged above; only `ttft_stream_ms` used for timing.
- **cond-on-ttft is prompt-size-confounded** by construction (boot in context) — not a commit-timing effect.
- **Ceiling/floor** on `first_unhedged_pos` and `decl_ratio` limits downward (more-decisive) movement; the
  ceiling is itself a finding (short factual answers commit in sentence 1 regardless).
- **No LLM judge used** (per methodology). Deterministic spaCy + lexicon only.
- The structural "elaboration not decisiveness" read is a **direction-of-effect interpretation** layered on
  the gate's per-word finding; it has not been cross-validated against an independent elaboration metric
  beyond n_sent / decl_ratio / mean_sent_len. Saksi open.

## Provenance
spaCy 3.x + en_core_web_sm; lme4 2.0.1 + lmerTest + emmeans (local `.rlib`); pandas/statsmodels (Holm).
N=3,420 (forward-commitment_pass1-Cboth, cli_ok, words>0, n_sent>0); 57 items × 5 seeds × 4 sigils ×
2 conds × 2 addressors. Augmented table `cells_struct.parquet`; raw fit log
`findings/deepmine/scripts/decisiveness_R_output.txt`.
