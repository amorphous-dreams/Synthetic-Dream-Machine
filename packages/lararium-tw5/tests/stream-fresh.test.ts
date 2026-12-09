/**
 * stream-fresh — `[lares.fresh[<stream>],[<instance>]]` answers the Spirit stream's entries new to one instance: the cursor rides
 * one small field (`weave-heard`, a line per instance) on the Spirit's sibling record, and the instance's own beats never read new.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/hearing
 */
import { beforeAll, describe, expect, test } from "vitest";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { sideOf } from "@lararium/mesh/spirit-shrine";
import { STREAM_STAGE } from "../src/stream-entries.js";
import { WEAVE_HEARD_FIELD, freshOf, sessionWriterOf, heardCursorOf, heardEntryOf, heardLedgerMove, heardLedgerOf, movesForward } from "../src/stream-hearing.js";
import { "lares.fresh" as fresh } from "../src/filters/stream.js";

type Rec = { fields: Record<string, string> };
const E = (n: string) => `${STREAM_STAGE}weave-0000000${n}-beat-${n}`;

function stream(): Map<string, Rec> {
  const records = new Map<string, Rec>();
  const writers: Record<string, string> = { "1": "weave:s-a", "2": "weave:s-b", "3": "weave:s-a", "4": "weave:s-c" };
  let prev: string | null = null;
  for (const n of ["1", "2", "3", "4"]) {
    records.set(E(n), { fields: { stream: "weave", note: `beat ${n}`, writer: writers[n]!, ...(prev ? { prev } : {}) } });
    prev = E(n);
  }
  return records;
}
const wikiOf = (records: Map<string, Rec>) => ({
  wiki: { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) },
  source: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)),
});

describe("the per-instance cursor", () => {
  test("RED: the ledger keeps one line per instance, the newest-moved last, and one instance reads its own line", () => {
    const one = heardLedgerMove(undefined, "s-a", E("2"));
    const two = heardLedgerMove(one, "s-b", E("3"));
    const moved = heardLedgerMove(two, "s-a", E("4"));
    expect(heardLedgerOf(moved)).toEqual([{ instance: "s-b", title: E("3") }, { instance: "s-a", title: E("4") }]);
    expect(heardCursorOf(moved, "s-a")).toBe(E("4"));
    expect(heardCursorOf(moved, "nobody")).toBeNull();
  });

  test("RED: a cursor moves forward along the stream only; a title the read never saw counts as newer", () => {
    const order = [E("1"), E("2"), E("3")];
    expect(movesForward(order, E("2"), E("3"))).toBe(true);
    expect(movesForward(order, E("3"), E("1"))).toBe(false);
    expect(movesForward(order, E("3"), E("3"))).toBe(false);
    expect(movesForward(order, null, E("1"))).toBe(true);
    expect(movesForward(order, E("2"), E("9"))).toBe(true);
  });

  test("RED: past the cap the ledger evicts the oldest-moved line that stands asleep, never an awake instance", () => {
    let raw: string | undefined;
    for (let i = 0; i < 16; i++) raw = heardLedgerMove(raw, `s-${i}`, E("1"));
    const kept = heardLedgerMove(raw, "s-new", E("2"), new Set(["s-0"]));
    const names = heardLedgerOf(kept).map((r) => r.instance);
    expect(names).toHaveLength(16);
    expect(names).toContain("s-0");
    expect(names).not.toContain("s-1");
    expect(names.at(-1)).toBe("s-new");
  });

  test("RED: fresh answers the entries past the cursor that another writer wrote", () => {
    const all = [...stream()].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e) => e !== null);
    expect(sessionWriterOf("weave", "s-a")).toBe("weave:s-a");
    expect(freshOf(all, "weave", null, "weave:s-a").map((e) => e.title)).toEqual([E("2"), E("4")]);
    expect(freshOf(all, "weave", E("2"), "weave:s-a").map((e) => e.title)).toEqual([E("4")]);
    expect(freshOf(all, "weave", E("4"), "weave:s-a")).toEqual([]);
  });

  test("RED: [lares.fresh[weave],[s-a]] reads the instance's line off the Spirit's sibling record", () => {
    const records = stream();
    records.set(sideOf("weave"), { fields: { [WEAVE_HEARD_FIELD]: `s-a ${E("2")}\ns-b ${E("4")}` } });
    const { wiki, source } = wikiOf(records);
    expect(fresh(source as never, { operand: "weave", operands: ["weave", "s-a"] } as never, { wiki: wiki as never })).toEqual([E("4")]);
    expect(fresh(source as never, { operand: "weave", operands: ["weave", "s-b"] } as never, { wiki: wiki as never })).toEqual([]);
    expect(fresh(source as never, { operand: "weave", operands: ["weave", "s-c"] } as never, { wiki: wiki as never })).toEqual([E("1"), E("2"), E("3")]);
    expect(fresh(source as never, { operand: "weave", operands: ["weave", "s-new"] } as never, { wiki: wiki as never })).toEqual([E("1"), E("2"), E("3"), E("4")]);
    expect(fresh(source as never, { operand: "weave" } as never, { wiki: wiki as never })).toEqual([]);
    // a `#` stream names no stream: no instance rides a spirit name
    expect(fresh(source as never, { operand: "weave#1", operands: ["weave#1", "s-a"] } as never, { wiki: wiki as never })).toEqual([]);
  });
});

const VIEW = "lar:///ha.ka.ba/lararium/tw5/weave-fresh-view";
describe.skipIf(wikiSkip)(`the view lists the titles new per instance${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    const tiddlers: Array<Record<string, string>> = [...stream()].map(([title, r]) => ({ title, ...r.fields }));
    tiddlers.push({ title: sideOf("weave"), "instances-awake": "s-a 2026-12-04T10:00:00.000Z 1\ns-c 2026-12-04T10:01:00.000Z 2", [WEAVE_HEARD_FIELD]: `s-a ${E("2")}` });
    e = await bootTestWiki({ tiddlers });
  }, 60_000);

  test("RED: each awake instance lists the sibling beats past its cursor, never its own", () => {
    const html = e.wiki.renderTiddler("text/html", VIEW, { variables: { currentTiddler: VIEW } });
    expect(html).toContain("s-a");
    expect(html).toContain("s-c");
    expect(html).toContain("beat 4");
    expect(html).toContain("beat 1");
    expect(html).toContain("beat 3");
    expect((html.match(/beat 4/g) ?? []).length).toBe(1);
  });
});
