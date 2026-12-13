/**
 * MemeProvider — coalescing fan-out layer between an Automerge DocHandle
 * and multiple typed projections (TW5 wiki, disk write-back, canvas, MCP).
 *
 * Motivation:
 *   Automerge replays all historical patches to new vessels on connect. Without
 *   coalescing, each patch fires every subscriber: the same URI gets deserialized
 *   8+ times, TW5 accumulates hundreds of addTiddler calls before its first
 *   refresh, and disk write-back hammers the filesystem redundantly.
 *
 * Contract:
 *   - Caller owns the document and feeds raw patches via handleChange().
 *   - Each projection receives state envelopes with the record, bag, and heads
 *     read together at delivery time.
 *   - After initial replay settles, caller calls markSyncComplete(); pending
 *     projection work drains before onSyncComplete fires.
 *
 * Isomorphic: zero Automerge import. Works identically in Node and browser.
 * Lives in @lararium/mesh so @dreamdeck/app, @lararium/node, and future packages
 * all share one implementation without circular dependencies.
 */

import type { LarTiddlerRecord, LarTiddlerChange, ChangeOrigin, MemeProjection, RawPatch } from "./tiddler-store.js";
import { CoalesceSeat } from "./nalu/coalesce.js";
import { islandTap } from "./nalu/wave.js";
import { yieldToHost } from "./host-task.js";
import { neverSyncs } from "./lar-uris.js";
export type { MemeProjection, RawPatch } from "./tiddler-store.js";

/** One change event's claim on a title's debounced wave: who wrote it, and whether the store already fired the writer's own envelope. */
interface Wave { readonly origin: ChangeOrigin; readonly redelivery: boolean }

/**
 * Join a change event into a title's pending wave. The latest event names the origin, as before, except that a
 * redelivery never covers news: a pending wave from a remote or sync merge keeps its origin and stays unmarked, so the
 * coalesced delivery still reads as the merge it carries. A wave reads a redelivery only while every event in it was one.
 */
function joinWave(pending: Wave | undefined, next: Wave): Wave {
  if (pending && !pending.redelivery && next.redelivery) return pending;
  return next;
}

// ---------------------------------------------------------------------------
// MemeProvider
// ---------------------------------------------------------------------------

export class MemeProvider {
  private readonly _projections = new Set<MemeProjection>();
  /** Per-title waves owed to the projections that declare no changeset. */
  private readonly _pending     = new Map<string, Wave>();
  /** The per-title path: a title fires once the host comes back, so every patch one host task carried (a replay lands
   *  8 to 50 per URI) folds into one call; a mark during the run owes one more. No timer holds a title. */
  private readonly _titleGate = new CoalesceSeat<string>({
    run: (uri) => this._flushTitle(uri),
    yieldPort: yieldToHost,
    report: (error, uri) => console.error("[MemeProvider] title flush failed:", uri, error),
    lanes: "per-key",
    start: "host-task",
    wave: islandTap("meme-title", () => this._getBag?.() ?? "automerge"),
  });
  /** Set of island IDs whose initial replay has settled. Default island: "automerge". */
  private readonly _syncComplete = new Set<string>();

  /** Per-bag accumulator for the gated changeset path — retain each touched URI's origin and read
   *  its current record and heads together when the changeset leaves. */
  private readonly _changesetPending = new Map<string, { touched: Map<string, Wave> }>();
  /** The Automerge-boundary nalu (the 5th shore): coalesce a storm of changeset emissions per bag,
   *  storm-safe by the host yield alone (each host task's flood leaves as one changeset; none starves the re-projection). */
  private readonly _changesetGate = new CoalesceSeat<string>({
    run: (bagId) => this._flushChangeset(bagId),
    yieldPort: yieldToHost,
    report: (error, bagId) => console.error("[MemeProvider] changeset flush failed:", bagId, error),
    lanes: "per-key",
    start: "host-task",
    wave: islandTap("meme-changeset", () => this._getBag?.() ?? "automerge"),
  });

  constructor(
    /** Reads one title's current record, unwrapped, or null where the document holds none. Called at
     *  flush time, never at patch time. */
    private readonly _getRecord: (title: string) => LarTiddlerRecord | null,
    /** Optional bag context for projections that need source-bag awareness. */
    private readonly _getBag: (() => string | undefined) | undefined,
    /** Synchronous heads snapshot paired with document reads. */
    private readonly _getHeads: () => readonly string[] | null,
  ) {}

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------

  /** Returns true after markSyncComplete() has been called for the given island (default "automerge"). */
  isSyncComplete(islandId = "automerge"): boolean { return this._syncComplete.has(islandId); }

  /**
   * Register a projection. Returns an unsubscribe function.
   *
   * If markSyncComplete() has already fired (late registration — e.g. an adaptor
   * created after initMemeRepo returns), onSyncComplete is called immediately so
   * the projection enters its live state rather than buffering indefinitely.
   */
  addProjection(p: MemeProjection): () => void {
    this._projections.add(p);
    // Late registration — fire onSyncComplete for every already-complete island.
    for (const islandId of this._syncComplete) {
      try { p.onSyncComplete?.(islandId); }
      catch (e) { console.error("[MemeProvider] projection error in late onSyncComplete:", e); }
    }
    return () => this._projections.delete(p);
  }

  // ---------------------------------------------------------------------------
  // Patch ingestion — call from handle.on("change", ...)
  // ---------------------------------------------------------------------------

  /**
   * Feed the patches of one change event. A projection that declares `onChangeset` receives each bag's
   * gathered events as one array of complete state envelopes; any other receives one coalesced call
   * per title.
   *
   * EVERY TITLE A DOCUMENT HOLDS FANS OUT. The save cascade routes more than `lar:` titles into a
   * document (an ordinary title, a system title, a personal-layer title, a draft under any title), and
   * whatever a writer lands there a reader's open wiki must receive. One class stays home: a title that
   * never persists (`neverSyncs`: the device-only `$:/temp/` plane and the volatile VM plane). No lawful
   * writer lands one in a document, so a peer's document that carries one names a fault at that peer,
   * and this shore does not spread it.
   */
  handleChange(patches: RawPatch[], origin: ChangeOrigin, redelivery = false): void {
    // Collect all touched URIs from this Automerge change() transaction.
    const touched = new Set<string>();
    for (const p of patches) {
      const key = p.path[0];
      if (typeof key !== "string" || key === "" || neverSyncs(key)) continue;
      touched.add(key);
    }
    if (touched.size === 0) return;

    // ONE EVENT, ONE GRAIN. A change event applies whole store changes, so its touched set never cuts a
    // family (a root, its children and its orphans' tombstones ride one change). A projection that declares
    // `onChangeset` receives the union of the events gathered for its bag as ONE array, so a shore can land
    // it with no turn handed to the host in between. The gate's max wait guarantees progress under an
    // unbroken flood (Mogul–Ramakrishnan receive-livelock); the union only ever grows by whole events.
    const wave: Wave = { origin, redelivery };
    const projections = [...this._projections];
    if (projections.some((p) => p.onChangeset)) {
      const bagId = this._getBag?.() ?? "automerge";
      const acc = this._changesetPending.get(bagId);
      if (acc) { for (const u of touched) acc.touched.set(u, joinWave(acc.touched.get(u), wave)); }
      else { this._changesetPending.set(bagId, { touched: new Map([...touched].map((u) => [u, wave])) }); }
      this._changesetGate.mark(bagId);
    }
    // A projection that declares no changeset keeps its per-URI path, one coalesced call per title.
    if (projections.some((p) => !p.onChangeset)) {
      for (const uri of touched) this._schedule(uri, wave);
    }
  }

  /**
   * Fire a change immediately, bypassing the coalesce. Use for local writes
   * (put / tombstone) where the caller already holds the authoritative value
   * and echo-loop guards depend on synchronous delivery.
   */
  fireImmediate(change: LarTiddlerChange): void {
    for (const p of this._projections) {
      try { p.onUriChanged(change); }
      catch (e) { console.error("[MemeProvider] projection error in onUriChanged:", e); }
    }
  }

  /**
   * Fire the envelopes of ONE store change together, bypassing the coalesce: a local family write. A
   * projection that declares `onChangeset` receives the family as one array; any other receives its
   * members in order. A family of one fires as a single change.
   */
  fireFamily(changes: readonly LarTiddlerChange[]): void {
    if (changes.length === 0) return;
    if (changes.length === 1) { this.fireImmediate(changes[0]!); return; }
    for (const p of this._projections) {
      try {
        if (p.onChangeset) p.onChangeset(changes);
        else for (const change of changes) p.onUriChanged(change);
      } catch (e) { console.error("[MemeProvider] projection error in a family fire:", e); }
    }
  }

  // ---------------------------------------------------------------------------
  // Sync-complete gate — call once after initial Automerge replay settles
  // ---------------------------------------------------------------------------

  /**
   * Signal that the initial Automerge sync replay has settled. Flushes all
   * owed titles immediately (so projections receive the full initial
   * state before onSyncComplete fires), then fires onSyncComplete on every
   * registered projection. Idempotent — safe to call more than once.
   */
  /**
   * Signal that an island's initial Automerge replay has settled.
   * Flushes every owed title (for lar: URIs in this island's replay),
   * then fires onSyncComplete(islandId) on every registered projection.
   * Idempotent per island — safe to call more than once for the same id.
   *
   * Single-doc default: islandId = "automerge".
   * M-bags: each DocHandle calls this with its own edgeIslandId after whenReady().
   */
  markSyncComplete(islandId = "automerge"): void {
    if (this._syncComplete.has(islandId)) return;
    this._syncComplete.add(islandId);

    // THE BARRIER: both seats run every owed key now, ahead of the host yield. Each run is synchronous, so the bulk
    // state lands before onSyncComplete.
    void this._titleGate.flush();
    void this._changesetGate.flush();

    for (const p of this._projections) {
      try { p.onSyncComplete?.(islandId); }
      catch (e) { console.error("[MemeProvider] projection error in onSyncComplete:", e); }
    }
  }

  /**
   * Resolve once every change fed so far has reached the projections: both seats bring each owed key due now and drain, as
   * the sync barrier does, never waiting on a host pace. A flush that waits for named heads reads its island's delivery here.
   */
  async quiet(): Promise<void> {
    await Promise.all([this._titleGate.flush(), this._changesetGate.flush()]);
  }

  // ---------------------------------------------------------------------------
  // Internal
  // ---------------------------------------------------------------------------

  private _schedule(uri: string, wave: Wave): void {
    this._pending.set(uri, joinWave(this._pending.get(uri), wave));
    this._titleGate.mark(uri);
  }

  private _flushTitle(uri: string): void {
    const wave = this._pending.get(uri);
    if (!wave) return;
    this._pending.delete(uri);
    this._fire(uri, wave);
  }

  /** Read complete current envelopes and deliver one coalesced changeset per bag. */
  private _flushChangeset(bagId: string): void {
    const acc = this._changesetPending.get(bagId);
    if (!acc || acc.touched.size === 0) return;
    this._changesetPending.delete(bagId);
    const bag = this._getBag?.();
    const heads = this._getHeads() ?? undefined;
    const changes: LarTiddlerChange[] = [];
    for (const [uri, { origin, redelivery }] of acc.touched) {
      changes.push({
        title: uri,
        record: this._getRecord(uri),
        origin,
        ...(redelivery ? { redelivery: true as const } : {}),
        ...(bag !== undefined ? { bag } : {}),
        ...(heads !== undefined ? { heads } : {}),
      });
    }
    for (const p of this._projections) {
      if (p.onChangeset) {
        try { p.onChangeset(changes); }
        catch (e) { console.error("[MemeProvider] projection error in onChangeset:", e); }
      }
    }
  }

  private _fire(uri: string, { origin, redelivery }: Wave): void {
    const record = this._getRecord(uri);
    const bag = this._getBag?.();
    const heads = this._getHeads() ?? undefined;
    const change: LarTiddlerChange = { title: uri, record, origin, ...(redelivery && { redelivery: true as const }), ...(bag !== undefined && { bag }), ...(heads !== undefined && { heads }) };
    for (const p of this._projections) {
      // A projection that declares a changeset received this title in its bag's union already.
      if (p.onChangeset) continue;
      try { p.onUriChanged(change); }
      catch (e) { console.error("[MemeProvider] projection error in onUriChanged:", e); }
    }
  }
}
