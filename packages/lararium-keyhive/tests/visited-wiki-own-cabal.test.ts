import { describe, expect, test } from "vitest";
import { realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { privateCabalRealmId } from "@lararium/mesh/working-layer";
import { ownCabalMapped, placeHeldWorkingUrl } from "../src/visited-wiki.js";

const GROUP = "0x" + "ab".repeat(32);
const own = privateCabalRealmId(GROUP, "notes");
const mapped = documentIdOfUrl(realmWorkingLayerDocUrl(own, "notes"))!;

describe("a sibling's own cabal of one, read off the vessel's map", () => {
  test("the map naming the cabal's working layer seats the sibling; CONTROL: a map that leaves it out, or no map, seats none", async () => {
    expect(await ownCabalMapped(async (id) => id === mapped, 1, GROUP, "notes")).toBe(own);
    expect(await ownCabalMapped(async () => false, 1, GROUP, "notes")).toBeNull();
    expect(await ownCabalMapped(undefined, 1, GROUP, "notes")).toBeNull();
  });
  test("a map that cannot be read refuses cross-face-wiki-unreached", async () => {
    await expect(ownCabalMapped(async () => { throw new Error("shut"); }, 1, GROUP, "notes")).rejects.toMatchObject({ reason: "cross-face-wiki-unreached" });
  });
});

describe("the herm stands under every face", () => {
  test("two faces' visits open the one document the place names; a floor that names none, or stands shut, refuses by name", async () => {
    const floor = { get: async () => "automerge:place" };
    expect([await placeHeldWorkingUrl(floor, 0, "herm"), await placeHeldWorkingUrl(floor, 2, "herm")]).toEqual(["automerge:place", "automerge:place"]);
    await expect(placeHeldWorkingUrl({ get: async () => null }, 0, "herm")).rejects.toMatchObject({ reason: "cross-face-wiki-unreached" });
    await expect(placeHeldWorkingUrl({ get: async () => { throw new Error("shut"); } }, 0, "herm")).rejects.toMatchObject({ reason: "cross-face-wiki-unreached" });
  });
});
