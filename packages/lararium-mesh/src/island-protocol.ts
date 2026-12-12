/**
 * island-protocol — GP-1 schema: discriminated union for all vessel ↔ causal-island messages.
 *
 * Every message crossing the vessel / causal-island boundary MUST use this envelope.
 *
 * ## Island Sovereignty Law (isomorphic across all vessel types)
 *
 *   1. Every island boots a Repo-in-island via a transferred `syncPort` (MessagePort). A SESSION's island
 *      (a manifest that carries `view`) reaches the vessel's Repo through that session's scoped document
 *      view: the port carries the documents its recipe resolved and no other, its replica stays ephemeral,
 *      it asks the vessel for a catalog name or for content by address over `view:catalog` / `view:content`,
 *      and before it tears down it waits on `view:settle` until the vessel holds what it wrote.
 *   2. The island derives tiddler state from its own CRDT doc — never from vessel oracle deltas.
 *   3. The island owns its timing. The wiki shore lands inbound changes from ONE ordered queue
 *      across all bags, in slices paced by host tasks (`host-task.ts`); the in-wiki nalu engine
 *      applies each change synchronously. No frame, no timer and no raw-message-receipt drain
 *      decides when a change lands.
 *   4. No frame-completion ACK signal — drain timing stays island-internal.
 *   5. No vessel oracle delta delivery: CRDT sync via `syncPort` is the sole
 *      source of tiddler truth for causal islands.
 *   6. `IslandMsg_Manifest` carries `syncPort` (transferred, not cloned), `recipe` (WikiRecipe
 *      slot structure), `grants` (IslandGrants — typed structural capabilities), and `coreHash`
 *      (content-address intent vector; null = pre-CAS). TW5 core bytes are NOT transferred
 *      in the manifest — islands read them from `LarDoc.blobs[ENGINE_CORE_ID]` on the
 *      lararium CRDT doc after `handle.whenReady()`. Two vessels federating the lararium doc
 *      share the engine automatically via Automerge sync.
 *   7. The vessel MUST close `mainPort` at evict/unmount time — before or after worker.terminate().
 *      Failure to close leaks the Automerge NetworkAdapter silently. This invariant is structural:
 *      every vessel implementation (node, browser, future) holds a `mainPort: MessagePort` on its
 *      hot slot and calls `mainPort.close()` in its teardown path. No exceptions.
 *   8. Federation shore — when a grant carries a non-empty AutomergeUrl, two obligations
 *      activate. Vessel: the vessel MUST wire the `MessageChannelNetworkAdapter(mainPort)` on the
 *      vessel Repo before delivering `manifest`, so the CRDT graph reaches the island-side Repo
 *      automatically. Island-side: the island MUST call `repo.find(docUrl).whenReady()` and await
 *      readiness before seeding TW5 and declaring `ea`. Failure on either side leaves the island
 *      holding a disconnected doc; the slot transitions to disposed on the island's ack, fault or exit.
 *      Gate proof: `federation-shore.test.ts` (node, pure Repo — vessel→island + island→vessel) +
*                  `browser-repo-in-island.test.ts` test 2 (browser pool, docUrl non-null path).
 *      When this law holds, two vessels sharing a bag converge without any explicit sync call —
 *      the archipelago forms the moment the AutomergeUrl crosses the boundary.
 *   9. No sovereign VM and no key on a surface. A page never stands as a vessel: it holds a
 *      surface with a port onto one. Every sovereign `TW5Engine` lives inside a Worker (Node
 *      `worker_threads`, browser `Web Worker`, future WASM/UE5 runtimes). The main thread holds
 *      `DocHandle` references and `CompositeStore` layers; it does not hold or reference a
 *      sovereign `TW5Engine`. Any code that calls `bootTw5()` or instantiates `TW5Engine`
 *      outside a Worker constitutes a sovereignty violation, save the page mirror: a camera
 *      booted through its one private door, fed by the port alone, holding no truth and no key.
 *      Boot sites (all inside Workers): `node-daemon-island.ts` (Node daemon),
 *      `node-wiki-island.ts` (Node wiki), `browser-wiki-worker.ts` (browser wiki),
 *      `browser-daemon-island.ts` (browser daemon). Main-thread entry files carry no TW5 import.
 *
 * GP-1: every message names its `type`, and no version counter rides beside it: a vessel and its islands run
 *       one build, so a frame shape changes once, everywhere, in one commit.
 * GP-2: all payloads are plain objects; no class instances, no functions, no DOM.
 * GP-4: CryptoKey — NOT on this protocol surface; key material stays in-thread.
 *
 * Platform-neutral: no Node `worker_threads` import, no browser `self` import.
 * Vessel entrypoints bind the I/O; this module names the envelopes only.
 *
 * The schema lives in `island-protocol/` as tiddler-sized modules; this file stays the one address every importer
 * names, and re-exports each module whole (the cut moved bytes and changed no behaviour).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol
 */

export * from "./island-protocol/storage-grants.js";
export * from "./island-protocol/manifest.js";
export * from "./island-protocol/lifecycle.js";
export * from "./island-protocol/place-verbs.js";
export * from "./island-protocol/verb-relay.js";
export * from "./island-protocol/worldline.js";
export * from "./island-protocol/face-wire.js";
export * from "./island-protocol/gate-binding.js";
export * from "./island-protocol/residency-wire.js";
export * from "./island-protocol/floor-answer.js";
export * from "./island-protocol/view-wire.js";
export * from "./island-protocol/cas-wire.js";
export * from "./island-protocol/custody-wire.js";
export * from "./island-protocol/sensorium-signal.js";
export * from "./island-protocol/unions.js";

export * from "./island-protocol/slot-wire.js";
