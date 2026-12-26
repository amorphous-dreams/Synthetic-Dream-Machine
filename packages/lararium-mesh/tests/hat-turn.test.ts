/**
 * hat-turn.test — the order a wear keeps, over ports that record each step.
 *   T1  the worn hat's reach ends before it comes off, and it comes off before the next one dresses.
 *   T2  a dress that fails midway leaves no hat worn, on the herm alone, and the next turn works.
 *   T3  a hat that will not come off whole stops every later turn by name: no dress ever follows it.
 *   T4  two turns asked together run one after the other.
 *   T5  a turn to no hat stands the herm alone.
 */
import { describe, expect, it } from "vitest";
import { HatStuck, hatTurn } from "../src/hat-turn.js";

function vessel(faults: { dress?: string; undress?: string } = {}) {
  let worn: string | null = "h0", reach: string | null = "h0";
  const said: string[] = [];
  const turn = hatTurn<string>({
    endReach: async () => { await null; reach = null; said.push(`end ${worn}`); },
    undress: async () => { await null; if (worn !== null && faults.undress === worn) throw new Error("a save waits"); said.push(`off ${worn}`); worn = null; },
    dress: async (hat) => {
      expect(worn, "one hat comes off before the next goes on").toBeNull();
      expect(reach, "no peer reads through the hat before").toBeNull();
      worn = hat; said.push(`on ${hat}`);
      await null;
      if (faults.dress === hat) throw new Error("no proof");
      reach = hat;
    },
    bare: async () => { expect(worn).toBeNull(); said.push("bare"); },
    worn: () => worn,
  });
  return { turn, said, faults, worn: () => worn, reach: () => reach };
}

describe("a wear turns one hat into the next", () => {
  it("T1: ends the reach, takes the hat off, then dresses", async () => {
    const v = vessel();
    expect(await v.turn("h1")).toEqual({ turned: true });
    expect(v.said).toEqual(["end h0", "off h0", "on h1"]);
    expect([v.worn(), v.reach()]).toEqual(["h1", "h1"]);
  });
  it("T2: a dress that fails leaves the herm alone, and the next turn works", async () => {
    const v = vessel({ dress: "h1" });
    expect(await v.turn("h1")).toEqual({ turned: false, refused: "no proof" });
    expect(v.said).toEqual(["end h0", "off h0", "on h1", "end h1", "off h1", "bare"]);
    expect([v.worn(), v.reach()]).toEqual([null, null]);
    expect(await v.turn("h0")).toEqual({ turned: true });
    expect([v.worn(), v.reach()]).toEqual(["h0", "h0"]);
  });
  it("T3: a hat that will not come off stops every later turn", async () => {
    const v = vessel({ undress: "h0" });
    await expect(v.turn("h1")).rejects.toBeInstanceOf(HatStuck);
    delete v.faults.undress;
    await expect(v.turn("h1")).rejects.toThrow(/a save waits/);
    expect(v.said.some((line) => line.startsWith("on"))).toBe(false);
  });
  it("T4: two turns run one after the other", async () => {
    const v = vessel();
    await Promise.all([v.turn("h1"), v.turn("h2")]);
    expect(v.said).toEqual(["end h0", "off h0", "on h1", "end h1", "off h1", "on h2"]);
  });
  it("T5: no hat stands the herm alone", async () => {
    const v = vessel();
    expect(await v.turn(null)).toEqual({ turned: true });
    expect(v.said.at(-1)).toBe("bare");
    expect(v.worn()).toBeNull();
  });
});
