/**
 * shared-wikis: what a reader and an act each owe a wiki another face made.
 *
 * A LIST SAYS WHO SHARED A WIKI BY THE READER'S OWN WORD. The catalog holds the maker's key, and the names a caller may speak (`RealmWord`)
 * hold who made each wiki of this house. A maker no word here names keeps its key, and the page shortens it.
 *
 * ITS MAKER ALONE CHANGES WHAT A WIKI IS MADE OF. A guest's catalog holds a copy of the recipe, and the next landing of the share writes over
 * that copy, so an edit there would go without a word. Every act that writes a recipe asks here first.
 */
import { handedWikiOf, wasHanded } from "@lararium/mesh/handed-wiki";
import type { RealmWord } from "@lararium/mesh/island";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import type { StoredLarRecord } from "@lararium/mesh/stored-value";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);

/** An answer that lists wikis (`left`, `catalog.wikis`), each shared one naming its maker (`by`) and the address that opens it (`at`). */
export function makersNamed(answer: Fields, words: readonly RealmWord[]): Fields {
  if (!isFields(answer) || (answer["left"] === undefined && !isFields(answer["catalog"]))) return answer;
  const by = new Map(words.flatMap((word) => (word.maker === true && word.space !== undefined ? [[word.space, word.owner] as const] : [])));
  const named = (list: unknown): unknown => !Array.isArray(list) ? list : list.map((one: unknown) => {
    const maker = isFields(one) && typeof one["maker"] === "string" ? by.get(String(one["slug"])) : undefined;
    return maker === undefined ? one : { ...(one as Fields), by: maker, at: `lar://${maker}@${String((one as Fields)["word"])}/` };
  });
  const catalog = answer["catalog"];
  return {
    ...answer, ...(answer["left"] === undefined ? {} : { left: named(answer["left"]) }),
    ...(isFields(catalog) && catalog["wikis"] !== undefined ? { catalog: { ...catalog, wikis: named(catalog["wikis"]) } } : {}),
  };
}

/** Refuse an act on the recipe of a wiki another face shared; `act` says what its maker alone does. */
export function makersAlone(slug: string, recipe: LarTiddlerRecord, act: string): void {
  const held = recipe as unknown as StoredLarRecord;
  if (wasHanded(held)) throw new VerbRefusal("not-the-owner", `not-the-owner: another face shared "${handedWikiOf(slug, held)?.word ?? slug}", and its maker alone ${act}; nothing moved`);
}
