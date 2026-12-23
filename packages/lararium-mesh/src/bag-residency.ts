/**
 * Bag residency — how a vessel STOWS what it carries (`BagStowage`).
 *
 * Stowage names the discipline this module performs: a vessel decides what rides to hand and what
 * strikes down into the hold, and re-arranges that as the voyage runs. Cargo wanted soon stows
 * accessible; cargo for the last port goes deep. Here a touched grain rides hot, an idle one cools,
 * and the caps bound how much stays broken out at once — the same discipline under its own name.
 *
 * `bag` carries TW5's meaning unchanged (bags + recipes, the upstream house's own load-bearing
 * myth), so a reader arriving from TiddlyWiki reads this surface without translation.
 *
 * ONE FILE, ONE QUESTION. This module answers how a vessel STOWS what it holds, and nothing else. A
 * federation-authority doctrine once shared its file and shared none of its types, functions, or
 * imports — a single name over two unrelated questions, which is the shape that lets a reader carry an
 * assumption from one half into the other.
 *
 * Model: a two-state thermal axis in ʻōlelo Hawaiʻi — wela (hot) / anu (cold) — plus an orthogonal
 * pin flag. The `warm` (mahana) middle tier stands cut: a suspended Worker still holds its heap, so
 * warm never shed the memory this model exists to bound.
 *
 * Canon: lar:///ha.ka.ba/lararium/api/residency-tiers
 */


/** A bag's URL — Automerge doc URL, e.g. "automerge:abc123…". */
export type BagUrl = string;

/**
 * Residency TEMPERATURE of an island/bag — the thermal axis, in ʻōlelo Hawaiʻi.
 *
 * Canon: lar:///ha.ka.ba/lararium/api/residency-tiers
 *
 *   wela ("hot")  — live + reacting; handle in cache; the island's Worker runs.
 *   anu  ("cold") — torn down; URL known, doc not loaded; resume by spawn + `ea`.
 *
 * TWO states only, no `warm` (mahana) middle tier: a suspended Worker
 * still holds its heap, so warm would NOT shed the memory this model exists to
 * bound, and it carries no actor-system precedent (the Orleans/Akka two-state
 * virtual-actor model). Reintroduce only behind a measured resume-cost problem
 * AND a real memory-shedding suspend (isolate evicted, handle-cache retained).
 *
 * `pinned` is NOT a temperature — it is an ORTHOGONAL flag ("exempt from
 * cooling"), kupono-aligned with Orleans `[KeepAlive]` / Android foreground.
 * See `isPinned()`. A pinned bag is wela and stays wela.
 *
 * Transition VERBS wear Hawaiian (the-lararium-hud.md doctrine):
 *   - `hoʻoanu`  ("to cool") — wela → anu. `IslandMsg_HooAnu` drives the island
 *     side; `cool()` drives this bookkeeping side.
 *   - `hoʻowela` ("to heat") — anu → wela. `touch()` heats a bag back to live;
 *     resume re-acquires the handle via repo.find() + the island `ea` handshake.
 */
export type ResidencyTemperature = "wela" | "anu";

/**
 * WHY a bag went cold. `anu` arrives from causes the temperature alone cannot tell apart, and the
 * axis that matters is WHAT THE FACT IS ABOUT — never which mechanism happened to fire:
 *   · `unfed`     — nobody made an offering: untouched past `idle`, or starved outright. A fact
 *                   about the GRAIN.
 *   · `reclaimed` — this vessel took the memory back: an LRU cap trim, or an explicit evict request
 *                   from the daemon. A fact about THIS VESSEL'S RESOURCES, and about nothing else.
 * A reader converting temperature into a claim about a polity must consult this first — a reclaim
 * licenses no such claim (see `deriveCabalRealmLiveness`). Both mechanisms that reclaim share one
 * name because they share the only property a reader may act on.
 */
export type CoolingCause = "unfed" | "reclaimed";

/**
 * A bag's residency derives from the islands whose recipes reference it: if ANY
 * referencing island is `wela`, the bag is `wela`; otherwise `anu`. No
 * referencing island → anu. The collapse rule — bags carry no
 * independent tier; their temperature is reachability from a live island root.
 */
export function deriveBagTemperature(
  islandTemps: readonly ResidencyTemperature[],
): ResidencyTemperature {
  return islandTemps.includes("wela") ? "wela" : "anu";
}

/** Snapshot of one bag's residency record. */
export interface BagResidencyEntry {
  readonly url:          BagUrl;
  readonly temperature:  ResidencyTemperature;   // "wela" | "anu"
  readonly pinned:       boolean;  // orthogonal flag — exempt from cooling
  readonly idleFor:      number;   // the stowage clock's reading minus the last touch, in its own unit (rolls, or touches)
  readonly pinReason?:   string;   // the wiki hold's or the lit hold's reason
  readonly syncActive?:  boolean;  // true when peers are mid-replication
}

/** Stats summary for `lares residency` instrumentation. */
export interface BagResidencyStats {
  /** Which clock `idleFor` counts in: the realm's roll count, or this stowage's own touch count. An idle
   *  span crosses the boundary as a count with its clock kind, never as an instant. */
  readonly clockKind: "realm" | "touches";
  readonly pinned:   readonly BagUrl[];
  readonly wela:     readonly BagResidencyEntry[];   // unpinned live (hot) entries
  readonly anuCount: number;                         // cold (URL known, unloaded)
  readonly hotCap:   number;                         // cap on unpinned-wela residents
}

/** The default grain type — a bag (an Automerge doc). A wiki-island grain rides
 *  the SAME collector under `grainType: "wiki"`, so one directory + one policy
 *  bounds both, with per-type caps (the F2 collapse: fewer parts, one collector). */
export const DEFAULT_GRAIN_TYPE = "bag";

// The vessel-resource dials — named ONCE here (the residency model's home) so node +
// browser vessels reference the registry instead of each re-inlining the same magic
// numbers. A vessel scales a dial by passing an override; absent one, it reads these.
/** Default soft cap on unpinned-wela (live) `bag`-grain residents. */
export const DEFAULT_HOT_CAP = 32;
/** Idle threshold in the clock's own unit: ROLLS when a realm clock rides in (the ahi-kā yardstick reads a realm cold
 *  only against its own pace), otherwise TOUCHES this stowage took since the grain's last one. Never a calendar. */
export const DEFAULT_IDLE_ROLLS = 8;

export interface BagStowageOptions {
  /** Soft cap on unpinned-wela (live) `bag`-grain count. Default 32. Pinned grains
   *  are exempt and do not count against the cap. This is the `bag`-type dial; other
   *  grain types override it via `typeCaps`. */
  readonly hotCap?:     number;
  /** Per-grain-type soft caps — the F2 per-type dials over the ONE collector (e.g.
   *  `{ wiki: 4 }` bounds live wiki islands independently of bags). A type absent
   *  here falls back to `hotCap`. `bag` always reads `hotCap`. */
  readonly typeCaps?:   Readonly<Record<string, number>>;
  /** Idle threshold in the CLOCK's own unit: rolls when a realm clock rides in (`clock`), touches otherwise. A wela
   *  grain untouched longer than this cools to anu. */
  readonly idle?:       number;
  /** THE REALM'S OWN CLOCK — a monotonic count (rolls) the realm advances by feeding. A logical epoch
   *  accrues no silence on its own (lamplighters), so a day of wall-quiet ages nothing while three rolls
   *  in one instant age three. Absent, the stowage counts its own touches and names it (`clockKind`). */
  readonly clock?:      () => number;
  /** Hook called when heating anu → wela (hoʻowela). Wires into repo.find() (bag)
   *  or mountWiki (wiki). The grain type routes the right activation. */
  readonly onHydrate?:  (url: BagUrl, grainType: string) => Promise<void>;
  /** Hook called when cooling wela → anu (hoʻoanu). Compact-then-drop (bag) or
   *  unmountWiki (wiki); the grain type routes the right deactivation. Until
   *  automerge-repo#358 lands a public eviction API the actual bag handle drop
   *  stays a TODO inside the hook impl. */
  readonly onEvict?:    (url: BagUrl, grainType: string) => Promise<void>;
}

/** Internal per-grain residency state (single-map model). */
interface ResidencyState {
  temperature: ResidencyTemperature;
  /** Exempt from cooling: a wiki hold stands (`held`) or a lit face holds the grain (`lit`). Derived, never set alone. */
  pinned:      boolean;
  /** A wiki hold stands: the activation cap's hold grant over a wiki grain. */
  held:        boolean;
  /** The lit holders (a lit face's group) whose lit life holds this grain warm; each ends with its own face. */
  lit:         Set<string>;
  lastTouched: number;
  /** Something rests in this grain's own memory alone (`keepMemory`): quiet never cools it, and its kind's cap still may. Ends as it cools. */
  remembers?:  boolean;
  /** Grain type — `bag` (default) or `wiki`. Selects the per-type cap + the
   *  onHydrate/onEvict routing. Set on first registration; never changes. */
  grainType:   string;
  pinReason?:  string;
  syncActive?: boolean;
  /** Transient: set while an async `onEvict` is in flight. A concurrent touch /
   *  sync-start / pin clears it, which aborts the cool (TOCTOU guard). */
  evicting?:   boolean;
  /** Why this bag is `anu`. Cleared on re-warm, so a live bag never carries a stale cause. */
  cooledBy?:   CoolingCause;
}

/**
 * BagStowage — owns the residency state for one vessel's bags.
 *
 * Single-map model: every known bag carries a `ResidencyState`
 * (temperature + orthogonal pin flag). Temperature moves wela ↔ anu
 * via touch/cool; pin is set independently and exempts a bag from cooling.
 *
 * NOTE: this is the bag-level bookkeeping mechanism the Island Pool drives.
 * Bag temperature ultimately DERIVES from the warmest
 * referencing island (`deriveBagTemperature`); this manager records and bounds
 * that derived state plus the LRU/idle sweeper that frees handles.
 */
export class BagStowage {
  private readonly _bags = new Map<BagUrl, ResidencyState>();
  private readonly hotCap:          number;
  private readonly typeCaps:        Readonly<Record<string, number>>;
  private readonly idle:            number;
  private readonly clock:           () => number;
  /** Which clock decides idle: the realm's rolls, or this stowage's own touch count. */
  readonly clockKind: "realm" | "touches";
  private readonly onHydrate?:      (url: BagUrl, grainType: string) => Promise<void>;
  private readonly onEvict?:        (url: BagUrl, grainType: string) => Promise<void>;
  private sweepInFlight = false;
  /** An edge asked for a sweep (`requestSweep`) that no sweep has yet answered. */
  private sweepOwed = false;
  private sweepDrain: Promise<void> | null = null;
  private _touches = 0;

  constructor(opts: BagStowageOptions = {}) {
    this.hotCap          = opts.hotCap          ?? DEFAULT_HOT_CAP;
    this.typeCaps        = opts.typeCaps        ?? {};
    // Absent a realm clock, idle counts this stowage's own touches: every touch is an event, and a grain
    // cools once enough touches passed it by. No wall reading decides.
    this.clockKind       = opts.clock ? "realm" : "touches";
    this.clock           = opts.clock ?? (() => this._touches);
    this.idle            = opts.idle ?? DEFAULT_IDLE_ROLLS;
    if (opts.onHydrate) this.onHydrate = opts.onHydrate;
    if (opts.onEvict)   this.onEvict   = opts.onEvict;
  }

  /** One touch's reading: a touch counts itself on the stowage's own clock when no realm clock rides in. */
  private _stamp(): number {
    this._touches++;
    return this.clock();
  }

  /** The soft cap for a grain type — `bag` reads `hotCap`; other types read their
   *  `typeCaps` dial, falling back to `hotCap` when unset. */
  private _capForType(grainType: string): number {
    if (grainType === DEFAULT_GRAIN_TYPE) return this.hotCap;
    return this.typeCaps[grainType] ?? this.hotCap;
  }

  private _ensure(url: BagUrl, grainType: string = DEFAULT_GRAIN_TYPE): ResidencyState {
    let s = this._bags.get(url);
    if (!s) {
      s = { temperature: "anu", pinned: false, held: false, lit: new Set(), lastTouched: this._stamp(), grainType };
      this._bags.set(url, s);
    }
    return s;
  }

  private _entry(url: BagUrl, s: ResidencyState, now: number): BagResidencyEntry {
    return {
      url,
      temperature: s.temperature,
      pinned:      s.pinned,
      idleFor:     now - s.lastTouched,
      ...(s.pinReason  !== undefined && { pinReason:  s.pinReason  }),
      ...(s.syncActive !== undefined && { syncActive: s.syncActive }),
    };
  }

  /** Pin a bag — exempt it from cooling (orthogonal flag). An anu bag heats to
   *  wela (hydrate); a wela bag stays resident and gains the flag. */
  async pin(url: BagUrl, reason?: string, grainType: string = DEFAULT_GRAIN_TYPE): Promise<void> {
    const wasCold = (this._bags.get(url)?.temperature ?? "anu") === "anu";
    const s = this._ensure(url, grainType);
    s.held = true;
    s.pinned = true;
    if (reason !== undefined) s.pinReason = reason;
    if (wasCold) {
      s.temperature = "wela";
      s.lastTouched = this._stamp();
      if (this.onHydrate) await this.onHydrate(url, s.grainType);
    }
  }

  /** Clear the pin flag. Temperature is unchanged — the doc still lives in RAM
   *  (hot/warm); it simply becomes a cooling candidate again. */
  unpin(url: BagUrl): void {
    const s = this._bags.get(url);
    if (!s || !s.held) return;
    s.held = false;
    s.pinned = s.lit.size > 0;
    if (!s.pinned) { delete s.pinReason; this.requestSweep(); }
  }

  /**
   * A lit face holds each grain it needs warm for its lit life: the system bags and the face's own planes stay warm because
   * a face stands lit, never because a pin entry says so. An anu grain heats to wela (hydrate); a wela grain stays resident.
   * The hold ends with `dropLit(holder)` at the face's close, and a grain another lit face still holds stays warm.
   */
  async holdLit(holder: string, urls: readonly BagUrl[], grainType: string = DEFAULT_GRAIN_TYPE): Promise<void> {
    for (const url of urls) {
      const wasCold = (this._bags.get(url)?.temperature ?? "anu") === "anu";
      const s = this._ensure(url, grainType);
      s.lit.add(holder);
      s.pinned = true;
      if (s.pinReason === undefined) s.pinReason = `lit:${holder}`;
      if (wasCold) {
        s.temperature = "wela";
        s.lastTouched = this._stamp();
        if (this.onHydrate) await this.onHydrate(url, s.grainType);
      }
    }
  }

  /** End every hold one lit face carries. A grain no other lit face holds and no wiki hold stands over becomes a cooling candidate. */
  dropLit(holder: string): void {
    let freed = false;
    for (const s of this._bags.values()) {
      if (!s.lit.delete(holder)) continue;
      s.pinned = s.held || s.lit.size > 0;
      if (!s.pinned) { delete s.pinReason; freed = true; }
    }
    if (freed) this.requestSweep();
  }

  /** A grain whose own memory holds something no document rests stays past its idle count, and gives its place up at the cap like
   *  any other: its kind's oldest goes first. A cold grain keeps none. */
  keepMemory(url: BagUrl): void {
    const s = this._bags.get(url);
    if (s?.temperature === "wela") s.remembers = true;
  }

  /** Note that a bag was just touched (read or write) — `hoʻowela` to wela.
   *  Heats anu → wela via onHydrate (only when it was cold); bumps lastTouched.
   *  Triggers an LRU trim when adding pushes resident count past hotCap. */
  async touch(url: BagUrl, grainType: string = DEFAULT_GRAIN_TYPE): Promise<void> {
    const wasCold = (this._bags.get(url)?.temperature ?? "anu") === "anu";
    const s = this._ensure(url, grainType);
    if (wasCold && this.onHydrate) await this.onHydrate(url, s.grainType);
    s.temperature = "wela";
    s.lastTouched = this._stamp();
    delete s.evicting;            // cancel any in-flight cool — grain is live again
    delete s.cooledBy;            // a fed bag carries no verdict about why it was once cold
    await this.enforceCap();
    // Where the stowage counts its own touches, this touch moved the clock every other grain ages by.
    if (this.clockKind === "touches") this.requestSweep();
  }

  /** Register a URL we know about but haven't loaded. No-op if already known (never cools a live
   *  grain).
   *
   *  `cause` says WHICH cold this is, and the two callers own different facts. Oracle traversal
   *  passes none: it saw a `tiddler.text → automerge:URL` pointer and holds no reading behind it,
   *  which is blindness. A founding rite passes `"unfed"`: it knows the grain was born and that
   *  nobody has made the first offering, which is a fact about the grain. Readers that convert
   *  temperature into a verdict depend on the difference. */
  registerCold(url: BagUrl, grainType: string = DEFAULT_GRAIN_TYPE, cause?: CoolingCause): void {
    if (this._bags.has(url)) return;
    const s: ResidencyState = { temperature: "anu", pinned: false, held: false, lit: new Set(), lastTouched: this._stamp(), grainType };
    if (cause) s.cooledBy = cause;
    this._bags.set(url, s);
  }

  /** `hoʻoanu` — cool a wela bag to anu (compact-then-drop the handle).
   *  Refuses pinned bags and bags mid-replication (automerge-repo#358).
   *
   *  TOCTOU guard: `onEvict` is async; a concurrent `touch` (hoʻowela), pin, or
   *  sync-start may land during the await. We raise a transient `evicting` flag
   *  before the await; touch/pin/setSyncActive clear it. If it was cleared (or
   *  the bag began syncing / got pinned) we abort the drop — never clobber a
   *  freshly-live bag (the llama.cpp `unload_lru` race). `onEvict` MUST be
   *  idempotent: if a cool aborts after onEvict ran, the bag stays wela and the
   *  next sweep retries. Returns true only when the bag actually moved to anu. */
  async cool(url: BagUrl, cause: CoolingCause = "unfed"): Promise<boolean> {
    const s = this._bags.get(url);
    if (!s || s.pinned || s.temperature === "anu" || s.syncActive) return false;
    s.evicting = true;
    if (this.onEvict) await this.onEvict(url, s.grainType);
    const after = this._bags.get(url);
    if (!after || !after.evicting || after.pinned || after.syncActive) {
      if (after) delete after.evicting;
      return false;   // raced — a touch / pin / sync-start cleared the intent
    }
    after.temperature = "anu";
    after.cooledBy = cause;
    delete after.remembers;
    delete after.evicting;
    delete after.syncActive;
    return true;
  }

  /** Count of UNPINNED wela (live) grains of a type. Pinned grains are exempt from
   *  cooling and do NOT count against the cap (preserves pre-collapse semantics where
   *  `_hot` excluded pinned). The per-type cap bounds this number. */
  private residentCount(grainType: string): number {
    let n = 0;
    for (const s of this._bags.values())
      if (!s.pinned && s.temperature === "wela" && s.grainType === grainType) n++;
    return n;
  }

  /** LRU trim — per grain type, while unpinned-wela of that type > its cap, cool the
   *  oldest evictable grain of that type. Each type bounds independently (the F2
   *  per-type dials over the ONE collector): a wiki flood never evicts a live bag. */
  private async enforceCap(): Promise<void> {
    const types = new Set<string>();
    for (const s of this._bags.values()) if (!s.pinned && s.temperature === "wela") types.add(s.grainType);
    for (const grainType of types) {
      const cap = this._capForType(grainType);
      while (this.residentCount(grainType) > cap) {
        const target = this._oldestWela(grainType);
        if (!target) break;        // every wela grain of this type is pinned or mid-sync
        const ok = await this.cool(target, "reclaimed");
        if (!ok) break;            // race or refusal — bail; next sweep retries
      }
    }
  }

  /** Total UNPINNED wela grains across all types — the sweep's evicted-delta base. */
  private _totalResidentCount(): number {
    let n = 0;
    for (const s of this._bags.values()) if (!s.pinned && s.temperature === "wela") n++;
    return n;
  }

  /** Oldest unpinned, non-syncing wela grain of a type, or null. */
  private _oldestWela(grainType: string): BagUrl | null {
    let oldestUrl: BagUrl | null = null;
    let oldestAt  = Infinity;
    for (const [url, s] of this._bags) {
      if (s.pinned || s.syncActive || s.temperature !== "wela" || s.grainType !== grainType) continue;
      if (s.lastTouched < oldestAt) {
        oldestAt  = s.lastTouched;
        oldestUrl = url;
      }
    }
    return oldestUrl;
  }

  /**
   * Ask for a sweep on a causal edge: the clock moved (a realm roll the vessel heard, or a touch where the stowage counts
   * its own touches), or a grain just became a cooling candidate (a hold or a lit life ended, a sync finished). Sweeps run
   * one at a time: an edge that lands while one runs owes exactly one more after it. No tick stands, so quiet wall time
   * cools nothing; the count alone decides idleness.
   */
  requestSweep(): void {
    this.sweepOwed = true;
    if (this.sweepDrain) return;
    this.sweepDrain = (async () => {
      // The asking edge finishes its own turn first (a touch still stamping, a hold still releasing).
      await Promise.resolve();
      while (this.sweepOwed) {
        this.sweepOwed = false;
        try { await this.sweepOnce(); } catch (err) { console.error("[residency] sweep crashed:", err); }
      }
      this.sweepDrain = null;
    })();
  }

  /** The drain's rest: resolves once no asked sweep waits and none runs. */
  async sweepsSettled(): Promise<void> {
    while (this.sweepDrain) await this.sweepDrain;
  }

  /** One sweep pass: cool idle wela → anu (idle past `idle` on the stowage's clock), then enforce the cap.
   *  Re-entrancy-guarded so a sweep asked by hand never overlaps the drain's.
   *
   *  Known refinement (deferred, adversarial-research finding): this is pure-age
   *  LRU and so is not scan-resistant — a one-shot sweep over many bags can
   *  evict the genuine working set. A cheap second-chance reference bit
   *  (CLOCK/SIEVE) would fix it; not yet warranted at current scale. */
  async sweepOnce(): Promise<{ cooled: number; lruEvicted: number }> {
    if (this.sweepInFlight) return { cooled: 0, lruEvicted: 0 };
    this.sweepInFlight = true;
    let cooled = 0, lruEvicted = 0;
    try {
      const cutoff = this.clock() - this.idle;
      const stale: BagUrl[] = [];
      for (const [url, s] of this._bags)
        if (!s.pinned && !s.syncActive && !s.remembers && s.temperature === "wela" && s.lastTouched < cutoff)
          stale.push(url);
      for (const url of stale) if (await this.cool(url)) cooled++;
      const before = this._totalResidentCount();
      await this.enforceCap();
      lruEvicted = before - this._totalResidentCount();
    } finally {
      this.sweepInFlight = false;
    }
    return { cooled, lruEvicted };
  }

  /** Mark or unmark a bag as mid-sync. The sweeper + cool() consult this
   *  before dropping a handle (the automerge-repo#358 invariant: "don't evict
   *  while another vessel is actively replicating to us"). No-op if unknown. */
  setSyncActive(url: BagUrl, active: boolean): void {
    const s = this._bags.get(url);
    if (!s) return;
    s.syncActive = active;
    if (!active) this.requestSweep();
  }

  has(url: BagUrl): boolean {
    return this._bags.has(url);
  }

  /** Temperature of a bag (`wela` | `anu`), or null if unknown. NOTE: returns
   *  the thermal tier only — use `isPinned()` for the orthogonal pin flag. */
  tier(url: BagUrl): ResidencyTemperature | null {
    return this._bags.get(url)?.temperature ?? null;
  }

  /** Why a bag is `anu` — `null` when it is warm, unknown, or cooled before the cause was tracked.
   *  A caller reading liveness off temperature MUST pass this through; `null` means "cannot tell". */
  cooledBy(url: BagUrl): CoolingCause | null {
    const s = this._bags.get(url);
    return s && s.temperature === "anu" ? (s.cooledBy ?? null) : null;
  }

  /** The orthogonal pin flag — true if this bag is exempt from cooling. */
  isPinned(url: BagUrl): boolean {
    return this._bags.get(url)?.pinned ?? false;
  }

  pinned(): readonly BagUrl[] {
    const out: BagUrl[] = [];
    for (const [url, s] of this._bags) if (s.pinned) out.push(url);
    return out;
  }

  /** Unpinned wela (live) entries, most-recently-touched first. */
  wela(): readonly BagResidencyEntry[] {
    return this._wela(this.clock());
  }

  private _wela(now: number): BagResidencyEntry[] {
    return this._entriesAt("wela", now).sort((a, b) => a.idleFor - b.idleFor);
  }

  /** anu (cold) bag URLs — known but not loaded. */
  anu(): readonly BagUrl[] {
    const out: BagUrl[] = [];
    for (const [url, s] of this._bags) if (s.temperature === "anu") out.push(url);
    return out;
  }

  // Reports UNPINNED entries at a temperature — stats buckets (pinned / wela /
  // anu) stay disjoint, so a pinned-wela bag appears only under pinned().
  private _entriesAt(temp: ResidencyTemperature, now: number): BagResidencyEntry[] {
    const out: BagResidencyEntry[] = [];
    for (const [url, s] of this._bags)
      if (!s.pinned && s.temperature === temp) out.push(this._entry(url, s, now));
    return out;
  }

  stats(): BagResidencyStats {
    const now = this.clock();
    return {
      clockKind: this.clockKind,
      pinned:   this.pinned(),
      wela:     this._wela(now),
      anuCount: this.anu().length,
      hotCap:   this.hotCap,
    };
  }
}
