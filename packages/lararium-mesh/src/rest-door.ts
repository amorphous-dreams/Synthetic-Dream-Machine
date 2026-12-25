/**
 * rest-door — AN ISLAND WRITES ITS OWN REST THROUGH THE VESSEL'S ONE STORE.
 *
 * An island's Repo takes a storage adapter whose every act crosses its sync port to the vessel: load, save, remove and the
 * two range acts. The vessel serves each ask from the store its own Repo rests on, so sealing and every key stay on the
 * vessel's thread and the island sees bytes alone. The island loads a document from rest itself, and the vessel's Repo opens
 * no handle for it.
 *
 * WHO MAY ASK. An ask reads as the one peer that arrived on that port, never as a name the ask carries, and the vessel's own
 * share verdict (`access`) decides each document. A key names a document's snapshot or incremental chunk and nothing else:
 * the storage id and each sync state rest in the island's own memory and never cross, so an island never reads the vessel's
 * storage id as its own and no stored sync state outlives the island.
 *
 * TWO REPOS, ONE STORE. Each Repo removes only the chunks it loaded or wrote, and it folds a loaded chunk into its document
 * before any save can remove it, so neither removes a chunk the other wrote and has not folded in. The door enters the
 * store beneath the vessel's compaction (`compactingStorage` snapshots the vessel's own live document and removes every
 * chunk it counted, so it must never count an island's chunk); the island compacts over its own live document.
 *
 * WHAT RESTS, AS THE VESSEL SAW IT. The vessel counts each save it takes for a document: how many its store wrote, how many
 * still write, and the last one's refusal where the store refused it. A receipt for a document the vessel holds no copy of
 * reads that count (`rests`): the vessel first asks each island that holds the document to hand over every byte its engine
 * holds, and it issues only once no save still writes, the last one landed, and no holder went before answering. The
 * island's word that it flushed decides nothing by itself: the vessel's store wrote each of those saves before the island
 * could answer. Which heads those bytes carry stays the island's own claim: the vessel reads no document to check it.
 *
 * THE LEDGER names which island opened which document: an island opens one by its first range load or save of it, and
 * closes every one when its port closes. The vessel announces a document to an island only where the ledger names that
 * island, and it opens a document two islands both hold so each one's edit reaches the other (`relay-release`).
 */
import type { DocumentId, PeerId, Repo } from "@automerge/automerge-repo";
import { getHeads, hasHeads } from "@automerge/automerge";
import type { DocStorage, DocStorageChunk, DocStorageKey } from "./automerge-repo.js";
import type { AsksFirstFn } from "./federation-gate.js";

const REST_ASK = "lar:rest-ask";
const REST = "lar:rest";
const REST_RELEASE = "lar:rest-release";
const REST_RELEASED = "lar:rest-released";
const REST_RESUME = "lar:rest-resume";
const REST_FLUSH = "lar:rest-flush";
const REST_FLUSHED = "lar:rest-flushed";

type RestOp = "load" | "save" | "remove" | "loadRange" | "removeRange";
interface RestAsk { type: typeof REST_ASK; askId: string; op: RestOp; key: string[]; data?: Uint8Array }
interface RestAnswer { type: typeof REST; askId: string; refusal?: string; data?: Uint8Array | null; chunks?: Array<{ key: string[]; data: Uint8Array }> }
interface RestRelease { type: typeof REST_RELEASE; askId: string; documentId: string; heads: string[] }
interface RestReleased { type: typeof REST_RELEASED; askId: string }
interface RestResume { type: typeof REST_RESUME; documentId: string }
interface RestFlush { type: typeof REST_FLUSH; askId: string; documentId: string }
interface RestFlushed { type: typeof REST_FLUSHED; askId: string; held: boolean; failed: string | null }

/** The refusals an ask may answer with. */
export const REST_DOOR_CLOSED = "rest-door-closed";
export const REST_KEY_REFUSED = "rest-key-refused";
export const REST_ACCESS_REFUSED = "rest-access-refused";
export const REST_STORE_FAULT = "rest-store-fault";

/** A rest ask that refused, by name. */
export class RestDoorRefusal extends Error {
  override readonly name = "RestDoorRefusal";
  constructor(readonly refusal: string, detail?: string) { super(detail ? `${refusal}: ${detail}` : refusal); }
}

/** Whether one arrival reads as a rest-door message, the other traffic an island's sync port carries. */
export function readsAsRestMessage(raw: unknown): boolean {
  if (typeof raw !== "object" || raw === null) return false;
  const t = (raw as { type?: unknown }).type;
  return t === REST_ASK || t === REST || t === REST_RELEASE || t === REST_RELEASED || t === REST_RESUME || t === REST_FLUSH || t === REST_FLUSHED;
}

type PortLike = {
  addEventListener?: (t: string, h: (e: unknown) => void) => void;
  removeEventListener?: (t: string, h: (e: unknown) => void) => void;
  on?: (t: string, h: (e: unknown) => void) => void;
  off?: (t: string, h: (e: unknown) => void) => void;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};
// A browser port and a node `worker_threads` port both speak EventTarget here; a node EventEmitter face hands the data bare.
function listen(port: PortLike, type: string, handler: (data: unknown) => void): () => void {
  if (typeof port.addEventListener === "function") {
    const h = (e: unknown): void => handler((e as { data?: unknown })?.data);
    port.addEventListener(type, h);
    return () => port.removeEventListener?.(type, h);
  }
  port.on?.(type, handler);
  return () => port.off?.(type, handler);
}

/** A copy that owns its whole buffer, so a transfer detaches nothing a store or an engine still holds. */
const ownedCopy = (bytes: Uint8Array): Uint8Array => bytes.slice();

const ROLES: ReadonlySet<string> = new Set(["snapshot", "incremental"]);
const DOC_ID = /^[1-9A-HJ-NP-Za-km-z]{1,64}$/;
const CHUNK_NAME = /^[0-9a-f]{1,128}$/;
/** The document a key names: a whole chunk key (`[document, role, name]`) or a range (`[document, role]`). Null refuses. */
function documentOfKey(key: unknown, range: boolean): string | null {
  if (!Array.isArray(key) || key.length !== (range ? 2 : 3)) return null;
  const [documentId, role, name] = key as unknown[];
  if (typeof documentId !== "string" || !DOC_ID.test(documentId) || typeof role !== "string" || !ROLES.has(role)) return null;
  if (!range && (typeof name !== "string" || !CHUNK_NAME.test(name))) return null;
  return documentId;
}
/** The keys an island rests in its own memory: its storage id, and each peer's sync state. */
const restsInIsland = (key: DocStorageKey): boolean => key[0] === "storage-adapter-id" || key[1] === "sync-state";

// ── the island's side ──────────────────────────────────────────────────────────────────────

export interface IslandRestDoor {
  /** The storage the island's Repo stands on. */
  readonly storage: DocStorage;
  /** Whether the store held the document when this island first loaded it, or the island has saved it since. It settles on
   *  the vessel's answer, the island's first save, or the port's close (false), never on elapsed time. */
  rested(documentId: string): Promise<boolean>;
  /** The island's announce rule: it tells the vessel of a document only where the store held none (so the vessel may fetch
   *  it elsewhere), or where the vessel asked the island to resume. */
  announces(documentId: string | undefined): Promise<boolean>;
  /** Hear the vessel's release and resume words for `repo`'s documents. */
  bind(repo: Repo): void;
  /** The saves this island placed that the vessel has not answered yet. */
  pending(): number;
}

interface Settle<T> { resolve(value: T): void; reject(error: unknown): void }

/** The island's door onto the vessel's store, over its sync port. */
export function islandRestDoor(syncPort: MessagePort): IslandRestDoor {
  const port = syncPort as unknown as PortLike;
  const waiting = new Map<string, Settle<RestAnswer>>();
  const own = new Map<string, Uint8Array>();
  const rest = new Map<string, { settled: boolean; promise: Promise<boolean>; settle(value: boolean): void }>();
  const resumed = new Set<string>();
  let closed = false;
  let seq = 0;
  let pendingSaves = 0;
  let bound: Repo | null = null;

  const restOf = (documentId: string) => {
    let entry = rest.get(documentId);
    if (!entry) {
      let settle!: (value: boolean) => void;
      const promise = new Promise<boolean>((resolve) => { settle = resolve; });
      const made = { settled: false, promise, settle: (value: boolean) => { if (!made.settled) { made.settled = true; settle(value); } } };
      entry = made;
      rest.set(documentId, entry);
      if (closed) entry.settle(false);
    }
    return entry;
  };

  const ask = (op: RestOp, key: DocStorageKey, data?: Uint8Array): Promise<RestAnswer> => {
    if (closed) return Promise.reject(new RestDoorRefusal(REST_DOOR_CLOSED, "the island's port to the vessel closed"));
    const askId = `rest-${++seq}`;
    return new Promise<RestAnswer>((resolve, reject) => {
      waiting.set(askId, { resolve, reject });
      const message: RestAsk = { type: REST_ASK, askId, op, key: [...key], ...(data ? { data } : {}) };
      try { port.postMessage(message, data ? [data.buffer as ArrayBuffer] : []); }
      catch (error) { waiting.delete(askId); reject(new RestDoorRefusal(REST_DOOR_CLOSED, error instanceof Error ? error.message : String(error))); }
    }).then((answer) => {
      if (answer.refusal !== undefined) throw new RestDoorRefusal(answer.refusal, `${op} ${key.join("/")}`);
      return answer;
    });
  };

  /** Reset the vessel's standing on one document in this island's Repo: the island sends it nothing until it asks, or
   *  (after a resume) tells it of the document afresh. */
  const resetVessel = (documentId: string): void => {
    const repo = bound;
    if (!repo) return;
    const docSync = (repo.synchronizer.docSynchronizers as Record<string, { removePeer(p: PeerId): void; addPeer(p: PeerId, s: Promise<undefined>): void } | undefined>)[documentId];
    if (!docSync) return;
    for (const peerId of repo.peers) { docSync.removePeer(peerId); docSync.addPeer(peerId, Promise.resolve(undefined)); }
  };

  const release = (word: RestRelease): void => {
    const done = (): void => {
      resumed.delete(word.documentId);
      resetVessel(word.documentId);
      const reply: RestReleased = { type: REST_RELEASED, askId: word.askId };
      try { port.postMessage(reply); } catch { /* a closed port takes no word */ }
    };
    const handle = bound?.handles[word.documentId as DocumentId];
    const holds = (): boolean => {
      if (!handle || word.heads.length === 0) return true;
      try { return handle.isReady() && hasHeads(handle.doc() as Parameters<typeof hasHeads>[0], word.heads); } catch { return false; }
    };
    if (!handle || holds()) { done(); return; }
    // The island answers once its own copy holds every head the vessel named: sync still runs both ways until then.
    const check = (): void => { if (holds()) { handle.off("heads-changed", check); done(); } };
    handle.on("heads-changed", check);
  };

  /** The vessel asks for every byte this island's engine holds of one document: the island saves it and names how that ended. */
  const flushFor = async (word: RestFlush): Promise<void> => {
    let failed: string | null = null;
    const held = bound?.handles[word.documentId as DocumentId] !== undefined;
    try { if (held) await bound!.flush([word.documentId as DocumentId]); }
    catch (error) { failed = ((error as { errors?: unknown[] } | null)?.errors ?? [error]).map((one) => one instanceof Error ? one.message : String(one)).join("; "); }
    const reply: RestFlushed = { type: REST_FLUSHED, askId: word.askId, held, failed };
    try { port.postMessage(reply); } catch { /* a closed port takes no word */ }
  };

  listen(port, "message", (data) => {
    if (!readsAsRestMessage(data)) return;
    const message = data as RestAnswer | RestRelease | RestResume | RestFlush;
    if (message.type === REST_FLUSH) {
      if (typeof message.askId === "string" && typeof message.documentId === "string") void flushFor(message);
    } else if (message.type === REST) {
      const settle = waiting.get(message.askId);
      waiting.delete(message.askId);
      settle?.resolve(message);
    } else if (message.type === REST_RELEASE) {
      if (typeof message.askId === "string" && typeof message.documentId === "string" && Array.isArray(message.heads)) release(message);
    } else if (message.type === REST_RESUME) {
      if (typeof message.documentId === "string") { resumed.add(message.documentId); resetVessel(message.documentId); }
    }
  });
  listen(port, "close", () => {
    closed = true;
    for (const settle of waiting.values()) settle.reject(new RestDoorRefusal(REST_DOOR_CLOSED, "the island's port to the vessel closed"));
    waiting.clear();
    for (const entry of rest.values()) entry.settle(false);
  });

  const nameOf = (key: DocStorageKey): string => key.join("\u0000");
  const storage: DocStorage = {
    async load(key) {
      if (restsInIsland(key)) return own.get(nameOf(key));
      return (await ask("load", key)).data ?? undefined;
    },
    async save(key, data) {
      if (restsInIsland(key)) { own.set(nameOf(key), data); return; }
      pendingSaves++;
      // The engine keeps reading the bytes it handed over (their length counts toward compaction), so a copy crosses.
      try { await ask("save", key, ownedCopy(data)); } finally { pendingSaves--; }
      if (typeof key[0] === "string") restOf(key[0]).settle(true);
    },
    async remove(key) {
      if (restsInIsland(key)) { own.delete(nameOf(key)); return; }
      await ask("remove", key);
    },
    async loadRange(prefix): Promise<DocStorageChunk[]> {
      if (restsInIsland(prefix)) return [...own].filter(([name]) => name.startsWith(nameOf(prefix))).map(([name, data]) => ({ key: name.split("\u0000"), data }));
      const documentId = typeof prefix[0] === "string" ? prefix[0] : "";
      const entry = restOf(documentId);
      let chunks: DocStorageChunk[];
      try { chunks = ((await ask("loadRange", prefix)).chunks ?? []).map((c) => ({ key: c.key, data: c.data })); }
      catch (error) { entry.settle(false); throw error; }
      // The engine loads a document's snapshots, then its incrementals: the store held it where either range held a chunk.
      if (chunks.length > 0) entry.settle(true);
      else if (prefix[1] === "incremental") entry.settle(false);
      return chunks;
    },
    async removeRange(prefix) {
      if (restsInIsland(prefix)) { for (const name of [...own.keys()]) if (name.startsWith(nameOf(prefix))) own.delete(name); return; }
      await ask("removeRange", prefix);
    },
  };

  return {
    storage,
    rested: (documentId) => restOf(documentId).promise,
    announces: async (documentId) => documentId === undefined ? false : resumed.has(documentId) || !(await restOf(documentId).promise),
    bind: (repo) => { bound = repo; },
    pending: () => pendingSaves,
  };
}

// ── the vessel's side ──────────────────────────────────────────────────────────────────────

/** Which island opened which document through the door. */
export interface RestLedger {
  holds(peerId: string, documentId: string): boolean;
  holders(documentId: string): readonly string[];
  /** Hear each document whose holders moved. Answers the unsubscribe. */
  onMoved(listener: (documentId: string) => void): () => void;
}

/** The vessel's door: the store it serves, the ledger it keeps, and its two words to an island that holds a document. */
export interface RestDoor {
  readonly ledger: RestLedger;
  /** Ask `peerId` to stop sending the vessel `documentId` once its copy holds `heads`. Settles on the island's answer or its
   *  port's close, never on elapsed time. */
  release(peerId: string, documentId: string, heads: readonly string[]): Promise<void>;
  /** Tell `peerId` the vessel holds `documentId` after all: the island tells the vessel of it afresh. */
  resume(peerId: string, documentId: string): void;
  /** What rests of `documentId`, read by the vessel: it asks every island on the door to hand over every byte its engine
   *  holds of the document (an island that holds none says so), waits for each answer or that island's port to close, and
   *  then reads its own count of the saves its store took. Settles on those answers, never on elapsed time. */
  rests(documentId: string): Promise<RestSaves>;
}

/** The vessel's reading of one document through the door: whether any island rests it, how many saves the store wrote, the
 *  last save's refusal where the store refused it, and whether an island that held the document went before it answered
 *  (its unsaved words went with it). */
export interface RestSaves { readonly held: boolean; readonly landed: number; readonly failed: string | null; readonly gone: boolean }

/** One island's answer to the vessel's flush word: whether it holds the document, and its save's refusal if one refused. */
interface FlushAnswer { readonly held: boolean; readonly failed: string | null }

interface SeatedDoor extends RestDoor {
  readonly storage: DocStorage;
  /** One save of `documentId` begins; the answer names how it ended. */
  saving(documentId: string): (failed: string | null) => void;
  opened(peerId: string, documentId: string): void;
  closed(peerId: string): void;
  readonly legs: Map<string, { post(message: unknown): void; releases: Map<string, () => void>; flushes: Map<string, (answer: FlushAnswer | null) => void> }>;
}
const DOORS = new WeakMap<Repo, SeatedDoor>();

/**
 * Seat `repo`'s rest door over `storage`: the store beneath the vessel's own compaction. Every island leg the vessel
 * attaches afterwards (`attachMessageChannelSync`) serves its island's asks from it.
 */
export function seatRestDoor(repo: Repo, storage: DocStorage): RestDoor {
  const byDocument = new Map<string, Set<string>>();
  const listeners = new Set<(documentId: string) => void>();
  const moved = (documentId: string): void => { for (const listener of [...listeners]) { try { listener(documentId); } catch { /* a listener's fault never fails a save */ } } };
  let seq = 0;
  const saves = new Map<string, { writing: number; landed: number; failed: string | null; waiters: Array<() => void> }>();
  const savesOf = (documentId: string) => {
    let record = saves.get(documentId);
    if (!record) { record = { writing: 0, landed: 0, failed: null, waiters: [] }; saves.set(documentId, record); }
    return record;
  };
  const door: SeatedDoor = {
    storage,
    saving(documentId) {
      const record = savesOf(documentId);
      record.writing++;
      return (failed) => {
        record.writing--;
        if (failed === null) { record.landed++; record.failed = null; } else record.failed = failed;
        if (record.writing === 0) for (const wake of record.waiters.splice(0)) wake();
      };
    },
    async rests(documentId) {
      const heldBefore = new Set(byDocument.get(documentId) ?? []);
      const answers = await Promise.all([...door.legs].map(([peerId, leg]) => {
        const askId = `flush-${++seq}`;
        return new Promise<{ peerId: string; answer: FlushAnswer | null }>((resolve) => {
          leg.flushes.set(askId, (answer) => resolve({ peerId, answer }));
          const word: RestFlush = { type: REST_FLUSH, askId, documentId };
          try { leg.post(word); } catch { leg.flushes.delete(askId); resolve({ peerId, answer: null }); }
        });
      }));
      const record = savesOf(documentId);
      while (record.writing > 0) await new Promise<void>((resolve) => { record.waiters.push(resolve); });
      const refused = answers.map((a) => a.answer?.failed ?? null).find((failed) => failed !== null) ?? null;
      return {
        held: heldBefore.size > 0 || record.landed > 0 || answers.some((a) => a.answer?.held === true),
        landed: record.landed,
        failed: record.failed ?? refused,
        // A holder whose port closed before it answered took its unsaved words with it.
        gone: answers.some((a) => a.answer === null && heldBefore.has(a.peerId)),
      };
    },
    legs: new Map(),
    ledger: {
      holds: (peerId, documentId) => byDocument.get(documentId)?.has(peerId) === true,
      holders: (documentId) => [...(byDocument.get(documentId) ?? [])],
      onMoved: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    },
    opened(peerId, documentId) {
      const holders = byDocument.get(documentId) ?? new Set<string>();
      if (holders.has(peerId)) return;
      holders.add(peerId);
      byDocument.set(documentId, holders);
      moved(documentId);
    },
    closed(peerId) {
      for (const [documentId, holders] of [...byDocument]) {
        if (!holders.delete(peerId)) continue;
        if (holders.size === 0) byDocument.delete(documentId);
        moved(documentId);
      }
    },
    release(peerId, documentId, heads) {
      const leg = door.legs.get(peerId);
      if (!leg) return Promise.resolve();
      const askId = `release-${++seq}`;
      return new Promise<void>((resolve) => {
        leg.releases.set(askId, resolve);
        const word: RestRelease = { type: REST_RELEASE, askId, documentId, heads: [...heads] };
        try { leg.post(word); } catch { leg.releases.delete(askId); resolve(); }
      });
    },
    resume(peerId, documentId) {
      const word: RestResume = { type: REST_RESUME, documentId };
      try { door.legs.get(peerId)?.post(word); } catch { /* a closed port takes no word */ }
    },
  };
  DOORS.set(repo, door);
  return door;
}

/** The rest door seated on `repo`, or null where none stands. */
export function restDoorOf(repo: Repo): RestDoor | null { return DOORS.get(repo) ?? null; }

/**
 * WHAT THE VESSEL TELLS AN ISLAND OF (`shareConfigOf`'s `asksFirst`): only a document the ledger says that island opened.
 * An island loads a document it hears of from the store, whole, so the vessel never tells an island of one it never opened.
 */
export function islandHearsWhatItOpened(islands: { has(peerId: string): boolean }, ledger: RestLedger): AsksFirstFn {
  return (peerId, documentId) => documentId !== undefined && islands.has(peerId) && !ledger.holds(peerId, documentId);
}

/**
 * The vessel's side of one island leg: each rest ask from the peer that arrived on it takes the store's answer where the
 * vessel's share verdict admits that peer to the document. An ask that lands before the peer's arrival waits for it, or for
 * the leg's end, and never for elapsed time. A Repo with no door seated answers every ask `rest-door-closed`.
 */
export function serveRestAsks(repo: Repo, mainPort: MessagePort): { arrived(peerId: string): void; left(peerId: string): void; stop(): void } {
  const port = mainPort as unknown as PortLike;
  const door = DOORS.get(repo) ?? null;
  let peer: string | null = null;
  let early: RestAsk[] = [];
  let ended = false;
  // A write the vessel already took still lands after the island's port closes; a closed island holds nothing in the ledger.
  const opened = (peerId: string, documentId: string): void => { if (!ended) door?.opened(peerId, documentId); };
  const releases = new Map<string, () => void>();
  const flushes = new Map<string, (answer: FlushAnswer | null) => void>();
  const post = (message: unknown, transfer: Transferable[] = []): void => { port.postMessage(message, transfer); };

  const answer = async (ask: RestAsk, peerId: string): Promise<void> => {
    const reply: RestAnswer = { type: REST, askId: ask.askId };
    const transfer: Transferable[] = [];
    try {
      if (!door) throw new RestDoorRefusal(REST_DOOR_CLOSED);
      const range = ask.op === "loadRange" || ask.op === "removeRange";
      const documentId = documentOfKey(ask.key, range);
      if (documentId === null) throw new RestDoorRefusal(REST_KEY_REFUSED);
      if (!(await repo.shareConfig.access(peerId as PeerId, documentId as DocumentId))) throw new RestDoorRefusal(REST_ACCESS_REFUSED);
      try {
        if (ask.op === "load") {
          const data = await door.storage.load(ask.key);
          if (data) { reply.data = ownedCopy(data); transfer.push(reply.data.buffer as ArrayBuffer); } else reply.data = null;
        } else if (ask.op === "save") {
          if (!(ask.data instanceof Uint8Array)) throw new RestDoorRefusal(REST_KEY_REFUSED);
          const saved = door.saving(documentId);
          try { await door.storage.save(ask.key, ask.data); }
          catch (error) { saved(error instanceof Error ? error.message : String(error)); throw error; }
          saved(null);
          opened(peerId, documentId);
        } else if (ask.op === "remove") {
          await door.storage.remove(ask.key);
        } else if (ask.op === "loadRange") {
          const chunks = await door.storage.loadRange(ask.key);
          reply.chunks = chunks.flatMap((c) => c.data ? [{ key: [...c.key], data: ownedCopy(c.data) }] : []);
          for (const c of reply.chunks) transfer.push(c.data.buffer as ArrayBuffer);
          opened(peerId, documentId);
        } else if (ask.op === "removeRange") {
          await door.storage.removeRange(ask.key);
        } else throw new RestDoorRefusal(REST_KEY_REFUSED);
      } catch (error) {
        if (error instanceof RestDoorRefusal) throw error;
        // The store's own refusal names itself to the island: a save that failed on disk never reads as landed.
        throw new RestDoorRefusal(REST_STORE_FAULT, error instanceof Error ? error.message : String(error));
      }
    } catch (error) {
      delete reply.data; delete reply.chunks; transfer.length = 0;
      reply.refusal = error instanceof RestDoorRefusal ? error.message : REST_STORE_FAULT;
    }
    try { post(reply, transfer); } catch { /* a closed leg takes no answer */ }
  };

  const stopListening = listen(port, "message", (data) => {
    if (!readsAsRestMessage(data)) return;
    const message = data as RestAsk | RestReleased | RestFlushed;
    if (message.type === REST_RELEASED) { const done = releases.get(message.askId); releases.delete(message.askId); done?.(); return; }
    if (message.type === REST_FLUSHED) { const done = flushes.get(message.askId); flushes.delete(message.askId); done?.({ held: message.held === true, failed: typeof message.failed === "string" ? message.failed : null }); return; }
    if (message.type !== REST_ASK || typeof message.askId !== "string" || typeof message.op !== "string") return;
    if (peer === null) { early.push(message); return; }
    void answer(message, peer);
  });
  const end = (): void => {
    ended = true;
    for (const done of releases.values()) done();
    releases.clear();
    // An island that went before it answered a flush took its unsaved words with it.
    for (const done of flushes.values()) done(null);
    flushes.clear();
    early = [];
    if (peer !== null) { if (door?.legs.get(peer)?.releases === releases) door.legs.delete(peer); door?.closed(peer); }
  };
  const stopClose = listen(port, "close", end);
  return {
    left: (peerId) => { if (peerId === peer) end(); },
    arrived: (peerId) => {
      peer = peerId;
      ended = false;
      door?.legs.set(peerId, { post: (message) => post(message), releases, flushes });
      const queued = early; early = [];
      for (const ask of queued) void answer(ask, peerId);
    },
    stop: () => { stopListening(); stopClose(); end(); },
  };
}

/** The heads a ready handle holds, or none. */
export function headsOfHandle(handle: { isReady(): boolean; doc(): unknown } | undefined): string[] {
  try { return handle?.isReady() ? [...getHeads(handle.doc() as Parameters<typeof getHeads>[0])] : []; } catch { return []; }
}
