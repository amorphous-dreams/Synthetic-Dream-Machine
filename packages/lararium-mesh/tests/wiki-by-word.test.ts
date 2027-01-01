/**
 * wiki-by-word: a word opens a wiki by the reader's own book, and nothing ever opens by the word alone.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { describe, expect, test } from "vitest";
import { canonDocUrl, layerDocUrl, thingLayer, wikiAddressKey } from "../src/layer-address.js";
import { linksOf, listThing, nameThing, renameThing, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { mintCircle, mintThing } from "../src/thing-id.js";
import { bagAddressByWord, makeThing, openBook, bagByWord, secretOfCircle, wikiByWord, wordsOfWikis } from "../src/wiki-by-word.js";

const key = (fill: number) => new Uint8Array(32).fill(fill), home = mintCircle("own"), bens = mintCircle("shared");
const secrets = { own: () => key(1), circle: (id: string) => (id === bens.id ? key(9) : null) };
const mine = nameThing({ ...home, word: "mine", names: "circle" }), ours = nameThing({ ...bens, word: "Ben and me", names: "circle" });
const bookOf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const garden = mintThing(home.id), page = nameThing({ ...garden, word: "garden", names: "wiki" });
const at = (secret: number, id: string) => { const k = wikiAddressKey(key(secret), id); return { canon: canonDocUrl(k), working: layerDocUrl(k, "working"), personal: layerDocUrl(k, "personal") }; };

test("a word opens the wiki its page names, at an address the word never touched", () => {
  const got = wikiByWord(bookOf(mine, page), secrets, "garden");
  expect(got).toEqual({ id: garden.id, circle: home.id, layers: at(1, garden.id) }); expect(got).not.toMatchObject({ layers: at(1, "garden") });
  expect(wikiByWord(bookOf(mine, page), secrets, garden.id), "its id opens the same").toEqual(got);
});
test("a rename moves the word, and the wiki stands where it stood", () => {
  const book = bookOf(mine, page), turned = bookOf(mine, renameThing(book, garden.id, "orchard")!);
  expect(wikiByWord(turned, secrets, "orchard")).toEqual(wikiByWord(book, secrets, "garden")); expect(wikiByWord(turned, secrets, "garden")).toEqual({ shut: "no-such-name", ids: [] });
});
test("a book that is late, blank or lacks its owner's page waits, and gives no address", () => {
  for (const book of [null, bookOf(), bookOf(ours)]) expect(wikiByWord(book, secrets, "garden")).toEqual({ shut: "not-here-yet", ids: [] });
});
test("two under one word, an unread page and a page that proves nothing each say so, and give no address", () => {
  const other = mintThing(home.id), twin = nameThing({ ...other, word: "garden", names: "wiki" });
  expect(wikiByWord(bookOf(mine, page, twin), secrets, "garden")).toEqual({ shut: "several", ids: [garden.id, other.id].sort() });
  expect(wikiByWord(bookOf(mine, { ...page, names: "nobody-knows" }), secrets, "garden")).toEqual({ shut: "unread-page", ids: [garden.id] });
  expect(wikiByWord(bookOf(mine, { ...page, seed: other.seed }), secrets, "garden")).toEqual({ shut: "page-disagrees", ids: [garden.id] });
  expect(wikiByWord(bookOf(mine, listThing({ id: garden.id, word: "garden", names: "wiki" })), secrets, "garden"), "a list vouches for nothing").toEqual({ shut: "not-here-yet", ids: [garden.id] });
});
test("a wiki of a circle opens by that circle's secret, never by mine, and waits where the secret has not come", () => {
  const camp = mintThing(bens.id), book = bookOf(mine, ours, nameThing({ ...camp, word: "camp", names: "wiki" }));
  expect(wikiByWord(book, secrets, "camp")).toEqual({ id: camp.id, circle: bens.id, layers: at(9, camp.id) });
  expect(wikiByWord(book, { ...secrets, circle: () => null }, "camp")).toEqual({ shut: "not-here-yet", ids: [camp.id] });
});
test("a wiki made again under a retired word stands somewhere fresh", () => {
  const again = mintThing(home.id), got = wikiByWord(bookOf(mine, nameThing({ ...again, word: "garden", names: "wiki" })), secrets, "garden");
  expect(got).toEqual({ id: again.id, circle: home.id, layers: at(1, again.id) }); expect(at(1, again.id).canon).not.toBe(at(1, garden.id).canon);
});
test("the daemon wiki holds the book, so it opens with none, from the private name alone", () => {
  for (const book of [null, bookOf(mine, page)]) expect(wikiByWord(book, secrets, "daemon")).toEqual({ id: "daemon", circle: null, layers: at(1, "daemon") });
  expect(wikiByWord(null, { ...secrets, own: () => null }, "daemon")).toEqual({ shut: "not-here-yet", ids: [] });
});
test("every secret a reading takes leaves wiped", () => {
  const taken: Uint8Array[] = [], watch = (k: Uint8Array) => { taken.push(k); return k; };
  wikiByWord(bookOf(mine, page), { own: () => watch(key(1)), circle: () => watch(key(9)) }, "garden"); wikiByWord(null, { own: () => watch(key(1)), circle: () => null }, "daemon");
  expect(taken).toHaveLength(2); expect(taken.every((k) => k.every((byte) => byte === 0))).toBe(true);
});

test("a founding brings the book first: each folder finds the id it had, whatever keys the new house holds", () => {
  const disk = [mine, page], back = bookOf(...disk), secret = { own: () => key(5), circle: () => null };
  expect(openBook(back, "mine"), "a book that came back keeps its circle").toBeNull(); expect(makeThing(back, "wiki", "garden")).toEqual({ id: garden.id, page: null });
  expect(wikiByWord(back, secret, "garden")).toEqual({ id: garden.id, circle: home.id, layers: at(5, garden.id) });
});
test("a folder that pours ahead of its book makes nothing, so one word never leads to two wikis", () => {
  for (const book of [null, bookOf(), bookOf(ours)]) expect(makeThing(book, "wiki", "garden")).toEqual({ shut: "not-here-yet", ids: [] });
  expect(makeThing(bookOf(mine, page), "wiki", "garden")).toEqual({ id: garden.id, page: null });
});
test("a house whose disk holds no book opens one, and each folder takes a fresh id once", () => {
  const first = openBook(bookOf(), "mine")!, made = makeThing(bookOf(first), "wiki", "garden"); if (!("page" in made) || !made.page) throw new Error("no page made");
  const book = bookOf(first, made.page); expect(makeThing(book, "wiki", "Garden"), "its capitals change nothing").toEqual({ id: made.id, page: null });
  expect(wikiByWord(book, secrets, "garden")).toMatchObject({ id: made.id, layers: at(1, made.id) }); expect(openBook(book, "mine")).toBeNull();
});
test("a word two wikis wear, or an unread page, makes nothing; the daemon wiki takes no page", () => {
  const other = mintThing(home.id), twin = nameThing({ ...other, word: "garden", names: "wiki" });
  expect(makeThing(bookOf(mine, page, twin), "wiki", "garden")).toMatchObject({ shut: "several" }); expect(makeThing(bookOf(mine, { ...page, names: "nobody-knows" }), "wiki", "shed")).toMatchObject({ shut: "unread-page" });
  expect(makeThing(null, "wiki", "daemon")).toEqual({ id: "daemon", page: null });
});

test("each wiki the house names stands at its role with no page, and a person's page never turns it", () => {
  for (const word of ["daemon", "herm", "crossroads", "lararium"]) {
    const planted = nameThing({ ...garden, word, names: "wiki" });
    for (const book of [null, bookOf(mine, planted)]) { expect(wikiByWord(book, secrets, word), word).toEqual({ id: word, circle: null, layers: at(1, word) }); expect(makeThing(book, "wiki", word)).toEqual({ id: word, page: null }); }
  }
});
test("a bag gets its id and its place by the road a wiki takes, and the two may wear one word", () => {
  const first = openBook(bookOf(), "mine")!, bag = makeThing(bookOf(first), "bag", "pears"); if (!("page" in bag) || !bag.page) throw new Error("no page made");
  const wiki = makeThing(bookOf(first, bag.page), "wiki", "pears"); if (!("page" in wiki) || !wiki.page) throw new Error("no page made");
  const book = bookOf(first, bag.page, wiki.page); expect(wiki.id).not.toBe(bag.id);
  expect(makeThing(book, "bag", "Pears")).toEqual({ id: bag.id, page: null }); expect(bagByWord(book, secrets, "pears")).toMatchObject({ id: bag.id, url: at(1, bag.id).canon });
  expect(wikiByWord(book, secrets, "pears")).toMatchObject({ id: wiki.id }); expect(bagByWord(bookOf(first), secrets, "pears")).toEqual({ shut: "no-such-name", ids: [] });
  expect(bagByWord(null, secrets, "pears")).toEqual({ shut: "not-here-yet", ids: [] });
});
test("whoever asks by page and whoever asks by word reach one address, in my circle and in Ben's", () => {
  const camp = mintThing(bens.id), book = bookOf(mine, page, ours, nameThing({ ...camp, word: "camp", names: "wiki" })), links = linksOf(book), secretOf = secretOfCircle(book, secrets);
  for (const word of ["garden", "camp"]) {
    const got = wikiByWord(book, secrets, word); if ("shut" in got) throw new Error(got.shut);
    expect(thingLayer(secretOf, links.find((link) => link.id === got.id)!, "working")).toEqual({ url: got.layers.working });
  }
});

describe("the words a label book draws", () => {
  const page = (id: string, word: string, more: Record<string, string> = {}) => [`$:/lares/names/${id}`, { title: `$:/lares/names/${id}`, text: word, names: "wiki", ...more }] as const;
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
  const ID = `id-${"a".repeat(26)}`, book = { spaceOf: (word: string) => ({ garden: ID, herm: "herm", [ID]: ID } as Record<string, string>)[word] ?? null, choices: (word: string) => (word === "camp" ? ["worn-camp", "worn-2-camp"] : []) };
  const at = (uri: string) => bagAddressByWord(`lar:///ha.ka.ba/${uri}`, book), uri = (said: string) => ({ uri: `lar:///ha.ka.ba/${said}` });
  expect([at("bags/garden"), at("wikis/garden/working"), at(`bags/${ID}`)]).toEqual([uri(`bags/${ID}`), uri(`wikis/${ID}/working`), uri(`bags/${ID}`)]);
  expect([at("bags/herm"), at("bags/satchel"), at("notes/garden")]).toEqual([uri("bags/herm"), uri("bags/satchel"), uri("notes/garden")]);
  expect(at("bags/camp")).toEqual({ several: ["worn-camp", "worn-2-camp"] });
  const beside = (said: string) => bagAddressByWord(`lar:///ha.ka.ba/${said}`, book, true);
  expect([beside("bags/garden"), beside("bags/camp"), beside(`bags/${ID}`)], "a plain bag at that very address keeps it").toEqual([uri("bags/garden"), uri("bags/camp"), uri(`bags/${ID}`)]);
  const [B, C] = [`id-${"b".repeat(26)}`, `id-${"c".repeat(26)}`], mine = (said: string, ids: string[]) => bagAddressByWord(`lar:///ha.ka.ba/${said}`, book, false, ids);
  expect([mine("bags/garden", [B]), mine("bags/tools", [B, C]), mine("wikis/garden/working", [B])], "a bag I made answers its word, two name both, and a wiki's layer stays the wiki's").toEqual([uri(`bags/${B}`), { several: [`lar:///ha.ka.ba/bags/${B}`, `lar:///ha.ka.ba/bags/${C}`] }, uri(`wikis/${ID}/working`)]);
});
