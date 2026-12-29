/**
 * B2a — the browser vessel's lit set (`browser-face-lives`): one mesh `faceLives` actor per sibling face beside the worn one.
 *
 *   L1  the worn face answers `manifest`; a sibling lights through its own proof and its seat, so both stand.
 *   L2  a second ask for a lit sibling proves nothing again.
 *   L3  a drop closes the sibling through its actor, which takes its seat down; the worn face's drop ends its own door.
 *   L4  a face this browser holds no custody for refuses `face-not-held`; a sibling whose proof refuses answers `face-not-lit`
 *       naming the cause, and stays out of the set.
 *   L5  B2c: the keeper names a sibling's custody id closing: that sibling closes through its actor and every other lit face
 *       serves on; a custody id no lit face carries closes nothing.
 *   L6  a light that faults after its seat stood takes that seat down.
 */
import { describe, expect, test } from "vitest";
import type { JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { browserFaceLives, type BrowserFaceLivesSeat } from "../src/browser-face-lives.js";

const entryOf = (ordinal: number): JoinedFaceAuth => ({ handleIndex: ordinal, personaGroupId: `group-${ordinal}`, atom: { key: `atom-${ordinal}`, seed: "00" } } as unknown as JoinedFaceAuth);

function seat(over: Partial<BrowserFaceLivesSeat> = {}) {
  const calls = { proved: [] as number[], lit: [] as string[], dropped: [] as string[], mountedDrops: 0 };
  const lives = browserFaceLives({
    mountedGroup: "group-0",
    ordinalOf: async (group) => (/^group-\d$/.test(group) ? Number(group.slice(-1)) : null),
    prove: async (ordinal) => { calls.proved.push(ordinal); return entryOf(ordinal); },
    hats: () => undefined,
    dropMounted: async () => { calls.mountedDrops += 1; },
    seal: {
      seat: async (entry) => { calls.lit.push(entry.personaGroupId); },
      drain: async () => {},
      unseat: async (group) => { calls.dropped.push(group); },
    },
    custodyIdOf: async (group) => `tree-${group}`,
    nonce: "test",
    log: () => {},
    ...over,
  });
  return { lives, calls };
}

describe("the browser vessel's lit set (B2a)", () => {
  test("L1: the worn face answers manifest, and a sibling lights through its proof and its seat", async () => {
    const { lives, calls } = seat();
    expect(await lives.provider.lit("group-0")).toBe("manifest");
    expect(await lives.provider.lit("group-1")).toBe("lit");
    expect(calls.proved).toEqual([1]);
    expect(calls.lit).toEqual(["group-1"]);
    expect(lives.life.state(1).kind).toBe("lit");
  });

  test("L2: a second ask for a lit sibling proves and seats nothing again", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    expect(await lives.provider.lit("group-1")).toBe("lit");
    expect(calls.proved).toEqual([1]);
    expect(calls.lit).toEqual(["group-1"]);
  });

  test("L3: a drop closes the sibling through its actor", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    await lives.provider.drop("group-1", "the session left");
    expect(calls.dropped).toEqual(["group-1"]);
    expect(lives.litGroups()).toEqual([]);
    await lives.provider.drop("group-0", "the worn face's lock");
    expect(calls.mountedDrops).toBe(1);
  });

  test("L4: an unheld face refuses face-not-held; a refused proof answers face-not-lit with its cause and stays out", async () => {
    const { lives } = seat({ prove: async () => null });
    await expect(lives.provider.lit("stranger")).rejects.toThrow(/^face-not-held:/);
    await expect(lives.provider.lit("group-2")).rejects.toThrow(/^face-not-lit: face h2 did not light \(.*proves nothing here/);
    expect(lives.litGroups()).toEqual([]);
  });

  test("L5: the keeper's close names one sibling's custody: it closes through its actor, and the other serves on", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    await lives.provider.lit("group-2");
    await lives.closing("tree-group-9");
    expect(lives.life.lit()).toEqual([1, 2]);
    await lives.closing("tree-group-1");
    expect(calls.dropped).toEqual(["group-1"]);
    expect(lives.life.lit()).toEqual([2]);
    expect(lives.litGroups()).toEqual(["group-2"]);
  });

  test("RED: L6: a light that faults after its seat stood takes that seat down, and the next light stands it again", async () => {
    const seats: string[] = [];
    let faults = true;
    const { lives } = seat({
      hats: () => ({ stand: () => {}, rest: async () => {}, light: async () => { if (faults) throw new Error("the wiki did not wake"); } }) as unknown as ReturnType<BrowserFaceLivesSeat["hats"]>,
      seal: { seat: async (entry) => { seats.push(`up ${entry.personaGroupId}`); }, drain: async () => {}, unseat: async (group) => { seats.push(`down ${group}`); } },
    });
    await expect(lives.provider.lit("group-1")).rejects.toThrow(/the wiki did not wake/);
    expect(seats).toEqual(["up group-1", "down group-1"]);
    faults = false;
    expect(await lives.provider.lit("group-1")).toBe("lit");
    expect(seats).toEqual(["up group-1", "down group-1", "up group-1"]);
  });
});
