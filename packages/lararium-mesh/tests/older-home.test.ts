/**
 * older-home.test: the order in which a joined home takes an older one over, pressed on a shore that writes down each act.
 *
 *   O1  RED: the root crosses before the hand-over, the names turn before the older half leaves, and it leaves last.
 *   O2  RED: a root nobody could carry, or two addresses for one page, moves nothing.
 *   O3  RED: a page that did not cross keeps the older half, its name and its place.
 *   O4  two faces off two cards, or two that both got founded here, count as no pair.
 */
import { expect, test } from "vitest";
import { facesInTwoHomes, homeTakenWords, takeOlderHomes, type OlderHomeShore, type OpenHome } from "../src/older-home.js";

const older: OpenHome<string> = { face: "old", group: "g-old", prefix: "card-1", joined: false };
const newer: OpenHome<string> = { face: "new", group: "g-new", prefix: "card-1", joined: true };
const EMPTY = { handed: ["a"], stuck: [], lent: [], guests: [] };
function shore(over: Partial<OlderHomeShore<string>> = {}) {
  const acts: string[] = [];
  const s: OlderHomeShore<string> = {
    open: async () => [older, newer],
    secretOf: async () => Uint8Array.of(1, 2, 3),
    rootCrosses: async () => { acts.push("root"); },
    light: async (group) => { acts.push(`light ${group}`); return `key ${group}`; },
    handOver: async (from, into) => { acts.push(`${from} -> ${into}`); return EMPTY; },
    darken: async (key) => { acts.push(`dark ${key}`); },
    takesName: async () => { acts.push("name"); return "garden"; },
    leaves: async () => { acts.push("leaves"); },
    ...over,
  };
  return { s, acts };
}

test("O1 RED: root, hand-over, name, leaving, in that order", async () => {
  const { s, acts } = shore(), [home] = await takeOlderHomes(s);
  expect(acts).toEqual(["root", "light g-old", "light g-new", "key g-old -> key g-new", "name", "leaves", "dark key g-old"]);
  expect(home).toMatchObject({ older: "old", newer: "new", called: "garden", handed: ["a"] });
  expect(homeTakenWords(home!)).toHaveLength(1);
});
test("O2 RED: a root that stayed, or an address that differs, moves nothing", async () => {
  const waits = shore({ rootCrosses: async () => { throw new Error("root waits"); } });
  await expect(takeOlderHomes(waits.s)).rejects.toThrow("root waits");
  expect(waits.acts).toEqual([]);
  const apart = shore({ secretOf: async (group) => Uint8Array.of(group === "g-old" ? 1 : 2) });
  await expect(takeOlderHomes(apart.s)).rejects.toThrow("older-home-apart");
  expect(apart.acts).toEqual([]);
});
test("O3 RED: a page that did not cross keeps the older half", async () => {
  const { s, acts } = shore({ handOver: async () => ({ ...EMPTY, stuck: [{ document: "b", why: "no key" }] }) }), [home] = await takeOlderHomes(s);
  expect(acts).not.toContain("leaves");
  expect(acts).not.toContain("name");
  expect(acts.at(-1)).toBe("dark key g-old");
  expect(homeTakenWords(home!)[0]).toContain("did not cross whole");
});
test("O4 two cards, or two founded here, make no pair; the same card with a join does", () => {
  expect(facesInTwoHomes([older, newer])).toEqual([{ older, newer }]);
  expect(facesInTwoHomes([older, { ...newer, prefix: "card-2" }])).toEqual([]);
  expect(facesInTwoHomes([older, { ...newer, joined: false }])).toEqual([]);
  expect(facesInTwoHomes([{ ...older, prefix: undefined }, { ...newer, prefix: undefined }]), "two faces that name no history stay strangers").toEqual([]);
});
