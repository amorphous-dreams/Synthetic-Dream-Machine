/**
 * The boot replay chunks by count and yields to the host between chunks; no clock steps a chunk's depth.
 * INVARIANT: THE SAME MATERIAL CHUNKS THE SAME UNDER ANY CLOCK.
 * Canon: lar:///ha.ka.ba/lares/api/pono/servo
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { PONO_FLUSH_GATE } from "@lararium/mesh/nalu";
import { InMemoryEventStore, KeyhiveProvider } from "../src/index.js";

async function chunksUnder(clock: () => number): Promise<{ sizes: number[]; hostTasksBetween: number[] }> {
  const store = new InMemoryEventStore();
  const p = new KeyhiveProvider();
  await p.init({ seed: new Uint8Array(32).fill(0x91), eventStore: store });
  for (let i = 0; i < 100; i++) await store.put({ hash: `mem-${i}`, bytes: new Uint8Array([i]) } as never);
  const kh = (p as unknown as { kh: { ingestEventsBytes: (b: Uint8Array[]) => Promise<unknown> } }).kh;
  const sizes: number[] = [];
  const hostTasksBetween: number[] = [];
  let hostTasks = 0;
  let counting = true;
  const counter = (): void => { if (!counting) return; hostTasks++; setImmediate(counter); };
  kh.ingestEventsBytes = async (batch) => { sizes.push(batch.length); hostTasksBetween.push(hostTasks); };
  vi.spyOn(performance, "now").mockImplementation(clock);
  setImmediate(counter);
  try {
    await p.hydrateFromEventStore();
  } finally {
    counting = false;
  }
  return { sizes, hostTasksBetween };
}

afterEach(() => { vi.restoreAllMocks(); });

describe("hydrate chunks by count", () => {
  test("a frozen clock and a jumping clock cut the same chunks, each the pono depth but the last", async () => {
    let t = 0;
    const frozen = await chunksUnder(() => 0);
    const jumping = await chunksUnder(() => (t += 1e9));
    const owed = Math.ceil(frozen.sizes.reduce((a, b) => a + b, 0) / PONO_FLUSH_GATE.depth);
    expect(jumping.sizes).toEqual(frozen.sizes);
    expect(frozen.sizes).toHaveLength(owed);
    expect(frozen.sizes.slice(0, -1).every((n) => n === PONO_FLUSH_GATE.depth)).toBe(true);
  });

  test("a host task runs between two chunks", async () => {
    const { hostTasksBetween } = await chunksUnder(() => 0);
    for (let i = 1; i < hostTasksBetween.length; i++) expect(hostTasksBetween[i]!).toBeGreaterThan(hostTasksBetween[i - 1]!);
  });
});
