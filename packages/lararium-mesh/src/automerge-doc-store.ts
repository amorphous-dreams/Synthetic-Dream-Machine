/**
 * AutomergeDocStore — the one LarTiddlerStore for every vessel: the SHORE where LarDoc meaning
 * crosses into Automerge's medium.
 *
 * The store SHAPE crosses unchanged: browser, Node, and worker vessels all instantiate this
 * directly, and platform differences (IndexedDB vs fs vs memory) live in the Repo's storage/network
 * adapters — never in the store. Relay-as-vessel doctrine. The medium varies; the shape does not.
 *
 * LarDoc alignment (M24): the Automerge doc carries a `tiddlers` submap.
 *   doc.tiddlers[title] = LarTiddlerRecord
 *
 * Automerge patches arrive with path = ["tiddlers", title, fieldName]. AutomergeDocStore strips the
 * leading "tiddlers" segment before handing patches to MemeProvider so the provider stays
 * path-agnostic — the foreign medium's addressing stops at this shore and never travels inward.
 *
 * FPI-3 (synergy): same mutation/subscription API runs on every vessel.
 * Local-first Ideal 1 (fast): get/listVisible read from the in-memory doc.
 *
 * TALK-STORY SURFACING: a merge that leaves concurrent values on a record (two actors set one field,
 * or created one title, concurrently) raises `onParallelDrafts` listeners — and every registered
 * projection that reads drafts — with every concurrent value as an attributed TW5 draft
 * (`parallel-drafts.ts`), and `parallelDrafts(title)` answers them on demand. The value Automerge merged stays live; the others stay reachable; the store decides nothing.
 * A put compares content independently of ceremony metadata, merges only moved content fields, and
 * preserves metadata the writer omitted. A based put applies at its captured heads so Automerge can
 * retain concurrent values as field conflicts.
 */

import { assertStorableTitle } from "./title-law.js";
import { decodeHeads, encodeHeads, type DocHandle } from "@automerge/automerge-repo";
import { decodeChange, diff, getBackend, getConflicts, getChangesMetaSince, getChangesSince, getHeads, getObjectId, hasHeads } from "@automerge/automerge";
import type { LarTiddlerRecord, LarTiddlerStore, LarTiddlerChange, ChangeOrigin, LarRemoveOptions, LarTombstoneOptions } from "./tiddler-store.js";
import { holdsOnly } from "./tiddler-store.js";
import type { MemeProjection } from "./meme-provider.js";
import { MemeProvider } from "./meme-provider.js";
import type { LarDoc } from "./base-doc.js";
import { parallelDraftTitle, unseenDraftTitle, readParallelDrafts, readsParallelDrafts, type ParallelDraftsChange } from "./parallel-drafts.js";
import { headsEqual } from "./wiki-recipe.js";
import { plainField, plainRecord, plainValue, storedDeleted, type StoredLarRecord, ownEntry, hasOwnEntry } from "./stored-value.js";
import { storedRecord } from "./stored-record.js";
import { contentEquals, mergeRecord, sameValue, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";
import { canonicalJson } from "./field-form-structure.js";
import { STAMP_FIELDS, compareValue } from "./field-form.js";
import { sha256HexSync } from "./crypto.js";
import { foldInto, foldsOwed } from "./automerge-doc-store/fold.js";
import { VerbRefusal } from "./verb-refusal.js";
import { changeUnderActor, type WireIdentity } from "./wire-identity.js";

/** The door a store writes a worn face's change through: the actor that face derives for a document in this composition. */
export type FaceActorDoor = Pick<WireIdentity, "actor">;

/** A write naming a face the store cannot write as (it holds no actor door): it refuses, and lands nothing. */
export const WORN_FACE_UNWRITABLE = "worn-face-unwritable";
/** A stale-base write naming a face the store cannot write as at its base: it refuses, never landing under the engine's actor. */
export const STALE_BASE_UNDER_WORN_FACE = "stale-base-under-worn-face";

/**
 * WHERE THE MARK HOLDS TWO VALUES AT ONCE, RAISED READS LIVE, on every device alike: the plain read takes the one value Automerge
 * ranks first, which differs by device, so a standing `false` beside a concurrent `true` asks the conflict list. An edit writes no
 * `false`; a document that holds one reads here.
 */
function _gone(raw: StoredLarRecord | null | undefined): boolean {
  if (!raw) return false;
  if (storedDeleted(raw)) return true;
  const holder = raw as unknown as Record<string, Record<string, unknown>>;
  try {
    // Two hands that each opened the page's `meta` leave two maps; two that each set the key leave two values.
    const maps = Object.values(getConflicts(holder as never, "meta" as never) ?? {}).map((value) => plainValue(value) as { deleted?: unknown } | undefined);
    if (maps.some((map) => map?.deleted === true)) return true;
    const meta = ownEntry(holder, "meta");
    if (meta === undefined || ownEntry(meta, "deleted") === undefined) return false;
    return Object.values(getConflicts(meta as never, "deleted" as never) ?? {}).some((value) => plainValue(value) === true);
  } catch { return false; }
}

/** A stored record as every reader past this shore holds it: frozen, every value unwrapped. */
function _freezeRecord(raw: StoredLarRecord): LarTiddlerRecord {
  const record = plainRecord(raw);
  return record.meta?.deleted !== true && _gone(raw) ? Object.freeze({ tiddler: record.tiddler, meta: Object.freeze({ ...(record.meta ?? {}), deleted: true as const }) }) : record;
}

/** A record many readers share: each list a field holds freezes with it, so no reader's write reaches the next reader. */
function _heldWhole(record: LarTiddlerRecord): LarTiddlerRecord {
  for (const value of Object.values(record.tiddler)) if (Array.isArray(value)) Object.freeze(value);
  return record;
}

/**
 * THE STANDING RECORD OF A TITLE. Two hands that each made the page where none stood leave two records at the one key; the mark wins over
 * the other side's words, which rest beneath it, so a raised kāpae reads raised whichever side Automerge ranks first.
 */
function _standing(tiddlers: LarDoc["tiddlers"] | undefined, title: string): LarTiddlerRecord | null {
  const raw = ownEntry(tiddlers, title);
  if (!raw) return null;
  const record = _freezeRecord(raw);
  if (record.meta?.deleted === true) return record;
  try {
    const sides = Object.values(getConflicts(tiddlers as never, title as never) ?? {}) as unknown as StoredLarRecord[];
    if (sides.length > 1 && sides.some((side) => _gone(side))) {
      const words = sides.find((side) => !_gone(side)) ?? raw;
      const read = plainRecord(words);
      return Object.freeze({ tiddler: read.tiddler, meta: Object.freeze({ ...(read.meta ?? {}), deleted: true as const }) });
    }
  } catch { /* a document that holds no conflict list reads as it stands */ }
  return record;
}

/**
 * Mark a title deleted inside a change — the kāpae tombstone, minted when no record stands. A kāpae keeps the fields the
 * record held (an un-kāpae reads them back). A BARE tombstone replaces the record with the title and the mark alone, so
 * the fields leave the document's standing state: the form a ring's eviction takes (`LarTombstoneOptions.bare`).
 */
function _markDeleted(tiddlers: Record<string, MutableLarTiddlerRecord>, title: string, bare = false): void {
  const existing = ownEntry(tiddlers, title);
  if (existing && !bare) {
    if (!existing.meta) existing.meta = {};
    existing.meta.deleted = true;
  } else {
    tiddlers[title] = storedRecord({ tiddler: { title }, meta: { deleted: true } }) as unknown as MutableLarTiddlerRecord;
  }
}

/**
 * TAKE THE MARK OFF WHEREVER IT STANDS, for a hand that read it. Two hands may each have made the page's `meta`, or the page itself, and a
 * key taken off the copy that shows leaves the mark standing in the other. Each copy sheds its own, and no copy goes: a mark somebody
 * raises at the same moment, never having met this one, still stands where they raised it.
 */
function _lowerMarks(tiddlers: Record<string, MutableLarTiddlerRecord>, title: string): void {
  const copies = <T>(holder: object, key: string, shown: T): T[] => Object.values((getConflicts(holder as never, key as never) as Record<string, T> | undefined) ?? { shown });
  for (const page of copies(tiddlers, title, ownEntry(tiddlers, title))) for (const meta of page ? copies(page, "meta", page.meta) : []) if (meta && hasOwnEntry(meta, "deleted")) delete meta.deleted;
}

/** Whether a stored record carries a field beside its title: what a bare tombstone sheds. */
function _carriesBody(record: StoredLarRecord | null | undefined): boolean {
  const tiddler = (record as { tiddler?: Record<string, unknown> } | null | undefined)?.tiddler;
  return !!tiddler && Object.keys(tiddler).some((key) => key !== "title");
}

function _tombstoneRecord(title: string): LarTiddlerRecord {
  return Object.freeze({ tiddler: { title }, meta: { deleted: true } });
}

/**
 * THE STAND-INS: handles a vessel mounted in place of a document it has not read (a degraded or pending doc's read-only
 * blank, `waitHandle`'s fallback before the real doc merges). A store over one reads `unknown()` until it is released.
 */
const STAND_INS = new WeakSet<object>();
/** Mark a handle as standing in for an unread document. */
export function markStandIn(handle: DocHandle<unknown>): void { STAND_INS.add(handle); }
/** The real document merged into the handle: it now reads what the document holds. */
export function releaseStandIn(handle: DocHandle<unknown>): void { STAND_INS.delete(handle); }
/** Whether a handle still stands in for a document it has not read. */
export function standsIn(handle: DocHandle<unknown>): boolean { return STAND_INS.has(handle); }

/** A write into a sealed document held read-only over its own id (`waitHandle`): it refuses by this name, and lands nothing. */
export const SEALED_DOCUMENT_UNOPENED = "sealed-document-unopened";
/**
 * THE SEALED DOCUMENTS HELD READ-ONLY OVER THEIR OWN IDS, each with why it stands so: a document of a sealed bag that missed
 * the boot window waits for its keyed load under the real id (`waitHandle`), never under a writable fallback. A write into
 * one refuses `sealed-document-unopened` naming why, so nothing lands clear, nothing lands under an id the bag map does not
 * name, and nothing waits in memory to drop at a stand-down. The keyed load that opens releases it (`openSealed`).
 */
const SEALED_UNOPENED = new WeakMap<object, string>();
/**
 * THE HANDLE ITSELF HOLDS, NOT ONLY A STORE OVER IT. A held handle stands over an empty document while its keyed load waits, so
 * a raw `change` that created `tiddlers` there would conflict with the loaded document's own and hide the sealed content
 * behind the conflict once the load opened. While held, every mutator a caller reaches (`change`, `changeAt`, `merge`, `sub`
 * and the sub-handles it would hand out, `remove`) refuses `sealed-document-unopened` before any byte moves, and a reader
 * sees it held: `isReady()` answers false and `whenReady()` waits for the open. The engine's own `update` (the keyed load, a
 * peer's sync) passes untouched, and the engine reads no handle's readiness.
 *
 * A DELETE BURNS THE WHOLE DOCUMENT, never a write into its held content: `Repo.delete` (a lift that burns its floor
 * document) runs whole, the hold released first, so nothing refuses midway and leaves the repo half-deleted.
 */
const SEALED_GUARDS = new WeakMap<object, { readonly release: () => void }>();
const SEALED_MUTATORS = ["change", "changeAt", "merge", "sub", "remove"] as const;
function guardSealed(handle: DocHandle<unknown>): { readonly release: () => void } {
  const own = handle as unknown as Record<string, unknown>;
  const isReady = own["isReady"];
  const whenReady = handle.whenReady.bind(handle);
  let opened!: () => void;
  const opens = new Promise<void>((resolve) => { opened = resolve; });
  const refuse = (verb: string) => (): never => {
    const why = SEALED_UNOPENED.get(handle) ?? "its keyed load has not opened";
    throw new VerbRefusal(SEALED_DOCUMENT_UNOPENED, `${SEALED_DOCUMENT_UNOPENED}: ${handle.documentId} rests sealed and stands read-only over its own id (${why}); \`${verb}\` lands nothing, and lands once the keyed load opens the document`);
  };
  for (const verb of SEALED_MUTATORS) Object.defineProperty(handle, verb, { value: refuse(verb), configurable: true, writable: true });
  Object.defineProperty(handle, "isReady", { value: () => false, configurable: true, writable: true });
  Object.defineProperty(handle, "delete", {
    value: () => { openSealed(handle); handle.delete(); },
    configurable: true, writable: true,
  });
  Object.defineProperty(handle, "whenReady", {
    value: (states?: Parameters<typeof handle.whenReady>[0]) => (states !== undefined && !states.includes("ready") ? whenReady(states) : opens.then(() => whenReady(states))),
    configurable: true, writable: true,
  });
  return {
    release: () => {
      for (const verb of SEALED_MUTATORS) delete own[verb];
      delete own["whenReady"];
      delete own["delete"];
      Object.defineProperty(handle, "isReady", { value: isReady, configurable: true, writable: true });
      opened();
    },
  };
}
/** Hold a sealed document's handle read-only over its own id; `why` names what it waits on (or what ended its load). */
export function holdSealedUnopened(handle: DocHandle<unknown>, why: string): void {
  SEALED_UNOPENED.set(handle, why);
  if (!SEALED_GUARDS.has(handle)) SEALED_GUARDS.set(handle, guardSealed(handle));
}
/** The keyed load opened the document: a write into it lands, under the real id, and seals there. */
export function openSealed(handle: DocHandle<unknown>): void {
  SEALED_UNOPENED.delete(handle);
  const guard = SEALED_GUARDS.get(handle);
  SEALED_GUARDS.delete(handle);
  guard?.release();
}
/** Why a sealed document's handle stands read-only, or undefined where it takes writes. */
export function sealedUnopened(handle: DocHandle<unknown>): string | undefined { return SEALED_UNOPENED.get(handle); }

export class AutomergeDocStore implements LarTiddlerStore {
  readonly notifiesSynchronously = true;
  readonly guardsFamily = true;
  /** True while the handle stands in for a document the vessel has not read (`markStandIn`). */
  unknown(): boolean { return standsIn(this.handle); }
  protected readonly handle: DocHandle<LarDoc>;
  readonly provider: MemeProvider;
  readonly bagId: string | undefined;
  /** The writer's origin while this store applies its own change to the handle. The handle's change event fires inside that
   *  call; the store fires the writer's envelope itself, and the provider's debounced wave re-reads the title under the same
   *  origin, marked a redelivery. Undefined outside the store's own change: the event then carries a remote or sync merge. */
  private _applying: ChangeOrigin | undefined;
  private readonly _draftListeners = new Set<(change: ParallelDraftsChange) => void | Promise<void>>();
  /** The composition's actor door: a write whose origin names a face lands under that face's actor through it. */
  private readonly _wear: FaceActorDoor | undefined;

  constructor(handle: DocHandle<LarDoc>, bagId?: string, options?: { readonly wear?: FaceActorDoor }) {
    this.handle  = handle;
    this.bagId   = bagId;
    this._wear   = options?.wear;
    // MemeProvider gets the tiddlers submap — keeps MemeProvider path-agnostic.
    this.provider = new MemeProvider(
      (title) => { const raw = ownEntry(handle.doc()?.tiddlers, title); return raw ? _freezeRecord(raw) : null; },
      () => this.bagId,
      () => this._headsForEnvelope() ?? null,
    );

    const remoteOrigin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: bagId ?? "automerge" };
    this._onChange = ({ patches, patchInfo }) => {
      // Re-map ["tiddlers", title, ...] → [title, ...] before fan-out.
      // Patches that touch doc-level fields (blobs, etc.) are dropped here
      // since MemeProvider only tracks tiddler-keyed URIs.
      const remapped = (patches ?? [])
        .filter((p) => Array.isArray(p.path) && p.path[0] === "tiddlers")
        .map((p) => ({ ...p, path: (p.path as unknown[]).slice(1) }));
      // A change the store made itself keeps its writer's origin on the debounced wave, marked a redelivery (the store fires the
      // writer's own envelope); only a remote or sync merge arrives as crdt-remote.
      const own = this._applying;
      this.provider.handleChange(remapped, own ?? remoteOrigin, own !== undefined);
      this._foldContainers(remapped);
      this._surfaceConflicts(remapped);
      // This store's own delete sat over everything it held, so it asks no history.
      if (own === undefined) this._surfaceUnseen(remapped.map((p) => p.path.length === 1 ? p.path[0] : undefined), patchInfo?.before);
    };
    handle.on("change", this._onChange);
  }

  /** The handle's change listener this store holds. */
  private readonly _onChange: (payload: { patches?: readonly { path: unknown }[]; patchInfo?: { readonly before?: LarDoc } }) => void;

  /** Stop hearing the handle: a layer that leaves the cascade (a remount over the same handle) drops its listener. */
  dispose(): void { this.handle.off("change", this._onChange as never); }

  /**
   * THE WORN FACE'S ACTOR for a write whose origin names one (undefined: the write names no face, and rides the engine's
   * actor). A store with no actor door refuses by name, so a face's write never lands under the engine's actor: a write
   * at a stale base refuses `stale-base-under-worn-face`, any other `worn-face-unwritable`.
   */
  private async _faceActor(origin: ChangeOrigin, base: readonly string[] | undefined): Promise<string | undefined> {
    if (origin?.face === undefined) return undefined;
    const wear = this._wear;
    if (wear === undefined || typeof (this.handle as Partial<DocHandle<LarDoc>>).update !== "function") {
      const now = this.handle.doc() ? this.headsNow() : null;
      const stale = base !== undefined && (now === null || !headsEqual(base, now));
      const who = origin.face === null ? "the veil floor" : "a worn face";
      if (stale) throw new VerbRefusal(STALE_BASE_UNDER_WORN_FACE, `${STALE_BASE_UNDER_WORN_FACE}: a write at a stale base names ${who}, and the store of ${this.bagId ?? "this document"} holds no actor door to write at that base under the face's actor; it refuses rather than land under the engine's actor`);
      throw new VerbRefusal(WORN_FACE_UNWRITABLE, `${WORN_FACE_UNWRITABLE}: a write names ${who}, and the store of ${this.bagId ?? "this document"} holds no actor door to write under the face's actor; it refuses rather than land under the engine's actor`);
    }
    return wear.actor(origin.face, this.handle.documentId);
  }

  /** A SEALED DOCUMENT HELD READ-ONLY (`holdSealedUnopened`) takes no write: it refuses by name before any byte moves. */
  private _refuseSealedUnopened(): void {
    const why = sealedUnopened(this.handle);
    if (why === undefined) return;
    throw new VerbRefusal(SEALED_DOCUMENT_UNOPENED, `${SEALED_DOCUMENT_UNOPENED}: ${this.bagId ?? "this document"} rests sealed and stands read-only over its own id (${why}); the write lands nothing, and it lands once the keyed load opens the document`);
  }

  private _own<T>(origin: ChangeOrigin, apply: () => T): T {
    const held = this._applying;
    this._applying = origin;
    try { return apply(); } finally { this._applying = held; }
  }

  /** Every concurrent operation value on `title`, grouped across distinct fields by writer
   *  operation identity (`parallel-drafts.ts`). Empty when the record carries no conflict. Reads only. */
  /** The document this store stands on: the sealed rest's bag map reads a mounted layer's document here (V3). */
  get documentId(): string { return this.handle.documentId; }

  parallelDrafts(title: string): LarTiddlerRecord[] {
    const doc = this.handle.doc();
    return readParallelDrafts(doc?.tiddlers, title, doc);
  }

  /** Listen for a change that leaves concurrent values on a record. Returns the unsubscribe. */
  onParallelDrafts(fn: (change: ParallelDraftsChange) => void | Promise<void>): () => void {
    this._draftListeners.add(fn);
    return () => { this._draftListeners.delete(fn); };
  }

  /**
   * THE CONTAINER FOLD (`automerge-doc-store/fold.ts`): a patch that touches a members or structure field may have left two
   * containers on one key (two vessels each created it at once). The store folds the losing container's items into the
   * winner in its own change, and the fold owes nothing the second time (idempotent by intent), so it raises no draft. A
   * sealed or read-only handle folds nothing and says so.
   */
  private _folding = false;
  private _foldContainers(patches: ReadonlyArray<{ path: unknown[] }>): void {
    if (this._folding) return;
    const wanted = new Map<string, Set<string> | null>();
    for (const p of patches) {
      const title = p.path[0];
      if (typeof title !== "string") continue;
      const key = p.path[1] === "tiddler" ? p.path[2] : undefined;
      if (typeof key !== "string") { wanted.set(title, null); continue; }
      const held = wanted.get(title);
      if (held === null) continue;
      if (held === undefined) wanted.set(title, new Set([key])); else held.add(key);
    }
    for (const [title, only] of wanted) {
      const fields = ownEntry(ownEntry(this.handle.doc()?.tiddlers, title) as { tiddler?: Record<string, unknown> } | undefined, "tiddler") as Record<string, unknown> | undefined;
      if (!fields) continue;
      const owed = foldsOwed(this.handle.doc(), title, fields, only ?? undefined);
      if (owed.length === 0) continue;
      this._folding = true;
      try {
        this.handle.change((doc) => {
          const standing = ownEntry(ownEntry(doc.tiddlers as unknown as Record<string, { tiddler?: Record<string, unknown> }>, title), "tiddler");
          if (standing) foldInto(standing, owed);
        });
      } catch (error) {
        console.warn(`[AutomergeDocStore] the container fold of "${title}" landed nothing: ${String(error)}`);
      } finally { this._folding = false; }
    }
  }

  /** A patch Automerge marks as a conflict (`action: "conflict"`, or a put carrying `conflict: true`)
   *  names a record where a concurrent value just landed — read its drafts and raise them. */
  private _surfaceConflicts(patches: ReadonlyArray<{ action?: unknown; path: unknown[]; conflict?: unknown }>): void {
    if (this._draftListeners.size === 0) return;
    const titles = new Set<string>();
    for (const p of patches) {
      if (p.action !== "conflict" && p.conflict !== true) continue;
      const title = p.path[0];
      if (typeof title === "string") titles.add(title);
    }
    for (const title of titles) {
      const drafts = this.parallelDrafts(title);
      if (drafts.length === 0) continue;
      const change: ParallelDraftsChange = { title, bag: this.bagId, drafts };
      for (const fn of this._draftListeners) void fn(change);
    }
  }

  /**
   * WORDS A DELETE NEVER SAW COME BACK AS A DRAFT. A plain delete takes the title's key and every word beneath it, and a concurrent edit
   * leaves no conflict to read. So where an arriving change drops the record this store held, the document's own history answers
   * whether its writer had heard the words: they had where every edit held here sits in that change's past. Where one does not, and the
   * record they saw reads otherwise (stamps aside), the record held here is raised whole as one draft; the delete stands.
   *
   * The history gets read only here: a wave that drops no record this store holds decodes nothing. Every device that held the same words
   * raises one title, for it names the delete that took them (the lowest hash of several) and the words; the same words lost to a later delete
   * take a title of their own.
   */
  private _surfaceUnseen(titles: Iterable<unknown>, before: LarDoc | undefined, since?: readonly string[]): void {
    const after = this.handle.doc();
    if (this._draftListeners.size === 0 || !before || !after) return;
    const lost = new Map<string, { readonly id: string; readonly record: LarTiddlerRecord }>();
    for (const title of titles) {
      if (typeof title !== "string" || lost.has(title)) continue;
      const raw = ownEntry(before.tiddlers, title), id = raw ? getObjectId(raw) : null, record = id ? _standing(before.tiddlers, title) : null;
      if (!id || !record || record.meta?.deleted === true) continue;
      const stands = hasOwnEntry(after.tiddlers, title) ? Object.values(getConflicts(after.tiddlers as never, title as never) ?? { only: ownEntry(after.tiddlers, title) }) : [];
      if (!stands.some((value) => value !== null && typeof value === "object" && getObjectId(value) === id)) lost.set(title, { id, record });
    }
    if (lost.size === 0) return;
    const arrived = getChangesSince(after, (since as string[] | undefined) ?? getHeads(before)).map((bytes) => decodeChange(bytes));
    const arrivedHashes = new Set(arrived.map((change) => change.hash));
    const tiddlersId = getObjectId(before.tiddlers);
    const missedBy = new Map<string, ReturnType<typeof decodeChange>[]>();
    for (const [title, { id, record }] of lost) {
      const drops = arrived.filter((change) => change.ops.some((op) => op.obj === tiddlersId && op.key === title && op.pred?.includes(id)));
      const held = new Set<string>();
      _heldObjects(ownEntry(before.tiddlers, title) as object, held);
      let last: ReturnType<typeof decodeChange> | null = null;
      for (const drop of drops) {
        if (!missedBy.has(drop.hash!)) missedBy.set(drop.hash!, getChangesSince(after, drop.deps).map((bytes) => decodeChange(bytes)).filter((change) => !arrivedHashes.has(change.hash)));
        const unseen = missedBy.get(drop.hash!)!.filter((change) => change.ops.some((op) => opLandsUnderTitles(op, tiddlersId, new Set([title]), held)));
        const saw = unseen.length === 0 ? null : this.getAt(title, drop.deps);
        // One deleter who saw the words speaks for them all.
        if (unseen.length === 0 || (saw !== null && _wordsOf(saw) === _wordsOf(record))) { last = null; break; }
        for (const change of unseen) if (last === null || change.startOp > last.startOp || (change.startOp === last.startOp && change.actor > last.actor)) last = change;
      }
      if (last === null) continue;
      const took = drops.map((drop) => drop.hash!).sort()[0]!;
      const draft: LarTiddlerRecord = Object.freeze({ tiddler: Object.freeze({
        ...(plainValue(record.tiddler) as Record<string, unknown>),
        title: unseenDraftTitle(title, sha256HexSync(`${took}\n${_wordsOf(record)}`).slice(0, 8)),
        "draft.of": title,
        "draft.title": title,
        "lar-conflict-actor": last.actor,
        "lar-conflict-ops": id,
        "lar-conflict-fields": "*",
        "lar-conflict-live": "",
      }) });
      for (const fn of this._draftListeners) void fn({ title, bag: this.bagId, drafts: [draft], namesWords: true });
    }
  }

  /**
   * THE SAME READS FOR A DOCUMENT THAT MOVED WHILE NO STORE STOOD OVER IT: from `heads`, where a reader last stood, to now. Saves that
   * crossed in the span raise their drafts as a live change does; a span that drops no title answers off its ops alone; heads this
   * document never held name no span.
   */
  surfaceUnseenSince(heads: readonly string[]): void {
    const after = this.handle.doc();
    if (this._draftListeners.size === 0 || !after) return;
    const since = heads.filter((head) => hasHeads(after, [head]));
    if (since.length === 0) return;
    this._surfaceConflicts(diff(after, since, this._headsOf(after) as string[]).filter(({ path }) => path[0] === "tiddlers").map((patch) => ({ ...patch, path: patch.path.slice(1) })));
    const tiddlersId = getObjectId(after.tiddlers), dropped = new Set<string>();
    for (const bytes of getChangesSince(after, since)) for (const op of decodeChange(bytes).ops) if (op.obj === tiddlersId && op.pred?.length) dropped.add(String(op.key));
    if (dropped.size > 0) this._surfaceUnseen(dropped, this._docAt(since), since);
  }

  /** Register a projection. One that reads surfaced drafts (`ParallelDraftsReader`) hears this store's
   *  surfacings too, under the same unsubscribe. */
  addProjection(p: MemeProjection): () => void {
    const off = this.provider.addProjection(p);
    if (!readsParallelDrafts(p)) return off;
    const offDrafts = this.onParallelDrafts((change) => p.onParallelDrafts(change));
    return () => { off(); offDrafts(); };
  }

  markSyncComplete(): void {
    this.provider.markSyncComplete(this.bagId ?? "automerge");
  }

  async listVisible(under = ""): Promise<string[]> {
    const tiddlers = this.handle.doc()?.tiddlers;
    if (!tiddlers) return [];
    const titles: string[] = [];
    // The map keys each record by its title, so a prefix skips the rest before the tombstone read, which asks Automerge each time.
    for (const key of Object.keys(tiddlers)) {
      if (!key.startsWith(under)) continue;
      const raw = ownEntry(tiddlers, key);
      if (!raw || _gone(raw)) continue;
      const title = plainField(raw, "title");
      if (typeof title === "string" && title && !title.startsWith("$:/temp/")) titles.push(title);
    }
    return titles;
  }

  /** The titles this bag holds as tombstones: what a residency move that carries a tombstone reads. */
  listTombstoned(): string[] {
    const tiddlers = this.handle.doc()?.tiddlers;
    if (!tiddlers) return [];
    return Object.entries(tiddlers).filter(([, r]) => r && _gone(r)).map(([title]) => title);
  }

  async get(title: string): Promise<LarTiddlerRecord | null> {
    return this._standingNow(title);
  }

  /**
   * THE STANDING RECORD OF A TITLE, READ ONCE PER DOCUMENT STATE. A reading asks the engine for the conflicts at the title, at its
   * `meta` and at its mark, and unwraps every field; a wiki shore, a projector and a door each read the same title while the
   * document stands. So a record stays with the document object it read: every change hands the handle a new document object
   * (a merge that moves only a conflict's hidden side included), and the next ask reads afresh. An absent title costs one map
   * lookup and holds nothing.
   */
  private _standingNow(title: string): LarTiddlerRecord | null {
    const standing = this.handle.doc();
    if (!standing) return null;
    if (this._read?.doc !== standing) this._read = { doc: standing, records: new Map() };
    const held = this._read.records.get(title);
    if (held !== undefined) return held;
    const record = _standing(standing.tiddlers, title);
    if (record !== null) this._read.records.set(title, _heldWhole(record));
    return record;
  }

  /** The records `_standingNow` read, beside the document object they stand in. */
  private _read: { readonly doc: LarDoc; readonly records: Map<string, LarTiddlerRecord> } | null = null;

  /**
   * The standing document's record for `title` (a tombstone included) with the document's heads, read in
   * one synchronous stretch. A document that holds no entry for the title, or has not hydrated, answers
   * `{ record: null }` and reads no heads: absence costs one map lookup.
   */
  readNow(title: string): { record: LarTiddlerRecord | null; heads?: readonly string[] } {
    const record = this._standingNow(title);
    if (!record) return { record: null };
    return { record, heads: this._headsOf(this.handle.doc()!) };
  }

  /** Read one record, synchronously, as the document stood at the supplied heads. */
  getAt(title: string, heads: readonly string[]): LarTiddlerRecord | null {
    const raw = ownEntry(this._recordsAt(heads, [title]), title);
    return raw ? _freezeRecord(raw) : null;
  }

  /**
   * THE NAMED RECORDS AS THEY STOOD AT `heads`, each asked by its own title, so an old base costs what its records weigh and never
   * what the document holds. A record two hands left a mark on reads deleted where either mark stood by then. Heads this document
   * never held refuse; a document still waiting answers undefined.
   */
  private _recordsAt(heads: readonly string[], titles: Iterable<string>): LarDoc["tiddlers"] | undefined {
    const standing = this.handle.doc();
    if (!standing || headsEqual(heads, this._headsOf(standing))) return standing?.tiddlers;
    if (!hasHeads(standing, heads as string[])) throw new Error(`AutomergeDocStore: heads outside this document's history (${heads.join(", ")})`);
    const backend = getBackend(standing), at = heads as string[];
    const mapAt = (of: string, key: string): string | null => { const held = backend.getWithType(of, key, at); return held?.[0] === "map" ? held[1] as string : null; };
    const tiddlers = mapAt("_root", "tiddlers");
    const records = Object.create(null) as Record<string, StoredLarRecord>;
    for (const title of tiddlers === null ? [] : new Set(titles)) {
      const id = mapAt(tiddlers!, title);
      if (id === null) continue;
      const record = backend.materialize(id, at) as LarTiddlerRecord;
      const marked = backend.getAll(id, "meta", at).some(([kind, meta]) => kind === "map" && backend.getAll(meta as string, "deleted", at).some(([, value]) => value === true));
      records[title] = marked ? { ...record, meta: { ...(record.meta ?? {}), deleted: true } } : record;
    }
    return records as LarDoc["tiddlers"];
  }

  /**
   * The document as it stood at `heads`. Heads equal to the document's own answer the STANDING document:
   * a view materialises the whole document at its heads, a cost that grows with the document, and the
   * Repo keeps a view only while something references it, so a reader that asks once per record would
   * rebuild it per record. A view is built for heads in the document's past, and only there. The heads
   * and the document are read in one synchronous stretch, so they name the same state.
   */
  private _docAt(heads: readonly string[]): LarDoc | undefined {
    const standing = this.handle.doc();
    if (!standing) return undefined;
    if (headsEqual(heads, this._headsOf(standing))) return standing;
    return this.handle.view(encodeHeads(heads as string[])).doc();
  }

  /**
   * Whether any of `titles` reads otherwise now than it read at `base`: each title's own record, asked at both heads. Automerge answers
   * one record at past heads without building the document that stood there, so an old base costs what the record weighs, never what
   * the document took since.
   */
  private _titlesMovedSince(base: readonly string[], titles: readonly string[]): boolean {
    const standing = this.handle.doc();
    if (!standing) return true;
    const backend = getBackend(standing), tiddlers = getObjectId(standing.tiddlers);
    if (!tiddlers) return true;
    // Every value at a key, rivals included, each by the id of the op that set it: a same-value rewrite counts as a move.
    const read = (of: string, key: string, heads?: string[]): unknown[] => backend.getAll(of, key, heads).map(([kind, value, id]) => kind === "map" ? [value, backend.keys(value as string, heads).map((name) => [name, read(value as string, name, heads)])]
      : kind === "text" || kind === "list" ? [value, backend.materialize(value as string, heads)] : [id, value]);
    const reads = (title: string, heads?: string[]): string => JSON.stringify(read(tiddlers, title, heads));
    return [...new Set(titles)].some((title) => reads(title, base as string[]) !== reads(title));
  }

  /**
   * WHETHER A MEME OR TIDDLER TOOK AN EDIT SINCE `base`, AND WHOSE: the standing record's modifier (else "another hand") where an op landed under
   * the title after that version, null where it held still. A delete that read an older version asks here before it lets the key leave.
   */
  editedSince(title: string, base: readonly string[]): string | null {
    if (!this._titlesMovedSince(base as string[], [title])) return null;
    const modifier = (ownEntry(this.handle.doc()?.tiddlers, title) as { tiddler?: Record<string, unknown> } | null | undefined)?.tiddler?.["modifier"];
    return typeof modifier === "string" && modifier !== "" ? modifier : "another hand";
  }

  /**
   * EVERY TITLE THIS DOCUMENT MOVED SINCE `heads`: written, edited or taken away. Null where the document stands unread or never held
   * those heads, so a caller reads "all of them" and never "none". The cost follows the changes since, never the whole document.
   */
  titlesMovedSince(heads: readonly string[]): readonly string[] | null {
    const standing = this.handle.doc();
    if (!standing || heads.length === 0) return null;
    try {
      const now = this._headsOf(standing);
      if (headsEqual(heads, now)) return [];
      if (!hasHeads(standing, heads as string[])) return null;
      const moved = new Set<string>();
      for (const { path } of diff(standing, heads as string[], now as string[])) {
        // A blob moved, or the whole map moved at once: no title names itself.
        if (path[0] === "blobs") return null;
        if (path[0] !== "tiddlers") continue;
        if (path.length < 2) return null;
        moved.add(String(path[1]));
      }
      return [...moved];
    } catch { return null; }
  }

  /** True where any change of this document ever wrote `title`, whether it stands now or a plain delete took it. Decodes the whole history: ask rarely. */
  everHeld(title: string): boolean {
    const standing = this.handle.doc();
    if (!standing) return false;
    const tiddlersId = getObjectId(standing.tiddlers);
    return hasOwnEntry(standing.tiddlers, title) || getChangesSince(standing, []).some((bytes) => decodeChange(bytes).ops.some((op) => op.obj === tiddlersId && op.key === title));
  }

  /** True where a change of this document carries `message`: the change metadata names every message with no op decoded. */
  async carriesMessage(message: string): Promise<boolean> {
    const standing = this.handle.doc();
    return standing !== undefined && getChangesMetaSince(standing, []).some((meta) => meta.message === message);
  }

  /**
   * Synchronous current heads, in the raw hexadecimal form returned by getHeads(). THE HEADS READ ONCE PER DOCUMENT STATE:
   * the handle's heads cross through bs58check both ways, and the wiki shore asks every layer's heads per landed title, so
   * the answer stays with the document object it read. Every change hands the handle a new document object, and the next
   * ask reads afresh.
   */
  headsNow(): readonly string[] | null {
    const standing = this.handle.doc();
    return standing ? this._headsOf(standing) : null;
  }

  /** The heads of `standing`, the handle's document as it stands in this synchronous stretch: read afresh only for a
   *  document object no earlier ask read. */
  private _headsOf(standing: LarDoc): readonly string[] {
    if (this._headsRead?.doc !== standing) this._headsRead = { doc: standing, heads: Object.freeze([...decodeHeads(this.handle.heads())]) };
    return this._headsRead.heads;
  }

  /** The heads `_headsOf` last read, beside the document object they name. */
  private _headsRead: { readonly doc: LarDoc; readonly heads: readonly string[] } | null = null;

  /**
   * True where the document, read as of the heads `have`, holds every head in `named`: the named changes sit in
   * the causal past of `have`. A reader that landed this document's state at `have` (the wiki's landed ledger)
   * asks whether it landed the changes `named` too. A heads list this document never saw, or a document that
   * has not hydrated, answers false.
   */
  coversHeads(have: readonly string[], named: readonly string[]): boolean {
    try {
      const standing = this.handle.doc();
      // Both lists name changes this document holds; `have` covers `named` where no named change lies beyond
      // `have` (the changes since `have` are exactly the ones outside its causal past).
      if (!standing || !hasHeads(standing, have as string[]) || !hasHeads(standing, named as string[])) return false;
      const beyond = new Set(getChangesSince(standing, have as string[]).map((change) => decodeChange(change).hash));
      return named.every((head) => !beyond.has(head));
    } catch { return false; }
  }

  /**
   * True where the document holds every head in `named`: those changes reached this replica. A HELD HEAD STAYS HELD: a
   * document's history only grows, so a head the standing heads name, or one an earlier ask found held, answers at once;
   * only a head neither names asks `hasHeads`, which rebuilds whole changes in wasm.
   */
  holdsHeads(named: readonly string[]): boolean {
    try {
      const standing = this.handle.doc();
      if (!standing) return false;
      const current = this._headsOf(standing);
      const asked = named.filter((head) => !this._held.has(head) && !current.includes(head));
      if (asked.length === 0) return true;
      if (!hasHeads(standing, asked as string[])) return false;
      for (const head of asked) this._held.add(head);
      return true;
    } catch { return false; }
  }

  /** Heads an ask found held beyond the standing heads: the document's history only grows, so each stays held. */
  private readonly _held = new Set<string>();

  /** Hear each change the document takes, a sync merge included: a wait over `holdsHeads` looks again on each. */
  onDocumentMoved(listener: () => void): () => void {
    this.handle.on("change", listener);
    return () => { this.handle.off("change", listener as never); };
  }

  /** Resolves once every change this document took so far has reached the store's projections (`MemeProvider.quiet`). */
  deliveriesQuiet(): Promise<void> {
    return this.provider.quiet();
  }

  /** Attach the handle's causal snapshot to its state envelope when its API exposes heads. */
  private _headsForEnvelope(): readonly string[] | undefined {
    if (!this.handle.doc()) return undefined;
    if (typeof (this.handle as DocHandle<LarDoc> & { heads?: () => string[] }).heads !== "function") return undefined;
    return this.headsNow() ?? undefined;
  }

  /**
   * Current Automerge Heads for this bag's doc.
   * Returns null when the doc has not yet hydrated (DocHandle.doc() returns
   * undefined).
   */
  async getHeads(): Promise<readonly string[] | null> {
    return this.headsNow();
  }

  /** A put is a family of one: same skip-when-standing, same single change, same single fire. */
  async put(record: LarTiddlerRecord, origin: ChangeOrigin, options?: { bag?: string; base?: readonly string[]; message?: string }): Promise<void> {
    return this.writeFamily([record], [], origin, options);
  }

  /**
   * Write a meme family in one Automerge change: every put merges (or creates) its record and every
   * tombstone marks its title deleted inside the same Automerge change, so a peer receives the root,
   * its new children and its orphans' tombstones together or not at all. Records whose content
   * content already stands at the selected base are skipped; when nothing moves, no change is made.
   * A stale base uses `changeAt`, preserving concurrent field values as conflicts.
   */
  async writeFamily(
    puts:       readonly LarTiddlerRecord[],
    tombstones: readonly string[],
    origin:     ChangeOrigin,
    options?:   { bag?: string; base?: readonly string[]; retracts?: readonly string[]; bare?: boolean; guard?: () => void; message?: string },
  ): Promise<void> {
    // THE TITLE DOOR. Every durable title passes this write: a put, a family, a tombstone (a tombstone
    // against an absent title MINTS the key). A session-form URI never stands as one, so the whole family
    // refuses by name before any byte moves (`title-law.ts`).
    for (const record of puts) assertStorableTitle(record.tiddler.title);
    for (const title of tombstones) assertStorableTitle(title);
    this._refuseSealedUnopened();
    const requestedBase = options?.base;
    // THE FACE'S ACTOR SETTLES FIRST, ahead of every read: no await stands between the read of the doc and the change,
    // and a write that names no face awaits nothing here (the store notifies synchronously).
    const faceActor = origin?.face === undefined ? undefined : await this._faceActor(origin, requestedBase);
    const docNow = this.handle.doc();
    let currentHeads: readonly string[] | null = null;
    if (requestedBase !== undefined) {
      try {
        currentHeads = this.headsNow();
      } catch (error) {
        throw new Error("AutomergeDocStore.writeFamily: requested base cannot be honored because current heads are unreadable", { cause: error });
      }
    }
    if (requestedBase !== undefined) {
      if (!docNow || currentHeads === null) {
        throw new Error("AutomergeDocStore.writeFamily: requested base cannot be honored before document hydration");
      }
      if (!hasHeads(docNow, requestedBase as string[])) {
        throw new Error(`AutomergeDocStore.writeFamily: requested base contains heads outside this document history (${requestedBase.join(", ")})`);
      }
    }
    let current: LarDoc["tiddlers"] | undefined = docNow?.tiddlers;
    try {
      if (docNow && requestedBase) current = this._recordsAt(requestedBase, [...puts.map((record) => record.tiddler.title), ...tombstones, ...(options?.retracts ?? [])]);
    } catch (error) {
      throw new Error("AutomergeDocStore.writeFamily: requested base has no readable document view", { cause: error });
    }
    if (requestedBase !== undefined && !current) {
      throw new Error("AutomergeDocStore.writeFamily: requested base has no readable document view");
    }
    const moved = puts.filter((r) => {
      const existing = ownEntry(current, r.tiddler.title);
      return !(existing && contentEquals(existing, r));
    });
    // A BARE tombstone also moves a title that already reads deleted while its record still carries fields: it sheds them.
    const bare = options?.bare === true;
    const movedTombstones = tombstones.filter((title) => {
      const standing = ownEntry(current, title);
      return !_gone(standing) || (bare && _carriesBody(standing));
    });
    // A RETRACT drops the key (absent: the cascade falls through), inside the same change as the family's other members.
    const movedRetracts = (options?.retracts ?? []).filter((title) => ownEntry(current, title) !== undefined);
    if (moved.length === 0 && movedTombstones.length === 0 && movedRetracts.length === 0) { options?.guard?.(); return; }

    const based = requestedBase !== undefined && currentHeads !== null && !headsEqual(requestedBase, currentHeads);
    // A REMOVAL COUNTS AS A CHANGE. A based write removes, at its base, each field the hand's record no
    // longer carries. Automerge keeps a concurrent SET of that field and records no conflict, so the
    // removal would vanish without a word: note what this write removes, and after the change read which
    // of those fields still stand.
    const removing = new Map<string, { record: LarTiddlerRecord; fields: string[] }>();
    if (based) {
      for (const record of moved) {
        const atBaseRecord = ownEntry(current, record.tiddler.title) as { tiddler?: Record<string, unknown> } | undefined;
        if (!atBaseRecord?.tiddler || record.meta?.deleted === true) continue;
        const fields = Object.keys(atBaseRecord.tiddler).filter((key) => !hasOwnEntry(record.tiddler, key));
        if (fields.length > 0) removing.set(record.tiddler.title, { record, fields });
      }
    }
    // SURFACE FIRST, THEN WRITE. Where the standing document already holds a later value for a field this
    // write removes, the removal will not stand. The hand's record surfaces as a draft, and its readers
    // settle, BEFORE the change lands: a vessel that stops between the two keeps the draft, which holds
    // the hand's whole record. The read after the change stays as the second net.
    const surfaced = new Map<string, Set<string>>();
    for (const [title, { record, fields }] of removing) {
      const base = ownEntry(current, title) as { tiddler: Record<string, unknown> } | undefined;
      const now = ownEntry(docNow?.tiddlers, title) as { tiddler?: Record<string, unknown> } | undefined;
      if (!base || !now?.tiddler || _gone(ownEntry(docNow?.tiddlers, title))) continue;
      const met = fields.filter((field) => hasOwnEntry(now.tiddler, field) && !sameValue(field, ownEntry(now.tiddler, field), ownEntry(base.tiddler, field), plainValue(base.tiddler) as Record<string, unknown>));
      if (met.length === 0) continue;
      surfaced.set(title, new Set(met));
      origin?.fence?.look();
      await this._surfaceRemoval(title, record, met, origin, requestedBase);
    }
    // THE WRITE READS ITS OWN TITLES. A stale base forks the whole history only where a title this write touches moved
    // since that base; elsewhere the write lands plain at the current heads, under the writer's own actor. `changeAt`
    // mints an isolation actor per fork, and a document chunk reserves every op written since the base for each one
    // (the daemon working doc: 1,392 of 1,392 isolated writes touched no moved title). A moved title keeps the
    // `changeAt` road unchanged, so a concurrent field value still merges beside the hand's.
    const atBaseRoad = based && (surfaced.size > 0 || this._titlesMovedSince(requestedBase as string[], [
      ...moved.map((record) => record.tiddler.title), ...movedTombstones, ...movedRetracts,
    ]));
    const change = (doc: LarDoc) => {
      const tiddlers = doc.tiddlers as unknown as Record<string, MutableLarTiddlerRecord>;
      for (const record of moved) {
        const title = record.tiddler.title;
        // A page that left since the base takes the whole record: fields set inside the record a delete dropped would leave with it.
        const existing = based && !hasOwnEntry(docNow?.tiddlers, title) ? undefined : ownEntry(tiddlers, title);
        if (existing) {
          const seen = requestedBase === undefined ? undefined : ownEntry(current, title);
          const lowers = requestedBase === undefined || seen === undefined || _standing(current as LarDoc["tiddlers"] | undefined, title)?.meta?.deleted === true;
          if (lowers && record.meta?.deleted !== true) _lowerMarks(tiddlers, title);
          mergeRecord(existing, record, requestedBase !== undefined, lowers);
        } else tiddlers[title] = storedRecord({ tiddler: record.tiddler, ...(record.meta !== undefined ? { meta: record.meta } : {}) }) as unknown as MutableLarTiddlerRecord;
      }
      for (const title of movedTombstones) _markDeleted(tiddlers, title, bare);
      for (const title of movedRetracts) delete tiddlers[title];
    };
    let madeAt: readonly string[] | undefined;
    const mark = options?.message !== undefined ? { message: options.message } : undefined;
    origin?.fence?.look();
    options?.guard?.();
    try {
      if (faceActor !== undefined) {
        // A WORN FACE'S WRITE lands under the face's actor, a stale base at its base (the isolation form of that actor).
        const made = this._own(origin, () => changeUnderActor(this.handle, faceActor, change, atBaseRoad ? requestedBase : undefined, options?.message));
        if (atBaseRoad && made) madeAt = made;
      } else if (atBaseRoad) {
        const made = this._own(origin, () => this.handle.changeAt(encodeHeads(requestedBase as string[]), change, mark));
        if (made) madeAt = Object.freeze([...decodeHeads(made)]);
      } else this._own(origin, () => this.handle.change(change, mark));
    } catch (error) {
      if (requestedBase !== undefined) {
        throw new Error("AutomergeDocStore.writeFamily: requested base could not be applied", { cause: error });
      }
      throw error;
    }
    origin?.fence?.took([...moved.map((record) => record.tiddler.title), ...movedTombstones, ...movedRetracts]);
    const bag = this.bagId !== undefined ? { bag: this.bagId } : {};
    const heads = this._headsForEnvelope();
    // WHERE THIS WRITE STANDS. A plain write (a stale-base one whose titles held still included) sits on top of
    // everything the doc held, so its change IS the doc's heads. A based write sits beside whatever landed after its base: `changeAt` names its
    // change alone. The writer's next write of these titles builds on `writtenAt`, never on the merged
    // heads, so a run of writes from one hand never stands concurrent with itself and a remote edit it
    // has not seen stays concurrent with every one of them.
    const writtenAt = madeAt ?? heads;
    const envelope = { origin, ...bag, ...(heads !== undefined ? { heads } : {}), ...(writtenAt !== undefined ? { writtenAt } : {}) };
    // THE FAMILY FIRES AS ONE GRAIN: every envelope of this change reaches a shore together, so its landing
    // queue never hands a turn to the host between a root and its children.
    const tiddlersNow = this.handle.doc()?.tiddlers;
    const fired: LarTiddlerChange[] = [];
    for (const record of moved) {
      const standing = ownEntry(tiddlersNow, record.tiddler.title);
      fired.push({ title: record.tiddler.title, record: standing ? _freezeRecord(standing) : null, ...envelope });
    }
    for (const title of movedTombstones) {
      const standing = ownEntry(tiddlersNow, title);
      fired.push({ title, record: standing ? _freezeRecord(standing) : _tombstoneRecord(title), ...envelope });
    }
    for (const title of movedRetracts) fired.push({ title, record: null, ...envelope });
    this.provider.fireFamily(fired);
    // A delete made before its hand heard newer words takes the page, and those words stand as a draft, as one from another device does.
    if (atBaseRoad && movedRetracts.length > 0) this._surfaceUnseen(movedRetracts, docNow);
    for (const [title, { record, fields }] of removing) {
      const standing = ownEntry(tiddlersNow, title);
      if (!standing || _gone(standing)) continue;
      const kept = fields.filter((field) => plainField(standing, field) !== undefined && !surfaced.get(title)?.has(field));
      if (kept.length > 0) await this._surfaceRemoval(title, record, kept, origin, madeAt);
    }
  }

  /**
   * A hand removed fields a concurrent writer set. The merged record keeps the concurrent values (the
   * store decides nothing); the hand's record, WITHOUT those fields, surfaces as one attributed draft in
   * the parallel-draft shape, so a reader keeps it beside the live record until a person settles it. The
   * answer settles once every reader has settled.
   * `lar-conflict-removed` names the fields the hand removed; none of them reads live.
   */
  private async _surfaceRemoval(title: string, record: LarTiddlerRecord, fields: readonly string[], origin: ChangeOrigin, madeAt: readonly string[] | undefined): Promise<void> {
    // Every form surfaces here, members too: a removed key drops a concurrent writer's splice into it, so the loss names an act.
    if (this._draftListeners.size === 0) return;
    const by = origin.kind === "tw-local" ? origin.instanceId : origin.kind;
    const modifier = (record.tiddler as Record<string, unknown>)["modifier"];
    const who = typeof modifier === "string" && modifier !== "" ? modifier : by;
    const draft: LarTiddlerRecord = Object.freeze({
      tiddler: Object.freeze({
        ...(plainValue(record.tiddler) as Record<string, unknown>),
        title: parallelDraftTitle(title, who),
        "draft.of": title,
        "draft.title": title,
        "lar-conflict-actor": by,
        "lar-conflict-ops": (madeAt ?? []).join(" "),
        "lar-conflict-fields": fields.join(" "),
        "lar-conflict-live": "",
        "lar-conflict-removed": fields.join(" "),
      }),
    });
    const change: ParallelDraftsChange = { title, bag: this.bagId, drafts: [draft] };
    // A reader's own failure stays its own (it raises its unkept-draft alert); the write goes on.
    await Promise.all([...this._draftListeners].map(async (fn) => {
      try { await fn(change); } catch (error) { console.warn(`[AutomergeDocStore] a parallel-drafts reader failed for "${title}": ${String(error)}`); }
    }));
  }

  /** A tombstone is a family of one: one change marking the title deleted, one tombstone fire. */
  async tombstone(title: string, origin: ChangeOrigin, options?: LarTombstoneOptions): Promise<void> {
    return this.writeFamily([], [title], origin, options);
  }

  /** HARD-remove: delete the key so `get` returns null (ABSENT — falls through
   *  the cascade), never a kāpae tombstone. The MOVE/promotion source retract. */
  async remove(title: string, origin: ChangeOrigin, options?: LarRemoveOptions): Promise<void> {
    this._refuseSealedUnopened();
    let removed = true;
    const faceActor = origin?.face === undefined ? undefined : await this._faceActor(origin, undefined);
    const removal = (doc: LarDoc) => {
      const tiddlers = doc.tiddlers as unknown as Record<string, MutableLarTiddlerRecord>;
      // THE TEST AND THE REMOVAL SHARE ONE CHANGE: no write lands between them.
      // A title holding a concurrent value the live one hides (a parallel draft, field or whole record) stays: removing
      // it would retract that value unlanded. A field conflict settles at the field's next write; a whole-record conflict
      // waits for an explicit resolution, since an ordinary edit is no consent to drop the other hand's record.
      if (options?.only && (!holdsOnly(ownEntry(tiddlers, title) as unknown as LarTiddlerRecord | undefined, options.only)
        || this.parallelDrafts(title).length > 0)) { removed = false; return; }
      delete tiddlers[title];
    };
    const held = ownEntry(this.handle.doc()?.tiddlers, title) !== undefined;
    origin?.fence?.look();
    this._own(origin, () => faceActor !== undefined ? changeUnderActor(this.handle, faceActor, removal) : this.handle.change(removal));
    if (!removed) return;
    if (held) origin?.fence?.took([title]);
    // Fire record:null — absence; the adaptor's cross-bag resolution surfaces
    // whatever lower-bag copy now resolves beneath (vs a kāpae stop).
    const heads = this._headsForEnvelope();
    this.provider.fireImmediate({ title, record: null, origin, ...(this.bagId !== undefined ? { bag: this.bagId } : {}), ...(heads !== undefined ? { heads } : {}) });
  }

  subscribe(fn: (change: LarTiddlerChange) => void): () => void {
    return this.provider.addProjection({ onUriChanged: fn });
  }

}

/**
 * THE ONE OP TEST: does a decoded op land under one of `keys` (titles) of the document? On the `tiddlers` map at the title's key, or on an
 * object the title's record holds (`held`, from `_heldObjects`); an op on `_root` counts only where it writes `tiddlers` itself. Every
 * reader of "did this change touch this title" asks here, so no second spelling of it stands.
 */
function opLandsUnderTitles(op: { readonly obj: string; readonly key?: unknown }, tiddlersId: string | null | undefined, keys: ReadonlySet<string>, held: ReadonlySet<string>): boolean {
  return op.obj === "_root" ? op.key === "tiddlers" : op.obj === tiddlersId ? keys.has(op.key as string) : held.has(op.obj);
}

/** A record's words, as two sides compare them: every field in the VM's form, the stamps aside. */
function _wordsOf(record: LarTiddlerRecord): string {
  const fields = plainValue(record.tiddler) as Record<string, unknown>;
  return canonicalJson(Object.fromEntries(Object.entries(fields).filter(([key]) => !STAMP_FIELDS.has(key)).map(([key, value]) => [key, compareValue(key, value, fields)])));
}

/** Every object id `obj` holds, itself included: its maps and lists, and the text object behind each string field. */
function _heldObjects(obj: object, into: Set<string>): void {
  const id = getObjectId(obj);
  if (!id) return;
  into.add(id);
  const list = Array.isArray(obj);
  for (const key of Object.keys(obj)) {
    const child = getObjectId(obj, list ? Number(key) : key);
    if (!child) continue;
    into.add(child);
    const value = (obj as Record<string, unknown>)[key];
    if (value !== null && typeof value === "object" && getObjectId(value)) _heldObjects(value, into);
  }
}
