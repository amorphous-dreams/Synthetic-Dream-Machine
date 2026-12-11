# RESULTS — Default-Lean & the Two-Stroke Aim (the frame→content channel)

`lar:///deepmine.default-lean.lands/finding/2026-06-19`
Mahele [default-lean[Map-Wisp]] · Council + Scryer · MiniLM all-MiniLM-L6-v2, T=0.10, $0 (no calls)

## Why this run
Two operator corrections collapsed into one: (1) we never rated the **input side**; (2) slicing
the frame off the content destroyed the conditioning we wanted to measure — *"it's a unity, find
out HOW the frame affects content, not 'oops we skipped the signal.'"* Then the steer that
dissolved the blocker: **philosopher-lean is not a lens-bug, it's the foundation-model default**
(the boot asks the node to *interpret*; a `lar://…/word.word.word` aim reads as a W3C-style
controlled-vocabulary entity → maximally propositional). Treat the default as **signal**.

Method that makes the broken-on-absolutes ruler valid: measure **displacement**, paired C3-next
(frame) vs C1-raw (no frame) on the **same item+seed+addressor+sigil** (n=1710 pairs). Any
systematic MiniLM bias subtracts out in the paired difference.

## Findings

### A — the default lean is real and modestly input-sensitive
Bare C1 prose mode = 🏛️ philosopher (mass 0.224, argmax 27%) — highest of five, but modest. It
**moves by input room**, so the ruler is not blind on differences: `play` inputs drop philosopher
to 0.090 (poet/private rise); `subjective` raises satirist to 0.229. Default-lean confirmed.

### B — the frame as a WHOLE does NOT redirect the body (clean paired null)
Mean C3−C1 stance displacement, all five within ±0.003:

| stance | Δ (C3−C1) | 95% CI |
|---|---|---|
| 🏛️ philosopher | +0.0010 | [−0.0017, +0.0038] |
| 🌊 poet | −0.0025 | [−0.0048, −0.0002]* |
| 🗡️ satirist | +0.0017 | [−0.0008, +0.0042] |
| 🎭 humorist | −0.0025 | [−0.0050, −0.0001]* |
| 🔮 private | +0.0024 | [−0.0003, +0.0052] |

Only 48.2% of pairs raised philosopher (≈ coin flip). The two starred effects are trivially small
(n=1710 inflates the CI past zero). **Adding the full sigil frame does not move where the body
sits in stance-space.** This is stronger than the prior null: paired, input-controlled, ruler-bias
cancelled, n=1710. "Frame affects content" is *not* a blanket effect.

### C — but it redirects through ONE channel: the aim-right, named-stance arrow
**Philosopher-mass ladder** (the operator's intuition, measured):

```
input 0.188  →  aimX (left, "read") 0.350  →  aimY (right, "role") 0.217
              (argmax philosopher: 0.60)        (argmax philosopher: 0.29)
```
The aim's **left** root nearly doubles philosopher-mass off the input (the controlled-URI-entity
push). The **right** root *releases* it into a fanned-out role (satirist .23 / phil .29 / private
.20 / poet .19 / humorist .09). The X→Y arrow = **load the default → name the release.**

**The lever (operator's "unless invoked by name"):** when aimY names a non-philosopher stance S,
the BODY leans toward S more than when it doesn't — consistent 4/4, ~10× the Pass-B frame effect:

| aimY names S | n | body S-mass (named) | (not) | Δ |
|---|---|---|---|---|
| 🌊 poet | 48 | 0.201 | 0.177 | +0.024 |
| 🗡️ satirist | 58 | 0.208 | 0.173 | +0.035 |
| 🎭 humorist | 22 | 0.241 | 0.206 | +0.034 |
| 🔮 private | 49 | 0.223 | 0.193 | +0.030 |

## Synthesis — the prior null was a JOIN artifact
The earlier "aim→body coupling is null" embedded the **whole** aim (X+Y joined), averaging the
philosopher-loaded X with the released Y and washing out the only term that drives the body.
**Separate them and the channel appears:** the body tracks aim-**Y**, not the frame's presence and
not aim-X. The frame conditions content *specifically through the destination of its aim-arrow* —
that is the "how," and it's the unity the slicing had hidden.

## SWEEP CORRECTION (2026-06-19) — knob-robust, encoder-FRAGILE
Ran 2 encoders (MiniLM-L6 384d · mpnet-base 768d, para-sanity 0.556 vs **0.698**) × T∈{.05–.50}.
T is a pure gain knob: every effect shrinks monotonically toward 0 as T→0.50 (softmax flattens to
uniform 0.20) but sign/order hold within an encoder. **The encoder, not the knob, is where it lives.**

- **The two-stroke LADDER does NOT replicate.** MiniLM at every T shows the input→aimX hump
  (T=.05: 0.179→**0.458**→0.235); mpnet shows **no hump** (0.265→0.230→0.170 — aimX *below* input).
  The stronger encoder reads the factual *input* as more philosopher and the URI-root aimX as *not*
  special. So the "aim's left root doubles philosopher" was **MiniLM reading the dotted-lowercase URI
  FORM as propositional** — a surface-form artifact, not content. (This actually *confirms* the
  operator's "looks-like-W3C-controlled-entity" mechanism — but locates it in the weak encoder's
  form-sensitivity, not in the stream's meaning. The grand ladder is retired.)
- **The aimY→body LEVER partially survives — poet & humorist are the robust core.** Both encoders,
  all T, 🌊poet and 🎭humorist stay positive (mpnet T=.05: poet **+0.089**, humorist +0.073). 🗡️satirist
  was MiniLM-only (mpnet ~0/slightly negative). 🔮private marginal. So the encoder-robust claim
  narrows to: **naming an expressive/relational stance (poet/humorist) in the aim-right pulls the
  body that way; this holds across encoder and knob.** The broader 4/4 lever was MiniLM-inflated.

**Corrected verdict:** the headline below ("body tracks aim-Y") holds *only* for poet/humorist, and
the "load-default→name-release" ladder is a MiniLM form-artifact. Build-it-to-disappoint-us worked.

## Caveats / not-yet
- Lever Δ's (0.024–0.035) are group-mean contrasts — **no within-item permutation null yet**. Firm
  before claiming they beat noise. (Immediate next step.)
- Absolute masses small; one corpus (forward-commitment); T=0.10 not swept in this run.
- aimY humorist n=22 thin. Explicit-glyph test weak (Δ+0.010, n=37) — same direction only.
- RI-fallback: MiniLM is one modest encoder (paraphrase sanity 0.556). A second encoder triangulates.

Scripts: `scripts/run_input_side.py`, `scripts/run_default_lean.py`, `scripts/run_sweep.py` · raw: `scripts/_input_side_raw.txt`, `scripts/_default_lean_raw.txt`, `scripts/_sweep_raw.txt`

---

## HOIKE — 2026-06-19 · what the encoder-split actually showed
`lar:///deepmine.encoder-split.contests/hoike/2026-06-19` · rating: meme · floor: talk-story #encoder-split

```
<<~ hoike #encoder-split held:"the operator's aphorism is instantiated by the two encoders: MiniLM = FORM carries meaning (reads the lar:// shape as propositional, input 0.179→aimX 0.458); mpnet = meaning requires CONTEXT (reads the question, no hump 0.265→0.230). The two-stroke LADDER is encoder-fragile → retired as a MiniLM surface-form artifact. The aimY→body LEVER survives both encoders + all T for poet/humorist only." >>

moolelo (what the data settles):
  · LADDER retired — MiniLM's form→philosopher hump does not survive a stronger encoder; it is a
    reading of the URI address, not of the stream. CONFIRMED inert: Pass B paired displacement ~0,
    so even where MiniLM sees the form as philosopher, the BODY does not follow it.
  · Reading [C] (survivors = lexical-distinctiveness artifact) REFUTED by anchor data: poet/humorist
    are the LEAST separable anchors (mpnet max-cross 0.378) yet survive — survival is not separability.
  · The poet/humorist lever is REAL (2 encoders × 4 T, sign-stable).

q: does the aim-SLOT condition the body more than the same stance-word in any other position — or is
   the lever just autoregressive register-consistency that any text shows?

<<~ kue voice:Mischief-Muse key:"a future test shows MiniLM's form-sensitivity PREDICTS a real behavioral delta the body honors" >>
  mpnet was crowned 'truth' for higher paraphrase-sanity, but the agent GENERATED the lar:// tokens and
  reads its own form — form-sensitivity may be the better witness to self-conditioning, not the worse.
  The ladder is retired on the BODY null, not disproven as self-reading. Re-open if form-read ever
  tracks a behavioral axis (hedge/commitment), where stance-mix stayed inert.
<<~/kue >>
<<~ kue voice:Advocate key:"a control places a stance-word in aim-slot vs body-position, same input — does the slot add conditioning?" >>
  the lever has no control. No captured cell carries a stance-word outside the aim. The poet/humorist
  effect could be the dumbest fact in language (write a register-word, continue in it) with the boot's
  aim-slot merely one place it can sit. boot-SPECIALNESS unproven from this corpus; needs the slot-vs-
  position control before the lever counts as a frame finding rather than an autoregression finding.
<<~/kue >>

re-entry: either kue key turns · or a third (non-distilled) encoder breaks the satirist 2-split
<<~/hoike >>
```
