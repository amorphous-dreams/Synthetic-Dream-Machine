import type { SlotAnswer } from "@lararium/mesh/island-protocol";
/**
 * sovereign-kernel — the platform-blind OTP gen_island lifecycle.
 *
 * ONE kernel both vessels run. Node and browser do NOT each implement a
 * lifecycle; they each COMPOSE this one flow with a small host shore. The shore
 * is what *remains* after subtracting the identical skeleton from the two prior
 * mirror files (sovereign-island-model.ts ⇆ browser-sovereign-island-model.ts):
 * a data descriptor of four capability-pieces, not an OO platform interface.
 *
 *   generic lifecycle: boot → Repo → CompositeStore → IslandAdaptor → ea → demote
 *   caller-supplied IslandBehavior: onEa / onSignal / onHooAnu
 *
 * ## Recipe law — one model across all wikis
 *
 *   Manifest carries `recipe: WikiRecipe + grants: IslandGrants`. Structural
 *   slots arrive as typed grants; bag document pointers resolve through the
 *   vessel catalog, while the oracle supplies the read-only seed floor.
 *   `layIslandComposition()` lays the stack before the engine boots (wave zero reads the seed off it, `island-seed.ts`), and
 *   `mountIslandShore()` mounts the shore on the booted engine:
 *
 *     temp        (MemoryTiddlerStore, volatile)
 *     draft       (CRDT, high-churn drafts)
 *     @<wikiSlug>  (CRDT, operator's edits)
 *     libraryBags[]  (CRDT, optional content libraries resolved from the catalog registry)
 *     oracle       (read-only floor bags over the live oracle seed)
 *
 *   Write routing happens via the in-wiki cascade
 *   (`lar:///ha.ka.ba/lararium/config/bag-paths`), not by behavior config.
 *
 * ## The host shore (composition, not adaptation)
 *
 *   IslandHostShore carries the platform divergence as DATA + resolver fns:
 *     - post     : transport out (node parentPort.postMessage / browser self.postMessage)
 *     - listen   : transport in  (node parentPort.on / browser self.addEventListener)
 *     - ready?   : optional IoC handshake (browser posts mkReady; node omits)
 *
 *   Same isomorphic flow; different pieces resolved. role ≠ platform.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/sovereign-kernel
 */

import { wearOf } from "@lararium/mesh/repo-wear";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import {
  FLOOR_BAG,
  wikiBagUri,
  wikiSlotUri,
  expandRecipe,
  recipeLayerIndex,
  type SlotUri,
  slotLayerFlags,
} from "@lararium/mesh/wiki-recipe";
import { isWardBoundWiki } from "@lararium/mesh/promote";
import {
  mkBreath,
  mkFault,
  isVesselToIslandMsg,
  mkTeardownAck,
  TEARDOWN_FAULT,
  type IslandMsg_Manifest,
  type IslandToVesselMsg,
  mkDaemonFloorAnswer,
} from "@lararium/mesh/island-protocol";
import { makeIslandRepo, replicaHeads, seedBeforeFind } from "@lararium/mesh/island-repo-door";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { GENESIS_FLOOR_TIDDLER, resolveFloor, floorBagsFor, floorCanonReader } from "@lararium/mesh/floor-manifest";
import { followFloorMount, type FloorMountSwap } from "@lararium/mesh/floor-pin";
import { floorHold, type FloorBag, type FloorHold } from "@lararium/mesh/floor-bag";
import { plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { islandSecretHome } from "@lararium/mesh/secret-home";
import { type KahuaStageFace } from "@lararium/mesh/kahua-stage-store";
import { type Repo, type DocHandle, type AutomergeUrl } from "@lararium/mesh/automerge";
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { answerStore, answerRingOf } from "@lararium/mesh/answer-home";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { IslandKernel } from "./island-kernel.js";
import { waitForSlotDocument } from "./slot-wait.js";
import { layIslandComposition, layerPointersOf, mountIslandShore, seedDrained, type LaidComposition, type RecipeReadyBinding } from "./island-recipe.js";
import { readIslandSeed } from "./island-seed.js";
import { floorWithManual } from "./tw5-docs-library.js";
import { openIslandStory } from "./island-story.js";
import { casBlobPreloads } from "./module-pins.js";
import { makeCatalogAccessor, libraryDocUrl } from "./catalog-accessor.js";
import { librarySlotUrl, liveKahuaFace } from "./kahua-layer.js";
import { installLazyResolver } from "./lazy-resolver.js";
import { bridgeWikiToAdaptor } from "./outbound-bridge.js";
import { readStanding } from "./standing-readers.js";
import { makeViewChannel, type ViewChannel } from "./view-channel.js";
import { makeReceiptCapability, type ReceiptCapability } from "./receipt.js";
import type { ComposedIslandContext, IslandContext, IslandBehavior } from "./island-context.js";
import { PLANE_LABELS } from "@lararium/mesh/plane-labels";

/** Detach a failed writable shore before its scheduler task settles. */
/**
 * An island's teardown ALWAYS ANSWERS: `teardown:ack` once it came down, or a `fault` named `teardown-fault: …` when a
 * step threw. The vessel's teardown wait ends on that answer, never on a clock.
 */
export async function answerTeardown(run: () => Promise<void>, post: (msg: IslandToVesselMsg) => void, wikiUri: () => string): Promise<void> {
  try { await run(); }
  catch (err) {
    post(mkFault(wikiUri(), `${TEARDOWN_FAULT} the island could not tear down: ${err instanceof Error ? err.message : String(err)}`));
    return;
  }
  post(mkTeardownAck());
}

export async function guardWritableStand<T>(run: () => Promise<T>, detach: () => Promise<void>): Promise<T> {
  try { return await run(); }
  catch (error) {
    try { await detach(); } catch (cleanupError) { console.warn("[writable] detach failed:", cleanupError); }
    throw error;
  }
}

export async function detachFaultedWritable(adaptor: import("./island-adaptor.js").IslandAdaptor | null, unsub: (() => void) | null): Promise<void> {
  unsub?.();
  await adaptor?.stop();
}

// ── The host shore — platform divergence as composition ──────────────────────

export interface IslandHostShore {
  /** Transport out: post a message to the vessel. */
  post(msg: IslandToVesselMsg): void;
  /** Transport in: register the inbound message listener. */
  listen(onMessage: (raw: unknown) => void): void;
  /** Ask the vessel's rest whether it holds a document sealed (`vesselRestAsker`); the daemon's secret home asks it before
   *  each secret act. Absent: the island reaches no secret home. */
  restsAtVessel?: (documentId: string) => Promise<boolean>;
  /** Optional IoC handshake fired after the listener registers (browser mkReady). */
  ready?(): void;
  /**
   * Resolve content-addressed bytes by CID (sha256 hex) from the platform's LOCAL CAS
   * (browser OPFS · node FS). The breath path: the worker PULLS its TW5 engine + plugin
   * tiddlers by CID, never CRDT-syncing a 2.3 MB blob doc over the port. Returns null
   * when the CID is absent. Omitted → the kernel falls back to reading oracle-doc blobs.
   */
  resolveByCid?(cid: string): Promise<Uint8Array | null>;
}

// ── runSovereignKernel — the OTP gen_island kernel ──────────────────────────

export function runSovereignKernel(
  host: IslandHostShore,
  behaviorOrFactory: IslandBehavior | ((manifest: IslandMsg_Manifest) => IslandBehavior),
  opts?: { caps?: { receipt?: true } },
): void {
  const _post = (msg: IslandToVesselMsg) => host.post(msg);
  const handler = new IslandKernel(_post);
  let _slotLife = new AbortController();
  let _slotSequence = 0;
  const _slotAnswers = new Set<(answer: SlotAnswer) => void>();

  // Factory form: when a manifest-keyed factory is passed, the behavior resolves
  // lazily on first manifest — so the daemon entry can read manifest.daemonAuth
  // (the operator seed) at construction time.
  let behavior: IslandBehavior | null = typeof behaviorOrFactory === "function" ? null : behaviorOrFactory;
  const _resolveBehavior = (msg: IslandMsg_Manifest): IslandBehavior => {
    if (behavior === null) behavior = (behaviorOrFactory as (m: IslandMsg_Manifest) => IslandBehavior)(msg);
    return behavior;
  };

  let _repo:      Repo | null                    = null;
  let _handles:   Map<string, DocHandle<LarDoc>> = new Map();
  let _receipt:   ReceiptCapability | null = null;
  let _receiptDoorClosed = false;
  /** This island has said `receipt:asks-done`: only then may the vessel's `receipt:close` end its receipts. */
  let _asksDonePosted = false;
  let _composite: CompositeStore | null = null;
  /** The daemon island's answer store (`grants.answers`); null on every wiki island. */
  let _answers: CompositeStore | null = null;
  let _vesselState: CompositeStore | null = null;
  let _ctx:       IslandContext | null  = null;
  /** The context once the composition laid and before the engine booted (`onComposed`); the writable marker fills this same object in. */
  let _composed:  ComposedIslandContext | null = null;
  /** Who hears a face's catalog join the standing island. */
  const _faceCatalogHears = new Set<() => Promise<void>>();
  /** The signals a behavior's door met before its context stood: each waits here and reaches the behavior once the context stands. */
  const _earlySignals: Array<{ type: string } & Record<string, unknown>> = [];
  let _lazyUnsub: (() => void) | null   = null;
  let _bridgeUnsub: (() => void) | null = null;   // the outbound bridge (Road B) — one listener, cancelled at teardown
  let _adaptor: import("./island-adaptor.js").IslandAdaptor | null = null;
  let _activeWikiUri                    = "";
  let _floorArrived: (() => void) | null = null;
  // A session island's two asked gates (catalog names, content addresses) ride this channel; null outside a session.
  let _view: ViewChannel | null         = null;
  // THE SECRET HOME rides the daemon manifest alone (`daemonAuth.secretUrl`), and only where the host can ask the vessel's
  // rest; a wiki island's manifest carries no daemonAuth and reaches none.
  const secretHomeOf = (msg: IslandMsg_Manifest): Pick<IslandContext, "secretStore" | "secretRest"> => {
    const url = msg.daemonAuth?.secretUrl;
    if (!url || !host.restsAtVessel || !_repo) return {};
    const home = islandSecretHome(_repo, url, host.restsAtVessel);
    return { secretStore: home.store, secretRest: home.rest };
  };

  // Live CRDT patches flow through AutomergeDocStore.handle.on("change") →
  // MemeProvider → IslandAdaptor → the shore queue. The packed engine is a synchronous applier;
  // the shore owns quota, host-task pacing, and the seed checkpoint.

  // ── Message dispatch ──────────────────────────────────────────────────────

  host.listen((raw: unknown) => {
    if (!isVesselToIslandMsg(raw)) return;
    if (raw.type === "slot:answer") { for (const listener of _slotAnswers) listener(raw); return; }
    // The vessel's close answers THIS island's asks-done, and nothing else: a bare close mid-life (a forwarded tab's, a replay)
    // ends no receipt. The sync port closing stays the local event that ends them at any time.
    if (raw.type === "receipt:close") { if (_asksDonePosted) { _receiptDoorClosed = true; _receipt?.close(); } return; }
    // The vessel's store took a body this island asked for: a floor that still lacks pages tries them again.
    if (raw.type === "cas:arrived") { _floorArrived?.(); return; }
    if (_view?.settleAnswer(raw)) return;
    if (_receipt?.answer(raw)) { _mountBreath?.advance(); return; }

    if (raw.type === "manifest") {
      void _handleManifest(raw as IslandMsg_Manifest);
      return;
    }

    if (raw.type === "teardown" || raw.type === "hooanu") {
      _slotLife.abort();
      void answerTeardown(_handleTeardown, _post, () => _activeWikiUri);
      return;
    }

    // Delegate to behavior — daemon handles daemon:place-verb, daemon:verb-result, etc. A signal that arrives while the island
    // still mounts waits for the context (a face's late bags reach a recomposed island mid-boot), so no ask goes unanswered. One
    // that arrives ahead of the manifest waits the same way: its behavior stands with the manifest, and a vessel that asks
    // before then (a slot binding asked beside the daemon's boot) reads its answer once the context stands, never a drop.
    // A signal the behavior answers over its composed context alone (a slot binding the daemon answers from its keyhive and seat)
    // reaches it once the composition lays, never waiting on the engine's boot.
    if (!behavior || !_ctx) {
      if (behavior && _composed && behavior.onComposedSignal?.(raw.type, raw, _composed) === true) return;
      _earlySignals.push(raw as { type: string } & Record<string, unknown>);
      return;
    }
    behavior.onSignal(raw.type, raw, _ctx);
  });

  // Inversion of control: signal the vessel that this worker's message handler
  // is registered (browser also waits on WASM top-level await). The vessel MUST
  // NOT send a manifest until it receives this "ready" signal. Node omits it.
  host.ready?.();

  // ── Manifest (OTP init) ───────────────────────────────────────────────────

  async function _handleManifest(msg: IslandMsg_Manifest): Promise<void> {
    _activeWikiUri = msg.wikiUri;
    void _activeWikiUri;
    // The ea-breath law: the island breathes while it mounts, and every breath rides an event: one at receipt, a stage mark
    // before each long stretch, and one per host task in which the vessel's sync or a receipt answer reached this island.
    // Settle (ea or fault) ends the breathing. No interval repeats a breath: a silent mount says only that nothing reached
    // the island, and a reader outside judges the process's own work (`island-breath`).
    let _phase    = "manifest";
    let _progress = 0;
    let _mounting = true;
    let _breathOwed = false;
    const breathe = (): void => {
      _post(mkBreath(msg.wikiUri, _phase, _progress));
    };
    // THE PHASES SPEAK THEIR SPANS: each named phase tells, as it ends, how long it held the mount. The clock annotates and never
    // decides (no global now); the stamps let a slow boot name its phase from the vessel log alone.
    const clock = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());
    let _phaseAt = clock();
    const tick = (next?: string): void => {
      if (next) {
        const now = clock();
        console.log(`[kernel] ${msg.wikiUri} phase ${_phase} held ${Math.round(now - _phaseAt)}ms -> ${next}`);
        _phase = next;
        _phaseAt = now;
      }
      _progress++;
      breathe();
    };
    // Inbound traffic advances the progress and owes ONE breath, however many frames one host task carries: the breath rides
    // the microtask after that task's frames, so no timer paces it.
    const advance = (): void => {
      _progress++;
      if (_breathOwed) return;
      _breathOwed = true;
      queueMicrotask(() => { _breathOwed = false; if (_mounting) breathe(); });
    };
    breathe();
    _mountBreath = { slot: (slot) => tick(`slot ${slot}`), advance };
    // Any throw during init (incl. a behavior.onEa gate failure, e.g.
    // bootDaemonKeyhive Gate A/B/C) posts fault so the vessel times out cleanly
    // instead of hanging without an ea.
    try {
      await _doManifest(msg, tick);
    } catch (err) {
      _post(mkFault(msg.wikiUri, `manifest handler threw: ${String(err)}`));
    } finally {
      _mounting = false;
      _mountBreath = null;
    }
  }

  // ── Slot resolution — the held ask ends on content, owner verdict, or close ──
  //
  // Each slot names its held ask on the mount's progress; actual inbound sync advances it.
  let _mountBreath: { slot(slot: string): void; advance(): void } | null = null;
  const _markSyncHeard = (): void => { _mountBreath?.advance(); };
  const SETTLE_BATCH = 64;

  async function _resolveSlot(repo: Repo, docUrl: string, slot: string, wikiUri: string): Promise<DocHandle<LarDoc> | null> {
    _mountBreath?.slot(`joining ${slot}`);
    // THE SLOT TAKES THE VESSEL'S SAVED BYTES FIRST (`seed-from-rest`): the pull then carries only what the rest lacks.
    await seedBeforeFind(repo, docUrl as AutomergeUrl);
    const out = await waitForSlotDocument<DocHandle<LarDoc>>({
      askId: `slot-${++_slotSequence}`, slot, docUrl,
      query: () => repo.findWithProgress<LarDoc>(docUrl as AutomergeUrl),
      post: _post,
      subscribe: listener => { _slotAnswers.add(listener); return () => { _slotAnswers.delete(listener); }; },
      signal: _slotLife.signal,
    });
    if (out.outcome === "ready") return out.handle;
    _post(mkFault(wikiUri, `slot ${slot} unavailable — ${out.outcome === "absent" ? "the vessel's completed private source answered absent" : out.why}`));
    return null;
  }

  async function _doManifest(
    msg: IslandMsg_Manifest,
    tick: (next?: string) => void = () => {},
  ): Promise<void> {
    const behavior = _resolveBehavior(msg);

    // Repo construction + network wiring is a CRDT concern owned by mesh; the
    // kernel composes it through the facade and stays @automerge-free.
    //
    // Subscribe before the Repo attaches: inbound sync advances mount progress,
    // and this port's actual close withdraws every slot ask for this manifest.
    _slotLife.abort();
    _slotLife = new AbortController();
    const tapPort = msg.syncPort as unknown as {
      addEventListener?: (t: string, h: () => void) => void;
      on?: (t: string, h: () => void) => void;
    };
    // Node worker_threads ports speak EventEmitter, browser ports EventTarget;
    // tap whichever face the platform holds (both coexist with the adapter's own).
    if (typeof tapPort.addEventListener === "function") tapPort.addEventListener("message", _markSyncHeard);
    else tapPort.on?.("message", _markSyncHeard);
    _receiptDoorClosed = false;
    _asksDonePosted = false;
    const closeReceipts = (): void => { _slotLife.abort(); _receiptDoorClosed = true; _receipt?.close(); };
    if (typeof tapPort.addEventListener === "function") tapPort.addEventListener("close", closeReceipts);
    else tapPort.on?.("close", closeReceipts);
    // NO ISLAND OWNS A DOCUMENT (custody follows the keys): every island's Repo holds an EPHEMERAL replica on every
    // platform, the daemon island's too, and the vessel's Repo, its one peer, rests what it holds. The daemon island's
    // rest grant (`msg.rest`) reaches its holder's shelves alone, never this Repo. A SESSION ISLAND (`msg.view`) announces
    // the one peer ID its scoped view admits.
    _view = msg.view ? makeViewChannel(_post) : null;
    _repo = makeIslandRepo({
      syncPort: msg.syncPort,
      ...(msg.view ? { peerId: msg.view.peerId } : {}),
      // A STORE-LESS ISLAND SEEDS EACH DOCUMENT FROM THE VESSEL'S REST before it syncs (`seed-from-rest`); the line names the
      // bytes and the island's load span so a slow raise splits its bill. A display: it decides nothing.
      // A session island's gated leg answers no seed ask, so only a vessel-attached crossing seeds.
      ...(msg.view ? {} : { seedFromRest: true }),
      // The line carries the load's bill too: the operations its history holds and how far it raised the engine's memory.
      onSeeded: (r) => console.log(`[kernel] ${msg.wikiUri} seeded ${r.documentId.slice(0, 10)}… from the vessel's rest: ${r.bytes} bytes (${r.source}), vessel read ${r.vesselReadMs}ms, island load ${r.islandLoadMs}ms, ${r.ops} ops over ${r.changes} changes${r.engineRaisedBytes === null ? "" : `, engine +${Math.round(r.engineRaisedBytes / 1048576)}MB`}`),
    });
    // A SESSION ISLAND HOLDS NO CONTENT STORE: every content read asks its view, and the vessel's owner answers
    // with the bytes or a refusal. The host's own resolver never gets asked. Each caller below re-checks the
    // bytes against the address, as it does for bytes from any store.
    const view = _view;
    const resolveByCid: IslandHostShore["resolveByCid"] = view ? (cid) => view.content(cid) : host.resolveByCid;
    _composite = new CompositeStore();

    // §6 — bytes travel via the lararium CRDT; manifest carries only integrity gate.
    // The engine grant resolves FIRST (engine bytes precede TW5 boot).
    tick("slots");
    const laraiumHandle = await _resolveSlot(_repo, msg.grants.islandUrl, FLOOR_BAG, msg.wikiUri);
    if (!laraiumHandle) return;
    _handles.set(FLOOR_BAG, laraiumHandle);

    // catalog registry ACCESS (never layered) — the island resolves library bags from
    // the user registry ITSELF: boot runs the same resolution path recipe-watch
    // runs live (boot = first reconcile).
    // A RESOLVED mount carries every slot's absolute id and reaches no catalog at all: the one mesh resolver
    // answered at surface mount, and this island lays what it names.
    const resolved   = msg.resolved ?? null;
    const catalogUrl = resolved ? null : msg.grants.catalogUrl ?? null;
    const faceCatalogUrl = resolved ? null : msg.grants.faceCatalogUrl ?? null;
    const catalog    = catalogUrl ? makeCatalogAccessor(_repo, catalogUrl, faceCatalogUrl) : null;

    // The catalog names each vessel's document pointers; the oracle supplies seed entries.
    // Structural instance slots arrive as typed grants.
    const slug = msg.recipe.wikiSlug;
    const slotUrl = async (slot: SlotUri): Promise<string | null> => {
      if (resolved) return slot === FLOOR_BAG ? msg.grants.islandUrl : resolved[slot] ?? null;
      if (slot === wikiSlotUri(slug, "draft"))    return msg.grants.draftUrl    ?? null;
      if (slot === wikiSlotUri(slug, "working"))  return msg.grants.workingUrl  ?? null;
      if (slot === wikiSlotUri(slug, "personal")) return msg.grants.personalUrl ?? null;
      // A canon that follows the face (`canonBag`) mounts from its own grant; the wiki's own bag then rides as vessel state.
      if (msg.recipe.canonBag !== undefined && slot === msg.recipe.canonBag) return msg.grants.canonUrl ?? null;
      if (slot === wikiBagUri(slug))              return msg.grants.wikiUrl ?? null;
      if (slot === FLOOR_BAG)                 return msg.grants.islandUrl;
      // `bags/kahua` answers from the grant the face proof filled, never from a catalog entry (`kahua-layer`).
      return librarySlotUrl(slot, msg.grants, catalog ? (s) => libraryDocUrl(catalog, s) : null);
    };

    // THE ANSWER STORE, the daemon island's alone (`grants.answers`): held in memory as its own store, never laid into the
    // recipe's composite, so no answer reaches the engine's wiki or a mirrored layer. Each verdict record and effect record it
    // takes crosses to the vessel's answer store, where the verb door waits, and rests nowhere.
    _answers = msg.grants.answers
      ? answerStore((record) => _post(mkDaemonFloorAnswer({ tiddler: { ...record.tiddler }, ...(record.meta ? { meta: { ...record.meta } } : {}) })))
      : null;
    // THE VESSEL'S FIXED-TITLE STATE rides the secret home's grant (`daemonAuth.secretUrl`), the daemon island's alone: resolved
    // here and held as its own store, never laid into the recipe's composite. A floor whose vessel opened no secret home holds none.
    _vesselState = null;
    if (msg.daemonAuth?.secretUrl && host.restsAtVessel) {
      const stateHandle = await _resolveSlot(_repo, msg.daemonAuth.secretUrl, SECRET_HOME_ID, msg.wikiUri);
      if (stateHandle) _vesselState = vesselStateStoreOf(stateHandle);
    }
    // EVERY WHOLE ANSWER CROSSES TO THE VESSEL'S ANSWER RING: the island's ring holds each outcome its verbs conclude
    // (`writeOutcome`), and hands it to the vessel's own ring over this message, where the verb door's caller waits.
    if (_answers) {
      answerRingOf(_answers).subscribe((_requestId, record) =>
        _post(mkDaemonFloorAnswer({ tiddler: { ...record.tiddler }, ...(record.meta ? { meta: { ...record.meta } } : {}) }, true)));
    }

    const slots = expandRecipe(msg.recipe);
    const ready: RecipeReadyBinding[] = [];
    // THE FACE'S CANON MOUNTS AFTER EA. It rests sealed under the face, and its values open only through this island's own
    // document-store door, which stands with the island's holder at `onEa`: a restart that waited on it here, before ea,
    // would wait on itself (the vessel's load refuses `holder-locked` until the door answers). So it mounts once ea lands,
    // the way the daemon's working slot lifts onto the face's document after the seat stands.
    let deferredCanon: { readonly slot: SlotUri; readonly url: string } | null = null;

    for (const slot of slots) {
      if (slot === wikiSlotUri(slug, "temp")) continue;
      if (slot === FLOOR_BAG) { ready.push({ slot, handle: laraiumHandle }); continue; }
      const docUrl = await slotUrl(slot);
      if (!docUrl) continue;   // ungranted/unregistered slot — in-memory or absent
      if (msg.recipe.canonBag !== undefined && slot === msg.recipe.canonBag) { deferredCanon = { slot, url: docUrl }; continue; }
      const handle = await _resolveSlot(_repo, docUrl, slot, msg.wikiUri);
      if (!handle) return;     // fault already posted
      _handles.set(slot, handle);
      ready.push({ slot, handle });
      tick();                  // one slot resolved — real progress evidence
    }
    tick("slot-ready");

    // ── Resolve the TW5 engine + plugin tiddlers ──────────────────────────────
    // The CID plane: the kernel, plugin blobs, and every large blob ride the local CAS,
    // pulled by CID (host.resolveByCid) — immutable bytes fetched by content-address +
    // verified by rehash, off the sync port. The CRDT plane carries no bytes. A missing
    // resolver, a missing coreHash, or a CAS miss faults the boot.
    // The booted engine's display label: the version string on the genesis blob entry
    // (blobs[ENGINE_CORE_ID].version on the oracle doc). The engine's identity is the
    // sha256 of the bytes this kernel eval's; the label rides the engine-watch alert text
    // and nothing compares it.
    const coreVersion = String(ownEntry(laraiumHandle.doc()?.blobs, ENGINE_CORE_ID)?.version ?? "");
    const pluginTiddlers: Record<string, unknown>[] = [];

    if (!resolveByCid || !msg.coreHash) {
      _post(mkFault(msg.wikiUri, `island cannot resolve the TW5 core — the CID plane needs a local CAS resolver and a coreHash`));
      return;
    }
    const coreBytes = await resolveByCid(msg.coreHash);
    if (!coreBytes) {
      _post(mkFault(msg.wikiUri, `island cannot resolve TW5 core by CID ${msg.coreHash.slice(0, 12)}… from the local CAS`));
      return;
    }
    for (const cid of msg.pluginCids ?? []) {
      const bytes = await resolveByCid(cid);
      if (!bytes) {
        _post(mkFault(msg.wikiUri, `island cannot resolve plugin tiddler by CID ${cid.slice(0, 12)}… from the local CAS`));
        return;
      }
      let preloads: Record<string, unknown>[];
      try {
        // The blob's own CID pins its bytes: a blob that hashes elsewhere refuses by name before a record of it reads.
        preloads = casBlobPreloads(bytes, cid);
      } catch (err) {
        _post(mkFault(msg.wikiUri, `island cannot read plugin tiddler ${cid.slice(0, 12)}…: ${err instanceof Error ? err.message : String(err)}`));
        return;
      }
      for (const t of preloads) pluginTiddlers.push(t);
    }

    // §6 integrity gate, enforced: the manifest's coreHash names the engine the vessel
    // intends; the kernel hashes the bytes it actually eval's. A mismatch faults before
    // boot — the island never runs an engine it cannot witness. (Free on the CAS path:
    // the CID IS the hash.)
    const engineSha = sha256HexBytesSync(coreBytes);
    if (msg.coreHash && msg.coreHash !== engineSha) {
      _post(mkFault(msg.wikiUri, `TW5 core integrity gate failed — manifest coreHash=${msg.coreHash.slice(0, 12)}… vs eval'd bytes sha256=${engineSha.slice(0, 12)}…`));
      return;
    }
    const engine = { sha256: engineSha, version: coreVersion };

    if (!pluginTiddlers.length) {
      _post(mkFault(msg.wikiUri, "island cannot load plugin tiddlers — none resolved (CAS by CID, or lararium-doc blobs)"));
      return;
    }

    // THE FLOOR THE VESSEL ACCEPTED (`floor-pin`): the manifest names it where the vessel's pin moved past genesis; absent,
    // the genesis seed's own floor witness.
    const floorCidField = msg.floorCid ?? plainRecordOrNull(ownEntry(laraiumHandle.doc()?.tiddlers, GENESIS_FLOOR_TIDDLER))?.tiddler.cid;
    let floorBags: readonly FloorBag[] = [];
    // One house canon bag off that floor (`IslandContext.floorCanon`): a read door's floor answer.
    let floorCanon: ((bag: string) => FloorBag | null) | undefined;
    // The floor this island holds, swappable live (`floorHold`), and the swap the house's moved-floor signal calls.
    let floorHeld: FloorHold | undefined;
    let floorFollow: IslandContext["floorFollow"];
    let floorSwapped: IslandContext["floorSwapped"];
    // Whoever asks for a page still travelling (TiddlyWiki's own `lazyLoad` event) has the island ask for its bytes again.
    let floorAsked: ((title: string) => void) | undefined;
    if (typeof floorCidField === "string" && floorCidField.length > 0) {
      // THE WIKI STARTS ON WHAT ARRIVED: every record opens by CID and verifies before the engine boots, a page whose bytes lack
      // stays out, and its bag's arriving tiddler names it (`floor-arriving`). Bytes that lie refuse the mount by name.
      const mounted = await resolveFloor(floorCidField, resolveByCid, { partial: true });
      if ("refusal" in mounted) {
        _post(mkFault(msg.wikiUri, `${PLANE_LABELS.floor} mount refused (${mounted.refusal}): ${mounted.reason}`));
        return;
      }
      const floor = await floorWithManual(mounted, slug);
      // THE CANON FLOOR BY PLACE: this wiki's read-face lays the house-canon bags its place admits (`floorBagsFor`),
      // beneath every live document the stack resolved: a read falls through the live overlay to the floor.
      floorBags = floorBagsFor(floor, slug);
      floorCanon = floorCanonReader(floor);
      floorHeld = floorHold(floorBags);
      let canonNow = floorCanon;
      floorCanon = (bag) => canonNow(bag);
      let floorNow = floorCidField;
      const held = floorHeld;
      const lacks = (bags: Readonly<Record<string, FloorBag>>): boolean => Object.values(bags).some((bag) => bag.arriving !== undefined);
      let partial = lacks(floor.bags);
      const code = { engine: floor.manifest.engine, plugins: floor.manifest.plugins };
      floorSwapped = (fn) => held.subscribe(() => fn());
      // A SWAP RESOLVES THE NEW FLOOR BEFORE IT PUBLISHES: a refused mount keeps the standing floor and says why. A whole floor never
      // gives way to a partial one: it keeps answering, and the arriving tiddlers name what the next one lacks. A floor
      // that names another engine or plugin offering refuses `floor-swap-code-moved`: this island booted its code once, so that
      // floor mounts at the next boot (the behavior raises the reboot alert).
      const floorSwap = async (next: string): Promise<FloorMountSwap> => {
        if (next === floorNow && !partial) { held.awaits([]); return { ok: true }; }
        const resolved = await resolveFloor(next, resolveByCid, { partial: true });
        if ("refusal" in resolved) return { ok: false, refusal: resolved.refusal, why: resolved.reason };
        if (resolved.manifest.engine !== code.engine || resolved.manifest.plugins !== code.plugins) {
          return { ok: false, refusal: "floor-swap-code-moved", why: `the floor ${next.slice(0, 12)}… names another engine or plugin offering than this island booted; it mounts at the next boot` };
        }
        const read = await floorWithManual(resolved, slug);
        const bags = floorBagsFor(read, slug);
        if (!partial && lacks(read.bags)) {
          held.awaits(bags);
          return { ok: false, refusal: "floor-envelope-pending", why: `the floor ${next.slice(0, 12)}… still travels to this island` };
        }
        canonNow = floorCanonReader(read);
        floorNow = next;
        partial = lacks(read.bags);
        held.swap(bags);
        return { ok: true };
      };
      // THE ISLAND PULLS ITS FLOOR: the vessel writes the floor this recipe mounts into the floor document this island already
      // syncs, and the island swaps on that document's change event (`followFloorMount`). No verb crosses and no clock decides.
      // Two more events raise the step a change does: an ask for a travelling page, and the vessel's word that a missed body came. One
      // that lands before the follow stands waits for it.
      const asks = new Set<() => void>();
      let early = false;
      const again = (): void => { early = asks.size === 0; for (const fn of asks) fn(); };
      _floorArrived = again;
      floorAsked = (title) => { if (held.arriving().some(({ arriving }) => arriving!.titles.length === 0 || arriving!.titles.includes(title))) again(); };
      floorFollow = (refused) => followFloorMount({
        handle: {
          doc: () => laraiumHandle.doc(),
          on: (event, fn) => { asks.add(fn); laraiumHandle.on(event, fn); if (early) again(); },
          off: (event, fn) => { asks.delete(fn); laraiumHandle.off(event, fn); },
        },
        slug, standing: floorCidField, swap: floorSwap, refused, arriving: () => partial,
      });
    } else {
      console.info(`[floor] the genesis seed names no floor; the ${PLANE_LABELS.floor} reads the seed entries alone`);
    }
    // THE KAHUA LAYER READS UNDER THE FACE THIS MANIFEST WEARS: its group names the stage, its verified KEL roster the grant
    // every lift's signer must hold. A manifest wearing no face reads an empty stage. The lineage reads LIVE off the
    // island's replica of the KEL board the manifest names, so a rotation merged after boot re-folds the layer.
    const auth = msg.daemonAuth;
    const kel = auth?.personaKel;
    const liveFace = auth?.personaGroupId && kel ? liveKahuaFace({
      group: auth.personaGroupId, prefix: kel.prefix, bootChain: kel.chain, anchor: auth.faceAnchor ?? null,
      board: kel.board ? _repo!.find<LarDoc>(kel.board as never) : null,
    }) : null;
    const kahuaFace = (): KahuaStageFace | null => liveFace?.read() ?? null;
    const kahuaFaceWatch = (fn: () => void): (() => void) => liveFace?.watch(fn) ?? (() => {});
    // WAVE ZERO. The composition lays before the engine boots (`layIslandComposition`: temp + every resolved CRDT slot, the floor
    // beneath), and every record it resolves joins the boot store through the nalu form (`readIslandSeed`): TW5 adds them before
    // its change queue wakes, so the seed raises no dispatch, and defines their modules, unpacks their plugins and runs their
    // startup actions natively. The shore mounts inside the startup marker and stands its books from the same seed (no replay).
    tick("seed");
    const laid = layIslandComposition({
      composite: _composite!,
      recipe: msg.recipe,
      ready,
      floorBags: floorHeld ?? floorBags,
      ...(msg.grants.writeSlot ? { writeSlot: msg.grants.writeSlot } : {}),
      ...(msg.hearth ? { hearth: msg.hearth } : {}),
      kahuaFace,
      kahuaFaceWatch,
      // Each slot's store writes a worn face's change through the island Repo's seated actor door.
      ...(wearOf(_repo).wear ? { wear: wearOf(_repo).wear! } : {}),
    });
    // THE COMPOSED CONTEXT stands here, before the engine boots: every document and grant the composition laid, no engine. The
    // behavior starts on it what reads no engine (the daemon's keyhive and its face's seat), and the signals it answers over this
    // context alone, held since before the manifest, reach it now; every other one keeps waiting for the whole context.
    _composed = { wikiUri: msg.wikiUri, composite: _composite!, ...(_answers ? { answers: _answers } : {}), ...(_vesselState ? { vesselState: _vesselState } : {}), ...(msg.grants.floorKey ? { floorKey: msg.grants.floorKey } : {}), ...(msg.grants.floorJudge ? { floorJudge: true as const } : {}), ...(floorCanon ? { floorCanon } : {}), ...(floorFollow ? { floorFollow } : {}), ...(floorSwapped ? { floorSwapped } : {}), handles: _handles, post: _post, repo: _repo!, kahuaUrl: msg.grants.kahuaUrl ?? null, hearthWorkingUrl: msg.grants.hearthWorkingUrl ?? null, ...(msg.grants.placeDaemonUrl ? { placeDaemonUrl: msg.grants.placeDaemonUrl } : {}), kahuaFace, kahuaFaceWatch, catalogUrl, faceCatalogUrl, faceCatalogWatch: (fn: () => Promise<void>) => { _faceCatalogHears.add(fn); return () => { _faceCatalogHears.delete(fn); }; }, floorUrl: msg.grants.islandUrl, engine, recipe: msg.recipe, resolveByCid, ...(msg.coreHash ? { bootSet: { engineCid: msg.coreHash, pluginCids: [...(msg.pluginCids ?? [])] } } : {}), diskMirrors: msg.diskMirrors ?? [], ...(msg.hearth ? { hearth: msg.hearth } : {}), ...(resolved ? { resolvedMount: true } : {}), ...(view ? { viewCatalog: (name: string) => view.catalog(name) } : {}), ...secretHomeOf(msg) };
    const composedCtx = _composed;
    behavior.onComposed?.(composedCtx);
    if (behavior.onComposedSignal) {
      const waiting = _earlySignals.splice(0);
      for (const early of waiting) if (!behavior.onComposedSignal(early.type, early, composedCtx)) _earlySignals.push(early);
    }
    const seed = await readIslandSeed(_composite!, pluginTiddlers, { warded: isWardBoundWiki(msg.recipe.wikiSlug) }).catch((err: unknown) => {
      _post(mkFault(msg.wikiUri, `island cannot read its seed before boot: ${err instanceof Error ? err.message : String(err)}`));
      return null;
    });
    if (!seed) return;
    tick("tw5-boot");
    // Each boot runs the wiki's startup modules, so each names its wiki and its host once (`composeFaceEngine` names the daemon's).
    console.info(`[engine] ${msg.recipe.wikiSlug}: boots in its own island`);
    let bootInstance: Record<string, unknown> | undefined;
    let used = false;
    try {
      // The core boots under its manifest coreHash and each plugin blob already rehashed to its CID; TiddlyWiki then unpacks the
      // plugins and defines their modules natively.
      await handler.bootTw5(msg.wikiUri, { bytes: coreBytes, sha256: msg.coreHash }, pluginTiddlers, {
        grantedDigests: new Set(msg.pluginCids ?? []),
        seedTiddlers: seed.preloads,
        onInstance(instance) {
          bootInstance = instance as unknown as Record<string, unknown>;
          Object.defineProperty(instance, "larariumWritableStand", {
            configurable: true, enumerable: false,
            value: async () => {
              // Only the marker's take (delete before call) opens this door.
              if (used || Object.hasOwn(bootInstance!, "larariumWritableStand")) return;
              used = true;
              return guardWritableStand(async () => {
              const tw5 = handler.tw5()!;
              // One recipe model — the composition laid before boot (wave zero); the shore mounts here: it registers the
              // adaptor, stands its books from the seed, and lands afresh, on the shore's quota-bounded host-task queue, the
              // boot-set ground the boot store never took and whatever the composition told while the engine booted.
              tick("recipe");
              const { adaptor } = mountIslandShore(tw5, laid, seed);
              _adaptor = adaptor;
              // THE RECEIPT CAPABILITY, for a host whose vessel declares it. A save act's result waits for the vessel to hold and flush
              // what the act wrote; a session island keeps no store and settles through its view at teardown instead.
              _receipt = view || opts?.caps?.receipt !== true ? null : makeReceiptCapability({
                post: _post,
                handles: () => _handles,
                flushOwn: async () => { await _repo?.flush(); },
              });
              if (_receiptDoorClosed) _receipt?.close();
              adaptor.caps = { receipt: _receipt };
              adaptor.receiptRequired = opts?.caps?.receipt === true && view === null;
              // The bridge compares wiki notifications with the landed ledger and sends hands through the gate.
              _bridgeUnsub = bridgeWikiToAdaptor(tw5, adaptor);
              // Await the shore's seed checkpoint before arming behavior: onEa observes the seed fully drained,
              // landed by the shore's queue in host-task slices. Each landed slice ticks the breath's progress, so the
              // vessel's stall watchdog reads a long seed as moving; a drain that lands no slice ticks nothing.
              tick("seed-drain");
              await seedDrained(tw5, () => tick());
              // THE STORY OPENS AT THE ISLAND'S FIRST WHOLE SNAPSHOT, never inside engine boot: the wiki's own landing has landed
              // by now, and a `$:/StoryList` the island's temp layer already holds stays (`default-story.ts`; the face layout's river
              // reads its own personal titles, `@lararium/mesh/face-story`). A composition with no layer for the
              // story keeps it in the engine alone, so the island owes no save it cannot make (`island-story.ts`).
              openIslandStory(tw5, adaptor);

              // Isomorphic base: the catalog registry's grant rides into ctx (access entry, NOT a
              // load slot — the catalog registry is absent from expandRecipe). Worker behaviors build
              // a CatalogAccessor over it to reach any registered bag; recipe-watch keeps
              // reconciling the SAME path boot just walked.
              // The CID plane the kernel already pulls engine/plugin bytes from, lifted to
              // behaviors: a residency handler resolves a carrier body a verb rode by reference.
              // THE WHOLE CONTEXT FILLS THE COMPOSED ONE IN (one object): a memory a behavior keyed on the composed context reads again here.
              _ctx = Object.assign(composedCtx, { tw5, requestDrain: () => _adaptor?.requestDrain(), saveBagOf: (title: string, fields?: Readonly<Record<string, unknown>>) => _adaptor?.saveBagOf(title, fields) ?? null, deleteBagOf: (title: string) => _adaptor?.deleteBagOf(title) ?? null, landingIdle: () => _adaptor?.landingIdle() ?? Promise.resolve(), joinLayers: (gained: Parameters<NonNullable<IslandContext["joinLayers"]>>[0]) => _joinLayers(msg, laid, gained), ...(_receipt ? { receipt: _receipt } : {}) }) as IslandContext;
              // Read-side skinny-handle rehydration: answer TW5's own `lazyLoad` event (fired when
              // `getTiddlerText` meets a bodyless `_is_skinny` tiddler) by pulling the body from the corpus
              // CAS through the SAME resolveByCid shore the kernel already rides for engine/plugin blobs. The
              // splice runs through the guarded nalu rail, so a rehydrated body never echoes back to the CRDT
              // (content-resolution.mem #tw5-shore). The boot above already refused an island with no CAS resolver.
              _lazyUnsub = installLazyResolver(tw5, resolveByCid);
              if (floorAsked) (tw5.$tw.wiki as unknown as { addEventListener(type: string, fn: (title: string) => void): void }).addEventListener("lazyLoad", floorAsked);
              // THE SIGNALS THAT MET THE MOUNT reach the behavior now, in arrival order, before its writable stand.
              for (const early of _earlySignals.splice(0)) behavior.onSignal(early.type, early, _ctx!);
              return await behavior.onWritable?.(_ctx!) ?? { state: "standing" };
              }, async () => {
                const unsub = _bridgeUnsub;
                _bridgeUnsub = null;
                _lazyUnsub?.();
                _lazyUnsub = null;
                await detachFaultedWritable(_adaptor, unsub);
                _adaptor = null;
                _ctx = null;
                _composed = null;
                _receipt = null;
              });
            },
          });
        },
      });
    } catch (err) {
      seed.release();
      const stack = err instanceof Error ? (err.stack ?? String(err)) : String(err);
      _post(mkFault(msg.wikiUri, `bootTw5 threw: ${stack}`));
      return;
    }
    if (bootInstance?.larariumWritableFault) {
      const error = bootInstance.larariumWritableFault;
      _post(mkFault(msg.wikiUri, `lararium-writable failed: ${error instanceof Error ? error.message : String(error)}`));
      return;
    }
    if (!used || !_ctx) {
      _post(mkFault(msg.wikiUri, "lararium-writable startup marker did not stand the backing"));
      return;
    }
    tick("behavior");
    readStanding(_ctx.tw5.$tw);
    await behavior.onEa(_ctx);

    tick("ea");
    handler.sendEa(msg.wikiUri);
    if (deferredCanon) void _mountDeferredCanon(msg, deferredCanon.slot, deferredCanon.url);
  }

  /**
   * Mount the face's canon once ea stands (see `deferredCanon`): resolve its document, then splice its layer in just above the
   * nearest layer the recipe lays beneath it. A canon that never arrives, or an island torn down meanwhile, mounts nothing and
   * says so; the daemon wiki stands on its other layers.
   */
  async function _mountDeferredCanon(msg: IslandMsg_Manifest, slot: SlotUri, docUrl: string): Promise<void> {
    await _layIn(msg, slot, docUrl);
  }

  /** Lay one document's layer into the standing composition at its recipe's place; null where it never arrived or stands already. */
  async function _layIn(msg: IslandMsg_Manifest, slot: SlotUri, docUrl: string): Promise<AutomergeDocStore | null> {
    const composite = _composite;
    const repo = _repo;
    if (!composite || !repo) return null;
    const handle = await _resolveSlot(repo, docUrl, slot, msg.wikiUri);
    if (_composite !== composite || !handle || composite.hasBag(slot)) return null;
    const store = new AutomergeDocStore(handle, slot, wearOf(repo));
    // The layer's visible delta lands as one wave: a title a higher record already covers moves nothing.
    const joined = composite.addLayer({ bagId: slot, store, ...slotLayerFlags(slot, msg.recipe.wikiSlug, msg.grants.writeSlot) }, recipeLayerIndex(composite, msg.recipe, slot));
    _handles.set(slot, handle);
    await joined;
    store.markSyncComplete();
    return store;
  }

  /** The slot layers a standing wiki gained: each joins, and the write layer's pointer names the one that takes its saves. */
  async function _joinLayers(msg: IslandMsg_Manifest, laid: LaidComposition, gained: Parameters<NonNullable<IslandContext["joinLayers"]>>[0]): Promise<void> {
    const slug = msg.recipe.wikiSlug;
    for (const kind of ["draft", "personal", "working"] as const) {
      const docUrl = gained[`${kind}Url`], slot = wikiSlotUri(slug, kind);
      if (docUrl === undefined || laid.composite.hasBag(slot)) continue;
      const store = await _layIn(msg, slot, docUrl);
      if (store === null) throw new Error(`the ${kind} layer never arrived`);
      (laid.stores as Array<(typeof laid.stores)[number]>).push({ slot, store });
    }
    for (const [title, text] of Object.entries(layerPointersOf(slug, laid)))
      await laid.tempStore?.put({ tiddler: { title, text } }, { kind: "canon-hydrate", receipt: "layers-join" });
    // The catalog joins last, so whatever stands again over it reads every layer in place.
    if (gained.faceCatalogUrl && _ctx) {
      _ctx.faceCatalogUrl = gained.faceCatalogUrl;
      for (const fn of [..._faceCatalogHears]) await fn();
    }
  }

  // ── Teardown / Demote (OTP terminate) ──────────────────────────────────────

  async function _handleTeardown(): Promise<void> {
    // A hand whose `change` dispatch still sits queued in the wiki reaches the shore before the bridge
    // unhooks, so `stop()` flushes it as a marked title.
    if (_adaptor) await _adaptor.awaitWikiDispatch();
    _bridgeUnsub?.();
    _bridgeUnsub = null;
    // THE SETTLEMENT ROUND (L29, no island clock). The receipt door stays open while stop submits every owed write; the vessel
    // answers each ask as it comes. Once every ask has left (owed writes, removals behind their targets, acts), the island says
    // `receipt:asks-done`; the vessel answers what remains and sends `receipt:close`. That close, the sync port closing, or the worker
    // leaving ends every wait still out: a refused wait leaves its title owed and named unsaved. A worker wedged alive meets the
    // vessel's own force-kill, the one liveness.
    const receipt = _receipt;
    let unsaved: readonly string[] = [];
    let asksDone = false;
    // EVERY ISLAND SETTLES ITS LAST HEADS, since none keeps a store of its own. What it wrote rests only once the vessel's Repo holds it, and a
    // change that rode no owed write (a verb's direct edit) reaches the vessel by sync alone. So once its owed asks have left, the
    // island asks one more receipt over every document it laid, naming the heads it holds; the vessel answers once its own copy
    // holds them and has flushed. The ask leaves before `receipt:asks-done`, so the round's close answers it. It rides in asks of
    // at most SETTLE_BATCH documents, the most one receipt names. A settle the vessel refuses names its documents' slots among the
    // unsaved, so the teardown faults by name rather than acking over a change no store holds.
    let settling: Promise<void> | null = null;
    const unsettled: string[] = [];
    const settleLastHeads = (): void => {
      if (settling || !receipt || _handles.size === 0) return;
      const slots = [..._handles.keys()];
      const asks: Promise<void>[] = [];
      for (let at = 0; at < slots.length; at += SETTLE_BATCH) {
        const batch = slots.slice(at, at + SETTLE_BATCH);
        asks.push(receipt.ack(batch).catch((err: unknown) => {
          console.warn(`[sovereign-kernel] teardown settle: the vessel holds no receipt for this island's last heads (${String(err)})`);
          unsettled.push(...batch.map((slot) => `the last heads of ${slot}`));
        }));
      }
      settling = Promise.all(asks).then(() => undefined);
    };
    const announce = async (): Promise<void> => {
      if (!receipt) return;
      await receipt.asked();
      if (asksDone || _receiptDoorClosed) return;
      asksDone = true;
      _asksDonePosted = true;
      try { host.post({ type: "receipt:asks-done" }); } catch { /* the vessel went away: its close ends the waits */ }
    };
    try {
      if (_adaptor) unsaved = (await _adaptor.stop(() => { settleLastHeads(); void announce(); })) ?? [];
      settleLastHeads();
      await announce();
      await settling;
      await receipt?.idle();
      // A port write or act whose receipt refused or closed never reached durable storage either: it joins the drain's titles by name.
      if (receipt) unsaved = [...new Set([...unsaved, ...receipt.unrested(), ...unsettled])];
    } finally {
      receipt?.close();
    }
    _adaptor = null;
    _lazyUnsub?.();
    _lazyUnsub = null;
    if (_ctx && behavior) await behavior.onHooAnu(_ctx);
    handler.teardown();

    // NO ISLAND KEEPS A STORE, so nothing rests here: a vessel-attached island's writes reach rest through the vessel's
    // receipts above. A SESSION ISLAND rides no receipt: what it wrote lives on only once the
    // vessel's owner holds it: the island names the heads of every document it laid and waits for the owner's
    // word before it acks. A view that closed first answers at once, and the vessel's own handshake budget
    // bounds the wait.
    if (_view) {
      const heads: Record<string, string[]> = {};
      for (const handle of _handles.values()) heads[handle.url] = replicaHeads(handle);
      try { await _view.settle(heads); }
      catch (err) { console.warn(`[sovereign-kernel] teardown settle failed: ${String(err)}`); }
    }

    _view?.close();
    _view = null;
    _receipt = null;
    _handles.clear();
    _composite = null;
    _ctx       = null;
    // EACH REPO SHUTS DOWN BEFORE THE ACK. A shutdown closes the storage adapter, so a sync arrival after the
    // flush starts no save the vessel's terminate could cut: a later save reads as late and lands no byte.
    try { await _repo?.shutdown(); } catch { /* teardown remains best-effort after flush */ }
    _repo      = null;

    // Every durable step above ran. A title that never reached durable storage reaches the vessel BY NAME, never a silent ack:
    // the throw becomes answerTeardown's named `teardown-fault`, which ends the vessel's teardown wait unacked.
    if (unsaved.length > 0) throw new Error(`unsaved at teardown: ${unsaved.map((title) => JSON.stringify(title)).join(", ")}`);
  }
}
