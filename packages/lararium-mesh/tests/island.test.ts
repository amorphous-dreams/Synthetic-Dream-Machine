/**
 * island — an island names a group holding a space; its key derives from the group (the ring), never the recipe fingerprint.
 * Anchor: lar:///ha.ka.ba/memory/rulings/who-at-island#/islands
 */
import { describe, expect, it } from "vitest";
import { ISLAND_KEY, islandBookOf, islandKeyOf, type IslandGroup } from "../src/island.js";
import { makePersonaGroupIdentityRing } from "../src/persona-group-ring.js";
import { ISLAND_SPACES, WORN_FACE_RECIPE, LOCAL_ISLANDS, islandBookFor, spaceOfIsland } from "../src/shrine-pin.js";

const FLEET: IslandGroup = { kind: "persona-group", id: "a3".repeat(32) };
const ringOf = (personaGroupId?: string) => makePersonaGroupIdentityRing({
  ...(personaGroupId === undefined ? {} : { personaGroupId }),
  governs: () => false, provenVesselKey: () => null, deviceAside: () => true,
  grants: { records: () => [], verify: async () => false },
});

describe("islandKeyOf: one group holding one space", () => {
  it("names one stable 64-hex key per (group, space), and a new key for either half", () => {
    const key = islandKeyOf(FLEET, "forge");
    expect(key).toMatch(ISLAND_KEY);
    expect(islandKeyOf({ ...FLEET }, "forge")).toBe(key);
    expect(islandKeyOf(FLEET, "elyncia-referee")).not.toBe(key);
    expect(islandKeyOf({ kind: "cabal-group", id: FLEET.id }, "forge")).not.toBe(key);
    expect(islandKeyOf({ ...FLEET, id: "b3".repeat(32) }, "forge")).not.toBe(key);
  });
  it("refuses a malformed group or space by name (a key over a typo names no island)", () => {
    expect(() => islandKeyOf({ kind: "realm" as never, id: FLEET.id }, "forge")).toThrow(/island-group-kind/);
    expect(() => islandKeyOf({ ...FLEET, id: "" }, "forge")).toThrow(/island-group-id/);
    expect(() => islandKeyOf(FLEET, "Forge Wiki")).toThrow(/island-space/);
  });
});

describe("the ring holds the PersonaGroup, so the island key derives from the ring", () => {
  it("a ring naming its group keys each space under it", () => {
    const ring = ringOf(FLEET.id);
    expect(ring.group).toEqual(FLEET);
    expect(ring.islandKeyOf("forge")).toBe(islandKeyOf(FLEET, "forge"));
  });
  it("a ring stood without its group keys no island", () => {
    const ring = ringOf();
    expect(ring.group).toBeNull();
    expect(ring.islandKeyOf("forge")).toBeNull();
  });
});

describe("the island book: the ring where one stands, the vessel-local label where none does", () => {
  it("with no ring, each label reads its space and carries no key", () => {
    expect(LOCAL_ISLANDS.islands).toEqual([{ petname: "forge", space: "forge", group: null, key: null }]);
    expect([spaceOfIsland("forge"), spaceOfIsland(null), spaceOfIsland("elyncia")]).toEqual(["forge", "default", null]);
  });
  it("no recipe word stands as an island (crossing.reads.one-book): `default` names the worn face's recipe, never an address", () => {
    expect(spaceOfIsland("default")).toBeNull();
    expect(LOCAL_ISLANDS.petnames()).not.toContain("default");
  });
  it("the worn face's island rides the book under the face's own word, reaching the worn face's daemon space", () => {
    const book = islandBookFor(null, { word: "kahu" });
    expect(book.petnames()).toEqual(["forge", "kahu"]);
    expect(spaceOfIsland("kahu", "default", book)).toBe(WORN_FACE_RECIPE);
    expect(spaceOfIsland("default", "default", book), "the recipe word still names no island").toBeNull();
    const ringed = islandBookFor(ringOf(FLEET.id), { word: "kahu" }).islandOf("kahu")!;
    expect(ringed).toEqual({ petname: "kahu", space: WORN_FACE_RECIPE, group: FLEET, key: islandKeyOf(FLEET, WORN_FACE_RECIPE) });
    expect(() => islandBookFor(null, { word: "forge" })).toThrow(/island-petname-twice/);
    expect(() => islandBookFor(null, { word: "Kahu" })).toThrow(/island-word/);
  });
  it("with a ring, the same label takes the fleet's group and its stable key, and the key reads the space too", () => {
    const book = islandBookFor(ringOf(FLEET.id));
    const forge = book.islandOf("forge")!;
    expect(forge).toEqual({ petname: "forge", space: ISLAND_SPACES["forge"], group: FLEET, key: islandKeyOf(FLEET, "forge") });
    expect(spaceOfIsland("forge", "default", book)).toBe("forge");
    expect(spaceOfIsland(forge.key, "default", book)).toBe("forge");
    expect(book.islandOf(forge.key)).toBe(forge);
    expect(spaceOfIsland(forge.key)).toBeNull();          // the keyless local book never reads a key
  });
  it("a cabal island keys by its own group, ring or no ring; a petname names one island", () => {
    const cabal = "c3".repeat(32);
    const book = islandBookOf({ labels: { forge: "forge" }, cabals: { referees: { space: "elyncia-referee", groupId: cabal } } });
    expect(book.islandOf("referees")).toEqual({
      petname: "referees", space: "elyncia-referee", group: { kind: "cabal-group", id: cabal },
      key: islandKeyOf({ kind: "cabal-group", id: cabal }, "elyncia-referee"),
    });
    expect(book.petnames()).toEqual(["forge", "referees"]);
    expect(() => islandBookOf({ labels: { forge: "forge" }, cabals: { forge: { space: "x", groupId: cabal } } })).toThrow(/island-petname-twice/);
  });
});
