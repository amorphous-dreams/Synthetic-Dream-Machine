/**
 * realm-title — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm),
 * THROUGH THE ISLAND BOOK ALONE (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/crossing.reads.one-book).
 *
 * The house prints absolute addresses (`lar://forge/ha.ka.ba/shrine/spirit/…`, the who-at-island ruling: absolute where the record
 * breathes apart from the reader), and a body hands them straight back as a `title=`. No record carries that title: the record
 * stands at the hostless `lar:///<path>` inside the island's own space. So an absolute title reads as `lar:///<path>` under
 * `recipe=<the island's space>`, on the CLI and the door child alike.
 *
 * The authority word names a SPACE, a wiki its recipe defines, the recipe's name serving as its word (`lar://forge/…` the forge
 * wiki, `lar://default/…` the worn face's memory-stage wiki; the operator, 2026-12-16), and never a realm: realms keep custody on
 * bags and leave the address (lar:///ha.ka.ba/memory/rulings/who-at-island). The word reads through the island book, the ONE
 * resolver every authority reader shares, whose labels rest as records in each wiki (`island-book-door.ts` reads the worn face's
 * daemon wiki's through the door; kilo's `wire` pass reads its own wiki's in the VM). A `recipe=` naming another space refuses by name (the call named two wikis); a word the book binds
 * no space to refuses as out of reach. A hostless title, a session-form authority (`alias:grant@host`) or any word that
 * names no island passes untouched.
 */
import { ISLAND_WORD, type IslandBook } from "@lararium/mesh/spirit-summons";

/** The params a call sends once an absolute title reads hostless, or the refusal that names why it cannot. */
export type RealmTitleRead = { readonly params: Record<string, unknown>; readonly refusal?: undefined } | { readonly refusal: string; readonly params?: undefined };

/** An absolute title read apart: the island its authority names and the hostless title; null where it names none. */
export function realmTitleOf(title: unknown): { readonly island: string; readonly title: string } | null {
  if (typeof title !== "string") return null;
  const m = /^lar:\/\/([^/]+)\/(.+)$/s.exec(title.trim());
  if (m === null || !ISLAND_WORD.test(m[1]!)) return null;
  return { island: m[1]!, title: `lar:///${m[2]}` };
}

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

/** Fold an absolute `title` into the hostless title and the space the island book binds its word to; every other call passes as given. */
export function realmTitleParams(params: Readonly<Record<string, unknown>>, book: IslandBook): RealmTitleRead {
  const read = realmTitleOf(params["title"]);
  if (read === null) return { params: { ...params } };
  const said = String(params["title"]);
  const space = book.spaceOf(read.island);
  if (space === null) {
    const islands = book.petnames();
    return { refusal: `address-out-of-reach: title=${said} names the island ${read.island}, and this vessel's island book binds no space to it (${islands.length > 0 ? `it binds ${islands.join(", ")}` : "it binds none"}; a realm never stands in an authority slot); read the hostless title=${read.title} with the recipe that holds it` };
  }
  const named = params["recipe"];
  if (!blank(named) && named !== space) {
    return { refusal: `island-recipe-crossed: title=${said} names the ${read.island} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${read.title} recipe=${String(named)}` };
  }
  return { params: { ...params, title: read.title, recipe: space } };
}

/** The same fold, reading the book only where the title names an island: a hostless call asks the door for nothing. */
export async function realmTitleRead(params: Readonly<Record<string, unknown>>, book: () => Promise<IslandBook>): Promise<RealmTitleRead> {
  return realmTitleOf(params["title"]) === null ? { params: { ...params } } : realmTitleParams(params, await book());
}
