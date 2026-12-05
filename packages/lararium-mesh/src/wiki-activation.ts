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
}

/** The pool surface the cap reads (VesselIslandPoolCore): liveness + spec knowledge,
 *  plus the register-spec shore the unknown-grain resolver teaches through. */
export interface ActivationPool {
  has(wikiId: string): boolean;
  knowsSpec(wikiId: string): boolean;
  registerSpec(wikiId: string, spec: WikiMountSpec, opts?: { pinned?: boolean }): void;
}

/**
 * Resolve a never-opened wiki's mount spec from its recipe/catalog — the UNKNOWN-grain
 * branch of activation-on-reference. The vessel supplies it over the catalog and
 * binding resolver; a refusal names the cause before the caller parks a verb.
 */
export type WikiActivationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly cause: "no-such-bag" | "record-unparsable" | "no-read-grant" | "unmounted"; readonly detail: string };
/**
 * A refused activation as one line naming its cause, or null when the grain lives. The result is an OBJECT, so a
 * bare `if (result)` reads true for a refusal too; a caller that wants the line reads it here and carries it.
 */
export const activationRefusal = (result: WikiActivationResult): string | null =>
  result.ok ? null : `${result.cause}: ${result.detail}`;
export type WikiSpecResolution =
  | { readonly ok: true; readonly spec: WikiMountSpec }
  | { readonly ok: false; readonly cause: "no-such-bag" | "record-unparsable" | "no-read-grant"; readonly detail: string };
export type ResolveWikiSpec = (wikiId: string) => Promise<WikiSpecResolution>;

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
  | { readonly ok: false; readonly cause: "hold-full" | "no-such-bag" | "record-unparsable" | "no-read-grant" | "unmounted"; readonly detail: string };

export interface WikiActivationCap {
  /**
   * Ensure a wiki grain is live, activating a cold/known grain on reference.
   * Answers success when the grain lives. A refusal carries its cause and leaves
   * no phantom resident; callers can park the verb with that cause.
   */
  ensureActive(wikiId: string): Promise<WikiActivationResult>;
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
): WikiActivationCap {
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
  };

  // The one activation chokepoint — closed over so `hold` and the method share it
  // (destructure-safe: no `this`).
  const ensureActive = async (wikiId: string): Promise<WikiActivationResult> => {
    // Already live → done (cheap, the common case for a pinned/active wiki).
    if (pool.has(wikiId)) return { ok: true };
    // Unknown grain (the pool never mounted it, no retained spec): the true swap
    // RESOLVES its spec from the recipe/catalog and teaches the pool, so a bare
    // reference wakes ANY wiki cold. A genuinely-unknown reference (resolveSpec
    // null, or no resolver under retain-only) refuses cleanly — the caller parks;
    // touching an unresolved grain would strand a phantom resident (wela in the
    // collector, cold in the pool), so we teach-BEFORE-touch or not at all.
    if (!pool.knowsSpec(wikiId)) {
      const resolved = resolveSpec ? await resolveSpec(wikiId) : { ok: false as const, cause: "no-such-bag" as const, detail: wikiId };
      if (!resolved.ok) return resolved;
      pool.registerSpec(wikiId, resolved.spec);   // teach it (no mount) — now knowsSpec
    }
    // Heat the grain through the ONE collector: `touch` marks it wela (its
    // onHydrate mounts the now-known grain via pool.ensureWiki, single-flight) and
    // enforces the wiki cap (onEvict unmounts the LRU wiki). Local-first act.
    await residency.touch(wikiId, "wiki");
    return pool.has(wikiId) ? { ok: true } : { ok: false, cause: "unmounted", detail: wikiId };
  };

  return {
    grant,
    ensureActive,
    async hold(wikiId: string, holder: string): Promise<WikiHoldResult> {
      const before = full(wikiId, holder);
      if (before) return before;
      // A hold means nothing on a dead grain: activate first (resolves + mounts).
      const active = await ensureActive(wikiId);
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
