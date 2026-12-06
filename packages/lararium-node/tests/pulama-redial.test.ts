/**
 * pulama-redial — a dropped pūlama session composes the floor, then redials on a bounded backoff until a session stands, so a
 * pūlama recreate during a raise leaves no shut vessel key waiting on a human.
 */
import { describe, expect, test } from "vitest";
import type { PulamaHolder } from "../src/pulama-holder.js";
import { pulamaStandBy } from "../src/pulama-seat.js";

function rig(failDials: number) {
  let open = false, closed: (() => void) | null = null, dials = 0;
  const holder = {
    onClosed: (l: () => void) => { closed = l; return () => {}; },
    isUnlocked: () => open,
    unlock: async () => {
      dials += 1;
      if (open) return { reading: "opens", slot: "pulama" };
      if (dials > failDials + 1) { open = true; return { reading: "opens", slot: "pulama" }; }
      if (dials === 1) { open = true; return { reading: "opens", slot: "pulama" }; }
      throw Object.assign(new Error("pulama-unreachable"), { reading: "pulama-unreachable" });
    },
    lock: async () => { open = false; },
    goodbye: async () => true,
    lends: () => [0], worn: () => undefined, waiting: () => [], waits: () => (open ? null : "pulama-unreachable"),
    landRite: async () => { throw Object.assign(new Error("rite-not-begun"), { reading: "rite-not-begun" }); },
  };
  const timers: Array<{ fn: () => void; ms: number; live: boolean }> = [];
  const log: string[] = [], composed: boolean[] = [];
  const by = pulamaStandBy({
    holder: holder as unknown as PulamaHolder, onLog: (l) => log.push(l),
    recompose: async (sovereign) => { composed.push(sovereign); return { standing: "x" }; },
    redialDelaysMs: [10, 20, 30],
    after: (fn, ms) => { const t = { fn, ms, live: true }; timers.push(t); return () => { t.live = false; }; },
  });
  const drop = () => { open = false; closed!(); };
  const fire = async () => { const t = timers.filter((x) => x.live).at(-1)!; t.live = false; t.fn(); await new Promise((r) => setTimeout(r, 0)); };
  return { by, drop, fire, timers, log, composed, dials: () => dials, open: () => open };
}

describe("RED the dropped session redials", () => {
  test("session drops, floor composes, redial runs with backoff until a session stands", async () => {
    const r = rig(1); // first dial serves; the next one is refused; the one after stands
    await r.by.dial();
    r.drop();
    expect(r.composed.at(-1)).toBe(false);
    expect(r.timers.at(-1)!.ms).toBe(10);
    await r.fire(); // refused: next backoff seats
    expect(r.open()).toBe(false);
    expect(r.timers.at(-1)!.ms).toBe(20);
    await r.fire(); // stands
    expect(r.open()).toBe(true);
    expect(r.composed.at(-1)).toBe(true);
    expect(r.timers.filter((t) => t.live)).toHaveLength(0);
  });

  test("attempts stay bounded: the delays run out and the vessel keeps the floor", async () => {
    const r = rig(99);
    await r.by.dial();
    r.drop();
    for (let i = 0; i < 3; i++) await r.fire();
    expect(r.timers).toHaveLength(3);
    expect(r.timers.filter((t) => t.live)).toHaveLength(0);
    expect(r.dials()).toBe(4); // the first dial plus three redials
    expect(r.open()).toBe(false);
    expect(r.log.some((l) => l.includes("keeps the floor until a dial asks again"))).toBe(true);
  });

  test("a goodbye stops the redial", async () => {
    const r = rig(0);
    await r.by.dial();
    r.drop();
    (r.by as unknown as { goodbye(): Promise<boolean> }).goodbye().catch(() => {});
    expect(r.timers.filter((t) => t.live)).toHaveLength(0);
  });
});
