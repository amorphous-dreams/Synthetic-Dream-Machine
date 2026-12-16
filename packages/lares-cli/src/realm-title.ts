/**
 * realm-title — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm),
 * AND A REALM NAMES A COLLECTION, NEVER A RECIPE (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/realm.holds.many-wikis).
 *
 * The house prints absolute addresses (`lar://forge/ha.ka.ba/shrine/spirit/…`, the who-at-island ruling: absolute where the record
 * breathes apart from the reader), and a body hands them straight back as a `title=`. No record carries that title: the record
 * stands at the hostless `lar:///<path>` inside one wiki. Which wiki is the question this module answers, and it keeps two words
 * apart that a name's coincidence once fused (the forge realm holds a wiki also called forge):
 *
 *   - A REALM collects resources (lar:///ha.ka.ba/memory/rulings/2026-12-09-owners-own-many: a realm MAY own many wikis): its root
 *     `realms/<pet>/` reads by kind, `wikis/<slug>/` one folder per wiki, and its local label (`config/realm-labels/<pet>.json`)
 *     gathers the slugs it holds. Where the authority names a realm, the address resolves through THAT INDEX: the one wiki it holds
 *     reads; of several, the one the call names (`recipe=<wiki>`), else the one wiki the vessel answers holding the title; where
 *     several could (or none does), the read refuses by name, listing the realm's wikis. A realm's name never stands as a recipe.
 *   - A WIKI is a place a recipe defines: `recipe=<slug>` is how a call reaches it.
 *   - Where the authority names no realm on this house, it reads as an ISLAND this vessel's book binds to a space (lar-uri: a group
 *     holding a space), as before; an authority naming neither refuses as out of reach, listing both.
 *
 * A hostless title, a session-form authority (`alias:grant@host`) or any word that names no authority passes untouched.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ISLAND_WORD, LOCAL_ISLANDS, type IslandBook } from "@lararium/mesh/spirit-summons";

/** The params a call sends once an absolute title reads hostless, or the refusal that names why it cannot. */
export type RealmTitleRead = { readonly params: Record<string, unknown>; readonly refusal?: undefined } | { readonly refusal: string; readonly params?: undefined };

/** An absolute title read apart: the authority it names (a realm or an island) and the hostless title; null where it names none. */
export function realmTitleOf(title: unknown): { readonly island: string; readonly title: string } | null {
  if (typeof title !== "string") return null;
  const m = /^lar:\/\/([^/]+)\/(.+)$/s.exec(title.trim());
  if (m === null || !ISLAND_WORD.test(m[1]!)) return null;
  return { island: m[1]!, title: `lar:///${m[2]}` };
}

/** THE REALMS' OWN INDEX: each realm this house holds, and the wikis it holds (each a slug, the recipe that reaches it). */
export interface RealmIndex {
  /** The realms this house holds, by pet name, sorted. */
  realms(): readonly string[];
  /** The wikis a realm holds, sorted; null where the house holds no realm by that pet name. */
  wikisOf(realm: string): readonly string[] | null;
}

const dirsUnder = (dir: string): string[] => {
  try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name.normalize("NFC")); }
  catch { return []; }
};

/** The slugs a realm's local label gathers (`config/realm-labels/<pet>.json`: `{ petName, realms: [{ slug }] }`), or none. */
function labelledWikis(root: string, pet: string): string[] | null {
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(join(root, "config", "realm-labels", `${pet}.json`), "utf8")); } catch { return null; }
  const realms = (parsed as { realms?: unknown } | null)?.realms;
  if (!Array.isArray(realms)) return null;
  return realms.flatMap((r) => (typeof (r as { slug?: unknown })?.slug === "string" ? [(r as { slug: string }).slug] : []));
}

/**
 * The index a house root holds: each `realms/<pet>/` folder and each labelled realm, its wikis read off `realms/<pet>/wikis/<slug>/`
 * and its label's slugs. A null root (no `LAR_ROOT`) holds no realm.
 */
export function realmIndexAt(root: string | null | undefined): RealmIndex {
  const pets = (): string[] => {
    if (!root) return [];
    const labelled = (() => { try { return readdirSync(join(root, "config", "realm-labels")).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5).normalize("NFC")); } catch { return []; } })();
    return [...new Set([...dirsUnder(join(root, "realms")), ...labelled])].sort();
  };
  return {
    realms: pets,
    wikisOf: (realm) => {
      if (!root || !pets().includes(realm)) return null;
      const wikis = new Set([...dirsUnder(join(root, "realms", realm, "wikis")), ...(labelledWikis(root, realm) ?? [])]);
      return [...wikis].sort();
    },
  };
}

/** The index the house `LAR_ROOT` names (none where it names none). */
export const liveRealmIndex = (env: Readonly<Record<string, string | undefined>> = process.env): RealmIndex => realmIndexAt(env["LAR_ROOT"]?.trim() || null);

/** Whether the wiki a recipe reaches holds a title (the vessel's own answer); a probe that cannot ask answers false. */
export type HoldsTitle = (recipe: string, title: string) => Promise<boolean>;

/** What a resolution reads: the realms' index, the vessel's holds probe, and the islands this vessel binds. */
export interface RealmTitleSeat {
  readonly index?: RealmIndex;
  readonly holds?: HoldsTitle | null;
  readonly book?: IslandBook;
}

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

/**
 * Fold an absolute `title` into the hostless title and the wiki that holds it: through the realm's own index where the authority
 * names a realm, else through the island book; every other call passes as given.
 */
export async function realmTitleParams(params: Readonly<Record<string, unknown>>, seat: RealmTitleSeat = {}): Promise<RealmTitleRead> {
  const read = realmTitleOf(params["title"]);
  if (read === null) return { params: { ...params } };
  const index = seat.index ?? liveRealmIndex();
  const book = seat.book ?? LOCAL_ISLANDS;
  const said = String(params["title"]);
  const named = params["recipe"];
  const wikis = index.wikisOf(read.island);
  if (wikis !== null && wikis.length > 0) {
    const holds = `the ${read.island} realm, which holds ${wikis.length === 1 ? "the wiki" : `${wikis.length} wikis:`} ${wikis.join(", ")}`;
    if (!blank(named)) {
      if (wikis.includes(String(named))) return { params: { ...params, title: read.title, recipe: String(named) } };
      return { refusal: `realm-wiki-unheld: title=${said} names ${holds}; recipe=${String(named)} names no wiki that realm holds (a realm's name never stands as a recipe); name one it holds, e.g. title=${said} recipe=${wikis[0]}` };
    }
    if (wikis.length === 1) return { params: { ...params, title: read.title, recipe: wikis[0]! } };
    const probe = seat.holds ?? null;
    const holding: string[] = [];
    if (probe !== null) for (const wiki of wikis) if (await probe(wiki, read.title).catch(() => false)) holding.push(wiki);
    if (holding.length === 1) return { params: { ...params, title: read.title, recipe: holding[0]! } };
    const why = probe === null ? "this hand holds no probe to ask which one holds it"
      : holding.length === 0 ? `none of them holds ${read.title}` : `${holding.join(" and ")} each hold ${read.title}`;
    return { refusal: `realm-wiki-unnamed: title=${said} names ${holds}; ${why}, so the address names no one wiki; name which: title=${said} recipe=<${wikis.join("|")}>` };
  }
  const space = book.spaceOf(read.island);
  if (space === null) {
    const realms = index.realms();
    const islands = book.petnames();
    return { refusal: `address-out-of-reach: title=${said} names ${read.island}, which names no realm holding a wiki on this house (${realms.length > 0 ? `its realms: ${realms.join(", ")}` : "it holds no realm"}) and no island this vessel binds (${islands.length > 0 ? `its islands: ${islands.join(", ")}` : "it binds none"}); read the hostless title=${read.title} with the recipe that holds it` };
  }
  if (!blank(named) && named !== space) {
    return { refusal: `island-recipe-crossed: title=${said} names the ${read.island} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${read.title} recipe=${String(named)}` };
  }
  return { params: { ...params, title: read.title, recipe: space } };
}
