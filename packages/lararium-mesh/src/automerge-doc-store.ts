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
import { decodeChange, diff, getBackend, getConflicts, getChangesMetaSince, getChangesSince, getHeads, getObjectId, hasHeads, isAutomerge } from "@automerge/automerge";
import type { LarTiddlerRecord, LarTiddlerStore, LarTiddlerChange, ChangeOrigin, LarRemoveOptions, LarTombstoneOptions, EditedSince } from "./tiddler-store.js";
import { holdsOnly } from "./tiddler-store.js";
import type { MemeProjection } from "./meme-provider.js";
import { MemeProvider } from "./meme-provider.js";
import type { LarDoc } from "./base-doc.js";
import { unseenDraftTitle, untouchedCopy, conflictWords, pageMeant, readParallelDrafts, readsParallelDrafts, readsRestsBeneath, type RestsBeneath, wordsOf, type ParallelDraftsChange } from "./parallel-drafts.js";
import { headsEqual } from "./wiki-recipe.js";
import { plainField, plainRecord, plainRecordOrNull, plainValue, storedDeleted, type StoredLarRecord, ownEntry, hasOwnEntry } from "./stored-value.js";
import { storedRecord } from "./stored-record.js";
import { contentEquals, mergeRecord, restingMeta, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";
import { foldInto, foldsOwed } from "./automerge-doc-store/fold.js";
import { joinsOwed } from "./automerge-doc-store/made-apart.js";
import { isContainer } from "./field-form.js";
import { besideSince, lostInHistory, lostLate, lostSince, recordAt, valuesEver, type UnseenWords } from "./automerge-doc-store/unseen.js";
import { bornMerge } from "./automerge-doc-store/born.js";
import { landOn } from "./land-on.js";
import { restOwed } from "./repo-mending.js";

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
    // A draft leaves with its fork point: the next draft under this title begins from its own page.
    if (hasOwnEntry(existing.meta, "fork")) delete existing.meta["fork"];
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
 * blank, an unsynced plane's own handle). A store over one reads `unknown()` until it is released.
 */
const STAND_INS = new WeakSet<object>();
/** Mark a handle as standing in for an unread document. */
export function markStandIn(handle: DocHandle<unknown>): void { STAND_INS.add(handle); }
/** The document's history landed in the handle: it now reads what the document holds. */
export function releaseStandIn(handle: DocHandle<unknown>): void { STAND_INS.delete(handle); }
/** Whether a handle still stands in for a document it has not read. */
export function standsIn(handle: DocHandle<unknown>): boolean { return STAND_INS.has(handle); }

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
  private readonly _beneathListeners = new Set<(change: RestsBeneath) => void>();
  constructor(handle: DocHandle<LarDoc>, bagId?: string) {
    this.handle  = handle;
    this.bagId   = bagId;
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
      void this._foldContainers(remapped);
      this._surfaceConflicts(remapped);
      // A delete lands at the heads its hand read, this store's own too, so the history says what it never saw.
      if (patchInfo?.before) this._surfaceUnseen(remapped.flatMap((p) => p.path.length === 1 || (p.path[1] === "meta" && (p.path.length === 2 || p.path[2] === "deleted")) || _writtenAnew(p.path, patchInfo.before!) ? [String(p.path[0])] : []), patchInfo.before);
    };
    handle.on("change", this._onChange);
    // AN EDIT THAT REACHES A PAGE ALREADY GONE moves nothing a reader sees, so no `change` names it: the heads alone say it came.
    this._onHeads = () => {
      const doc = this._historied(), before = this._heardHeads;
      this._heardHeads = doc ? getHeads(doc) : [];
      this._raised = new Set();
      if (doc && this._applying === undefined && this._draftListeners.size + this._beneathListeners.size > 0) this._raiseUnseen(lostLate(doc, before, _wordsOf));
      if (doc && this._applying === undefined && this._draftListeners.size > 0) this._surfaceDrafts(this._raised = besideSince(doc, before));
    };
    const standing = this._historied();
    if (standing) this._heardHeads = getHeads(standing);
    handle.on("heads-changed", this._onHeads);
  }

  /** The document, where it holds a history of its own. A VIEW JOINED OF TWO DOCUMENTS (the catalog, `catalog-view`) holds none: each half
   *  keeps its own, so this store raises no lost words over it. */
  private _historied(): LarDoc | null {
    const doc = this.handle.doc();
    return doc && isAutomerge(doc) ? doc : null;
  }
  private readonly _onHeads: () => void;
  /** The pages whose waiting versions the arriving heads just raised: the patches that follow raise the others. */
  private _raised: ReadonlySet<string> = new Set();
  /** The heads this store last heard the document at. */
  private _heardHeads: readonly string[] = [];

  /** The handle's change listener this store holds. */
  private readonly _onChange: (payload: { patches?: readonly { path: unknown }[]; patchInfo?: { readonly before?: LarDoc } }) => void;

  /** Stop hearing the handle: a layer that leaves the cascade (a remount over the same handle) drops its listener. */
  dispose(): void { this.handle.off("change", this._onChange as never); this.handle.off("heads-changed", this._onHeads as never); }

  private _own<T>(origin: ChangeOrigin, apply: () => T): T {
    const held = this._applying;
    this._applying = origin;
    try { return apply(); } finally { this._applying = held; }
  }

  /** Every concurrent operation value on `title`, grouped across distinct fields by writer
   *  operation identity (`parallel-drafts.ts`). Empty when the record carries no conflict. Reads only. */
  /** The document this store stands on. */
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

  /** Listen for words that rest beneath a mark whose hand never saw them. Returns the unsubscribe. */
  onRestsBeneath(fn: (change: RestsBeneath) => void): () => void {
    this._beneathListeners.add(fn);
    return () => { this._beneathListeners.delete(fn); };
  }

  /**
   * THE CONTAINER FOLD (`automerge-doc-store/fold.ts`): a patch that touches a members or structure field may have left two
   * containers on one key (two vessels each created it at once). The store folds the losing container's items into the
   * winner in its own change, and what a record made apart alone says into the one that shows (`made-apart.ts`). The fold owes nothing the second time (idempotent by intent), so it raises no draft. A
   * read-only handle folds nothing and says so.
   */
  private _folding = false;
  private async _foldContainers(patches: ReadonlyArray<{ path: unknown[] }>): Promise<void> {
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
    const folds: Promise<void>[] = [];
    for (const [title, only] of wanted) {
      const fields = ownEntry(ownEntry(this.handle.doc()?.tiddlers, title) as { tiddler?: Record<string, unknown> } | undefined, "tiddler") as Record<string, unknown> | undefined;
      if (!fields) continue;
      const owed = [...foldsOwed(this.handle.doc(), title, fields, only ?? undefined), ...joinsOwed(this.handle.doc(), title)];
      if (owed.length === 0) continue;
      this._folding = true;
      // The change and its events run inside this call; a fold starts off a change event, so no writer holds its promise.
      folds.push(landOn(this.handle, (doc: LarDoc) => {
        const standing = ownEntry(ownEntry(doc.tiddlers as unknown as Record<string, { tiddler?: Record<string, unknown> }>, title), "tiddler");
        if (standing) foldInto(standing, owed);
      }).catch((error: unknown) => { console.warn(`[AutomergeDocStore] the container fold of "${title}" landed nothing: ${String(error)}`); }));
      this._folding = false;
    }
    await Promise.all(folds);
  }

  /** A patch Automerge marks as a conflict (`action: "conflict"`, or a put carrying `conflict: true`)
   *  names a record where a concurrent value just landed — read its drafts and raise them. */
  private _surfaceConflicts(patches: ReadonlyArray<{ action?: unknown; path: unknown[]; conflict?: unknown }>): void {
    if (this._draftListeners.size === 0) return;
    const titles = new Set<string>();
    for (const p of patches) {
      if (p.action !== "conflict" && p.conflict !== true) continue;
      const title = p.path[0];
      if (typeof title === "string" && !this._raised.has(title)) titles.add(title);
    }
    this._surfaceDrafts(titles);
  }

  /** Raise the concurrent values standing on each of `titles`. */
  private _surfaceDrafts(titles: Iterable<string>): void {
    for (const title of titles) {
      const drafts = this.parallelDrafts(title);
      if (drafts.length === 0) continue;
      const change: ParallelDraftsChange = { title, bag: this.bagId, drafts };
      for (const fn of this._draftListeners) void fn(change);
    }
  }

  /**
   * WORDS A DELETE NEVER SAW COME BACK AS A DRAFT, and the delete stands. The document's history alone judges them
   * (`automerge-doc-store/unseen.ts`); `before`, the document ahead of the arriving change, only names which held pages left with it.
   */
  private _surfaceUnseen(titles: readonly string[], before: LarDoc): void {
    const after = this._historied();
    if (this._draftListeners.size + this._beneathListeners.size === 0 || !after) return;
    const left = new Set(titles.filter((title) => hasOwnEntry(before.tiddlers, title)));
    if (left.size > 0) this._raiseUnseen(lostSince(after, getHeads(before), left, _wordsOf));
  }

  /**
   * One draft per page a delete took. Its title and its `lar-conflict-words` name the page's own object and the words, never the delete:
   * a second delete that arrives later finds the same draft, and a page made anew takes a draft of its own.
   */
  private _raiseUnseen(lost: readonly UnseenWords[]): void {
    for (const { title, page, record, actor, marked, earlier } of lost) {
      const fields = plainRecord(record as unknown as StoredLarRecord).tiddler as Record<string, unknown>;
      const words = conflictWords([page], fields);
      // A MARK MAKES NO DRAFT: the words rest beneath it, and whoever listens says so.
      if (marked) { for (const fn of this._beneathListeners) fn({ title, bag: this.bagId, words }); continue; }
      const draft = Object.freeze({ tiddler: Object.freeze({
        ...fields,
        ...pageMeant(title, fields),
        title: unseenTitle(title, fields, words),
        "lar-conflict-actor": actor,
        "lar-conflict-ops": page,
        "lar-conflict-fields": "*",
        "lar-conflict-live": "",
        "lar-conflict-words": words,
      }) }) as LarTiddlerRecord;
      for (const fn of this._draftListeners) void fn({ title, bag: this.bagId, drafts: [draft],
        earlier: () => earlier().map((read) => conflictWords([page], plainRecord(read as unknown as StoredLarRecord).tiddler as Record<string, unknown>)) });
    }
  }

  /**
   * EVERYTHING THIS DOCUMENT'S HISTORY LOST, for a wiki that opens: a change may have arrived while no store stood over the document, or
   * while no reader listened. The history answers alike at each opening; the layer that takes the drafts remembers which words stood there once
   * (`everHeldWords`), so a reader that asks it takes each draft one time.
   */
  surfaceLost(): void {
    const doc = this.handle.doc();
    if (this._draftListeners.size + this._beneathListeners.size === 0 || !doc) return;
    const { unseen, apart } = lostInHistory(doc, _wordsOf);
    // A copy that still says the words it keeps needs no copy of its own; words a person typed into a draft, a kept copy too, come back.
    const copy = (tiddler: unknown): boolean => tiddler !== undefined && untouchedCopy(tiddler as Record<string, unknown>);
    this._raiseUnseen(unseen.filter(({ record }) => !copy(plainRecord(record as unknown as StoredLarRecord).tiddler)));
    this._surfaceDrafts(apart.filter((title) => { const held = ownEntry(doc.tiddlers, title); return !held || !copy(plainRecord(held).tiddler); }));
  }

  /** Register a projection. One that reads surfaced drafts (`ParallelDraftsReader`) hears this store's
   *  surfacings too, under the same unsubscribe. */
  addProjection(p: MemeProjection): () => void {
    const off = this.provider.addProjection(p);
    const offs = [off, ...(readsParallelDrafts(p) ? [this.onParallelDrafts((change) => p.onParallelDrafts(change))] : []), ...(readsRestsBeneath(p) ? [this.onRestsBeneath((change) => p.onRestsBeneath(change))] : [])];
    return () => { for (const leave of offs) leave(); };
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
      records[title] = recordAt(standing, id, at);
    }
    return records as LarDoc["tiddlers"];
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
   * WHAT WORDS A MEME OR TIDDLER TOOK SINCE `base`, AND WHOSE: the standing record's modifier (else "another hand"), null where its words read
   * as they did. A delete that read an older version asks here, ahead of its landing, which draft will hold the words it never read
   * (`_raiseUnseen` gives it that name).
   */
  editedSince(title: string, base: readonly string[]): EditedSince | null {
    const doc = this.handle.doc();
    if (!doc || !this._titlesMovedSince(base as string[], [title])) return null;
    const backend = getBackend(doc), tiddlers = getObjectId(doc.tiddlers)!, held = ownEntry(doc.tiddlers, title), now = backend.getWithType(tiddlers, title);
    if (!held || now?.[0] !== "map") return null;
    const page = String(now[1]), fields = plainRecord(held).tiddler as Record<string, unknown>;
    const modifier = fields["modifier"], by = typeof modifier === "string" && modifier !== "" ? modifier : "another hand";
    if (!backend.getAll(tiddlers, title, base as string[]).some(([, stood]) => stood === page)) return { by, draft: null, anew: true };
    if (_wordsOf(recordAt(doc, page, base)) === _wordsOf(held as unknown as LarTiddlerRecord)) return null;
    const words = conflictWords([page], fields);
    return { by, draft: this.everHeldWords(words) ? null : unseenTitle(title, fields, words) };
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

  /**
   * True where a draft of these words (`lar-conflict-words`) ever stood in this document, whether it stands now or a hand closed it. The
   * first ask decodes the whole history and each later one what came since.
   */
  everHeldWords(words: string): boolean {
    const standing = this.handle.doc();
    if (!standing) return false;
    if (!headsEqual(this._wordsHeld.heads, this._headsOf(standing))) {
      const { values, heads } = valuesEver(standing, "lar-conflict-words", this._wordsHeld.heads);
      this._wordsHeld = { heads, words: new Set([...this._wordsHeld.words, ...values]) };
    }
    return this._wordsHeld.words.has(words);
  }
  private _wordsHeld: { readonly heads: readonly string[]; readonly words: ReadonlySet<string> } = { heads: [], words: new Set() };

  /** True where a change of this document carries `message`: the change metadata names every message with no op decoded. */
  async carriesMessage(message: string): Promise<boolean> {
    return this._changeSaying(message) !== undefined;
  }

  /** The first change of this document that carries `message`. The first ask walks the whole history, each later one what came since. */
  private _changeSaying(message: string): string | undefined {
    const standing = this.handle.doc();
    if (!standing) return undefined;
    const heads = this._headsOf(standing);
    if (!headsEqual(this._saidBy.heads, heads)) {
      for (const meta of getChangesMetaSince(standing, [...this._saidBy.heads])) if (meta.message && !this._saidBy.hashes.has(meta.message)) this._saidBy.hashes.set(meta.message, meta.hash);
      this._saidBy.heads = heads;
    }
    return this._saidBy.hashes.get(message);
  }
  private readonly _saidBy: { heads: readonly string[]; readonly hashes: Map<string, string> } = { heads: [], hashes: new Map() };

  /** The heads its writer saw as the change carrying `message` landed: its own words over what it had read; null where no change says so. */
  headsSaying(message: string): readonly string[] | null {
    const hash = this._changeSaying(message);
    return hash === undefined ? null : [hash];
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
    options?:   { bag?: string; base?: readonly string[]; retracts?: readonly string[]; bare?: boolean; guard?: () => void; message?: string; born?: true },
  ): Promise<void> {
    // THE TITLE DOOR. Every durable title passes this write: a put, a family, a tombstone (a tombstone
    // against an absent title MINTS the key). A session-form URI never stands as one, so the whole family
    // refuses by name before any byte moves (`title-law.ts`).
    for (const record of puts) assertStorableTitle(record.tiddler.title);
    for (const title of tombstones) assertStorableTitle(title);
    const requestedBase = options?.base;
    // A document its store stopped opens again first, so the change below applies at its call.
    const owed = restOwed(this.handle);
    if (owed) await owed;
    // No await stands between this read of the doc and the change.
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
    // THE WRITE READS ITS OWN TITLES. A stale base forks the whole history only where a title this write touches moved
    // since that base; elsewhere the write lands plain at the current heads, under the writer's own actor. `changeAt`
    // mints an isolation actor per fork, and a document chunk reserves every op written since the base for each one
    // (the daemon working doc: 1,392 of 1,392 isolated writes touched no moved title). A moved title keeps the
    // `changeAt` road unchanged, so a concurrent field value still merges beside the hand's.
    const atBaseRoad = based && (this._titlesMovedSince(requestedBase as string[], [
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
        } else tiddlers[title] = storedRecord({ tiddler: record.tiddler, ...(record.meta !== undefined ? { meta: restingMeta(record) } : {}) }) as unknown as MutableLarTiddlerRecord;
      }
      for (const title of movedTombstones) _markDeleted(tiddlers, title, bare);
      for (const title of movedRetracts) delete tiddlers[title];
    };
    let madeAt: readonly string[] | undefined;
    const born = options?.born ? await bornMerge(this.handle, puts) : null;
    // THE CHANGE APPLIES AT THE CALL, its events included; `saved` resolves once it rests, and the write answers then.
    let saved: Promise<unknown> = Promise.resolve();
    const heard = this.headsNow();
    const mark = options?.message !== undefined ? { message: options.message } : undefined;
    origin?.fence?.look();
    options?.guard?.();
    try {
      if (atBaseRoad) {
        saved = this._own(origin, () => this.handle.changeAt(encodeHeads(requestedBase as string[]), change, mark));
        // The change `changeAt` made names the base as its parents, so it reads off the document before it rests.
        const made = getChangesSince(this.handle.doc()!, heard as string[]).map((bytes) => decodeChange(bytes))
          .filter((one) => headsEqual(one.deps, requestedBase as string[])).map((one) => one.hash!);
        if (made.length > 0) madeAt = Object.freeze(made);
      } else saved = this._own(origin, () => born?.() ?? this.handle.change(change, mark));
    } catch (error) {
      if (requestedBase !== undefined) {
        throw new Error("AutomergeDocStore.writeFamily: requested base could not be applied", { cause: error });
      }
      throw error;
    }
    saved.catch(() => {});   // awaited below
    // A document that took nothing answers its refusal before any envelope fires.
    if (heard && headsEqual(heard, this.headsNow()!)) await saved;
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
    if (atBaseRoad && movedRetracts.length > 0 && docNow) this._surfaceUnseen(movedRetracts, docNow);
  }

  /** A tombstone is a family of one: one change marking the title deleted, one tombstone fire. */
  async tombstone(title: string, origin: ChangeOrigin, options?: LarTombstoneOptions): Promise<void> {
    return this.writeFamily([], [title], origin, options);
  }

  /** HARD-remove: delete the key so `get` returns null (ABSENT — falls through
   *  the cascade), never a kāpae tombstone. The MOVE/promotion source retract. */
  async remove(title: string, origin: ChangeOrigin, options?: LarRemoveOptions): Promise<void> {
    let removed = true;
    const removal = (doc: LarDoc) => {
      const tiddlers = doc.tiddlers as unknown as Record<string, MutableLarTiddlerRecord>;
      // THE TEST AND THE REMOVAL SHARE ONE CHANGE: no write lands between them.
      // A title holding a concurrent value the live one hides (a parallel draft, field or whole record) stays: removing
      // it would retract that value unlanded. A field conflict settles at the field's next write; a whole-record conflict
      // waits for an explicit resolution, since an ordinary edit is no consent to drop the other hand's record.
      if (options?.only && (!holdsOnly(plainRecordOrNull(ownEntry(tiddlers, title) as unknown as StoredLarRecord | undefined), options.only)
        || this.parallelDrafts(title).length > 0)) { removed = false; return; }
      delete tiddlers[title];
    };
    const held = ownEntry(this.handle.doc()?.tiddlers, title) !== undefined;
    origin?.fence?.look();
    const saved = this._own(origin, () => this.handle.change(removal));
    saved.catch(() => {});   // awaited below
    if (!removed) { await saved; return; }
    if (held) origin?.fence?.took([title]);
    // Fire record:null — absence; the adaptor's cross-bag resolution surfaces
    // whatever lower-bag copy now resolves beneath (vs a kāpae stop).
    const heads = this._headsForEnvelope();
    this.provider.fireImmediate({ title, record: null, origin, ...(this.bagId !== undefined ? { bag: this.bagId } : {}), ...(heads !== undefined ? { heads } : {}) });
    await saved;
  }

  subscribe(fn: (change: LarTiddlerChange) => void): () => void {
    return this.provider.addProjection({ onUriChanged: fn });
  }

}

/** A record's words, as two sides compare them. */
/** Does this arriving patch set a field anew where a container of lines, members or keys stood? */
function _writtenAnew(path: readonly unknown[], before: LarDoc): boolean {
  if (path.length !== 3 || path[1] !== "tiddler") return false;
  const stood = (ownEntry(before.tiddlers, String(path[0])) as unknown as { tiddler?: Record<string, unknown> } | undefined)?.tiddler;
  return stood !== undefined && hasOwnEntry(stood, String(path[2])) && isContainer(stood[String(path[2])]);
}

/** The draft that holds `words` a delete of `title` never saw. */
const unseenTitle = (title: string, fields: Record<string, unknown>, words: string): string => unseenDraftTitle(pageMeant(title, fields)["draft.of"], words.slice(0, 8));
const _wordsOf = (record: LarTiddlerRecord): string => wordsOf(plainRecord(record as unknown as StoredLarRecord).tiddler as Record<string, unknown>);
