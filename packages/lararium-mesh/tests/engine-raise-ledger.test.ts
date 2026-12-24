/**
 * engine-raise-ledger — THE BOOT METER'S BILL, SPLIT BY ACT (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17, claim 6a).
 *
 *   E1  an act's entry names the raise inside it, and the raise in the gap since the previous act ended (work no seam names)
 *   E2  the totals by act keep counting past the capacity; overlapping acts each count the acts in flight as they began
 *   E3  the seams mark into the seated ledger: `withLoaded` as a side load, a Repo's storage `loadDoc`/`saveDoc` as load and
 *       save; with no ledger seated each passes straight through
 *   E4  a meter line lands beside the acts, in one order
 *   E5  a watched engine names each call that grew it and its caller; growth that stood before a call reads as before it; the
 *       document's answers stay the same, and the unwatch restores the methods
 *   E6  the step log speaks once per stride, naming each road and its share
 *   E7  many calls under the floor still land as steps, and the steps sum to the climb
 */
import { afterEach, describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { engineStepLog, makeEngineRaiseLedger, markEngineAct, markRepoStorageActs, seatEngineRaiseLedger, engineRaiseLedger, watchEngineSteps } from "../src/engine-raise-ledger.js";
import { withLoaded } from "../src/automerge-loaded.js";

afterEach(() => seatEngineRaiseLedger(null));

describe("the engine raise ledger", () => {
  test("E1 — inside the act and in the gap before it", async () => {
    let bytes = 100;
    const ledger = makeEngineRaiseLedger({ engineBytes: () => bytes });
    const end1 = ledger.begin("load", "d1"); bytes = 400; end1();
    bytes = 900; // something no seam names
    const end2 = ledger.begin("compaction", "d1"); bytes = 950; end2();
    const r = ledger.read();
    expect(r.entries.map((e) => [e.act, e.raisedBytes, e.gapBytes])).toEqual([["load", 300, 0], ["compaction", 50, 500]]);
    expect(r.gapBytes).toBe(500);
    expect(r.byAct["load"]).toEqual({ acts: 1, raisedBytes: 300, maxRaisedBytes: 300 });
    expect(r.seatedBytes).toBe(100);
    expect(r.nowBytes).toBe(950);
  });

  test("E2 — totals past capacity; overlap counted", () => {
    let bytes = 0;
    const ledger = makeEngineRaiseLedger({ engineBytes: () => bytes, capacity: 2 });
    const a = ledger.begin("load", "a");
    const b = ledger.begin("save", "b");
    bytes = 10; b(); a();
    const c = ledger.begin("load", "c"); bytes = 15; c();
    const r = ledger.read();
    expect(r.entries).toHaveLength(2);
    expect(r.dropped).toBe(1);
    expect(r.byAct["load"]!.acts).toBe(2);
    expect(r.entries.find((e) => e.documentId === "a")!.overlapped).toBe(0);
    expect(r.entries.find((e) => e.documentId === "c")!.overlapped).toBe(0);
    const ledger2 = makeEngineRaiseLedger({ engineBytes: () => 0 });
    const x = ledger2.begin("load", "x"); const y = ledger2.begin("load", "y"); y(); x();
    expect(ledger2.read().entries.find((e) => e.documentId === "y")!.overlapped).toBe(1);
  });

  test("E3 — the seams mark into the seated ledger, and pass through with none", async () => {
    const doc = A.from({ a: 1 });
    const bytes = A.save(doc);
    expect(withLoaded(bytes, (d) => A.getHeads(d).length)).toBe(1);
    expect(engineRaiseLedger()).toBeNull();
    const ledger = makeEngineRaiseLedger({ engineBytes: () => 0 });
    seatEngineRaiseLedger(ledger);
    withLoaded(bytes, (d) => A.getHeads(d));
    const sub = { loadDoc: async (id: string) => id.length, saveDoc: async (_id: string, _doc: unknown) => undefined };
    const repo = { storageSubsystem: sub };
    const unmark = markRepoStorageActs(repo);
    expect(await sub.loadDoc("doc-1")).toBe(5);
    await sub.saveDoc("doc-1", {} as never);
    await expect(markEngineAct("compaction", "doc-1", async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    unmark();
    await sub.loadDoc("doc-2");
    const acts = ledger.read().entries.map((e) => [e.act, e.documentId, e.failed ?? false]);
    expect(acts).toEqual([["side-load", null, false], ["load", "doc-1", false], ["save", "doc-1", false], ["compaction", "doc-1", true]]);
  });

  test("E4 — a meter line lands in one order with the acts", () => {
    const ledger = makeEngineRaiseLedger({ engineBytes: () => 5 });
    ledger.begin("load", "d")();
    ledger.hearMeter({ documentId: "d", ops: 9, changes: 2, engineBytes: 5, raisedBytes: 5 });
    const r = ledger.read();
    expect(r.meter[0]!.seq).toBeGreaterThan(r.entries[0]!.seq);
    expect(r.meter[0]!.meterRaisedBytes).toBe(5);
  });

  test("E5 — the call that grew the engine names itself and its caller", () => {
    let bytes = 0, grow = 0;
    const ledger = makeEngineRaiseLedger({ engineBytes: () => bytes });
    seatEngineRaiseLedger(ledger);
    let doc = A.from<{ a: number }>({ a: 1 });
    const unwatch = watchEngineSteps(doc, { engineBytes: () => { const now = bytes; bytes += grow; grow = 0; return now; }, floorBytes: 100 });
    try {
      grow = 500;                                  // the first read answers 0; every read after it, 500
      function houseCaller(): void { doc = A.change(doc, (d) => { d.a = 2; }); }
      houseCaller();
      bytes = 2000;                                // work no method carries
      expect(A.getHeads(doc)).toHaveLength(1);
      const steps = ledger.read().steps;
      expect(steps[0]!.raisedBytes).toBe(500);
      expect(steps[0]!.stack.join(" ")).toContain("houseCaller");
      expect(steps[1]!).toMatchObject({ raisedBytes: 1500, engineBytes: 2000 });
      expect(steps[1]!.call).toMatch(/^before /);
      expect(doc.a).toBe(2);
      watchEngineSteps(doc)();                     // a second watch stands nothing and unwatches nothing
    } finally { unwatch(); }
    bytes = 9000;
    A.getHeads(doc);
    expect(ledger.read().steps).toHaveLength(2);
  });

  test("E6 — the step log speaks once per stride, each road with its share; a throwing hearer breaks nothing", () => {
    const MB = 1048576, lines: string[] = [];
    const log = engineStepLog((l) => lines.push(l), 64 * MB);
    const ledger = makeEngineRaiseLedger({ engineBytes: () => 0, onStep: (s) => { log(s); throw new Error("unheard"); } });
    ledger.noteStep("save", 10 * MB, MB, 20 * MB, ["a.ts:1"]);
    ledger.noteStep("save", 10 * MB, MB, 30 * MB, ["a.ts:1"]);
    expect(lines).toEqual([]);
    ledger.noteStep("applyChanges", 50 * MB, 50 * MB, 80 * MB, ["b.ts:2"]);
    expect(lines).toEqual(["engine climbed +70MB to 80MB: +50MB in 1 by applyChanges < b.ts:2; +20MB in 2 by save < a.ts:1"]);
    ledger.noteStep("save", 10 * MB, MB, 90 * MB, ["a.ts:1"]);
    expect(lines).toHaveLength(1);
    expect(ledger.read().steps).toHaveLength(4);
  });

  test("E7 — a climb of calls each under the floor still lands, and the steps sum to it", () => {
    let bytes = 0;
    const ledger = makeEngineRaiseLedger({ engineBytes: () => bytes });
    seatEngineRaiseLedger(ledger);
    const doc = A.from({ a: 1 });
    const unwatch = watchEngineSteps(doc, { engineBytes: () => bytes, floorBytes: 100 });
    try { for (let i = 0; i < 40; i++) { bytes += 30; A.getHeads(doc); } } finally { unwatch(); }
    const steps = ledger.read().steps;
    expect(steps.length).toBe(10);
    expect(steps.reduce((n, s) => n + s.raisedBytes, 0)).toBe(1200);
    expect(steps[0]!.ownBytes).toBeLessThanOrEqual(30);
  });
});
