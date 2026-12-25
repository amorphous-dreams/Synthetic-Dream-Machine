/**
 * island-repo — the Automerge Repo-in-island factory.
 *
 * Repo construction + network-adapter wiring is a CRDT concern, so it lives in
 * mesh (the package that owns the automerge dependency and re-exports its
 * vocabulary). Higher layers — the sovereign kernel, the vessels — compose this
 * factory through the mesh facade and never import `@automerge/*` directly.
 *
 * Every island boots its own Repo over a transferred `syncPort` (MessagePort);
 * CRDT sync over that port is the sole delta channel (Island Sovereignty Law).
 */

import type { WikiIslandMount } from "./wiki-island-reach.js";
import { openRepo, shareWithEveryPeer, type DocStorage } from "./automerge-repo.js";
import { getHeads } from "@automerge/automerge";
import type { PeerId, Repo } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { peerArrivals } from "./peer-arrivals.js";
import { watchCallTouches } from "./call-touches.js";
import { shoreInbound } from "./prototype-key-shore.js";
import { hearRepoWork } from "./thread-share.js";
import { islandRestDoor, readsAsRestMessage, serveRestAsks } from "./rest-door.js";

export interface IslandRepoConfig {
  /** Platform storage adapter (NodeFS / IndexedDB); undefined = in-memory. */
  storage?: DocStorage;
  /** The transferred MessagePort the island syncs over. */
  syncPort: MessagePort;
  /** The peer ID the vessel's owner named for this island. An island under a session-scoped document view
   *  announces this ID and no other; absent, the Repo names its own. */
  peerId?: string;
  /** Stand this Repo on the vessel's one store through its sync port (`rest-door`): the island loads and saves its own
   *  documents there, answers the vessel when asked, and tells it of a document only where the store held none. */
  restDoor?: boolean;
}

// ── the engine's load bill ──────────────────────────────────────────────────────────────────────────────────────────
//
// A DOCUMENT'S LOAD PAYS FOR ITS WHOLE HISTORY, ONCE, AT ITS PEAK. Loading bytes into the engine raises its wasm memory by
// roughly 124 bytes for every operation the document's history holds (every Text character ever written counts, deleted
// ones too), against a live state far smaller; the peak frees, and the next load reuses it. A linear memory never shrinks,
// so each isolate's engine settles at its heaviest single load, and wasm32 caps that at 4 GiB. The bill reads off two
// numbers: the operations a load carried (`stats`) and how far it raised the engine's memory, which this isolate's engine
// meter publishes (`engine-meter`, node) and every other isolate reads as null.

/** The key the isolate's armed engine meter publishes its reader under; the meter (`engine-meter.ts`) seats it. */
const ENGINE_BYTES = Symbol.for("lararium.engine-meter.wasm-bytes");

/** Seat (or, with null, clear) this isolate's engine-memory reader: the armed engine meter's call. */
export function publishEngineBytes(read: (() => number | null) | null): void {
  const global = globalThis as unknown as Record<symbol, unknown>;
  if (read === null) delete global[ENGINE_BYTES];
  else global[ENGINE_BYTES] = read;
}

/** This isolate's engine linear memory in bytes, or null where no armed meter publishes one (or its read faults). */
export function engineBytesNow(): number | null {
  const read = (globalThis as unknown as Record<symbol, unknown>)[ENGINE_BYTES];
  if (typeof read !== "function") return null;
  try { const n = (read as () => unknown)(); return typeof n === "number" && Number.isFinite(n) ? n : null; } catch { return null; }
}

/** One document a Repo loaded from its store, as the engine billed it. */
export interface DocumentLoadReading {
  readonly documentId: string;
  readonly ops: number;
  readonly changes: number;
  readonly loadMs: number;
  /** The engine's memory just after the load; null where no meter publishes it. */
  readonly engineBytes: number | null;
  /** How far the engine's memory stood above the most the watch had seen before this load: the load that raised the high
   *  water. Zero where it stayed inside; null where no meter publishes. */
  readonly raisedBytes: number | null;
}

/** The operation count past which a load reads as heavy: near 31 MB of engine memory at the measured ~124 B an operation. */
export const HEAVY_LOAD_OPS = 250_000;
/** How far a load raises the engine's high water before it reads as heavy, whatever its operations. */
export const HEAVY_LOAD_RAISE_BYTES = 1024 * 1024;

/**
 * THE BOOT METER: hear every document `repo` loads from its store (the Repo's own `doc-metrics` `doc-loaded` event) and hand
 * `onHeavy` each load that carried at least `heavyOps` operations or raised the engine's memory a megabyte or more past its high water. A
 * display: it decides nothing. Answers its stop.
 */
export function watchDocumentLoads(
  repo: Pick<Repo, "on" | "off">,
  onHeavy: (reading: DocumentLoadReading) => void,
  opts: { heavyOps?: number; engineBytes?: () => number | null } = {},
): () => void {
  const heavyOps = opts.heavyOps ?? HEAVY_LOAD_OPS;
  const engine = opts.engineBytes ?? engineBytesNow;
  let highWater = engine() ?? 0;
  const hear = (event: unknown): void => {
    const e = event as { type?: unknown; documentId?: unknown; numOps?: unknown; numChanges?: unknown; durationMillis?: unknown };
    if (e?.type !== "doc-loaded" || typeof e.documentId !== "string") return;
    const ops = typeof e.numOps === "number" ? e.numOps : 0;
    const bytes = engine();
    const raisedBytes = bytes === null ? null : Math.max(0, bytes - highWater);
    if (bytes !== null) highWater = Math.max(highWater, bytes);
    if (ops < heavyOps && !(raisedBytes !== null && raisedBytes >= HEAVY_LOAD_RAISE_BYTES)) return;
    try {
      onHeavy({
        documentId: e.documentId, ops, changes: typeof e.numChanges === "number" ? e.numChanges : 0,
        loadMs: typeof e.durationMillis === "number" ? Math.round(e.durationMillis) : 0, engineBytes: bytes, raisedBytes,
      });
    } catch { /* a display never breaks a load */ }
  };
  repo.on("doc-metrics", hear as never);
  return () => { repo.off("doc-metrics", hear as never); };
}

/** One heavy load in one line, `who` naming the thread that paid for it. */
export function heavyLoadLine(who: string, r: DocumentLoadReading): string {
  const mb = (bytes: number): number => Math.round(bytes / 1048576);
  return `[${who}] heavy load ${r.documentId.slice(0, 12)}…: ${r.ops.toLocaleString("en-US")} ops over ${r.changes.toLocaleString("en-US")} changes in ${r.loadMs}ms`
    + (r.engineBytes === null ? "" : `; the engine reads ${mb(r.engineBytes)}MB, +${mb(r.raisedBytes ?? 0)}MB past its high water`);
}

/** The heads a replica holds of one document, as hex change hashes; empty while the document has not loaded. */
export function replicaHeads(handle: { doc(): unknown }): string[] {
  try {
    const doc = handle.doc();
    return doc ? [...getHeads(doc as Parameters<typeof getHeads>[0])] : [];
  } catch { return []; }
}

/**
 * Whether one arrival reads as a message the stock message-channel adapter may take. The adapter dereferences an
 * arrival inside its port listener (`"targetId" in message`, `message.type`, `new Uint8Array(message.data)`), and a
 * throw there can end the process that owns the port. So an arrival passes only as a plain object with a string
 * `type` and a string `senderId`; a `targetId` that reads as a string when present; `data` that reads as bytes when
 * present, never as a length; and `peerMetadata` that reads as an object when present. The `type` must name the
 * adapter's own handshake or a message the Repo knows: the Repo prints any other type whole, and a value that
 * cannot print throws inside the same listener.
 */
const SYNC_MESSAGE_TYPES: ReadonlySet<string> = new Set([
  "arrive", "welcome", "leave",
  "sync", "request", "doc-unavailable", "ephemeral", "remote-subscription-change", "remote-heads-changed",
]);

export function readsAsSyncMessage(raw: unknown): boolean {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
  const m = raw as Record<string, unknown>;
  if (typeof m["type"] !== "string" || !SYNC_MESSAGE_TYPES.has(m["type"]) || typeof m["senderId"] !== "string") return false;
  if ("targetId" in m && m["targetId"] !== undefined && typeof m["targetId"] !== "string") return false;
  const data = m["data"];
  if (data !== undefined && data !== null && !(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return false;
  const meta = m["peerMetadata"];
  if (meta !== undefined && (typeof meta !== "object" || meta === null || Array.isArray(meta))) return false;
  return true;
}

/**
 * A BROAD SYNC PORT, HARDENED. A worker on a broad port (the daemon island's, a wiki island's) runs code the
 * owner did not write, and whatever that code posts lands in the owner's port listener. This facade stands
 * between the port and the stock adapter: an arrival that does not read as a sync message drops here, named to
 * the sink, and the adapter's listener never sees it. Every other member passes straight through. A session's
 * scoped leg goes further and judges every message through a gate (`gated-sync-leg`).
 */
export function hardenedSyncPort(port: MessagePort, onDropped?: (why: string) => void): MessagePort {
  const facade = {
    addEventListener(type: string, listener: (event: MessageEvent) => void): void {
      if (type !== "message") { port.addEventListener(type as "messageerror", listener as (e: Event) => void); return; }
      port.addEventListener("message", (event: MessageEvent) => {
        if (readsAsSyncMessage(event.data)) { listener(event); return; }
        // A rest ask or answer rides the same port beside the sync; its own listener (`rest-door`) takes it.
        if (readsAsRestMessage(event.data)) return;
        const shape = event.data === null ? "null" : Array.isArray(event.data) ? "array" : typeof event.data;
        try { onDropped?.(`an arrival that reads as no sync message (${shape}) dropped at the port`); } catch { /* a sink never breaks the leg */ }
      });
    },
    postMessage: (message: unknown, transfer?: Transferable[]): void => port.postMessage(message, transfer ?? []),
    start: (): void => port.start(),
    close: (): void => port.close(),
  };
  return facade as unknown as MessagePort;
}

/** Construct an island's sovereign Repo over its transferred syncPort. */
export function makeIslandRepo(cfg: IslandRepoConfig): Repo {
  // THE CALL'S OWN CHANGES TAG AT THE CHANGE (`call-touches`): a verb's handler runs in its call's scope, and every change
  // this island's Repo makes inside it names the call's documents, so the seat owes that call's writes alone.
  const repo = islandRepoOf(cfg);
  watchCallTouches(repo as never);
  hearRepoWork(repo as never);
  return repo;
}

/** An island's one leg: the stock adapter over its hardened port, behind the prototype-key shore. */
const islandLeg = (syncPort: MessagePort) => [shoreInbound(new MessageChannelNetworkAdapter(hardenedSyncPort(syncPort)))];

function islandRepoOf(cfg: IslandRepoConfig): Repo {
  if (cfg.restDoor && !cfg.storage) return islandRepoOverRestDoor(cfg);
  const repo = openRepo({
    share: shareWithEveryPeer,   // its one peer, the vessel, stands on the transferred port
    signer: null,
    ...(cfg.storage ? { storage: cfg.storage } : {}),
    ...(cfg.peerId ? { peerId: cfg.peerId as PeerId } : {}),
    network: islandLeg(cfg.syncPort),
  });
  return repo;
}

/**
 * AN ISLAND OVER THE VESSEL'S STORE (`rest-door`). Its Repo loads each document from rest through the port and saves there
 * itself, compacting over its own live document. It answers the vessel for any document and tells it of one only where the
 * store held none. The vessel persists no sync state for it: it reads as ephemeral, as every island does.
 */
function islandRepoOverRestDoor(cfg: IslandRepoConfig): Repo {
  const door = islandRestDoor(cfg.syncPort);
  const repo: Repo = openRepo({
    share: { announce: async (_peerId, documentId) => door.announces(documentId), access: async () => true },
    signer: null,
    isEphemeral: true,
    storage: door.storage,
    compaction: {},
    ...(cfg.peerId ? { peerId: cfg.peerId as PeerId } : {}),
    network: islandLeg(cfg.syncPort),
  });
  door.bind(repo);
  return repo;
}

/**
 * THE HOUSE'S OWN ISLAND PEERS, PROVEN BY ARRIVAL (road `P26`; controller rulings 2026-10-31: in-process gets proven, never
 * inferred; the proof keys on ARRIVAL, never on an id alone). The house's islands stand in the Repo's ONE arrival table
 * (`peer-arrivals`) under the house relation: the peers that arrived on an adapter the vessel attached for its own islands
 * (`attachMessageChannelSync`, a session view's leg). A share verdict reads a peer as in-process only where its standing
 * arrival names the house; every other peer, on any adapter, inbound or outbound, takes the wire path. A replacement
 * arrival of the id on any other adapter drops it; the island's own re-arrival on its adapter seats it again; an old leg's
 * cleanup removes its own arrival alone.
 */
const HOUSE = "house" as const;
/** The peers standing on the vessel's own island adapters, proven by their arrival there. */
export function islandPeersOf(repo: Repo): { has(peerId: string): boolean } {
  const arrivals = peerArrivals(repo);
  return { has: (peerId) => arrivals.of(peerId)?.relation === HOUSE };
}
/**
 * THE WIKI ISLANDS AMONG THE HOUSE'S ISLANDS. A wiki island renders pages and never needs a custody document (the secret
 * home, the control document and what it names): only the daemon island, which holds the keys, syncs those. The pool marks
 * each wiki island's peer as it arrives on the leg the pool attached (before the leg joins the network, so the mark
 * precedes every share decision), and a vessel-only share verdict refuses such a peer while it still serves it every page
 * document a house island reads. The mark keys on the peer id the island's own leg proved; a fresh island mints a fresh id.
 */
const WIKI_ISLANDS = new WeakMap<Repo, Map<string, WikiIslandMount | null>>();
/** Mark `peerId` as a wiki island of `repo`'s house, serving `mount` (`wiki-island-reach`); answers its unmark. */
export function markWikiIslandPeer(repo: Repo, peerId: string, mount: WikiIslandMount | null = null): () => void {
  let peers = WIKI_ISLANDS.get(repo);
  if (!peers) { peers = new Map(); WIKI_ISLANDS.set(repo, peers); }
  peers.set(peerId, mount);
  return () => { WIKI_ISLANDS.get(repo)?.delete(peerId); };
}
/** The peers the pool marked as wiki islands of `repo`'s house, and the mount each serves (null: none named). */
export function wikiIslandPeersOf(repo: Repo): { has(peerId: string): boolean; mountOf(peerId: string): WikiIslandMount | null } {
  return {
    has: (peerId) => WIKI_ISLANDS.get(repo)?.has(peerId) === true,
    mountOf: (peerId) => WIKI_ISLANDS.get(repo)?.get(peerId) ?? null,
  };
}

/**
 * Mark one island arrival on `adapter`: call it from the island adapter's OWN `peer-candidate` listener, attached before the
 * adapter joins the Repo's network, so the mark precedes the subsystem's `peer` event. Answers this arrival's own unseat.
 */
export function markIslandArrival(repo: Repo, peerId: string, adapter: object = repo): () => void {
  return peerArrivals(repo).mark(adapter, peerId, HOUSE);
}

/**
 * Attach a MessageChannel sync leg to an EXISTING repo (the vessel's main Repo).
 * The vessel keeps the main port; the island receives the transferred peer port.
 * Network-adapter construction is a CRDT concern owned by mesh — callers compose
 * this through the facade rather than importing @automerge/* themselves.
 */
export function attachMessageChannelSync(repo: Repo, mainPort: MessagePort, onPeer?: (peerId: string) => void, onDropped?: (why: string) => void): () => void {
  const adapter = new MessageChannelNetworkAdapter(hardenedSyncPort(mainPort, onDropped));
  const standing = new Set<string>();
  const unseats = new Map<string, () => void>();
  const unseat = (peerId: string): void => { unseats.get(peerId)?.(); unseats.delete(peerId); };
  const rest = serveRestAsks(repo, mainPort);
  // Attached BEFORE the adapter joins the network: the arrival marks before the subsystem hears it.
  adapter.on("peer-candidate", ({ peerId }) => { standing.add(peerId); unseats.get(peerId)?.(); unseats.set(peerId, markIslandArrival(repo, peerId, adapter)); onPeer?.(peerId); rest.arrived(peerId); });
  adapter.on("peer-disconnected", ({ peerId }) => { unseat(peerId); rest.left(peerId); });
  // A port that closes under the vessel (the island's worker ended, or its side closed) carries no `leave`, and the
  // adapter's strong port reference forwards no `close`, so the vessel's network subsystem never reads the peer as
  // gone. The port's own close event is the fact.
  mainPort.addEventListener("close", () => { for (const peerId of standing) { unseat(peerId); adapter.emit("peer-disconnected", { peerId: peerId as never }); } standing.clear(); });
  repo.networkSubsystem.addNetworkAdapter(shoreInbound(adapter));
  return () => { rest.stop(); adapter.disconnect(); };
}
