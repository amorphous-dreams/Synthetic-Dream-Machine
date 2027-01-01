/**
 * a-page-reads-the-one-book — A LINK PRESSED ON A PAGE LEADS WHERE THE SAME LINK LEADS AT A TERMINAL
 * (lar:///ha.ka.ba/kina/a-page-keeps-a-smaller-book-of-names).
 *
 * Mara shares a garden as "anas-garden" and renames it. Bram publishes "anas-garden". The reader holds an old link. A real TiddlyWiki
 * stands here, holding the reader's own names book and the switcher's tiddler.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { type HandedWiki } from "@lararium/mesh/handed-wiki";
import { bookOf, idOf } from "../../lararium-mesh/tests/support/names.js";
import { addressSaved, addressShown, placeHere, sharedLine, type PageNamesWiki } from "../src/page-names.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const MARA = "1b1b1b1b-0000-4000-8000-000000000001", BRAM = "2c2c2c2c-0000-4000-8000-000000000002";
const mara: HandedWiki = { slug: idOf("mara notes"), maker: MARA, handle: "The Rose Yard", wore: ["anas-garden"] };
const bram: HandedWiki = { slug: idOf("bram notes"), maker: BRAM, handle: "Anas Garden" };
const OLD = "lar://anas-garden/#Beds";
describe.skipIf(wikiSkip)(`a page reads the one book${skipNote}`, () => {
  let engine: TW5Engine, wiki: PageNamesWiki;
  const reach = (own: string[], handed: HandedWiki[]): void => {
    const mine = bookOf(...own), tw = (engine as unknown as { $tw: any }).$tw;
    for (const title of tw.wiki.filterTiddlers("[prefix[$:/lares/names/]]")) tw.wiki.deleteTiddler(title);
    for (const title of mine.titles()) tw.wiki.addTiddler(new tw.Tiddler(mine.page(title)));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/switcher", handed: JSON.stringify(handed) }));
  };

  beforeAll(async () => { engine = await bootTestWiki(); wiki = (engine as unknown as { $tw: { wiki: never } }).$tw.wiki; });

  test("an old link still opens the garden it meant, until another maker publishes the word", () => {
    reach([], [mara]);
    expect(placeHere(OLD, wiki)).toEqual({ word: mara.slug, title: "Beds" });
    expect(addressShown(`lar://${mara.slug}/#Beds`, wiki)).toBe("lar://the-rose-yard/#Beds");
  });

  test("a word two gardens share opens neither, and the line says a word for each that opens it", () => {
    reach([], [mara, bram]);
    expect(placeHere(OLD, wiki)).toBeNull();
    const line = sharedLine(OLD, wiki)!, words = [...line.matchAll(/lar:\/\/([a-z0-9-]+)\/(?!#)/g)].map((hit) => hit[1]!);
    expect(words.map((word) => placeHere(`lar://${word}/`, wiki)?.word).sort()).toEqual([mara.slug, bram.slug].sort());
    expect(addressSaved(OLD, wiki), "a save guesses at neither").toBe(OLD);
    for (const one of [mara, bram]) expect(placeHere(addressShown(`lar://${one.slug}/#Beds`, wiki), wiki)?.word, "what the page draws opens again").toBe(one.slug);
  });

  test("the reader's own wiki of that word keeps it, and a word nobody holds stands as spelled", () => {
    reach(["anas-garden"], [mara, bram]);
    expect(placeHere(OLD, wiki)?.word).toBe(idOf("anas-garden"));
    expect(placeHere("lar://nowhere/#Beds", wiki)).toEqual({ word: "nowhere", title: "Beds" });
    expect(sharedLine("lar://nowhere/#Beds", wiki)).toBeNull();
  });
});
