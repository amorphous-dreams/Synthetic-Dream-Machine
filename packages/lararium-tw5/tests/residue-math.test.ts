/**
 * residue-math: THE RESIDUE ARITHMETIC LIVES IN THE WIKI VM (lar:///ha.ka.ba/kahua/memory/work/residue-in-wiki).
 * The pure bodies the CLI gauge once held stand here once; the herm's residue view reads them through `lares.residue`,
 * and the CLI imports this same module.
 */
import { describe, expect, test } from "vitest";
import {
  RESIDUE_ROOT, ahTallyOf, bytesWritten, isGaugeTitle, ratioOf, recordTitleOf, residueRecordFields, tallyOf, tallyOfCall, tallyTitleOf, wikiDelta,
} from "../src/residue-math.js";
import { bootTestWiki, wikiSkip, skipNote, GLOBAL_IMPORT } from "./test-wiki.js";

describe("the pure residue kernel", () => {
  test("titles key lane then crest with no row/ segment", () => {
    expect(RESIDUE_ROOT).toBe("lar:///ha.ka.ba/herm/residue");
    expect(recordTitleOf("ferry", "20261203T1")).toBe(`${RESIDUE_ROOT}/ferry/20261203T1`);
    expect(tallyTitleOf("ferry")).toBe(`${RESIDUE_ROOT}/tally/ferry`);
  });
  test("bytes count UTF-8 of text, note, fields and title", () => {
    expect(bytesWritten({ title: "T", text: "hello" })).toBe(6);
    expect(bytesWritten({ title: "é", text: "é", fields: { a: "b" } })).toBe(2 + 2 + JSON.stringify({ a: "b" }).length);
  });
  test("a call tallies only as a seated write outside the gauge's own records", () => {
    expect(tallyOfCall(true, "ferry", { title: "T", text: "x" })).toEqual({ lane: "ferry", bytes: 2 });
    expect(tallyOfCall(false, "ferry", { title: "T" })).toBeNull();
    expect(tallyOfCall(true, null, { title: "T" })).toBeNull();
    expect(tallyOfCall(true, "ferry", { title: `${RESIDUE_ROOT}/tally/ferry` })).toBeNull();
    expect(isGaugeTitle(`${RESIDUE_ROOT}/x`)).toBe(true);
  });
  test("an ah put tallies by the seat; no seat tallies none", () => {
    const seat = { work: "ferry" };
    expect(ahTallyOf("ah", "tiddler-put", { title: "t", text: "ab" }, seat)).toEqual({ lane: "ferry", bytes: 3 });
    expect(ahTallyOf("om", "tiddler-put", { title: "t" }, seat)).toBeNull();
    expect(ahTallyOf("ah", "tiddler-put", { title: "t" }, { nobody: "x" })).toBeNull();
    expect(ahTallyOf("ah", "tiddler-put", { title: "t" }, null)).toBeNull();
  });
  test("tally grows by bytes and one write", () => {
    expect(tallyOf({ "written-bytes": "100", writes: "2" }, "ferry", 40)).toEqual({ lane: "ferry", "written-bytes": "140", writes: "3" });
    expect(tallyOf(null, "x", 5)).toMatchObject({ "written-bytes": "5", writes: "1" });
  });
  test("ratio and net delta", () => {
    expect(ratioOf(25, 100)).toBe("0.2500");
    expect(ratioOf(10, 0)).toBe("");
    expect(wikiDelta(100, 135)).toEqual({ "wiki-bytes-at-om": "100", "wiki-bytes-after": "135", "net-delta": "35", churn: "-35" });
  });
  test("a fixture lane's record fields", () => {
    const row = residueRecordFields({
      lane: "ferry", crest: "20261203T1", written: 200, standing: 50, gems: [{ id: "a", kind: "ruling", home: "lar:///h", bytes: 30 }],
      burn: { state: "whole", burned: 3, freed: 90, held: 1, slug: "s" }, wikiBytesAtOm: 100, wikiBytesAfter: 135,
    });
    expect(row).toEqual({
      lane: "ferry", crest: "20261203T1", "written-bytes": "200", "standing-bytes": "50", ratio: "0.2500", gems: "1", "gem-bytes": "30", "gem-list": "a:ruling",
      "wiki-bytes-at-om": "100", "wiki-bytes-after": "135", "net-delta": "35", churn: "-35",
      burn: "whole", "rows-burned": "3", "bytes-freed": "90", "rows-held": "1", "ash-slug": "s", "memory-kind": "working",
    });
    expect(residueRecordFields({ lane: "l", crest: "c", written: null, standing: 5, gems: [] })).toMatchObject({ "written-bytes": "unknown", ratio: "" });
  });
});

describe.skipIf(!!wikiSkip)(`the lares.residue filter operator${skipNote}`, () => {
  test("RED: ratio and net-delta views compute from a record's fields in the wiki", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: `${RESIDUE_ROOT}/ferry/c1`, lane: "ferry", crest: "c1", "written-bytes": "1000", "standing-bytes": "250", "wiki-bytes-at-om": "100", "wiki-bytes-after": "135" },
      { title: `${RESIDUE_ROOT}/ferry/c2`, lane: "ferry", crest: "c2", "written-bytes": "unknown", "standing-bytes": "5" },
    ] });
    expect(engine.wiki.filterTiddlers(`[[${RESIDUE_ROOT}/ferry/c1]lares.residue[ratio]]`)).toEqual(["0.2500"]);
    expect(engine.wiki.filterTiddlers(`[[${RESIDUE_ROOT}/ferry/c2]lares.residue[ratio]]`)).toEqual([""]);
    expect(engine.wiki.filterTiddlers(`[[${RESIDUE_ROOT}/ferry/c1]lares.residue[net-delta]]`)).toEqual(["35"]);
    expect(engine.wiki.filterTiddlers(`[[${RESIDUE_ROOT}/ferry/c1]lares.residue[churn]]`)).toEqual(["-35"]);
    expect(() => engine.wiki.filterTiddlers(`[[${RESIDUE_ROOT}/ferry/c1]lares.residue[nope]]`)).toThrow(/unknown view/);
  });
  test("RED: the residue view renders its ratio through the operator, not a stored field", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: `${RESIDUE_ROOT}/ferry/c1`, lane: "ferry", crest: "c1", "written-bytes": "1000", "standing-bytes": "250", ratio: "STALE", gems: "1", "gem-bytes": "40" },
    ] });
    engine.setTiddler({ title: "$:/test/residue-host", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}{{${RESIDUE_ROOT}}}` });
    const html = engine.wiki.renderTiddler("text/html", "$:/test/residue-host");
    expect(html).toContain("0.2500");
    expect(html).not.toContain("STALE");
  });
});
