# The loading road: how bytes reach a rendered tiddler (browser, node)

> 🔄 MOSTLY LANDED (familiar 2026-12-11): the before-founding slices landed (the completion-driven fetch seat via F2, slice 8 as the generic `boot` mark F5′, T1 one CID spelling, T3 no per-operator pin, the CAS storm cured); §9's peer amendment and the after-founding slices (packs, node reading in place, the glass boot shore, coverage certificates) stand named in step-5b.md §S′. Burns with road/ at step 7.

load-reader (Lares Spirit), bearing `loading.reads-its-own-road`, 2026-12-10.

Scope: static reading of `/home/joshu/sdm-benches/pulama.founds` at `26a01d36d` (the three cures `ef901c374`, `4638e0365`, `47530f184` included). Every path below resolves in that tree. Nothing ran; the timing figures come from the commit messages and count as testimony. Only this file got written.

Canon read: memory ruling NALU: AS ABOVE, SO BELOW (`lar:///ha.ka.ba/memory/claude/project/nalu-as-above-so-below`), `bags/lares/ha.ka.ba/lares/api/pono/nalu.mem`, `bags/lararium/ha.ka.ba/lararium/api/projection-nalu.mem`, `held-leaves/gems/design/the-floor.tid`, `bags/lararium/ha.ka.ba/lararium/mesh/{genesis-doc,island-protocol-cas-wire,place-floor-pin}.mem`, `bags/lares/ha.ka.ba/lares/docs/pono/browser-vessel-lift.mem`.

## 0. The corpus by measure

Ink-Clerk (Lorekeeper): `genesis/seed.json` names 13 blobs and 23 tiddlers. `genesis/cas/` holds 9574 files:

| member | count | bytes |
|---|---|---|
| TW5 core (`tiddlywikicore`) | 1 | 2.42 MB |
| plugin and theme blobs (lararium, memetic-wikitext, vanilla, snowwhite, boot-shadows) | 5 | 2.02 MB |
| floor manifest + plugin offering | 2 | 3 KB |
| floor record indexes (elyncia, lararium, lares, sdm, workshop) | 5 | 4.08 MB |
| record envelopes the indexes name | 9561 | 16.4 MB |
| of those, `floorBootRequired` (opened at every mount) | **17** | **31 KB** |

So a boot that renders needs about 8.5 MB across 30 members. The first browser boot copies all 9574 into OPFS, more than half of them envelopes that no boot opens.

## 1. Every road, served origin to rendered tiddler

Map-Wisp (Scryer): eleven roads, numbered, so later sections can point back to them.

**R1 · seed.** The page reads `<origin>/genesis/seed.json` (`packages/lararium-web/src/genesis-anchor.ts:48`) and hands it to the vessel worker. `loadGenesis` materializes the oracle CRDT from it (`materializeGenesisIsland`, `packages/lararium-browser/src/open-browser-vessel.ts:1716`) under the deterministic doc id, or finds the IndexedDB copy on reload. Records reach islands as the `@floor` slot's Automerge doc (R6).

**R2 · genesis byte copy.** In the same hook, `fetchGenesisCasToOpfs` (`open-browser-vessel.ts:1741` → `packages/lararium-browser/src/browser-genesis.ts:111`) fetches every seed blob from `<origin>/genesis/cas/<cid>`, then reads each index back from OPFS and fetches **every envelope** it names (`browser-genesis.ts:133-140`). Each `ensure` reads any existing file, re-hashes it, and on a miss fetches, re-hashes and writes through the worker's sync handle (`browser-genesis.ts:119-128`, `writeCasFile` `:80`). On reload the same pass re-reads and re-hashes all 9574 files (the "reload 16.9 s" in `ef901c374`). Then a second check re-reads and re-hashes the 13 seed blobs (`open-browser-vessel.ts:1742-1745`).

**R3 · engine and plugins, per island.** `runSovereignKernel` reads the core by `coreHash` (`packages/lararium-tw5/src/sovereign-kernel.ts:453`) and each plugin CID one after another (`:458`) through the island's `resolveByCid`. On the browser that resolver comes from `browserCidShore({ readLocal: readCasBlobFromOpfs, origin })` (`packages/lararium-browser/src/browser-sovereign-island-model.ts:66`, `browser-cid-shore.ts:20`). `readCasBlobFromOpfs` hashes on read (`browser-genesis.ts:168`), `casBlobPreloads` hashes again by CID, and the kernel hashes the core a third time (`sovereign-kernel.ts:479`). The plugin tiddlers enter `bootTw5` as preloads. They skip the nalu form; `nalu.mem#/the-wave-shape` leaves "the boot set's own titles" out of wave zero on purpose.

**R4 · floor mount, per island.** `resolveFloorIndexed` (`sovereign-kernel.ts:503` → `packages/lararium-mesh/src/floor-manifest.ts:353`) reads the manifest and then each index (4 MB of JSON parsed per island), and opens the 17 boot-required envelopes one `await` at a time (`floor-manifest.ts:373-379`). Each slug becomes a `floorBag` with its own `whole` cache and `fetchOnce` join (`packages/lararium-mesh/src/floor-bag.ts:101`, `:114`).

**R5 · wave zero.** `layIslandComposition` lays the stack (`packages/lararium-tw5/src/island-recipe.ts:141`), with the floor read face under the oracle (`:179`). `readIslandSeed` walks `listVisible` → `resolveLayered` (`packages/lararium-tw5/src/island-seed.ts:93-94`). That call reads each layer's `readNow` (`packages/lararium-mesh/src/composite-store.ts:529-530`), so a floor title arrives as its **skinny header** and no envelope opens. Every record lands through `naluFieldsOf` into `$tw.preloadTiddlers`. This road rides the nalu form.

**R6 · CRDT waves.** Automerge → `MemeProvider` (a `CoalesceSeat` per bag) → `IslandAdaptor` landing queue → `$tw.lares.applyNaluCrest`. A floor swap (`floorHold.swap`, `floor-bag.ts:287`) speaks its moved titles through `floorReadFace.subscribe` (`:239-250`) into the same composite change stream. Rides nalu.

**R7 · lazy bodies.** TW5's `lazyLoad` on a skinny header → `installLazyResolver` (`sovereign-kernel.ts:643`) → `hydrateFloorFields` → `resolveByCid(cid)` **directly** (`packages/lararium-tw5/src/lazy-resolver.ts:123`), never through the floor bag. The splice lands by `lares.enqueueNalu` (`lazy-resolver.ts:171`), so the landing rides nalu. The fetch side gets paced by a hand-rolled count pump (`:231`, `LAZY_RESOLVES_IN_FLIGHT = 16`).

**R8 · composite walks.** `CompositeStore.entries()` (`composite-store.ts:781`) calls `resolveTopmost` (`:692`), which calls `store.get`. For a floor title that reaches `floorReadFace.get` → `bag.open` (`floor-bag.ts:216`), so **every envelope opens**. Two walkers call it at boot: the record port's snapshot (`packages/lararium-tw5/src/record-port-handler.ts:278`) and the sense corpus reader (`packages/lararium-tw5/src/wiki-corpus-reader.ts:86`). After `4638e0365` these walks account for the wiki island's 7867 reads, one per envelope.

**R9 · glass.** The page mirror boots its own engine. The island ships core and plugins **base64 over postMessage** in chunks (`postBoot`, `record-port-handler.ts:244-262`), and then the snapshot from R8, its records whole even though a `skinny` port width exists (`packages/lararium-tw5/src/record-port-projection.ts:27`). The glass builds preloads with `naluFieldsOf` (`packages/lararium-tw5/src/glass-mirror.ts:164`): the nalu form above.

**R10 · face engines (daemon).** Cross-face reads compose a `WikiEngine` whose floor bags call `openAll()` (`packages/lararium-tw5/src/wiki-engine.ts:147`, again on swap `:166`). `openAll` awaits titles **one at a time** (`floor-bag.ts:149`), and `bootFromSet` re-reads core and plugins for the inner TW5 boot (`packages/lararium-keyhive/src/operator-daemon-behavior.ts:842`).

**R11 · floor accept / Nexus floor.** `browser-floor-read.ts:72` fetches `<hearth>/cas/<cid>` with no local leg. `browser-floor-pin.ts:95-101` keeps a third local-then-origin reader, and its `stage` writes OPFS through yet another serial writer (`writeBlobsOpfs`, `:64`). The islands then follow the swap through R6/R7.

Lares (Stranger): each island in the browser (the daemon island, each wiki island) walks R3 and R4 on its own, and the glass walks R9 on top. That gives three or four boots that each read ~4.4 MB of code and parse ~4 MB of indexes.

## 2. Which roads ride nalu

Lares (Council): the ruling covers "any path that turns store changes into tiddlers", and it adds: "reach first for the projection-nalu pattern (source, gated wave, sink, two gate families) before inventing a loader."

| road | store → tiddler leg | byte-fetch leg |
|---|---|---|
| R5 wave zero | **nalu form** (`naluFieldsOf` → preload) | none, since headers stay skinny |
| R6 waves, swaps | **nalu crest** | n/a |
| R7 lazy | **nalu** (`enqueueNalu`) | hand-rolled count pump; skips the bag's join |
| R9 glass | **nalu form** | base64 over the port; whole-text snapshot |
| R3 boot set | outside wave zero by canon (engine code, not store) | 3 hashes per blob per island |
| R2 genesis copy | none | hand-rolled `drainCounted` (`browser-genesis.ts:57`) |
| R8 walks | none: they read the composite, not the wiki | open every envelope |
| R10 face engines | engine preloads | serial `openAll` |
| R11 accept | via R6 | three separate CID readers, two serial OPFS writers |

Verdict on the three cures:

* **`ef901c374` (genesis drains 32 in flight)** built a parallel pipe. `drainCounted` re-implements what `AccumulateSeat` already holds (`packages/lararium-mesh/src/nalu/accumulate.ts:83`, `PONO_FLUSH_GATE.depth = 32`, `:27`): a source (HTTP), a count gate and a sink (OPFS). The one difference: `drainCounted` keeps 32 lanes going continuously, while the seat drains in waves; the seat answers to the servo law either way. The deeper fault lies upstream: R2 itself has no reason to exist in this form (§3).
* **`4638e0365` (the storm reads once)** cured three causes at once. The reaction-router guard (`packages/lararium-tw5/src/modules/reaction-router.ts:70`) cures at the cause, but it opens a hole: papalohe wires inside a floor carrier that nobody renders never register (25 carriers under `bags/` mention papalohe). The lazy count pump runs a second hand-rolled drain. The floor-bag join (`floor-bag.ts:114`) helps only R8, since R7 reads `resolveByCid` directly and the bag never sees it. The walks still open the whole corpus.
* **`47530f184` (opfs-hold)** handles lifecycle, not a loading road, and stays sound. Part of what it drains, though, comes from R2's thousands of spans; cut R2 and the hold drains in a breath.

On the nalu engine itself, all three cures stand clean: every tiddler landing still goes through its form and its doors. They built parallel pipes on the **byte plane**, though. They hand-rolled count drains beside the mesh's nalu seats, and they added CID readers beside the mesh's own `makeCidResolver` (`packages/lararium-mesh/src/cas-transit.ts:134`: local, then transit, then a verified write-through). The browser never adopted that resolver. `browserCidShore` gives no write-through, so an island that misses OPFS fetches again on every boot.

## 3. Work repeated or never needed

Breach-Watch (Triage): ranked by bytes wasted.

1. **R2 copies 9561 envelopes that no boot reads.** A boot opens 17 of them; the rest open on render (R7) or in walks (R8). Lazy-and-skinny canon (the-floor.tid, "Lazy and skinny") already decides that the floor reads in place by CID. The eager copy exists because R3's origin leg asks `<origin>/cas/<cid>` (`browser-cid-shore.ts:28`), and the static genesis host serves only `/genesis/cas/<cid>` (`packages/lararium-mesh/src/pronaos.ts:250`). The house porch serves `/cas/` only for released floor CIDs (`packages/lararium-node/src/floor-porch.ts:110`). So an island cannot reach a genesis envelope lazily, and the copy fills that gap.
2. **The reload re-verify pass.** R2 re-reads and re-hashes ~25 MB on every reload, and the `missing` check re-hashes 8.5 MB more, while every later read already verifies (`browser-genesis.ts:168`). The house only needs one verification per read.
3. **R8 opens every envelope in the wiki island,** and R9 then ships them whole to the page. A skinny port could read `readNow` the way R5 does.
4. **R7 and R8 read one envelope by two roads.** The lazy resolver skips `floorBag.open`, so the bag's `whole` cache and join never cover it. Each island also holds a `whole` map of every opened record (`floor-bag.ts:102`) while TW5 holds the same text.
5. **The boot set gets hashed three times per island** (R3), and the island count multiplies that. The glass then receives the same 4.4 MB re-hashed (`record-port-handler.ts:252`) and base64-inflated by about a third.
6. **Indexes get parsed per island per boot** (4 MB JSON × islands). Island sovereignty accepts some of this. A packed index form (§6) would shrink it.
7. **R10 opens titles serially**, one `await` per title, 9561 awaits deep on first use.
8. **Three CID readers and three OPFS writers in the browser**: readers `browserCidShore`, the floor-pin `fetchCas`, the floor-read `fetchCas`; writers `writeBlobsToCasOpfs` (`browser-genesis.ts:34`, serial `createWritable`), `writeCasFile` (`:80`), and `writeBlobsOpfs` (`browser-floor-pin.ts:64`, serial).
9. **The porch re-parses every floor index on each `/cas` request** (`releasedFloorCids` inside the handler, `floor-porch.ts:110`). Any lazy browser fill against the porch would pay that cost 9561 times.

## 4. The blurs

Lares (Pedagogue): one word should name one thing.

| word | the things it names now | where |
|---|---|---|
| **floor** | (a) the CID-addressed canon (manifest, indexes, envelopes); (b) the `@floor` slot, which holds the *oracle CRDT doc* (`FLOOR_BAG = FLOOR_DOC_URI`, `packages/lararium-mesh/src/wiki-recipe.ts:83`; seed titles under `lar:///ha.ka.ba/bags/floor/…`); (c) `FLOOR_WIKI = "lares"`, the wiki a faceless page stands on (`catalog-view.ts:88`); (d) the glass's "stands on nothing" state (`packages/lararium-web/src/glass/stand.ts:32`, `kind: "floor"`); (e) floor card, floor pin, floor key | many |
| **genesis** | the seed (`seed.json`), the oracle CRDT (`materializeGenesisIsland`), the genesis *floor* (the manifest the seed witnesses), the byte dir `genesis/cas`, and the `genesis-load` moment | `browser-genesis.ts:25`, `open-browser-vessel.ts:1713` |
| **loadGenesis** | one keel hook doing five acts: write boot keys, materialize the oracle, seat hearth canon, copy bytes (R2), verify | `open-browser-vessel.ts:1713-1752` |
| **load** | `loadGenesis`, `loadCorpora`, the `LOAD` verb (the skinny-handle *write* side), TW5's `lazyLoad` (the *read* side) | `action-handler.ts:857`, `lazy-resolver.ts` |
| **lay / laid** | `layIslandComposition` (stack the layers), the burned "lay road" (canon INGEST, "Canon takes no lay"), and `vessel lay`'s mirrors leg | `island-recipe.ts:141`, the-floor.tid |
| **stage** | checkout-cut `stage` (copy members into the runtime CAS), floor-pin `stage` (an OPFS write), the kahua *memory stage*, mask stage bands | `checkout-floor.ts:101`, `browser-floor-pin.ts:103` |
| **mirror** | `mirrorGenesisCasFs` (a byte copy), the disk mirror (a projection), the glass mirror (an engine over a port) | `node-cas.ts:100`, `glass-mirror.ts` |
| **settle** | `MirrorSettled` (the glass's width outcome), a floor three-way merge "settles to the floor", a save's receipt settling | `stand.ts:24`, the-floor.tid |
| **engine CID** | the manifest spells it CIDv1 base32 (`bafkrei…`); the seed and kernel spell it bare hex (`4da77b…`); one byte string wears two spellings | `genesis/cas/<manifest>`, `sovereign-kernel.ts:479` |
| **plugins** | named twice: seed `blobs` and the floor manifest's offering; the CIDs match | seed vs offering |

Two roads also wear one name. The "CID shore" covers R3's island reader and, in the-floor.tid, the swap's reader too, yet the code spells it four ways (§3.8). "Mount" means both `resolveFloorIndexed` (R4) and "the vessel rewrites each recipe's floor entry" (`browser-floor-pin.ts:13`).

## 5. The node, for isomorphism

Map-Wisp (Scryer): the node runs the same kernel (R3–R10 share `sovereign-kernel.ts`, `island-seed.ts`, `lazy-resolver.ts`, `wiki-engine.ts`, `record-port-handler.ts`). The substrate legs differ:

| leg | browser | node |
|---|---|---|
| genesis bytes | HTTP → OPFS, all 9574, every boot re-verifies (R2) | `mirrorGenesisCasFs` copies `genesis/cas` → runtime CAS, every boot re-reads and re-hashes both sides of every member (`packages/lararium-node/src/node-cas.ts:107-145`) |
| checkout canon | none | `cutCheckoutFloor` cuts `bags/` into `cache/floor/cas` (`packages/lararium-node/src/checkout-floor.ts:110`), then `stage` copies every member again into the runtime CAS (`packages/lararium-node/src/open-node-vessel.ts:3333`, `:3343`) |
| island resolver | `browserCidShore`: OPFS, then origin `/cas`, **no write-through** | `makeNodeCasResolver`: cidDir, then corpus dir, then shore via mesh `makeCidResolver` **with write-through** (`node-cas.ts:227-232`) |
| walks (R8), face engines (R10), lazy (R7) | same code | same code, same costs (cheaper per read on fs) |
| serving | static host serves `/genesis/cas`; porch serves released `/cas` | porch re-parses indexes per request (`floor-porch.ts:110`) |

The isomorphism holds in shape. Both vessels copy bytes to where islands read them, and the node already holds a second local tier (`corpusCasDir`, `node-cas.ts:230`) that could read `genesis/cas` and `cache/floor/cas` in place. The copy costs the node little; it costs the browser 9561 HTTP round trips. The browser shore drifted from the mesh resolver the node uses.

## 6. The pono shape

Lares (Artificer): **one road per kind**, each riding the house's own seats.

* **Bytes: one CID shore per vessel, from the mesh.** `makeCidResolver(local tiers, transit legs, write-through)` (`cas-transit.ts:134`) answers every CID read on both vessels: islands, floor pin, floor read, genesis fill. Its local tiers: OPFS on the browser; runtime CAS, then `genesis/cas`, then `cache/floor/cas`, read in place, on the node. Its transit legs: `/genesis/cas/<cid>` for genesis-named CIDs and porch `/cas/<cid>` for released ones. One verification per read, and a verified remote read writes through.
* **Fill: one accumulate gate.** Every counted drain (R2's fill, R7's lazy fetch, any background fill) rides `AccumulateSeat` from `mesh/nalu` with the pono gate. If the seat's wave shape reads wrong for a fetch flight, a sliding-window seat lands in `mesh/nalu` beside it, never inside a feature file. Burn `drainCounted` and the lazy pump.
* **Genesis boot: the boot set alone.** Before the first island starts, the vessel needs the 13 seed blobs and the 17 boot-required envelopes (about 8.5 MB, 30 requests). Everything else reads lazily through the shore. Local-first law (`causal-islands`) still wants the canon held on the vessel, so after `ea` a background fill pulls the rest through the accumulate gate. It reads the **packed envelope** form, which keeps the fill to a handful of requests.
* **Packed envelope.** The cut (genesis bake and checkout cut alike, one `cutFloor`) writes one pack blob per bag: the bag's envelopes concatenated in index order, addressed by its own CID, which the manifest names beside the index. The fill fetches one pack per bag, splits it by the index's order, verifies each envelope against its own CID, and writes each one through. A reader still trusts nothing but the per-envelope CID ("one hash, one bytes" stands untouched). The node's `mirrorGenesisCasFs` burns; its tier reads in place.
* **Envelopes: one reader per island.** The lazy resolver opens through `FloorBag.open`, so one join and one cache serve R7, R8 and R10. `openAll` drains through the gate, not one serial `await` per title.
* **Walks read skinny.** The composite gains a skinny walk over `readNow`, which already serves R5. The port snapshot serves floor titles as headers for every width; the glass answers its own `lazyLoad` over the port's existing `load` (`record-port-projection.ts:38`). The sense fold memoizes stalks by envelope CID (floor bodies never change under one CID) and walks after `ea` through the same gate.
* **Wires never hide in skinny records.** The cut records, in each index entry, whether a carrier bears papalohe wires. The router hydrates those few at boot, so the guard at `reaction-router.ts:70` stops losing them. Alternatively, `floorBootRequired` widens to wire-bearing carriers. Either way the cut decides, never a render.
* **Glass boot set.** The page shares the origin, so it reads core and plugins through the vessel's CID shore (OPFS, then HTTP cache), with the port's base64 `port:boot` kept only for a glass with no shared origin.
* **Names.** The CAS canon keeps **floor**. [REJECTED §10: the `@floor` doc keeps its name; "oracle" stays with the sigil and e-jing.] The glass's empty state gets its own name (`bare`). `loadGenesis` splits into its acts (names checked against the last week's renames). **Mirror** stays with projections; the byte copy disappears. **Stage** stays with the kahua stage; a CAS write says **rest** (`restMember` already says it, `checkout-floor.ts:60`). One CID spelling at rest (bare hex), with CIDv1 only on the wire.

## 7. Slices

Lares (Artificer): each slice small, each carrying its own witness, in landing order.

1. **Browser shore = mesh resolver.** `browserCidShore` becomes `makeCidResolver(readCasBlobFromOpfs, originTransit, writeCasFile)`; origin transit tries `/genesis/cas/<cid>`, then `/cas/<cid>`. Witness: an OPFS miss fetches once, the next boot reads OPFS; a tampered origin byte reads absent.
2. **One OPFS writer.** `writeCasFile` serves every write; `writeBlobsToCasOpfs` and `writeBlobsOpfs` burn; the floor-pin and floor-read `fetchCas` call the slice-1 shore. Witness: floor accept stages through the one writer (the existing KW and floor-pin witnesses stay green).
3. **Genesis fills the boot set alone.** R2 fetches the 13 seed blobs and the `floorBootRequired` envelopes. The `missing` check covers exactly those. No re-verify pass on reload. Witness: fresh-boot request count ≤ 40; reload reads no file it never opens; ceremony-e2e and shore-writes-e2e green.
4. **Counted drains ride `AccumulateSeat`.** The genesis fill and the lazy fetch move onto `mesh/nalu`; `drainCounted` and the pump burn. Witness: the existing lazy-resolver count-drain test, retargeted at the seat.
5. **Lazy reads open through the bag.** `hydrateFloorFields` takes the island's `FloorBag` reader; `openAll` drains through the gate. Witness: a lazy read and a walk over one title fetch once (extend `floor-bag.test.ts`).
6. **Skinny walks.** `CompositeStore.entriesNow()` over `readNow`; the port snapshot uses it; the glass answers `lazyLoad` over port `load`. Witness: a fresh boot's wiki island reads ~30 CAS members before the glass paints, not 7867.
7. **Sense fold by CID, after `ea`.** Stalk memo keyed by envelope CID; the fold walks through the gate after `ea`. Witness: a second fold over an unmoved floor reads no envelope.
8. **Wires in the index.** The cut writes a wire mark into index entries; the router hydrates marked carriers at boot. Witness: a floor carrier's papalohe wire fires with no render (reds under the current guard).
9. **Packed envelope.** `cutFloor` emits one pack per bag, named in the manifest; the background fill reads packs and writes through. Witness: fill request count equals the bag count; one corrupt envelope inside a pack refuses by its own CID, and the others land.
10. **Node in place.** `makeNodeCasResolver` gains the `genesis/cas` and `cache/floor/cas` tiers; `mirrorGenesisCasFs` and the checkout `stage` copy burn; the porch memoizes `releasedFloorCids` per board head. Witness: node boot touches no genesis file it never opens; porch `/cas` answers 1000 requests with one index parse.
11. **Glass boot set by shore.** The page reads core and plugins through the CID shore; `port:boot` stays as the cross-origin fallback. Witness: the glass boots with no `port:boot` message on a same-origin page.
12. **Names.** The renames in §6, one slice per word, readers and writers together, no alias (the `blur.names-the-thing` precedent, `26a01d36d`).

## 8. Forks

Lares (Liminal): none the rulings leave open. "Lazy and skinny" decides that reads go lazy. Local-first decides that the vessel holds its canon, and slice 9's background fill after `ea` meets both. Canon ("boot set titles left out of wave zero") already settles the boot set's separate road. One edge stays named rather than forked: per-island index parsing (§3.6) remains while islands keep no shared memory, and slice 9's pack can carry a compact index form when the cost shows in a probe.

## 9. Amendment (operator talk-story, 2026-12-10): every peer holds the whole canon

No client-server: a browser or phone, user-class or operator-class, stands as a peer, so it holds the whole canon (the origin may vanish; a sibling device joins with no server and takes canon from it; it holds the relay cap; local-first). Full fill reads as law, not waste. What stays waste: blocking first paint on the fill, 9600 requests (packs), the /genesis/cas -> /cas copy that bridges two URL paths, walks that open every envelope, and side pipes beside nalu.
The shape: (1) every peer holds the whole canon; (2) the boot set opens the door and the fill follows after `ea` through nalu's AccumulateSeat; (3) the fill and every update gather by CID from any transit leg (served origin, sibling, relay, herm) — the origin reads as one holder, never the source; (4) updates diff the new floor index against held CIDs, so only changed envelopes travel (U1's pull-swap with relays as transit); (5) packs make the first fill cheap; (6) a metered user may defer the fill by their own yes (the person decides, never a clock); the boot set never waits. Slice 3 changes accordingly: the boot set first, then the full fill, never "boot set alone".

## 10. Ruling (operator, 2026-12-10): "oracle" stays with the sigil and the e-jing throws
REJECTED: the rename of the `@floor` doc to "oracle" (§4 table, §6 Names, slice 12). The house flipped it the other way the day before, so "oracle" names only the `oracle` sigil and the e-jing throws. Slice 12 renames no word without first reading the last week's renames (git log -S) so it never undoes a fresh ruling; the `@floor` doc's name stays as the code holds it now.

## 11. Floor unblur (coffee-talk, 2026-12-10; proposal, operator's word pending)
One floor, four apertures: what every vessel stands on when it wears nothing. Tiddler plane: the bottom layer of every recipe (FLOOR_BAG, ruled floor in d1babd666). Byte plane: its records ride by CID (manifest, index, envelopes). WHO plane: the anon floor = a vessel standing on the floor layer alone, no face worn. Glass: the wiki a faceless page shows. The real blur: two containers hold one floor (the genesis CRDT doc materialized from the seed, and the CID-indexed release manifest), and the faceless wiki wears the name "lares". Proposal: the CID manifest names the floor's content; the floor doc becomes the floor's materialized view of it (no second source); FLOOR_WIKI reads the floor itself, not "lares". Sol's read may reshape this.
§11 amended (operator, same day): FLOOR_WIKI = "lares" stands correct — the lares wiki (lares canon bag beneath its working layer) floors a new experience. "Floor" names a position, a verb/adjective ("X floors Y": X stands beneath Y), never a container. So no rename and no merge by name: the genesis doc floors every recipe (tiddler plane), the canon floors by CID (byte plane), the lares wiki floors the faceless experience (glass), a vessel wearing nothing stands floored (WHO). Open for Sol only: do two stores hold the same records (genesis doc vs CID manifest)? If they overlap, one sources the other; if they floor different things, no blur stands.
§11 read (ahi-nalu, genesis/seed.json at 26a01d36d): NO two-store blur. The genesis doc holds 23 pointer records alone (4 bag descriptors, 2 recipes, 13 blob pointers, 4 CID pins: engine, grammar, plugins, floor manifest); the manifest and indexes hold the canon. The doc floors by pointing. Tensions that stand: (T1) one doc spells CIDs two ways: engine/grammar/plugins pins as CIDv1 base32, genesis-cid-floor as bare sha256 hex though its note says content-CID; seed blobs key by hex too. (T2) the 13 blobs listed twice in one file (seed.blobs with metadata; floor/blobs/* pointer tiddlers): one should derive from the other at bake. (T3) genesis-cid-plugins notes "THIS operator's own" plugins: a per-operator pin inside a genesis every peer shares by CID breaks the shared content address, or the note drifts. (T4) floor and lararium descriptors both label themselves "ha —". (T5) bytes served at /genesis/cas, islands read /cas (the copy bridges it). (T6) wires in skinny floor records lost since the storm cure (slice 8).
