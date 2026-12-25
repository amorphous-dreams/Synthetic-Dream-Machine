/**
 * face-pet-name — EVERY FACE WEARS A PET NAME A PERSON GAVE IT, and the vessel's two roads that make a face root (the founding
 * and `persona-mint`) take that name through one seam (`src/face-pet-name.ts`), run here over a pet-name shelf in memory.
 *
 *   N1  the name rests at the face's own ordinal BEFORE the face gets made, so no reading of the face finds it unnamed;
 *   N2  a road that carries no name refuses `face-needs-a-pet-name` and writes no word of its own in its place;
 *   N3  a founding whose name does not rest makes nothing, and one whose making fails leaves no name behind.
 * (The founding itself rides `openBrowserVessel` over a real IndexedDB; the engine suites walk it.)
 */
import { expect, test } from "vitest";
import type { OwnPersonaPetnameStore } from "@lararium/mesh/persona-petname";
import { FACE_NEEDS_A_PET_NAME, FACE_NAME_UNFIT, foundFaceNamed, petNameOrRefuse } from "../src/face-pet-name.js";

function shelf(fails = false) {
  const names = new Map<number, string>();
  const store: OwnPersonaPetnameStore = {
    get: async (i) => names.get(i),
    set: async (i, name) => { if (fails) throw new Error("the shelf took no write"); names.set(i, name); },
    clear: async (i) => { names.delete(i); },
    entries: async () => [...names.entries()].sort(([a], [b]) => a - b),
  };
  return { names, store };
}

test("N1 the name rests at the face's ordinal before the face gets made, and follows the face to the ordinal it took", async () => {
  const s = shelf();
  const seenWhileMaking: (string | undefined)[] = [];
  const made = await foundFaceNamed({
    names: s.store, typed: " gecko ", slot: async () => 2,
    make: async () => { seenWhileMaking.push(s.names.get(2)); return "group-c"; },
    ordinalOf: async () => 2,
  });
  expect(made).toBe("group-c");
  expect(seenWhileMaking).toEqual(["gecko"]);
  expect([...s.names]).toEqual([[2, "gecko"]]);
  // A face that landed on another ordinal than the one read ahead takes its name with it; the slot it left names nobody.
  const moved = shelf();
  await foundFaceNamed({ names: moved.store, typed: "moth", slot: async () => 1, make: async () => "group-b", ordinalOf: async () => 3 });
  expect([...moved.names]).toEqual([[3, "moth"]]);
});

test("N2 a road that carries no name refuses face-needs-a-pet-name, and no made-up word stands in for it", async () => {
  for (const typed of [undefined, null, "", "   ", 7]) {
    expect(() => petNameOrRefuse(typed, "mint a face")).toThrow(expect.objectContaining({ refusal: FACE_NEEDS_A_PET_NAME }));
    const s = shelf();
    let made = 0;
    await expect(foundFaceNamed({ names: s.store, typed, slot: async () => 0, make: async () => { made += 1; return "g"; }, ordinalOf: async () => 0 }))
      .rejects.toMatchObject({ refusal: FACE_NEEDS_A_PET_NAME });
    expect(made).toBe(0);
    expect([...s.names]).toEqual([]);
  }
  // A word that could not stand before `@daemon` refuses by its own code; the old handle word counts among them only by shape.
  expect(() => petNameOrRefuse("A Face", "mint a face")).toThrow(expect.objectContaining({ refusal: FACE_NAME_UNFIT }));
  expect(() => petNameOrRefuse("lar", "mint a face")).toThrow(expect.objectContaining({ refusal: FACE_NAME_UNFIT }));
  // CONTROL: a fit name passes, trimmed.
  expect(petNameOrRefuse(" gecko ", "mint a face")).toBe("gecko");
});

test("N3 a founding whose name does not rest makes nothing, and one whose making fails leaves no name behind", async () => {
  const failing = shelf(true);
  let made = 0;
  await expect(foundFaceNamed({ names: failing.store, typed: "gecko", slot: async () => 0, make: async () => { made += 1; return "g"; }, ordinalOf: async () => 0 }))
    .rejects.toThrow(/the shelf took no write/);
  expect(made).toBe(0);
  const torn = shelf();
  await expect(foundFaceNamed({ names: torn.store, typed: "gecko", slot: async () => 0, make: async () => { throw new Error("the ceremony stopped"); }, ordinalOf: async () => 0 }))
    .rejects.toThrow(/the ceremony stopped/);
  expect([...torn.names]).toEqual([]);
  // A slot that already held a name reads that name again after a making that failed.
  torn.names.set(0, "heron");
  await expect(foundFaceNamed({ names: torn.store, typed: "gecko", slot: async () => 0, make: async () => { throw new Error("the ceremony stopped"); }, ordinalOf: async () => 0 }))
    .rejects.toThrow(/the ceremony stopped/);
  expect([...torn.names]).toEqual([[0, "heron"]]);
  // A made face whose ordinal does not read still keeps the name where it rested: the name never leaves a standing face.
  const unread = shelf();
  await foundFaceNamed({ names: unread.store, typed: "gecko", slot: async () => 4, make: async () => "g", ordinalOf: async () => null });
  expect([...unread.names]).toEqual([[4, "gecko"]]);
});
