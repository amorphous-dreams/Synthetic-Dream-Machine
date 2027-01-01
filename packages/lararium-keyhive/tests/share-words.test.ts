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
  // Ana's own entry turned to her diary's id, and that entry alone says who reads it.
  expect(sharesById([diary], makers).household(open)).toEqual([id("a"), "crossroads"]);
  // Nobody lit wears the key the entry names: her diary's word alone says somebody narrowed it.
  expect(sharesById([{ ...diary, owner: "gone-key" }], makers).household(open)).toEqual([id("a"), "crossroads"]);
  // Two diaries in one book: the entry turned to neither, so neither opens to the household.
  const twice = [{ key: ANA, words: new Map([[id("a"), "diary"], [id("d"), "Diary"]]) }];
  expect(sharesById([diary], twice).household(open)).toEqual(["crossroads"]);
  // Her entry holds the id and another face's catalog holds the wiki: the entry still says somebody narrowed it.
  expect(sharesById([{ ...diary, owner: "gone-key", wiki: id("d") }], makers).household(open)).toEqual([id("a"), "crossroads"]);
  // Her two devices each began a diary, and the one her entry names went on as the other: neither opens.
  const met = [{ key: ANA, words: new Map([[id("d"), "diary"]]), joined: new Map([[id("z"), id("d")]]) }];
  expect(sharesById([{ ...diary, wiki: id("z") }], met).household([id("z"), id("d"), "crossroads"])).toEqual(["crossroads"]);
  // The other way round: her entry names the one both went on as, and the first ones stay shut with it.
  expect(sharesById([{ ...diary, wiki: id("d") }], met).household([id("z"), id("d"), "crossroads"])).toEqual(["crossroads"]);
  // A book that has not come gives an id no word, and that id stays home.
  expect(sharesById([], []).household(open)).toEqual(["crossroads"]);
});

test("THE ID DECIDES: a shared garden its maker calls orchard stays the one she shared, whatever she calls garden since", () => {
  const since = [{ key: ANA, words: new Map([[id("a"), "orchard"], [id("n"), "garden"]]) }];
  const turned = sharesById([{ ...garden(ANA), wiki: id("a") }], since);
  expect(turned.entries[0]!.slug).toBe(id("a"));
  expect(turned.wikis, "the entry's word follows hers").toEqual([{ at: `${ANA}/garden`, wiki: id("a"), word: "orchard" }]);
  expect(sharesById([{ ...garden(ANA), slug: "orchard", wiki: id("a") }], since).wikis, "a second landing has nothing left to write").toEqual([]);
});

test("GIVING NEVER CROSSES A MEETING: a guest stays in the garden they were let into, and an id no book holds never falls back to its word", () => {
  const met = [{ key: ANA, words: new Map([[id("c"), "garden"]]), joined: new Map([[id("a"), id("c")]]) }];
  expect(sharesById([{ ...garden(ANA), wiki: id("a") }], met).entries[0]!.slug, "the gathered garden holds pages nobody shared with them").toBe(id("a"));
  expect(sharesById([{ ...garden(ANA), wiki: id("x") }], met).entries[0]!.slug).toBe(id("x"));
});

test("RED: an entry whose id no lit book holds keeps its maker's other wikis home, and everybody's where nobody here is its maker", () => {
  const camp: ShareEntry = { slug: "camp", kind: "wiki", owner: ANA, read: "", write: "cy", wiki: id("o") }, open = [id("a"), id("b"), id("d"), "crossroads"];
  expect(sharesById([camp], makers, [ANA, BEN]).household(open), "one of Ana's may hold what she narrowed; Ben's never does").toEqual([id("b"), "crossroads"]);
  expect(sharesById([{ ...camp, owner: "gone-key" }], makers, [ANA, BEN]).household(open)).toEqual(["crossroads"]);
  expect(sharesById([{ ...camp, owner: "dark-key" }], makers, [ANA, BEN, "dark-key"]).household(open), "a dark face's own wikis wear no word and stay home by that").toEqual([id("a"), id("b"), id("d"), "crossroads"]);
});
