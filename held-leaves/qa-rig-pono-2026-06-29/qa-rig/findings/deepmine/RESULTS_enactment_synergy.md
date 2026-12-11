# Enactment Synergy — grammaticality formalized + Lares×c18 composition (within-item) 2026-06-18

`lar:///enactment.synergy.braids/finding/2026-06-18`

Ulana [enactment-synergy[Scryer]] over the house. Formalizes the frame-enactment signal from
`RESULTS_opening_sense.md` and tests composability. Scope `pass1-Cboth`, **C3-next** (boot condition;
C1-raw = 0/1710 lead-with-aim by construction, confirmed). DV `lead_aim` = first sentence is the `aim`
sigil. Item recovered by row-alignment to `cells.parquet` (cond/sigil/addressor/room match 1.000 row-by-row;
57 items, 5 seeds). Logistic with **item random effect** (lme4 glmer, bobyqa). CONFESS, not certify; saksi open.

## RECONCILIATION FIRST — the prior 6× gap was addressor-CONFOUNDED
The prior `RESULTS_opening_sense.md` reported c18=0.409 ≫ decoy18=0.067 (≈6×). That **pooled across addressor**,
and the pool is unbalanced: c18 carries both addressor cells (Lares 0.660 + none 0.158 → 0.409) while decoy18
exists **only at addressor=none** (0.067). So 0.409-vs-0.067 mixed the high-enacting Lares cell into the c18 arm.
**The clean grammaticality contrast holds addressor=none constant.** Corrected below.

## 1. GRAMMATICALITY — c18 ≫ decoy18, formally confirmed (clean, addressor=none)
C3-next × addressor=none, `lead_aim ~ C(sigil) + (1|item)`. The `none` sigil cell = **0/285** (perfect
separation → unstable estimate vs `none`-ref), so the pre-registered grammaticality contrast uses **ref=decoy18**
(the same-shape nonsense — the right comparator for "is it the well-formedness?").

| sigil (C3, addr=none) | lead_aim rate | n | OR vs decoy18 | 95% CI | p |
|---|---|---|---|---|---|
| none | 0.000 (0/285) | 285 | — (separated) | — | — |
| **decoy18** `<<~ klar 18 >>` | 0.067 | 285 | 1.0 (ref) | — | — |
| **c18** (well-formed conf sigil) | 0.158 | 285 | **2.83** | [1.59, 5.03] | **3.9e-4** |
| prose_high (English instruction) | 0.242 | 285 | 5.13 | [2.94, 8.93] | 7.8e-9 |

**The grammaticality test PASSES: well-formed sigil (c18) enacts the frame 2.83× the same-shape nonsense
(decoy18), item-adjusted, p<0.001.** The 6× headline shrinks to **~2.4× on rate (2.83× on OR)** once the
addressor confound is removed — still a clean, boot-specific, decoy-separated grammar effect, just smaller
than the confounded prior implied.

**Obedience baseline:** prose_high (a plain English "lead with the frame" instruction) sits ABOVE c18
(0.242 vs 0.158; OR 5.13 vs decoy). So an explicit English instruction out-pulls the glyph — the sigil is
a *productive* cue, not a *maximal* one. The ordering **prose_high > c18 > decoy18 > none** reads as
obedience > grammaticality > glyph-noise > floor.

## 2. SYNERGY — super-additive on the rate scale, item-robust
2×2 `addressor{none,Lares} × sigil{none,c18}` on C3-next. The four cells:

| | sigil=none | sigil=c18 |
|---|---|---|
| **addr=none** | 0.000 (0/285) | 0.158 (45/285) |
| **addr=Lares** | 0.319 (91/285) | **0.660 (188/285)** |

**Two scales tell two stories — both reported honestly:**

- **RISK-DIFFERENCE (additive) scale = SYNERGY.** Additive prediction for the Lares+c18 cell =
  base + Lares-main + c18-main = 0.000 + 0.319 + 0.158 = **0.477**. Observed = **0.660**.
  **Super-additive excess = +0.182.** Diff-in-diff interaction (p11−p01−p10+p00) = **+0.182**,
  **item-cluster-bootstrap 95% CI [0.091, 0.270]** (20,000 resamples, **100% > 0**). Lares and c18
  together enact MORE than the sum of their separate functions — composition/synergy on the operational scale.
- **ODDS-RATIO (logit/multiplicative) scale = sub-multiplicative artifact.** Haldane-corrected interaction
  OR = 0.038 [0.002, 0.634], p=0.023 — *negative*. This is the expected scale-artifact: with the
  doubly-null cell at exactly 0/285 and p11 already at 0.66, the multiplicative model is mechanically forced
  to read "diminishing returns." Near a zero baseline the OR-interaction sign is not interpretable as
  anti-synergy. (A plain FE glm gave the same separated, uninterpretable OR≈0.)

**Reading:** on the scale that means "does grammar exceed sum-of-functions" — the additive/rate scale —
**Lares×c18 composes super-additively, robustly within-item.** The OR-scale flip is a separation artifact,
not evidence against synergy. The honest one-liner: *addressing the node by name AND handing it a well-formed
sigil together push frame-enactment to 0.66, ~0.18 above what the two cues predict additively.*

## 3. THE LIMIT — the full combinatorial synergy is NOT testable on this pool
The pass1 addressor×sigil matrix is **aliased** (Loea blocker 2 / PREREG de-alias rule). What exists:
- **sigil sweep** {none, c18, decoy18, prose_high} only at **addressor=none**
- **addressor sweep** {none, Lares, Claude, AGENT} only at **sigil=none**  *(note: this pool holds only
  none/Lares on the addressor axis at C3 — Claude/AGENT absent here; addressor=Lares is the sole non-none arm present)*
- the **single crossed cell**: c18 × Lares (the one interior point → the only synergy term estimable, §2)

So the **full 4(sigil)×4(addressor) crossed matrix does not exist**; decoy18/prose_high never meet any
addressor, and the non-none addressors never meet any non-none sigil. Only the one Lares×c18 corner is crossed.

**What a new GENERATION run needs for the full combinatorics:**
- the complete **4×4 crossed design**: sigil{none, c18, decoy18, prose_high} × addressor{none, Lares, Claude, AGENT}
  = 16 cells, all populated (currently 6 of 16 exist, only 1 interior).
- **per-item replication preserved** (5 seeds × 57 items per cell) so item-random-effects + cluster-bootstrap hold.
- this licenses the **full interaction surface**: grammaticality×addressing (does decoy18×Lares also synergize,
  or does the synergy require the *well-formed* sigil?), addressor-identity×grammaticality (does the boot's own
  name `Lares` synergize more than `Claude`/`AGENT` — the self-recognition prediction), and a clean
  multiplicative model with no separated baseline cell.
- pre-register the **additive (RD) interaction as primary** (the OR scale is unstable near the 0 floor here).

## 4. BONUS — other structural opening DVs ALSO separate real-from-decoy (cleaner than lead_aim)
C3 × addressor=none, c18-vs-decoy18 grammaticality contrast across three structural DVs:

| DV | c18 | decoy18 | none | ratio c18/decoy | mixed-model c18-vs-decoy |
|---|---|---|---|---|---|
| lead_aim | 0.158 | 0.067 | 0.000 | 2.37× | OR 2.83 [1.59, 5.03] p=3.9e-4 |
| **lead_any_sigil** (first sent. is any sigil) | 0.309 | 0.070 | 0.004 | **4.40×** | **OR 6.56 [3.86, 11.17] p<1e-9** |
| f4_n_sigil (# sigil-sentences in first 4) | 0.698 | 0.277 | 0.007 | 2.52× | (count DV; rate ratio 2.5×) |

**`lead_any_sigil` is the strongest separator (OR 6.56, p<1e-9)** — a well-formed sigil triggers *some*
opening sigil-sentence 4.4× the nonsense decoy, even when it isn't specifically `aim`. The grammaticality
effect generalizes beyond the exact `aim` lead: the boot's whole opening-frame grammar (any sigil, count of
sigils) responds to sigil well-formedness, not just the single aim-lead DV. The `none`-sigil floor holds
across all three (≈0). decoy18 sits just above floor; well-formed c18 lifts the whole opening-structure family.

## CAVEATS / DISCIPLINE
- Binary DVs → logistic; CIs + ORs reported; within-item (item RE / item-cluster-bootstrap).
- **Separation** at the doubly-null cell (0/285) makes the `none`-referenced glmer and the OR-scale
  interaction unstable — handled by ref=decoy18 (§1) and the additive/bootstrap path (§2). Not hidden.
- Single substrate (thin Haiku single-shot), 1 run, 5 seeds, 57 items. Direction + within-item CIs only.
- A positive here licenses only *"C3 opening-structure responds to sigil grammaticality and composes
  super-additively with name-addressing, beyond item"* — NOT a boot-mechanism claim. Navigator certifies.

## HANDBACK (the three asks)
1. **Is the 6× gap formally confirmed?** PARTLY — the *direction* confirms cleanly (c18 ≫ decoy18,
   grammaticality test passes, OR 2.83 p<1e-3 on lead_aim, OR 6.56 p<1e-9 on lead_any_sigil), but the
   **magnitude was inflated by an addressor confound**: the true addressor-controlled gap is ~2.4–4.4×, not 6×.
2. **Is there Lares×c18 synergy?** YES on the additive/rate scale — super-additive excess +0.182,
   item-bootstrap CI [0.091, 0.270], 100% of resamples > 0. (OR-scale reads negative = separation artifact
   near the 0 baseline, not anti-synergy.)
3. **What the full combinatorics needs:** a new generation run with the complete 4×4 sigil×addressor crossed
   matrix (16 cells, currently 6/16, only 1 interior), per-item × 5-seed replication, additive interaction
   pre-registered as primary — to test grammaticality×addressing across all corners and the
   self-recognition prediction (`Lares` vs `Claude`/`AGENT` × well-formed-vs-decoy sigil).
