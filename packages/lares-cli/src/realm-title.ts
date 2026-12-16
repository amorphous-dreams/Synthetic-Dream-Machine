/**
 * realm-title — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm).
 *
 * The house prints realm-form addresses (`lar://forge/ha.ka.ba/shrine/spirit/…`, the who-at-island ruling: absolute where the
 * record breathes on another island), and a body hands them straight back as a `title=`. No record carries that title: the
 * record stands at the hostless `lar:///<path>` inside the island's own space. So a realm-form title reads as `lar:///<path>`
 * under `recipe=<the island's space>`, on the CLI and the door child alike. A `recipe=` naming another space refuses by name
 * (the call named two wikis); an island this vessel's book holds no space for refuses as out of reach. A hostless title, a
 * session-form authority (`alias:grant@host`) or any word that names no island passes untouched.
 */
import { ISLAND_WORD, LOCAL_ISLANDS, type IslandBook } from "@lararium/mesh/spirit-summons";

/** The params a call sends once a realm-form title reads hostless, or the refusal that names why it cannot. */
export type RealmTitleRead = { readonly params: Record<string, unknown>; readonly refusal?: undefined } | { readonly refusal: string; readonly params?: undefined };

/** A realm-form title read apart: its island and the hostless title it names; null where the title names no island. */
export function realmTitleOf(title: unknown): { readonly island: string; readonly title: string } | null {
  if (typeof title !== "string") return null;
  const m = /^lar:\/\/([^/]+)\/(.+)$/s.exec(title.trim());
  if (m === null || !ISLAND_WORD.test(m[1]!)) return null;
  return { island: m[1]!, title: `lar:///${m[2]}` };
}

/** Fold a realm-form `title` into the hostless title and the island's recipe; every other call passes as given. */
export function realmTitleParams(params: Readonly<Record<string, unknown>>, book: IslandBook = LOCAL_ISLANDS): RealmTitleRead {
  const read = realmTitleOf(params["title"]);
  if (read === null) return { params: { ...params } };
  const space = book.spaceOf(read.island);
  if (space === null) {
    const known = book.petnames();
    return { refusal: `realm-out-of-reach: title=${String(params["title"])} names the ${read.island} island, and this vessel holds no space for it${known.length > 0 ? ` (it reaches ${known.join(", ")})` : ""}; read the hostless title=${read.title} with the recipe that holds it` };
  }
  const named = params["recipe"];
  if (named !== undefined && named !== null && named !== "" && named !== space) {
    return { refusal: `realm-recipe-crossed: title=${String(params["title"])} names the ${read.island} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${read.title} recipe=${String(named)}` };
  }
  return { params: { ...params, title: read.title, recipe: space } };
}
