/**
 * init-in-a-realm: one act makes a wiki in the realm its maker picks, whichever door they press it from.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { nameThing, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";
import { realmOf, standIn } from "@lararium/mesh/stands-in";
import { makeThing } from "@lararium/mesh/wiki-by-word";
import { realmChosen, realmOrNone, standWhereUnsaid } from "../src/realm-chosen.js";

const bookInHand = () => {
  const mine = nameThing({ ...mintFace(), word: "mine", names: "face" }), held = new Map<string, PageToSave>([[mine.title, mine]]);
  const book: PlaceBook = { titles: () => held.keys(), page: (title) => held.get(title) };
  const make = async (word: string, names: "wiki" | "bag" | "realm" = "wiki", realm?: string) => { const made = makeThing(book, names, word, realm); if ("page" in made && made.page) held.set(made.page.title, made.page); return made; };
  const stand = async (id: string, realm: string) => { const page = standIn(book, id, realm); if (page) held.set(page.title, page); return { realm }; };
  const realms = async () => new Map([...held.values()].filter((page) => page["names"] === "realm").map((page) => [page.title.split("/").at(-1)!, page["caption"]!]));
  const standing = async () => new Map([...held.values()].filter((page) => page["names"] === "wiki").map((page) => { const id = page.title.split("/").at(-1)!, at = realmOf(book, id); return [id, "several" in at ? at.several : at.realm === null ? [] : [at.realm]] as const; }));
  const words = async () => new Map([...held.values()].filter((page) => page["names"] === "realm" || page["names"] === "wiki").map((page) => [page.title.split("/").at(-1)!, page["caption"]!]));
  return { make, stand, realms, words, standing, at: (id: string) => realmOf(book, id) };
};
const idOf = (made: object): string => (made as { id: string }).id;

test("a wiki made in a realm already there stands in it, by the realm's word or its id", async () => {
  const book = bookInHand(), work = idOf(await book.make("work", "realm"));
  expect(await realmChosen(book, { realm: "Work", slug: "notes" })).toEqual({ id: work, word: "work" }); expect(await realmChosen(book, { realm: work, slug: "notes" })).toEqual({ id: work, word: "work" });
});
test("making a realm's home founds the realm, once, whether the home goes unsaid or wears the realm's word", async () => {
  const book = bookInHand(), chosen = (await realmChosen(book, { realm: "garden" }))!;
  expect(await realmChosen(book, { realm: "garden", slug: "Garden" })).toEqual(chosen); expect([...await book.realms()]).toEqual([[chosen.id, "garden"]]);
  expect(idOf(await book.make("garden", "wiki", chosen.id)), "the home wiki goes by the realm's id").toBe(chosen.id);
});
test("a realm nobody made refuses and names the ones that stand; a making that names none goes on", async () => {
  const book = bookInHand(); await book.make("work", "realm"); await book.make("play", "realm");
  await expect(realmChosen(book, { realm: "wrok", slug: "notes" })).rejects.toMatchObject({ reason: "realm-unnamed", message: expect.stringMatching(/play, work/) });
  expect([...(await book.realms()).values()], "a slip of the hand founds no realm").toEqual(["work", "play"]); expect(await realmChosen(book, {})).toBeNull();
});
test("a wiki that stands already takes a realm only where its page names none; elsewhere it stays and says where", async () => {
  const book = bookInHand(), work = (await realmChosen(book, { realm: "work" }))!, play = (await realmChosen(book, { realm: "play" }))!, garden = idOf(await book.make("garden"));
  expect(await standWhereUnsaid(book, garden, work)).toEqual(["work"]); expect(book.at(garden)).toEqual({ realm: work.id });
  expect(await standWhereUnsaid(book, garden, play)).toEqual(["work"]); expect(book.at(garden)).toEqual({ realm: work.id });
  expect(await standWhereUnsaid(book, garden, play, true), "a person says move").toEqual(["play"]); expect(book.at(garden)).toEqual({ realm: play.id });
});
test("the house keeps its own realms: a wiki made in the herm would reach every device of its face, so none gets made there", async () => {
  const book = bookInHand();
  for (const ask of [{ realm: "herm", slug: "notes" }, { realm: "herm" }, { realm: "crossroads" }]) await expect(realmChosen(book, ask)).rejects.toMatchObject({ reason: "realm-word-kept" });
  expect([...await book.realms()]).toEqual([]);
});
test("a new realm takes no word one of this face's wikis wears, so one word never leads to two", async () => {
  const book = bookInHand(); await book.make("garden");
  await expect(realmChosen(book, { realm: "Garden" })).rejects.toMatchObject({ reason: "realm-word-worn" });
  await expect(realmChosen(book, { realm: "garden" })).rejects.toMatchObject({ reason: "realm-word-worn" }); expect([...await book.realms()]).toEqual([]);
});
test("two folders whose words cross both get their wiki: the one whose realm cannot be made begins in none and says why", async () => {
  const book = bookInHand(), pours = async (pet: string, word: string) => { const { realm, unmet } = await realmOrNone(book, { realm: pet, "realm-or-none": "yes" }); return { at: book.at(idOf(await book.make(word, "wiki", realm?.id))), unmet }; };
  const first = await pours("house", "work"), second = await pours("work", "garden");
  expect(first).toMatchObject({ at: { realm: expect.any(String) }, unmet: undefined });
  expect(second).toEqual({ at: { realm: null }, unmet: expect.stringMatching(/^realm-word-worn: /) });
  await expect(realmOrNone(book, { realm: "work" }), "a person's own line refuses").rejects.toMatchObject({ reason: "realm-word-worn" });
});
test("a folder marked with a wiki this face's book never named founds no realm around it, and a realm already there still takes its pages", async () => {
  const book = bookInHand(), strange = mintThing("x").id, pour = { slug: strange, word: "garden", realm: "garden", "realm-or-none": "yes" };
  expect(await realmOrNone(book, pour)).toEqual({ realm: null, unmet: expect.stringMatching(/^no-such-name: /) }); expect([...await book.realms()], "no word leads to an empty place").toEqual([]);
  const garden = idOf(await book.make("garden", "realm"));
  expect(await realmOrNone(book, pour)).toEqual({ realm: { id: garden, word: "garden" } });
});
