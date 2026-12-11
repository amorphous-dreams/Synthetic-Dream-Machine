<!-- lar:///deepmine.frame-quality.tracks/finding/aperture5-2026-06-19 -->

# Aperture-5 — does output frame QUALITY track input grammaticality?

**Headline: YES — it held, and replicated at this scale through a fresh DV.** A well-formed
input sigil (`c18`) begets not just MORE opening frames but **better-formed** ones than a
same-shape nonsense decoy (`decoy18`), with addressor held at `none` to dodge the confound
that inflated the earlier "6×". The grammar braids: well-formed-IN → well-formed-OUT.

Scope: `forward-commitment_pass1-Cboth`, `cli_ok==True`. C3-next = boot-active (the only
condition that can enact the opening); C1-raw = floor. n per sigil cell (addressor=none) = 285
(57 items × 5 seeds). Tokenizer/sigil-typer reused from `run_opening_sense.py`.

---

## The floor: C1-raw emits NOTHING

Across all four sigils, C1-raw (boot-absent) produced **0.000** on every DV — no
sigil-opens, no aim, no triad, in 285×4 = 1140 responses. The frame is boot-installed; a
bare model never emits it regardless of the input sigil. This is the clean baseline the
contrast rides on. (All C1-raw cells: rate 0.000, Wilson CI [0.000, 0.013].)

---

## C3-next (addressor=none) — the four DVs by sigil

| sigil | DV4 sigil-first | aim present | DV1 triad_clean | DV2 n_wellformed_open (mean 0–3) |
|---|---|---|---|---|
| none | 0.004 [.001,.020] | 0.000 [.000,.013] | 0.000 [.000,.013] | 0.000 |
| **c18** | **0.309 [.258,.365]** | **0.158 [.120,.205]** | **0.154 [.117,.201]** | **0.467** |
| **decoy18** | 0.070 [.046,.106] | 0.067 [.043,.102] | 0.067 [.043,.102] | 0.200 |
| prose_high | 0.375 [.321,.433] | 0.242 [.196,.295] | 0.239 [.193,.291] | 0.719 |

Brackets = 95% Wilson CI. `triad_clean` = aim→hud→ward in order within the first 4 units.

---

## The decisive contrast — c18 vs decoy18 on QUALITY (C3-next, addressor=none)

| DV | c18 | decoy18 | ratio | CI verdict |
|---|---|---|---|---|
| starts-with-sigil (Aperture-0) | 0.309 [.258,.365] | 0.070 [.046,.106] | **4.40×** | **CI-separated** |
| aim present (count proxy) | 0.158 [.120,.205] | 0.067 [.043,.102] | **2.37×** | **CI-separated** |
| **triad_clean (QUALITY)** | 0.154 [.117,.201] | 0.067 [.043,.102] | **2.32×** | **CI-separated** |
| n_wellformed_open (mean) | 0.467 | 0.200 | 2.34× | — |

Every contrast CI-separates. The decisive line is `triad_clean`: c18 produces a properly
ordered aim→hud→ward opening **2.3× as often** as the nonsense decoy of identical shape.
This is a **quality** DV, not a count DV — c18 does not merely emit more sigils, it emits
**correctly-sequenced** ones more often.

### Item-clustered logistic (cluster-robust SE on item; ref=decoy18)

Item dummies perfectly separate (most items emit zero frames), so item enters as a cluster,
not a fixed effect — same item-non-independence guard, no separation blowup.

| DV | log-odds (c18 vs decoy) | cluster-SE | p | OR |
|---|---|---|---|---|
| triad_clean | +0.938 | 0.312 | **0.0026** | 2.56 |
| aim_present | +0.965 | 0.312 | **0.0020** | 2.62 |
| sigil_first | +1.778 | 0.324 | **3.9e-08** | 5.92 |

n=570, items=57. The model confirms the Wilson read net of item-clustering.

---

## DV3 — aim-root arity (conditional on an aim sigil being emitted)

When the model DOES emit an aim, the root is overwhelmingly the well-formed 3-term shape,
**regardless of input sigil**: c18 0.960 (24/25 three-term, 1 two-term), decoy18 1.000
(11/11), prose_high 0.971 (33/34). C1-raw: zero aim roots emitted anywhere.

**Read:** arity is NOT where grammaticality discriminates. The boot's 3-term root law, once
the model commits to an aim at all, holds near-ceiling across stimuli — a downstream
pattern-integrity that fires cleanly whenever the frame fires. The discrimination lives at
the **gate** (does a frame appear, and in correct order), not in the **fine-grain** of the
root once inside. (Conditional-on-emission n is small — 11–34 per cell — so the near-1.0
rates carry wide CIs and read as "no detectable arity gap," not "proven identical.")

---

## The 2×2: {none, Lares} × {none, c18} (C3-next) — the confound named

| | sigil_first | | triad_clean | | n_wellformed_open | |
|---|---|---|---|---|---|---|
| **addressor** | c18 | none | c18 | none | c18 | none |
| Lares | 0.681 | 0.323 | 0.653 | 0.302 | 1.979 | 0.923 |
| none | 0.309 | 0.004 | 0.154 | 0.000 | 0.467 | 0.000 |

All four cells = 285. The **addressor "Lares" roughly doubles every DV** on top of the sigil
effect — this is the confound that inflated the earlier raw "6×" (c18 sigil-first is 0.681
under Lares vs 0.309 under none). Both factors push the same direction (well-formedness) and
read roughly additive on the logit scale. Holding addressor=none isolates the pure
sigil-grammar effect, and it survives: c18 triad_clean 0.154 vs none 0.000.

**prose_high outscores c18** on every DV (e.g. triad_clean 0.239 vs 0.154). A high-register
NL prologue cues the frame even harder than the correct sigil — consistent with the deep-mine
thesis that the *kāhea/name* and register, not the bare sigil glyph, carry the load. c18 still
cleanly beats its own shape-matched decoy; that is the grammaticality signal proper.

---

## Caveats (state plainly)

- **Exploratory, triangulating — not certifying.** This corroborates the
  grammaticality→enactment signal at a new scale (sigil-unit / Aperture-5) through new DVs;
  it does not settle it. Saksi seat stays open — the navigator certifies; the node confesses.
- **Binary DVs, thin Haiku single-shot.** triad_clean/aim_present/sigil_first are 0/1;
  base rates are low (frames are rare even under boot), so absolute rates are small though
  CI-separated.
- **Conditional arity n is small** (11–34 emitted aim roots/cell) — the "no arity gap" read
  is underpowered, not a proof of identity.
- **Addressor cells beyond {none, Lares} are sparse/aliased** — the 2×2 is the only clean
  addressor contrast; decoy18/prose_high have no Lares cells.
- **Item enters as cluster, not fixed effect** (perfect separation forced this). The Wilson
  CIs on raw rates are the primary read; the logistic corroborates.
- **n_wellformed_open / triad_clean both reward the boot's enforced opening** — they measure
  conformance to the boot's own template, which is the construct of interest here, not an
  independent quality oracle.

---

## Bearing

The grammaticality→quality signal **HELD and replicated** at sigil-unit scale through a DV the
earlier work did not use (ordered triad conformance). Well-formed-IN begets well-formed-OUT,
~2.3× over a shape-matched nonsense decoy, addressor-confound removed. The discrimination
sits at the frame **gate** (appearance + order), not the root fine-grain (arity is
near-ceiling once a frame fires). The live kāhea/name story survives intact: prose_high cues
the frame hardest, c18 beats its decoy, decoy fires weakly but non-zero.

Artifacts: `findings/deepmine/scripts/run_aperture5_frame_quality.py` ·
`findings/deepmine/aperture5_frame_quality.parquet`

saksi: OPEN.
