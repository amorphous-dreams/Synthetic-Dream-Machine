/** What a person reads where a turn would close a worker that holds words alone. */
import { expect, test } from "vitest";
import { wordsHoldTheTurn } from "../src/seat-words.js";

const WHY = "no space left on the device";
const answers = (...owed: { wiki: string; titles: string[]; why: string }[]) => async () => ({ owed });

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
