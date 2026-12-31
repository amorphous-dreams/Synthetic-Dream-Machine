/**
 * realm-label — WHICH WIKI A REALM STARTS AT, AND WHICH REALM A WORD NAMES (lar:///ha.ka.ba/memory/rulings/a-realm-gathers-and-a-wiki-stands-as-a-room).
 *
 * A realm gathers wikis loosely, and one of them serves as its starting place: the wiki a blank slot opens. The label names that
 * wiki by its slug, so a rename turns the realm's pet name and moves no document. A label that names none reads the wiki wearing
 * the realm's own pet name.
 *
 * A rename leaves links behind in texts nobody rewrites, so a label keeps the pet names it wore. A pet name some realm wears
 * always wins; an earlier one opens its realm only where exactly one realm wore it, and the answer says so.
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

/** What a word names among some realms. `several` lists the realms an earlier name leaves tied; none of them answers. */
export type RealmRead<L extends RealmNames> =
  | { readonly found: "worn"; readonly label: L }
  | { readonly found: "earlier"; readonly label: L }
  | { readonly found: "several"; readonly labels: readonly L[] }
  | { readonly found: "none" };

/** A word pair as the island's book takes it (`RealmWord` in `island.ts`). */
interface Pair { readonly owner: string; readonly slug: string; readonly space?: string; readonly maker?: true }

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

/** The realm a word names: the one wearing it, else the only one that wore it. */
export function realmNamed<L extends RealmNames>(labels: readonly L[], word: string): RealmRead<L> {
  const worn = labels.find((l) => folded(l.petName) === folded(word));
  if (worn !== undefined) return { found: "worn", label: worn };
  const earlier = labels.filter((l) => (l.wore ?? []).some((n) => folded(n) === folded(word)));
  if (earlier.length > 1) return { found: "several", labels: earlier };
  return earlier[0] !== undefined ? { found: "earlier", label: earlier[0] } : { found: "none" };
}

/**
 * THE WORDS A RENAME LEAVES STANDING, beside the pairs the labels name: the realm's own word for its starting place, and each
 * earlier name that opens this realm alone, for every wiki it holds. `pairs` carries the space each wiki runs under for the worn face.
 */
export function wordsPastRename(labels: readonly RealmNames[], pairs: readonly Pair[]): Pair[] {
  const out: Pair[] = [];
  for (const label of labels) {
    const own = pairs.filter((p) => p.maker !== true && p.owner === label.petName), start = startingPlaceOf(label);
    const add = (owner: string, from: Pair, slug: string): void => {
      if (![...pairs, ...out].some((p) => p.maker !== true && p.owner === owner && p.slug === slug)) out.push({ owner, slug, space: from.space ?? from.slug });
    };
    const starts = own.find((p) => p.slug === start);
    if (starts !== undefined) add(label.petName, starts, label.petName);
    for (const name of label.wore ?? []) {
      if (realmNamed(labels, name).found !== "earlier") continue;
      for (const p of own) add(name, p, p.slug);
      if (starts !== undefined) add(name, starts, name);
    }
  }
  return out;
}
