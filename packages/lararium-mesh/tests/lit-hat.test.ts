/**
 * lit-hat — the pointer moves alone, and a hat's value moves only by its own dress.
 */
import { describe, expect, test } from "vitest";
import type { FaceAtomKey } from "../src/face-atom.js";
import { hatOfMount, litHats } from "../src/lit-hat.js";
import type { FaceMount } from "../src/persona-vault.js";

const mountOf = (handleIndex: number, personaGroupId: string): FaceMount => ({ handleIndex, personaGroupId }) as FaceMount;
const A = "0x" + "aa".repeat(32), B = "0x" + "bb".repeat(32);
const atom = (personaGroup: string): FaceAtomKey => ({ personaGroup, key: "a0".repeat(32) }) as FaceAtomKey;

function twoHats() {
  const hats = litHats();
  hats.stand(hatOfMount(mountOf(0, A)));
  hats.stand(hatOfMount(mountOf(1, B)));
  return hats;
}

describe("lit hats", () => {
  test("a wear moves the pointer and changes no hat's value", () => {
    const hats = twoHats();
    expect(hats.worn()).toBeNull();
    const before = hats.all();
    hats.wear(A);
    expect(hats.worn()?.ordinal).toBe(0);
    hats.wear(B);
    expect(hats.worn()?.ordinal).toBe(1);
    hats.wear(null);
    expect(hats.worn()).toBeNull();
    expect(hats.all().every((hat, i) => hat === before[i])).toBe(true);
  });

  test("a closure that asks the pointer follows a wear; one that keeps its group goes on reading its own hat", () => {
    const hats = twoHats();
    hats.wear(A);
    const vesselOwned = () => hats.worn()?.docs.board ?? null, hatOwned = () => hats.of(A)?.docs.board ?? null;
    hats.wear(B);
    hats.dress(A, { docs: { canonBag: null, stage: null, board: "board-a" } });
    hats.dress(B, { docs: { canonBag: null, stage: null, board: "board-b" } });
    expect([vesselOwned(), hatOwned()]).toEqual(["board-b", "board-a"]);
  });

  test("a dress fills its own fields over the value standing at the write, and leaves the other hat as it stood", () => {
    const hats = twoHats();
    const other = hats.of(B);
    hats.dress(A, { atom: atom(A) });
    hats.dress(A, { fleetRoot: "f0" });
    expect(hats.of(A)).toMatchObject({ ordinal: 0, group: A, atom: { personaGroup: A }, fleetRoot: "f0", proof: null, session: null });
    expect(hats.of(B)).toBe(other);
  });

  test("a group that stands no hat refuses a dress and a wear, and the pointer stays; a leave unseats the worn hat", () => {
    const hats = twoHats();
    hats.wear(A);
    expect(() => hats.wear("0xcc")).toThrow("no hat stands");
    expect(() => hats.dress("0xcc", { fleetRoot: "f0" })).toThrow("no hat stands");
    expect(hats.worn()?.group).toBe(A);
    hats.leave(B);
    expect(hats.worn()?.group).toBe(A);
    hats.leave(A);
    expect([hats.worn(), hats.all()]).toEqual([null, []]);
  });
});
