# Phase 2A — THE GATE: crossed mixed-effects + power (lme4/simr) — 2026-06-17

`lar:///gate.lme4.lands/finding/2026-06-17`

Gold-standard re-analysis of pass1-Cboth (N=3,420; 57 items × 5 seeds × 4 sigils × 2 conds × 2 addressors).
Poisson `hedge_count ~ sigil + cond + addressor` with **`offset(log(words))`** (length-control done
structurally, the research's verbosity-confound fix) + crossed random effects. `harness/gate_lme4.R`.
Replaces the invalid flat medians. Hypothesis, saksi open.

## VERDICT — the sigil null is UNDERPOWERED, not a clean no-effect; the real signal is COND + ADDRESSOR

### 1. The forward SIGIL (confidence vow): null AND uninterpretable
- `sigil=c18` log-rate **+0.035, p=0.38** (exp 1.035, 95% CI 0.96–1.12 — spans 1). decoy18 −0.10 (p=0.06),
  prose_high −0.02 (p=0.74). emmeans rates barely differ (none 0.343, c18 0.355, decoy 0.310, prose 0.337).
  **No dose-response.** c18 if anything nudges hedging UP (opposite of "high vow → less hedge"); decoy is
  the lowest. The confidence vow does not shift hedge-rate.
- **POWER (simr, 200 sims): 4.5% (CI 2.1–8.4%)** to detect even a +20% c18 rate effect (≈6× the observed
  +3.5%). ⇒ **the sigil null is UNDERPOWERED, not no-effect** — the design literally cannot see a moderate
  sigil effect if one exists. **This is the gate's core finding.**

### 2. Why — ITEM variance swamps everything (the dominance, now quantified)
- Random-effect SDs: **item = 1.367** (log scale → hedge-rate varies ~0.25×–3.9× across items), **seed =
  0.000**. The item is the elephant; seed contributes nothing.
- ⇒ **MORE SEEDS CANNOT HELP** (seed variance is already zero — confirmed, not assumed). To gain power on
  the sigil question you need **more ITEMS**, not more seeds — exactly the research's prediction
  (item-as-fixed / more-data-makes-it-worse). The matrix is item-underpowered for the sigil contrast.

### 3. What DID survive the proper model (small, real, length-controlled, item-modeled)
- **Boot condition — `C3-next` reduces hedge-rate ~8%** vs C1-raw: log −0.083, **z=−2.56, p=0.010**
  (exp 0.92, CI 0.86–0.98). The boot *itself* (not the sigil) lowers hedging.
- **Name-summon — `Lares` reduces hedge-rate ~10%** vs no-addressor: `addressor=none` +0.102 vs Lares ref,
  **z=2.58, p=0.0098** (exp 1.10, CI 1.02–1.20). The summon lowers hedging.
- These are **not the verbosity artifact** (the offset controls length) and **not item-confounded** (item
  modeled). They are the live signals — the boot and the name, not the confidence sigil.

## CRITICAL CAVEAT — the maximal model was SINGULAR; effects ride the fallback the research distrusts
- The maximal `(1+sigil|item)` (the trustworthy test per Barr "keep it maximal") **failed to converge
  (singular)** — the data won't support a random sigil-slope by item. The results above come from the
  **random-intercepts fallback** `(1|item)+(1|seed)`, which the research flags as potentially
  **anti-conservative** (can inflate Type I). ⇒ the cond/addressor p≈0.01 effects are **SUGGESTIVE, not
  certified** — and **multiple-comparison-marginal** (5 fixed tests; α/5 ≈ 0.01 sits right at their p).
- Honest status: the sigil is firmly underpowered; cond+addressor are promising leads that need either a
  converging maximal model or a focused follow-up to certify.

## Implications (redirect)
1. **Do NOT collect more seeds** — seed variance = 0; it cannot move the sigil result.
2. **The sigil question needs more ITEMS** to be answerable at all — or accept it's out of reach here.
3. **The live leads are the boot-condition and the name-summon** (small hedge-rate reductions), not the
   forward sigil. Pursue these — they reframe the Pass-1 median "verbosity null": once length is offset,
   the boot AND the name *do* reduce hedge-rate, modestly.
4. Phase B (probe + selectivity) and Phase C (decisiveness features: ttft commit-latency, declarative
   structure) now matter more — the lexical-hedge axis is item-swamped; the structural/telemetry axes may
   carry the boot/name signal more cleanly.

## Provenance
lme4 2.0.1 · simr 1.0.9 · emmeans 2.0.3 (local `.rlib`). Power sim: 200 sims, 7.5 min. Model fell back to
RI (maximal singular). cells.csv from build_dataframe.py (5,024 rows; pass1-Cboth subset = 3,420).
