/**
 * a-shown-address-wears-its-name — WHERE A PAGE DRAWS AN ADDRESS, ITS WIKI READS BY THE NAME THIS READER KNOWS
 * (lar:///ha.ka.ba/course/one-module-answers-each-slot).
 */
import { expect, test } from "vitest";
import { addressSaved, addressShown } from "../src/page-names.js";
import { SWITCHER_STATE_TITLE } from "../src/beside-scope.js";
import { bookOf, idOf } from "../../lararium-mesh/tests/support/names.js";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";

const BEACH = idOf("beach"), COOKING = idOf("cooking");
const fields = { title: SWITCHER_STATE_TITLE, list: [BEACH, COOKING, "my_notes"] };
const maker = "1b1b1b1b-0000-4000-8000-000000000001", handed: HandedWiki[] = [[BEACH, "my_beach"], [COOKING, "cooking"]].map(([slug, word]) => ({ slug: slug!, handle: word!, maker }));
/** A page that holds the reader's own book, with the switcher's tiddler beside it. */
const pageOf = (wikis: HandedWiki[], ...words: string[]): Parameters<typeof addressShown>[1] => {
  const mine = bookOf(...words), pages = new Map<string, Record<string, unknown>>([[fields.title, { ...fields, handed: JSON.stringify(wikis) }]]);
  for (const title of mine.titles()) pages.set(title, mine.page(title) as Record<string, unknown>);
  return { getTiddler: (title) => (pages.has(title) ? { fields: pages.get(title)! } : undefined), allTitles: () => [...pages.keys()], getGlobalCache: (_name, make) => make() };
};
const page = pageOf(handed);

test("a handed wiki reads by its name, an underscore in its word or none", () => {
  expect(addressShown(`lar://${COOKING}/#Rice`, page), "CONTROL: a word with no underscore").toBe("lar://cooking/#Rice");
  expect(addressShown(`lar://${BEACH}/#Tide`, page)).toBe("lar://my_beach/#Tide");
});

test("an address of the reader's own wiki, or of none this page holds, stands as written", () => {
  for (const address of ["lar://my_notes/#One", "lar://far_away/#Two", "lar:///ha.ka.ba/notes"]) expect(addressShown(address, page)).toBe(address);
});

test("a realm's own name saves as the wiki it starts at, and my own word for a wiki draws and saves alike", () => {
  const mine = pageOf(handed, "shed:", "tools"), SHED = idOf("realm shed"), TOOLS = idOf("tools");
  expect(addressSaved("shed:lar:///#Beds", mine)).toBe(`lar://${SHED}/#Beds`);
  expect([addressSaved("lar://tools/#Saw", mine), addressShown(`lar://${TOOLS}/#Saw`, mine)]).toEqual([`lar://${TOOLS}/#Saw`, "lar://tools/#Saw"]);
  expect(addressSaved("lar://nowhere/#Beds", mine), "CONTROL: a word nothing wears").toBe("lar://nowhere/#Beds");
});
