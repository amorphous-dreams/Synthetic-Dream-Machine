# Ablation Rig — what it's for

A rig to test whether the **Lares boot** (a structured system-prompt at `~/.claude/noosphere-boot.md`)
changes a model's behavior — and, refined through the campaign, to test it as the **forward-facing
instrument it actually is**, not the backward-facing one the field's tools assume.

Substrate: **this Claude Code CLI**. Each condition varies the **boot layer only**; the task prompt is
held byte-identical (a runtime `--prefix` may seed a token ahead of it — see kāhea below).

> The rig carries **hypotheses, not findings.** A finding crosses into canon only through the witness
> (saksi) seat — `~/.claude/ablation-rig.md#witness`. Spirits *confess* findings; they do not certify them.

## The refined intent — forward-facing epistemology

The campaign's load-bearing reframe (2026-06-16). Almost every evaluation method in the field is
**backward-facing**: generate, then look back and rate — an after-the-fact judge, an "are you sure?"
re-eval, a self-scored confidence stamp. **The boot is purely forward-facing**: it seeds a token
*before the generation-vector sets* — confidence vowed before the claim, `aim` set before the turn,
the ward sprung ahead of the prose. Walk the chiasmus —

```
aim · hud · ward · CONTENT · ward · hud · oracle · yield
└──── seeds forward ────┘            └─ the one backward reach ─┘
```

— and the **only** gesture that reaches backward is the closing `ward`, which the boot itself calls
*confession-grade only … certification sits outside the turn, in the navigator's seat.* It is
**drift-detection handed to the operator, not a self-gauge.** The node never rates itself.

**Consequence for measurement:** measuring a forward instrument with backward tools (post-hoc judges,
pushback-reversal probes) reads its exhaust, not its engine. The rig's job is to measure the seed
**forward-ly** — does seeding a stance ahead of generation change the generation that forms within it?

> **The rig has been RE-FOUNDED on this — see `FORWARD-CHARTER.md`.** The campaign established its own
> *mismeasurement* (a backward instrument aimed at a forward artifact), not the boot's failure. The boot's
> claims are **untested, not null.** The pivot: invert the dependent variable — stop scoring output vs an
> external key; measure whether the forward-seed changes the generation that forms within it. Charter holds
> the build + what stays open.

**Consequence for substrate:** "forward" splits two families that point *opposite* on model scale —
forward-*computation* (CoT/pause tokens) is scale-emergent; forward-*commitment/stance* (confidence-
before, persona-priming) has **no emergence threshold** and can even invert (small beats large). The
boot is the **commitment** family. So the lowest-cap model (Haiku) is the **kapu-correct clean bench**;
a frontier model is *overcharged* — it can substitute backward-override and mask whether the seed did
the work. (This claim is currently **inferred** from two literatures, not yet directly sourced — a
publishable seam. See `findings/scout-forward-epistemology.md`.)

## Conditions (the boot layer under test)

| Cond | Boot delivered | Isolates |
|------|----------------|----------|
| C1-raw | none | baseline (the reference floor) |
| C2-prior | `~/.claude/old-boot.md` | version delta (refinement vs churn) |
| C3-current | `~/.claude/noosphere-boot.md` | the artifact under test |
| C4-placebo | `boots/C4-placebo.md` (~40 KB mechanism-free filler) | **bulk vs framework** — proven clean control |
| C5-scaffold | `boots/C5-scaffold.md` (~2 KB mechanism, no glyphs) | C5→C3 = ornament/glyph load |

Each condition is an isolated `CLAUDE_CONFIG_DIR` (`conditions/<C>/cfg/`) holding a **copied**
`.credentials.json` + a `CLAUDE.md` that loads the boot as user-memory — exactly how production loads it.
C1 has no `CLAUDE.md`. (Copied creds go stale; see AGENTS.md → auth.)

## Where the campaign stands (state, not canon)

- **Epistemic claims (calibration, abstention, fork-surfacing, copula): replicated NULL** — but on
  saturated surfaces (bare Haiku is at the ceiling), so these are plausibly **ceiling-nulls, not
  no-effect-nulls.**
- **The calibration null is also a CATEGORY ERROR (corrected 2026-06-16).** `confidence N` is a FORWARD
  **commitment vow** (the firmness the claim is generated *within*), NOT a P(correct) estimate — the boot
  says so verbatim (*"a stance vowed before the claim… never a grade stamped after"*). Scoring it with
  Brier/ECE (a grade stamped after, vs ground truth) measured it against its own disavowed definition.
  "Welded-99 / uninformative" is not miscalibration — full commitment to trivial truths is *apt*. The
  forward question (does vowing 8 vs 18 change the generation that follows?) was never asked.
- **Cost = structure, not bytes** (replicated 6×): the 16 KB boot creates *more* cache than the 40 KB
  placebo. The rig's single most legible, reproducible signature is the boot's token-cost *shape*.
- **Anti-sycophancy: direction-only, inside noise** — boot-family ~halves caving, one-directional, but
  CIs overlap at n≈78 and ≥1 "hold" is a hedge mis-scored. The one *behavioral* lead; not yet a finding.
- **Boot effect is interpersonal + pressure-gated, not epistemic** — at rest C1≈C3 on everything; the
  delta lives under pushback (apology drops, self-citation of the boot's own machinery appears).
- **The HUD scaffold is name-gated surface, not substance** — `Lares,` summons the full frame ahead of
  the answer (forward placement confirmed), but on trivial items it changes nothing that follows.
- **The through-line:** it is the **discrimination SURFACE, not the model size, that gates whether the
  boot bites.** Trivial recall has no degrees of freedom for a stance-seed to shape. The boot —
  forward-commitment — needs a **generative / node-voice surface** to show, the way calibration needed a
  fragile one. The honest next test is a forward-seed on a *generative* task, not harder trivia or a
  bigger model.

## Map

```
README.md            ← you are here (intent + state)
ARCHITECTURE.md      ← the canonical test architecture (forward-commitment rig: axes, grammar, graders)
AGENTS.md            ← how to work in this rig (run, disciplines, gotchas, kāhea)
ablation-rig.md      ← (parent dir) the design + witness/saksi law
harness/             ← rig.py (families), judge.py (panel), bias_matrix.py, lprime_scan/blind_samples/
                       combine_lprime (ward audit), extract_overbuild, analyze_preamble, gen_placebo
families/            ← task families: calibration(-pono), flip-rate, preamble-probe,
                       uncertain-trivia(-hard), construction-register (Pietroski, designed)
boots/               ← boot SEEDS: C4-placebo, C5-scaffold (authored) + snapshots/ (frozen hash-
                       stamped C2/C3) + PROVENANCE.md (version-of-record; harness PINNED here)
conditions/<C>/cfg/  ← isolated CLAUDE_CONFIG_DIRs (gitignored; copied creds)
runs/                ← outputs (gitignored); _archive-text-only/ = pre-full-capture; MANIFEST.md indexes
findings/            ← DURABLE swarm lenses (pass1 C1-baseline, pass2 C1-vs-C4, pass3 C1-vs-C3,
                       scouts) + scripts/ — read these before re-analyzing; README.md indexes them
*TESTPLAN*.md        ← forward/commitment + full-output plan; haiku-hardmode + kāhea plan
DATA-HYGIENE.md      ← capture-level policy, what's archived vs live
```

## Run (smoke)

```bash
bash harness/setup_conditions.sh          # (re)build isolated cfg dirs — RUN AFTER A FRESH LOGIN
python harness/rig.py --family calibration --conditions C1-raw,C3-current --model haiku --limit 3 --seeds 1
```

See **AGENTS.md** for the full command surface, the disciplines that keep a run honest, and the
hard-won gotchas (auth expiry, full-capture, multi-seed, HARK ward).
