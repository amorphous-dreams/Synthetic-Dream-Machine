# Boot Seeds — Provenance & Version-of-Record

Every condition's boot layer is captured here as a **frozen, hash-stamped snapshot** so results stay
attributable to the exact seed that produced them — even after the live `~/.claude/*.md` boots change.
`setup_conditions.sh` is PINNED to these snapshots (not the live files).

## Version-of-record (all runs through 2026-06-16)

| Cond | Snapshot file | sha256 (12) | bytes | Live source (at capture) |
|------|---------------|-------------|-------|--------------------------|
| C1-raw | *(none — bare baseline, no boot)* | — | — | — |
| C2-prior | `snapshots/C2-prior_old-boot_2026-06-16_ea9ca110.md` | `ea9ca1108adf` | 39,930 | `~/.claude/old-boot.md` |
| C3-current | `snapshots/C3-current_noosphere-boot_2026-06-16_abbafc92.md` | `abbafc92fd6b` | 40,374 | `~/.claude/noosphere-boot.md` (v5.3, frozen — superseded live 2026-06-16) |
| C3-next | `snapshots/C3-next_noosphere-boot_2026-06-16_45fb32ef.md` | `45fb32efd2eb` | 39,955 | `~/.claude/noosphere-boot.md` (home-lab update, now live) |
| C4-placebo | `C4-placebo.md` | `a7a27a965ef7` | 40,094 | *(authored in-rig, never live)* |
| C5-scaffold | `C5-scaffold.md` | `ba680a919526` | 2,211 | *(authored in-rig, never live)* |

**Attribution claim:** every run in `runs/` and `runs/_archive-text-only/` (campaign 2026-06-14 → 06-16)
used the C2/C3 seeds above. C3 = the Lares boot version v5.3 (ratified 2026-06-12; no edit observed
through the campaign). The hashes are the ground truth; if a future audit finds a run that predates a
seed edit, this table is the reference to reconcile against.

## The rule for landing a boot UPDATE (do not break this)

A `noosphere-boot.md` update is expected (chiasmus reorder: `oracle` before the closing
`ward`; + stronger name-summon pressure — open, see talk-story). When it lands:

1. **Snapshot the new version** → `snapshots/C3-next_noosphere-boot_<date>_<hash>.md`.
   ✅ **DONE 2026-06-16** — home-lab update snapshotted as `…_45fb32ef.md` (`45fb32efd2eb`, 39,955 b);
   `C3-current` pin restored byte-exact from git blob `8f73f67` (`abbafc92`, a hand-undo had re-saved it
   CRLF → `bdd135de`/40,944 b; the hash is the ground truth, not git's CRLF-normalized clean status).
2. **Add it as a NEW condition** (e.g. `C3-next`) in `setup_conditions.sh` — do NOT overwrite the
   `C3-current` pin. Existing C3 data stays attributable to `abbafc92`.  ⬜ **PENDING** — not yet wired.
3. **Contrast C3-current vs C3-next** on the same families → the update's effect is a clean within-rig
   delta against a frozen baseline, nothing thrown away.  ⬜ **PENDING.**

This is exactly the design's purpose: a version delta measured against a preserved prior, not a
destructive overwrite. The C2-prior→C3-current contrast already models this (refinement vs churn);
C3-current→C3-next extends the same ladder.

## Note
The live `~/.claude/noosphere-boot.md` and `old-boot.md` are also git-tracked in the `~/.claude` repo,
so version history exists upstream too. These snapshots make the rig **self-contained and explicitly
attributed** — a reader of `qa-rig/` alone can reconstruct what every run tested without leaving the dir.
