/**
 * realm-label — WHICH WIKI A REALM STARTS AT, AND WHAT ITS RENAME LEAVES STANDING (lar:///ha.ka.ba/memory/rulings/a-realm-gathers-and-a-wiki-stands-as-a-room).
 *
 * A realm gathers wikis loosely, and one of them serves as its starting place: the wiki a blank slot opens. The label names that
 * wiki by its slug, so a rename turns the realm's pet name and moves no document. A label that names none reads the wiki wearing
 * the realm's own pet name.
 *
 * A rename leaves links behind in texts nobody rewrites, so a label keeps the pet names it wore. A pet name some realm wears
 * always wins; an earlier one opens its realm only where exactly one realm wore it (`names-at-the-shore.ts` decides).
 *
 * Platform-blind: no node: imports, no DOM, no clock. Each vessel brings its own shelf.
 */

/** What these readings need of a realm label. */
export interface RealmNames {
  readonly petName: string;
  readonly realms: readonly { readonly slug: string }[];
  /** The slug of the wiki a blank slot opens. */
  readonly startsAt?: string;
  /** The pet names this realm wore, earliest first. */
  readonly wore?: readonly string[];
}

const folded = (name: string): string => name.normalize("NFC").toLowerCase();

/** The slug of the wiki a realm starts at, or null where it holds none. */
export function startingPlaceOf(label: RealmNames): string | null {
  const holds = (slug: string): boolean => label.realms.some((r) => r.slug === slug);
  if (label.startsAt !== undefined && holds(label.startsAt)) return label.startsAt;
  return label.realms.find((r) => folded(r.slug) === folded(label.petName))?.slug ?? null;
}

/** The label under a new pet name: its starting place stays, and the name it leaves joins the ones it wore. */
export function renamedRealm<L extends RealmNames>(label: L, to: string): L {
  const petName = to.normalize("NFC"), start = startingPlaceOf(label);
  const wore = [...(label.wore ?? []), label.petName].filter((n, i, all) => folded(n) !== folded(petName) && all.findIndex((m) => folded(m) === folded(n)) === i);
  const { wore: _wore, startsAt: _startsAt, ...rest } = label;
  return { ...rest, petName, ...(start !== null ? { startsAt: start } : {}), ...(wore.length > 0 ? { wore } : {}) } as unknown as L;
}
