/**
 * verb-surface — WHICH FACES MAY SHOW A VERB: one vocabulary and one projection, read by the terminal's command table and the daemon's verb
 * table alike. It loads nothing, so a terminal line reads it without the dispatcher.
 */

/** The surfaces standing today. A projection names its own; nothing here forbids a third. */
export const VERB_SURFACE = { cli: "cli", agent: "agent" } as const;

/** What any table's entry must tell a projection about itself. */
export interface SurfaceDeclared {
  readonly surfaces?: readonly string[];
  readonly signs?:    boolean;
}

/**
 * PROJECT any declaring table onto one surface — the four decisions, held in ONE place.
 *
 * Two tables stand (the CLI's commands run in-process at a terminal; the daemon's verbs route through the
 * VM into a vessel) and they must not merge — but the RULES for reading them must, or the two projections
 * drift on exactly the questions that matter: what an undeclared entry defaults to, whether a key-holding
 * act may execute, and what order a face renders in. Written twice, those answers diverge silently.
 *
 *   · an entry declaring nothing reaches `cli` alone — nothing reaches an agent until a hand declares it
 *   · `executableOnly` drops key-holding acts, so an agent face cannot reach one by accident
 *   · the result sorts by name, so a consuming face renders without re-deriving an order
 */
export function projectOntoSurface<T>(
  items: readonly T[],
  read: (item: T) => (SurfaceDeclared & { readonly name: string }) | undefined,
  surface: string,
  executableOnly = false,
): readonly T[] {
  return items
    .map((item) => ({ item, d: read(item) }))
    .filter((e): e is { item: T; d: SurfaceDeclared & { name: string } } => e.d !== undefined)
    .filter((e) => (e.d.surfaces ?? [VERB_SURFACE.cli]).includes(surface))
    .filter((e) => !(executableOnly && e.d.signs === true))
    .sort((a, b) => a.d.name.localeCompare(b.d.name))
    .map((e) => e.item);
}
