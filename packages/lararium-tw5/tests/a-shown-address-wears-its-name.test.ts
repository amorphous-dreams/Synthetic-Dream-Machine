/**
 * a-shown-address-wears-its-name — WHERE A PAGE DRAWS AN ADDRESS, ITS WIKI READS BY THE NAME THIS READER KNOWS
 * (lar:///ha.ka.ba/course/one-module-answers-each-slot).
 */
import { expect, test } from "vitest";
import { addressShown } from "../src/page-names.js";
import { SWITCHER_STATE_TITLE } from "../src/beside-scope.js";

const fields = { title: SWITCHER_STATE_TITLE, list: ["my_beach-af8a364899", "cooking-1234567890", "my_notes"], "name-my_beach-af8a364899": "my_beach", "name-cooking-1234567890": "cooking" };
const page = { getTiddler: (title: string) => (title === SWITCHER_STATE_TITLE ? { fields } : undefined) } as unknown as Parameters<typeof addressShown>[1];

test("a handed wiki reads by its name, an underscore in its word or none", () => {
  expect(addressShown("lar://cooking-1234567890/#Rice", page), "CONTROL: a word with no underscore").toBe("lar://cooking/#Rice");
  expect(addressShown("lar://my_beach-af8a364899/#Tide", page)).toBe("lar://my_beach/#Tide");
});

test("an address of the reader's own wiki, or of none this page holds, stands as written", () => {
  for (const address of ["lar://my_notes/#One", "lar://far_away/#Two", "lar:///ha.ka.ba/notes"]) expect(addressShown(address, page)).toBe(address);
});
