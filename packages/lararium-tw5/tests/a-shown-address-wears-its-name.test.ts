/**
 * a-shown-address-wears-its-name — WHERE A PAGE DRAWS AN ADDRESS, ITS WIKI READS BY THE NAME THIS READER KNOWS
 * (lar:///ha.ka.ba/course/one-module-answers-each-slot).
 */
import { expect, test } from "vitest";
import { addressSaved, addressShown } from "../src/page-names.js";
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

test("a realm's own name saves as the wiki it starts at, and a wiki that wears the word itself comes first", () => {
  const realms = JSON.stringify([{ owner: "shed", slug: "my_notes", starts: true, space: "my_notes" }]);
  const asks = (more: Record<string, unknown>) => ({ getTiddler: (title: string) => (title === SWITCHER_STATE_TITLE ? { fields: { ...fields, realms, ...more } } : undefined) }) as unknown as Parameters<typeof addressSaved>[1];
  expect(addressSaved("lar://shed/#Beds", asks({}))).toBe("lar://my_notes/#Beds");
  expect(addressSaved("lar://nowhere/#Beds", asks({})), "CONTROL: a word nothing wears").toBe("lar://nowhere/#Beds");
  const both = asks({ list: [...fields.list, "tools-5555555555"], "name-tools-5555555555": "shed" });
  expect(addressSaved("lar://shed/#Beds", both)).toBe("lar://tools-5555555555/#Beds");
  expect(addressSaved("shed:lar:///#Beds", both), "the realm in front still opens the realm").toBe("lar://my_notes/#Beds");
});
