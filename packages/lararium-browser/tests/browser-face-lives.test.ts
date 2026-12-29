/**
 * B2a — the browser vessel's lit set (`browser-face-lives`): one mesh `faceLives` actor per sibling face beside the worn one.
 *
 *   L1  the worn face answers `manifest`; a sibling lights through its own proof and the island's `lightFace`, so both
 *       providers stand (the burned `face-edge-absent` refusal never answers).
 *   L2  the island's open carries the lit sibling (`joinedFaces`) and a restart keeps it lit from the entry its light proved:
 *       no second proof, no `lightFace` replay (the holder's manifest mode).
 *   L3  a drop closes the sibling through its actor: the island drops its atom key and the next open composes without it.
 *   L4  a face this browser holds no custody for refuses `face-not-held`; a sibling whose proof refuses answers `face-not-lit`
 *       naming the cause, and stays out of the open.
 *   L5  B2c: the keeper names a sibling's custody id closing: that sibling closes through its actor (the island drops it) and
 *       every other lit face serves on; a custody id no lit face carries closes nothing.
 */
import { describe, expect, test } from "vitest";
import type { JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { browserFaceLives, type BrowserFaceLivesSeat } from "../src/browser-face-lives.js";

const entryOf = (ordinal: number): JoinedFaceAuth => ({ handleIndex: ordinal, personaGroupId: `group-${ordinal}`, atom: { key: `atom-${ordinal}`, seed: "00" } } as unknown as JoinedFaceAuth);

function seat(over: Partial<BrowserFaceLivesSeat> = {}) {
  const calls = { proved: [] as number[], lit: [] as string[], dropped: [] as string[], restarts: 0, mountedDrops: 0 };
  const lives = browserFaceLives({
    mountedGroup: "group-0",
    ordinalOf: async (group) => (/^group-\d$/.test(group) ? Number(group.slice(-1)) : null),
    prove: async (ordinal) => { calls.proved.push(ordinal); return entryOf(ordinal); },
    island: () => ({
      lightFace: async (entry) => { calls.lit.push(entry.atom.key); },
      dropFace: async (atomKey) => { calls.dropped.push(atomKey); },
    }),
    hats: () => undefined,
    dropMounted: async () => { calls.mountedDrops += 1; },
    restart: async () => { calls.restarts += 1; },
    custodyIdOf: async (group) => `tree-${group}`,
    nonce: "test",
    log: () => {},
    ...over,
  });
  return { lives, calls };
}

describe("the browser vessel's lit set (B2a)", () => {
  test("L1: the worn face answers manifest, and a sibling lights through its proof and the island", async () => {
    const { lives, calls } = seat();
    expect(await lives.provider.lit("group-0")).toBe("manifest");
    expect(await lives.provider.lit("group-1")).toBe("lit");
    expect(calls.proved).toEqual([1]);
    expect(calls.lit).toEqual(["atom-1"]);
    expect(lives.life.state(1).kind).toBe("lit");
  });

  test("L2: the open carries the lit sibling, and a restart keeps it lit with no second proof or replay", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    expect(lives.joinedFaces().map((e) => e.atom.key)).toEqual(["atom-1"]);
    lives.recomposed();
    expect(lives.life.state(1).kind).toBe("lit");
    expect(calls.proved).toEqual([1]);
    expect(calls.lit).toEqual(["atom-1"]);
  });

  test("L3: a drop closes the sibling through its actor, and the next open composes without it", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    await lives.provider.drop("group-1", "the session left");
    expect(calls.dropped).toEqual(["atom-1"]);
    expect(lives.joinedFaces()).toEqual([]);
    await lives.provider.drop("group-0", "the worn face's lock");
    expect(calls.mountedDrops).toBe(1);
  });

  test("L4: an unheld face refuses face-not-held; a refused proof answers face-not-lit with its cause and stays out", async () => {
    const { lives } = seat({ prove: async () => null });
    await expect(lives.provider.lit("stranger")).rejects.toThrow(/^face-not-held:/);
    await expect(lives.provider.lit("group-2")).rejects.toThrow(/^face-not-lit: face h2 did not light \(.*proves nothing here/);
    expect(lives.joinedFaces()).toEqual([]);
  });

  test("L5: the keeper's close names one sibling's custody: it closes through its actor, and the other serves on", async () => {
    const { lives, calls } = seat();
    await lives.provider.lit("group-1");
    await lives.provider.lit("group-2");
    await lives.closing("tree-group-9");
    expect(lives.life.lit()).toEqual([1, 2]);
    await lives.closing("tree-group-1");
    expect(calls.dropped).toEqual(["atom-1"]);
    expect(lives.life.lit()).toEqual([2]);
    expect(lives.joinedFaces().map((e) => e.atom.key)).toEqual(["atom-2"]);
  });

  test("RED: L6: a light that faults after its seat stood takes that seat down, and the next light stands it again", async () => {
    const seats: string[] = [];
    let faults = true;
    const { lives } = seat({
      island: () => ({ lightFace: async () => { if (faults) throw new Error("the island refused"); }, dropFace: async () => {} }),
      seal: { seat: async (entry) => { seats.push(`up ${entry.personaGroupId}`); }, drain: async () => {}, unseat: async (group) => { seats.push(`down ${group}`); } },
    });
    await expect(lives.provider.lit("group-1")).rejects.toThrow(/the island refused/);
    expect(seats).toEqual(["up group-1", "down group-1"]);
    faults = false;
    expect(await lives.provider.lit("group-1")).toBe("lit");
    expect(seats).toEqual(["up group-1", "down group-1", "up group-1"]);
  });
});
