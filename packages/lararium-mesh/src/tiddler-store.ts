/**
 * LarTiddlerStore — TW5-neutral tiddler store contract.
 *
 * Owned by @lararium/mesh. No tiddlywiki runtime import.
 * Implemented by @lararium/tw5 (CrdtTiddlerStore, CanonTiddlerStore, MemoryTiddlerStore).
 *
 * Bags/layers model:
 *   core   — TW5 core / plugin / shadow tiddlers
 *   canon  — lares/ carriers (resident in canon, long-lived)
 *   wiki   — shared live wiki edits (CRDT-backed)
 *   user   — operator private notes and personal overlays
 *   session — focus state, $:/temp/*, cursors (personal)
 *
 * Priority order: core < canon < wiki < user < session
 *
 * Hard rules:
 *   - wiki layer may override canon for live view; must not mutate canon.
 *   - session layer must not leak $:/temp/* into shared state; a draft rests beside its page.
 *   - canon promotion is disabled until a Keyhive-backed proposal/receipt graph
 *     exists; store.put() never writes to lares/.
 *   - tombstone() marks deletion in live wiki state; no hard delete by default.
 */

import { canonicalJson } from "./crypto.js";

// ---------------------------------------------------------------------------
// MemeProjection — typed slot for a downstream CRDT integration
// ---------------------------------------------------------------------------

export interface MemeProjection {
  onUriChanged(change: LarTiddlerChange): void;
  onChangeset?(changes: readonly LarTiddlerChange[]): void;
  onSyncComplete?(islandId: string): void;
  /** A layer joined the composition with its document at `heads`; its visible records reached this projection ahead of the word. */
  onLayerJoined?(bag: string, heads: readonly string[]): void;
}

// Minimal Automerge patch shape — only path[0] (the top-level doc key) is needed.
export interface RawPatch {
  path: unknown[];
}

/**
 * Raw/open field bag accepted by `new $tw.Tiddler(...)`, deserializers, and
 * `wiki.addTiddler(...)`.
 */
export interface ITW5TiddlerInputFields {
  title?:    string;
  text?:     string;
  tags?:     string | string[];
  type?:     string;
  created?:  Date | string;
  modified?: Date | string;
  creator?:  string;
  modifier?: string;
  list?:     string | string[];
  [field: string]: unknown;
}

export type TW5TiddlerInputFields = ITW5TiddlerInputFields;

/** Helper for boundaries that require a TW5 input bag with a concrete title. */
export type TW5TiddlerInputFieldsWithTitle = TW5TiddlerInputFields & { title: string };

/**
 * Materialized/frozen runtime field bag exposed on `tiddler.fields` after TW5
 * field-module parsing.
 */
export interface ITW5TiddlerFields extends Omit<ITW5TiddlerInputFields, "title" | "tags" | "list" | "created" | "modified"> {
  title:     string;
  tags?:     readonly string[];
  type?:     string;
  created?:  Date;
  modified?: Date;
  list?:     readonly string[];
  [field: string]: unknown;
}

export type TW5TiddlerFields = ITW5TiddlerFields;

// ---------------------------------------------------------------------------
// LarTiddlerRecord — host-envelope entry in a bag doc
// Schema: lar:///ha.ka.ba/lares/api/lararium/schema/tiddler-record
// ---------------------------------------------------------------------------

/**
 * THE PAGE A DRAFT LEFT: the layer it lay in, the title it wore, and that layer's heads at the copy
 * (lar:///ha.ka.ba/memory/rulings/a-draft-remembers-which-page-it-left). Heads name changes by content; no clock, no version number.
 * A layer that keeps no history (the floor's) names none, and `page` holds what the page said: a former floor's copy rests in a cache a
 * sweep may clear, and another device may never have held it. A null `page` says that no page stood there as the draft began.
 */
export interface ForkPoint { readonly bag: string; readonly title: string; readonly heads: readonly string[]; readonly page?: Readonly<Record<string, unknown>> | null }

export interface LarTiddlerMeta {
  readonly [key: string]: unknown;
  readonly deleted?:       boolean;
  readonly sourceUri?:     string;
  readonly contentHash?:   string;
  readonly authority?:     string;
  readonly recipe?:        string;
  /**
   * Residency Model change-id — Anti-pattern #1 defense (causal-history
   * severance on copy). When an ACTION verb (ADD / COPY / MOVE / LOAD)
   * transfers a tiddler between bags, the handler MUST preserve the
   * change-id from the source record onto the destination record. Downstream
   * tooling (operator queries, audit replay) recognizes "same change,
   * different bag" by comparing change-ids across bag-Manifestations of
   * one tiddler-title.
   *
   * Convention: opaque string, typically minted by `newChangeId()` on
   * first-write or LOAD; preserved across subsequent transfers.
   */
  readonly changeId?: string;
  /** On a draft alone, and never in a tiddler's field: the page it left. */
  readonly fork?: ForkPoint;
}

export interface LarTiddlerRecord {
  readonly tiddler: TW5TiddlerInputFieldsWithTitle;
  readonly meta?:  LarTiddlerMeta;
}

export interface LarWriteOptions {
  /** Local-only final check. A guarded family store calls this immediately before its atomic change, with no await after it. */
  readonly guard?: () => void;
  readonly bag?: string;
  readonly base?: readonly string[];
  /**
   * `writeFamily` alone: titles that RETRACT to absent inside the same change (a hard remove, never a kāpae
   * tombstone), so the cascade falls through and a record beneath surfaces. A reveal delete of a family rides here.
   */
  readonly retracts?: readonly string[];
  /** The change's own message, written in the same atomic change as the words (`carriesMessage` reads it back). */
  readonly message?: string;
  /**
   * The words name the change: two devices that each write this one record where its title never stood make one change between them, so a
   * hand that lets it go on either lets it go on both. A title that stood before takes a plain write.
   */
  readonly born?: true;
}

/** WHAT A WRITE MEETS AS IT ENTERS A LAYER, in this process alone: it never crosses a port. */
export interface WriteFence {
  /** The last look, in the change's own synchronous stretch: a throw leaves the layer as it stood. */
  readonly look: () => void;
  /** The titles one change moved, heard once the layer took it. A write that moved nothing says nothing. */
  readonly took: (titles: readonly string[]) => void;
}

/** What a tombstone may name beside its title. */
export interface LarTombstoneOptions {
  readonly base?: readonly string[];
  /** The change's own message (see `LarWriteOptions.message`). */
  readonly message?: string;
  /**
   * A BARE tombstone: the record leaves with its fields, and the title and the deleted mark alone stand in its place. A
   * kāpae hide keeps the fields it held; a bounded store's eviction rides bare, so a body it let go stops weighing on
   * every replica's standing state. A store that keeps no fields under a
   * tombstone reads it as any other.
   */
  readonly bare?: boolean;
}

// ---------------------------------------------------------------------------
// Canonical record ↔ TW5 input shore
// ---------------------------------------------------------------------------

export function toLarTiddlerRecord(
  fields: TW5TiddlerInputFieldsWithTitle,
  meta?: LarTiddlerMeta,
): LarTiddlerRecord {
  // A stamp crosses as the `Date` TW5 holds; the store's write door rests it as a timestamp (`field-form.ts`).
  const { created, modified, ...rest } = fields;
  return {
    tiddler: {
      ...rest,
      ...(created !== undefined && { created }),
      ...(modified !== undefined && { modified }),
    },
    ...(meta !== undefined && { meta }),
  };
}

// ---------------------------------------------------------------------------
// ChangeOrigin — audit trail for every store mutation
// ---------------------------------------------------------------------------

/**
 * Carried by every store.put() and store.tombstone() call.
 * Used by LarariumCrdtSyncAdaptor to prevent echo loops:
 *   - TW local edits must not round-trip as remote changes.
 *   - CRDT remote changes must not fire back as local TW edits.
 */
export type ChangeOrigin = (
  | { readonly kind: "tw-local";        readonly instanceId: string; readonly act?: string }
  | { readonly kind: "crdt-remote";     readonly edgeIsland: string }
  | { readonly kind: "canon-hydrate";   readonly receipt:    string }
  | { readonly kind: "mcp-draft";       readonly toolCallId: string }
  | { readonly kind: "operator-import"; readonly sessionId:  string }
  | { readonly kind: "canvas-draft";    readonly shapeId:    string }
  | { readonly kind: "lares-verb";       readonly requestId:  string }
) & {
  /**
   * The face the writer wore: its PersonaGroup, or null at the veil floor. A write that names one lands under the actor
   * that face derives for the document (`WireIdentity.actor`), a stale base included, or refuses by name where the store
   * holds no actor door; it never lands under the engine's actor. Absent: the write names no face and rides the engine's.
   */
  readonly face?: string | null;
  /** The writer's own fence, met where the record enters the layer. Absent: the write meets no check and counts nowhere. */
  readonly fence?: WriteFence;
};

// ---------------------------------------------------------------------------
// LarTiddlerChange — stream unit from store.subscribe()
// ---------------------------------------------------------------------------

export interface LarTiddlerChange {
  readonly title:     string;
  /** null indicates a tombstone (deletion marker). */
  readonly record:    LarTiddlerRecord | null;
  readonly origin:    ChangeOrigin;
  readonly bag?:      string;
  /** Heads of the bag document read in the same synchronous stretch as record. */
  readonly heads?:    readonly string[];
    /**
   * On the envelope a WRITE fires: the heads of the change that write made. A plain write sits on
   * top of the doc, so this equals `heads`; a based write (`changeAt`) names its own change alone.
   * The writer's next write of this title takes it as its base.
   */
  readonly writtenAt?: readonly string[];
  /**
   * The store already fired this change's own envelope when it wrote it; this envelope re-reads the title after the
   * provider's debounce, under the writer's origin, for the shores that land from the debounced wave (the island
   * adaptor, then the disk projector reading its wiki). A reader that took the writer's envelope drops it: it carries
   * no write of its own. Absent on every write's own envelope and on every remote or sync merge.
   */
  readonly redelivery?: true;
  /**
   * On the envelope a layer's join fans (`CompositeStore.addLayer`): the joining layer's visible delta, a record that reaches the
   * wiki because its layer joined after boot. A shore that defines and runs code reads it (`runJoinedCode`). Absent on every write
   * and every merge.
   */
  readonly joined?: true;
}

/** The conditional hard-remove a promotion's retract rides (`LarTiddlerStore.remove`). */
export interface LarRemoveOptions {
  /** Remove only while the stored record is live and its fields equal these. */
  readonly only?: LarTiddlerRecord;
}

// ---------------------------------------------------------------------------
// LarTiddlerStore — the canonical store interface
// ---------------------------------------------------------------------------

/**
 * WHAT A PAGE TOOK SINCE ITS READER'S HEADS: whose words, and the draft those words come back as once a plain delete at those heads takes the
 * page. `anew`: the page they read has left, and somebody made another of that name, so a delete at those heads takes nothing.
 * `draft` reads null there, and where a person already closed a draft of these very words.
 */
export interface EditedSince { readonly by: string; readonly draft: string | null; readonly anew?: true }

export interface LarTiddlerStore {
  /**
   * Returns titles of all non-deleted tiddlers visible under current authority.
   * Applies wiki recipe + Orichalcum ability checks.
   * Never returns $:/temp/* (session-local scratch).
   * "Draft of ..." titles get returned — a draft rests beside its page and its title names its writer.
   *
   * `under` names a prefix: a store that can skips every other title before it weighs one, and any store may answer more, so a
   * caller still reads each title it takes.
   */
  listVisible(under?: string): Promise<string[]>;

  /**
   * Materialize one authorized tiddler record.
   * Returns null if the title does not exist or the caller lacks read ability.
   */
  get(title: string): Promise<LarTiddlerRecord | null>;

  /**
   * Optional heads getter for CRDT-backed stores.
   * Returns the current Automerge Heads when the underlying store carries
   * causal history; returns null for in-memory stores with no Automerge backing.
   * Stores that omit this method behave as if it returned null.
   */
  getHeads?(): Promise<readonly string[] | null>;
  /** One record as the store held it at `heads` (null where it stood absent); callers ask only after `holdsHeads` answers true. */
  getAt?(title: string, heads: readonly string[]): LarTiddlerRecord | null;
  /** True where a change of this document carries `message` (a leave's mark rides its change); a store that keeps no history omits it. */
  carriesMessage?(message: string): Promise<boolean>;
  /** The heads its writer saw as the change carrying `message` landed, or null where none says so. */
  headsSaying?(message: string): readonly string[] | null;
  /** Synchronous causal snapshot for a final guarded write; remote notifications may lag it. */
  headsNow?(): readonly string[] | null;

  /**
   * True while this store stands in for a document it has not read: a blank placeholder mounted for a degraded or pending
   * doc whose keyed load still holds its original identity. Its emptiness says nothing about
   * what the document holds, so a delete above it counts it as holding the title (a kāpae, never a plain retract).
   * Absent reads false.
   */
  unknown?(): boolean;

  /**
   * Optional causal-past read for CRDT-backed stores: true where the document, read as of the heads `have`,
   * holds every head in `named`. A store with no causal history omits it, and a caller reads that as false.
   */
  coversHeads?(have: readonly string[], named: readonly string[]): boolean;

  /** Optional: true where the document holds every head in `named` (those changes reached this replica). */
  holdsHeads?(named: readonly string[]): boolean;
  /** What a meme or tiddler took since `named`, null where its words held still: a delete at older heads says what it left unread. */
  editedSince?(title: string, named: readonly string[]): EditedSince | null;
  /** Optional: every value standing at once on a meme or tiddler, one draft per hand (`parallel-drafts`). */
  parallelDrafts?(title: string): LarTiddlerRecord[];

  /** Optional: hear each change the document takes, a sync merge included (a wait over `holdsHeads` looks again on each). Returns the unsubscribe. */
  onDocumentMoved?(listener: () => void): () => void;

  /** Optional: resolves once every change the document took so far has reached this store's projections (no delivery stays owed). */
  deliveriesQuiet?(): Promise<void>;

  /**
   * Write a record to live wiki state.
   * Must NOT write to lares/ (canon path). Future canon promotion must use a
   * Keyhive-backed proposal/receipt graph outside this store.
   * origin carries the audit trail and echo-loop guard.
   */
  put(record: LarTiddlerRecord, origin: ChangeOrigin, options?: LarWriteOptions): Promise<void>;

  /**
   * Mark a title deleted in live wiki state (a KĀPAE tombstone, meta.deleted).
   * Does not hard-delete. Tombstoned titles disappear from listVisible() by
   * default AND SHADOW lower-priority bags in the cascade (kāpae semantics — a
   * deliberate hide; anti-pattern #3, residency-model). origin carries audit.
   */
  tombstone(title: string, origin: ChangeOrigin, options?: LarTombstoneOptions): Promise<void>;

  /**
   * Write a meme FAMILY — a root, its slot children, and the orphan children it leaves undeclared —
   * as ONE atomic change, so no peer ever sees the root pointing at a tombstoned child or a child
   * without its root. `options.bag` routes exactly as `put`'s does. A store that cannot write
   * atomically omits this and its callers write member by member.
   */
  writeFamily?(
    puts:       readonly LarTiddlerRecord[],
    tombstones: readonly string[],
    origin:     ChangeOrigin,
    options?:   LarWriteOptions,
  ): Promise<void>;

  /** A family reaches subscribers before its writeFamily promise settles. */
  readonly notifiesSynchronously?: true;
  /** writeFamily honors LarWriteOptions.guard at its final synchronous mutation boundary. */
  readonly guardsFamily?: true;

  /**
   * HARD-remove a title (delete the record so `get` returns null = ABSENT),
   * distinct from `tombstone`'s kāpae hide. Absent FALLS THROUGH the cascade to
   * a lower bag (vs kāpae, which shadows it). The retract a MOVE/promotion uses
   * on its source so a lower-bag canonical copy surfaces — "tombstone distinct
   * from absent" (residency-model anti-pattern #3). Audit lives in the ledger.
   * With `only`, the title leaves only while it still holds a live record whose fields equal `only`'s and no
   * concurrent value beside it, read and removed in one synchronous change: a record another hand wrote, deleted or
   * wrote concurrently since stays as it stands until it is settled.
   */
  remove(title: string, origin: ChangeOrigin, options?: LarRemoveOptions): Promise<void>;

  /**
   * Subscribe to store changes. Returns an unsubscribe function.
   * Fires for every put() and tombstone() — including remote CRDT changes.
   * Subscribers MUST check change.origin before writing back to avoid echo loops.
   */
  subscribe(fn: (change: LarTiddlerChange) => void): () => void;

  /**
   * Register a typed MemeProjection for coalesced CRDT-aware change delivery.
   *
   * Implementations that wrap a MemeProvider (AutomergeDocStore, CompositeStore)
   * route through the provider's debounce/changeset/onSyncComplete pipeline.
   * Plain stores (MemoryTiddlerStore) may fall back to subscribe().
   *
   * Returns an unsubscribe function.  Optional — stores without MemeProvider
   * support omit this; callers fall back to subscribe() in that case.
   */
  addProjection?(p: MemeProjection): () => void;
}


/** True where `held` is a live record whose fields equal `only`'s (a conditional remove's test, `LarRemoveOptions`). */
export function holdsOnly(held: LarTiddlerRecord | null | undefined, only: LarTiddlerRecord): boolean {
  if (!held || held.meta?.deleted) return false;
  return canonicalJson(JSON.parse(JSON.stringify(held.tiddler))) === canonicalJson(only.tiddler);
}
