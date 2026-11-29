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
import { decodeChange, getChangesSince, hasHeads } from "@automerge/automerge";
import type { LarTiddlerRecord, LarTiddlerStore, LarTiddlerChange, ChangeOrigin, LarRemoveOptions, LarTombstoneOptions } from "./tiddler-store.js";
import { holdsOnly } from "./tiddler-store.js";
import type { MemeProjection } from "./meme-provider.js";
import { MemeProvider } from "./meme-provider.js";
import type { LarDoc } from "./base-doc.js";
import { parallelDraftTitle, readParallelDrafts, readsParallelDrafts, type ParallelDraftsChange } from "./parallel-drafts.js";
import { mergesAsRegister } from "./face-story.js";
import { headsEqual } from "./wiki-recipe.js";
import { plainField, plainRecord, plainValue, storedDeleted, type StoredLarRecord, ownEntry, hasOwnEntry, isPrototypeKey } from "./stored-value.js";
import { storedRecord, storedValue, PROTOTYPE_KEY_CODE } from "./stored-record.js";
import { mergeGrainOf, spliceMembers, type MemberList } from "./merge-grain.js";
import { compareValue, formOf, parseTitleList, vmValue } from "./field-form.js";
import { VerbRefusal } from "./verb-refusal.js";
import { changeUnderActor, type WireIdentity } from "./wire-identity.js";

/** The door a store writes a worn face's change through: the actor that face derives for a document in this composition. */
export type FaceActorDoor = Pick<WireIdentity, "actor">;

/** A write naming a face the store cannot write as (it holds no actor door): it refuses, and lands nothing. */
export const WORN_FACE_UNWRITABLE = "worn-face-unwritable";
/** A stale-base write naming a face the store cannot write as at its base: it refuses, never landing under the engine's actor. */
export const STALE_BASE_UNDER_WORN_FACE = "stale-base-under-worn-face";

type MutableLarTiddlerRecord = {
  tiddler: Record<string, unknown> & { title: string };
  meta?: Record<string, unknown> & { deleted?: boolean };
};

/** JSON with every map's keys sorted — the doc hands its maps back key-sorted, a caller's record
 *  arrives in authoring order, and the two spell one content. */
function _canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v);
}

/**
 * A value as content compares it, in the VM's form (`field-form.ts`, TW5's `isEqual`): an instant by its time whether it
 * arrives as TW5's string or a `Date`, a members field by its list, an immutable scalar as its string. `name` names the
 * record field (undefined for a `meta` key, compared as it stands).
 */
function _contentOf(name: string | undefined, value: unknown): unknown {
  const plain = plainValue(value);
  return name === undefined ? plain : compareValue(name, plain);
}

function _contentValue(record: StoredLarRecord): unknown {
  const raw = record as { tiddler: Record<string, unknown>; meta?: { deleted?: unknown } };
  const tiddler = Object.fromEntries(Object.entries(raw.tiddler)
    .filter(([key]) => key !== "$origin-bag")
    .map(([key, value]) => [key, _contentOf(key, value)]));
  return { tiddler, deleted: raw.meta?.deleted === true };
}

function _contentEquals(cur: StoredLarRecord, rec: LarTiddlerRecord): boolean {
  return _canonicalJson(_contentValue(cur)) === _canonicalJson(_contentValue(rec));
}

/** Same value in the doc's medium: the stored side unwraps first, a list or map compares by its JSON form. */
function _sameValue(name: string | undefined, stored: unknown, next: unknown): boolean {
  const current = _contentOf(name, stored);
  const wanted = _contentOf(name, next);
  if (current === wanted) return true;
  if (current === null || wanted === null || typeof current !== "object" || typeof wanted !== "object") return false;
  return _canonicalJson(current) === _canonicalJson(wanted);
}

/**
 * Merge a record into the doc's copy field by field. A field whose value did not move is left
 * unassigned: an assignment supersedes every concurrent op on that key, so re-sending the live value
 * would erase a concurrent value this writer never saw. Every assigned string rests as an immutable
 * scalar (`stored-value.ts`). A MEMBERS-grain list (`merge-grain.ts`) takes no assignment at all: it
 * edits in place, member by member.
 */
function _mergeRecord(target: MutableLarTiddlerRecord, record: LarTiddlerRecord): void {
  const nextMeta = record.meta ?? {};
  // A `__proto__` KEY REFUSES BY NAME, before the merge touches the document: a parsed
  // record's own `__proto__` field or meta key would reach the change proxy, where automerge 3.5.0 throws a
  // bare RangeError (blind security read B2). KEEP: a live hostile form.
  for (const [where, map] of [["field", record.tiddler], ["meta key", nextMeta]] as const) {
    for (const key of Object.keys(map)) {
      if (isPrototypeKey(key)) {
        throw new VerbRefusal(PROTOTYPE_KEY_CODE, `${PROTOTYPE_KEY_CODE}: a record's ${where} \`${key}\` rewires the prototype chain, never names an entry — the write refuses`);
      }
    }
  }
  const t = target.tiddler;
  for (const key of Object.keys(t)) {
    if (key !== "$origin-bag" && !hasOwnEntry(record.tiddler, key)) delete t[key];
  }
  for (const [key, raw] of Object.entries(record.tiddler)) {
    if (hasOwnEntry(t, key) && _sameValue(key, t[key], raw)) continue;
    // MEMBERS grain (`merge-grain.ts`): edit the stored list in place, so a concurrent writer's members stand beside these.
    // TW5 and the doors hand a list as its string (`[[Note 03]] Handover`); the members rest as a list either way.
    const members = mergeGrainOf(String(record.tiddler.title), key) === "members" ? parseTitleList(raw) : null;
    const stored = hasOwnEntry(t, key) ? t[key] : undefined;
    if (members !== null && Array.isArray(stored)) { spliceMembers(stored as unknown as MemberList, members.map(String), plainValue, storedValue); continue; }
    // INSTANT form (`field-form.ts`): a stamp rests as an Automerge timestamp, whatever form the hand sent.
    t[key] = storedValue(members !== null ? [...members] : formOf(record.tiddler, key) === "instant" ? vmValue(key, raw) : raw);
  }

  if (!target.meta) target.meta = {};
  const m = target.meta;
  for (const [key, value] of Object.entries(nextMeta)) {
    if (key === "deleted" || value === undefined) continue;
    if (hasOwnEntry(m, key) && _sameValue(undefined, m[key], value)) continue;
    m[key] = storedValue(value);
  }
  const deleted = nextMeta.deleted === true;
  if (m.deleted !== deleted) m.deleted = deleted;
  if (Object.keys(m).length === 0) delete target.meta;
}

/** A created record's MEMBERS-grain fields (`merge-grain.ts`) rest as lists from their first write, whatever form the hand sent. */
function _membersForm(fields: LarTiddlerRecord["tiddler"]): LarTiddlerRecord["tiddler"] {
  const title = String(fields.title);
  let out: Record<string, unknown> | null = null;
  for (const [key, raw] of Object.entries(fields)) {
    const members = mergeGrainOf(title, key) === "members" ? parseTitleList(raw) : null;
    if (members !== null && !Array.isArray(raw)) (out ??= { ...fields })[key] = [...members];
  }
  return (out ?? fields) as LarTiddlerRecord["tiddler"];
}

/** A stored record as every reader past this shore holds it: frozen, every value unwrapped. */
const _freezeRecord = plainRecord;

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
      (title) => { const raw = ownEntry(handle.doc()?.tiddlers, title); return raw ? plainRecord(raw) : null; },
      () => this.bagId,
      () => this._headsForEnvelope() ?? null,
    );

    const remoteOrigin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: bagId ?? "automerge" };
    this._onChange = ({ patches }) => {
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
      this._surfaceConflicts(remapped);
    };
    handle.on("change", this._onChange);
  }

  /** The handle's change listener this store holds. */
  private readonly _onChange: (payload: { patches?: readonly { path: unknown }[] }) => void;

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
    return readParallelDrafts(this.handle.doc()?.tiddlers, title);
  }

  /** Listen for a change that leaves concurrent values on a record. Returns the unsubscribe. */
  onParallelDrafts(fn: (change: ParallelDraftsChange) => void | Promise<void>): () => void {
    this._draftListeners.add(fn);
    return () => { this._draftListeners.delete(fn); };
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

  async listVisible(): Promise<string[]> {
    const tiddlers = this.handle.doc()?.tiddlers;
    if (!tiddlers) return [];
    const titles: string[] = [];
    for (const raw of Object.values(tiddlers)) {
      if (!raw || storedDeleted(raw)) continue;
      const title = plainField(raw, "title");
      if (typeof title === "string" && title && !title.startsWith("$:/temp/")) titles.push(title);
    }
    return titles;
  }

  /** The titles this bag holds as tombstones: what a residency move that carries a tombstone reads. */
  listTombstoned(): string[] {
    const tiddlers = this.handle.doc()?.tiddlers;
    if (!tiddlers) return [];
    return Object.entries(tiddlers).filter(([, r]) => r && storedDeleted(r)).map(([title]) => title);
  }

  async get(title: string): Promise<LarTiddlerRecord | null> {
    const raw = ownEntry(this.handle.doc()?.tiddlers, title);
    return raw ? _freezeRecord(raw) : null;
  }

  /**
   * The standing document's record for `title` (a tombstone included) with the document's heads, read in
   * one synchronous stretch. A document that holds no entry for the title, or has not hydrated, answers
   * `{ record: null }` and reads no heads: absence costs one map lookup.
   */
  readNow(title: string): { record: LarTiddlerRecord | null; heads?: readonly string[] } {
    const raw = ownEntry(this.handle.doc()?.tiddlers, title);
    if (!raw) return { record: null };
    return { record: _freezeRecord(raw), heads: Object.freeze([...decodeHeads(this.handle.heads())]) };
  }

  /** Read one record, synchronously, as the document stood at the supplied heads. */
  getAt(title: string, heads: readonly string[]): LarTiddlerRecord | null {
    const raw = ownEntry(this._docAt(heads)?.tiddlers, title);
    return raw ? _freezeRecord(raw) : null;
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
    if (headsEqual(heads, decodeHeads(this.handle.heads()))) return standing;
    return this.handle.view(encodeHeads(heads as string[])).doc();
  }

  /** Synchronous current heads, in the raw hexadecimal form returned by getHeads(). */
  headsNow(): readonly string[] | null {
    if (!this.handle.doc()) return null;
    return Object.freeze([...decodeHeads(this.handle.heads())]);
  }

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

  /** True where the document holds every head in `named`: those changes reached this replica. */
  holdsHeads(named: readonly string[]): boolean {
    try {
      const standing = this.handle.doc();
      return !!standing && hasHeads(standing, named as string[]);
    } catch { return false; }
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
  async put(record: LarTiddlerRecord, origin: ChangeOrigin, options?: { bag?: string; base?: readonly string[] }): Promise<void> {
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
    options?:   { bag?: string; base?: readonly string[]; retracts?: readonly string[]; bare?: boolean },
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
    let atBase: LarDoc | undefined = docNow;
    try {
      if (docNow && requestedBase) atBase = this._docAt(requestedBase);
    } catch (error) {
      throw new Error("AutomergeDocStore.writeFamily: requested base has no readable document view", { cause: error });
    }
    if (requestedBase !== undefined && !atBase) {
      throw new Error("AutomergeDocStore.writeFamily: requested base has no readable document view");
    }
    const current = atBase?.tiddlers;
    const moved = puts.filter((r) => {
      const existing = ownEntry(current, r.tiddler.title);
      return !(existing && _contentEquals(existing, r));
    });
    // A BARE tombstone also moves a title that already reads deleted while its record still carries fields: it sheds them.
    const bare = options?.bare === true;
    const movedTombstones = tombstones.filter((title) => {
      const standing = ownEntry(current, title);
      return !storedDeleted(standing) || (bare && _carriesBody(standing));
    });
    // A RETRACT drops the key (absent: the cascade falls through), inside the same change as the family's other members.
    const movedRetracts = (options?.retracts ?? []).filter((title) => ownEntry(current, title) !== undefined);
    if (moved.length === 0 && movedTombstones.length === 0 && movedRetracts.length === 0) return;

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
        const fields = Object.keys(atBaseRecord.tiddler).filter((key) => key !== "$origin-bag" && !hasOwnEntry(record.tiddler, key));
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
      if (!base || !now?.tiddler || storedDeleted(ownEntry(docNow?.tiddlers, title))) continue;
      const met = fields.filter((field) => hasOwnEntry(now.tiddler, field) && !_sameValue(field, ownEntry(now.tiddler, field), ownEntry(base.tiddler, field)));
      if (met.length === 0) continue;
      surfaced.set(title, new Set(met));
      await this._surfaceRemoval(title, record, met, origin, requestedBase);
    }
    const change = (doc: LarDoc) => {
      const tiddlers = doc.tiddlers as unknown as Record<string, MutableLarTiddlerRecord>;
      for (const record of moved) {
        const title = record.tiddler.title;
        const existing = ownEntry(tiddlers, title);
        if (existing) _mergeRecord(existing, record);
        else {
          // A based create states its liveness, so a concurrent delete of the title reads as a conflict.
          const meta = based ? { ...(record.meta ?? {}), deleted: record.meta?.deleted === true } : record.meta;
          tiddlers[title] = storedRecord({ tiddler: _membersForm(record.tiddler), ...(meta !== undefined ? { meta } : {}) }) as unknown as MutableLarTiddlerRecord;
        }
      }
      for (const title of movedTombstones) _markDeleted(tiddlers, title, bare);
      for (const title of movedRetracts) delete tiddlers[title];
    };
    let madeAt: readonly string[] | undefined;
    try {
      if (faceActor !== undefined) {
        // A WORN FACE'S WRITE lands under the face's actor, a stale base at its base (the isolation form of that actor).
        const made = this._own(origin, () => changeUnderActor(this.handle, faceActor, change, based ? requestedBase : undefined));
        if (based && made) madeAt = made;
      } else if (based) {
        const made = this._own(origin, () => this.handle.changeAt(encodeHeads(requestedBase as string[]), change));
        if (made) madeAt = Object.freeze([...decodeHeads(made)]);
      } else this._own(origin, () => this.handle.change(change));
    } catch (error) {
      if (requestedBase !== undefined) {
        throw new Error("AutomergeDocStore.writeFamily: requested base could not be applied", { cause: error });
      }
      throw error;
    }
    const bag = this.bagId !== undefined ? { bag: this.bagId } : {};
    const heads = this._headsForEnvelope();
    // WHERE THIS WRITE STANDS. A plain write sits on top of everything the doc held, so its change IS
    // the doc's heads. A based write sits beside whatever landed after its base: `changeAt` names its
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
    for (const [title, { record, fields }] of removing) {
      const standing = ownEntry(tiddlersNow, title);
      if (!standing || storedDeleted(standing)) continue;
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
    if (this._draftListeners.size === 0 || mergesAsRegister(title)) return;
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
    this._own(origin, () => faceActor !== undefined ? changeUnderActor(this.handle, faceActor, removal) : this.handle.change(removal));
    if (!removed) return;
    // Fire record:null — absence; the adaptor's cross-bag resolution surfaces
    // whatever lower-bag copy now resolves beneath (vs a kāpae stop).
    const heads = this._headsForEnvelope();
    this.provider.fireImmediate({ title, record: null, origin, ...(this.bagId !== undefined ? { bag: this.bagId } : {}), ...(heads !== undefined ? { heads } : {}) });
  }

  subscribe(fn: (change: LarTiddlerChange) => void): () => void {
    return this.provider.addProjection({ onUriChanged: fn });
  }

}
