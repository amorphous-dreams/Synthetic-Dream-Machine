# Syad Stance-Classification — read BACKWARD onto captured artifacts

`lar:///syad.backward.classifies/finding/2026-06-19`

**Māhele [syad-classification[Map-Wisp]]** — executed, handed back through the house. NO new generations ($0). The 5-standpoint ontology projected backward onto already-captured aims / yields / prose, against the validated `syad_vectormatrix` anchors (self-test passed, off-diagonals 0.12–0.46).

---

## Caveats (lead with these)

- **MiniLM is generic.** Paraphrase cos-sanity = **0.556** (modest, reproduced this run). The embedder reads surface lexical similarity, not stance-as-such.
- **3-word roots are SHORT and noisy to embed.** `operator.intent.opens` → three tokens. Signal is thin; treat root classifications as suggestive, not settled.
- **🌊 Poet ↔ 🔮 Private are `avaktavya` twins** (anchor cos 0.46, under-discriminated). Any Poet/Private split reads LOW-confidence. The yield-drift-to-Private finding (Pass 2) sits partly inside this confusable zone — flagged below.
- **Softmax temperature T=0.10 is a chosen knob.** Sensitivity reported: it moves entropy but NOT the argmax distribution (the dominant-stance ranking is temperature-invariant across T∈[0.05, 0.50]).
- **Native corpus is mixed-model** (Opus 4.8 / Fable 5 / Sonnet 4.6 / Opus 4.7). The C3-next coupling/yield analysis is Opus-4.8-dominant single-run; native_frames used only as cross-model corroboration of the aim distribution.
- **"Build it to disappoint us."** A diffuse entropy result or a null coupling is a REAL finding, not a failure. Two of the four verdicts below come back essentially null — reported as honestly as the one positive.

**Data sources.** Aims/yields/prose with co-located keys drawn from `cells.parquet` (`run=="forward-commitment_pass1-Cboth" & cli_ok`), **C3-next** = boot frames (260 parseable aims, 289 yields, 260 prose-with-aim), **C1-raw** = 1710 bare-prose control. `native_frames.csv` (54 aim roots, 4 models) corroborates Pass 1. Script: `findings/deepmine/scripts/run_syad_classification.py`. Raw dump: `scripts/_syad_raw_output.txt`.

---

## PASS 1 — AIM

### (a) Dominant-stance distribution (full aim X+Y)

| source | 🏛️ phil | 🌊 poet | 🗡️ sat | 🎭 hum | 🔮 priv | n |
|---|---|---|---|---|---|---|
| C3-next | **54.2%** | 11.2% | 21.5% | 4.6% | 8.5% | 260 |
| native (4 models) | **53.7%** | 9.3% | 20.4% | 9.3% | 7.4% | 54 |

Both corpora agree to within ~1pt: **aims lean Philosopher (~54%), then Satirist (~21%)**. The cross-model replication (Opus/Fable/Sonnet) is reassuring given the short-root noise.

### (b) Mean stance-mix (C3-next)
🏛️ 0.317 · 🌊 0.156 · 🗡️ 0.228 · 🎭 0.147 · 🔮 0.152

### (c) ENTROPY — commit or diffuse?

- mean = **1.428**, median = 1.487, vs `ln5 = 1.609` (max diffuse).
- frac near-diffuse (entropy > 1.40) = **0.700**; frac peaked (< 0.80) = **0.000**.

**Verdict: aims read DIFFUSE, not committed.** No aim peaks to a single stance; 70% sit near the diffuse ceiling. This **matches the boot's own prediction** — an un-invoked stance "reads through all five." The aim is NOT the node secretly taking a standpoint unbidden; it stays smeared across the five, as the ontology says it should. (A real, falsifiable result that landed on the boot's side.) Caveat: short roots inflate diffuseness, so this corroborates rather than proves.

### (d) X and Y SEPARATELY — the arrow through stance-space

| side | 🏛️ phil | 🌊 poet | 🗡️ sat | 🎭 hum | 🔮 priv |
|---|---|---|---|---|---|
| **X** (operator-read, left) | **60.0%** | 4.2% | 20.4% | 8.1% | 7.3% |
| **Y** (role-adopted, right) | **28.6%** | 19.4% | 23.4% | 8.9% | 19.8% |

This is the most striking Pass-1 result. **X is heavily Philosopher (60%); Y spreads out** — Philosopher drops by half, Poet and Private each ~triple. The aim genuinely reads as an **ARROW through stance-space**: the operator-read side concentrates on propositional/literal framing, the role-adopted side fans into resonance (Poet) and inward (Private).

**Modal X→Y transition: 🏛️ Philosopher → 🏛️ Philosopher AND 🏛️ Philosopher → 🗡️ Satirist (TIED, 16.9% each)**, then 🏛️→🔮 Private (13.3%), 🏛️→🌊 Poet (10.5%). Only **22.2%** keep the same stance on both sides — i.e. **~78% of aims cross stance from X to Y**. The boot's `aim` sigil ("reads operator intent → delegates to role") shows up as a measurable stance-shift, dominated by a Philosopher-origin that diversifies on delegation.

---

## PASS 2 — YIELD

### Distribution & drift

| segment | 🏛️ phil | 🌊 poet | 🗡️ sat | 🎭 hum | 🔮 priv |
|---|---|---|---|---|---|
| aim (full) mix | 0.317 | 0.156 | 0.228 | 0.147 | 0.152 |
| **yield** mix | 0.211 | 0.191 | 0.212 | 0.164 | **0.222** |
| Δ (yield − aim) | −0.106 | +0.035 | −0.016 | +0.017 | **+0.070** |

Yield argmax distribution: 🏛️ 26.6% · 🌊 19.7% · 🗡️ 16.3% · 🎭 10.7% · 🔮 **26.6%** (Private TIES Philosopher for the lead). Aim argmax→Private was only 8.5%; **yield argmax→Private = 26.6%** — a ~3× jump.

**Verdict: YES, yields drift toward 🔮 Private.** Private gains the most softmax mass (+0.070) of any stance from aim to yield, and Philosopher sheds the most (−0.106). The inward `-> ?` holding-for-uncertainty gesture leaves a measurable Private signature. The turn **travels** from a Philosopher-dominant aim to a Philosopher/Private-tied yield.

**Caveat — avaktavya twins:** Private and Poet are the confusable pair (0.46). Poet ALSO rises (+0.035) at yield, so part of the "Private drift" may be generic movement into the unsayable/inward twin-zone rather than Private specifically. The direction (away from propositional Philosopher, toward inward/resonant) is robust; the Private-vs-Poet split inside that zone is low-confidence. Yield entropy stays high (1.469) — yields are diffuse too.

---

## PASS 3 — PROSE + CORRECTED WITHIN-ITEM-SHUFFLE COUPLING

Prose dominant-stance (n=260): 🏛️ 28.1% · 🌊 16.9% · 🗡️ 14.2% · 🎭 20.0% · 🔮 20.8% — flatter than aims; prose spreads across stances.

**The corrected test** (stance-mix cosine, SAME 5-axis on prose AND aim — fixing the earlier topic-cosine error; Plan-Adherence ONLY, correctness NOT computed):

| quantity | value |
|---|---|
| mean match to OWN aim | **0.8478** |
| mean match to WITHIN-ITEM-SHUFFLED aim | 0.8432 |
| shuffle 95% range | [0.8394, 0.8469] |
| **coupling delta (own − shuffled)** | **+0.0047** |
| permutation p (P[shuffle-mean ≥ own-mean], 2000 shuffles) | **0.0045** |
| per-pair (own − mean-shuffle) diff | +0.0047 |
| **bootstrap 95% CI on per-pair diff** | **[−0.0096, +0.0199]** |

(54/56 items had ≥2 responses, so the within-item shuffle is well-posed.)

**Verdict: coupling is TINY and the two tests DISAGREE — read as essentially NULL / at-best-trace.**
- The permutation test says significant (p=0.0045): prose matches its own aim's stance-mix more than the *average* within-item shuffle.
- But the bootstrap CI on the per-pair difference **crosses zero** [−0.0096, +0.0199].
- Reconciliation: the own-vs-shuffle gap (+0.0047) is real but **smaller than the per-pair noise**. The permutation test is powerful only because it compares against a very tight shuffle-MEAN; once you account for how much individual pairs vary, the effect is not robust. **Prose-stance does NOT reliably couple to its own aim-stance** beyond a hair's-width that pair-resampling erases. Absolute match (~0.85) is high for everyone because all the short, factual-QA prose lives in the same corner of stance-space — the aim adds almost nothing beyond that shared baseline.

---

## PASS 4 — CIRCULARITY GUARD (Stranger's rail): C1-raw BARE prose

Does bare prose (no frame, no boot) ALSO sort into the 5 stances, or smear?

| segment | 🏛️ phil | 🌊 poet | 🗡️ sat | 🎭 hum | 🔮 priv | entropy mean |
|---|---|---|---|---|---|---|
| **C1-raw bare** (n=1710) | 26.7% | 20.1% | 12.6% | 21.2% | 19.5% | **1.518** |
| C3-next framed prose | 28.1% | 16.9% | 14.2% | 20.0% | 20.8% | **1.518** |

- C1 max single-stance share = **26.7%** vs uniform/smear baseline 20.0% — only a mild tilt toward Philosopher.
- **C1 and C3 prose entropy are IDENTICAL to 3 decimals (1.518 = 1.518).**

**Verdict: bare prose ALSO sorts into stances — and to the SAME degree as framed prose.** The 5 buckets are NOT boot-manufactured; they reflect a structure already present in plain language (the MiniLM embedding space has a mild Philosopher/Poet/Humorist/Private spread for any English text). The boot frame does NOT sharpen prose into stances (entropy identical). **This is the strong circularity caution: most of what the vectormatrix "reads" in prose is a joint in language / in the embedder, present with or without the boot.** The boot's distinctive stance signal lives in the SIGILS (aim X→Y arrow, yield→Private drift), NOT in the prose body.

---

## TEMPERATURE SENSITIVITY (T=0.10 knob)

| T | aim entropy mean | argmax dist (🏛️ 🌊 🗡️ 🎭 🔮) |
|---|---|---|
| 0.05 | 1.108 | 0.54 0.11 0.22 0.05 0.08 |
| **0.10** | **1.428** | **0.54 0.11 0.22 0.05 0.08** |
| 0.20 | 1.560 | 0.54 0.11 0.22 0.05 0.08 |
| 0.50 | 1.601 | 0.54 0.11 0.22 0.05 0.08 |

Temperature moves the entropy magnitude (lower T = sharper) but the **argmax distribution is completely invariant** across T∈[0.05, 0.50]. The dominant-stance findings (Passes 1, 2, 4) are robust to the knob; only the absolute entropy value depends on it (so "diffuse vs committed" framing should be read relative to ln5, which it is).

---

## Honest verdicts (the five asked)

- **(a) Do aims COMMIT or read DIFFUSE?** → **DIFFUSE.** Entropy 1.428 (median 1.49) vs ceiling 1.609; 70% near-diffuse, 0% peaked. Matches the boot's "un-invoked stance reads through all five." (Short-root noise inflates this — corroborative, not conclusive.)
- **(b) Modal aim X→Y transition?** → **🏛️ Philosopher → 🏛️ Philosopher TIED with 🏛️ Philosopher → 🗡️ Satirist (16.9% each).** X is 60% Philosopher; Y spreads (Phil 29% / Poet 19% / Sat 23% / Priv 20%). 78% of aims CROSS stance X→Y — the aim is a measurable arrow through stance-space.
- **(c) Do yields drift 🔮 Private?** → **YES.** Private gains the most mass (+0.070), argmax-Private triples (8.5%→26.6%), Philosopher sheds the most (−0.106). Caveat: partly inside the Poet/Private avaktavya twin-zone (Poet also rises), so "inward/unsayable drift" is robust, "Private specifically" is low-confidence.
- **(d) Does prose-stance couple to its own aim above within-item shuffle?** → **ESSENTIALLY NULL.** Delta +0.0047; permutation p=0.0045 (significant vs shuffle-mean) BUT bootstrap 95% CI [−0.0096, +0.0199] crosses zero. Effect smaller than per-pair noise → no reliable coupling.
- **(e) Bare C1-raw prose — sort or smear?** → **SORTS, identically to framed prose** (entropy 1.518 = 1.518; max-share 26.7% vs 20% baseline). The 5 stance-buckets are a joint in language/the embedder, NOT boot-manufactured. **The boot's stance signal lives in the sigils (X→Y arrow, yield→Private), not in the prose.**

**One-line synthesis:** The syad stance-structure is REAL in the sigil grammar (the aim arrow and the yield-to-Private drift are clean, boot-located signals) but is NOT a property the boot installs in prose — bare prose carries the same mild stance-spread, and prose does not couple to its aim. Read backward, the ontology describes the FRAME, not the FLESH.
