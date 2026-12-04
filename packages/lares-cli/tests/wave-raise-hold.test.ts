/**
 * wave-raise-hold — the helpers beside the wave's lock (lar:///ha.ka.ba/kahua/memory/work/step-in, step-in.2): the lock file's
 * rule, the ancestry walk, the argv read naming a hand raise. The lock itself rides tests/wave-step-in.test.ts.
 */
import { describe, expect, it } from "vitest";
import { ancestryOf, handRaiseVerb, procParentOf, waveLockFile } from "../src/wave-raise-hold.js";

describe("the helpers beside the wave's lock", () => {
  it("the ancestry walk stops at init, at a cycle, and at an unread link; the proc stat parse survives a spaced comm", () => {
    const tree = new Map<number, number>([[5, 4], [4, 3], [3, 4]]);
    expect(ancestryOf(5, (p) => tree.get(p) ?? null)).toEqual([4, 3]);
    expect(ancestryOf(5, () => null)).toEqual([]);
    expect(ancestryOf(5, (p) => (p === 5 ? 1 : null))).toEqual([]);
    expect(procParentOf("12 (my (odd) comm) S 345 12 12 0")).toBe(345);
    expect(procParentOf("garbage")).toBeNull();
  });

  it("the lock file follows the wave's rule; the hand raise verbs read by argv", () => {
    expect(waveLockFile({ LAR_ROOT: "/lar" })).toBe("/lar/lock/wave.lock");
    expect(waveLockFile({}, () => "/h/.lares")).toBe("/h/.lares/lock/wave.lock");
    expect(() => waveLockFile({}, () => "")).toThrow(/no house names the lock directory/);
    expect(handRaiseVerb(["rite", "kukulu", "branch=develop"])).toBe("lares rite kukulu");
    expect(handRaiseVerb(["rite", "kūkulu"])).toBe("lares rite kukulu");
    expect(handRaiseVerb(["up"])).toBe("lares up");
    expect(handRaiseVerb(["rebuild", "--at", "abc"])).toBe("lares rebuild");
    expect(handRaiseVerb(["rebuild", "--image"])).toBeNull();
    expect(handRaiseVerb(["rite", "keep"])).toBeNull();
    expect(handRaiseVerb(["get"])).toBeNull();
  });
});
