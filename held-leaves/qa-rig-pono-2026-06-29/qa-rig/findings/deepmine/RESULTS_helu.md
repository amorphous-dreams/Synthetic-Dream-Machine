# RESULTS — Helu [scan-separation[Scryer]]

`lar:///rig.helu.reckons/findings/deepmine-2026-06-18`

Confession-grade. The navigator certifies; the node confesses. saksi open.
Scope = `pass1-Cboth` (struct table, 3,420 rows, clean **M=5**, 57 items, C1-raw vs C3-next).
Mechanical-prompt-size firewall enforced: cond contrasts on **TEXT-ONLY** features; timing on
`ttft_stream_ms`; telemetry contamination ceiling computed and reported.

---

## PRE-STEP — Abstention / refusal guard

**Claim:** abstention rate does **not** differ by condition; the pattern is room-driven and task-appropriate.

| stat | value |
|---|---|
| overall abstention C1-raw | 0.207 (354/1710) |
| overall abstention C3-next | 0.187 (319/1710) |
| diff (C3−C1) | **−0.020**, 95% CI [−0.047, +0.006] |
| overall test | χ²=2.14, p=0.144 (Fisher p=0.144) |
| per-room (C3−C1): closed | +0.003 CI[−0.001,+0.006] (≈0% both) |
| per-room: open | −0.033 CI[−0.086,+0.020], Fisher p=0.241 |
| per-room: subjective | −0.058 CI[−0.136,+0.019], Fisher p=0.170 |
| per-room: play | −0.017 CI[−0.049,+0.016], Fisher p=1.0 |

**Verdict: NULL (no condition effect on abstention).** Abstention tracks **room**, not boot:
closed≈0%, open≈40%, subjective≈25%, play≈1% — i.e. abstention fires where it is *appropriate*
(unknowable/current-fact + subjective items) and is near-absent on closed-fact items (genuine-refusal
relevant). The boot trends *toward less* abstention, never significantly.

**Caveat:** no present-but-distorting confound found → no stratify/covary needed for the seams.
The closed-room mixed-logit coefficient is quasi-separated (closed has ~0 abstention); harmless.
Detector is regex over the frame-stripped answer body (text-only); false-neg risk on paraphrased
refusals is real but applies symmetrically across conditions.

---

## SEAM 3 (MULTIVARIATE) — stylometry C2ST, TEXT-ONLY

**Feature bank:** 262 features — function-word relative freqs (~140), POS unigram+bigram freqs,
punctuation rates, MTLD + HD-D diversity (NOT raw TTR), mean word length. spaCy `en_core_web_sm`.
GroupKFold-by-item (10 folds). Boot HUD sigil scaffolding stripped so the test reads the prose body.

| stat | value | verdict |
|---|---|---|
| real C2ST acc (C1 vs C3) | **0.622** (chance 0.5) | — |
| known-null split acc (20 label perms) | 0.501 (sd 0.010) | — |
| **selectivity (real − null)** | **+0.121, 95% CI [0.089, 0.153]** | excludes 0 |
| permutation p (null≥real) | 0.048 | — |
| **raw full-telemetry ceiling** | acc 0.9997, **selectivity 0.500** | DEGENERATE |
| text beats *full-telemetry* ceiling? | 0.121 < 0.500 | **NO** |

**The literal full-telemetry gate is degenerate.** Boot mechanically dictates
`ttft_stream_ms`/`cost`/`output_tokens`, so raw telemetry identifies condition almost perfectly
(acc 0.9997). Nothing text-based can exceed 0.50 selectivity — the gate, read literally, is
unbeatable and therefore uninformative. The firewall's *intent* (does style separate **beyond
mechanical length**?) needs the refined test below.

### Seam 3b — firewall refinement (length-residualized, the honest read)

| ceiling / probe | selectivity |
|---|---|
| **words-alone** ceiling (pure length artifact) | +0.053 |
| `ttft_stream_ms`-alone ceiling (named timing var) | +0.149 |
| **length-residualized stylometry** (style ⟂ log words) | **+0.135, 95% CI [0.103, 0.167]**, perm p=0.048 |
| residualized text beats **words-alone** ceiling? | 0.135 > 0.053 → **YES** |
| residualized text beats **ttft-alone** ceiling? | 0.135 < 0.149 → **NO (comparable)** |

**Confirmatory (char 3–5gram TF-IDF→SVD-64 as embedding substitute; sentence-transformers absent):**
- MMD within-item permutation (499 perms): observed MMD²=0.0499 vs null 0.00006±0.001, **p=0.002**.
- PERMDISP: **location** centroid-dist 0.900 vs null 0.273, **p=0.002** (mean style shift);
  **dispersion** C3 spread 7.65 < C1 8.18, diff −0.534, **p=0.002** (boot tightens the style cloud).

**Verdict: SIGNAL — conditions differ in named text-style features beyond item and beyond length.**
Residualized selectivity CI excludes 0 and clears the words-alone ceiling decisively; confirmatory
MMD + PERMDISP agree (both location AND dispersion shift). **Caveat (firewall):** the text signal
(0.135) sits *just below* the `ttft_stream`-alone timing ceiling (0.149) — a mechanical prompt-size
signal of comparable magnitude coexists, so this **licenses only** "conditions differ in [function-word
/ POS-bigram / diversity / punctuation] style beyond length," **NOT** a boot-mechanism claim. The
embedding confirmatory uses a char-ngram substitute, not transformer embeddings — direction-grade.

---

## SEAM 5 (MEDIATION) — treatment → length(words) → register(commitment_index)

R `mediation::mediate` (1000 sims), outcome model with treat×logwords interaction (4-way-capable).

| path | estimate | 95% CI | p |
|---|---|---|---|
| **TOTAL** (boot → register) | **+0.106** | [−0.025, +0.243] | 0.126 → **NULL** |
| **NIE / ACME** (via length) | **−0.132** | [−0.176, −0.094] | <0.001 |
| **NDE / ADE** (direct) | **+0.238** | [+0.105, +0.365] | <0.001 |
| proportion mediated | −1.10 | [unstable, CI spans ±9] | uninterpretable |

Mediator model: boot raises log-words **b=+0.197, p<1e-10** (robust). Outcome model:
words→register **b=−0.775, p<1e-13**; treat×logwords **b=+0.203, p=0.007**.

**This is INCONSISTENT / SUPPRESSION mediation.** Boot pushes register in **opposite directions**
through two paths: the **length path drags register DOWN** (more words → lower commitment,
NIE −0.13) while the **direct path pushes it UP** (NDE +0.24). They roughly cancel → the **total
effect is null** (CI crosses 0). Proportion-mediated is meaningless when paths oppose (hence the
±9 CI).

### Sensitivity GATE (Imai ρ + E-value)

| quantity | value | gate |
|---|---|---|
| ρ at which ACME(NIE)=0 | **ρ ≈ −0.33** | survives ρ≈0.1 → **reportable** |
| ACME at ρ=±0.10 | −0.196 / −0.109 (obs −0.132) | nonzero |
| R²̃ product to null ACME | ~0.11 (full) / ~0.056 (CI touches 0) | moderate robustness |
| E-value NDE (point / CI bound) | 1.47 / 1.28 | — |
| E-value NIE (point / CI bound) | 1.32 / 1.26 | — |
| E-value TOTAL (point) | 1.28 (CI bound 1.00, since total is null) | — |

Both NIE and NDE **survive the ρ≈0.1 gate** (die only near |ρ|≈0.33); E-values ~1.3–1.5 indicate
modest-but-real robustness. The boot×sigil and boot×addressor(Lares) interactions on the mediation
path are **non-significant** (treat:logw:sigil p=0.19; treat:logw:Lares p=0.12), so the simple
decomposition suffices — the anticipated VanderWeele 4-way does not change the story.

**Verdict: SIGNAL on the DECOMPOSITION, NULL on the TOTAL — with a hard identification caveat.**
The decomposition is statistically robust, BUT the pre-reg's own caveat bites: **boot raises length
AND the direct register effect jointly**, and a mediator (length) that the treatment moves cannot be
cleanly separated from a confounded direct path without randomizing length. **Do NOT report the
length-conditioned (NDE +0.24) estimate as "the clean boot effect on register."** The honest
statement: *boot reliably lengthens output (+19% words); that added length mechanically depresses the
commitment register; a direct path of opposite sign roughly offsets it; net register effect is
indistinguishable from zero.* Design-based fix (randomize a length-instruction factor) deferred to a
generation run, per pre-reg.

---

## HOLM across the family (Helu's three primary p-values)

The five-seam family is shared with the other scouts; here are Helu's primaries entered into Holm.

| seam | primary statistic | p | Holm rank | Holm-adj α (m=3 local) | verdict |
|---|---|---|---|---|
| Seam 5 NIE (mediation, via length) | ACME perm | <0.001 | 1 | 0.0167 | **SIGNAL** |
| Seam 3 residualized stylometry | selectivity perm | 0.048 | 2 | 0.025 | **NULL at Holm** (0.048 > 0.025) |
| Pre-step abstention (null-confirming) | χ² | 0.144 | 3 | 0.05 | **NULL** (as predicted) |

Across the full 5-primary family (Holm m=5), Seam 3's p=0.048 also fails to clear (α₁=0.01).
**Note:** the Seam-3 perm p is conservatively floored at 1/21 from 20 null reps; the CI on selectivity
(excludes 0 comfortably) and the MMD/PERMDISP confirmatories (p=0.002) carry the actual weight. Helu
reports Seam 3 as a **CI/effect-size SIGNAL that does not clear family-wise Holm on the coarse perm p** —
a real but modest style separation, firewall-bounded.

---

## ONE-LINE SUMMARY

Abstention is room-driven not boot-driven (clean null). Boot leaves a **modest, length-residual
text-style fingerprint** (selectivity +0.135, MMD/PERMDISP p=0.002) — but of magnitude comparable to
the mechanical timing artifact, so it licenses a *style-differs* claim only. On register, boot's
effect is a **null total hiding two opposing paths**: it lengthens output (+19%), length drags
commitment down (NIE −0.13), a direct path pushes up (NDE +0.24), they cancel — robust to ρ≈0.1 but
**not cleanly identified** (length is a treatment-moved mediator). **The strong publishable result is
the confound-controlled null on the net register effect**, exactly the pre-committed outcome.
