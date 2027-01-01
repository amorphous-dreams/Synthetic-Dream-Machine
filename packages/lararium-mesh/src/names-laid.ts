/**
 * names-laid: the words a face reads by, laid in a wiki it stands in, and read back there.
 *
 *   `$:/status/lares/names/<id>`   one wiki, bag or realm this face can name: its kind, the face's word for it, the realms it stands in, earlier words
 *   `$:/status/lares/house-wikis`  the wikis this house stands by a word alone, and whether the face's own book has come
 *
 * NO ENGINE OPENS THE PRIVATE BOOK. Others read and write in a shared wiki, so a page laid there leaves out what the book alone may say: which
 * face found the thing, and the chance its id grew from. `handed-by` names the maker of a wiki somebody handed over; a page without one
 * stands for a thing of this face's own. Nothing under `$:/status/` saves or travels, and a rename lays the page again.
 *
 * Pure: no document, no disk, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { calledOf, type HandedWiki } from "./island.js";
import type { NamesFrom } from "./names-reader.js";
import { comeBook, linksOf, livingLink, nameThing, NAMES_BOOK, spellsId, titleList, type Page, type PlaceBook } from "./place-book.js";
import { parseTitleList } from "./field-form.js";
import { realmsWorn, realmTag } from "./stands-in.js";
import { mintFace, ownFace } from "./thing-id.js";

export const LAID_NAMES = "$:/status/lares/names/";
export const HOUSE_WIKIS = "$:/status/lares/house-wikis";
/** What a wiki gathers to read its laid names. */
export const LAID_NAMES_FILTER = `[all[shadows+tiddlers]prefix[${LAID_NAMES}id-]] [all[shadows+tiddlers]match[${HOUSE_WIKIS}]] +[sort[title]]`;

/** What a handed wiki's page says of its maker: who, and the word they published, which stays true under any word of the reader's own. */
const handedAs = (one: HandedWiki | undefined): Record<string, string> =>
  one === undefined ? {} : { "handed-by": one.maker, ...(one.handle === undefined ? {} : { "handed-as": one.handle }), ...(one.wore?.length ? { "handed-wore": titleList(one.wore) } : {}) };

/** The records one laying lays, in title order, so two layings of the same words read alike. */
export function layNames({ mine, handed = [], house = [], within = null }: Pick<NamesFrom, "mine" | "handed" | "house" | "within">): Record<string, string>[] {
  const book = mine === null ? null : comeBook(mine, ownFace), links = book === null ? [] : linksOf(book), given = [...handed].filter((one) => spellsId(one.slug));
  const makers = new Map(given.map((one) => [one.slug, one])), named = new Set(links.map((link) => link.id));
  const say = (id: string, names: string, caption: string, more: Record<string, string>): Record<string, string> =>
    ({ title: LAID_NAMES + id, names, caption, ...more, ...handedAs(makers.get(id)) });
  return [
    ...links.filter((link) => link.names !== "face" && link.names !== "circle" && link.word !== "").map((link) => {
      const on = livingLink(links, link.id)!, at = realmsWorn(link), wore = link.wore;
      return say(link.id, link.names, link.word, { ...(at.length > 0 ? { tags: titleList(at.map(realmTag)) } : {}), ...(wore.length > 0 ? { wore: titleList(wore) } : {}), ...(on.id !== link.id ? { "joined-to": on.id } : {}) });
    }),
    ...given.filter((one) => !named.has(one.slug)).map((one) => say(one.slug, "wiki", calledOf(one), one.wore?.length ? { wore: titleList(one.wore) } : {})),
    { title: HOUSE_WIKIS, list: titleList([...new Set(house)].filter((slug) => !spellsId(slug)).sort()), ...(book !== null ? { "book-came": "yes" } : {}), ...(within === null ? {} : { within }) },
  ].sort((a, b) => (a["title"]! < b["title"]! ? -1 : 1));
}

/** A face that stands in this reader alone, so a laid page of the person's own reads as theirs without naming which face found it. */
const HERE = mintFace();
const HERE_PAGE = nameThing({ ...HERE, word: "here", names: "face" });

/** The laid records read back: where a reader's pages come from. Inside a handed wiki, `within` names the maker whose words it speaks. */
export interface NamesLaid { readonly mine: PlaceBook | null; readonly handed: readonly HandedWiki[]; readonly house: readonly string[]; readonly within: string | null }
export function namesLaid(records: Iterable<Page>): NamesLaid {
  const pages = new Map<string, Page>();
  const handed: HandedWiki[] = [], words = (said: unknown): string[] => (parseTitleList(said) ?? []).map(String);
  let house: readonly string[] = [], came = false, within: string | null = null;
  for (const fields of records) {
    const title = String(fields["title"] ?? "");
    if (title === HOUSE_WIKIS) { house = words(fields["list"]); came = fields["book-came"] === "yes"; within = typeof fields["within"] === "string" && fields["within"] !== "" ? fields["within"] : null; }
    if (!title.startsWith(LAID_NAMES) || !spellsId(title.slice(LAID_NAMES.length))) continue;
    const { "handed-by": by, "handed-as": handle, "handed-wore": wore, ...said } = fields, held = NAMES_BOOK + title.slice(LAID_NAMES.length);
    if (typeof by === "string" && by !== "") handed.push({ slug: title.slice(LAID_NAMES.length), maker: by, ...(typeof handle === "string" && handle !== "" ? { handle } : {}), ...(words(wore).length > 0 ? { wore: words(wore) } : {}) });
    pages.set(held, { ...said, title: held, "found-by": typeof by === "string" && by !== "" ? by : HERE.id });
  }
  // A book that has not come says so, whatever somebody handed over meanwhile.
  if (came) pages.set(HERE_PAGE.title, HERE_PAGE);
  const mine: PlaceBook | null = came || pages.size > 0 ? { titles: () => pages.keys(), page: (title) => pages.get(title) } : null;
  return { mine, handed, house, within };
}
