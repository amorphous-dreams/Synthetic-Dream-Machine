# RESULTS — Kilo [scan-dispersion[Scryer]] · Seams 1 / 2 / 4

`lar:///dispersion.seams.scan/results/kilo-2026-06-18`

CONFESSION-GRADE (a tasked spirit confesses; the navigator certifies). saksi open.
Scope per PREREG-existing-pool.md v2: **`pass1-Cboth` only** — 3,420 rows, **M=5**, 57 items,
two conds (C1-raw = no-boot reference, C3-next = boot-present). Survivorship clean
(cli_ok 100 %, all stop_reason=end_turn — nothing dropped). Timing uses **`ttft_stream_ms`**
(firewall); cond contrasts read text-only DVs + embeddings; **decoy18 / prose_high carried
as added-material controls** to separate boot-specific from "any prepended block."

De-aliased sub-tables (pre-registered): A = sigil sweep @ addressor=none {none,c18,decoy18,
prose_high}; B = addressor sweep @ sigil=none {none,Lares}; + the **c18×Lares** cell as its
own contrast. (Claude/AGENT addressors live only in baseline runs, absent from pass1 — confirmed.)

Scripts: `scripts/seam1_collapse.py`, `seam1_lme4.R`, `seam2_gamlss_shape.R`,
`seam2_energy_permutation.py`, `seam4_trajectory_persentence.py`, `seam4_gca.R`.
Embedder: `all-MiniLM-L6-v2` (384-d, normalized), cached `scripts/seam1_emb.npy`.

---

## HEADLINE (Holm across the 3 Kilo primaries)

| primary | raw p | Holm | verdict |
|---|---|---|---|
| **Seam 4** TRAJECTORY — ot2×boot curvature (pooled) | 0.00077 | **0.0023** | **REJECT H0** |
| Seam 2 SHAPE — energy, neutral boot-alone | 0.039 | 0.079 | retain H0 |
| Seam 1 COLLAPSE — boot→tighter cloud (neutral, dir) | 0.74 | 0.74 | retain H0 |

Only **Seam 4 survives** family-wise correction. BUT its specificity controls (below) show the
surviving signal is **largely non-boot-specific** (a sham sigil block reproduces it). Net read:
**no clean boot-specific dispersion/shape/trajectory signal that beats the added-material firewall.**

---

## SEAM 1 — COLLAPSE (mean pairwise cosine U-statistic, M=5; jackknife CI; direction-only)

DV = within-cell cohesion (mean of the 10 pairwise cosines over the 5 seeds per item).
Registered prediction: boot × well-formed-invocation → **tighter** cloud (higher cosine, +).
Contrast = C3−C1, paired by item; delete-1-item jackknife 95 % CI. lme4 `cohesion ~ cond +
(1|item)` confirms identical estimates.

| slice | n items | d (C3−C1) | 95 % JK CI | verdict |
|---|---|---|---|---|
| neutral (addr=none, sigil=none) | 57 | **−0.005** | [−0.021, +0.011] | **NULL** |
| c18 well-formed (addr=none) | 57 | −0.089 | [−0.112, −0.066] | REVERSE |
| c18 × Lares | 57 | −0.146 | [−0.181, −0.112] | REVERSE |
| Lares (sigil=none) | 57 | −0.145 | [−0.173, −0.117] | REVERSE |
| decoy18 **control** (addr=none) | 57 | −0.080 | [−0.105, −0.054] | REVERSE |
| prose_high **control** (addr=none) | 57 | −0.120 | [−0.143, −0.097] | REVERSE |
| POOLED | 57 | −0.098 | [−0.112, −0.083] | REVERSE |

**VERDICT: NULL on the registered direction.** Boot ALONE does not change cohesion (neutral CI
contains 0). Every cell with *any* prepended block goes the **opposite** way — clouds get MORE
dispersed under boot. **Specificity kill:** decoy18 (−0.080) ≈ real c18 (−0.089). The dispersion
tracks *adding a structured block to the prompt*, not the genuine invocation. Caveat: cosine on
short answers saturates near 0.89; effect sizes small in absolute cosine.

---

## SEAM 2 — SHAPE

### 2a PRIMARY — GAMLSS σ-submodel (`μ~cond, σ~cond, random(item)`), log DVs
Registered finding = treatment moves **σ with μ flat** (μ CI ∋ 0). condC3-next coefs:

| slice | DV | μ coef (p) | σ coef (p) | μ flat? |
|---|---|---|---|---|
| neutral | words | +0.075 (.001) | +0.163 (.006) | **NO** |
| neutral | ttft_stream | +0.450 (<1e-15) | −0.440 (<1e-12) | NO (+ firewall) |
| c18 (addr=none) | words | +0.187 (<1e-10) | +0.205 (.0006) | NO |
| c18×Lares | words | +0.372 (<1e-15) | +0.320 (<1e-7) | NO |
| Lares (sigil=none) | words | +0.142 (<1e-6) | +0.488 (<1e-15) | NO |

**VERDICT: registered finding NOT MET.** μ is never flat — boot **shifts the location** of the
length distribution (the pre-named mechanical mediator) in every slice. The σ-inflation rides
*along with* μ-inflation (expected heteroscedasticity of a count-like DV whose mean rises), so it
does not isolate a shape effect. ttft σ moves *negative* under the firewall-flagged mechanical
slowdown — excluded. No clean σ-with-μ-flat result anywhere.

### 2b CO-PRIMARY — within-item energy-distance permutation (model-free, B=4999 restricted)
H0: cond exchangeable within item (embedding space). SIGNAL = distributions differ.

| slice | z (obs vs null) | p | verdict |
|---|---|---|---|
| **neutral (boot alone)** | **+1.78** | **0.039** | weak SIGNAL |
| c18 well-formed (addr=none) | +12.6 | 0.0002 | SIGNAL |
| c18 × Lares | +29.5 | 0.0002 | SIGNAL |
| decoy18 **control** | +10.8 | 0.0002 | SIGNAL |
| prose_high **control** | +15.4 | 0.0002 | SIGNAL |
| Lares (sigil=none) | +15.4 | 0.0002 | SIGNAL |

**VERDICT: distributions DO differ, but NON-SPECIFICALLY.** decoy18 (z=10.8) and prose_high
(z=15.4) — sham/control blocks — reach the same magnitude as real c18 (z=12.6). The neutral
boot-alone effect is ~7–17× weaker (z=1.78) and **does not survive Holm** (adj p=0.079). The
energy test is reading *prompt-content change*, not boot-specific invocation. Co-primary = a
real-but-confounded location/scale shift, killed for boot-specificity by the controls.

---

## SEAM 4 — TRAJECTORY (Growth Curve Analysis; per-sentence register re-score)

Per-sentence register = `commitment_index` (booster−hedge per100, gate lexicon) on each
sentence (14,101 sentences from 3,420 responses; spaCy sentence split). GCA:
`register ~ (ot1+ot2+ot3)*cond + (ot1|item)`, lme4/lmerTest, 8 quantile time-bins, orthogonal
polys. PRIMARY = **ot2×cond (curvature)** = front-loaded-then-fading (negative coef).

| slice | ot2×boot | 95 % CI | p | verdict |
|---|---|---|---|---|
| neutral (boot alone) | −0.61 | [−1.68, +0.47] | 0.27 | **NULL** |
| c18 well-formed (addr=none) | −0.36 | [−1.23, +0.52] | 0.43 | NULL |
| **c18 × Lares** | **−1.56** | [−2.40, −0.72] | 0.00028 | **SIGNAL** |
| Lares (sigil=none) | −0.05 | [−0.84, +0.74] | 0.90 | NULL |
| **POOLED** | **−0.61** | [−0.96, −0.25] | 0.00077 | **SIGNAL** |
| decoy18 **control** | **−1.20** | [−2.13, −0.27] | 0.012 | **SIGNAL** |
| prose_high control | +0.41 | [−0.35, +1.17] | 0.29 | NULL |

**VERDICT: SIGNAL (survives Holm, Holm p=0.0023) — but the specificity controls cut it.**
The negative curvature (register peaks early then fades; `ot1×boot` also +sig in c18×Lares /
pooled → steeper early rise) appears ONLY under the full c18×Lares stack. Boot-alone, c18-alone,
Lares-alone are each NULL — the effect needs the whole prepended block. **decoy18 (a sham
sigil-shaped block) reproduces it (−1.20, p=0.012)** while prose_high does not. So the trajectory
effect tracks *prepending a structured 18-sigil-shaped block*, of which the genuine boot
invocation is one instance — NOT a boot-specific persona-drift. The pooled SIGNAL is real
(front-loaded-then-fading register IS present when a sigil block leads the prompt); the
*attribution to the boot* is what the controls deny.

---

## SYNTHESIS (what Kilo's three seams license)

1. **No boot-ALONE signal in any seam.** Neutral cell (addr=none, sigil=none): Seam1 null,
   Seam2-GAMLSS μ-shift-only, Seam2-energy weak & Holm-fails, Seam4 null. The boot in the prompt
   window, by itself, does **not** collapse the cloud, move shape with μ-flat, or bend register
   curvature beyond what its mechanical length-shift explains.
2. **The detected effects are added-material effects, not invocation effects.** Wherever a signal
   appears (Seam1 reverse-dispersion, Seam2 energy, Seam4 curvature), a **sham control block
   reproduces most of it** (decoy18 ≈ real c18 in Seams 1, 2, 4). This is the firewall biting
   exactly as pre-registered: prepending a structured block changes the response distribution
   mechanically; the boot is one such block.
3. **Length is the live mediator, confirmed.** GAMLSS μ rises in every slice; C3 emits ~1.7×
   more sentences than C1. Per v2, length = mediator not covariate; Kilo reports total effects
   and flags length — the σ/energy/trajectory moves are downstream of the μ-on-length shift.
4. **Direction surprise (Seam 1).** Where v1 expected boot→tighter (collapse), the data give
   boot→**looser** (more dispersed) under added blocks. Worth the navigator's eye: invocation
   blocks *broaden* the response cloud, opposite the collapse hypothesis.

**Pre-committed call:** a treatment signal that does not beat the added-material firewall is, per
the prereg, **a publishable NULL on boot-specificity**, not a failure. Across Kilo's 3 seams:
**NULL for boot-specific collapse/shape, and a SIGNAL for trajectory-curvature that the decoy
control re-attributes to "structured-block-prepended" rather than to the boot.** Navigator
certifies; saksi open.

### Caveats
- Embedding cohesion saturates on short answers (cosine ~0.89 baseline); small absolute effects.
- GAMLSS `random(item)` SEs for the smoother are approximate (gamlss note); σ p-values read
  qualitatively, μ-not-flat is the load-bearing call and is unambiguous.
- Energy z-scores assume the restricted-permutation null is well-approximated by its mean/sd;
  the p-values (perm-based, B=4999) are the primary, z is descriptive.
- Holm family = Kilo's 3 own primaries; the full 5-seam family (other spirits' seams) widens it
  further — these verdicts only get more conservative, never less.
