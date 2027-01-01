/**
 * wiki-folder: which wiki a folder on disk holds.
 *
 * THE BOOK SAYS WHAT A WORD MEANS, AND A FOLDER'S MARK SAYS WHICH WIKI IT HOLDS. The folder wears the word a person reads; the mark rests
 * beside the house's own labels, outside every mirror and share, and never in the folder, since a copied folder would then claim the wiki
 * twice. A folder with no mark (laid by hand, or its mark lost) reads as its name does in the book, and makes a wiki where the book holds none.
 *
 * A mark carries what the wiki's page carries, no secret among it. Where the book holds no page for a marked wiki, the folder still leads to
 * it and the pages that would list it come back as an offer. The page may lie on its way here under another word, or a person may have put
 * the wiki away, and the book cannot tell which; so a person says yes before either page gets written.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { comeBook, linksOf, livingLink, nameThing, type PageToSave, type PlaceBook } from "./place-book.js";
import { ownCircle, pageShut } from "./thing-id.js";
import { houseWiki, makeThing, type WikiShut } from "./wiki-by-word.js";

/** What a house keeps beside a wiki's folder: the id, and the seeds that prove it and its holder's circle. */
export interface FolderMark { readonly id: string; readonly seed: string; readonly circle: string; readonly circleSeed: string }

/**
 * What a folder leads to. `pages` go into the book before anything opens; `offers` wait for a person's yes, as the note above says; `mark` rests beside the folder; `wears` names the word the folder
 * should carry, where a rename turned it. A folder that opens nothing says why, and `split` names a wiki another folder already holds.
 */
export type FolderWiki =
  | { readonly id: string; readonly pages: readonly PageToSave[]; readonly offers?: readonly PageToSave[]; readonly mark: FolderMark | null; readonly wears: string }
  | { readonly shut: WikiShut | "split"; readonly ids: readonly string[] };

/** The mark a wiki's page in the book gives, or null where the page or its holder's circle proves nothing. */
export function markOf(book: PlaceBook, id: string): FolderMark | null {
  const links = linksOf(book), page = livingLink(links, id), circle = page?.circle ? links.find((link) => link.id === page.circle) : undefined;
  return page?.seed && page.circle && circle?.seed && ownCircle(circle) && pageShut(page) === null ? { id: page.id, seed: page.seed, circle: page.circle, circleSeed: circle.seed } : null;
}

/** Read which wiki the folder `word` holds. `held` says whether another folder already holds an id. */
export function folderWiki({ word, mark, book, held }: { readonly word: string; readonly mark: FolderMark | null; readonly book: PlaceBook | null; readonly held: (id: string) => boolean }): FolderWiki {
  if (houseWiki(word)) return { id: word, pages: [], mark: null, wears: word };
  // A mark waits for the book as well: the book may hold a later word for the wiki, or another wiki that joined it.
  const come = book && comeBook(book, ownCircle);
  if (!come) return { shut: "not-here-yet", ids: [] };
  const split = (id: string): FolderWiki | null => (held(id) ? { shut: "split", ids: [id] } : null);
  if (mark) {
    if (pageShut(mark) !== null || !ownCircle({ id: mark.circle, seed: mark.circleSeed })) return { shut: "page-disagrees", ids: [mark.id] };
    const page = livingLink(linksOf(come), mark.id);
    if (page) return split(page.id) ?? { id: page.id, pages: [], mark: markOf(come, page.id) ?? mark, wears: page.word };
    const circle = linksOf(come).some((link) => link.id === mark.circle) ? [] : [nameThing({ id: mark.circle, seed: mark.circleSeed, circle: "own", word: "mine", names: "circle" })];
    return split(mark.id) ?? { id: mark.id, pages: [], offers: [...circle, nameThing({ id: mark.id, seed: mark.seed, circle: mark.circle, word, names: "wiki" })], mark, wears: word };
  }
  const made = makeThing(come, "wiki", word);
  if ("shut" in made) return made;
  const pages = made.page ? [made.page] : [], after: PlaceBook = made.page ? { titles: () => [...come.titles(), made.page!.title], page: (title) => (title === made.page!.title ? made.page! : come.page(title)) } : come;
  return split(made.id) ?? { id: made.id, pages, mark: markOf(after, made.id), wears: livingLink(linksOf(after), made.id)?.word ?? word };
}
