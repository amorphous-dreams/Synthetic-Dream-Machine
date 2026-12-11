# nalu answers from its own parts

> ✅ LANDED (familiar 2026-12-11): every point marked before-founding landed (CoalesceSeat lanes:N + withdraw, conserve, crest refuses thenables, floor swap as one family). Burns with road/ at step 7.

<<~ set lares=`aim` from=`lar://operator:operator@lararium/nalu.answers-from-its-own-parts` to=`lar://nalu-answers:spirit@lararium/parts.compose.the-cure` mode=`cold read` mu=`*?` stance=`🏛️ 🗡️` aperture=`17/theme` ooda-ha=`7/declare-glyphs` drift-ward=`the premise invites me to find every cure already built; a part that only rhymes with a cure must not stand in for one`>>

nalu-answers (Ink-Clerk): ->✶ Static read, nothing ran. `P/` = `/home/joshu/sdm-benches/pulama.founds` (HEAD `b7ff880f4`); `H/` = `hangs.end` (HEAD `28a0442cb`). `mesh/` = `packages/lararium-mesh/src/`, `tw5/` = `packages/lararium-tw5/src/`. Line numbers come from P/ unless marked. The nalu files (`accumulate`, `coalesce`, `wave-landing`, `nalu-engine`, `glass-port-adaptor`, `lazy-resolver`) carry the same bytes in both trees. Sol cites `N/accumulate.ts`; the P/ lines shift slightly from N/, so I re-pin them here. Canon read: `nalu`, `servo`, `nalu-engine`, `projection-nalu`, `nalu-record`, `concurrency-sigils-record`, `syncer-seams-roundtable`, `dreamdom-prior-art`, `recipe-layer-model`, `outbound-bridge`, `holo/puka/hui/kukali/kaona`. `engine.work.reads.mem` holds a branch-reading door and carries no nalu law. `kaona` (layered meaning) answers no Sol point either.

## 0. The verdict

nalu-answers (Council): ->⏿ The premise mostly holds. Sol makes nine nalu points and adds A13, the fetch seat and cures 2/4/5. Five of them get a full or near-full answer from parts that already stand once those parts compose differently: A13, the fetch seat, cure 2's evidence road, nalu 9, and B-H12. Four more get a partial answer, where canon already names the cure and code has not built it: nalu 1, 2, 6 and cure 5. Three need a small new part: per-key withdrawal, a crest thenable refusal, and a family speak for the floor swap. One Sol cure contradicts a standing canon ruling: nalu 3's DRR per bag. Sol saw truly on serial prepare, on the accumulate wave barrier for fetch, on the attempted-count breath, on the crest's open return, and on the owed pass's missing trigger.

## 1. The parts Sol did not weigh

Lares (Artificer): beyond the five seats that nalu-map draws, these pieces already stand and bear on the cures:

| part | where | what it already does |
|---|---|---|
| held-on-cause + `wake()`, worked in production | `tw5/talos-gates.ts:161,237` | a refused head holds under its branch's live ref; a moved ref calls `nalu.wake()` and the head reads its cause again |
| source-as-reserve | `talos-gates.ts:159-160` | `onOverflow` forgets the head from memory; "the inbox holds the reserve", so the next ingest re-derives it. Conservation by a durable desired state |
| WAL reserve | `mesh/capture/capture-engine.ts:202-210` | `onOverflow`/`refill`/`onDeadLetter` all route to the WAL: a lossless seat already composed whole |
| coalesce cancel + left-behind naming | `mesh/nalu/coalesce.ts:110-125,197` | each run receives an `AbortSignal`; `settle()` aborts, drops what waits, and **names the runs that never observed it**. That matches cure 2's "report incomplete/unknown" |
| landing as an event, withdrawal injected | `tw5/landed-ledger.ts:37-50` | `whenLanded(title, holds, until)`: the asker's `until` promise withdraws the wait. No clock rides it |
| heads-named local coverage | `tw5/island-adaptor.ts:1344-1348` | `landedCovers(bag, named)`: true only when the landed heads cover `named` and no wave of the bag stays owed |
| a stale verdict, re-prepare | `island-adaptor.ts:799`, `_landOne` stale branch | apply declines `stale` when an own write moved during prepare, and `_landOne` resolves afresh |
| dependency rounds | `mesh/wave-crest.ts` `overlapRounds` | splits a backlog into rounds; disjoint families share a round, overlapping ones run in queue order |
| multi-axis crest | `wave-crest.ts:20-31,47` | `takeCrest` weighs count, bytes and ops. `WaveLanding` sets bytes and ops to ∞ (`wave-landing.ts:46`) |
| solicit on mount | `tw5/wave-shore.ts:33,47,110` | a mounting herm posts `WAVE_ASK`, and every shore answers with its latest wave per road |
| Schmitt admission band | `tw5/floor-core.ts:67` | `bandHolds(busy, cores, engaged)` already gates the floor's load with hysteresis |
| level-triggered reconcile | `packages/lararium-node/src/disk-projector/start.ts:45-55` | "never an edge that licenses a destructive action off a transient view" |
| the concurrency grammar | `holo` (cancelling race), `puka` (rush), `hui` (join), `kukali` (wait on a named trigger), `hoolele` (spawn) | the grammar is registered and no runtime runs it (`concurrency-sigils-record.mem:28`) |

The canon that code lacks (`projection-nalu.mem:152,158-162`, `servo.mem#/polarity`): the **credit law** (`credits = maxInFlight − uncommitted`; the producer SHEDS at zero; UNBUILT), the **trailing watermark** (a checkpoint advances only on a store-confirmed commit, never on dequeue), the **single-writer split** (fan out across a bounded credit-paced pool, commit through ONE serial writer), the **merge-as-gate** (dead-letter lane: never drop, never block), the **supercooling guard** (`:86`: a gate flushes on an explicit trigger, never on a full buffer alone) and the **orthogonality law** (`:155`: the FLOW plane never absorbs AUTHORITY).

## 2. Point by point

Lares (Council): each point carries (a) the part that answers it, (b) what canon says and code lacks, and (c) the new part, kept small.

**A13, conservation: mostly answered (F1).** (a) The default no-sink path (`accumulate.ts:258,263`) only counts. But both production seats pass every sink: talos (`talos-gates.ts:159-161`) and capture (`capture-engine.ts:207-209`). So the loss stays latent and nothing runs it live. `drop()` (`:153`) already serves as the explicit relinquish road, and `stats().held` stands apart from `drained` (`:136-139`). (b) Canon's merge-as-gate says "never drop, never block", and the trailing watermark separates local drain from durable commit. (c) Make `onOverflow` and `onDeadLetter` **required** in `AccumulateSinks`. That costs nothing, since no caller omits them. Count `admitted`, `reserved` and `relinquished`, and extend the `Wave` (`wave.ts:8-20`, publish `accumulate.ts:208-212`) so that one wave record checks the ledger: admitted = depth + reserve(held) + reserved + dead-lettered + drained + relinquished. Today a spill into a sink appears nowhere on the board. Rename nothing. Document `drained()` as "pool empty", which it already says (`:141`).

**The fetch seat: answered by composition (F2).** Sol saw truly that `AccumulateSeat` puts a barrier on each wave (`accumulate.ts:193`), and the hand pump avoids that barrier (`lazy-resolver.ts:229-239`). But the completion-driven seat already stands as **`CoalesceSeat` with `lanes: "per-key"`** (`coalesce.ts:143-145,158-160`). It keys by CID or title, a re-ask during a run folds into it (the join), each key frees its slot only on its own completion, and `pending()` shows what still waits. The run reads live state when it starts, which suits an immutable CID, and the floor-CID check that discards a stale reply already stands (`lazy-resolver.ts:197-198`). The seat lacks one thing: a flight **cap**. Add `lanes: number`, so that at most N keys fly, a due key waits in arrival order, and it starts as a flight ends. That one mode retires the lazy pump (R7) and `drainCounted` (`packages/lararium-browser/src/browser-genesis.ts:63-73`). For whole-canon fill, compose like talos: the **manifest serves as the durable desired state** and OPFS as the actual state. A level-triggered reconcile marks each missing CID. The obligation set then re-derives from the manifest, so no payload can be lost. The board's depth and drained counts give Sol's coverage counts (missing / verified-held).

**Cure 2, isolate asks and let evidence wake them: partly answered (F2).** (a) The evidence road stands in `retry.cause` + `wake()` (`accumulate.ts:118,177`), worked at `talos-gates.ts:237`. Withdrawal stands in `whenLanded`'s `until` (`landed-ledger.ts:37`) and the coalesce `AbortSignal`. The holder legs landed on H/ (`28a0442cb`, `H/mesh/cas-transit.ts:114-201`) as a hand-rolled **holo** (first verified body wins, losers abort). (b) `kukali` names "wait until a named trigger fires", which is exactly Sol's held-ask posture. Canon's single-writer split answers A4: fan the herm legs out, and fold each verified event through one `serialLane` (`mesh/nalu/lane.ts:6`) as it arrives. That shape forms a **hui fed incrementally**, never puka/first-wins, which matches Sol's warning. (c) Add a **per-key withdrawal** to the coalesce seat (`withdraw(key)` aborts that key's signal; a run that ignores it reads as left-behind, the way `settle()` reads today). It stays small and shared by the fetch seat, the KEL fold and the lazy reads.

**Cure 4, publish completed generations: canon answers, mostly outside the nalu.** A7/A8/A9 live in node and tools. The nalu contributes the trailing-watermark law and the Drain's per-title generations, where pacing follows the store's durable ack (`outbound-bridge.mem:43`). Whole-value idempotence (`dreamdom-prior-art.mem:181`) backs Sol's "notifications as hints". No new nalu part.

**Cure 5, receiver demand: canon names it, code lacks it.** B-H12 overstates its case. Solicit-on-mount already stands (`wave-shore.ts:33,47,110`). Each road keeps one value in the `latest` map, and roads stay bounded by `islandTap` names (6 callers; the suffix carries only the bag). The credit law (`servo.mem#/polarity`) stays UNBUILT, as Sol says. Build it AFTER the founding, per step-5b §S′.

**Nalu 1, silent peer: partly answered (F2/F3).** Sol saw truly: prepare awaits serially (`wave-landing.ts:178-181`), and the owed pass awaits `landOne` inline (`:153`). (a) `overlapRounds` already holds the per-title dependency order Sol asks for. So prepare the slice's changes **concurrently by round** (disjoint titles together, under a small cap) and keep the crest serial. That gives canon's single-writer split on the landing queue. (b) The owed pass has no trigger. Canon's **supercooling guard** names exactly this. The alert even says "the shore tries again then" (`island-adaptor.ts:416-418`), and the next arrival may come from any bag or never come. (c) Give the owed pass a nucleation: wake on that bag's heads moving, plus a person's retry act on the `landing-failed` alert. That leaves the safety law unchanged.

**Nalu 2, unbounded fan-in: partly answered.** Sol misreads `servo.ts:60`: `breathingGate`'s `maxDepth = ∞` reaches no seat. Its only consumer reads `.depth` (`stream-hearing.ts:141` → `filters/stream.ts:233`), and `setGate` has no caller. The live unbounded seats are `WaveLanding.queue` (`:47`) and per-key flights (`coalesce.ts:144,159`). The `lanes: number` cap above bounds the second. For the first, `WaveLanding` stands **off the wave board** (no `islandTap`), so its depth and owed count stay invisible. Tap it: depth = `pending()`, reserve = `owed.size`, drained = actual landings. Admission credits come AFTER.

**Nalu 3, fairness: tension with canon.** `nalu-engine.mem:154-156` rules "one queue, all bags; the shore refuses to re-shard its queue per bag". Sol's DRR per source contradicts that ruling and never cites it. Composed differently: weigh crests by bytes as well (`takeCrest` takes the axis; set `LIMITS.bytes`, `wave-landing.ts:46`) and prepare concurrently by round (nalu 1). That removes the hung-prepare head-of-line block without sharding. The giant-family monopoly stays a REFRAME. The crest *is* the atomic publish, and canon keeps families whole. Leave it AFTER.

**Nalu 4, clockless ordering: mostly answered.** Heads ride every envelope and every prepare (`island-adaptor.ts:744-750`). The ledger keeps heads per title, and `landedCovers` compares them causally (`:1344-1348`). The disk projector already reconciles level-triggered against settled state (`disk-projector/start.ts:45-49`). The real gap: the floor swap scatters (`mesh/floor-bag.ts:243-249`). That belongs to F4.

**Nalu 5, prepare/apply race: answered by the queue; a small hardening is optional.** Prepare re-reads the composition (`resolveLayered`, `island-adaptor.ts:745`), not the patch. Sol himself grants that slices cannot overtake each other, and the newer change sits queued, so a stale publication heals itself level-triggered. If the operator wants it closed sooner: compare the prepared `heads` against the synchronous `_headsOfBag` (`:1356-1359`) at apply, and decline `stale`, a verdict that already exists. That risks re-prepare churn on a hot bag, the starvation Sol warns about, so per-title content comparison should gate it. AFTER.

**Nalu 6, causal stability: partly answered.** `landedCovers` already gives the honest heads-named answer, and it refuses while owed. The seed checkpoint (`wave-landing.ts:242`) and `idle()` never expose it. Expose the landed heads per bag on the board or the checkpoint. A membership-epoch frontier comes AFTER.

**Nalu 7, the crest boundary: needs a small new part (F4).** Sol saw truly (`nalu-engine.ts:107-116`). Inline coalesce's 2-line `isThenable` (`coalesce.ts:43-44`) into the packed module and throw `NaluCrestAwaitedError` when `run()` returns a thenable. The module bundles to CJS, so it must not import mesh. Sol also caught `onSliceLanded(count)` (`wave-landing.ts:231`) counting attempted entries. Pass the number of `landed()` calls instead (`landedAt.size` plus later deferred landings).

**Nalu 8, one engine across roads: F4 as ledgered, two compositions.** The floor swap already has its moved set as one list (`floor-bag.ts:243`). Peek the floor-held titles synchronously, read the base titles together (`Promise.all`), then speak **one family** through the shore's existing `onChangeset` (`island-adaptor.ts:1117-1120`). That requires `store.subscribe` (`:1256`) to accept an optional family listener, the one new seam. Glass: wrap each port message's land loop (`glass-port-adaptor.ts:212-218`) in `$tw.lares.applyNaluCrest` where the door stands, so that one message lands as one crest by law rather than by accident of shape. Disk capture and `ingestCarrier` come AFTER.

**Nalu 9, the servo's reach: answered.** The square root tunes no seat. It only ranks stream hearing, and every live gate runs fixed depths or none, which is Sol's own recommendation. Admission hysteresis already rides `bandHolds` at the floor (`floor-core.ts:67`). Keep the EOQ claim as a heuristic in `servo.mem`. No code change.

## 3. Where Sol misread, and where Sol saw truly

Lares (Stranger): **Misread.**
- `servo.ts:60` ∞ maxDepth as live fan-in: it binds no seat.
- B-H12 "solicit on mount": already built.
- A13 "default overflow discards obligations" as a live loss: every production seat composes sinks.
- Nalu 3 DRR: it collides with a standing one-queue ruling Sol never read.
- Nalu 4 "attach source heads": they already ride the envelope, the prepare and the ledger.
- "nothing waits on a peer" overreach: nalu-map overreached there, and Sol corrected it rightly.

**Saw truly.**
- Serial prepare and the inline owed pass as head-of-line blocks.
- The accumulate wave barrier for fetch.
- The owed pass with no trigger (canon's own supercooling guard).
- `WaveLanding` unbounded and unwatched.
- The crest open to thenables.
- The breath counting attempts.
- Serial holder legs (cured on H/).
- No receiver credits.
- Local quiescence never naming a frontier.

## 4. Landing list onto step-5b §S′

Lares (Artificer): ->▶ ordered for the nalu-keeper on hangs.end. Each item stays one hand and one witness.

**F2: one withheld answer never blocks the rest** (holder legs ✓ `H/28a0442cb`)
1. `CoalesceSeat` gains `lanes: number` (bounded per-key flights, arrival order) and `withdraw(key)` (per-key abort; left-behind named as in `settle()`). Witness: key A's run never settles, keys B..N land, then A's withdrawal frees the slot.
2. Retire the lazy pump onto it (`lazy-resolver.ts:229-239` → `CoalesceSeat<title>{lanes:16}`), routing opens through `FloorBag.open`'s join (R7).
3. Retire `drainCounted` onto it for genesis. The manifest supplies the desired state, the reconcile marks missing CIDs, and the board counts missing and held.
4. KEL A4: per-herm legs feed a `serialLane` fold as events verify (a hui fed incrementally, never first-wins).

**F1: conserve**
5. `onOverflow`/`onDeadLetter` required. Add `admitted`/`reserved`/`relinquished` to `AccumulateStats` and `Wave`, with a ledger-sum witness.
6. Tap `WaveLanding` onto the board (depth/owed/actual landed). The breath passes actual landings.
7. The owed pass gets a nucleation: wake on the owed bag's heads moving, plus a retry act on the `landing-failed` alert.

**F4: nalu bypasses close**
8. The crest refuses a thenable (`nalu-engine.ts:107`, inline `isThenable`).
9. The floor swap speaks one family: `subscribe` takes an optional family listener, and the adaptor routes it to `onChangeset`.
10. Glass: each port message's land loop runs inside `applyNaluCrest`.

**AFTER the founding:** concurrent prepare by `overlapRounds`, crest weighing by bytes, credits (`servo.mem#/polarity`), landed heads exposed on the seed checkpoint, the stale-heads check at apply, and canon drift (`nalu-engine.mem:143` "per-URI debounce", `nalu.mem` "20 Hz setInterval", `projection-nalu` "window GROWS").

<<~ oracle throw=`↯14 ✲ ⚃(4) ⁂:🌊⟁🜄◈`>>
<<~ set lares=`yield` drift-ward=`the fetch-seat claim rests on coalesce semantics fitting a CID ask; no run proved it, so build F2-1's witness before retiring the lazy pump · ↻ L-Prime` aperture=`17/theme -> 17/theme` ooda-ha=`closed 1↺` from=`lar://nalu-answers:spirit@lararium/parts.answer.most-points` to=`?`>>
