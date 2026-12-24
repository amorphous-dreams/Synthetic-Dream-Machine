/** THE EVENTS CARD DRAWS WHAT THE HOUSE ANSWERS: the journal verb runs, then the card's own page reads its answer. */
import { beforeAll, describe, expect, test } from "vitest";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, type Answer, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.status.follows";
const ENTRIES = [1, 2].map((seq) => ({ epoch: "boot-a:b", seq, writer: "node-daemon", kind: "bag-projected", data: { bagId: `bag "${seq}"`, path: "x" } }));
let c: CallRig, heard: Record<string, unknown> | null, entries: readonly unknown[];
const events = (params: Record<string, unknown> = {}): Promise<Answer> => c.ask({ verb: "events", params, surface: "cli" });

describe.skipIf(wikiSkip)(`the events card${skipNote}`, () => {
  beforeAll(async () => {
    c = await callRig({ cards: [CARD] });
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
    c.table.register("events", async (args) => { heard = args as Record<string, unknown>; return { entries }; });
    c.table.answer(CARD, { verb: "events" });
  });

  test("the page counts the entries and gives each one line of JSON, and the entries ride whole beside it", async () => {
    entries = ENTRIES;
    const answer = await events({ wait: "true", since: "boot-a:b:node-daemon:1" });
    expect(heard).toMatchObject({ wait: true, since: "boot-a:b:node-daemon:1" });
    expect(answer["entries"]).toEqual(ENTRIES);
    const [head, ...lines] = String(answer["human"]).split("\n");
    expect(head).toBe("events: 2");
    expect(lines.map((line) => JSON.parse(line))).toEqual(ENTRIES);
  });

  test("an empty journal says so in one line", async () => {
    entries = [];
    expect((await events())["human"]).toBe("events: 0");
  });
});
