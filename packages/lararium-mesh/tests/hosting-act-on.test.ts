import { describe, test, expect, vi } from "vitest";
import { mintHostingAct, writeHostingAct, hostingActCid } from "../src/hosting.js";
import { hostingActOn, hostingActNow, type HostingDocHandle } from "../src/walk-client.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
const AID = "nexus-" + "a".repeat(64);
const LEAF = new Uint8Array(32).fill(61);
function handle(doc: LarDoc) {
  const listeners = new Map<string, Set<() => void>>();
  return {
    doc: () => doc,
    on: (e: string, l: () => void) => { if (!listeners.has(e)) listeners.set(e, new Set()); listeners.get(e)!.add(l); },
    off: (e: string, l: () => void) => { listeners.get(e)?.delete(l); },
    land(change: (d: LarDoc) => void) { change(doc); for (const l of [...listeners.get("change") ?? []]) l(); },
    gone() { for (const l of [...listeners.get("delete") ?? []]) l(); },
    count: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
}
describe("hosting acts wait on evidence", () => {
  test("wrong CID and invalid signature keep holding across clock jumps; a later verified act settles", async () => {
    const e = await mintHostingAct({ leafSeed: LEAF, nexusAid: AID, prev: null, cap: 3 });
    const other = await mintHostingAct({ leafSeed: LEAF, nexusAid: AID, prev: null, cap: 4 });
    const h = handle(emptyLarDoc());
    vi.useFakeTimers();
    try {
      let done = false;
      const read = hostingActOn(h, e.cid).then(a => { done = true; return a; });
      h.land(d => writeHostingAct(d, other.act));
      h.land(d => writeHostingAct(d, { ...e.act, sig: "00".repeat(64) }));
      vi.setSystemTime(-1e12); await vi.advanceTimersByTimeAsync(1e9);
      expect(done).toBe(false);
      h.land(d => writeHostingAct(d, e.act));
      expect(hostingActCid((await read)!)).toBe(e.cid);
      expect(h.count()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  test("one-shot lookup answers absence; cancellation and document loss release held listeners", async () => {
    const h = handle(emptyLarDoc());
    expect(await hostingActNow(h, "missing")).toBeNull();
    const cancel = new AbortController();
    const read = hostingActOn(h, "missing", cancel.signal);
    cancel.abort(); expect(await read).toBeNull(); expect(h.count()).toBe(0);
    const lost = hostingActOn(h, "missing");
    h.gone(); expect(await lost).toBeNull(); expect(h.count()).toBe(0);
  });
});
