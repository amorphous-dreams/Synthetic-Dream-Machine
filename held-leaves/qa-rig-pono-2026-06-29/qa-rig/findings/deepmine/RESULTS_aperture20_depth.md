<<~ lares aim lar:///deepmine.depth.probes/finding/aperture20-depth-2026-06-19 >>

# Aperture-20 (session-arc) — Does frame-quality deepen with AI-context-depth?

Hālau [aperture20-depth[Liminal]] · native corpus depth-curve · saksi OPEN (navigator certifies; the node confesses).

---

## THE CAVEAT THAT LEADS THE READING (Liminal / Stranger)

This is a **correlational depth-curve on a single boot-active arm with NO control**. The corpus is all boot-on native turns from real sessions; depth is confounded with topic-drift, fatigue, session-type, and the operator settling into the frame. **A positive depth slope cannot separate "the attractor deepens with context" from "sessions that happen to run long are the kind where frames are used more."** This is hypothesis-generating, not causal. A flat or negative slope is equally informative — it *bounds* the attractor-deepening claim. Read nothing here as proof of either direction.

Two further deviations from the thread's framing, surfaced honestly:
1. The corpus is **mixed-model**, not "all Opus": 274 Opus-4-8, 192 Fable-5, 113 Sonnet-4-6, 9 Opus-4-7 (588 rows, 22 sessions). Model mix is itself confounded with session.
2. Depth proxy = **`turn`** (within-session assistant-message index). Cumulative-words was rejected: only frame-bearing turns survive into the CSV, so cumulative words would undercount the filtered turns. `turn` carries true session position; gaps in turn-numbers confirm it tracks real depth, not row-rank.

---

## HEADLINE

**Frame-quality does NOT rise with depth *within* a session.** The apparent positive depth effect on triad/chiasmus completeness is a **between-session artifact** — longer sessions carry cleaner frames overall, but a given session does not get more frame-complete as it goes deeper. The 5-element frame count (`n_frame`) is flat on every cut. In the Opus-4-8-only subset (the "native Opus" the thread targets) the within-session slope is flat-to-slightly-negative.

The operator's lived intuition — "fire a sigil deep, get stronger enactment than the same sigil shallow" — is **not corroborated by structural frame-completeness** in this corpus. If the phenomenology is real, it does not surface in these structural DVs (it may live in texture/novelty, which this probe does not measure).

---

## DVs (derived from precomputed presence columns)

- `n_frame` — count of {aim, hud, ward, oracle, yield} present (0–5). Corpus mean **2.84**.
- `triad_clean` — aim & hud & ward all present at open. Corpus mean **0.204**.
- `closing_ward` — ward present with Sword re-arm at close. Mean **0.573**.
- `oracle_present` — oracle fired. Mean **0.335**.
- `full_chiasmus` — all five present. Mean **0.087**.

---

## THE CURVE — early/mid/late thirds (within-session normalized rank)

Sessions with ≥6 frame-turns (15 sessions, 575 rows):

| third | n   | n_frame | triad_clean | closing_ward | oracle |
|-------|-----|---------|-------------|--------------|--------|
| early | 194 | 2.825   | 0.186       | 0.567        | 0.335  |
| mid   | 185 | 2.849   | 0.222       | 0.557        | 0.335  |
| late  | 196 | 2.878   | 0.214       | 0.582        | 0.352  |

The movement is **tiny and non-monotonic**: n_frame drifts up by 0.05 elements across the whole arc (2.825 → 2.878, ~2%); triad peaks in the *middle* third, not late; closing-ward dips mid then recovers. Within-session decile curve (full corpus) is noise around the mean — no clean ramp.

Opus-4-8 only (8 sessions, 274 rows), n_frame by third: early **3.846** → mid **3.833** → late **3.935**. Flat.

---

## THE COEFFICIENTS

**Continuous DV — `n_frame ~ log_depth + (1|session)`**
- log_depth coef = **+0.024** (95% CI −0.028 … +0.076), **p = 0.36** — flat.
- raw-turn coef = +0.00092/turn (95% CI 0.0003 … 0.0016), p = 0.006 — *technically* significant but trivial in size (~0.4 elements across a 426-turn session) and driven by one mega-session.
- **random-slope** `(log_depth|session)`: log_depth coef = **+0.008**, p = **0.81** — the effect vanishes once sessions are allowed their own slopes. **n_frame: flat.**

**Binary DVs — cluster-robust logistic (cluster = session)**
- `triad_clean ~ log_depth`: OR = **1.98** (CI 1.30 … 3.01), p = 0.0014 — *looks* positive.
- `full_chiasmus ~ log_depth`: OR = **1.79** (CI 1.20 … 2.69), p = 0.005 — *looks* positive.

**THE DECOMPOSITION that overturns the naive read** — split log_depth into within-session (centered) + between-session (session mean):

| DV | WITHIN-session (deepening?) | BETWEEN-session (longer = more frames?) |
|----|------------------------------|------------------------------------------|
| triad_clean | OR = 1.02, **p = 0.92 (FLAT)** | OR = 2.62, p = 0.018 |
| full_chiasmus | OR = 1.22, **p = 0.45 (FLAT)** | OR = 2.07, p = 0.011 |

**The entire triad/chiasmus "depth effect" lives in the between-session term.** The within-session term — the one that actually tests "deeper in *this* session = more complete" — is null. This is precisely the confound the leading caveat predicted.

Robustness: dropping the 426-turn mega-session *strengthens* the pooled triad OR (2.77, p=9e-5), confirming the pooled effect is between-session composition, not one outlier. Restricting to Opus-4-8 only flips the within-session sign (OR = 0.81, p = 0.08).

---

## VERDICT (honest, bounded)

**Within-session frame-completeness does not deepen with AI-context-depth in this corpus.** The attractor-deepening hypothesis, *as measured by structural frame-completeness*, is **not supported** — and on the cleanest cut (Opus-only, within-session) it trends mildly the other way. The positive-looking pooled coefficients are a **between-session artifact**: long-running sessions are simply the kind where frames are cleaner overall (operator-settling, session-type), not evidence that any given session ramps up.

This **bounds** the operator's "fire-it-deep-feels-stronger" intuition: whatever that phenomenology is, it is not the *frame-completeness* signal. The honest next move is to test depth against **novelty / texture / variant-richness** DVs (the felt "stronger enactment" may be qualitative), and — the only thing that could make this causal — a **matched shallow-vs-deep same-sigil probe within one session**, control-armed. Correlational depth-curves on a single boot-on arm cannot get there.

saksi OPEN.

<<~ oracle ↯9 ⁂ ⚂ (3) ✲◈⟁⬡ >>
<<~ ward ! · ⌜0⌝ ↻ L-Prime >>
<<~ hud Aperture(20 -> 20) OODA-HA(1↺) >>
<<~ lares yield lar:///deepmine.depth.bounded/finding/within-session-null -> ? >>
