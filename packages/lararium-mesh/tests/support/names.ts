/** A reader's names for a test: the wikis this house stands by word, and whatever else the reader holds. */
import { namesReader, type NamesFrom, type NamesReader } from "../../src/names-reader.js";
import { nameThing, type PageToSave, type PlaceBook } from "../../src/place-book.js";
import { realmTag } from "../../src/stands-in.js";
import { mintFace } from "../../src/thing-id.js";

const FACE = mintFace(), FACE_PAGE = nameThing({ ...FACE, word: "reader", names: "face" });
/** An id for a test to read, one for each word said to it. */
export const idOf = (word: string): string => `id-${[...word].map((c) => "abcdefghijklmnopqrstuvwxyz"[c.charCodeAt(0) % 26]).join("").padEnd(26, "a").slice(0, 26)}`;
/** A book of this reader's own: each wiki, by the word they call it, in the realm named before a colon. */
export function bookOf(...words: string[]): PlaceBook {
  const pages = new Map<string, PageToSave>([[FACE_PAGE.title, FACE_PAGE]]);
  const lay = (id: string, word: string, names: "wiki" | "realm", realm?: string): void => { const page = { ...nameThing({ id, seed: "", word, names } as never), "found-by": FACE.id, ...(realm === undefined ? {} : { tags: realmTag(realm) }) }; pages.set(page.title, page); };
  for (const said of words) { const cut = said.indexOf(":"), realm = said.slice(0, Math.max(cut, 0)); if (cut > 0) lay(idOf(`realm ${realm}`), realm, "realm"); if (said.length > cut + 1) lay(idOf(said), said.slice(cut + 1), "wiki", cut > 0 ? idOf(`realm ${realm}`) : undefined); }
  return { titles: () => pages.keys(), page: (title) => pages.get(title) };
}
/** The reader a faceless house has: the wikis it stands, each by its word. */
export const namesOf = (house: readonly string[], more: Partial<NamesFrom> = {}): NamesReader => namesReader({ mine: null, house, ...more });
