/**
 * view-leaves-on-landing — the shore remove's view wait (`viewLeaves`) ends on evidence alone (lar:///clocks.yield.events):
 * the wiki's change event reading the carrier gone, or the island's landing queue standing drained. No timer ends it, so a
 * clock jump with the queue still landing leaves it waiting.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { viewLeaves } from "../src/shore-remove-door.js";

const BAG = "lar:///ha.ka.ba/bags/seed";
const URI = "lar:///ha.ka.ba/seed/c0";

/** A wiki that answers `URI` from `BAG` until `leave()` drops it and fires the change event. */
function wikiOf() {
  let held = true;
  const listeners = new Set<() => void>();
  return {
    listeners,
    getTiddler: (title: string) => (held && title === URI ? { fields: { "$origin-bag": BAG } } : undefined),
    addEventListener: (_type: string, fn: () => void) => { listeners.add(fn); },
    removeEventListener: (_type: string, fn: () => void) => { listeners.delete(fn); },
    leave: () => { held = false; for (const fn of [...listeners]) fn(); },
  };
}

afterEach(() => { vi.useRealTimers(); });

describe("viewLeaves", () => {
  test("RED: a clock jump far past the old bound leaves the wait standing while the landing queue still lands", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const wiki = wikiOf();
    let drained!: () => void;
    const idle = new Promise<void>((resolve) => { drained = resolve; });
    let ended = false;
    const wait = viewLeaves(wiki, URI, BAG, () => idle).then(() => { ended = true; });
    vi.setSystemTime(Date.now() + 1e12);
    await vi.advanceTimersByTimeAsync(1e9);
    expect(ended).toBe(false);
    drained();
    await wait;
    expect(ended).toBe(true);
    expect(wiki.listeners.size, "the wait leaves no listener behind").toBe(0);
  });

  test("the change event reading the carrier gone ends the wait before the queue drains", async () => {
    const wiki = wikiOf();
    const wait = viewLeaves(wiki, URI, BAG, () => new Promise<void>(() => {}));
    wiki.leave();
    await wait;
    expect(wiki.listeners.size).toBe(0);
  });

  test("CONTROL: a carrier already gone resolves at once, with no listener", async () => {
    const wiki = wikiOf();
    wiki.leave();
    await viewLeaves(wiki, URI, BAG, () => new Promise<void>(() => {}));
    expect(wiki.listeners.size).toBe(0);
  });
});
