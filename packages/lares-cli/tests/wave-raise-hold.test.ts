/**
 * wave-raise-hold — the wave holds the one raise (lar:///ha.ka.ba/kahua/memory/work/raise-follows, act 1).
 * A FAKE lock text and a fake house answer every read: no wave runs, no raise, no vessel.
 */
import { describe, expect, it } from "vitest";
import { RAISE_OWED_TITLE, WAVE_HOLDS_RAISE, ancestryOf, handRaiseVerb, procParentOf, waveLockFile, waveRaiseHold, type RaiseHoldReads } from "../src/wave-raise-hold.js";

const BOOT = "boot-a";
const lock = (o: Record<string, unknown> = {}) => JSON.stringify({ pid: 4242, boot: BOOT, as: "lares-alpha#00001", ...o });

function reads(over: Partial<RaiseHoldReads> & { owed?: boolean | null } = {}): RaiseHoldReads & { asked: number } {
  const r = {
    asked: 0,
    lockText: lock(),
    boot: BOOT,
    alive: (pid: number) => pid === 4242,
    self: 9000,
    parentOf: (_pid: number): number | null => null,
    ...over,
    raiseOwed: () => { r.asked++; return over.owed === undefined ? false : over.owed; },
  };
  return r;
}

describe("the wave holds the one raise", () => {
  it("no lock, an unparsable lock, or a dead holder frees the hand raise and reads no house", async () => {
    for (const r of [reads({ lockText: null }), reads({ lockText: "{not json" }), reads({ alive: () => false, owed: true }), reads({ boot: "boot-b", owed: true })]) {
      const hold = await waveRaiseHold(r, "lares rite kukulu");
      expect(hold.holds).toBe(false);
      expect(r.asked).toBe(0);
    }
  });

  it("a live holder raising now refuses the hand by name, pointing at wait and the wave's pid", async () => {
    const r = reads({ lockText: lock({ raising: true }) });
    const hold = await waveRaiseHold(r, "lares up");
    expect(hold.holds).toBe(true);
    if (!hold.holds) return;
    expect(hold.code).toBe(WAVE_HOLDS_RAISE);
    expect(hold.message).toMatch(/^wave-holds-the-raise: the wave loop lares-alpha#00001 \(pid 4242\) raises now/);
    expect(hold.message).toMatch(/wait for the wave's raise verdict/);
    expect(hold.message).toMatch(/kill 4242/);
    expect(r.asked).toBe(0);
  });

  it("a live holder with a raise owed refuses and names release-raise; none owed lets the hand raise", async () => {
    const owed = await waveRaiseHold(reads({ owed: true }), "lares rite kukulu");
    expect(owed.holds).toBe(true);
    if (owed.holds) expect(owed.message).toMatch(/holds an owed raise.*control=release-raise.*kill 4242/);
    expect((await waveRaiseHold(reads({ owed: false }), "lares rite kukulu")).holds).toBe(false);
    // an unread preference (the vessel down) with no raise flying frees the hand: the flying mark covers the wave's own kūkulu
    expect((await waveRaiseHold(reads({ owed: null }), "lares up")).holds).toBe(false);
  });

  it("the wave's own kūkulu passes its own hold: the lock's raising pid stands among the raise's ancestors", async () => {
    // fake proc tree: 9000 (kūkulu) <- 8000 (lares shim) <- 4242 (the wave) <- 1
    const tree = new Map<number, number>([[9000, 8000], [8000, 4242], [4242, 1]]);
    const r = reads({ lockText: lock({ raising: true }), parentOf: (pid) => tree.get(pid) ?? null });
    expect(await waveRaiseHold(r, "lares rite kukulu")).toEqual({ holds: false, why: "the wave's own raise" });
    // a tree that never meets the wave's pid passes nothing
    const other = new Map<number, number>([[9000, 8000], [8000, 77], [77, 1]]);
    expect((await waveRaiseHold(reads({ lockText: lock({ raising: true }), parentOf: (pid) => other.get(pid) ?? null }), "lares rite kukulu")).holds).toBe(true);
    // an unreadable table passes nothing either
    expect((await waveRaiseHold(reads({ lockText: lock({ raising: true }) }), "lares up")).holds).toBe(true);
  });

  it("the ancestry walk stops at init, at a cycle, and at an unread link; the proc stat parse survives a spaced comm", () => {
    const tree = new Map<number, number>([[5, 4], [4, 3], [3, 4]]);
    expect(ancestryOf(5, (p) => tree.get(p) ?? null)).toEqual([4, 3]);
    expect(ancestryOf(5, () => null)).toEqual([]);
    expect(ancestryOf(5, (p) => (p === 5 ? 1 : null))).toEqual([]);
    expect(procParentOf("12 (my (odd) comm) S 345 12 12 0")).toBe(345);
    expect(procParentOf("garbage")).toBeNull();
  });

  it("the lock file follows the wave's rule; the hand raise verbs read by argv", () => {
    expect(waveLockFile({}, "/tmp")).toBe("/tmp/wave.lock");
    expect(waveLockFile({ LAR_ROOT: "/lar" }, "/tmp")).toBe("/lar/run/wave.lock");
    expect(RAISE_OWED_TITLE).toBe("$:/config/lares/wave/raise-owed");
    expect(handRaiseVerb(["rite", "kukulu", "branch=develop"])).toBe("lares rite kukulu");
    expect(handRaiseVerb(["rite", "kūkulu"])).toBe("lares rite kukulu");
    expect(handRaiseVerb(["up"])).toBe("lares up");
    expect(handRaiseVerb(["rebuild", "--at", "abc"])).toBe("lares rebuild");
    expect(handRaiseVerb(["rebuild", "--image"])).toBeNull();
    expect(handRaiseVerb(["rite", "keep"])).toBeNull();
    expect(handRaiseVerb(["get"])).toBeNull();
  });
});
