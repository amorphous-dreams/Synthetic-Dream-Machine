import { describe, expect, it } from "vitest";
import { keepFaceAnchor, loadFaceAnchor, requireFaceAnchor, mintFaceAnchor, type FaceAnchorRecords } from "../src/index.js";

describe("face anchor custody", () => {
  const records = (): FaceAnchorRecords => {
    const held = new Map<string, Uint8Array>();
    return { read: async (group) => held.get(group), write: async (group, bytes) => { held.set(group, bytes); } };
  };
  const anchor = mintFaceAnchor({ personaGroup: "group-a", personaKelPrefix: "kel-a", personaRootDid: "0xabc", edge: { id: "edge-a" }, leaseEpoch: 2 });

  it("RED: a malformed held record refuses by name, while an absent record stays absent", async () => {
    const custody = records();
    expect(await loadFaceAnchor(custody, "group-a")).toBeNull();
    await custody.write("group-a", new TextEncoder().encode("{"));
    await expect(loadFaceAnchor(custody, "group-a")).rejects.toThrow(/malformed record for group-a/);
  });

  it("CONTROL: a valid anchor returns from its PersonaGroup record", async () => {
    const custody = records();
    await keepFaceAnchor(custody, anchor);
    expect(await requireFaceAnchor(custody, "group-a")).toEqual(anchor);
    await expect(requireFaceAnchor(custody, "group-b")).rejects.toThrow(/anchor-missing/);
  });
});
