/**
 * `lar:///carriage.disk.reads` DRAWS EVERY ISLAND'S SHORE. The house walks each island page by page (`shoreListAnswer`), the call awaits the
 * walk, and the card's page draws it alike on every surface. A walk that measured no whole shore refuses by code and draws nothing.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { makeWikiRenderReactor } from "@lararium/tw5";
import { callRig, type CallRig } from "../../lararium-tw5/tests/door-rig.js";
import { skipNote, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";
import { shoreListAnswer } from "../src/shore-walk.js";

const CARD = "lar:///carriage.disk.reads", BAG = "lar:///ha.ka.ba/bags/lararium", WORK = "lar:///ha.ka.ba/wikis/works/working";
type Entry = Record<string, unknown>;
const entry = (name: string, bagId = BAG, reason?: string): Entry => ({ uri: `lar:///t/${name}`, bagId, path: `/w/${name}.mem`, ...(reason ? { settlement: { reason } } : {}) });

describe.skipIf(wikiSkip)(`the shore's page${skipNote}`, () => {
  let r: CallRig;
  let shores: Record<string, Entry[] | Record<string, unknown>>, older: Record<string, Entry[]>, asked: Array<[string, Record<string, unknown>]>;
  const page = async (params: Record<string, unknown> = {}, surface = "cli"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  /** One island's answer, two entries to a page, so a longer shore walks its cursor. */
  const answer = (island: string, a: Record<string, unknown>): Record<string, unknown> => {
    const shore = shores[island]!;
    if (!Array.isArray(shore)) return shore;
    const from = Number(a["after"] ?? 0), taken = shore.slice(from, from + 2);
    const refused = a["after"] === undefined ? older[island] ?? [] : [];
    return { ok: true, op: "list", pending: taken, pendingCount: shore.length, ...(refused.length > 0 ? { refused: refused.slice(0, 2), refusedCount: refused.length } : {}), mark: "m", next: from + 2 < shore.length ? String(from + 2).padStart(4, "0") : null };
  };
  const house = async (verb: string, a: Record<string, unknown>): Promise<Record<string, unknown>> => {
    asked.push([verb, a]);
    if (verb === "shore-islands") return { islands: Object.keys(shores), hats: { 2: "wiki:ab@daemon" } };
    return verb === "shore" ? answer("daemon", a) : answer(`wiki:${String(a["wiki"])}`, a["args"] as Record<string, unknown>);
  };
  const receipts = async (entries: ReadonlyArray<Entry>) => new Map(entries.filter((e) => e["uri"] === "lar:///t/gone").map((e) => [String(e["path"]), { sha: "abc1234", subject: "retire gone", pr: 419, ashes: "abc1234^:gone.mem" }]));
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("shore-list", (args) => shoreListAnswer(args, house, receipts));
    r.table.answer(CARD, "shore-list");
  });
  beforeEach(() => { asked = []; older = {}; shores = { daemon: [entry("gone")], "wiki:works": [entry("a", WORK, "lower-holder"), entry("b", WORK), entry("c", WORK)] }; });

  test("every surface draws each entry of each island, its bag's count, its reason and the commit that took its file", async () => {
    const drawn = await page();
    expect(drawn.split("\n")).toEqual([
      "settle: `lares shore settle` previews every entry, then asks one yes; `settle=unobserved` beside yes records your testimony for unwatched deletions",
      "4 pending removal(s): the file vanished where a base stands; nothing writes back and nothing tombstones",
      `  ${BAG} · 1 pending`,
      `  ${WORK} · 3 pending`,
      `  lar:///t/gone  bag ${BAG} (daemon island)  /w/gone.mem · evidence-unread`,
      "      retired by abc1234 \"retire gone\" (PR #419); ashes at abc1234^:gone.mem",
      `  lar:///t/a  bag ${WORK}  /w/a.mem · lower-holder`,
      `  lar:///t/b  bag ${WORK}  /w/b.mem · evidence-unread`,
      `  lar:///t/c  bag ${WORK}  /w/c.mem · evidence-unread`,
      "  steps: `lares shore restore <uri>` · `lares shore remove <uri>`",
      `  bag steps: \`lares shore restore all=true count=1 bag=${BAG}\` · \`lares shore remove all=true count=1 bag=${BAG}\``,
      `  bag steps: \`lares shore restore all=true count=3 bag=${WORK}\` · \`lares shore remove all=true count=3 bag=${WORK}\``,
    ]);
    for (const surface of ["mcp", "tw5", "console"]) expect(await page({}, surface), surface).toBe(drawn);
  });

  test("a file that keeps older words waits on a hand too, whether or not a removal pends", async () => {
    const shut = (name: string, bagId = BAG): Entry => ({ uri: `lar:///t/${name}`, bagId, path: `/w/${name}.tid`, why: `the file at /w/${name}.tid keeps its older words` });
    shores = { daemon: [], "wiki:works": [] };
    expect(await page()).toBe("the disk shore holds nothing for a hand");
    older = { daemon: [shut("one")], "wiki:works": [shut("two", WORK), shut("three", WORK), shut("four", WORK)] };
    expect((await page()).split("\n").map((line) => line.trim())).toEqual([
      "4 file(s) keep older words than the house holds",
      "lar:///t/one (daemon island): the file at /w/one.tid keeps its older words",
      "lar:///t/two: the file at /w/two.tid keeps its older words",
      "lar:///t/three: the file at /w/three.tid keeps its older words",
    ]);
    expect(await page({ bag: "lararium" })).toContain("1 file(s) keep older words");
    shores["daemon"] = [entry("gone")];
    const both = await page();
    expect(both).toContain("1 pending removal(s)");
    expect(both).toContain("4 file(s) keep older words");
  });

  test("a bag narrows what the walk read, and no island hears it", async () => {
    const drawn = await page({ bag: "lararium" });
    expect(drawn).toContain("1 pending removal(s)");
    expect(drawn).not.toContain("lar:///t/a");
    expect(asked.some(([, a]) => JSON.stringify(a).includes("bag"))).toBe(false);
  });

  test("a face names one shore: a lit hat's own island, else the daemon's under that face", async () => {
    shores["wiki:ab@daemon"] = [entry("hat")];
    expect(await page({ target: "h2" })).toContain("lar:///t/hat");
    expect(asked.map(([verb]) => verb)).toEqual(["shore-islands", "wiki-act"]);
    asked = [];
    await page({ target: "0" });
    expect(asked[1]).toEqual(["shore", { op: "list", face: 0 }]);
    await expect(page({ target: "two" })).rejects.toMatchObject({ reason: "target-malformed" });
  });

  test("an island with no projection lists nothing; a refusing one refuses the whole list by its own code", async () => {
    shores = { daemon: { ok: false, refusal: "no-disk-shore", why: "none" }, "wiki:works": [] };
    expect(await page()).toBe("the disk shore holds nothing for a hand");
    shores["wiki:works"] = { ok: false, refusal: "shore-list-moved", why: "it moved" };
    await expect(page()).rejects.toMatchObject({ reason: "shore-list-moved" });
  });

  test("past two hundred entries the page counts what it leaves", async () => {
    shores = { daemon: Array.from({ length: 205 }, (_, i) => entry(`n${i}`)) };
    const drawn = await page();
    expect(drawn).toContain("205 pending removal(s)");
    expect(drawn).toContain("  5 more stand unshown");
    expect(drawn).not.toContain("lar:///t/n200 ");
  });
});
