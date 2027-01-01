/** What a person reads where a turn would close a worker that holds words alone. */
import { expect, test } from "vitest";
import { askHeldWords, wordsHoldTheTurn, wordsLeftWaiting, type HeldWords } from "../src/seat-words.js";

const WHY = "no space left on the device";
const answers = (...owed: { wiki: string; titles: string[]; why: string; waits?: true }[]) => async () => ({ owed });

test("the turn goes through where every wiki's words rest, and past an island that fell", async () => {
  const said: string[] = [];
  expect(await wordsHoldTheTurn([{ island: "garden", ask: answers() }, { island: "old", ask: () => Promise.reject(new Error("its island went down")) }], (line) => { said.push(line); })).toBeNull();
  expect(said).toEqual([expect.stringContaining("old did not say whether its words rest: its island went down")]);
});

test("two islands of one wiki read as one, each title once, the reason once", async () => {
  expect(await wordsHoldTheTurn([
    { island: "daemon", ask: answers({ wiki: "garden", titles: ["Late"], why: WHY }) },
    { island: "x@garden", ask: answers({ wiki: "garden", titles: ["Late", "Leaf"], why: WHY }, { wiki: "herm", titles: [], why: WHY }) },
  ], () => {})).toBe(`words-wait-on-the-disk: garden holds "Late", "Leaf"; herm holds words with no title, and the store takes no word (${WHY}). Nothing closed. Once the disk has room, wear the face again and the turn goes through`);
});

const held = (...wikis: [string, string[]][]): HeldWords => ({ held: new Map(wikis.map(([wiki, titles]) => [wiki, new Set(titles)])), waiting: new Map(), whys: new Set(wikis.length > 0 ? [WHY] : []) });
test("a lock names what waits, apart from what found no home, and says nothing where every word rests", () => {
  expect(wordsLeftWaiting(held(), held(), 0)).toBeNull();
  expect(wordsLeftWaiting(held(["garden", ["Late"]]), held(), 2)).toBe(`The disk took no word (${WHY}), so some wait here, sealed: garden holds "Late". They land once the disk has room. Ending this vessel before that loses them.`);
  const both = wordsLeftWaiting(held(["garden", ["Late", "Lost"]]), held(["garden", ["Lost"]]), 2)!;
  expect(both).toContain('sealed: garden holds "Late".'); expect(both).toContain('no home at all: garden holds "Lost"');
});

test("words this vessel already keeps sealed hold no turn, and the next lock names them", async () => {
  const asks = [{ island: "garden", ask: answers({ wiki: "garden", titles: ["Beside"], why: WHY, waits: true }) }];
  expect(await wordsHoldTheTurn(asks, () => {})).toBeNull();
  const read = await askHeldWords(asks, () => {});
  expect(wordsLeftWaiting(read, read, 1)).toBe(`The disk took no word (${WHY}), so some wait here, sealed: garden holds "Beside". They land once the disk has room. Ending this vessel before that loses them.`);
});

test("a wiki speaks by its person's word where an island says it, and two under one word stay two", async () => {
  const asks = [
    { island: "daemon", ask: async () => ({ owed: [{ wiki: "id-a", titles: ["Late"], why: WHY }, { wiki: "id-b", titles: ["Leaf"], why: WHY }, { wiki: "id-c", titles: ["Lone"], why: WHY }], words: { "id-a": "garden", "id-b": "garden" } }) },
  ];
  expect(await wordsHoldTheTurn(asks, () => {})).toContain('garden holds "Late"; garden holds "Leaf"; id-c holds "Lone"');
  const read = await askHeldWords(asks, () => {});
  expect(wordsLeftWaiting(read, { held: new Map(), waiting: new Map(), whys: new Set() }, 1)).toContain('sealed: garden holds "Late"');
});
