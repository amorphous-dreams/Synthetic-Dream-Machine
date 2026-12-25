/**
 * tw5-docs-library — THE TW5 MANUAL: TiddlyWiki5's own native docs, two vendored wiki folders packed whole — the tw5.com edition
 * (`tw5-docs`) and the dev edition (`tw5-dev`) — each a public, read-only bag on the floor of the herm and the daemon wiki. A seat
 * unsure how a filter operator, a widget or the engine's internals behave reads the upstream page there:
 * `lares get title=herm:lar:///#backlinks%20Operator`.
 *
 *   · THE FLOOR LAYS THEM. THE CANON FLOOR BY PLACE (`@lararium/mesh/wiki-recipe` `CANON_FLOOR`) places both beneath the house
 *     canon: the canon of a foreign house, never written, and shadowed by every house record. Each bag withholds its edition's own
 *     `$:/` configuration (`shippedManualBag`), so the docs never re-skin the house.
 *   · NO WIKI OF THEIR OWN. No recipe and no engine names either: a reader meets them through the wiki whose floor holds them.
 *   · LAZY. The pack (`tw5-docs.generated`, `scripts/build-tw5-docs.ts`) loads where an island first mounts such a floor.
 *   · NO RESIDENCY. No writable bag holds the records, no projection mirror renders them, no ingest wave carries them, and no
 *     genesis CAS member names them.
 *   · NO WRITE. Every write door refuses the bags by name, `tw5-docs-read-only`; every door that would stand another store under
 *     the name refuses `tw5-docs-reserved` (`tw5-docs-name`).
 *
 * Isomorphic: no process, no disk. A dynamic import on node, a split chunk in a browser bundle.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/wiki-surface-scout
 */
import { floorBagOfTiddlers, type FloorBag } from "@lararium/mesh/floor-bag";
import type { ResolvedFloor } from "@lararium/mesh/floor-manifest";
import { bagUri } from "@lararium/mesh/lar-uris";
import { foreignDocsOf, TW5_DEV_BAG, TW5_DOCS_BAG } from "@lararium/mesh/wiki-recipe";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

// The name and the two refusals rest in the mesh (`tw5-docs-name`), where the doors that stand a store read them too.
export {
  TW5_DEV_SLUG,
  TW5_DOCS_READ_ONLY,
  TW5_DOCS_RESERVED,
  TW5_DOCS_SLUG,
  namesTw5Docs,
  refuseTw5DocsReserved,
  refuseTw5DocsWrite,
} from "@lararium/mesh/tw5-docs-name";

export { TW5_DEV_BAG, TW5_DOCS_BAG };

type Pack = Readonly<Record<string, LarTiddlerRecord>>;
const packed = new Map<string, Promise<Pack>>();

function entriesOf(json: string): Pack {
  const entries: Record<string, LarTiddlerRecord> = Object.create(null) as Record<string, LarTiddlerRecord>;
  for (const fields of JSON.parse(json) as Array<Record<string, string> & { title: string }>) entries[fields.title] = { tiddler: fields };
  return Object.freeze(entries);
}

/** A library's records by title, loaded once on the first ask: `bag` names the library (the tw5.com edition by default). */
export function tw5DocsRecords(bag: string = TW5_DOCS_BAG): Promise<Pack> {
  let pack = packed.get(bag);
  if (pack === undefined) {
    pack = import("./tw5-docs.generated.js")
      .then((generated) => entriesOf(bag === TW5_DEV_BAG ? generated.TW5_DEV_PACK : generated.TW5_DOCS_PACK))
      .catch((error: unknown) => { packed.delete(bag); throw error; });
    packed.set(bag, pack);
  }
  return pack;
}

/** A system title (`$:/…`): an edition's own configuration, which the stacked layer withholds. */
const SYSTEM_TITLE = (title: string): boolean => title.startsWith("$:/");

const manuals = new Map<string, Promise<FloorBag>>();

/**
 * The shipped manual as a FLOOR BAG, one per bag and process: read-only, and withholding the edition's `$:/` configuration (its
 * default tiddlers, site title, palette and styles), so the docs read beneath the house and never re-skin it.
 */
export function shippedManualBag(bag: string): Promise<FloorBag> {
  let manual = manuals.get(bag);
  if (manual === undefined) {
    manual = tw5DocsRecords(bag).then((whole) => floorBagOfTiddlers(bag, Object.freeze(Object.fromEntries(Object.entries(whole).filter(([title]) => !SYSTEM_TITLE(title))))));
    manual.catch(() => manuals.delete(bag));
    manuals.set(bag, manual);
  }
  return manual;
}

/**
 * THE FLOOR WITH ITS MANUAL: each docs bag the table places on `slug`'s floor and the floor carries no copy of joins it from the
 * shipped edition. A floor that carries the manual keeps its own.
 */
export async function floorWithManual<F extends Pick<ResolvedFloor, "bags">>(floor: F, slug: string): Promise<F> {
  const owed = foreignDocsOf(slug).map((bag) => [bag.slice(bagUri("").length), bag] as const).filter(([name]) => !Object.hasOwn(floor.bags, name));
  if (owed.length === 0) return floor;
  const joined = await Promise.all(owed.map(async ([name, bag]) => [name, await shippedManualBag(bag)] as const));
  return { ...floor, bags: { ...floor.bags, ...Object.fromEntries(joined) } };
}
