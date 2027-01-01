/** A share names its wiki by its maker's word, and the landing reads that word in the maker's own book (`share-words`). */
import { expect, test } from "vitest";
import type { ShareEntry } from "@lararium/mesh/share-config";
import { sharesById } from "../src/share-words.js";

const id = (letter: string): string => `id-${letter.repeat(26)}`;
const [ANA, BEN] = ["ana-key", "ben-key"];
const garden = (owner: string): ShareEntry => ({ slug: "garden", kind: "wiki", owner, read: "", write: "cy" });
const makers = [{ key: ANA, words: new Map([[id("a"), "Garden"], [id("d"), "diary"]]) }, { key: BEN, words: new Map([[id("b"), "garden"]]) }];

test("two makers each share a garden, and each entry turns to its own maker's wiki", () => {
  const turned = sharesById([garden(ANA), garden(BEN)], makers);
  expect(turned.entries.map((entry) => entry.slug)).toEqual([id("a"), id("b")]);
  expect(turned.keyOf(`${BEN}/garden`)).toBe(`${BEN}/${id("b")}`);
  expect(turned.keyOf("garden"), "a bare word two entries wear leads to neither").toBe("garden");
});

test("the landing answers in the words it was asked in", () => {
  const { said } = sharesById([garden(ANA)], makers);
  expect(said({ workingLayers: [{ slug: id("a"), owner: 0 }], unowned: [`${ANA}/${id("a")}`], waiting: ["cy"] }))
    .toEqual({ workingLayers: [{ slug: "garden", owner: 0 }], unowned: [`${ANA}/garden`], waiting: ["cy"] });
});

test("a word its maker gave to two wikis turns to neither, and so do a bag and a word no book holds", () => {
  const twice = [{ key: ANA, words: new Map([[id("a"), "garden"], [id("c"), "garden"]]) }];
  const typed: ShareEntry[] = [garden(ANA), { ...garden(ANA), slug: "shed", kind: "bag" }, { ...garden(ANA), slug: "orchard" }];
  expect(sharesById(typed, twice).entries).toEqual(typed);
});

test("UNKNOWN NEVER READS AS EVERYBODY: a household wiki an entry may narrow takes no default, by its id or by its word", () => {
  const diary: ShareEntry = { slug: "diary", kind: "wiki", owner: ANA, read: "", write: "" };
  const open = [id("a"), id("d"), "crossroads"];
  // Ana's own entry turned to her diary's id, so the default road meets it there, and nothing else gets withheld.
  expect(sharesById([diary], makers).household(open)).toEqual(open);
  // Nobody lit wears the key the entry names: her diary's word alone says somebody narrowed it.
  expect(sharesById([{ ...diary, owner: "gone-key" }], makers).household(open)).toEqual([id("a"), "crossroads"]);
  // Two diaries in one book: the entry turned to neither, so neither opens to the household.
  const twice = [{ key: ANA, words: new Map([[id("a"), "diary"], [id("d"), "Diary"]]) }];
  expect(sharesById([diary], twice).household(open)).toEqual(["crossroads"]);
  // A book that has not come gives an id no word, and that id stays home.
  expect(sharesById([], []).household(open)).toEqual(["crossroads"]);
});
