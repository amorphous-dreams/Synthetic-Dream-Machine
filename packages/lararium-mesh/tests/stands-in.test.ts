/**
 * stands-in: a wiki's page wears the realm its maker chose, as a plain tag.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { nameThing, type PageToSave, type PlaceBook } from "../src/place-book.js";
import { joinByWord, settleTwins } from "../src/gather-twins.js";
import { mintFace } from "../src/thing-id.js";
import { makeThing } from "../src/wiki-by-word.js";
import { foldersFollow, realmOf, realmWordsOf, standIn } from "../src/stands-in.js";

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
