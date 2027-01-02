/**
 * wiki-by-word: a word opens a wiki by the reader's own book, and nothing ever opens by the word alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { bookOf as callsBy, idOf, namesOf } from "./support/names.js";
import { describe, expect, test } from "vitest";
import { nameThing, renameThing, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { joinByWord, settleTwins } from "../src/gather-twins.js";
import { mintFace, mintThing } from "../src/thing-id.js";
import { bagAddressByWord, makeThing, openBook, wordsOfWikis } from "../src/wiki-by-word.js";

const home = mintFace(), bens = mintThing(home.id);
const mine = nameThing({ ...home, word: "mine", names: "face" }), ours = nameThing({ ...bens, word: "Ben and me", names: "realm" });
const bookOf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const garden = mintThing(home.id), page = nameThing({ ...garden, word: "garden", names: "wiki" });


test("a founding brings the book first: each folder finds the id it had, whatever keys the new house holds", () => {
  const disk = [mine, page], back = bookOf(...disk);
  expect(openBook(back, "mine"), "a book that came back keeps its face").toBeNull(); expect(makeThing(back, "wiki", "garden")).toEqual({ id: garden.id, page: null });
});
test("a folder that pours ahead of its book makes nothing, so one word never leads to two wikis", () => {
  for (const book of [null, bookOf(), bookOf(ours)]) expect(makeThing(book, "wiki", "garden")).toEqual({ shut: "not-here-yet", ids: [] });
  expect(makeThing(bookOf(mine, page), "wiki", "garden")).toEqual({ id: garden.id, page: null });
});
test("a house whose disk holds no book opens one, and each folder takes a fresh id once", () => {
  const first = openBook(bookOf(), "mine")!, made = makeThing(bookOf(first), "wiki", "garden"); if (!("page" in made) || !made.page) throw new Error("no page made");
  const book = bookOf(first, made.page); expect(makeThing(book, "wiki", "Garden"), "its capitals change nothing").toEqual({ id: made.id, page: null });
  expect(openBook(book, "mine")).toBeNull();
});
test("a word two wikis wear makes nothing, and a page nobody can read stops no making; the daemon wiki takes no page", () => {
  const other = mintThing(home.id), twin = nameThing({ ...other, word: "garden", names: "wiki" });
  expect(makeThing(bookOf(mine, page, twin), "wiki", "garden")).toMatchObject({ shut: "several" }); expect(makeThing(bookOf(mine, { ...page, names: "nobody-knows" }), "wiki", "shed")).toMatchObject({ page: { caption: "shed" } });
  expect(makeThing(null, "wiki", "daemon")).toEqual({ id: "daemon", page: null });
});

test("each wiki the house names stands at its role with no page, and a person's page never turns it", () => {
  for (const word of ["daemon", "herm", "crossroads", "lararium"]) {
    const planted = nameThing({ ...garden, word, names: "wiki" });
    for (const book of [null, bookOf(mine, planted)]) expect(makeThing(book, "wiki", word), word).toEqual({ id: word, page: null });
  }
});
test("a rename moves the word and the id stands, so a making under the old word begins another thing", () => {
  const turned = bookOf(mine, renameThing(bookOf(mine, page), garden.id, "orchard")!);
  expect(makeThing(turned, "wiki", "orchard")).toEqual({ id: garden.id, page: null }); const made = makeThing(turned, "wiki", "garden"); expect("id" in made && made.id).not.toBe(garden.id); expect("page" in made && made.page).toMatchObject({ caption: "garden", "found-by": home.id });
});
test("a bag gets its id by the road a wiki takes, and the two may wear one word", () => {
  const first = openBook(bookOf(), "mine")!, bag = makeThing(bookOf(first), "bag", "pears"); if (!("page" in bag) || !bag.page) throw new Error("no page made");
  const wiki = makeThing(bookOf(first, bag.page), "wiki", "pears"); if (!("page" in wiki) || !wiki.page) throw new Error("no page made");
  const book = bookOf(first, bag.page, wiki.page); expect(wiki.id).not.toBe(bag.id);
  expect(makeThing(book, "bag", "Pears")).toEqual({ id: bag.id, page: null }); expect(makeThing(book, "wiki", "pears")).toEqual({ id: wiki.id, page: null });
  expect(makeThing(null, "bag", "pears")).toEqual({ shut: "not-here-yet", ids: [] });
});

test("two realms made under one word never gather, since people joined each apart", () => {
  const book = bookOf(mine, ...[1, 2].map(() => nameThing({ ...mintThing(home.id), word: "orchard", names: "realm" })));
  expect(settleTwins(book, (id) => id === home.id)).toEqual([]); expect(joinByWord(book, "orchard", (id) => id === home.id)).toEqual({ refusal: "no-such-name" }); expect(makeThing(book, "wiki", "orchard")).toMatchObject({ shut: "several" });
});

describe("the words a label book draws", () => {
  const page = (id: string, word: string, more: Record<string, string> = {}) => [`$:/lares/names/${id}`, { title: `$:/lares/names/${id}`, caption: word, names: "wiki", ...more }] as const;
  const [A, B, C] = ["a", "b", "c"].map((letter) => `id-${letter.repeat(26)}`) as [string, string, string];
  const wordsOf = (...pages: (readonly [string, Record<string, string>])[]) => { const held = new Map(pages); return [...wordsOfWikis({ titles: () => held.keys(), page: (title) => held.get(title) })]; };
  test("each wiki by the word its reader calls it; a bag, and a book that has not come, give none", () => {
    expect(wordsOf(page(A, "garden"), page(B, "tools", { names: "bag" }))).toEqual([[A, "garden"]]); expect([...wordsOfWikis(null)]).toEqual([]);
  });
  test("two camps gathered into a third leave their word to the third, so it opens one wiki", () => {
    expect(wordsOf(page(A, "camp", { "joined-to": C }), page(B, "camp", { "joined-to": C }), page(C, "camp"))).toEqual([[C, "camp"]]);
  });
});

test("a bag's address turns its word into the id, leaves the house's bags as typed, and names both where two wear it", () => {
  const ID = idOf("garden"), CAMPS = ["red:camp", "sun:camp"].map(idOf).sort(), book = namesOf(["herm"], { mine: callsBy("garden", "red:camp", "sun:camp") });
  const at = (uri: string) => bagAddressByWord(`lar:///ha.ka.ba/${uri}`, book), uri = (said: string) => ({ uri: `lar:///ha.ka.ba/${said}` });
  expect([at("bags/garden"), at("wikis/garden/working"), at(`bags/${ID}`)]).toEqual([uri(`bags/${ID}`), uri(`wikis/${ID}/working`), uri(`bags/${ID}`)]);
  expect([at("bags/herm"), at("bags/satchel"), at("notes/garden")]).toEqual([uri("bags/herm"), uri("bags/satchel"), uri("notes/garden")]);
  expect(at("bags/camp")).toEqual({ several: CAMPS.map((id) => `lar:///ha.ka.ba/bags/${id}`) });
  const beside = (said: string) => bagAddressByWord(`lar:///ha.ka.ba/${said}`, book, true);
  expect([beside("bags/garden"), beside("bags/camp"), beside(`bags/${ID}`)], "a plain bag at that very address keeps it").toEqual([uri("bags/garden"), uri("bags/camp"), uri(`bags/${ID}`)]);
  const [B, C] = [`id-${"b".repeat(26)}`, `id-${"c".repeat(26)}`], mine = (said: string, ids: string[]) => bagAddressByWord(`lar:///ha.ka.ba/${said}`, book, false, ids);
  expect([mine("bags/garden", [B]), mine("bags/tools", [B, C]), mine("wikis/garden/working", [B])], "a bag I made answers its word, two name both, and a wiki's layer stays the wiki's").toEqual([uri(`bags/${B}`), { several: [`lar:///ha.ka.ba/bags/${B}`, `lar:///ha.ka.ba/bags/${C}`] }, uri(`wikis/${ID}/working`)]);
});
