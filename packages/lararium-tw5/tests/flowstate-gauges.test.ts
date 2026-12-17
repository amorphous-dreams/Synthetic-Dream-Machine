/**
 * flowstate-gauges — THE HERM'S GAUGE ENTRY PER ARM PER CYCLE (lar:///ha.ka.ba/memory/work/seat-depth, move 4): burn, burn
 * against pace, commits, returns and stalls, each arm's entry under `lar:///ha.ka.ba/herm/floor/gauge/`. A cycle rewrites the
 * entries of the arms it names and removes the entries of arms that left. RED-FIRST: written by seat-depth.
 */
import { describe, expect, test } from "vitest";
import { GAUGE_PREFIX, gaugeEntryOf, gaugeTitle, writeGauges } from "../src/flowstate-gauges.js";
import type { Fields, LedgerWiki } from "../src/floor-ledger.js";

function mapWiki(): LedgerWiki & { readonly m: Map<string, Fields> } {
  const m = new Map<string, Fields>();
  return { m, get: (t) => m.get(t), put: (f) => { m.set(f["title"]!, f); }, remove: (t) => { m.delete(t); }, titles: (p) => [...m.keys()].filter((t) => t.startsWith(p)).sort() };
}

describe("a gauge entry", () => {
  test("RED: burn against pace reads as a ratio where a pace stands, and blank where none does", () => {
    expect(gaugeEntryOf("ferry", { burn: 0.6, commits: 3, returns: 1, stalls: 0 }, 1.2, 7)).toEqual({
      title: gaugeTitle("ferry"), arm: "ferry", burn: "0.6", pace: "1.2", against: "0.5", commits: "3", returns: "1", stalls: "0", cycle: "7",
    });
    expect(gaugeEntryOf("ferry", { burn: 0.6, commits: 0, returns: 0, stalls: 2 }, null, 8)).toMatchObject({ pace: "", against: "", stalls: "2" });
  });
  test("RED: the holder rides percent-encoded in the title, so an address with `:` and `/` stays one segment", () => {
    expect(gaugeTitle("ferry:writer/ferry.crosses.weir")).toBe(`${GAUGE_PREFIX}ferry%3Awriter%2Fferry.crosses.weir`);
  });
});

describe("a cycle", () => {
  test("RED: rewrites each named arm's entry and removes the entries of arms that left", () => {
    const w = mapWiki();
    writeGauges(w, { "ferry": { burn: 1, commits: 1, returns: 0, stalls: 0 }, "weir": { burn: 2, commits: 0, returns: 0, stalls: 1 } }, 2, 1);
    expect(w.titles(GAUGE_PREFIX)).toHaveLength(2);
    writeGauges(w, { "ferry": { burn: 1.5, commits: 2, returns: 0, stalls: 0 } }, 2, 2);
    expect(w.titles(GAUGE_PREFIX)).toEqual([gaugeTitle("ferry")]);
    expect(w.get(gaugeTitle("ferry"))).toMatchObject({ burn: "1.5", commits: "2", cycle: "2", against: "0.75" });
  });
  test("RED: an entry that moved nothing fires no write", () => {
    const w = mapWiki();
    let puts = 0; const put = w.put; w.put = (f) => { puts++; put(f); };
    const arms = { "ferry": { burn: 1, commits: 1, returns: 0, stalls: 0 } };
    writeGauges(w, arms, 2, 1); writeGauges(w, arms, 2, 1);
    expect(puts).toBe(1);
  });
});
