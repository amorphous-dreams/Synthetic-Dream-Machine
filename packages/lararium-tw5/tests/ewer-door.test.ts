/**
 * THE EWER'S DOOR READS WHAT MOVED (`makeEwerPourReactor`): after one settled pour, an ask looks at the pages the wiki's change road
 * named since, and a quiet ask runs no filter. No word leaves unheard for it.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { EWER_ACT, makeEwerPourReactor } from "../src/tiddler-verbs.js";
import { ctx, reader, rig, type By, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lamp", STREAM = `${SHRINE}/ewer.x`;
const PINS = `[[${STREAM}]] [prefix[${SHRINE}/]] [field:msg-to[${SHRINE}]]`;

describe.skipIf(wikiSkip)(`the ewer's door${skipNote}`, () => {
  let r: Rig, got = "", filters: string[] = [];
  const add = (title: string, text: string, more: Record<string, string> = {}) => r.wiki.addTiddler({ title, text, ...more });
  const letter = (n: string, text: string) => add(`${SHRINE}/msg/hear/${n}`, text, { "msg-to": SHRINE, "msg-from": "ahi" });
  const ask = async (more: Record<string, unknown> = {}, by?: By, params: Record<string, string> = {}) => {
    filters = [];
    return await makeEwerPourReactor(r.opts)({ recipe: "default", key: "lamp/ewer.x", ...more, params: {
      "ewer-pins": PINS, "ewer-shrine": SHRINE, "ewer-bearing": "ewer.x", "ewer-to": `[[${STREAM}]] [[${SHRINE}]]`, "ewer-self": `[[${STREAM}]]`, "ewer-said": "", "ewer-got": got, ...params } }, ctx(by)) as { heard: string | null; pending: number; offer?: string };
  };
  /** An ask whose words reached the asker, so the next one names their offer. */
  const hear = async (): Promise<string | null> => { const a = await ask(); got = a.offer ?? ""; return a.heard; };
  const walks = () => filters.filter((f) => f.includes("prefix["));

  beforeEach(async () => {
    r = await rig(); got = "";
    const tid = readFileSync(new URL("../tiddlers/ewer-pour.tid", import.meta.url), "utf8");
    add(EWER_ACT, tid.slice(tid.indexOf("\n\n") + 2));
    add(STREAM, "orders"); letter("0", "an old word");
    const run = r.wiki.filterTiddlers;
    r.wiki.filterTiddlers = function (this: unknown, ...args: Parameters<typeof run>) { filters.push(args[0]); return run.apply(this as never, args); } as typeof run;
    expect(await hear()).toBeNull();
    expect(await hear()).toBeNull();
  });

  test("a quiet ask runs no filter, whatever else moved in the wiki; a letter then pours, and no pin walks the wiki", async () => {
    for (let i = 0; i < 50; i++) add(`lar:///ha.ka.ba/elsewhere/${i}`, "another room");
    expect(await hear()).toBeNull();
    expect(filters).toEqual([]);
    letter("1", "come look");
    expect(await hear()).toContain("come look");
    expect(walks()).toEqual([]);
    add("lar:///ha.ka.ba/loose/letter", "a letter that rests elsewhere", { "msg-to": SHRINE, "msg-from": "ahi" });
    expect(await hear()).toContain("a letter that rests elsewhere");
    // The shore's echo stamps each letter once more, which owes it one more look.
    await r.landed();
    expect(await hear()).toBeNull();
    expect(await hear()).toBeNull();
    expect(filters).toEqual([]);
  });

  test("words that never reached the asker pour again beside what landed since; a dry count takes none of them", async () => {
    letter("2", "the lost word");
    expect(await ask({ count: true })).toMatchObject({ heard: null, pending: 1 });
    expect((await ask()).heard).toContain("the lost word");
    letter("3", "a later word");
    const both = await hear();
    expect(both).toContain("the lost word"); expect(both).toContain("a later word");
    expect(await hear()).toBeNull();
  });

  test("an ask that fell keeps its pages owed; a reader who may not write learns nothing from a quiet door", async () => {
    await expect(ask({}, reader)).rejects.toThrow(/cap-denied/);
    letter("4", "said while the door refused");
    await expect(ask({}, reader)).rejects.toThrow(/cap-denied/);
    expect(await hear()).toContain("said while the door refused");
  });

  test("other pins, or marks that left, look at every pin again", async () => {
    await ask({}, undefined, { "ewer-pins": `${PINS} [[${SHRINE}#/intent]]` });
    expect(walks().length).toBeGreaterThan(0);
    await hear();
    r.wiki.deleteTiddler("$:/state/lares/ewer/lamp/ewer.x");
    await hear();
    expect(walks().length).toBeGreaterThan(0);
  });
});
