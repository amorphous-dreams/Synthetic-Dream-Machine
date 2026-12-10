/**
 * capture-engine — the isomorphic telemetry-VM worker over injected shores: enqueue
 * annotates a raw turn forward + write-ahead-logs it; the arrival owes one drain through the injected flush (no tick, no clock);
 * recover replays the reserve on boot (open sessions survive a restart). Pure — stub shores.
 */

import { describe, expect, test } from "vitest";

import { makeCaptureEngine, sha256BytesSync } from "../src/index.js";
import type { CaptureRecord, CaptureReserve, DigestProvider, FlushGate } from "../src/index.js";

const GATE: FlushGate = { depth: 1, maxDepth: 16, maxRetries: 5 };

/** One host task passes: a coalesce seat's folded run and an accumulate drain's yield both land behind it. */
const hostTask = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** A digest that answers in a microtask, so a burst of enqueues lands inside one host task. */
const quickDigest: DigestProvider = { digest: async (_alg, data) => sha256BytesSync(data) };

function stubReserve() {
  const wal: CaptureRecord[] = [];
  const tail: CaptureRecord[] = [];
  const dead: CaptureRecord[] = [];
  const reserve: CaptureReserve = {
    async append(r) {
      wal.push(r);
    },
    onOverflow(rs) {
      tail.push(...rs);
    },
    refill(room) {
      return tail.splice(0, room);
    },
    onDeadLetter(rs) {
      dead.push(...rs);
    },
    async replay() {
      return [...wal];
    },
    async compact() {
      wal.length = 0;
    },
  };
  return {
    reserve,
    dead,
    get wal() {
      return wal;
    },
  };
}

describe("makeCaptureEngine — isomorphic worker over injected shores", () => {
  test("enqueue annotates + write-ahead-logs; the arrival alone drains the annotated record, with no tick", async () => {
    const r = stubReserve();
    const flushed: CaptureRecord[][] = [];
    const engine = makeCaptureEngine({
      reserve: r.reserve,
      flush: async (batch) => {
        flushed.push([...batch]);
        return batch.length;
      },
      annotate: (_turn, sourceFile) => ({ lar_test: "1", lar_source: sourceFile }),
      gate: GATE,
    });

    await engine.enqueue("the verb leads", "nalu://run/1");
    expect(r.wal).toHaveLength(1); // write-ahead durable BEFORE the flush
    await engine.drained();
    expect(flushed).toHaveLength(1);
    expect(flushed[0]![0]!.content).toBe("the verb leads");
    expect(flushed[0]![0]!.metadata).toEqual({ lar_test: "1", lar_source: "nalu://run/1" });
  });

  test("recover replays the reserve on boot (open sessions survive a restart)", async () => {
    const r = stubReserve();
    const flushed: CaptureRecord[] = [];
    const shores = { reserve: r.reserve, flush: async (b: readonly CaptureRecord[]) => { flushed.push(...b); return b.length; }, annotate: () => ({}), gate: GATE };
    const a = makeCaptureEngine(shores);
    a.dispose(); // the first life ends before its drain: the WAL alone carries the turns
    await a.enqueue("a", "x/1");
    await a.enqueue("b", "x/2");
    expect(flushed).toEqual([]);

    const rebooted = makeCaptureEngine(shores); // fresh engine, same reserve = a reboot
    expect(await rebooted.recover()).toBe(2);
    await rebooted.drained();
    expect(flushed.map((rec) => rec.content)).toEqual(["a", "b"]);
  });

  test("OUT family: a burst of source-moves inside one host task coalesces to ONE stats frame, with no window timer", async () => {
    const r = stubReserve();
    const frames: { stats: { depth: number }; rev: number }[] = [];
    let open: (() => void) | null = null;
    const engine = makeCaptureEngine({
      reserve: r.reserve,
      flush: (b) => new Promise<number>((resolve) => { open = () => resolve(b.length); }),
      annotate: () => ({}),
      gate: { ...GATE, depth: 8 },
      post: (f) => frames.push(f),
      digest: quickDigest,
    });

    await Promise.all([engine.enqueue("a", "x/1"), engine.enqueue("b", "x/2")]); // a burst — both marks fold into one owed run
    expect(frames).toHaveLength(0); // nothing posted until the host comes back
    await hostTask();
    expect(frames).toHaveLength(1); // ONE frame for the burst — intermediates faded
    expect(frames[0]!.rev).toBe(1);
    open!();
    await engine.drained();
    engine.dispose();
  });

  test("no post shore = no OUT projection (Null-Object); the IN family runs unchanged", async () => {
    const r = stubReserve();
    const flushed: number[] = [];
    const engine = makeCaptureEngine({
      reserve: r.reserve,
      flush: async (b) => {
        flushed.push(b.length);
        return b.length;
      },
      annotate: () => ({}),
      gate: GATE,
    });
    await engine.enqueue("a", "x/1");
    await engine.drained();
    expect(flushed).toEqual([1]);
    engine.dispose(); // safe even with no OUT gate
  });

  test("onLand fires the batch's landed turns ONLY on flush-success (accept≠land, the keel's land-signal)", async () => {
    const r = stubReserve();
    const lands: string[] = [];
    const engine = makeCaptureEngine({
      reserve: r.reserve,
      flush: async (b) => b.length,           // a landing flush
      annotate: () => ({}),
      gate: GATE,
      digest: quickDigest,
      onLand: (landed) => { for (const l of landed) lands.push(l.turnKey ?? `#${l.contentHash.slice(0, 4)}`); },
    });
    await engine.enqueue("turn one", "src/1", undefined, "uuid-1");
    await engine.enqueue("turn two", "src/2", undefined, "uuid-2");
    expect(lands).toEqual([]);                 // enqueued (accepted) but NOT landed — the drain waits one host task
    await engine.drained();                    // flush confirms durable → land fires
    expect(lands).toEqual(["uuid-1", "uuid-2"]);
  });

  test("a THROWING flush fires NO land — the turn rests held, the WAL keeps it, and the person's retry lands it", async () => {
    const r = stubReserve();
    const lands: string[] = [];
    let fail = true;
    const engine = makeCaptureEngine({
      reserve: r.reserve,
      flush: async (b) => { if (fail) throw new Error("store down"); return b.length; },
      annotate: () => ({}),
      gate: GATE,
      onLand: (landed) => { for (const l of landed) lands.push(l.turnKey!); },
    });
    await engine.enqueue("t", "src/1", undefined, "uuid-1");
    await engine.drained();
    expect(lands).toEqual([]);                 // NO land on a failed flush — accept≠land held
    expect(engine.stats()).toMatchObject({ held: 1, depth: 0 });
    await engine.drained();
    expect(lands).toEqual([]);                 // no host turn retries it on its own
    await engine.compactIfDrained();
    expect(r.wal).toHaveLength(1);             // a held turn keeps its WAL line
    fail = false;
    expect(engine.retry()).toBe(1);            // the person's retry
    await engine.drained();
    expect(lands).toEqual(["uuid-1"]);
  });
});

test("a producer-given index stamps lar_turn_ordinal; the hash pseudo-chunk never does", async () => {
  // The drawer learns WHERE in its worldline it sits — recall's self-discount grades
  // same-root hits by this distance. A hash worn as an ordinal would poison that axis,
  // so only a real chunkIndex stamps; absence stays honestly porous.
  const flushed: CaptureRecord[][] = [];
  const engine = makeCaptureEngine({
    reserve: stubReserve().reserve,
    flush: async (batch) => { flushed.push([...batch]); return batch.length; },
    annotate: () => ({}),
    gate: { depth: 1, maxDepth: 8, maxRetries: 5 },
  });
  await engine.enqueue("turn with a position", "wing_t/s.jsonl", undefined, undefined, 7);
  await engine.enqueue("turn without a position", "wing_t/s.jsonl");
  await engine.drained();
  engine.dispose();
  const all = flushed.flat();
  const withPos = all.find((r) => r.content.includes("with a position"));
  const withoutPos = all.find((r) => r.content.includes("without a position"));
  expect(withPos?.metadata?.["lar_turn_ordinal"]).toBe(7);
  expect(withoutPos?.metadata?.["lar_turn_ordinal"]).toBeUndefined();
});
