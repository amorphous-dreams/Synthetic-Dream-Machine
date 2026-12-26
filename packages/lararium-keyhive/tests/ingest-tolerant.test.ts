/**
 * CIV-1 — the torn-tolerant cap-event hydrate. A clean store ingests in ONE batch (fast path).
 * A torn cap-event, which downs the whole boot today, must instead degrade to a SKIPPED slice:
 * the fallback ingests every good record per-record and skips only the corrupt one.
 */
import { describe, test, expect, vi } from "vitest";

import { ingestTolerant } from "../src/ingest-tolerant.js";

const b = (n: number): Uint8Array => Uint8Array.from([n]);

describe("ingestTolerant", () => {
  test("clean store → ONE batch call, nothing skipped (fast path unchanged)", async () => {
    const ingest = vi.fn(async (_batch: readonly Uint8Array[]) => {});
    const r = await ingestTolerant([b(1), b(2), b(3)], ingest);
    expect(r).toEqual({ ingested: 3, skipped: 0, refused: [] });
    expect(ingest).toHaveBeenCalledTimes(1);            // batched, not per-record
    expect(ingest.mock.calls[0]![0]).toHaveLength(3);
  });

  test("a torn record → the slice that holds it throws → a walk by halves skips ONLY the torn one", async () => {
    // A torn record aborts keyhive's decode pre-pass for every batch that holds it; record #2 is torn.
    const sizes: number[] = [];
    const ingest = vi.fn(async (batch: readonly Uint8Array[]) => {
      sizes.push(batch.length);
      if (batch.some((bytes) => bytes[0] === 2)) throw new Error("corrupt deflate stream");
    });
    const r = await ingestTolerant([b(1), b(2), b(3)], ingest);
    expect(r).toEqual({ ingested: 2, skipped: 1, refused: [b(2)] });     // #1 and #3 in, #2 skipped — boot survives
    expect(sizes).toEqual([3, 1, 2, 1, 1, 1]);          // the whole, #1, {#2 #3}, #2, #3, then #2 asked once more alone
  });

  test("an event that refuses until a later one stands lands at the last ask", async () => {
    let later = false;
    const ingest = vi.fn(async (batch: readonly Uint8Array[]) => {
      if (batch.some((bytes) => bytes[0] === 1) && !later) throw new Error("waits on #4");
      if (batch.some((bytes) => bytes[0] === 4)) later = true;
    });
    expect(await ingestTolerant([b(1), b(2), b(3), b(4)], ingest)).toEqual({ ingested: 4, skipped: 0, refused: [] });
  });

  test("empty store → no ingest call", async () => {
    const ingest = vi.fn(async () => {});
    const r = await ingestTolerant([], ingest);
    expect(r).toEqual({ ingested: 0, skipped: 0, refused: [] });
    expect(ingest).not.toHaveBeenCalled();
  });

  test("all records torn → all skipped, still never throws (boot survives)", async () => {
    const ingest = vi.fn(async () => { throw new Error("torn"); });
    const r = await ingestTolerant([b(1), b(2)], ingest);
    expect(r).toEqual({ ingested: 0, skipped: 2, refused: [b(1), b(2)] });
  });
});
