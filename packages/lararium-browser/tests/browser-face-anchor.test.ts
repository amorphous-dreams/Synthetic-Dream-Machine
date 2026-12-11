/** Browser face anchors rest in PersonaGroup-named custody records and refuse old archive shapes. */
import { describe, expect, test } from "vitest";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import { faceAnchorRecord, keepBrowserFaceAnchor, loadBrowserFaceAnchor, requireBrowserFaceAnchor } from "../src/browser-face-anchor.js";
import { readKeystoreRecord } from "../src/browser-custody.js";

const GROUP_A = "group-a";
const GROUP_B = "group-b";
const anchor = mintFaceAnchor({ personaGroup: GROUP_A, personaKelPrefix: "prefix-a", personaRootDid: "root-a", edge: { device: "a" }, leaseEpoch: 0 });

describe("browser face anchor custody", () => {
  test("A1 a bound slot keeps and reads one anchor; CONTROL: an absent record reads null", async () => {
    const idbName = `face-anchor-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName, GROUP_A, GROUP_B);
    expect(await loadBrowserFaceAnchor(idbName, GROUP_A)).toBeNull();
    await keepBrowserFaceAnchor(idbName, anchor);
    expect(await loadBrowserFaceAnchor(idbName, GROUP_A)).toEqual(anchor);
    expect(await requireBrowserFaceAnchor(idbName, GROUP_A)).toEqual(anchor);
    expect(await readKeystoreRecord(idbName, faceAnchorRecord(GROUP_A))).toBeInstanceOf(Uint8Array);
  });

  test("A2 require refuses anchor-missing by group name", async () => {
    const idbName = `face-anchor-missing-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName, GROUP_A, GROUP_B);
    await expect(requireBrowserFaceAnchor(idbName, GROUP_A)).rejects.toThrow(`anchor-missing for ${GROUP_A}`);
  });

  test("A3 another group's record never opens as this group's anchor", async () => {
    const idbName = `face-anchor-groups-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName, GROUP_A, GROUP_B);
    await keepBrowserFaceAnchor(idbName, anchor);
    expect(await loadBrowserFaceAnchor(idbName, GROUP_B)).toBeNull();
    await expect(requireBrowserFaceAnchor(idbName, GROUP_B)).rejects.toThrow(`anchor-missing for ${GROUP_B}`);
  });
});
