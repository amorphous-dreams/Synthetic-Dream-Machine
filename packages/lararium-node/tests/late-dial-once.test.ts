/**
 * late-dial-once — the late dial stands ONE client adapter, however many asks race it (`lateDialOnce`,
 * open-node-vessel.ts).
 *
 * A board change (`liveBoardOpener`'s change hook) and the after-roll chain both call `representIfMoved` unserialized,
 * and an `admit-take` on a running vessel fires both. The dial's choice awaits before it stands, so each ask that read
 * "no dial" stood its own adapter, and the vessel stopped only the last one it kept.
 *
 * Proven:
 *   · RED: two asks racing one unstood dial stand it once / CONTROL: an ask after it stood stands nothing more;
 *   · RED: an ask after the vessel stood down stands nothing, and a stand in flight when it stands down reads `live`
 *     false after its await;
 *   · a stand that throws frees the flight: the next ask tries again;
 *   · the vessel's `representIfMoved` stands its late dial through this one helper;
 *   · RED: a hearth answered after the vessel composed gets the first call, and a first stand that called nobody leaves a later ask free.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { hearthCalls, lateDialOnce } from "../src/open-node-vessel.js";

const SRC = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");

function rig() {
  let stood = 0;
  let down = false;
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const lives: boolean[] = [];
  const ask = lateDialOnce({
    standing: () => stood > 0,
    tornDown: () => down,
    stand: async (live) => { await gate; lives.push(live()); if (live()) stood++; },
  });
  return { ask, release, stood: () => stood, standDown: () => { down = true; }, lives };
}

describe("the late dial stands one adapter", () => {
  test("RED: two racing asks stand the dial once; CONTROL: an ask after it stood stands nothing more", async () => {
    const r = rig();
    const one = r.ask(), two = r.ask();
    r.release();
    await Promise.all([one, two]);
    expect(r.stood()).toBe(1);
    await r.ask();
    expect(r.stood()).toBe(1);
  });

  test("RED: an ask after the stand-down stands nothing; a stand in flight at the stand-down reads live false", async () => {
    const r = rig();
    const inFlight = r.ask();
    r.standDown();
    r.release();
    await inFlight;
    expect(r.lives).toEqual([false]);
    expect(r.stood()).toBe(0);
    await r.ask();
    expect(r.lives).toEqual([false]);
  });

  test("a stand that throws frees the flight for the next ask", async () => {
    let calls = 0;
    const ask = lateDialOnce({ standing: () => false, tornDown: () => false, stand: async () => { calls++; if (calls === 1) throw new Error("no pin yet"); } });
    await expect(ask()).rejects.toThrow("no pin yet");
    await ask();
    expect(calls).toBe(2);
  });

  test("the vessel's representIfMoved stands its late dial through lateDialOnce", () => {
    expect(SRC).toMatch(/representIfMoved = async \(ward, nexus\) => \{\s*if \(nexusDial === null\) return await calls\.again\(ward, nexus\);/);
  });
});

describe("the worn face's call to its hearth (`hearthCalls`)", () => {
  /** A vessel whose kept bundle names `url`; `answers` says whether a call that goes out stands. */
  function vessel() {
    const at = { url: null as string | null, answers: true, standing: false }, called: (string | null)[] = [];
    const calls = hearthCalls({
      choose: () => ({ syncUrl: at.url, pin: null, filings: [], notes: [], warnings: [], source: null }), say: () => {},
      dial: async ({ syncUrl }) => { called.push(syncUrl); at.standing = at.answers; }, standing: () => at.standing, tornDown: () => false, kept: () => [], certify: async () => {},
    });
    return { at, called, calls };
  }

  test("RED: a Nexus that answered after the vessel composed gets the first call, chosen as it stands", async () => {
    const { at, called, calls } = vessel();
    at.url = "wss://mara.test/ws";
    expect((await calls.first()).syncUrl).toBe(at.url);
    expect(called).toEqual([at.url]);
  });

  test("RED: a first call that stood nothing leaves the next ask free to call; CONTROL: one that stands gets no second", async () => {
    const { at, called, calls } = vessel();
    Object.assign(at, { url: "wss://mara.test/ws", answers: false });
    await calls.first();
    at.answers = true;
    await calls.again(); await calls.again();
    expect(called).toEqual([at.url, at.url]);
  });
});

describe("a take's ward route is never dropped (S2 re-read, P3)", () => {
  test("RED: a take carrying a route that joins a dial in flight with none refuses `ward-dial-in-flight`; CONTROL: a take with a route that starts the dial carries it to the stand", async () => {
    const { wardCredential } = await import("../src/ward-credential.js");
    const route = wardCredential([{ kind: "passphrase", passphrase: "a take's route" }]);
    let release!: () => void;
    const carried: unknown[] = [];
    let standing = false;
    const ask = lateDialOnce({ standing: () => standing, tornDown: () => false, stand: async (_live, ward) => { carried.push(ward); await new Promise<void>((r) => { release = r; }); } });
    const first = ask();
    await Promise.resolve(); await Promise.resolve();
    await expect(ask(route)).rejects.toThrow(/ward-dial-in-flight/);
    release(); await first;
    const second = ask(route);
    await Promise.resolve(); await Promise.resolve();
    release(); await second;
    standing = true;
    expect(carried).toEqual([undefined, route]);
  });
});
