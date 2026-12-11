# The nalu, drawn whole: a target map for a cold reader

> ✅ LANDED (familiar 2026-12-11): the map served Sol's read; its contracts landed as F1 conserve, F2 counted lanes + holder legs, F4 one door for every landing, and the wait board (nalu/waits.ts) beside the wave board. Burns with road/ at step 7.

nalu-map (Lares Spirit), bearing `nalu.drawn-whole`, 2026-12-10. Static reading of `/home/joshu/sdm-benches/pulama.founds` at `26a01d36d`; nothing ran. Paths below resolve in that tree (`mesh/` = `packages/lararium-mesh/src/`, `tw5/` = `packages/lararium-tw5/src/`). Read beside `road/browser-loading.md` (the byte plane, R1–R11) and `gems/design/clockless.tid`.

Canon read: `bags/lares/ha.ka.ba/lares/api/pono/{nalu,servo}.mem`, `bags/lararium/ha.ka.ba/lararium/api/{nalu-engine,projection-nalu}.mem`, the memory ruling `lar:///ha.ka.ba/memory/claude/project/nalu-as-above-so-below` (operator, 2026-11-26: "any path that turns store changes into tiddlers ... goes through the Nalu engine's one form and its crest door; the seed counts as WAVE ZERO, never a bypass").

## 1. The engine in one page

Lares (Artificer): the nalu does not live in one class. It runs as **one motion composed from five small parts**, and its claim to uniqueness lives in how they compose, not in any one of them.

**The parts** (all of `mesh/nalu/` stays pure; every shore enters as a port, `mesh/nalu/ports.ts:1-13`):

| part | file | what it does |
|---|---|---|
| `CoalesceSeat<K>` | `mesh/nalu/coalesce.ts:46` | lossy, newest-per-key; a mark carries only the key, the run reads the live source; level-triggered (running + dirty bit per key) |
| `AccumulateSeat<T>` | `mesh/nalu/accumulate.ts:83` | lossless; arrival owes one drain; waves of at most `depth`; refusals held on a named cause; spill / refill / dead-letter |
| `serialLane` | `mesh/nalu/lane.ts:6` | order only: one act at a time, a rejection never wedges |
| the servo | `mesh/nalu/servo.ts:21,57` | `bandHolds` (Schmitt deadband) and `breathingGate` (`depth = √(2·λ·S)` over caller-counted units, no durations) |
| the wave board | `mesh/nalu/wave.ts:69` | one replaceable status record per road (depth, reserve, drops, drained), itself written through a coalesce seat |

Around them stand the TW5-side pieces: the **slice rule** `takeCrest` (`mesh/wave-crest.ts:47`), the **landing queue** `WaveLanding` (`tw5/wave-landing.ts:43`), the **one form** `naluFieldsOf` (`tw5/nalu-form.ts:37`), the **applier and crest door** (`tw5/modules/nalu-engine.ts:86,107`), and the **host-task yield** (`mesh/host-task.ts`), which picks `setImmediate` → `scheduler.yield` → `MessageChannel` → zero-delay timer.

**The motion, store change to tiddler:**

```
Automerge doc change (one transaction, many patches)
  └─ MemeProvider.handleChange                      mesh/meme-provider.ts
       ├─ _changesetGate  CoalesceSeat<bagId>  per-key lanes, start=host-task   :69   (projections with onChangeset)
       └─ _titleGate      CoalesceSeat<uri>    per-key lanes, start=host-task   :53   (fallback, per title)
          run reads the LIVE record + heads at flush, never the patch
  └─ IslandAdaptor.onChangeset(union) → WaveLanding.enqueueFamily   tw5/island-adaptor.ts:1117
     IslandAdaptor.onUriChanged(change) → enqueue (family of one)   :1092
  └─ WaveLanding.drain                                              tw5/wave-landing.ts:146
       yield to host once (marks during the yield join this drain)
       owed pass (titles whose landing failed twice, re-tried first)
       slice = takeCrest(queue, whole families, count ≤ 200; first family rides whatever it weighs)
       PREPARE each change (awaits allowed: resolveLayered, heads, kahua shadow)  island-adaptor.ts:736
       ONE CREST: $tw.lares.applyNaluCrest(() => apply × N), no await inside       wave-landing.ts:186
         each apply re-reads drain/sent/ledger/standing value, compares nalu form (sameWithStamp),
         writes through applyNalu only when the form differs                       island-adaptor.ts:760-800
       deferred applies (a hand stands, or own write moved) → landOne, slice order
       retry pass, slice order; second failure → owed + alert
       onSliceLanded(count); yield to host if more queued
  └─ TW5 gathers changed titles until its own nextTick → ONE `change` dispatch per crest
  └─ observers: widget refresh, reaction-router, disk projector CoalesceSeat<root>, DOM CoalesceSeat<"frame">
```

**Wave zero** rides the same form before TW5 starts: `layIslandComposition` → `readIslandSeed` (`tw5/island-seed.ts:77`, one `resolveLayered` per visible title, `:93-101`) → `naluFieldsOf` → `$tw.preloadTiddlers` (zero dispatches) → `standFromSeed` teaches the ledger what stands (`island-adaptor.ts:454`) → the queue's `checkpoint()` resolves at first quiescence (`wave-landing.ts:92`). The replay that follows compares the same form against the preload and writes nothing.

**The return leg** (hand → store) closes the loop: TW5 `change` → shore → `Drain` (`tw5/drain.ts:106`): one store write in flight shore-wide, generations per title, fair by oldest owed generation, receipts concurrent. A wave's own echo reads as **foam** by comparing against the **landed ledger** (`island-adaptor.ts:708`), never by the apply flag, since TW5 dispatches after the flag lowers (N-4).

**Gates, seats, backpressure, ordering:**
* *Gates*: upstream coalesce (drops intermediates), downstream one queue (drops nothing), the crest (one dispatch). Canon's phrase: "coalesce-per-key → one queue → one crest per slice" (`nalu-engine.mem#/gate-families-shore`).
* *Seats*: the two families stay distinct by type tag only (`NaluFamily`, `ports.ts:7`); no base class.
* *Backpressure*: by count only. The coalesce seat self-clocks on completion (a mark during a run owes exactly one more); the accumulate seat spills past `maxDepth` to a reserve; the INGEST settle halves its limits on refusal (`scaleLimits`, `wave-crest.ts:62`). Upstream credits stay **unbuilt** (`servo.mem#/polarity`, `projection-nalu.mem#/network-ring`).
* *Ordering*: arrival order at the shore queue, whole families never cut; within a slice, a title whose earlier change deferred keeps every later change of it behind (`wave-landing.ts:190-192`). No timestamp orders anything.

## 2. Invariants as canon states them, and where code enforces each

| # | canon | enforced at |
|---|---|---|
| I1 | No clock decides on the surface (`nalu.mem#/the-surface`; `servo.mem#/entry`) | `servo.ts` exports no duration (witness `mesh/tests/nalu-servo.test.ts:12`); `ports.ts:2-3` "arms no timer"; coalesce `now` only measures (`coalesce.ts:28`, used `:183`) |
| I2 | One form above and below (`nalu.mem#/the-wave-shape`; memory ruling) | `nalu-form.ts:37`; callers `nalu-engine.ts:78`, `island-seed.ts:101`, `glass-mirror.ts:164`, `glass-port-adaptor.ts:151`, comparison `island-adaptor.ts:776,800` |
| I3 | One applier per wiki (N-1) | module singleton `nalu-engine.ts:60-61` |
| I4 | One crest, one dispatch; engine holds no queue/timer (N-2) | `nalu-engine.ts:107-116`; no-await run `wave-landing.ts:186-200`; witness `tw5/tests/wave-landing-one-tick.test.ts` |
| I5 | One queue per engine, owned by the shore (N-3) | `island-adaptor.ts:399-437` (`LandingDoorUnavailableError`, `LandingDoorOccupiedError` `:402-403`) |
| I6 | Apply flag covers call/crest, never the dispatch (N-4) | `finally` restore `nalu-engine.ts:91-98,111-115`; foam by ledger `island-adaptor.ts:708-711` |
| I7 | The grain: one store change = one family; never cut (unified-nalu law) | `takeCrest` `wave-crest.ts:47-58`; `enqueueFamily` `wave-landing.ts:93`; witness `tw5/tests/wave-landing-family-grain.test.ts` |
| I8 | Coalesce: M marks cost ≤ M+1 runs; no storm starves a key (`projection-nalu.mem#/guards`, receive-livelock) | `coalesce.ts:62-71` (mark on running key sets dirty), re-admit `:189` |
| I9 | Accumulate: every item conserved; a lone item drains as surely as a full pool (`servo.mem#/loop`) | `accumulate.ts:171-188`; spill `:261`, dead-letter `:256`, held `:224` |
| I10 | Refusals hold on a cause; no host turn retries on its own (`clockless` D) | `accumulate.ts:177` (cause re-read only when a drain starts or `wake()`) |
| I11 | Completions-only-teach (`servo.mem#/guards`) | `GateMeter.ran` takes spans the caller hands in (`servo.ts:38`); no failure path feeds it |
| I12 | Seed lands as wave zero, no `change` dispatch (`nalu-engine.mem#/the-seed`) | `island-seed.ts:93-101`; `sovereign-kernel.ts:577-605` |
| I13 | Wave status replaces, never appends; unchanged writes nothing (`wave.ts` header) | `wave.ts:80-82`; `wave-shore.ts:61-68` |

## 3. What it resembles, and where it differs

Lares (Council):

* **Transaction batching in reactive UIs** (Vue 3 scheduler, MobX `transaction`, Yjs `transact`, Solid `batch`; canon cites them, `nalu.mem#/the-wave-shape`). Same shape: N writes, one notification. *Differs*: the boundary comes from TW5's own `nextTick` plus a no-await run, not a transaction API (`tw5-vm.ts:159` still probes a `wiki.transact` canon says TW5 ships none of).
* **FRP glitch-freedom** (DREAM). One crest gives every observer one consistent `changedTiddlers`. *Differs*: only per crest; a family larger than 200 lands alone, and deferred applies (`landOne`) land after the crest in later dispatches, so glitch-freedom holds per slice, not per causal change.
* **Actor mailbox / single consumer.** `WaveLanding` behaves as one mailbox per wiki with batched dequeue; the `Drain` enforces one write in flight. *Differs*: batching by family grain, and messages compare against standing state before effect.
* **SEDA** (Welsh 2001): stages joined by queues, per-stage batching controllers. The resemblance runs close: provider stage → shore stage → engine stage, with the servo as the batching controller. *Differs*: SEDA's controllers target latency; the nalu refuses every latency set-point (attacker owns the clock) and tunes by counts alone.
* **Reactive Streams / credit flow control.** *Differs most*: no `request(n)` demand travels upstream; a producer never learns the shore's depth. Canon names the credit cure and marks it unbuilt.
* **Level-triggered reconciliation** (Kubernetes controllers). The coalesce seat and the disk projector (`disk-projector/start.ts:45-56`) match it closely: a mark nudges, the run reads current state.
* **Nagle / self-clocking** (TCP ACK clock). The coalesce seat paces on its own run's completion.
* **Differential dataflow / timely.** *Differs*: no logical timestamps, no frontiers, no progress tracking. Order comes from arrival alone; "done" means local quiescence (`idle()`), not a closed frontier.
* **CRDT sync** (Automerge). Automerge supplies convergence; the nalu supplies **delivery** of a composed (layered) view. It never merges; it resolves `topmost wins` per title at prepare time.
* **Elm Architecture** (canon's yin-collapse): the wiki as the one model, TW5 as the runtime.

**The unique holistic property, plainly:** the house runs **one clockless, state-compared delivery pipeline whose boot path forms its own first wave**. Four things hold together, and each one leans on the others:
1. *One form, both directions in time* (seed preload and live landing build fields through one function), so the boot→live handoff reads as idempotent by construction: the replay compares and writes nothing.
2. *Identity by what stands, not by flags or sequence numbers*: echoes (foam), hands and stale prepares all decide by comparing standing values against the landed ledger.
3. *Pacing by causal edges only*: host-task yields, run completions, arrivals, refusals with named causes. No timer and no duration anywhere in the motion, including the governor.
4. *Two lawfully different loss disciplines composed in series*: lossy-newest upstream, lossless-ordered downstream, then a single-dispatch crest, with whole-family grain preserved end to end.

Each piece has prior art; the composition, with a seed that rides the engine rather than around it and a governor with no clock, does not appear in any one system cited above.

## 4. Roads that bypass the engine today

Breach-Watch (Triage): split by plane. "Bypass" here means a store→tiddler road off the form or the crest door, or a counted drain hand-rolled beside the seats.

**Record plane (store → tiddler):**
* **Glass live landings**: the page mirror lands each port record with `wiki.addTiddler(naluFieldsOf(...))` (`tw5/glass-port-adaptor.ts:151`), through the form but with no queue, no crest door and no host-task slicing; one port message lands in one synchronous loop (`:212`), so TW5's tick coalesces it by accident of shape.
* **Floor swap**: `floorReadFace.subscribe` speaks each moved title as its own change (`mesh/floor-bag.ts:243-249`), so a swap of N titles enters the queue as N families of one, and titles read from the base resolve through a promise (`:247`), arriving out of `moved` order. The grain law (I7) does not see the swap as one store change.
* **`TW5Engine.ingestCarrier`**: deserializes a carrier straight into `wiki.addTiddler` (`tw5/tw5-vm.ts:146-160`), off the form; only `scripts/frame-baseline.ts:63` calls it today.
* **Disk capture**: `captureWikiOf` writes fields with `addTiddler` and awaits the next dispatch (`packages/lararium-node/src/disk-capture.ts:224-238`); a disk → wiki road off the form.
* **Boot set**: core and plugin tiddlers enter preloads off the form, by canon ("the boot set's own titles left out", `nalu.mem#/the-wave-shape`); R3 in browser-loading.
* Hand writes (alerts, `$:/temp`, verbs, `place-meme.ts`, `lar-root-services.ts`) write the wiki directly by design: they originate in the wiki and return through the `Drain`, not as store changes.

**Byte plane (CID → bytes), all beside the seats:**
* `drainCounted` (`packages/lararium-browser/src/browser-genesis.ts:63`, `GENESIS_CAS_IN_FLIGHT = 32` `:60`): 32 continuous lanes, a hand-rolled twin of `AccumulateSeat` with `PONO_FLUSH_GATE.depth = 32` (`accumulate.ts:27`). R2.
* The lazy pump (`tw5/lazy-resolver.ts:226-241`, `LAZY_RESOLVES_IN_FLIGHT = 16` `:60`): an unbounded `waiting` set, a count of 16, reading `resolveByCid` directly (`:123,204`) and skipping `FloorBag.open`'s join. Its *landing* rides nalu (`enqueueNalu`, `:171`). R7.
* `keyhive-provider.ts:1092-1104` slices by `PONO_FLUSH_GATE.depth` with a host yield: borrows the constant, not the seat.
* Serial opens: `FloorBag.openAll` (`mesh/floor-bag.ts:149`), `resolveFloorIndexed` (`mesh/floor-manifest.ts:373-375`), face engines (`tw5/wiki-engine.ts:147,166`). R4, R10.
* Composite walks open every envelope (`mesh/composite-store.ts:781`; callers `tw5/record-port-handler.ts:278`, `tw5/wiki-corpus-reader.ts:86`). R8.
* Three CID readers and three OPFS writers in the browser; `browserCidShore` (`packages/lararium-browser/src/browser-cid-shore.ts:20`) never adopted `makeCidResolver` (`mesh/cas-transit.ts:134`). R2, R11.
* The glass boot ships core and plugins base64 over postMessage (`tw5/record-port-handler.ts:244`). R9.

**Canon/code drift a judge will trip on:** `nalu-engine.mem#/gate-families-shore` still says "a per-URI debounce" where code runs a host-task coalesce (`meme-provider.ts:53-60`); `nalu.mem#/the-wave-shape` still names a "20 Hz `setInterval` server tick" for capture where `capture-engine.ts:202` drains on arrival; `projection-nalu.mem` keeps "accumulate shrinks its batch depth under load" and "a timed coalesce GROWS its window" beside `servo.mem`'s ruling that no window stands.

## 5. Questions a deep-CS reader should ask

Lares (Liminal): kept open on purpose; no answers offered here.

1. **Liveness under a silent peer.** Nothing in the motion waits on a peer, so a silent peer stalls no drain. But: an `AccumulateSeat` with no `retry.cause` holds refusals until a person acts (`accumulate.ts:177`, `retry()` `:123`); `WaveLanding.owed` retries only when some later enqueue kicks a drain (`wave-landing.ts:148-163`), so a quiet wiki leaves an owed title owed indefinitely. Does "progress as evidence, never a lease" (clockless P) give a liveness guarantee, or only visibility?
2. **Unbounded queues.** `WaveLanding.queue` carries no ceiling and no spill (`wave-landing.ts:47`); `breathingGate` sets `maxDepth = ∞` (`servo.ts:58-61`); the lazy `waiting` set grows by title; per-key coalesce lanes start one flight per key with no cap on `flights` (`coalesce.ts:144,159`), and `MemeProvider._titleGate` runs per-key. What bounds memory under a replay storm across thousands of titles? Canon's own law: "whoever holds the reserve holds the backpressure risk."
3. **Fairness.** FIFO by family; a family over 200 monopolizes its slice; the prepare phase awaits each change serially (`wave-landing.ts:178-181`), so a slice's latency scales with its slowest `resolveLayered`. Across islands sharing one thread, the host-task yield gives each a turn, but no weight. Does arrival-order FIFO plus host yield suffice, or does a bag with a hot writer starve another bag's changes behind it in the one queue?
4. **Ordering without clocks.** Per-key provider flights finish in completion order, not Automerge's causal order, so two titles of one transaction on the per-title path can land in different slices; the changeset path exists to prevent this, yet the fallback remains. The floor swap scatters (§4). Level-triggered reads converge on the final state; what intermediate states can an observer see, and does any observer (reaction-router, disk projector) act on an intermediate as if final?
5. **Prepare/apply race.** Apply re-checks hands and own writes (`island-adaptor.ts:760-800`) but not a remote change that landed in the store during the prepare: the composition read at prepare may already trail. Convergence relies on that later change's own queue entry. Can a slice land an older value *after* a newer one for the same title across two slices?
6. **Causal stability.** The seed checkpoint resolves at local quiescence (`settleSeedIfIdle`, `wave-landing.ts:242`), and `markSyncComplete` flushes the provider per bag; neither names a causally stable cut across peers. What does "seeded" promise about heads, and can a reader distinguish "nothing more coming" from "nothing more arrived yet"? (No global now says it cannot; does the API admit that?)
7. **The crest's boundary rests on TW5's `nextTick`.** If any code awaits inside a crest run, I4 breaks silently (`nalu-engine.ts:104-105` warns, nothing enforces). Should a returned thenable throw?
8. **One engine or two?** The glass mirror runs a second landing loop through the form but without the queue or door (§4); the byte plane runs three drains beside the seats. Judged as one engine, does the nalu own every road from store to rendered tiddler, or only the record leg inside an island?
9. **The servo's reach.** `breathingGate` serves stream hearing only (`tw5/stream-hearing.ts:141`); every other seat runs the fixed `PONO_FLUSH_GATE` or none. Does √(2λS) (an EOQ form) hold its optimality assumptions (steady arrivals, linear holding cost) for bursty CRDT replays?
