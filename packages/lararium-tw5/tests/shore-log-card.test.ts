/** `lar:///carriage.disk.logs` draws the vessel's log off the event records the daemon wiki holds, on every surface alike. */
import { beforeAll, describe, expect, test } from "vitest";
import { ShoreLogRing, shoreLogFields } from "@lararium/mesh/shore-log";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { DAEMON, callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///carriage.disk.logs";

describe.skipIf(wikiSkip)(`the shore log's page${skipNote}`, () => {
  let r: CallRig;
  const said = async (params: Record<string, unknown> = {}, surface = "mcp"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    expect(await said()).toBe("no record answers this query");
    const ring = new ShoreLogRing({ boot: "b1", now: () => "t" });
    for (const line of ["[sealed-rest] save-unsealed: 3xYqAbCdEfGh… waits", "[sealed-rest] save-unsealed: 3xYqAbCdEfGh… waits", "[faces] skips h1", "[faces] skips h1", "[faces] skips h1", "[boot] [[odd]] {{words}} <<here>>"]) ring.take(line);
    const old = new ShoreLogRing({ boot: "a0", now: () => "t" });
    old.take("[faces] skips h1");
    const [unsealed, skips, odd] = ring.records();
    await r.seat(DAEMON, shoreLogFields(unsealed!), { ...shoreLogFields(skips!), ack: "5" }, shoreLogFields(odd!),
      { ...shoreLogFields(old.records()[0]!), title: "$:/lares/shore/log/event/old", ack: "0" });
  });

  test("the counts lead by kind, the most lines first, then each record, its boot's newest change first", async () => {
    for (const surface of ["cli", "mcp", "console", "tw5"]) {
      const lines = (await said({}, surface)).split("\n").map((line) => line.trimEnd());
      expect(lines[0]!.trim()).toBe("4 line(s)    2 record(s)  faces/skips");
      expect(lines[1]).toBe("      2 line(s)    1 record(s)  sealed-rest/save-unsealed");
      const records = lines.filter((line) => /^(info|warn|error)/.test(line));
      expect(records.map((line) => /seq \S+ boot \S+/.exec(line)![0])).toEqual(["seq 1..1 boot a0", "seq 6..6 boot b1", "seq 3..5 boot b1", "seq 1..2 boot b1"]);
      expect(records[3]).toBe("warn  sealed-rest/save-unsealed 3xYqAbCdEfGh ×2 seq 1..2 boot b1 held");
      expect(lines).toContain("      [boot] [[odd]] {{words}} <<here>>");
    }
  });

  test("a kind, a boot and held each narrow the page; an acknowledged record rests until it comes again", async () => {
    const held = await said({ held: true });
    expect(held).not.toContain("seq 3..5");
    for (const seq of ["seq 1..2", "seq 6..6", "seq 1..1"]) expect(held).toContain(seq);
    const kind = await said({ kind: "faces/skips", boot: "b1" });
    expect(kind).toContain("seq 3..5");
    expect(kind).not.toMatch(/save-unsealed|line\(s\)|held|boot a0/);
    expect(await said({ kind: "no]such" })).toBe("no record answers this query");
  });

  test("a page past its limit says how many it left, and no caller names another wiki", async () => {
    const page = await said({ limit: 1 });
    expect(page.match(/ seq /g)).toHaveLength(1);
    expect(page).toContain("3 more record(s) stand unshown");
    expect((await refusalOf(r.on("mcp", CARD, { recipe: "herm" }))).reason).toBe("recipe-unspoken");
  });
});
