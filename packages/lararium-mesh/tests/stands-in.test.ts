/**
 * stands-in: a wiki's page wears the realm its maker chose, as a plain tag.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { linksOf, livingLink, nameThing, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { joinByWord, settleTwins } from "../src/gather-twins.js";
import { mintFace } from "../src/thing-id.js";
import { makeThing } from "../src/wiki-by-word.js";
import { callHanded, foldersFollow, realmOf, realmWordsOf, standIn, turnThing } from "../src/stands-in.js";

const face = mintFace(), mine = nameThing({ ...face, word: "mine", names: "face" });
const bookOf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const made = (book: PlaceBook, ...ask: [names: "wiki" | "bag" | "realm", word: string, realm?: string]) => { const got = makeThing(book, ...ask); if (!("page" in got) || got.page === null) throw new Error("nothing made"); return { id: got.id, page: got.page }; };
const work = made(bookOf(mine), "realm", "work"), play = made(bookOf(mine), "realm", "play"), realms = bookOf(mine, work.page, play.page);

test("a wiki made in a realm wears that realm's page as a tag, and a realm's page wears none", () => {
  const garden = made(bookOf(mine, work.page), "wiki", "garden", work.id), book = bookOf(mine, work.page, garden.page);
  expect(garden.page["tags"]).toBe(work.page.title); expect(realmOf(book, garden.id)).toEqual({ realm: work.id });
  expect(work.page["tags"]).toBeUndefined(); expect(realmOf(book, work.id), "a home wiki goes by its realm's own id").toEqual({ realm: work.id });
});
test("a wiki whose page names no realm says so, and so does one the book lacks", () => {
  const garden = made(bookOf(mine), "wiki", "garden");
  expect(realmOf(bookOf(mine, garden.page), garden.id)).toEqual({ realm: null }); expect(realmOf(bookOf(mine), garden.id)).toEqual({ realm: null });
});
test("a realm the book lacks takes no wiki, and a wiki serves as no realm", () => {
  const garden = made(realms, "wiki", "garden");
  expect(makeThing(bookOf(mine), "wiki", "shed", work.id)).toEqual({ shut: "no-such-name", ids: [work.id] });
  expect(makeThing(bookOf(mine, garden.page), "wiki", "shed", garden.id)).toEqual({ shut: "no-such-name", ids: [garden.id] });
});
test("moving a wiki swaps its realm and keeps every other tag", () => {
  const garden = made(bookOf(mine, work.page), "wiki", "garden", work.id), tagged = { ...garden.page, tags: `${garden.page["tags"]} [[my favourites]]` };
  const moved = standIn(bookOf(mine, work.page, play.page, tagged), garden.id, play.id)!;
  expect(moved["tags"]).toBe(`[[my favourites]] ${play.page.title}`); expect(moved["caption"]).toBe("garden");
  expect(standIn(bookOf(mine, work.page, play.page, moved), garden.id, play.id), "it stands there already").toBeNull();
});
test("two devices that moved it apart leave two realms, and the book names both; the same realm twice counts once", () => {
  const garden = made(bookOf(mine), "wiki", "garden"), tags = (...ones: string[]) => bookOf(mine, work.page, play.page, { ...garden.page, tags: ones.join(" ") });
  expect(realmOf(tags(work.page.title, play.page.title), garden.id)).toEqual({ several: [work.id, play.id].sort() });
  expect(realmOf(tags(work.page.title, work.page.title), garden.id)).toEqual({ realm: work.id });
});
test("two gardens made apart join where they stand in one realm, and the joined one stands there; in two realms they stay two", () => {
  const one = made(realms, "wiki", "garden", work.id), two = made(realms, "wiki", "garden", work.id), far = made(realms, "wiki", "garden", play.id);
  const [joined] = settleTwins(bookOf(mine, work.page, one.page, two.page), () => true), book = bookOf(mine, work.page, ...joined!.pages);
  expect(realmOf(book, joined!.into)).toEqual({ realm: work.id });
  expect(settleTwins(bookOf(mine, work.page, play.page, one.page, far.page), () => true)).toEqual([]);
});
test("a person joins two gardens out of two realms: the joined one names no realm until they pick", () => {
  const one = made(realms, "wiki", "garden", work.id), far = made(realms, "wiki", "garden", play.id), said = joinByWord(bookOf(mine, one.page, far.page), "garden", () => true);
  if ("refusal" in said) throw new Error(said.refusal);
  expect(realmOf(bookOf(mine, work.page, play.page, ...said.pages), said.into)).toEqual({ realm: null });
});
test("each wiki answers the words of the realms it stands in, and follows when its realm takes another word", () => {
  const garden = made(realms, "wiki", "garden", work.id), lone = made(realms, "wiki", "lone"), book = (...pages: PageToSave[]) => bookOf(mine, work.page, play.page, garden.page, lone.page, ...pages);
  const where = (held: PlaceBook) => { const said = realmWordsOf(held); return [garden.id, lone.id, work.id].map((id) => said.get(id)); };
  expect(where(book())).toEqual([["work"], [], ["work"]]);
  expect(where(book({ ...work.page, caption: "atelier" }))).toEqual([["atelier"], [], ["atelier"]]);
  expect(where(book(standIn(book(), garden.id, play.id)!))[0]).toEqual(["play"]); expect(realmWordsOf(null).size).toBe(0);
});
test("two realms wearing one word stay two: no folder follows either until one takes another word, and every other folder goes on", () => {
  const garden = made(realms, "wiki", "garden", work.id), third = made(realms, "realm", "rest"), all = [work.id, play.id, third.id];
  const follow = (workWord: string) => foldersFollow(realmWordsOf(bookOf(mine, { ...work.page, caption: workWord }, play.page, third.page, garden.page)), all);
  expect(follow("Play")).toEqual({ [third.id]: "rest" }); expect(follow("atelier")).toEqual({ [work.id]: "atelier", [garden.id]: "atelier", [play.id]: "play", [third.id]: "rest" });
});
test("one word names a wiki apart in each realm: a making asks the realm it names, and a wiki that stands in none gets taken in", () => {
  const notes = made(realms, "wiki", "notes", work.id), book = bookOf(mine, work.page, play.page, notes.page);
  expect(makeThing(book, "wiki", "notes", work.id), "it stands there already").toEqual({ id: notes.id, page: null });
  const second = made(book, "wiki", "notes", play.id), both = bookOf(mine, work.page, play.page, notes.page, second.page);
  expect(second.id).not.toBe(notes.id); expect(realmOf(both, second.id)).toEqual({ realm: play.id });
  expect(makeThing(both, "wiki", "notes", play.id)).toEqual({ id: second.id, page: null });
  expect(makeThing(both, "wiki", "notes"), "with no realm named the word leads to two").toMatchObject({ shut: "several" });
  const loose = made(realms, "wiki", "notes");
  expect(makeThing(bookOf(mine, work.page, loose.page), "wiki", "notes", work.id)).toEqual({ id: loose.id, page: null });
  expect(makeThing(realms, "wiki", "play", play.id), "a realm answers for its home wiki").toEqual({ id: play.id, page: null });
  expect(made(realms, "wiki", "play", work.id).id, "and another realm may hold a wiki of that word").not.toBe(play.id);
});
test("one act turns a place: its realm, its word or both, in one page that keeps its other tags and the word it wore", () => {
  const notes = made(realms, "wiki", "notes", work.id), tagged = { ...notes.page, tags: `${notes.page["tags"]} [[my favourites]]` }, book = bookOf(mine, work.page, play.page, tagged);
  const both = turnThing(book, notes.id, { word: "todo", realm: play.id })!;
  expect(both).toMatchObject({ caption: "todo", tags: `[[my favourites]] ${play.page.title}` }); expect(livingLink(linksOf(bookOf(mine, both)), notes.id)!.wore).toEqual(["notes"]);
  expect(turnThing(book, notes.id, { word: "todo" })).toMatchObject({ caption: "todo", tags: tagged.tags });
  expect(turnThing(book, work.id, { word: "yard" }), "a realm takes a new word").toMatchObject({ caption: "yard", names: "realm" });
  expect(turnThing(book, notes.id, { word: "notes", realm: work.id }), "it reads so already").toBeNull();
  const back = turnThing(bookOf(mine, work.page, play.page, both), notes.id, { word: "notes" })!;
  expect(livingLink(linksOf(bookOf(mine, back)), notes.id)!.wore, "a word it wears now leaves the words it wore").toEqual(["todo"]);
});

test("a wiki somebody handed me takes my word and my realm, names nobody as its finder, and joins no wiki of mine by a matching word", () => {
  const theirs = made(bookOf(mine), "wiki", "garden").id, garden = made(realms, "wiki", "garden", play.id);
  const page = callHanded({ id: theirs, names: "wiki", word: "garden", realm: play.id }), book = bookOf(mine, play.page, garden.page, page);
  expect(page).toEqual({ title: `$:/lares/names/${theirs}`, caption: "garden", names: "wiki", tags: play.page.title });
  expect(realmOf(book, theirs)).toEqual({ realm: play.id });
  expect(settleTwins(book, () => true), "another person's wiki stays apart from mine of the same word").toEqual([]);
  expect(turnThing(book, theirs, { word: "patch" }), "a later word turns the same page").toMatchObject({ title: page.title, caption: "patch", wore: "garden" });
});
