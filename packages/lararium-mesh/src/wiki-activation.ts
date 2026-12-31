/**
 * wiki-activation — the ACTIVATION-ON-REFERENCE capability (a base mesh #has cap).
 *
 * A reference to a wiki grain ACTIVATES it (Orleans virtual-actors: the grain
 * wakes on reference; the caller need not know it slept). The vessel HOLDS this
 * cap; the resolver READS it — so verb routing calls `ensureActive(wikiId)` and
 * only then places the verb, instead of rejecting a cold grain outright. A
 * cold→wela activation is a LOCAL-FIRST act on the vessel's own island (no global
 * now): it heats the grain through the ONE residency collector, which mounts a
 * cold grain (onHydrate → pool.ensureWiki) and enforces the wiki cap (onEvict →
 * pool.unmountWiki the LRU wiki), all single-flight (one sovereign body per stream).
 *
 * ONE cap, a SPECTRUM of grants (the vessel gradient): a resource-rich vessel
 * (node) advertises a high `activationCap` + `holdBudget` (concurrent multi-wiki);
 * a constrained vessel (browser) advertises a minimal grant (the daemon bag always + a
 * small active set), degrading gracefully — the resolver honors whatever grant the
 * vessel carries. The daemon bag's always-there pin holds on every grant level; the faces
 * together MAY hold up to `holdBudget` further wiki grains (vessel-resource scaled): each
 * hold belongs to the face that asked, and a full budget refuses by name, never dropping a hold.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/wiki-activation
 */

import type { WikiMountSpec } from "./wiki-recipe.js";

/** The residency collector surface the cap heats a grain through (BagStowage). */
export interface ActivationResidency {
  touch(url: string, grainType?: string): Promise<void>;
  pin(url: string, reason?: string, grainType?: string): Promise<void>;
  unpin(url: string): void;
  /** Take a grain out of the cap's count; a pinned or already cold one stays as it reads. */
  cool(url: string, cause?: "reclaimed"): Promise<boolean>;
  /** How many grains of a type take a place in its cap now: held ones take none. */
  residentCount(grainType?: string): number;
}

/** The pool surface the cap reads (VesselIslandPoolCore): liveness + spec knowledge,
 *  plus the register-spec shore the unknown-grain resolver teaches through. */
export interface ActivationPool {
  has(wikiId: string): boolean;
  knowsSpec(wikiId: string): boolean;
  registerSpec(wikiId: string, spec: WikiMountSpec, opts?: { pinned?: boolean }): void;
  ensureWiki(wikiId: string): Promise<boolean>;
  /** Hears each wiki whose spec the pool first keeps. */
  onSpecKept(listener: (wikiId: string) => void): () => void;
  /** Hears each island whose first page port opens (`true`) and whose last one leaves (`false`). */
  onPortsHeld(listener: (key: string, held: boolean) => void): () => void;
  keptSpec(wikiId: string): WikiMountSpec | null;
  keptWikis(): string[];
  /** `wake` mounts the wiki again, `held` says whether anyone holds it, and `onParked` fires where the move waits on a parked call. */
  replaceSpec(wikiId: string, spec: WikiMountSpec, by?: { readonly wake?: () => Promise<unknown>; readonly held?: () => boolean; readonly onParked?: () => void }): Promise<unknown>;
  forgetSpec(wikiId: string): Promise<void>;
  /** Hears a waking wiki lack a document no linked device holds now: at once where it does already. Answers the stop. */
  onLack(wikiId: string, hear: (slot: string) => void): () => void;
}

/**
 * Resolve a never-opened wiki's mount spec from its recipe/catalog — the UNKNOWN-grain
 * branch of activation-on-reference. The vessel supplies it over the catalog and
 * binding resolver; a refusal names the cause before the caller parks a verb.
 */
export type WikiActivationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly cause: "no-such-bag" | "record-unparsable" | "no-read-grant" | "unmounted" | "not-here-yet"; readonly detail: string };
/**
 * A refused activation as one line naming its cause, or null when the grain lives. The result is an OBJECT, so a
 * bare `if (result)` reads true for a refusal too; a caller that wants the line reads it here and carries it.
 */
export const activationRefusal = (result: WikiActivationResult): string | null =>
  result.ok ? null : `${result.cause}: ${result.detail}`;
export type WikiSpecResolution =
  | { readonly ok: true; readonly spec: WikiMountSpec }
  | { readonly ok: false; readonly cause: "no-such-bag" | "record-unparsable" | "no-read-grant" | "not-here-yet"; readonly detail: string };
export type ResolveWikiSpec = (wikiId: string) => Promise<WikiSpecResolution>;
/** Read a known wiki's slot grants again as its face's seat stands now, over the spec the pool keeps for it. */
export type RebindWikiSpec = (wikiId: string, kept: WikiMountSpec) => Promise<WikiMountSpec>;

/**
 * The vessel's activation GRANT — the spectrum point this vessel advertises.
 * `activationCap` bounds the concurrent live-wiki set (the collector's `wiki`
 * typeCap); `holdBudget` bounds the wiki grains the faces hold BESIDES the daemon bag.
 */
export interface WikiActivationGrant {
  readonly activationCap: number;
  readonly holdBudget:    number;
}

/** The refusal a hold answers when the vessel's budget stands full: no hold moves. */
export type WikiHoldResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly cause: "hold-full" | "no-such-bag" | "record-unparsable" | "no-read-grant" | "unmounted" | "not-here-yet"; readonly detail: string };

export interface WikiActivationCap {
  /**
   * Ensure a wiki grain is live, activating a cold/known grain on reference.
   * Answers success when the grain lives. A refusal carries its cause and leaves
   * no phantom resident; callers can park the verb with that cause. Whoever asks, and whatever for, the wiki starts
   * with every layer its recipe names (lar:///ha.ka.ba/memory/rulings/a-wiki-starts-in-one-procedure).
   *
   * A wiki whose words no linked device holds now keeps waking until one brings them. `now` answers its asker meanwhile
   * (`not-here-yet`), off the linked devices' own word and no clock: a door answers at once.
   */
  ensureActive(wikiId: string, opts?: { readonly now?: boolean }): Promise<WikiActivationResult>;
  /**
   * A SEAT MOVED under these wikis (every kept wiki where none is named): each kept spec reads its slot grants again, and an
   * island standing on others mounts again. A wake that arrives meanwhile waits for it. Resolves once each has settled.
   * A wiki somebody asked for while its seat still travelled (`not-here-yet`) opens now where a place stands free. It closes no
   * other wiki for that: with none free it opens at the next ask. One nobody asked for stays shut.
   */
  seatsMoved(wikiIds?: readonly string[]): Promise<void>;
  /** A wiki left this vessel (its shell retired): its kept spec drops and a standing island goes down. */
  wikiLeft(wikiId: string): Promise<void>;
  /**
   * HOLD a wiki for one holder (a face, by its ordinal text): the grain stays exempt from cooling while any holder
   * holds it. Activates it first (a hold means nothing on a dead grain), then pins it in the collector. The vessel's
   * `holdBudget` bounds the distinct held grains: past it the hold REFUSES `hold-full`, naming the holders, and no hold
   * moves, so one face never loses a hold to seat another's. Idempotent for a grain the holder holds already.
   */
  hold(wikiId: string, holder: string): Promise<WikiHoldResult>;
  /** END one holder's hold on a grain. The grain stays live (a cooling candidate again) once no holder holds it; a no-op
   *  for a grain the holder never held. */
  release(wikiId: string, holder: string): void;
  /** END every hold a holder carries: the end of a face's lit life. */
  releaseAll(holder: string): void;
  /** The wiki grains a holder holds (every distinct held grain where no holder names), in the order first held. */
  held(holder?: string): readonly string[];
  /** This vessel's advertised grant (the gradient point the resolver honors). */
  readonly grant: WikiActivationGrant;
}

/**
 * Build the activation cap over a residency collector + a pool + the vessel grant.
 * The vessel constructs it once and hands it to the resolver. `resolveSpec` (optional)
 * is the UNKNOWN-grain branch — the true multi-wiki swap; absent → retain-only.
 */
export function makeWikiActivationCap(
  residency: ActivationResidency,
  pool:      ActivationPool,
  grant:     WikiActivationGrant,
  resolveSpec?: ResolveWikiSpec,
  rebindSpec?: RebindWikiSpec,
  /** Hears a wiki stand that an earlier reference found nowhere: what waited for it on this vessel lands now. */
  onceStands?: (wikiId: string) => void,
): WikiActivationCap {
  /** Each wiki somebody asked for in vain, by what it lacked then: a wiki by that name, or the right to read it here. */
  const soughtInVain = new Map<string, "no-such-bag" | "not-here-yet">();
  // ONE TURN PER WIKI: the reading that teaches a wiki its spec, the one that moves it and the one that opens it never
  // interleave, so a spec read before a seat moved never lands over the one read after.
  const turns = new Map<string, Promise<unknown>>();
  // A MOVE THAT WAITS ON A PARKED CALL HOLDS NO REFERENCE: the pool holds each new call for the new island by itself, so a
  // reference answers at once, and a parked call that leads back to its own wiki never waits on its own answer.
  const parked = new Map<string, { readonly promise: Promise<void>; readonly fire: () => void }>();
  const parkedAt = (wikiId: string): { readonly promise: Promise<void>; readonly fire: () => void } => {
    const known = parked.get(wikiId);
    if (known) return known;
    let fire!: () => void;
    const mark = { promise: new Promise<void>((resolve) => { fire = resolve; }), fire: () => fire() };
    parked.set(wikiId, mark);
    return mark;
  };
  // Every wake runs through the ONE collector, a moved wiki's too, so the cap counts each island that stands.
  const wake = async (wikiId: string): Promise<void> => {
    await residency.touch(wikiId, "wiki");
    // A grain the collector still reads warm hydrates nothing on a touch, though its island went down: the pool mounts it, and
    // a second touch counts it where its place left meanwhile.
    if (!pool.has(wikiId) && await pool.ensureWiki(wikiId)) await residency.touch(wikiId, "wiki");
  };
  // A wiki that stands down leaves its place in the cap. A held one takes no place, and leaves when its last holder does.
  const leavePlace = async (wikiId: string): Promise<void> => { if (!pool.has(wikiId)) await residency.cool(wikiId, "reclaimed"); };
  const replace = async (wikiId: string, spec: WikiMountSpec): Promise<void> => {
    try {
      await pool.replaceSpec(wikiId, spec, { wake: () => wake(wikiId), held: () => holds.has(wikiId), onParked: () => parkedAt(wikiId).fire() });
    } catch (err) { await leavePlace(wikiId); throw err; }
  };
  const turn = <T>(wikiId: string, act: () => Promise<T>): Promise<T> => {
    const run = (turns.get(wikiId) ?? Promise.resolve()).then(act);
    const tail: Promise<unknown> = run.catch(() => {}).finally(() => { if (turns.get(wikiId) === tail) { turns.delete(wikiId); parked.delete(wikiId); } });
    turns.set(wikiId, tail);
    return run;
  };
  // Held grains (besides the daemon bag): wikiId -> the holders that hold it. The Map's insertion order carries first-held order.
  const holds = new Map<string, Set<string>>();
  const held = (holder?: string): readonly string[] =>
    [...holds].filter(([, who]) => holder === undefined || who.has(holder)).map(([id]) => id);
  // The refusal names the count and the asker's own holds alone: another holder's wiki or ordinal never rides it.
  const full = (wikiId: string, holder: string): WikiHoldResult | null => {
    if (holds.has(wikiId) || holds.size < grant.holdBudget) return null;
    const own = held(holder);
    return { ok: false, cause: "hold-full", detail: `the hold budget stands full (${holds.size}/${grant.holdBudget}); this face holds ${own.length === 0 ? "none" : own.join(", ")}` };
  };
  const release = (wikiId: string, holder: string): void => {
    const holders = holds.get(wikiId);
    if (!holders?.delete(holder)) return;
    if (holders.size > 0) return;
    residency.unpin(wikiId);
    holds.delete(wikiId);
    void turn(wikiId, () => leavePlace(wikiId)).catch((err: unknown) => console.warn(`[wiki-activation] ${wikiId} kept its place in the cap: ${err instanceof Error ? err.message : String(err)}`));
  };

  const moveFailed = (wikiId: string, err: unknown): void => {
    console.warn(`[wiki-activation] ${wikiId} ${pool.has(wikiId) ? "keeps the seat it mounted on" : `stands down${holds.has(wikiId) ? ` under ${[...holds.get(wikiId)!].join(", ")}, who hold it` : ""}`}: ${err instanceof Error ? err.message : String(err)}`);
  };

  // The one activation chokepoint — closed over so `hold` and the method share it
  // (destructure-safe: no `this`).
  const ensureActive = async (wikiId: string, { now = false }: { readonly now?: boolean } = {}): Promise<WikiActivationResult> => {
    // Already live → done (cheap, the common case for a pinned/active wiki).
    const stands = (): boolean => pool.has(wikiId);
    if (!turns.has(wikiId) && stands()) return { ok: true };
    // Unknown grain (the pool never mounted it, no retained spec): the true swap
    // RESOLVES its spec from the recipe/catalog and teaches the pool, so a bare
    // reference wakes ANY wiki cold. A genuinely-unknown reference (resolveSpec
    // null, or no resolver under retain-only) refuses cleanly — the caller parks;
    // touching an unresolved grain would strand a phantom resident (wela in the
    // collector, cold in the pool), so we teach-BEFORE-touch or not at all.
    for (let standing = turns.get(wikiId); standing && stands(); standing = turns.get(wikiId)) {
      const settled = await Promise.race([standing.then(() => true), parkedAt(wikiId).promise.then(() => false)]);
      if (stands() && (!settled || !turns.has(wikiId))) return { ok: true };
      if (!settled) break;
    }
    const work = turn(wikiId, async (): Promise<WikiActivationResult> => {
      if (pool.keptSpec(wikiId)) return { ok: true };
      const resolved = resolveSpec ? await resolveSpec(wikiId) : { ok: false as const, cause: "no-such-bag" as const, detail: wikiId };
      if (!resolved.ok) { if (resolved.cause === "no-such-bag" || resolved.cause === "not-here-yet") soughtInVain.set(wikiId, resolved.cause); return resolved; }
      pool.registerSpec(wikiId, resolved.spec);   // teach it (no mount) — now knowsSpec
      if (soughtInVain.delete(wikiId)) onceStands?.(wikiId);
      return { ok: true };
    });
    const early = await Promise.race([work, parkedAt(wikiId).promise.then(() => null)]);
    if (early === null && stands()) { void work.catch((err: unknown) => moveFailed(wikiId, err)); return { ok: true }; }
    const known = early ?? await work;
    if (!known.ok) return known;
    // Heat the grain through the ONE collector: `touch` marks it wela (its
    // onHydrate mounts the now-known grain via pool.ensureWiki, single-flight) and
    // enforces the wiki cap (onEvict unmounts the LRU wiki). Local-first act.
    const waking = wake(wikiId);
    if (now) {
      let stop = (): void => {};
      const lacked = new Promise<string>((resolve) => { stop = pool.onLack(wikiId, resolve); });
      const slot = await Promise.race([waking.then(() => null), lacked]).finally(() => stop());
      if (slot !== null) {
        void waking.catch((err: unknown) => moveFailed(wikiId, err));
        return { ok: false, cause: "not-here-yet", detail: `no device linked to this one now holds ${slot}; the wiki opens here once one does` };
      }
    } else await waking;
    return pool.has(wikiId) ? { ok: true } : { ok: false, cause: "unmounted", detail: wikiId };
  };

  return {
    grant,
    ensureActive,
    async seatsMoved(wikiIds: readonly string[] = [...pool.keptWikis(), ...[...soughtInVain].flatMap(([id, lacked]) => lacked === "not-here-yet" ? [id] : [])]): Promise<void> {
      if (!rebindSpec) return;
      const late = wikiIds.filter((wikiId) => soughtInVain.get(wikiId) === "not-here-yet");
      await Promise.all(wikiIds.filter((wikiId) => !late.includes(wikiId)).map((wikiId) => turn(wikiId, async () => {
        const kept = pool.keptSpec(wikiId);
        if (kept) await replace(wikiId, await rebindSpec(wikiId, kept));
      }).catch((err: unknown) => moveFailed(wikiId, err))));
      // The places that stand free get counted once, so a wiki that still waits for its words keeps the one it took.
      const free = Math.max(0, grant.activationCap - residency.residentCount("wiki"));
      for (const wikiId of late.slice(0, free)) await ensureActive(wikiId, { now: true }).catch((err: unknown) => moveFailed(wikiId, err));
    },
    wikiLeft: (wikiId: string): Promise<void> => turn(wikiId, () => pool.forgetSpec(wikiId)),
    async hold(wikiId: string, holder: string): Promise<WikiHoldResult> {
      const before = full(wikiId, holder);
      if (before) return before;
      // A hold means nothing on a dead grain: activate first (resolves + mounts).
      // One absent wiki never holds up the rest of a face's hold list.
      const active = await ensureActive(wikiId, { now: true });
      if (!active.ok) return active;
      // The budget reads again past the await: a hold that landed meanwhile may have filled it.
      const after = full(wikiId, holder);
      if (after) return after;
      const holders = holds.get(wikiId) ?? new Set<string>();
      holders.add(holder);
      holds.set(wikiId, holders);
      await residency.pin(wikiId, "face:hold", "wiki");
      return { ok: true };
    },
    release,
    releaseAll(holder: string): void {
      for (const wikiId of [...holds.keys()]) release(wikiId, holder);
    },
    held,
  };
}
