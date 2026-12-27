/** Two ends give each other far more than one window at once, slowly worked: everything crosses, and little ever waits unread. */
import { describe, expect, test } from "vitest";
import { linkOverGate, type LinkBackend } from "../src/gate-link.js";
import type { GateSessionChannel } from "../src/gate-session-channel.js";
import { FRAME_COST, LINK_WINDOW, LinkFlooded, LinkWindow, frameWeight } from "../src/link-window.js";
import { PieceTrade, pieceName } from "../src/piece-trade.js";
import { wireKey } from "../src/proven-wire.js";

type Said = Awaited<ReturnType<GateSessionChannel["recv"]>>;
/** An open channel whose two ends hold what stands unread, and the most weight either ever held. */
function channels(): { ends: [GateSessionChannel, GateSessionChannel]; most: () => number } {
  const sides = [0, 1].map(() => ({ held: [] as Said[], waits: [] as ((said: Said) => void)[], shut: false }));
  let most = 0;
  const give = (at: number, said: Said): void => {
    const wait = sides[at]!.waits.shift();
    if (wait) { wait(said); return; }
    sides[at]!.held.push(said);
    most = Math.max(most, sides[at]!.held.reduce((sum, one) => sum + (one === null ? 0 : frameWeight(one.bytes)), 0));
  };
  const close = (): void => { for (const at of [0, 1]) if (!sides[at]!.shut) { sides[at]!.shut = true; give(at, null); } };
  const end = (at: number): GateSessionChannel => ({
    get state() { return sides[at]!.shut ? "closed" as const : "open" as const; }, closedBy: "local", close,
    send: (kind, bytes) => { if (!sides[at]!.shut) give(1 - at, { kind, messageId: 0, bytes: Uint8Array.from(bytes) }); },
    recv: () => sides[at]!.held.length > 0 ? Promise.resolve(sides[at]!.held.shift()!) : new Promise((resolve) => { sides[at]!.waits.push(resolve); }),
  });
  return { ends: [end(0), end(1)], most: () => most };
}

const STORE = "ab".repeat(32);
/** A vessel that holds `count` pieces of `size` bytes, and takes a turn of the loop over each one it rests. */
function vessel(seed: number, count: number, size: number) {
  const held = new Map<string, Uint8Array>(), faults: unknown[] = [];
  for (let i = 0; i < count; i++) { const piece = new Uint8Array(size); new DataView(piece.buffer).setUint32(0, i); piece[4] = seed; held.set(pieceName(piece), piece); }
  const trade: PieceTrade = new PieceTrade({
    self: String(seed), may: () => true, heard: () => {}, fault: (_peer, error) => { faults.push(error); },
    rest: {
      names: async () => [...held.keys()], read: async (_store, name) => held.get(name) ?? null, drop: async () => {},
      write: async (_store, name, piece) => { await new Promise((resolve) => setImmediate(resolve)); held.set(name, piece); },
    },
  });
  const backend: LinkBackend = { trade, link: (link) => trade.open(link), unlink: async (link) => { trade.shut(link); } };
  return { held, faults, trade, home: { key: wireKey(new Uint8Array(32).fill(seed)), backend } };
}

describe("a link lets out one window at a time", () => {
  test.each([["many small pieces", 3000, 40], ["pieces larger than the window", 3, 5 * 1024 * 1024]])("%s cross both ways at once", async (_name, count, size) => {
    const one = vessel(1, count, size), two = vessel(2, count, size), { ends, most } = channels();
    const fault = (_where: string, error: unknown): void => { one.faults.push(error); };
    await one.trade.hold(STORE); await two.trade.hold(STORE);
    linkOverGate(ends[1], "answerer", { homes: () => [two.home], fault });
    linkOverGate(ends[0], "caller", { ...one.home, fault });
    await expect.poll(() => [one.held.size, two.held.size], { timeout: 20_000 }).toEqual([2 * count, 2 * count]);
    expect([...one.faults, ...two.faults]).toEqual([]);
    expect(most()).toBeLessThan(LINK_WINDOW + 16 * 1024);
    ends[0].close();
  }, 30_000);

  test("many stores greeted at once stay within the window", async () => {
    const one = vessel(1, 0, 0), two = vessel(2, 0, 0), { ends, most } = channels(), spoken: string[] = [];
    const quiet = new PieceTrade({ self: "2", may: () => true, heard: () => {}, none: (_peer, store) => { spoken.push(store); }, fault: () => {}, rest: { names: async () => [], read: async () => null, write: async () => {}, drop: async () => {} } });
    for (let i = 0; i < 5000; i++) await quiet.hold(i.toString(16).padStart(64, "0"));
    const fault = (_where: string, error: unknown): void => { one.faults.push(error); };
    linkOverGate(ends[1], "answerer", { homes: () => [{ key: two.home.key, backend: { trade: quiet, link: (l) => quiet.open(l), unlink: async (l) => { quiet.shut(l); } } }], fault });
    linkOverGate(ends[0], "caller", { ...one.home, fault });
    await expect.poll(() => spoken.length, { timeout: 20_000 }).toBe(5000);
    expect(one.faults).toEqual([]);
    expect(most()).toBeLessThan(LINK_WINDOW + 16 * 1024);
    ends[0].close();
  }, 30_000);

  test("a far end that sends past the window, or takes what never left, breaks the talk", () => {
    const at = new LinkWindow({ put: () => {}, took: () => {} }), full = new Uint8Array(LINK_WINDOW - FRAME_COST);
    at.came(full);                                         // CONTROL: exactly the window stands
    expect(() => at.came(new Uint8Array(0))).toThrow(LinkFlooded);
    expect(() => at.taken(1)).toThrow(/never left/);
  });

  test("a link that ends lets every waiting giver go", async () => {
    const at = new LinkWindow({ put: () => {}, took: () => {} });
    for (let i = 0; i < 40; i++) at.send(new Uint8Array(60_000));
    const waiting = at.room();
    at.shut();
    await waiting;
  });
});
