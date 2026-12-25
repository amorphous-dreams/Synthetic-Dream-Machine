/**
 * The boot replay offers keyhive every stored event in one call. The store lists events by hash, so any cut hands keyhive
 * events ahead of what they build on, and it weighs each one it holds back again at every later call.
 * INVARIANT: THE SAME MATERIAL REPLAYS THE SAME UNDER ANY CLOCK.
 * Canon: lar:///ha.ka.ba/lares/api/pono/servo
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { InMemoryEventStore, KeyhiveProvider } from "../src/index.js";

/** The size of each ingest call one replay of 100 stored events makes; `torn` names an event keyhive refuses. */
async function callsUnder(clock: () => number, torn?: number): Promise<number[]> {
  const store = new InMemoryEventStore();
  const p = new KeyhiveProvider();
  await p.init({ seed: new Uint8Array(32).fill(0x91), eventStore: store });
  for (let i = 0; i < 100; i++) await store.put({ hash: `mem-${i}`, bytes: new Uint8Array([i]) } as never);
  const kh = (p as unknown as { kh: { ingestEventsBytes: (b: Uint8Array[]) => Promise<unknown> } }).kh;
  const sizes: number[] = [];
  kh.ingestEventsBytes = async (batch) => { sizes.push(batch.length); if (batch.some((bytes) => bytes[0] === torn)) throw new Error("torn"); };
  vi.spyOn(performance, "now").mockImplementation(clock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const replayed = await p.hydrateFromEventStore();
  expect(replayed).toEqual({ ingested: torn === undefined ? 100 : 99, skipped: torn === undefined ? 0 : 1, deferred: 0 });
  return sizes;
}

afterEach(() => { vi.restoreAllMocks(); });

describe("the replay offers keyhive the whole store at once", () => {
  test("RED: one ingest call carries every stored event, under a frozen clock and a jumping one", async () => {
    let t = 0;
    const frozen = await callsUnder(() => 0);
    const jumping = await callsUnder(() => (t += 1e9));
    expect(frozen).toEqual([100]);
    expect(jumping).toEqual([100]);
  });

  test("RED: one event keyhive refuses costs a walk by halves down to it, then one more ask of it alone", async () => {
    const sizes = await callsUnder(() => 0, 7);
    expect(sizes).toEqual([100, 50, 25, 12, 6, 6, 3, 1, 2, 1, 1, 3, 13, 25, 50, 1]);
  });
});
