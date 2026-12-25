/**
 * lit-hat — the pointer moves alone, and a hat's value moves only by its own dress.
 */
import { describe, expect, test } from "vitest";
import type { FaceAtomKey } from "../src/face-atom.js";
import type { DeviceDelegationTiddler } from "../src/device-delegation.js";
import { fleetRootOf, hatOfMount, litHats } from "../src/lit-hat.js";
import type { FaceMount } from "../src/persona-vault.js";

const mountOf = (handleIndex: number, personaGroupId: string): FaceMount => ({ handleIndex, personaGroupId }) as FaceMount;
const A = "0x" + "aa".repeat(32), B = "0x" + "bb".repeat(32);
const atom = (personaGroup: string): FaceAtomKey => ({ personaGroup, key: "a0".repeat(32) }) as FaceAtomKey;

const edge = (personaRootDid: string): DeviceDelegationTiddler => ({ personaRootDid }) as DeviceDelegationTiddler;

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
    hats.dress(A, { docs: { ...hats.of(A)!.docs, board: "board-a" } });
    hats.dress(B, { docs: { ...hats.of(B)!.docs, board: "board-b" } });
    expect([vesselOwned(), hatOwned()]).toEqual(["board-b", "board-a"]);
  });

  test("a dress fills its own fields over the value standing at the write, and leaves the other hat as it stood", () => {
    const hats = twoHats();
    const other = hats.of(B);
    hats.dress(A, { atom: atom(A) });
    hats.dress(A, { edge: edge("0xF0") });
    expect(hats.of(A)).toMatchObject({ ordinal: 0, group: A, atom: { personaGroup: A }, edge: { personaRootDid: "0xF0" }, anchor: null, proof: null, session: null });
    expect(hats.of(B)).toBe(other);
    expect([fleetRootOf(hats.of(A)), fleetRootOf(hats.of(B)), fleetRootOf(null)]).toEqual(["f0", null, null]);
  });

  test("a group that stands no hat refuses a dress and a wear, and the pointer stays; a leave unseats the worn hat", () => {
    const hats = twoHats();
    hats.wear(A);
    expect(() => hats.wear("0xcc")).toThrow("no hat stands");
    expect(() => hats.dress("0xcc", { folder: "f0" })).toThrow("no hat stands");
    expect(hats.worn()?.group).toBe(A);
    hats.leave(B);
    expect(hats.worn()?.group).toBe(A);
    hats.leave(A);
    expect([hats.worn(), hats.all()]).toEqual([null, []]);
  });

  test("a hearer meets the hat before and the hat after, once the pointer moved; a wear of the worn hat moves nothing", () => {
    const hats = twoHats();
    const heard: (number | null)[][] = [];
    const stop = hats.onWear((before, after) => heard.push([before?.ordinal ?? null, after?.ordinal ?? null, hats.worn()?.ordinal ?? null]));
    hats.wear(A);
    hats.wear(A);
    hats.wear(B);
    hats.leave(B);
    stop();
    hats.wear(A);
    expect(heard).toEqual([[null, 0, 0], [0, 1, 1], [1, null, null]]);
  });

  test("a hearer that faults stops neither the wear nor the next hearer", () => {
    const hats = twoHats();
    hats.wear(A);
    let heard = 0;
    hats.onWear(() => { throw new Error("a page went"); });
    hats.onWear(() => { heard += 1; });
    expect(() => hats.wear(null)).not.toThrow();
    expect([hats.worn(), heard]).toEqual([null, 1]);
  });
});
