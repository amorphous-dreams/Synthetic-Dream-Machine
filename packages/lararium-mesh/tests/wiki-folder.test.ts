/**
 * wiki-folder: a founding, a rename, a lost book and a copied folder each lead a folder to the one wiki it holds.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { nameThing, renameThing, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { mintCircle } from "../src/thing-id.js";
import { openBook, wikiByWord } from "../src/wiki-by-word.js";
import { folderWiki, type FolderMark, type FolderWiki } from "../src/wiki-folder.js";

const bookOf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const free = () => false, opened = () => openBook(bookOf(), "mine")!;
const stands = (got: FolderWiki) => { if ("shut" in got) throw new Error(got.shut); return got; };
const read = (word: string, mark: FolderMark | null, book: PlaceBook | null, held: (id: string) => boolean = free) => folderWiki({ word, mark, book, held });

test("a folder with no mark makes its wiki once, and its mark brings the same wiki back", () => {
  const mine = opened(), first = stands(read("garden", null, bookOf(mine))), book = bookOf(mine, ...first.pages);
  expect([first.pages.length, first.mark?.id, first.wears]).toEqual([1, first.id, "garden"]);
  expect(stands(read("garden", first.mark, book))).toEqual({ id: first.id, pages: [], mark: first.mark, wears: "garden" });
  expect(stands(read("garden", null, book)), "a lost mark grows back from the book").toEqual({ id: first.id, pages: [], mark: first.mark, wears: "garden" });
});
test("a rename in the book leaves the folder on its wiki and says which word it should wear", () => {
  const mine = opened(), first = stands(read("garden", null, bookOf(mine))), turned = renameThing(bookOf(mine, ...first.pages), first.id, "orchard")!;
  expect(stands(read("garden", first.mark, bookOf(mine, turned)))).toMatchObject({ id: first.id, pages: [], wears: "orchard" });
});
test("where the book holds no page for a marked folder, the folder keeps its wiki, nothing gets written, and the offered pages list it once more", () => {
  const first = stands(read("garden", null, bookOf(opened()))), fresh = opened(), got = stands(read("garden", first.mark, bookOf(fresh)));
  expect([got.id, got.pages]).toEqual([first.id, []]); expect(got.offers!.map((page) => page["names"]), "the old circle comes along, or its wiki would never open").toEqual(["circle", "wiki"]);
  expect(wikiByWord(bookOf(fresh, ...got.offers!), { own: () => new Uint8Array(32).fill(1), circle: () => null }, "garden")).toMatchObject({ id: first.id });
});
test("a book that has not come makes nothing, marked or not", () => {
  const { mark } = stands(read("garden", null, bookOf(opened())));
  for (const book of [null, bookOf()]) for (const one of [null, mark]) expect(read("garden", one, book)).toEqual({ shut: "not-here-yet", ids: [] });
});
test("a second folder never takes a wiki another folder holds, and a mark that proves nothing opens nothing", () => {
  const mine = opened(), first = stands(read("garden", null, bookOf(mine))), book = bookOf(mine, ...first.pages), taken = (id: string) => id === first.id;
  expect(read("garden-copy", first.mark, book, taken)).toEqual({ shut: "split", ids: [first.id] }); expect(read("garden", null, book, taken)).toEqual({ shut: "split", ids: [first.id] });
  expect(read("garden", { ...first.mark!, seed: "another" }, book)).toEqual({ shut: "page-disagrees", ids: [first.id] });
  expect(read("garden", { ...first.mark!, circleSeed: "another" }, book)).toEqual({ shut: "page-disagrees", ids: [first.id] });
});
test("a wiki the house names keeps its folder and takes no mark", () => {
  const planted = nameThing({ ...mintCircle("own"), word: "herm", names: "circle" });
  for (const word of ["daemon", "herm", "crossroads"]) expect(read(word, null, bookOf(planted))).toEqual({ id: word, pages: [], mark: null, wears: word });
});
