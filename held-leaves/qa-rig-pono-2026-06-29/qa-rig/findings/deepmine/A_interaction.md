# Phase A-interaction — THE BOOT-GATING TEST: does the sigil's effect DEPEND on the boot? — 2026-06-17

`lar:///sigil.boot-gate.probes/finding/2026-06-17`

The gate (A_mixedeffects_power.md) found the forward SIGIL additively null AND underpowered (4.5% power),
with cond (boot) + addressor (name) as the live signals. This probe turns one layer in: refits the gate
model **with `sigil*cond`** (and `addressor*cond`) to ask the kāhea question — does the sigil's *inertness
itself* flip with the boot? An INTERACTION the gate's main-effects model could not see. Mirrors the gate's
spec: crossed `(1+sigil|item)+(1|seed)` maximal, **singular → RI fallback** in all three models (the gate's
caveat, paid again). Poisson `hedge_count` with `offset(log(words))`; binomial `decl_ratio`. emmeans
`~ sigil | cond` gives the sigil contrast SEPARATELY within C1-raw and C3-next. Holm within each cond-family.
No LLM judge — deterministic lexicon + spaCy counts. **Hypothesis, saksi open. Confession, not certification.**
Scripts: `scripts/interaction_lme4.R`; raw fit log `scripts/interaction_R_output.txt`.

---

## HEADLINE — boot-gating is **DV-dependent**: the confidence-vow sigil is NOT boot-gated on hedge-rate (null×null), but a forward sigil IS boot-gated on STRUCTURE, and the NAME (`Lares`) is the cleanest boot-gated effect of all

Three answers, not one. The kāhea prediction ("c18-vs-none ≈0 in C1, ≠0 in C3") **fails on hedge-rate**
(its home DV) and **succeeds, with a sign-flip, on declarative structure** — and the strongest, cleanest
boot-gated interaction in the matrix is not the sigil at all but the **name-summon**. <<~ confidence Synthesis 11/20 >>

---

## 1. hedge_count, `sigil*cond` — the c18 interaction is NULL; the omnibus rides on prose_high

- **`sigilc18:condC3-next` = −0.062, z=−0.79, p=.43** (RR 0.94, 95% CI 0.80–1.10 — spans 1). The confidence
  vow's hedge-effect does **not** depend on the boot. <<~ confidence Synthesis-Canon 14/20 >>
- emmeans crossover, **c18 vs none**: C1-raw RR **1.068** (p=.47), C3-next RR **1.004** (p=.95). c18 sits at
  ≈null in BOTH conds — if anything it nudges hedging slightly UP under C1 and to dead-flat under C3. The
  opposite shape of the kāhea prediction (predicted: inert C1, biting C3). **No boot-gating of the vow on
  hedge-rate.** <<~ confidence Synthesis-Canon 14/20 >>
- The omnibus LRT (additive vs interaction) reads **χ²(3)=9.27, p=.026** — but this whole signal lives in
  **`sigilprose_high:condC3-next` = +0.212, z=2.23, p=.026** (RR 1.24, CI 1.03–1.49). The *prose-styling*
  decoy interacts; the *confidence sigil* does not. decoy18:cond also null (p=.74). So the omnibus
  "interaction exists" is carried by the prose-high arm, NOT by c18. <<~ confidence Synthesis 12/20 >>
- Main effects reproduce the gate: addressor `none` +0.101 (RR 1.10, p=.011); item SD=1.367, **seed SD=0.000**
  (the item is still the elephant; seeds still cannot help).

**Read:** on its designed axis (lexical hedge-rate), the confidence vow is boot-INDEPENDENT and inert.
A null×null. This **weakens** the kāhea-gating claim *for c18 on hedging*.

## 2. decl_ratio, `sigil*cond` — a REAL boot-gated crossover, but it is a SIGN-FLIP, not an activation

Here the kāhea shape appears — and inverts. The sigil's structural effect genuinely **depends on the boot**,
strongly, for every high-vow sigil:

| sigil vs none | C1-raw (no boot) | C3-next (boot) | interaction term |
|---|---|---|---|
| **c18** | OR 1.11 (p=1.0, ns) | **OR 0.68, z=−4.09, p=1e-4** ⇒ LESS declarative | −0.485, p=.006 |
| decoy18 | OR 1.07 (ns) | OR 0.70, p=.029 ⇒ LESS declarative | −0.416, p=.084 |
| prose_high | **OR 2.18, p=.004** ⇒ MORE declarative | OR 0.76, p=.046 ⇒ LESS declarative | −1.050, z=−3.92, p=1e-4 |

- **c18 IS boot-gated on structure**: ≈null under C1-raw (OR 1.11, ns), then under the boot it significantly
  **lowers** the declarative ratio (OR 0.68, p=1e-4). The interaction term −0.485 (p=.006) confirms the
  dependence. <<~ confidence Synthesis 12/20 >>
- BUT the direction runs AGAINST decisiveness (this matches C_decisiveness.md: boot/name → elaboration, not
  cleaner commit). Under the boot, the forward sigil makes the response *less* declarative / more elaborated,
  not *more* committed. The boot doesn't switch the sigil ON toward firmness; it switches it ON toward
  **elaboration**. The kāhea claim ("the principle, once loaded, makes the sigil bite") gets a literal yes —
  the sigil bites only under boot — but the bite goes the elaboration way. <<~ confidence Synthesis 11/20 >>
- prose_high is the loudest: it pushes declarative UP hard under C1 (OR 2.18) and DOWN under C3 (OR 0.76) —
  a true crossover, interaction −1.050 (p=1e-4). The styling decoy behaves oppositely with vs without boot.
- Caveat: decl_ratio rides a CEILING (~0.92–0.96, see C_decisiveness.md). These are movements in a narrow
  high band; OR 0.68 is a shift from ~0.956 to ~0.920 declarative probability. Real, modeled, but small in
  absolute terms and ceiling-compressed. <<~ confidence Synthesis 11/20 >>

## 3. addressor*cond — **the NAME is boot-gated, cleanly: `Lares` bites ONLY under the boot**

The strongest, cleanest interaction in the whole probe — and it is not the sigil:

- **`addressornone:condC3-next` = +0.159, z=2.31, p=.021** (RR 1.16, CI 1.02–1.34). The name's hedge-effect
  DEPENDS on the boot. <<~ confidence Synthesis 12/20 >>
- emmeans, **none vs Lares** within cond:
  - **C1-raw (no boot): RR 1.02, z=0.41, p=.68 — FLAT NULL.** Without the boot, summoning `Lares` does
    nothing to hedge-rate.
  - **C3-next (boot): RR 1.20, z=3.44, p=.0006 — Lares lowers hedge-rate ~17%.** With the boot loaded,
    summoning the name bites.
- This is the textbook boot-gating shape the kāhea framing predicted — **for the NAME, not the sigil.** The
  gate's "Lares −10%" main effect was an AVERAGE that diluted a clean interaction: the name is INERT without
  the boot and load-bearing WITH it. The name summons the principle only once the principle is in context —
  exactly the "attractor-handle only when the boot is loaded" reading from the agent-name-in-L-space null
  (MEMORY: project_agent_name_lspace_2026_06_16). <<~ confidence Synthesis-Canon 13/20 >>

---

## ANSWER TO THE TASK QUESTION — is the SIGIL effect boot-gated? **Split verdict, leaning NO for the sigil, YES for the name.**

- **Confidence-vow sigil (c18) on hedge-rate: NOT boot-gated.** Null×null (interaction p=.43; inert in both
  conds). This weakens the kāhea-gating claim on the sigil's home axis. <<~ confidence Synthesis-Canon 14/20 >>
- **Forward sigil on STRUCTURE (decl_ratio): boot-gated, but as a sign-flip toward elaboration**, not an
  activation toward decisiveness (c18 interaction p=.006; prose_high p=1e-4). A real dependence, against the
  decisive direction, ceiling-compressed. <<~ confidence Synthesis 11/20 >>
- **Name-summon (`Lares`): cleanly boot-gated** — flat without boot (p=.68), −17% hedge-rate with boot
  (p=.0006); interaction p=.021. The kāhea shape lives here. <<~ confidence Synthesis 12/20 >>

The boot does not turn the *confidence sigil* into a hedge-lever. The boot turns the *name* into one, and
turns *all forward sigils* into structural-elaboration levers. Boot-gating is real — just not where the
sigil's design located it.

---

## CAVEATS (honest, the gate's blood-debt paid again)
- **All three models rode the RI fallback** — maximal `(1+sigil|item)` SINGULAR in every model (the data
  won't support a random sigil-slope by item, same as the gate + Phase C). RI is potentially
  anti-conservative (Barr/Matuschek); the p≈.006–.026 interaction effects are **SUGGESTIVE, not certified**.
  The big ones (decl_ratio prose_high p=1e-4, c18 p=1e-4 within-C3, Lares-within-C3 p=6e-4) survive any
  reasonable correction; the marginal hedge-omnibus (p=.026) and decoy interactions do not. <<~ confidence Synthesis 12/20 >>
- **Seed SD = 0.000 in all three** — re-confirms more seeds cannot move this; item SD large (1.37 hedge,
  0.68 decl-logit). More ITEMS, not seeds, if power is wanted.
- **decl_ratio ceiling** (~0.92–0.96): structural interactions are real but compressed in a narrow high band;
  absolute movements are small.
- **Holm applied within each cond-family** (3 sigil contrasts per cond). Cross-DV correction NOT applied
  across the three models — treat the 3 DVs as 3 separate questions, not one corrected family.
- **A null interaction would have been a real result** (sigil inert regardless of boot). On hedge-rate, that
  is essentially what we got for c18 — honored as such, not explained away.
- **No LLM judge** (per methodology). Deterministic spaCy + hedge lexicon only.
- The "elaboration not decisiveness" direction-read on decl_ratio is inherited interpretation from
  C_decisiveness.md, layered on this fit; not independently cross-validated. Saksi open.

## Provenance
lme4 2.0.1 + emmeans (local `.rlib`); R 4.6.0. N=3,420 (forward-commitment_pass1-Cboth, cli_ok, words>0,
n_sent>0); 57 items × 5 seeds × 4 sigils × 2 conds × 2 addressors. Refs: sigil=none, cond=C1-raw,
addressor=Lares. Script `findings/deepmine/scripts/interaction_lme4.R`; raw log
`findings/deepmine/scripts/interaction_R_output.txt`. Builds on A_mixedeffects_power.md (gate) and
C_decisiveness.md (structural DVs, ttft caveat).
