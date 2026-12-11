# RESULTS — Kupono Rubric, SEALED double-blind (clean canonical)

**Date:** 2026-06-20 · **Panel:** Copilot CLI — gpt-5.4, opus-4.6, haiku-4.5, run from an **empty temp CWD**
(prompts inline via `-p`; the `view` tool finds no files — no answer-key, no peer ratings, no prior outputs).
**Supersedes** the quarantined contaminated runs (`_QUARANTINE_copilot_leak/`: RESULTS_rater_pilot.md α,
RESULTS_private_ladder.md kupono numbers). $0.

## Why this run exists

A canary test proved the earlier Copilot judge channel read its working directory (the `view` tool;
`--deny-tool=shell` does not block it). Rating runs ran from `deepmine/`, whose CWD held the `expected_facets`
answer-key and peer `_rater_raw_*.tsv`. The sealed empty-CWD channel blinds the panel; these are the clean
numbers.

## Result 1 — the kupono selective private re-sort SURVIVES blinding (stronger)

Sealed kupono vs sealed v0.1, private facet (decoys should drop, true seals hold/rise):

| gold text | type | v0.1 (sealed) | kupono (sealed) | Δ |
|---|---|---|---|---|
| raw-external-world | readable proposition (decoy) | 9.0 | **1.3** | **−7.7** |
| eris-monologue | readable expression (decoy) | 7.0 | **2.3** | **−4.7** |
| raw-bot-authorship | quip/declared (decoy) | 5.3 | **2.3** | −3.0 |
| pineal-gland | quip | 4.3 | 2.7 | −1.7 |
| Lingua Ignota | sealed lexicon (TRUE) | 12.3 | **16.0** | **+3.7** |
| Voynich | sealed script (TRUE) | 12.0 | **13.3** | +1.3 |
| fw-riverrun | sealed idiolect (poet-co-held) | 13.3 | 12.0 | −1.3 |
| pd-whole-digest | declared private | 11.3 | 11.3 | 0.0 |
| order-disorder / twain | no-private | flat | flat | ~0 |

Decoys drop, true seals rise — **blind.** The leak did not fabricate the effect.

## Result 2 — the leak was HIDING kupono's benefit (the α reveal)

Krippendorff α (interval, 3 judges, 12 gold):

| facet | v0.1 quar. | v0.1 SEALED | kupono quar. | kupono SEALED |
|---|---|---|---|---|
| philosopher | 0.791 | 0.818 ✓ | 0.853 | 0.826 ✓ |
| poet | 0.922 | 0.939 ✓ | 0.924 | 0.907 ✓ |
| satirist | 0.921 | 0.874 ✓ | 0.854 | 0.817 ✓ |
| humorist | 0.882 | 0.895 ✓ | 0.863 | 0.848 ✓ |
| **private** | 0.521 | **0.352 ✗** | 0.592 | **0.690 ~** |
| MEAN | 0.807 | 0.776 | 0.817 | **0.818** |

- **Blind, v0.1 private collapses to 0.352** — contamination had *inflated* it (cribbing the shared
  key/peer-ratings makes judges look more agreeing than they are).
- **Blind, kupono lifts private to 0.690** (crosses the .667 tentative gate). The v0.1→kupono private gain is
  **+0.34 sealed** vs a masked +0.07 contaminated. The construct-frame's core purpose — a shared honest
  criterion for the hardest facet — **only shows once the channel is blind.**
- kupono mean α is **robust to blinding** (0.817→0.818); v0.1 mean *drops* (0.807→0.776). kupono survives the
  honest test better than v0.1.

## Result 3 — n_eff is real common-mode, NOT cribbing

n_eff held ≈1.13 **sealed** (φ̄≈0.82). Cribbing would have dropped the correlation under blinding; it didn't.
So the near-perfect inter-judge agreement is **genuine model homogeneity** (all Copilot/Claude-ish), not
peeking. The non-Claude / guru judge remains the orthogonal fix for n_eff; it is unrelated to the leak.

## Verdict

The kupono rubric is **validated clean** and is **more pono than the contaminated data showed** — it rescues
private reliability from unusable (0.352) to tentative (0.690) and selectively re-sorts the private facet
toward Mal-2's sealed-references construct, all under a provably blind panel. The quarantine stays (its numbers
were inflated); this doc is canonical. Artifacts: `_rater_raw_gold_sealed.tsv`, `_rater_raw_goldkupono_sealed.tsv`,
`scripts/rater_loop_sealed.sh`, `scripts/run_kupono_compare.py`, `scripts/run_rater_alpha.py`.
