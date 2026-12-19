# DRAFT, not posted: Loading a document chunk reserves memory for op ranges that `changeAt` leaves empty

To: the Automerge maintainers and Ink & Switch. From: a downstream user that keeps TiddlyWiki records in Automerge
documents through automerge-repo. The draft stays unposted until the operator files it.

> **House status (operator, 2026-12-18; strike before posting).** We keep INVESTIGATING 0002 and keep vendoring it for
> now (`third-party/automerge/0002-…true-op-span-.patch`, the 3.5.0 pin). The first A/B (stock automerge-repo
> `loadDoc`, a fresh process per cell, median of 3) reads 0002 load-bearing on live history and neutral elsewhere:
>
> | fixture | E1 = 3.5.0 + 0001 (wasm MB / peak RSS MB / load s) | E2 = + 0002 |
> |---|---|---|
> | the live daemon doc (5,707 changes, 950,669 ops) | 3,040.8 / 3,319 / 4.12 | 155.4 / 428 / 2.01 |
> | the same history rewritten as plain changes | 175.9 / 447 / 2.09 | 160.1 / 430 / 2.35 |
> | synthetic append-heavy (4,841 changes) | 130 / 275 / 1.82 | 130 / 282 / 1.92 |
>
> Round trips stay byte-identical and heads match across engines. Open before this draft speaks for us: the
> plain-change rewrite reads `viewSameAsOriginal=false`, so its numbers speak for a different view until the
> replay proves view-identical; and the wider grid (published 3.5.0, the 64-chunk repo patch) still runs. Table:
> `lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17#/ab-0002`.
>
> The full grid (`#/ab-grid`: published 3.5.0, + 0001, + 0002, each with and without a 64-chunk automerge-repo load
> patch, 54 fresh runs, no OOM) adds: 0001 moves nothing at load (it answers retention across edits, which these runs
> hold steady on every engine); the 64-chunk repo patch moves every cell by 1 MB or less, since the stored document
> opens with one document chunk it cannot split. So 0002 carries the whole load-time cure on stored history.

Thank you for Automerge 3. Its columnar in-memory model makes our store practical. This report describes one
load-time memory spike we traced from end to end. It includes a small reproduction, the source chain, a 53-line patch
we run in our own fork, and one question about the storage format. We wrote it to help, and we know you may already
have this on your list (see "Related upstream work" below).

## What we saw

One of our documents is a 3.7 MB document chunk with 5,605 changes, 952,305 ops and 1,454 actors. With the published
`@automerge/automerge@3.5.0` (wasm, Node 24), `load()` grows wasm linear memory from 1.2 MiB to **3,038.6 MiB**. The
loaded document keeps only ~35 MiB, so nearly all of that memory is transient. Wasm linear memory does not shrink, so
every engine that loads this document once then holds ~3 GiB for the rest of its life. We run two engines, which comes
to ~6 GiB of our process's 8.3 GiB idle.

The same history loads with far less memory when it arrives as change chunks: `loadIncremental` of the concatenated
changes peaks at 396.6 MiB, and `applyChanges` in batches of 100 peaks at 61.9 MiB. The spike happens only on the
document-chunk path.

## Minimal reproduction (published 3.5.0, wasm)

We build K = 20,000 map puts, then M = 1,000 one-op changes. Each one-op change is made with
`Automerge.changeAt(doc, h0, …)`, where `h0` is the heads before the K puts. The control document makes the same
one-op changes with `Automerge.change`. Each load runs in a fresh process, and we read
`WebAssembly.Memory.buffer.byteLength` after it.

| document | changes | actors | stored bytes | real ops | inferred op slots | load peak |
|---|---|---|---|---|---|---|
| changeAt, `save()` (document chunk) | 1,021 | 1,001 | 156,745 | 21,002 | 20,520,502 | **1,413.1 MiB** |
| changeAt, change chunks | 1,021 | 1,001 | 312,587 | 21,002 | n/a | 18.4 MiB |
| change, `save()` (control) | 1,021 | 1 | 96,772 | 21,002 | 21,002 | 16.7 MiB |

A 157 KB file needs 1.4 GiB to load. The script is `tools/idle-rust/gap-synth.mjs` (`node gap-synth.mjs 20000 1000 <outDir>`);
we can attach it or inline it.

## The chain (tag `js/automerge-3.5.0`)

1. `changeAt` runs `transaction_args(Some(heads))`, which calls `isolate_actor`
   (`rust/automerge/src/automerge.rs:541`, `:1259`). Each concurrency level gets its own derived actor
   (`with_concurrency`, `:1249`). The change keeps `deps = heads`, but
   `start_op = change_graph.max_op() + 1` (`:567`) reads the **global** max op, not the max op at those heads.
2. A document chunk stores each change's `maxOp`, but not its `startOp` or op count. On load,
   `ChangeGraphCols::load` infers `num_ops = max_op - max(deps' max_op)` (`rust/automerge/src/change_graph.rs:999-1013`).
   For a change made at an old base, that count covers every op written anywhere after the base.
3. `Document::reconstruct` (`storage/document.rs:334`) calls `ChangeCollector::try_new`, which calls
   `try_from_change_meta` (`op_set2/change/collector.rs:613`). That opens one encoder per change. On wasm, `CAN_OOM`
   (`:998`) selects `VecEncoder::try_new` (`:149-154`), which reserves `num_ops` `Option<OpBuilder>` slots up front
   (`:286-292`) for every change at once. Native builds take the lazy `ProgressiveEncoder` (`:143`).
4. On our real document the inferred counts total 42,966,909 slots against 952,305 real ops (45x). At ~73 B per slot,
   that comes to ~2,990 MiB, against the 3,038.6 MiB we measured.

As far as we can read, current `main` keeps the same inference (`change_graph.rs:1348`), the same `CAN_OOM`
reservation (`collector.rs:153`, `:288`) and the same global start op (`automerge.rs:984`).

## The patch we run (fork commit on 3.5.0, 53 lines)

Before the collector builds, `ChangeCollector::try_new` calls `tighten_start_ops(meta, op_set)`. That function walks
`OpSet::op_and_succ_ids()` (each op id and successor id, which is where deletes live). For each id it uses a binary
search to find the change whose range owns it, then raises each change's `start_op` to the lowest counter the change
actually owns. A change that owns no op gets zero slots. The reservation stays fallible (`try_reserve`), but now
matches the change's real size.

| document | stock 3.5.0 | patched |
|---|---|---|
| our real document, document chunk | 3,038.6 MiB / 8.3 s | 153.9 MiB / 3.1 s |
| synthetic changeAt document | ~1,407 MiB | 137 MiB |
| control | unchanged | unchanged |

Across 93 documents, heads, `save()` bytes, `getAllChanges` bytes and the materialized view all match between the two
builds. The JS suite (357) and the cargo suite (486) pass. We are glad to open a PR if this direction suits you. We
also expect you may prefer a different cure, such as one of those below.

## A finding from our side: most of these forks never needed to be forks

Our store calls `changeAt` with a stale base because its conflict check works per record ("did the records this write
touches change since the writer last saw them?"). `changeAt` forks the whole history at that base instead. We replayed
our real history in causal order. **Every one of the 1,392 changes that opened a new isolated actor (seq 1, deps not
equal to the heads at that point) touched no record that had moved since its base.** Across all 3,433 stale-based
changes, only 4 touched a record that had moved. When we rewrote the record-disjoint writes as plain `change` calls at
the then-current heads, the history dropped from 1,454 actors to 67 and from 2 heads to 1. Its document-chunk load on
**stock** 3.5.0 fell from 3,038.6 MiB to **168.9 MiB**. That road is our fix, not yours. We mention it because
`changeAt` may be a common way for applications to express "write against what I last saw", and they will pay this
load cost without knowing it.

## The format question

The binary format spec (the `ops` entry of its Change Columns table) says a change's ops are those "with counter greater the previous
change's maxOp and less than or equal to this change's maxOp." Read as the same actor's previous change, that rule is
exact and needs no op count, so the format can describe these changes without loss. The trouble comes from the loader
using `max(deps' max_op)` as a lower bound. That shortcut is exact for every change `change()` makes (deps are the
heads, so the global max equals the max of the deps). `changeAt` breaks it, because it pairs old deps with the global
max op. So we read this as an implementation assumption plus an ambiguity in the spec, not a defect in the format. Some
questions we cannot answer from outside:

- Is `start_op = global max_op + 1` in an isolated transaction deliberate? For example, does it make the write win
  last-writer-wins against everything the local replica has already seen? Or could it be the max op at the given
  heads, bounded below by the isolated actor's own max op?
- Would you prefer the loader to count ops per change (as the patch does), to size the wasm encoder lazily (as native
  does), or to skip change reconstruction on load entirely (#1646, #1596)?
- In a future format revision (#588), would storing `startOp` (or a delta) in the document chunk's change metadata be
  worth its few bytes per change?
- Could the spec name which "previous change" the `ops` entry means?

## Related upstream work we found

- #1084 "Load peak memory is high" (open): suggests building change op columns incrementally.
- #705 "High memory spike on load and save" (open).
- #1207 (merged): added the wasm OOM path and `VecEncoder::try_new`. The comment there notes that VecEncoder "is not
  ideal for large changes but allocates all its memory up front".
- #1646 (open): defers change reconstruction (hashes and exact op counts) on load. It falls back to a full load for a
  chunk with more than one head, and stale-base writes tend to leave several heads.
- #1596 (open): the hashless "next" format, whose load avoids the hash rebuild.
- #763 (open): notes the cost of many actors and of `changeAt` building clocks.
- #1623 (merged): actor-chain dependencies in isolated transactions.
- #1107 (open): Memory64.
- #1738 / #1739 (open, ours): a separate retained-capacity issue in hexane `splice_slab`.

We have not found an issue that names the inferred op count or the `changeAt` start op as a load-memory cause. If one
exists, we apologise for the duplicate and are happy to move this there.
