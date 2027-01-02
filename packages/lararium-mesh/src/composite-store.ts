/**
 * CompositeStore — recipe-ordered overlay of LarTiddlerStore layers.
 *
 * Layers ordered lowest → highest priority (wiki overrides corpus overrides core).
 * Standard TW5 recipe law: same title in multiple bags → highest priority bag wins.
 *
 * Put/tombstone always route to the designated writable store (wiki bag by default).
 * Read paths (get, listVisible) fan out across all layers; highest priority wins.
 * Subscribe fans out to all layers; callers must check origin to avoid echo loops.
 *
 * Layers may be added dynamically after construction — corpus islands arrive async. A layer that joins a composition
 * someone already observes lands its VISIBLE DELTA (`addLayer`): one change per title whose topmost record the join
 * moved, to every subscriber and projection, and nothing for a title a higher layer already covers.
 */

import { READS_IN_FLIGHT, sideBySide } from "./side-by-side.js";
import type {
  LarTiddlerStore,
  LarTiddlerRecord,
  LarTiddlerChange,
  ChangeOrigin,
  LarRemoveOptions,
  MemeProjection,
  LarWriteOptions,
  LarTombstoneOptions,
} from "./tiddler-store.js";
import {
  corpusLarUri,
} from "./lar-uris.js";
import { assertStorableTitle } from "./title-law.js";
import { OVERRIDE_BASE_META, forkMarks, isWorkingLayerBag, overrideBaseOf } from "./override-base.js";
import { buildEffectRecordTiddler, effectLedgerPrefix, effectRecordUri, isEffectRecordUri, isRetirementMarker, parseEffectRecord, refuseEffectLedgerWrite, RETIRED_EVENT_ID, storeIsRetired } from "./effect-record.js";

/** Two flat field bags hold the same keys and the same values (each value read as its string). */
/**
 * THE HAND'S ORIGINS: a page's save (`tw-local`), a tool's draft, a canvas's draft. None writes a residency ledger: the
 * house's effect recorder alone does (`refuseEffectLedgerWrite`), so a forged entry never stands beside the real ones; nor does
 * a hand write or remove a shell's record of leaving, the retire's carry alone does.
 */
const HAND_ORIGINS: ReadonlySet<string> = new Set(["tw-local", "mcp-draft", "canvas-draft"]);
function refuseHandOnLedger(origin: ChangeOrigin, titles: readonly string[], verb: string): void {
  if (!HAND_ORIGINS.has(origin.kind)) return;
  for (const title of titles) refuseEffectLedgerWrite(title, `CompositeStore.${verb} (${origin.kind})`);
}

function sameFields(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && String(a[k]) === String(b[k]));
}
import { VerbRefusal } from "./verb-refusal.js";

// Re-export so callers get bag IDs and URI helpers from a single import.
export { corpusLarUri as corpusBagId };
// BAG_IDS lives in lar-uris.ts; re-exported from the package index via `export * from "./lar-uris.js"`.

export interface CompositeLayer {
  readonly bagId:        string;
  readonly store:        LarTiddlerStore;
  readonly writable:     boolean;
  /**
   * THE WORKING ROLE. When true (default), this layer takes the composite's working role on
   * registration: a bagless write routes here. A vessel names ONE layer for that role (its wiki's
   * working layer). Every other writable layer passes false: a substrate bag, a capability module's
   * board, a named slot. Such a layer accepts a write that names its bag and never takes a bagless
   * one; with no layer in the role a bagless write refuses by name (`NoWorkingLayerRefusal`).
   */
  readonly defaultWritable?: boolean;
  /**
   * Optional read-access policy expression from the bag's BagTiddler descriptor.
   * Carried here so callers can inspect policy without another tiddler lookup.
   * Default interpretation: "public" when absent.
   */
  readonly readPolicy?:  string;
  /**
   * Optional write-access policy expression from the bag's BagTiddler descriptor.
   * Default interpretation: derived from `writable` flag when absent.
   */
  readonly writePolicy?: string;
}

/** A bagless write has no destination until its wiki working layer is mounted. */
export class NoWorkingLayerRefusal extends Error {
  readonly code = "NO_WORKING_LAYER";

  /** `write` names the refused write; `remedy` is the one sentence saying what to do. */
  constructor(write: string, remedy = "Mount the wiki working layer before writing, or name the target bag.") {
    super(`${write} refused: no default writable layer stands. ${remedy}`);
    this.name = "NoWorkingLayerRefusal";
  }
}

/** Minimal residency-touch shape — kept structural so composite-store
 *  doesn't depend on the BagStowage class directly (avoids
 *  circular imports). The daemon binds it via attachResidency(). */
export interface ResidencyTouch {
  touch(bagUrl: string): Promise<void> | void;
}

/**
 * One causal-stamped entry the composite resolves — a title's TOPMOST live manifestation plus the
 * bag that answered and the causal coordinates (Automerge heads + changeId) it read AS-OF. The
 * snapshot unit a wiki-sensorium projection folds over. See {@link CompositeStore.entries}.
 */
export interface CompositeEntry {
  readonly title:    string;
  readonly bagId:    string;
  readonly record:   LarTiddlerRecord;
  /** the answering layer's Automerge heads at read time, or null for a store with no CRDT backing. */
  readonly heads:    readonly string[] | null;
  /** the record's causal-history change-id, or null when unstamped. */
  readonly changeId: string | null;
}

/** One layer's answer for a title: its record (a tombstone included) and, where the layer has them, its heads. */
type LayerReading = { record: LarTiddlerRecord | null; heads?: readonly string[] };

export class CompositeStore implements LarTiddlerStore {
  // Ordered lowest-priority → highest-priority.
  private readonly layers:      CompositeLayer[] = [];
  private readonly listeners:   Set<(change: LarTiddlerChange) => void> = new Set();
  private readonly unsubs:      Map<LarTiddlerStore, () => void> = new Map();
  /** Active projections — fanned to every layer and to layers added in the future. */
  private readonly projections: Map<MemeProjection, Array<() => void>> = new Map();

  /** The views over some of these layers (`viewOver`), each with the bags it may hold. */
  private readonly views:       Set<{ readonly bags: ReadonlySet<string>; readonly view: CompositeStore }> = new Set();

  /** Where this composite stands as a view (`viewOver`): the store it views, and the bags it may hold. */
  private over: { readonly whole: CompositeStore; readonly bags: ReadonlySet<string> } | null = null;

  /** The single writable store — must be registered via addLayer with writable:true. */
  private writableStore: LarTiddlerStore | null = null;

  /** Residency-touch hook — set via attachResidency(). C.4: composite.get
   *  bumps lastTouched on the bag whose layer answered the read. Cold-
   *  promote-mid-get (i.e. hydrate a stub URL when something reads through
   *  it) is reserved for a later refinement; see HANDOFF "Don't re-decide". */
  private residency: ResidencyTouch | null = null;

  /** Bind a residency manager. Calling twice replaces the binding. */
  attachResidency(residency: ResidencyTouch): void {
    this.residency = residency;
  }

  /** THE BAGS THAT STAND BESIDE THE VIEW: stores this island holds open and never shows. A read or a write that names the bag finds it
   *  here; no title resolves from it. A layer of the same bag answers first. */
  private readonly beside = new Map<string, LarTiddlerStore>();

  /** Open a bag beside the view, or close it (`null`): a bag that left answers nobody from an old copy. */
  standBeside(bagId: string, store: LarTiddlerStore | null): void {
    if (store === null) this.beside.delete(bagId); else this.beside.set(bagId, store);
  }

  /** Whether this bag stands beside the view and in no layer of it. */
  isBeside(bagId: string): boolean { return this.beside.has(bagId) && !this.hasBag(bagId); }

  /** The bags beside the view that hold a live record of `title`. */
  async besideHolding(title: string): Promise<string[]> {
    const out: string[] = [];
    for (const [bagId, store] of this.beside) { const record = this.hasBag(bagId) ? null : await store.get(title); if (record && !record.meta?.deleted) out.push(bagId); }
    return out;
  }

  hasBag(bagId: string): boolean {
    return this.layers.some((l) => l.bagId === bagId);
  }

  /** Index of a layer in the cascade (lowest-priority = 0), or -1. */
  layerIndexOf(bagId: string): number {
    return this.layers.findIndex((l) => l.bagId === bagId);
  }

  /** The recipe slots this composition names but could not mount (`markUnreached`), and the recipe order they sit in. */
  private unreached: { readonly order: readonly string[]; readonly slots: Set<string> } | null = null;

  /**
   * THE SLOTS THE COMPOSER COULD NOT REACH. A composer that walks a recipe and skips a slot (no reach into that bag, a library
   * the island does not hold) names it here with the recipe's top-first order, so a delete above it knows a layer stands there
   * unread. A slot that mounts later (`addLayer`) leaves the list. Calling again replaces the list.
   */
  markUnreached(order: readonly string[], slots: readonly string[]): void {
    const live = slots.filter((slot) => !this.hasBag(slot));
    this.unreached = live.length > 0 ? { order: [...order], slots: new Set(live) } : null;
  }

  /**
   * WHETHER A LAYER BENEATH `bagId` STANDS UNREAD: a recipe slot beneath it this composition could not mount
   * (`markUnreached`), or a mounted layer whose store stands in for a document it has not read (`LarTiddlerStore.unknown`).
   * Either may hold any title, so a delete in `bagId` counts it as holding one (a kāpae, never a plain retract). A view reads
   * a layer it may not hold the same way.
   */
  unknownBeneath(bagId: string): boolean { return this.unreadBeneath(bagId).length > 0; }

  /** The layers beneath `bagId` that stand unread (`unknownBeneath`), each by its bag and why. */
  unreadBeneath(bagId: string): ReadonlyArray<{ readonly bag: string; readonly why: "not-mounted" | "document-unread" | "outside-this-view" }> {
    const at = this.layerIndexOf(bagId), pos = this.unreached?.order.indexOf(bagId) ?? -1;
    const whole = this.over?.whole, bags = this.over?.bags;
    return [
      ...(whole ? whole.unreadBeneath(bagId) : []),
      ...(whole ? whole.layers.slice(0, Math.max(0, whole.layerIndexOf(bagId))).filter((layer) => !bags!.has(layer.bagId)).map((layer) => ({ bag: layer.bagId, why: "outside-this-view" as const })) : []),
      ...this.layers.slice(0, Math.max(0, at)).filter((layer) => layer.store.unknown?.() === true).map((layer) => ({ bag: layer.bagId, why: "document-unread" as const })),
      ...(pos >= 0 ? [...this.unreached!.slots].filter((slot) => this.unreached!.order.indexOf(slot) > pos).map((bag) => ({ bag, why: "not-mounted" as const })) : []),
    ];
  }

  /**
   * Lay `layer` into the cascade: `at` splices it in at that priority index (live recipe reconcile); omitted, it lands on
   * top (boot-time bottom-up order).
   *
   * THE ONE ROAD A LAYER JOINS BY. Where someone already observes the composition (a subscriber or a projection), the join
   * lands its VISIBLE DELTA as one wave (lar:///ha.ka.ba/lares/api/pono/nalu: one wave, all observers, one dispatch): every
   * title the joining layer holds, a tombstone included, whose topmost record (`resolveLayered`) the joining layer now
   * answers, reaches every subscriber and projection through the composite's own fan-out, one change per moved title. A
   * title a higher layer already covers moves nothing and nobody hears it. The promise resolves once the wave has left;
   * a composition no one observes yet (a recipe laid before its engine boots) resolves at once and reads nothing.
   */
  addLayer(layer: CompositeLayer, at?: number): Promise<void> {
    if (this.hasBag(layer.bagId)) throw new Error(`CompositeStore: bag "${layer.bagId}" already registered`);
    if (this.unreached?.slots.delete(layer.bagId) && this.unreached.slots.size === 0) this.unreached = null;
    if (at !== undefined && at >= 0 && at < this.layers.length) this.layers.splice(at, 0, layer);
    else this.layers.push(layer);
    // defaultWritable defaults to true. Set false for layers that accept
    // explicit-bag-routed writes but shouldn't override the default writable
    // store (the projection layer).
    if (layer.writable && layer.defaultWritable !== false) this.writableStore = layer.store;

    // Forward future change events from this layer to our subscribers.
    const unsub = layer.store.subscribe((change) => {
      this._tell(change);
    });
    this.unsubs.set(layer.store, unsub);

    const seated = this.layers.indexOf(layer);
    for (const { bags, view } of this.views) {
      if (bags.has(layer.bagId)) void view.addLayer(layer, this.layers.slice(0, seated).filter((below) => bags.has(below.bagId)).length);
    }

    // Fan any active projections to this new layer (dynamic registration law).
    for (const [projection, unsubs] of this.projections) {
      const layerUnsub = typeof layer.store.addProjection === "function"
        ? layer.store.addProjection(projection)
        : layer.store.subscribe((change) => projection.onUriChanged(change));
      unsubs.push(layerUnsub);
    }

    if (this.listeners.size === 0 && this.projections.size === 0) return Promise.resolve();
    return this._landJoin(layer);
  }

  /**
   * The joining layer's visible delta, read and then told in one stretch. The reads start together, so where every layer
   * reads synchronously (`readNow`) they answer one state of the composition; the fan-out then runs with no await between
   * changes, so the whole delta enters every observer's queue as one wave.
   */
  private async _landJoin(layer: CompositeLayer): Promise<void> {
    // The heads come first, as at a seed: a change after them arrives as its own wave.
    const heads = (layer.store as LarTiddlerStore & { headsNow?: () => readonly string[] | null }).headsNow?.() ?? null;
    const tombstoned = (layer.store as LarTiddlerStore & { listTombstoned?: () => readonly string[] }).listTombstoned?.() ?? [];
    const titles = [...new Set([...await layer.store.listVisible(), ...tombstoned])];
    const tops = await Promise.all(titles.map((title) => this._resolveLayerRecord(title)));
    const origin: ChangeOrigin = { kind: "canon-hydrate", receipt: layer.bagId };
    const moved: LarTiddlerChange[] = [];
    for (const [i, top] of tops.entries()) {
      if (!top || top.layer !== layer) continue;
      moved.push({ title: titles[i]!, record: top.record, origin, bag: layer.bagId, ...(top.heads !== undefined ? { heads: top.heads } : {}), joined: true });
    }
    for (const change of moved) this._fanOut(change);
    if (heads !== null && heads.length > 0) for (const projection of this.projections.keys()) projection.onLayerJoined?.(layer.bagId, heads);
  }

  /** One composite-born change (a layer joining or leaving) reaches every subscriber and every projection. */
  private _fanOut(change: LarTiddlerChange): void {
    this._tell(change);
    for (const projection of this.projections.keys()) projection.onUriChanged(change);
  }

  /**
   * A COMPOSITE OVER `bags` ALONE, for a reader or writer granted only those. It lays this composite's own layers in this
   * order, and a layer that joins or leaves here joins or leaves there where its bag stands in the list. What it cannot name
   * it does not hold: no read, count, change or write reaches past the list, and a title a hidden layer covers reads as the
   * granted layers hold it. It fences this store alone: an engine that holds the whole wiki answers past it. `end` lets it go.
   */
  viewOver(bags: Iterable<string>): { readonly view: CompositeStore; readonly end: () => void } {
    const seat = { bags: new Set(bags), view: new CompositeStore() };
    seat.view.over = { whole: this, bags: seat.bags };
    for (const layer of this.layers) if (seat.bags.has(layer.bagId)) void seat.view.addLayer(layer);
    this.views.add(seat);
    return { view: seat.view, end: () => { this.views.delete(seat); for (const bagId of seat.view.layerIds) seat.view.removeLayer(bagId); } };
  }

  removeLayer(bagId: string): void {
    this._unlay(bagId);
    for (const { view } of this.views) view.removeLayer(bagId);
  }

  private _unlay(bagId: string): void {
    const idx = this.layers.findIndex((l) => l.bagId === bagId);
    if (idx === -1) return;
    const removed = this.layers.splice(idx, 1)[0];
    if (!removed) return;
    this.unsubs.get(removed.store)?.();
    this.unsubs.delete(removed.store);
    if (this.writableStore === removed.store) this.writableStore = null;
  }

  /**
   * Remove a layer from a LIVE composite and surface the consequences: for
   * every title the removed layer held visible, emit a synthetic change
   * carrying what now resolves beneath it — the unshadowed lower record, or
   * `record: null` (a tombstone) when nothing remains. Projections
   * (IslandAdaptor) and subscribers both hear it, so the wiki view sheds the
   * departed bag without a reboot. Plain removeLayer stays the teardown path.
   */
  async removeLayerLive(bagId: string): Promise<void> {
    const layer = this.layers.find((l) => l.bagId === bagId);
    if (!layer) return;
    const titles = await layer.store.listVisible();
    this._unlay(bagId);
    for (const { view } of this.views) await view.removeLayerLive(bagId);
    const origin: ChangeOrigin = { kind: "canon-hydrate", receipt: `layer-removed:${bagId}` };
    for (const title of titles) {
      const resolved = await this._resolveLayerRecord(title);
      const remaining = resolved?.record ?? null;
      const answeredBy = resolved?.layer ?? layer;
      const heads = resolved?.heads;
      this._fanOut({ title, record: remaining, origin, bag: answeredBy.bagId, ...(heads !== undefined ? { heads } : {}) });
    }
  }

  // ---------------------------------------------------------------------------
  // LarTiddlerStore impl
  // ---------------------------------------------------------------------------

  async listVisible(): Promise<string[]> {
    // Iterate from highest to lowest priority, deduplicating by title.
    const seen = new Set<string>();
    const result: string[] = [];
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const titles = await this.layers[i]!.store.listVisible();
      for (const t of titles) {
        if (!seen.has(t)) { seen.add(t); result.push(t); }
      }
    }
    return result;
  }

  async get(title: string): Promise<LarTiddlerRecord | null> {
    // Highest priority first.
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec   = await layer.store.get(title);
      if (rec !== null) {
        // C.4 — bump residency lastTouched on the bag that answered. Fire-
        // and-forget; we don't block the read on the touch handler.
        if (this.residency) void Promise.resolve(this.residency.touch(layer.bagId));
        return rec;
      }
    }
    return null;
  }

  async put(record: LarTiddlerRecord, origin: ChangeOrigin, options?: LarWriteOptions): Promise<void> {
    refuseHandOnLedger(origin, [record.tiddler.title as string], "put");
    this._requireBagForBase(options, "put");
    const store = this._writeTargetFor(options?.bag, "put");
    const retired = this._refuseRetired(store, [record], "put");
    if (retired) await retired;
    const writeOptions = this._writeOptionsFor(options, store, "put");
    // A write into any layer but a working one begins inside the call, as it always has.
    if (!this._forksOverrides(store)) return store.put(record, origin, writeOptions);
    const [based] = this._withOverrideBasesNow(store, [record]);
    return store.put(based!, origin, writeOptions);
  }

  /**
   * THE FORK REMEMBERS ITS BASE (`override-base.ts`). A write into a wiki's WORKING layer of a title a lower layer holds
   * live forks an override; the record lands carrying the lower record's words and their identity (`forkMarks`). A later
   * write of a title the working layer already holds carries the base it named forward (a store that replaces records
   * whole keeps it so); a record that names its own base keeps it. A working-only title,
   * a tombstone, and a write into any other layer pass untouched.
   */
  /** Whether a write into `store` lands on a wiki's working layer, where a write of a title canon holds forks an override. */
  private _forksOverrides(store: LarTiddlerStore): boolean {
    const layer = this.layers.find((l) => l.store === store);
    return layer !== undefined && isWorkingLayerBag(layer.bagId);
  }

  /**
   * The fork stamp, read in ONE synchronous stretch: a working write NEVER waits on a read. Each layer answers through its
   * `readNow`; the walk runs from the working layer down, and where a layer offers no synchronous read (a folded stage, a
   * store behind a worker) the base stays unknown and the record lands unstamped. An await here would move the write out
   * of the island's dispatch, and a held lower document's read waits until its face stands lit, so a page's save would
   * wait with it. The base serves as an instrument, never a gate: a copy that names none simply raises no fresher warning.
   */
  private _withOverrideBasesNow(store: LarTiddlerStore, puts: readonly LarTiddlerRecord[]): readonly LarTiddlerRecord[] {
    type Read = { record: LarTiddlerRecord | null };
    type Now = { readNow?: (title: string) => Read };
    const at = this.layers.findIndex((l) => l.store === store);
    if (at < 0) return puts;
    const stores = this.layers.slice(0, at + 1).map((l) => l.store as unknown as Now);
    /** A layer's record now; undefined where the layer reads nothing synchronously (the base stays unknown). */
    const read = (i: number, title: string): Read | undefined => {
      const reader = stores[i]!.readNow;
      if (typeof reader !== "function") return undefined;
      try { return reader.call(stores[i], title); } catch { return undefined; }
    };
    return puts.map((record) => {
      if (record.meta?.deleted === true || overrideBaseOf(record) !== null) return record;
      const title = record.tiddler.title;
      const stands = read(at, title), held = stands?.record;
      if (held === undefined) return record;
      let base: string | null = null, marks: Record<string, string> | null = null;
      if (held && !held.meta?.deleted) base = overrideBaseOf(held);
      else {
        for (let i = at - 1; i >= 0; i--) {
          const below = read(i, title);
          if (below === undefined) break;
          if (below.record === null) continue;
          if (!below.record.meta?.deleted) marks = forkMarks(below.record);
          break;
        }
      }
      marks ??= base === null ? null : { [OVERRIDE_BASE_META]: base };
      return marks === null ? record : { ...record, meta: { ...(record.meta ?? {}), ...marks } };
    });
  }

  /**
   * Write a meme family through the SAME routing `put` uses — the explicit bag's writable layer, a
   * read-only bag's copy-up into the default writable, a loud refusal for an unmounted bag — and hand
   * the whole family to that ONE layer store, so the root, its children and its orphans' tombstones
   * share one doc. A layer store that writes atomically (`writeFamily`) takes it as one change; any
   * other takes it member by member.
   */
  async writeFamily(
    puts:       readonly LarTiddlerRecord[],
    tombstones: readonly string[],
    origin:     ChangeOrigin,
    options?:   LarWriteOptions,
  ): Promise<void> {
    refuseHandOnLedger(origin, [...puts.map((r) => r.tiddler.title as string), ...tombstones, ...(options?.retracts ?? [])], "writeFamily");
    const { store, retired } = this._familyChecks(puts, tombstones, options);
    if (retired) await retired;
    const writeOptions = this._writeOptionsFor(options, store, "writeFamily");
    // The fork stamp reads in one synchronous stretch (`readNow`), so the layer's write still begins inside the call.
    const based = !this._forksOverrides(store) ? puts : this._withOverrideBasesNow(store, puts);
    if (typeof store.writeFamily === "function") return store.writeFamily(based, tombstones, origin, writeOptions);
    for (const record of based) await store.put(record, origin, writeOptions);
    for (const title of tombstones) await store.tombstone(title, origin, writeOptions);
    for (const title of options?.retracts ?? []) await store.remove(title, origin);
  }

  /** One listener that throws never starves the listeners after it: each hears every change. */
  private _tell(change: LarTiddlerChange): void {
    for (const fn of [...this.listeners]) { try { fn(change); } catch { /* a listener's fault stays its own */ } }
  }

  /** Run every composite-owned family check before a caller starts a transaction. */
  async precheckFamily(puts: readonly LarTiddlerRecord[], tombstones: readonly string[], options?: LarWriteOptions): Promise<void> {
    const { store, retired } = this._familyChecks(puts, tombstones, options);
    if (retired) await retired;
    this._writeOptionsFor(options, store, "writeFamily");
    if (typeof store.writeFamily !== "function") {
      throw new VerbRefusal("non-atomic-layer", "CompositeStore.precheckFamily: destination cannot write a family atomically");
    }
    if (store.notifiesSynchronously !== true) {
      throw new VerbRefusal("late-notifying-layer", "CompositeStore.precheckFamily: destination does not declare synchronous family notifications");
    }
  }

  /** The checks `writeFamily` and `precheckFamily` share, synchronous so a layer's write begins inside the call. */
  private _familyChecks(puts: readonly LarTiddlerRecord[], tombstones: readonly string[], options?: LarWriteOptions): { store: LarTiddlerStore; retired: Promise<void> | void } {
    this._requireBagForBase(options, "writeFamily");
    const store = this._writeTargetFor(options?.bag, "writeFamily");
    for (const record of puts) assertStorableTitle(record.tiddler.title);
    for (const title of tombstones) assertStorableTitle(title);
    return { store, retired: this._refuseRetired(store, puts, "writeFamily", [...tombstones, ...(options?.retracts ?? [])]) };
  }

  /**
   * The layer store a write lands in — the overlayfs decision tree (wiki-layer-ontology#write-law),
   * read by `put` and `writeFamily` alike. With an explicit target bag:
   *  a) a matching WRITABLE layer → that layer (the upper). Serves only genuinely-mounted writable
   *     layers the wiki owns — the projection layer, the daemon bag. Residency-target
   *     writes into a DEEP bag reach the bag's own doc by access (catalog-accessor.storeOf) +
   *     write-then-sync, mounting nothing (action-handler resolveBagStores).
   *  b) a READ-ONLY layer for that bag IS mounted → shadow-up (copy-up): an edit seen through a
   *     read-only library lands in the default writable (Law 4 / overlayfs copy-up).
   *     A bag standing beside the view (`standBeside`) takes the write into its own store.
   *  c) NO layer at all → an explicit write to an unmounted bag. Never guess a default — that is the
   *     confused-deputy / silent-misroute bug. Fail loud; the caller must reach the bag by access
   *     (registry) first (overlayfs EROFS / git pathspec-did-not-match).
   * Without a target, the default writable.
   */
  private _writeTargetFor(bag: string | undefined, verb: string): LarTiddlerStore {
    if (bag) {
      const writableLayer = this.layers.find((l) => l.bagId === bag && l.writable);
      if (writableLayer) return writableLayer.store;
      const beside = this.isBeside(bag) ? this.beside.get(bag) : undefined;
      if (beside !== undefined) return beside;
      if (!this.layers.some((l) => l.bagId === bag)) {
        throw new Error(
          `CompositeStore.${verb}: explicit target bag "${bag}" has no layer — ` +
          `reach it by access (registry) before writing, or it is unregistered. ` +
          `Refusing to fall through to the default writable (no silent misroute).`,
        );
      }
    }
    if (!this.writableStore) throw new NoWorkingLayerRefusal(`The bagless ${verb}`);
    return this.writableStore;
  }

  /**
   * A RETIRED BAG TAKES NO LANDING (action-handler#/retired). The island's own writes reach a bag through
   * this door, never through the residency verbs' gate, so the door reads the target layer's retirement
   * marker itself: ONE keyed read in that layer's own doc, before anything lands. A layer that reads
   * synchronously (`readNow`) answers with no await, so a write keeps its place in the island's dispatch;
   * only a layer with no synchronous reader takes one awaited `get` (every production layer reads
   * synchronously; a layer that cannot leaves a DROP landing between that read and the write unordered).
   * A write that only ADDS records to the bag's own residency ledger passes, so the record that retires the
   * bag lands: every member a live put of an effect record that names this bag and carries no field beside
   * the ledger builder's own (`buildEffectRecordTiddler`), at an effect-record title
   * under this bag's ledger, never the marker's own title, at a title the layer holds no record for. No tombstone, no removal, no overwrite
   * and no deleting put passes, so nothing through this door lifts a retirement or rewrites an audit
   * record. A copy-up lands in the working layer and reads THAT layer's marker.
   */
  private _refuseRetired(store: LarTiddlerStore, puts: readonly LarTiddlerRecord[], verb: string, drops: readonly string[] = []): Promise<void> | undefined {
    const beside = [...this.beside].find(([, one]) => one === store);
    const layer = this.layers.find((l) => l.store === store) ?? (beside && { bagId: beside[0] });
    if (!layer) return undefined;
    const ledger = effectLedgerPrefix(layer.bagId);
    const markerTitle = effectRecordUri(layer.bagId, RETIRED_EVENT_ID);
    const titles = puts.map((r) => r.tiddler.title as string);
    const ledgerAdd = drops.length === 0 && puts.length > 0 && puts.every((r, i) => {
      const title = titles[i]!;
      if (r.meta?.deleted || title === markerTitle || !title.startsWith(ledger) || !isEffectRecordUri(title)) return false;
      // The record must read back as the one the ledger's own builder writes: no field beside the record's own.
      const parsed = parseEffectRecord(r.tiddler as Record<string, unknown>);
      return parsed?.bag === layer.bagId && sameFields(buildEffectRecordTiddler(parsed).tiddler, r.tiddler as Record<string, unknown>);
    });
    const refuse = (): never => {
      throw new VerbRefusal("bag-retired",
        `CompositeStore.${verb}: bag "${layer.bagId}" stands retired (DROP); a retired bag takes no landing, and nothing landed`);
    };
    const reader = (store as LarTiddlerStore & { readNow?: (title: string) => LayerReading }).readNow;
    if (typeof reader === "function") {
      const read = (title: string): LarTiddlerRecord | null => reader.call(store, title).record;
      if (ledgerAdd && titles.every((title) => read(title) === null)) return undefined;
      if (isRetirementMarker(read(markerTitle)?.tiddler as Record<string, unknown> | undefined, layer.bagId)) refuse();
      return undefined;
    }
    return (async () => {
      if (ledgerAdd && (await Promise.all(titles.map((title) => store.get(title)))).every((rec) => rec === null)) return;
      if (await storeIsRetired(store, layer.bagId)) refuse();
    })();
  }

  private _writeOptionsFor(options: LarWriteOptions | undefined, target: LarTiddlerStore, verb: string): LarWriteOptions | undefined {
    if (!options?.base) return options;
    if (!options.bag) throw new Error(`CompositeStore.${verb}: base requires a named bag`);
    const namedLayer = this.layers.find((layer) => layer.bagId === options.bag);
    if ((namedLayer?.store ?? this.beside.get(options.bag)) === target) return options;
    const { base: _base, ...copyUpOptions } = options;
    return copyUpOptions;
  }

  private _requireBagForBase(options: LarWriteOptions | undefined, verb: string): void {
    if (options?.base !== undefined && options.bag === undefined) {
      throw new Error(`CompositeStore.${verb}: a base requires a named bag`);
    }
  }

  /**
   * One layer's record for `title` (a tombstone included), with the heads it was read at. A layer store
   * that offers `readNow` (a CRDT doc store, the memory store) answers record and heads in one synchronous
   * stretch, so the pair can never straddle a write, and a layer holding no entry reads no heads. A store
   * without it answers its record alone, through its awaited `get`.
   */
  private async _readWithHeads(store: LarTiddlerStore, title: string): Promise<LayerReading> {
    const reader = store as LarTiddlerStore & { readNow?: (title: string) => LayerReading };
    if (typeof reader.readNow === "function") return reader.readNow(title);
    return { record: await store.get(title) };
  }

  /**
   * The topmost layer holding any record for `title` (a tombstone included), with the heads it was read at.
   * When every layer offers `readNow` the walk runs top-down with no await between layers and answers
   * before this call's first await: the answer is one state of the composition, the state that stood at
   * the call. A layer without `readNow` is read through its awaited `get`.
   */
  private async _resolveLayerRecord(title: string): Promise<{ layer: CompositeLayer; record: LarTiddlerRecord; heads?: readonly string[] } | null> {
    const readers = this.layers.map((layer) => (layer.store as LarTiddlerStore & { readNow?: (title: string) => LayerReading }).readNow?.bind(layer.store));
    const synchronous = readers.every((reader) => reader !== undefined);
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const read = synchronous ? readers[i]!(title) : await this._readWithHeads(layer.store, title);
      if (read.record !== null) return { layer, record: read.record, ...(read.heads !== undefined ? { heads: read.heads } : {}) };
    }
    return null;
  }

  async tombstone(title: string, origin: ChangeOrigin, options?: LarTombstoneOptions): Promise<void> {
    refuseHandOnLedger(origin, [title], "tombstone");
    this._requireBagForBase(options, "tombstone");
    if (!this.writableStore) throw new NoWorkingLayerRefusal("The bagless tombstone");
    const retired = this._refuseRetired(this.writableStore, [], "tombstone", [title]);
    if (retired) await retired;
    return this.writableStore.tombstone(title, origin, this._writeOptionsFor(options, this.writableStore, "tombstone"));
  }

  async remove(title: string, origin: ChangeOrigin, options?: LarRemoveOptions): Promise<void> {
    refuseHandOnLedger(origin, [title], "remove");
    if (!this.writableStore) throw new NoWorkingLayerRefusal("The bagless remove");
    const retired = this._refuseRetired(this.writableStore, [], "remove", [title]);
    if (retired) await retired;
    return this.writableStore.remove(title, origin, options);
  }

  /**
   * Tombstone a tiddler in a specific writable bag — used by ceremonies that
   * need to delete from a non-default writable layer (e.g. the MOVE residency
   * ACTION removes the source-bag copy after writing the destination copy).
   * Throws when the named bag is absent or not writable.
   */
  async tombstoneInBag(bagId: string, title: string, origin: ChangeOrigin, options?: LarTombstoneOptions): Promise<void> {
    refuseHandOnLedger(origin, [title], "tombstoneInBag");
    const store = this._writableLayerOf(bagId);
    const retired = this._refuseRetired(store, [], "tombstoneInBag", [title]);
    if (retired) await retired;
    return store.tombstone(title, origin, options);
  }

  /** HARD-remove a title from one bag (ABSENT — falls through), distinct from
   *  tombstoneInBag's kāpae hide. The retract a MOVE/promotion uses on its source. */
  async removeInBag(bagId: string, title: string, origin: ChangeOrigin): Promise<void> {
    refuseHandOnLedger(origin, [title], "removeInBag");
    const store = this._writableLayerOf(bagId);
    const retired = this._refuseRetired(store, [], "removeInBag", [title]);
    if (retired) await retired;
    return store.remove(title, origin);
  }

  /** The bag's WRITABLE layer store, or a throw naming the bag — a residency action, never a copy-up. */
  private _writableLayerOf(bagId: string): LarTiddlerStore {
    const store = this.writableStoreForBag(bagId);
    if (!store) throw new Error(`CompositeStore: no writable layer for bag "${bagId}"`);
    return store;
  }

  /** True when a writable layer for the given bag is registered. */
  hasWritableBag(bagId: string): boolean {
    return this.layers.some((l) => l.bagId === bagId && l.writable);
  }

  /** The store of ANY registered layer for the bag (writable or read-only), or
   *  null. Reads a specific bag's own Manifestation — the no-`reach` wiki-island
   *  residency READ path (a source bag MAY be a read-only library layer). */
  storeForBag(bagId: string): LarTiddlerStore | null {
    return this.layers.find((l) => l.bagId === bagId)?.store ?? this.beside.get(bagId) ?? null;
  }

  /** The store of the bag's WRITABLE layer, or null — the no-`reach` wiki-island
   *  residency WRITE path. A residency write to a bag with no writable layer
   *  resolves null: the executor fails loud (a residency ACTION MUST NOT shadow
   *  up to the default writable — that is the misroute, distinct from a user
   *  edit's Law-4 copy-up which still rides put()'s case-(b)). */
  writableStoreForBag(bagId: string): LarTiddlerStore | null {
    const layer = this.layers.find((l) => l.bagId === bagId);
    return layer === undefined ? this.beside.get(bagId) ?? null : layer.writable ? layer.store : this.layers.find((l) => l.bagId === bagId && l.writable)?.store ?? null;
  }

  /** BagId of the layer that receives unbagged writes — i.e. the last-
   *  registered layer with `writable:true` AND `defaultWritable !== false`.
   *  Returns null when no default writable layer is registered. */
  defaultWritableBagId(): string | null {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const l = this.layers[i]!;
      if (l.writable && l.defaultWritable !== false) return l.bagId;
    }
    return null;
  }

  /** Read the highest-priority LIVE (non-tombstoned) record for a title.
   *  Standard composite.get() returns the first non-null result including
   *  tombstones — useful when a caller needs to know about deletions.
   *  getLive() is the variant ceremonies use when "is the tiddler actually
   *  there right now" matters (MOVE source-detection, draft-from).
   *
   *  Residency Model — **kāpae semantics**: a tombstone in a
   *  higher-priority bag stops the cascade rather than falling through. A
   *  tombstone-in-HIGH means "intentionally hidden at this priority"; lower
   *  bags do not surface. Anti-pattern #3 defense (kāpae resurrection —
   *  OverlayFS / Docker layer pattern adapted to multi-bag CRDT). */
  async getLive(title: string): Promise<LarTiddlerRecord | null> {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec = await layer.store.get(title);
      if (rec === null) continue;          // truly absent — fall through
      if (rec.meta?.deleted) return null;  // tombstone — intentionally hidden, stop
      if (this.residency) void Promise.resolve(this.residency.touch(layer.bagId));
      return rec;
    }
    return null;
  }

  /** Bag ids of every layer currently holding a non-tombstoned record for the
   *  given title. Highest-priority bag appears first (recipe-presence order).
   *  Used by the `where` ceremony — recipe-presence preview before promotion. */
  async listBagsHolding(title: string): Promise<string[]> {
    const out: string[] = [];
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec = await layer.store.get(title);
      if (rec && !rec.meta?.deleted) out.push(layer.bagId);
    }
    return out;
  }

  /**
   * Residency Model — return every (bagId, record) pair holding a
   * non-tombstoned manifestation of `title`, ordered highest-priority first.
   *
   * Surfaces multi-bag residency for inspection (lar:///engine.residency.resolves)
   * and for downstream tooling that needs the full set of Manifestations.
   * Pairs with resolveTopmost() which returns only the winning pair.
   *
   * Meme: lar:///ha.ka.ba/lararium/api/residency-model
   */
  async resolveAll(title: string): Promise<Array<{ bagId: string; record: LarTiddlerRecord }>> {
    const out: Array<{ bagId: string; record: LarTiddlerRecord }> = [];
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec = await layer.store.get(title);
      if (rec && !rec.meta?.deleted) out.push({ bagId: layer.bagId, record: rec });
    }
    return out;
  }

  /**
   * Residency Model — return the winning (bagId, record) pair for `title`
   * per recipe priority, or null when no live residency exists.
   *
   * Equivalent to getLive() but carries the source bag for operator-visible
   * coordinate surface. The CSS DevTools Computed-panel analog at the data
   * layer; a wiki's connector answers it as `wiki.bagOf`.
   *
   * Residency Model — **kāpae semantics**: tombstone in a
   * higher-priority bag stops the cascade and returns null. Anti-pattern #3
   * defense (kāpae resurrection). For multi-residency presence-reporting
   * that ignores the shadow, call `resolveAll(title)` instead.
   *
   * Meme: lar:///ha.ka.ba/lararium/api/residency-model
   */
  async resolveTopmost(title: string): Promise<{ bagId: string; record: LarTiddlerRecord } | null> {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec = await layer.store.get(title);
      if (rec === null) continue;          // truly absent — fall through
      if (rec.meta?.deleted) return null;  // tombstone — intentionally hidden, stop
      if (this.residency) void Promise.resolve(this.residency.touch(layer.bagId));
      return { bagId: layer.bagId, record: rec };
    }
    return null;
  }

  /**
   * The record the composition resolves for `title`, a tombstone INCLUDED: the topmost layer holding any
   * record for it, with the bag and the heads that record was read at (kāpae: a tombstone above shadows
   * every live record below). Null when no layer holds a record. A reader the wiki shore lands waves from,
   * so a lower layer's record never lands over a higher layer's.
   */
  async resolveLayered(title: string): Promise<{ bagId: string; record: LarTiddlerRecord; heads?: readonly string[] } | null> {
    const found = await this._resolveLayerRecord(title);
    return found ? { bagId: found.layer.bagId, record: found.record, ...(found.heads !== undefined ? { heads: found.heads } : {}) } : null;
  }

  /**
   * `resolveLayered` with no await, for a listener that must answer inside the store's own notify. Undefined where some layer
   * offers no synchronous read, so the caller keeps what it holds rather than guess.
   */
  standsNow(title: string): { bagId: string; record: LarTiddlerRecord } | null | undefined {
    // lar:///engine.residency.resolves keeps a lower silent layer from hiding a record that already answered above it.
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const read = (layer.store as LarTiddlerStore & { readNow?: (title: string) => LayerReading }).readNow;
      if (read === undefined) return undefined;
      const { record } = read.call(layer.store, title);
      if (record !== null) return { bagId: layer.bagId, record };
    }
    return null;
  }

  /** lar:///engine.residency.resolves reads each layer in priority order and names one that cannot answer now. */
  residencyNow(title: string): Array<{ bagId: string; record: LarTiddlerRecord | undefined }> {
    const held: Array<{ bagId: string; record: LarTiddlerRecord | undefined }> = [];
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const read = (layer.store as LarTiddlerStore & { readNow?: (title: string) => LayerReading }).readNow;
      if (read === undefined) { held.push({ bagId: layer.bagId, record: undefined }); continue; }
      const { record } = read.call(layer.store, title);
      if (record !== null) held.push({ bagId: layer.bagId, record });
    }
    return held;
  }

  /** The layer whose store holds these heads in its history: the bag a handed-back `base` names, or null where none does. */
  layerHolding(heads: readonly string[]): CompositeLayer | null {
    return this.layers.find((layer) => layer.store.holdsHeads?.(heads) === true) ?? null;
  }

  /**
   * Residency Model — list bag IDs that explicitly tombstone `title`,
   * ordered highest-priority first. Sibling of resolveAll (presence report);
   * surfaces the kāpae hides for operator-visible coordinate
   * inspection. A title may BOTH appear in resolveAll (live in lower bags)
   * AND in listKapaeBags (hidden by upper-bag kāpae) when an
   * operator deaccessions in a high-priority bag while lower bags retain
   * their copies — that combination signals "topmost reader sees nothing
   * but the union catalog still holds the title."
   */
  async listKapaeBags(title: string): Promise<string[]> {
    const out: string[] = [];
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i]!;
      const rec = await layer.store.get(title);
      if (rec && rec.meta?.deleted) out.push(layer.bagId);
    }
    return out;
  }

  subscribe(fn: (change: LarTiddlerChange) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /**
   * Register a MemeProjection across all layers.
   *
   * Fans the projection to each layer's `addProjection?` (AutomergeDocStore
   * routes through MemeProvider — debounce, changeset, onSyncComplete).
   * Layers without `addProjection` fall back to their plain `subscribe()`.
   *
   * Returns a combined unsubscribe function.
   *
   * Causal-islands law: each island (doc) delivers changes through its own
   * MemeProvider so debounce and onSyncComplete remain per-island — a slow
   * corpus island cannot gate a fast wiki island.
   */
  addProjection(p: MemeProjection): () => void {
    const unsubs: Array<() => void> = this.layers.map((layer) =>
      typeof layer.store.addProjection === "function"
        ? layer.store.addProjection(p)
        : layer.store.subscribe((change) => p.onUriChanged(change)),
    );
    // Store so future addLayer() calls fan this projection to new layers.
    this.projections.set(p, unsubs);
    return () => {
      for (const u of unsubs) u();
      this.projections.delete(p);
    };
  }

  get layerCount(): number { return this.layers.length; }
  get layerIds(): string[] { return this.layers.map((l) => l.bagId); }

  /**
   * Fold the island's OWN resolved surface into causal-stamped entries — a THIN pass over the
   * existing `listVisible` → `resolveTopmost` cascade, no new iterator abstraction. Each title
   * resolves to its TOPMOST live manifestation (kāpae-honored: a higher-bag tombstone stops the
   * cascade, so a hidden title never surfaces), and each entry carries the answering bag plus a
   * causal stamp — the layer's Automerge `getHeads()` (null for stores with no CRDT backing) and
   * the record's `changeId` — so a snapshot reader knows AS-OF-WHICH-log it read (no global now).
   *
   * The read scopes to THIS composite's registered bagStack alone (local-first): it never reaches
   * across islands. A wiki-sensorium projection folds this into its per-tiddler planes.
   */
  async entries(): Promise<CompositeEntry[]> {
    const entries = await sideBySide(await this.listVisible(), READS_IN_FLIGHT, async (title): Promise<CompositeEntry | null> => {
      const top = await this.resolveTopmost(title);
      if (!top) return null;   // a title tombstoned at the top drops out (kāpae) — never surfaced
      const store = this.layers.find((l) => l.bagId === top.bagId)?.store;
      const heads = typeof store?.getHeads === "function" ? await store.getHeads() : null;
      return { title, bagId: top.bagId, record: top.record, heads, changeId: top.record.meta?.changeId ?? null };
    });
    return entries.filter((entry) => entry !== null);
  }
}
