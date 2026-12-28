/**
 * prototype-key-shore — bytes carrying a `__proto__` key refuse BY NAME before the house's doc holds them.
 *
 * Automerge materializes a map key spelled `__proto__` as the materialized object's prototype. A doc that
 * carries one loads under every engine version (3.5.0 refuses only a LOCAL write), so a hostile peer, a
 * Rust peer or any raw-op author can forge `tiddlers.__proto__ = { t: … }` and every bare `tiddlers[t]`
 * would answer a phantom record. The read door (`stored-value.ts`, `ownEntry`) already answers own keys
 * only; this shore refuses the bytes themselves, so the house never holds such a doc at all:
 *
 *   · `syncMessagePrototypeKey` reads a sync message's changes ahead of the Repo: a raw change and a document chunk
 *     (the form a first sync sends) each by its KEY COLUMN alone (`chunkKeysClean`). Only a chunk whose key column spells
 *     a prototype key decodes, or loads into a SCRATCH doc (freed after), so the ops and the view name the fault.
 *   · `shoreInbound` seats that reading on one network adapter, keeping the adapter's identity (the peer
 *     arrival table keys on it), and drops a poisoned message with a named refusal.
 *   · `assertNoPrototypeKeys` guards a byte-load door (`load` of a snapshot) over the loaded view.
 *
 * A message the shore cannot decode passes to the doors that judge torn bytes; the shore answers only the
 * question it owns. KEEP: it refuses a live hostile form, guarding a live invariant.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/stored-value
 */
import { decodeChange, decodeSyncMessage, free, getAllChanges, load } from "@automerge/automerge";
import { inflateSync } from "fflate";
import { PROTOTYPE_KEYS, isPrototypeKey, prototypeKeyFault } from "./stored-value.js";
import { PROTOTYPE_KEY_CODE } from "./stored-record.js";
import { VerbRefusal } from "./verb-refusal.js";

export { PROTOTYPE_KEY_CODE } from "./stored-record.js";

/** Where one change or document chunk carries a `__proto__` key, or null where it carries none (or reads as neither). */
export function chunkPrototypeKey(bytes: Uint8Array): string | null {
  // THE KEY COLUMN DECIDES FIRST: a chunk whose keys spell no prototype key answers null with no decode and no load. A decoded
  // change stands every op up as an object, and a store hands back each change it holds at every start; a whole-document load
  // raises the engine's wasm memory to its working high water (~3 GiB for the daemon working bag), and wasm memory never shrinks.
  if (chunkKeysClean(bytes)) return null;
  try {
    const change = decodeChange(bytes);
    // ONE KEY SET ON EVERY PATH: the change path refuses the one key the load path and the write doors do.
    const op = change.ops.find((o) => typeof o.key === "string" && isPrototypeKey(o.key));
    return op ? `change ${change.hash} writes a \`${String(op.key)}\` key` : null;
  } catch { /* not one raw change: a document chunk or a run of chunks, read below */ }
  let doc: unknown;
  try {
    // A document chunk reads through its OPERATIONS as well as its view: a string-valued `__proto__` leaves no trace in the view.
    doc = load(bytes);
    return docPrototypeKeyFault(doc);
  } catch {
    return null;
  } finally {
    if (doc !== undefined) try { free(doc as never); } catch { /* the scratch doc already stands freed */ }
  }
}

// ── THE KEY COLUMN READ ───────────────────────────────────────────────────────────────────────────────
// The automerge binary format: a chunk opens on four magic bytes, a four-byte checksum, a type byte (0 document, 1 change,
// 2 deflated change) and a uleb128 body length. A document body carries its actors, its heads, the change columns' and the
// op columns' (spec, length) tables, then the columns' data in table order. A change body carries its dependencies, its actor,
// seq, start op, time, message and other actors, then one (spec, length) table and the columns' data; a deflated change
// deflates that whole body. A column spec packs its id above bit 4, a deflate flag at bit 3 and its value type in bits 0-2;
// every map key an op writes rests in the op key column (id 1) of string type (5), as uleb-length-prefixed UTF-8, so a key
// spelled `__proto__` leaves those nine bytes in that column.

const CHUNK_MAGIC = [0x85, 0x6f, 0x4a, 0x83] as const;
const DEFLATE_FLAG = 0b1000;
const OP_KEY_STRING_COLUMN = (1 << 4) | 5;
const PROTOTYPE_KEY_BYTES = [...PROTOTYPE_KEYS].map((k) => new TextEncoder().encode(k));

/** A bounded uleb128 and byte reader; any overrun throws, and the caller reads a throw as "not provably clean". */
class ChunkReader {
  constructor(readonly bytes: Uint8Array, public at: number) {}
  uleb(): number {
    let value = 0;
    for (let shift = 0; shift < 53; shift += 7) {
      const b = this.byte();
      value += (b & 0x7f) * 2 ** shift;
      if ((b & 0x80) === 0) return value;
    }
    throw new RangeError("uleb128 overruns 53 bits");
  }
  /** Step over one leb128 of either sign: the bytes alone bound it. */
  leb(): void {
    for (let n = 0; n < 10; n++) if ((this.byte() & 0x80) === 0) return;
    throw new RangeError("leb128 overruns ten bytes");
  }
  byte(): number {
    if (this.at >= this.bytes.length) throw new RangeError("chunk overrun");
    return this.bytes[this.at++]!;
  }
  take(n: number): Uint8Array {
    if (n < 0 || this.at + n > this.bytes.length) throw new RangeError("chunk overrun");
    const out = this.bytes.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }
}

function holds(hay: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

/** Whether a document chunk's body writes no prototype key: its op key column, inflated alone, spells none. */
function documentKeysClean(body: Uint8Array): boolean {
  const r = new ChunkReader(body, 0);
  for (let n = r.uleb(); n > 0; n--) r.take(r.uleb());   // actors
  r.take(32 * r.uleb());                                  // heads
  const columns = (): Array<[number, number]> => { const out: Array<[number, number]> = []; for (let n = r.uleb(); n > 0; n--) out.push([r.uleb(), r.uleb()]); return out; };
  const changeColumns = columns();
  const opColumns = columns();
  for (const [, length] of changeColumns) r.take(length);
  for (const [spec, length] of opColumns) {
    const data = r.take(length);
    if ((spec & ~DEFLATE_FLAG) !== OP_KEY_STRING_COLUMN) continue;
    const keys = spec & DEFLATE_FLAG ? inflateSync(data) : data;
    if (PROTOTYPE_KEY_BYTES.some((k) => holds(keys, k))) return false;
  }
  return true;
}

/** Whether a change chunk's body writes no prototype key: its op key column spells none. */
function changeKeysClean(body: Uint8Array): boolean {
  const r = new ChunkReader(body, 0);
  r.take(32 * r.uleb());                                  // dependencies
  r.take(r.uleb());                                       // actor
  r.uleb(); r.uleb();                                     // seq, start op
  r.leb();                                                // time
  r.take(r.uleb());                                       // message
  for (let n = r.uleb(); n > 0; n--) r.take(r.uleb());   // other actors
  const columns: Array<[number, number]> = [];
  for (let n = r.uleb(); n > 0; n--) columns.push([r.uleb(), r.uleb()]);
  for (const [spec, length] of columns) {
    const data = r.take(length);
    if ((spec & ~DEFLATE_FLAG) !== OP_KEY_STRING_COLUMN) continue;
    const keys = spec & DEFLATE_FLAG ? inflateSync(data) : data;
    if (PROTOTYPE_KEY_BYTES.some((k) => holds(keys, k))) return false;
  }
  return true;
}

/**
 * Whether a run of chunks (a document chunk, change chunks, or both concatenated, as a store or a sync message hands them)
 * provably writes no prototype key, read WITHOUT a decode or a load: each chunk by its key column alone.
 * False where a key may spell one, or where the bytes read as no chunk run this reader knows; the full read then answers.
 */
export function chunkKeysClean(bytes: Uint8Array): boolean {
  try {
    let at = 0;
    while (at < bytes.length) {
      const r = new ChunkReader(bytes, at);
      if (CHUNK_MAGIC.some((m) => r.byte() !== m)) return false;
      r.take(4);                                          // checksum
      const type = r.byte();
      const body = r.take(r.uleb());
      if (type === 0) {
        if (!documentKeysClean(body)) return false;
      } else if (type === 1 || type === 2) {
        if (!changeKeysClean(type === 2 ? inflateSync(body) : body)) return false;
      } else {
        return false;
      }
      at = r.at;
    }
    return at > 0;
  } catch {
    return false;
  }
}

/** Where a sync message's changes carry a `__proto__` key, or null. Undecodable bytes read null: other doors judge them. */
export function syncMessagePrototypeKey(data: Uint8Array): string | null {
  let changes: Uint8Array[];
  try { changes = decodeSyncMessage(data).changes; } catch { return null; }
  for (const chunk of changes) {
    const fault = chunkPrototypeKey(chunk);
    if (fault) return fault;
  }
  return null;
}

/**
 * A document's prototype-key fault read from its OPERATIONS beside its view. A merge or applyChanges result's materialized
 * view can read clean while the operations still write `__proto__` (a later clean deletion then resolves a phantom through
 * the prototype), so the view check alone leaves the merge and apply paths open. Answers the first fault, or null.
 */
export function docPrototypeKeyFault(doc: unknown): string | null {
  const view = prototypeKeyFault(doc);
  if (view) return view;
  let changes: Uint8Array[];
  try { changes = getAllChanges(doc as never); } catch { return null; }   // not an automerge document: the view check above judged it
  for (const bytes of changes) {
    const fault = chunkPrototypeKey(bytes);
    if (fault) return fault;
  }
  return null;
}

/** THE LOAD DOOR'S CHECK: throws a named refusal where a loaded, merged or applied document carries a prototype key in its view or its operations. */
export function assertNoPrototypeKeys(doc: unknown, where: string): void {
  const fault = docPrototypeKeyFault(doc);
  if (fault) throw new VerbRefusal(PROTOTYPE_KEY_CODE, `${PROTOTYPE_KEY_CODE}: ${where}: ${fault} — a by-key map never holds one; the bytes refuse`);
}

interface MergeHandle { doc(): unknown; merge(other: never): unknown }
/**
 * A DIRECT HANDLE MERGE, GUARDED. The sync shore cuts hostile bytes at the wire and the storage shore at rest; a handle merging
 * another handle (a late remote into a fallback, a live genesis handle taking the incoming one) crosses neither. The SOURCE
 * reads through the operations door before the merge, so the target never takes the bytes, and the MERGED result reads again
 * after, since a merge result's view can hide the key. Refuses by name (`prototype-key`). The merge applies at the call; the answer
 * resolves once it rests.
 */
export function mergeGuarded(target: MergeHandle, source: MergeHandle, where: string): Promise<unknown> {
  assertNoPrototypeKeys(source.doc(), `${where}: incoming document`);
  const rested = Promise.resolve(target.merge(source as never));
  rested.catch(() => {});   // the caller's await reads it, where one does
  assertNoPrototypeKeys(target.doc(), `${where}: merged document`);
  return rested;
}

/** One message the shore dropped. */
export interface PrototypeKeyRefusal {
  readonly reason:      typeof PROTOTYPE_KEY_CODE;
  readonly detail:      string;
  readonly peerId:      string;
  readonly documentId?: string;
}

interface Emitting { emit(event: string, ...args: unknown[]): boolean }

const SHORED = new WeakSet<object>();

/**
 * Seat the shore on one network adapter: an inbound `sync` or `request` message whose changes carry a
 * `__proto__` key never reaches the Repo's listeners. Every other event passes untouched, so the adapter's
 * peer arrivals and its own listeners read as before. Idempotent per adapter. Answers the adapter.
 */
export function shoreInbound<T extends object>(adapter: T, onRefusal?: (refusal: PrototypeKeyRefusal) => void): T {
  if (SHORED.has(adapter)) return adapter;
  SHORED.add(adapter);
  const target = adapter as unknown as Emitting;
  const emit = target.emit.bind(adapter);
  target.emit = (event: string, ...args: unknown[]): boolean => {
    if (event === "message") {
      const m = args[0] as { type?: unknown; data?: unknown; senderId?: unknown; documentId?: unknown } | undefined;
      if (m && (m.type === "sync" || m.type === "request") && m.data instanceof Uint8Array) {
        const detail = syncMessagePrototypeKey(m.data);
        if (detail) {
          try {
            onRefusal?.({
              reason: PROTOTYPE_KEY_CODE, detail, peerId: String(m.senderId ?? "?"),
              ...(typeof m.documentId === "string" ? { documentId: m.documentId } : {}),
            });
          } catch { /* a sink never breaks the shore */ }
          if (!onRefusal) console.warn(`[prototype-key-shore] ${PROTOTYPE_KEY_CODE}: refused a message from ${String(m.senderId ?? "?")}: ${detail}`);
          return false;
        }
      }
    }
    return emit(event, ...args);
  };
  return adapter;
}

/**
 * THE LOCAL STORAGE SHORE (blind security read B3). A peer's bytes cross `shoreInbound`; a store's own
 * bytes never crossed any shore, and a store written under automerge 3.4.1 (whose LOCAL write seats a
 * `__proto__` key) may hold such a document. So the storage adapter every Repo loads from rides this
 * wrapper: each document chunk it hands back (`load`, `loadRange`) reads through `chunkPrototypeKey`, and a
 * chunk carrying a `__proto__` key refuses by name (`prototype-key`) rather than materializing. Sync
 * state and other non-document chunks read null and pass. Saves and removes pass untouched. KEEP: a live
 * hostile form. Answers the same adapter shape; idempotent per adapter.
 */
interface StorageLike {
  load(key: string[]): Promise<Uint8Array | undefined>;
  loadRange(keyPrefix: string[]): Promise<Array<{ key: string[]; data: Uint8Array | undefined }>>;
}
const SHORED_STORAGE = new WeakSet<object>();

function refuseChunk(key: readonly string[], data: Uint8Array | undefined): void {
  if (!data || key[1] === "sync-state") return;
  // THE CHECK RIDES THE ONE ENGINE: a clean chunk reads by its key column with no load, and a chunk whose keys spell a
  // prototype key loads whole.
  const fault = chunkPrototypeKey(data);
  if (fault) throw new VerbRefusal(PROTOTYPE_KEY_CODE, `${PROTOTYPE_KEY_CODE}: stored chunk ${key.join("/")}: ${fault} — a by-key map never holds one; the store's bytes refuse`);
}

export function shoreStorage<T extends StorageLike>(adapter: T): T {
  if (SHORED_STORAGE.has(adapter)) return adapter;
  const load = adapter.load.bind(adapter);
  const loadRange = adapter.loadRange.bind(adapter);
  adapter.load = async (key) => { const data = await load(key); refuseChunk(key, data); return data; };
  adapter.loadRange = async (prefix) => { const chunks = await loadRange(prefix); for (const c of chunks) refuseChunk(c.key, c.data); return chunks; };
  SHORED_STORAGE.add(adapter);
  return adapter;
}
