/**
 * residue-gauge — ONLY GEMS OUTLIVE THE CREST, MEASURED (lar:///ha.ka.ba/kahua/memory/work/residue-gauge).
 *
 * Act 1: every write a seated stream makes (msg, put, ah) stamps its lane and lands a byte tally in the herm's working layer.
 * Act 4: the operator's own hand (no seat) never enters a tally.
 * Act 2: the final hum reads the tally and the lane's touched rows, writes one ratio record per lane per crest.
 * Act 3: the herm shows the ratio across lanes and crests.
 */
import { describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { parseArgs } from "../src/parse-args.js";
import type { SeatStamp } from "../src/seat-card.js";
import {
  RESIDUE_ROOT, ahTallyOf, bytesWritten, ratioOf, residueRecordFields, recordTitleOf, tallyOf, tallyTitleOf, tallyWrite, wikiDelta, type ResidueHouse,
} from "../src/residue-gauge.js";

const SEATED: SeatStamp = { work: "ferry", holder: "ferry:writer", stream: "ferry#1", mirror: "lar:///ha.ka.ba/kahua/memory/seat/ferry/1" };
const NOBODY: SeatStamp = { nobody: "no seat card stands above /tmp/x, so this call stamps as nobody" };
const sources = (seat: SeatStamp, summoned: string | null = null): CallSources => ({
  read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => summoned, seat: () => seat,
});

function fakeHouse(): ResidueHouse & { map: Map<string, Record<string, string>> } {
  const map = new Map<string, Record<string, string>>();
  return { map, get: async (t) => map.get(t) ?? null, put: async (t, f) => { map.set(t, { ...(map.get(t) ?? {}), ...f }); return true; } };
}

describe("act 1: a seated write stamps its lane and carries its bytes", () => {
  test("RED: a seated put and msg name a tally (lane, bytes of what they wrote); a get names none", async () => {
    const put = await callPlan(parseArgs(["put", "title=T", "text=hello"]), sources(SEATED));
    expect(put.tally).toEqual({ lane: "ferry", bytes: bytesWritten({ title: "T", text: "hello", work: "ferry" }) });
    expect(put.tally!.bytes).toBeGreaterThan(5);
    const msg = await callPlan(parseArgs(["msg", "note=built the thing"]), sources(SEATED));
    expect(msg.tally?.lane).toBe("ferry");
    expect((await callPlan(parseArgs(["get", "title=T"]), sources(SEATED))).tally ?? null).toBeNull();
  });
  test("RED: a summoned process tallies under its summons' pet", async () => {
    expect((await callPlan(parseArgs(["msg", "note=n"]), sources(NOBODY, "braid#1"))).tally?.lane).toBe("braid");
  });
  test("RED: the tally's own rows never tally (no loop through the herm)", async () => {
    const plan = await callPlan(parseArgs(["put", `title=${RESIDUE_ROOT}/tally/ferry`, "text=x"]), sources(SEATED));
    expect(plan.tally ?? null).toBeNull();
  });
  test("RED: a spirit ah put tallies its lane by the seat; any other spirit door call tallies none", () => {
    expect(ahTallyOf("ah", "tiddler-put", { title: "lar:///x", text: "a line", fields: { folded: "y" } }, SEATED)).toEqual({ lane: "ferry", bytes: bytesWritten({ title: "lar:///x", text: "a line", fields: { folded: "y" } }) });
    expect(ahTallyOf("om", "tiddler-put", { text: "a" }, SEATED)).toBeNull();
    expect(ahTallyOf("ah", "tiddler-get", { title: "t" }, SEATED)).toBeNull();
  });
});

describe("act 4: the human's own hand never enters a tally", () => {
  test("RED: no seat (the operator's hand) names no tally on a put, a msg or an ah", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources(NOBODY))).tally ?? null).toBeNull();
    expect((await callPlan(parseArgs(["msg", "stream=s#1", "note=n"]), sources(NOBODY))).tally ?? null).toBeNull();
    expect(ahTallyOf("ah", "tiddler-put", { text: "a" }, NOBODY)).toBeNull();
  });
  test("RED: tallyWrite with no lane lands nothing", async () => {
    const house = fakeHouse();
    expect(await tallyWrite(house, null)).toBe(false);
    expect(house.map.size).toBe(0);
  });
});

describe("the tally row accumulates per lane", () => {
  test("RED: each write adds its bytes and counts one write; two lanes keep two rows", async () => {
    const house = fakeHouse();
    await tallyWrite(house, { lane: "ferry", bytes: 100 });
    await tallyWrite(house, { lane: "ferry", bytes: 40 });
    await tallyWrite(house, { lane: "tern", bytes: 7 });
    expect(house.map.get(tallyTitleOf("ferry"))).toMatchObject({ lane: "ferry", "written-bytes": "140", writes: "2" });
    expect(house.map.get(tallyTitleOf("tern"))).toMatchObject({ "written-bytes": "7", writes: "1" });
    expect(tallyOf(null, "x", 5)).toMatchObject({ "written-bytes": "5", writes: "1" });
  });
});

describe("act 2: the residue ratio", () => {
  test("wiki churn is the inverse of the stream's signed net delta", () => {
    expect(wikiDelta(100, 135)).toEqual({ "wiki-bytes-at-om": "100", "wiki-bytes-after": "135", "net-delta": "35", churn: "-35" });
    expect(wikiDelta(135, 100).churn).toBe("35");
  });
  test("RED: ratio is the bytes standing over the bytes written; nothing written reads none", () => {
    expect(ratioOf(25, 100)).toBe("0.2500");
    expect(ratioOf(0, 100)).toBe("0.0000");
    expect(ratioOf(10, 0)).toBe("");
  });
  test("RED: a row names its lane, crest, tally, standing bytes, ratio and gems; its title keys lane then crest", () => {
    const row = residueRecordFields({ lane: "ferry", crest: "20261203T1", written: 200, standing: 50, gems: [{ id: "a", kind: "ruling", home: "lar:///h", bytes: 30 }] });
    expect(recordTitleOf("ferry", "20261203T1")).toBe(`${RESIDUE_ROOT}/ferry/20261203T1`);
    expect(row).toMatchObject({ lane: "ferry", crest: "20261203T1", "written-bytes": "200", "standing-bytes": "50", ratio: "0.2500", gems: "1", "gem-bytes": "30" });
    expect(row["gem-list"]).toContain("a");
  });
});
