/** The word a person reads for each wiki somebody handed them leads to that wiki alone. */
import { expect, test } from "vitest";
import { bookReader, placeAt } from "@lararium/mesh/book-reader";
import { nameThing, type PlaceBook } from "@lararium/mesh/place-book";
import { mintFace } from "@lararium/mesh/thing-id";
import { type NamesHere, wordsInVessel } from "../src/words-in-vessel.js";

const id = (letter: string): string => `id-${letter.repeat(26)}`, face = mintFace();
/** A face's book: its own page, and each wiki it made, by the word it calls it. */
const bookOf = (...made: { id: string; word: string }[]): PlaceBook => {
  const pages = new Map([nameThing({ ...face, word: "ana", names: "face" }), ...made.map((one) => nameThing({ ...one, seed: "", names: "wiki", foundBy: face.id }))].map((page) => [page.title, page]));
  return { titles: () => pages.keys(), page: (title) => pages.get(title) };
};

test("RED: a handed wiki reads by its published word, and by its id where my own wiki or another's wears that word", () => {
  const wikis = ["daemon", "herm", "library"], given = ["p", "q"].map((letter) => ({ slug: id(letter), handle: "notes", maker: `maker-${letter}` })), one = given.slice(0, 1);
  const alone = { mine: bookOf(), wikis, handed: one }, both = { ...alone, handed: given }, beside = { ...alone, mine: bookOf({ id: id("n"), word: "notes" }) };
  expect(wordsInVessel(alone)).toEqual({ [id("p")]: "notes" });
  expect(wordsInVessel(both)).toEqual({ [id("p")]: id("p"), [id("q")]: id("q") });
  expect(wordsInVessel(beside)).toEqual({ [id("p")]: id("p") });
  for (const here of [alone, both, beside] as NamesHere[]) for (const [slug, word] of Object.entries(wordsInVessel(here)))
    expect(placeAt(word, bookReader({ ...here, house: here.wikis }))).toBe(slug);
});
