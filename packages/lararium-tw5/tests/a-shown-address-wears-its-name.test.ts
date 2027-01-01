/**
 * a-shown-address-wears-its-name — WHERE A PAGE DRAWS AN ADDRESS, ITS WIKI READS BY THE NAME THIS READER KNOWS
 * (lar:///ha.ka.ba/course/one-module-answers-each-slot).
 */
import { expect, test } from "vitest";
import { addressSaved, addressShown } from "../src/page-names.js";
import { SWITCHER_STATE_TITLE } from "../src/beside-scope.js";
import { derivedIslandLabels } from "@lararium/mesh/island";
import type { HandedWiki } from "@lararium/mesh/handed-wiki";

const fields = { title: SWITCHER_STATE_TITLE, list: ["my_beach-af8a364899", "cooking-1234567890", "my_notes"] };
const maker = "1b1b1b1b-0000-4000-8000-000000000001", handed: HandedWiki[] = [["my_beach-af8a364899", "my_beach"], ["cooking-1234567890", "cooking"]].map(([slug, word]) => ({ slug: slug!, word: word!, maker }));
/** A page whose book holds these wikis, and the switcher's list beside it. */
const pageOf = (wikis: HandedWiki[], more: Record<string, unknown> = {}): Parameters<typeof addressShown>[1] => {
  const held = new Map<string, Record<string, unknown>>([...derivedIslandLabels(["my_notes"], [], wikis), { ...fields, ...more }].map((one) => [String(one["title"]), one]));
  return { getTiddler: (title) => (held.has(title) ? { fields: held.get(title)! } : undefined), filterTiddlers: () => [...held.keys()].filter((title) => title !== SWITCHER_STATE_TITLE), getGlobalCache: (_name, make) => make() };
};
const page = pageOf(handed);

test("a handed wiki reads by its name, an underscore in its word or none", () => {
  expect(addressShown("lar://cooking-1234567890/#Rice", page), "CONTROL: a word with no underscore").toBe("lar://cooking/#Rice");
  expect(addressShown("lar://my_beach-af8a364899/#Tide", page)).toBe("lar://my_beach/#Tide");
});

test("an address of the reader's own wiki, or of none this page holds, stands as written", () => {
  for (const address of ["lar://my_notes/#One", "lar://far_away/#Two", "lar:///ha.ka.ba/notes"]) expect(addressShown(address, page)).toBe(address);
});

test("a realm's own name saves as the wiki it starts at, and a wiki that wears the word itself comes first", () => {
  const realms = JSON.stringify([{ owner: "shed", slug: "my_notes", starts: true, space: "my_notes" }]);
  expect(addressSaved("lar://shed/#Beds", pageOf(handed, { realms }))).toBe("lar://my_notes/#Beds");
  expect(addressSaved("lar://nowhere/#Beds", pageOf(handed, { realms })), "CONTROL: a word nothing wears").toBe("lar://nowhere/#Beds");
  const both = pageOf([...handed, { slug: "tools-5555555555", word: "tools", maker, handle: "shed" }], { realms, list: [...fields.list, "tools-5555555555"] });
  expect(addressSaved("lar://shed/#Beds", both)).toBe("lar://tools-5555555555/#Beds");
  expect(addressSaved("shed:lar:///#Beds", both), "the realm in front still opens the realm").toBe("lar://my_notes/#Beds");
});
