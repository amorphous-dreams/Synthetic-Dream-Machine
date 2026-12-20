/**
 * catalog-wiki — THE CATALOG ANSWERS AT ITS OWN ADDRESS: `lar://catalog/` reads the wikis and bags this house holds, and what
 * each declares, as the asking face's catalog half over the floor's (`catalog-view`). It reads live: a wiki made a moment ago
 * stands in the next answer.
 *
 * NAMES ANSWER, DOCUMENTS DO NOT. An entry's `automerge:` url opens a document to whoever holds it, so the read face withholds
 * every field that carries one, and an entry no catalog reader may resolve (`private-synced`) answers as absent.
 *
 * NO SAVE LANDS HERE. A working layer laid beside the catalog would take the words and change no entry, so every write refuses
 * by name; the acts that declare a bag or a wiki write the entry (`nameInCatalog`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/base-doc
 */
import { CATALOG_DOC_URI, wikiUri } from "@lararium/mesh/lar-uris";
import { type LarTiddlerChange, type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { type WikiRecipe } from "@lararium/mesh/wiki-recipe";

/** The catalog's wiki slug: `lar://catalog/`. */
export const CATALOG_SLUG = "catalog";
/** The refusal every write door gives the catalog's address. */
export const CATALOG_READ_ONLY = "catalog-read-only";
/** The refusal a door that would stand another wiki under the catalog's name gives. */
export const CATALOG_RESERVED = "catalog-reserved";
export const CATALOG_RECIPE: WikiRecipe = { wikiSlug: CATALOG_SLUG };

const namesCatalog = (name: string | null | undefined): boolean => {
  const n = typeof name === "string" ? name.trim() : "";
  const wiki = wikiUri(CATALOG_SLUG);
  return n === CATALOG_SLUG || n === `@${CATALOG_SLUG}` || n === CATALOG_DOC_URI || n === wiki || n.startsWith(`${wiki}/`);
};

/** Refuse a write that names the catalog, by its slug or its bag. */
export function refuseCatalogWrite(name: string | null | undefined, verb: string): void {
  if (namesCatalog(name)) throw new VerbRefusal(CATALOG_READ_ONLY, `${CATALOG_READ_ONLY}: ${verb} — \`lar://catalog/\` lists the wikis and bags this house holds and takes no save; \`lares bag declare\` and \`lares wiki init\` write its entries`);
}

/** Refuse a wiki that would stand under the catalog's name. */
export function refuseCatalogReserved(name: string | null | undefined, verb: string): void {
  if (namesCatalog(name)) throw new VerbRefusal(CATALOG_RESERVED, `${CATALOG_RESERVED}: ${verb} — "${String(name).trim()}" names the house's own catalog (\`lar://catalog/\`), and no other wiki stands under that name`);
}

/** An entry as a reader at the address meets it: null where no catalog reader may resolve it, else without any document id. */
export function catalogEntryRead(record: LarTiddlerRecord | null): LarTiddlerRecord | null {
  if (record === null || record.tiddler["kind"] === "private-synced") return null;
  const fields = Object.fromEntries(Object.entries(record.tiddler)
    .filter(([name, value]) => name !== "keyhive-doc-id" && !(typeof value === "string" && value.includes("automerge:"))));
  return { ...record, tiddler: fields as LarTiddlerRecord["tiddler"] };
}

/** The catalog's one layer: a read-only face over the store that holds its entries. */
export function catalogReadFace(store: LarTiddlerStore): LarTiddlerStore {
  const refuse = async (): Promise<never> => { refuseCatalogWrite(CATALOG_SLUG, "put"); throw new Error("unreached"); };
  return {
    get: async (title) => catalogEntryRead(await store.get(title)),
    listVisible: async () => {
      const titles = await store.listVisible();
      const read = await Promise.all(titles.map(async (title) => catalogEntryRead(await store.get(title))));
      return titles.filter((_, i) => read[i] !== null);
    },
    put: refuse, tombstone: refuse, remove: refuse,
    subscribe: (fn: (change: LarTiddlerChange) => void) => store.subscribe((change) => fn({ ...change, record: catalogEntryRead(change.record) })),
  };
}
