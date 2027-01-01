/** The vessel reads an address by its face's own book, over the wikis it holds (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads). */
import { describe, expect, test } from "vitest";
import { nameThing, type PlaceBook } from "@lararium/mesh/place-book";
import { realmTag } from "@lararium/mesh/stands-in";
import { mintFace } from "@lararium/mesh/thing-id";
import { addressInVessel, wordsInVessel } from "../src/address-in-vessel.js";

const id = (letter: string): string => `id-${letter.repeat(26)}`, face = mintFace();
/** A face's book: its own page, and each wiki or realm it made, by the word it calls it. */
const bookOf = (...made: { id: string; word: string; names?: "realm"; realm?: string }[]): PlaceBook => {
  const pages = new Map([nameThing({ ...face, word: "ana", names: "face" }), ...made.map((one) => ({ ...nameThing({ id: one.id, seed: "", word: one.word, names: one.names ?? "wiki", foundBy: face.id }), ...(one.realm ? { tags: realmTag(one.realm) } : {}) }))].map((page) => [page.title, page]));
  return { titles: () => pages.keys(), page: (title) => pages.get(title) };
};
const wikis = ["daemon", "herm", "library"], title = "lar:///ha.ka.ba/page";

describe("an address a page could not settle", () => {
  test("names a house wiki by its word, or a realm by its prefix, with the title to land on", () => {
    expect(addressInVessel("lar://library/#Room%204", { mine: null, wikis })).toEqual({ wiki: "library", title: "Room 4" });
    for (const realm of ["herm", "library"]) expect(addressInVessel(`${realm}:lar:///ha.ka.ba/page`, { mine: null, wikis })).toEqual({ wiki: realm, title });
  });

  test("RED: a wiki of my own opens by the word I call it, by its realm, and by the id a page rests it under", () => {
    const here = { mine: bookOf({ id: id("g"), word: "garden", names: "realm" }, { id: id("n"), word: "Notes", realm: id("g") }), wikis: [...wikis, id("n"), id("g")] };
    for (const said of ["lar://notes/", "garden:lar://notes/", `lar://${id("n")}/`]) expect(addressInVessel(`${said}ha.ka.ba/page`, here), said).toEqual({ wiki: id("n"), title });
    expect(addressInVessel("garden:lar:///ha.ka.ba/page", here)).toEqual({ wiki: id("g"), title });
  });

  test("a word nobody here wears refuses by name, before the book came too, and a hostless title names no wiki", () => {
    expect(addressInVessel("lar://meadow/ha.ka.ba/page", { mine: bookOf(), wikis })).toEqual({ refused: expect.stringMatching(/^address-[a-z-]+: .*meadow/) });
    expect(addressInVessel("lar://meadow/ha.ka.ba/page", { mine: null, waits: true, wikis })).toEqual({ refused: expect.stringMatching(/^address-not-here-yet/) });
    expect(addressInVessel(title, { mine: bookOf(), wikis })).toEqual({ refused: expect.stringMatching(/^address-names-no-wiki/) });
  });

  test("RED: a handed wiki opens by its published word, mine answers first, and two under one word open by their ids", () => {
    const given = ["p", "q"].map((letter) => ({ slug: id(letter), handle: "notes", maker: `maker-${letter}` })), one = given.slice(0, 1);
    const opens = (here: Parameters<typeof wordsInVessel>[0], said: string) => addressInVessel(`lar://${said}/ha.ka.ba/page`, here);
    const alone = { mine: bookOf(), wikis, handed: one }, both = { mine: bookOf(), wikis, handed: given }, beside = { mine: bookOf({ id: id("n"), word: "notes" }), wikis, handed: one };
    expect(opens(alone, "notes")).toEqual({ wiki: id("p"), title });
    const early = { ...alone, mine: null, waits: true };
    expect(opens(early, "notes"), "the book on its way may hold a `notes` of my own").toEqual({ refused: expect.stringMatching(/^address-not-here-yet/) });
    expect(opens(early, id("p")), "an id needs no book").toEqual({ wiki: id("p"), title });
    expect(opens(beside, "notes")).toEqual({ wiki: id("n"), title });
    expect(opens(both, "notes")).toEqual({ refused: expect.stringMatching(/shared/) });
    expect(wordsInVessel(alone)).toEqual({ [id("p")]: "notes" });
    for (const here of [alone, both, beside]) for (const [slug, word] of Object.entries(wordsInVessel(here))) expect(opens(here, word)).toEqual({ wiki: slug, title });
  });
});
