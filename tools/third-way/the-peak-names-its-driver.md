# The peak names its driver ~ what the engine-memory hunt carries forward

Stream `kilo/the-peak.names-its.driver`, 2026-12-19. The OOM investigation stays OWED (operator ruling 2026-12-19): it
resumes once the Sprites & Spirits model carries workload automation (the familiar's shrine `#/held-for-later`). This
stream ran no measurement; it lands the hunt's tools on develop and names the open question.

## What the record already holds

- **Load-time peak, named and cured at the engine.** A stale-base write (`changeAt`) starts its isolated actor at the
  global max op; a document chunk infers each change's op count from `max_op - max(deps' max_op)`, and wasm's
  `VecEncoder::try_new` reserves that whole count up front. The daemon working doc reserved ~43M slots for ~0.95M ops
  (3,039 MiB). Patch 0002 (`third-party/automerge/README.md`) cuts that load to ~154 MiB; the third write road
  (737d7be6ec) stops minting the gaps. Source: `nakama-draft-automerge-doc-chunk-load.md` beside this note.
- **Retention across edits, cured by 0001** and pinned by `tools/engine-retention-witness.sh`.
- **History bytes**: scalar versions of long appended bodies (the `EARNED_TEXT_LINE` era) bill every prefix; two
  engines load the daemon bag, so each version costs twice. Source: `lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17`.

## The open question

Does the vessel's idle memory now hold, and if it still climbs, which layer drives it? The record names the load peak
on a COPY of one doc; no reading yet covers the live vessel after 0002 and the third road landed.

## Evidence still lacking

1. A live idle RSS/wasm reading of the vessel on a develop carrying 0002 + 737d7be6ec, per engine (main and daemon).
2. A census (`lares bag census`) of scalar-version bytes on the live bag after the third road, against the 12-17 rank.
3. The plain-change rewrite read `viewSameAsOriginal=false`; `view-diff.mjs` must name those titles before its 175.9 MB
   speaks for the same view.
4. No witness guards 0002: a lost patch would pass `engine-retention-witness.sh`. `gap-synth.mjs` holds the repro
   (K=20000 M=1000: ~1.4 GiB stock, ~137 MiB patched) and could become that witness's fourth reading.
5. `prefix-bisect` recorded no JUMP list in git; its runs against the live history never landed as a record.

## The tools (landed here; each reads a COPY, never `~/.lares`)

Every engine-loading tool reads `tools/idle-replay/engine-entry.mjs`: `AUTOMERGE_ENTRY` when set, else the pin
`packages/lararium-mesh` resolves.

| tool | measures | resumes with |
|---|---|---|
| `idle-replay/engine-replay.mjs` | wasm + RSS per load step of one stored doc (steps, seed, shore, shore-split) | a copied doc dir |
| `idle-replay/prefix-bisect.mjs`, `bisect.sh` | which change index makes the load high water jump | `gap-synth dump` changes.bin, `S=<scratch>` |
| `idle-replay/synth-peak.mjs`, `op-mix.mjs` | op-kind x actor x op-count curves; a stored doc's op mix | nothing beyond node |
| `idle-replay/tail-probe.mjs` | whether each small change costs load memory in proportion to the ops before it | nothing beyond node |
| `idle-rust/gap-synth.mjs` | the changeAt gap repro, doc chunk vs change chunks | nothing beyond node |
| `span-ab.mjs` (+ test) | engine x automerge-repo grid, fresh process, medians, round trip | a scratch `LAR_ROOT`, engine tgz/dirs |
| `third-way/history-replay.mjs` | the history rewritten as plain changes at the then-current heads | a copied doc dir, an engine |
| `third-way/view-diff.mjs` | titles whose materialized record differs between two saves | two saved docs |
| `third-way/title-base-write.ts` | the per-title base check sketch (the house landed the road at 737d7be6ec) | node >= 23 |

## The four origin lines

- `wip/ahi-nalu/idle-replay`, `wip/ahi-nalu/nakama-read`, `wip/agathodaemon/the-span.reads-with-and-without`: merged
  here, paths trued to the pin; the origin lines stand untouched.
- `crest/ahi-nalu/the-held.lands-in-three`: two merge commits whose parents (405e1f86ff, f9b19f1c01) develop already
  holds; nothing to land, the line stands on origin.
