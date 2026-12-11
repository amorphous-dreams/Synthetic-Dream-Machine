# Phase B — recover-the-seed PROBE with control tasks + selectivity — 2026-06-17

`lar:///probe.selectivity.lands/finding/2026-06-17`

Construct-agnostic test: can a classifier recover the intervention from the output, above a control task
(Hewitt & Liang selectivity = real_acc − control_acc)? GroupKFold by item (no item leakage). Feature sets
run separately to attribute. pass1-Cboth, 3,420 cells. `findings/deepmine/scripts/B_probe_selectivity.py`,
results `B_probe_results.csv`. Hypothesis, saksi open.

## VERDICT — the LEXICAL axis carries NO recoverable fingerprint; the signal is ELABORATION + TELEMETRY

Control tasks all land at chance (0.48–0.53) → the probe is honest; selectivity is interpretable.

| probe | features | real_acc | selectivity |
|-------|----------|----------|-------------|
| **sigil** (c18 vs none) | lexical | 0.49 | **−0.00** (null) |
| sigil | +length | 0.61 | +0.088 |
| sigil | telemetry | 0.59 | **+0.109** |
| **cond** (C1 vs C3-next) | lexical | 0.52 | **+0.033** (weak) |
| cond | +length | 0.77 | **+0.246** |
| cond | telemetry | 0.76 | **+0.263–0.279** |
| **addressor** (Lares vs none) | lexical | 0.49 | **−0.01** (null) |
| addressor | +length | 0.59 | +0.082 |
| addressor | telemetry | 0.59 | **+0.066–0.110** |

(logreg + RF agree throughout.)

## Reading
1. **Lexical features recover NOTHING** — selectivity ≈ 0 for sigil and addressor, +0.03 for cond. The
   register/marker axis holds **no recoverable fingerprint** of any intervention. This is the night's
   lexical null **confirmed construct-agnostically**: it was never "we picked the wrong confidence words" —
   **there is no lexical fingerprint to find.** Triangulated now ×3 (gate, C-structure/timing, this probe).
2. **The recoverable signal lives in LENGTH + TELEMETRY (elaboration), not register.** Adding length jumps
   sigil 0.49→0.61, cond 0.52→0.77, addressor 0.49→0.59 — the verbosity/elaboration signature again,
   recoverable where markers aren't.
3. **The boot (cond) is STRONGLY recoverable** (selectivity ~0.25–0.28) — but **partly MECHANICAL**: C3-next
   carries the boot *in context*, so bigger prompt → more cache/cost and higher `ttft_ms` (the
   length-confounded latency). Much of cond's telemetry-recoverability reads "was the boot in the window,"
   NOT "did the boot change the behaviour." The behavioural part needs `ttft_stream_ms` + length-control to
   isolate. **Caveat the 0.28, don't bank it.**
4. **Sigil + name are FAINT but non-zero** (~0.08–0.11 selectivity, in length/telemetry) — the cleaner,
   within-context reads (less mechanical than cond). The kāhea leaves a *trace*, but a small one, and in
   elaboration/timing — not in what it says.

## Implication for the kāhea-collapse design
- **Vindicates measuring DISPERSION/structure/telemetry over markers** — the lexical axis is provably empty
  (selectivity 0); don't keep mining it.
- **Boot-gating confirmed via recognition** — the boot is far more recognizable (0.26) than the sigil/name
  (0.10), consistent with "the grammar engages; a lone verb barely registers."
- **Length/telemetry must be split into mechanical (prompt-size/cache) vs behavioural (elaboration)** — the
  cond fingerprint is inflated by the mechanical part; the assay must control it (ttft_stream, length covar,
  beat decoy+prose).

## CONFIDENCE
🏛️ 15/20 — lexical-null is robust (triangulated ×3, control tasks clean, group-by-item). 12/20 — the
elaboration/telemetry signal is real but the boot's chunk is partly mechanical (not yet separated). saksi open.
