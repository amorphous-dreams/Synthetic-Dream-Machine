/**
 * bag-load-measure-lines — `lares bag load-measure <bag>` PRINTS WHAT THE VESSEL'S `bag-load-measure` ANSWERS (stage.loads.the-live-bag).
 *
 *   L1  per document: the rest's keys and framed chunks by kind, then each road's raise, time, calls and peak; the fold names its
 *       save and its compressed bytes; a road that fell names why
 *   L2  the ledger: raise by act, the raise between acts, and each meter line beside the load the ledger marked for it
 *   L3  the door asks `bag-load-measure` with the bag and the options it names; json prints whole; no bag answers usage; a
 *       vessel error answers 4
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { cmdBagLoadMeasure, loadMeasureLines } from "../src/commands/bag.js";

const MB = 1_048_576;
const ANSWER = {
  verb: "bag-load-measure", bagUrl: "lar:///ha.ka.ba/wikis/daemon/working",
  docs: [{
    documentId: "aC6pi6TJ1ZNxxztYfCrY69hfFmf", loadedHere: true, bytes: 40 * MB, bundle: 64, sameHeads: true,
    shape: { snapshots: 1, incrementals: 300, snapshotBytes: 30 * MB, incrementalBytes: 10 * MB, framed: true, largestChunkBytes: 30 * MB,
      chunks: { document: 1, change: 300, "compressed-change": 0, unknown: 0 }, chunkBytes: { document: 30 * MB, change: 10 * MB, "compressed-change": 0, unknown: 0 } },
    roads: [
      { road: "chunkwise", ok: true, raisedBytes: 160 * MB, ms: 20_000, calls: 301, maxRssBytes: 400 * MB, ops: 922_317, changes: 5211 },
      { road: "one-call", ok: true, raisedBytes: 448 * MB, ms: 2900, calls: 1, maxRssBytes: 700 * MB, ops: 922_317, changes: 5211 },
      { road: "fold", ok: true, raisedBytes: 448 * MB, saveRaisedBytes: 200 * MB, saveMs: 1500, compressedBytes: 31 * MB, ms: 2900, calls: 1, maxRssBytes: 900 * MB, ops: 922_317, changes: 5211 },
      { road: "compressed", ok: false, fell: "the child ended on SIGKILL" },
    ],
  }],
  ledger: {
    seatedAt: "2026-12-17T06:00:00.000Z", capacity: 2048, seatedBytes: 2 * MB, nowBytes: 3000 * MB, gapBytes: 2500 * MB, dropped: 0,
    byAct: { load: { acts: 40, raisedBytes: 450 * MB, maxRaisedBytes: 448 * MB }, compaction: { acts: 2, raisedBytes: 50 * MB, maxRaisedBytes: 40 * MB } },
    entries: [{ seq: 7, act: "load", documentId: "aC6pi6TJ1ZNxxztYfCrY69hfFmf", raisedBytes: 448 * MB, ms: 2900, overlapped: 3 }],
    meter: [{ seq: 8, documentId: "aC6pi6TJ1ZNxxztYfCrY69hfFmf", ops: 922_317, changes: 5211, engineBytes: 3000 * MB, meterRaisedBytes: 3021 * MB }],
  },
};

const DID = async () => "did:key:z6MkTest";
const result = (output: unknown, status = "ok") => ({ status, ...(status === "error" ? { errorMessage: "bag-load-measure-unresolved: no" } : {}), results: { summary: { output } } });

afterEach(() => vi.restoreAllMocks());

describe("lares bag load-measure prints the roads and the ledger", () => {
  test("L1 — the rest's shape, then each road; the fold's save; a fallen road names why", () => {
    const lines = loadMeasureLines(ANSWER);
    const text = lines.join("\n");
    expect(lines[0]).toBe("bag load-measure: lar:///ha.ka.ba/wikis/daemon/working");
    expect(text).toContain("1 snapshot key(s) 30.0MB · 300 incremental key(s) 10.0MB");
    expect(text).toContain("document 1 (30.0MB) · change 300 (10.0MB)");
    expect(lines.find((l) => l.trim().startsWith("one-call"))).toContain("448.0MB");
    expect(lines.find((l) => l.trim().startsWith("fold"))).toContain("save +200.0MB in 1500ms → 31.0MB compressed");
    expect(lines.find((l) => l.trim().startsWith("compressed"))).toContain("fell: the child ended on SIGKILL");
  });

  test("L2 — the ledger by act, between acts, and the meter beside its marked load", () => {
    const text = loadMeasureLines(ANSWER).join("\n");
    expect(text).toMatch(/load\s+40 act\(s\)\s+raised\s+450\.0MB/);
    expect(text).toMatch(/between\s+raised\s+2500\.0MB/);
    expect(text).toContain("meter aC6pi6TJ1ZNx… billed +3021.0MB (engine 3000.0MB); its own load raised +448.0MB in 2900ms, 3 act(s) overlapping");
  });

  test("L3 — the door asks with the bag and its options; json whole; usage; a vessel error answers 4", async () => {
    const asked: Array<[string, Record<string, unknown>]> = [];
    const run = (async (verb: string, args: Record<string, unknown>) => { asked.push([verb, args]); return result(ANSWER); }) as never;
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => { out.push(line); });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await cmdBagLoadMeasure({ command: "bag", positional: [ANSWER.bagUrl], options: { roads: "one-call,fold", bundle: "32" }, flags: new Set() } as never, run, DID)).toBe(0);
    expect(asked).toEqual([["bag-load-measure", { bagUrl: ANSWER.bagUrl, roads: "one-call,fold", bundle: "32" }]]);
    out.length = 0;
    await cmdBagLoadMeasure({ command: "bag", positional: [ANSWER.bagUrl], options: { json: "true" }, flags: new Set() } as never, run, DID);
    expect(JSON.parse(out.join("\n")).docs).toHaveLength(1);
    expect(await cmdBagLoadMeasure({ command: "bag", positional: [], options: {}, flags: new Set() } as never)).toBe(2);
    expect(await cmdBagLoadMeasure({ command: "bag", positional: ["x"], options: {}, flags: new Set() } as never, (async () => result(undefined, "error")) as never, DID)).toBe(4);
  });
});
