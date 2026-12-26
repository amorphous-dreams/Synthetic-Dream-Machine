import { describe, expect, test } from "vitest";
import { KeyhiveProvider, InMemoryEventStore, ArchiveIdentityMismatch } from "@lararium/keyhive";
import { BootHalted } from "./wire-vessel-rig.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { withCustodyRecords } from "../src/browser-custody.js";
import { placeSeed } from "./browser-place-seed.fixture.js";
import { openBrowserVessel } from "../src/open-browser-vessel.js";
import { openVesselIdb, idbKeys } from "../src/browser-vessel-identity.js";
import { browserFaceAtom, requireBrowserFaceAtomSeed } from "../src/browser-face-atom.js";
import { landBrowserCeremonyVeil, openBrowserCeremonyVeil } from "../src/browser-keyhive-archive.js";
import { vesselOptions } from "./vessel-options.js";
import { testCardAsk } from "./test-face-card.js";

async function foundHalted(): Promise<{ idbName: string; group: string }> {
  const idbName = `browser-archive-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel(vesselOptions({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog, onPhase: (phase: string) => { if (phase === "catalog-ready") throw new BootHalted(); } })))
    .rejects.toBeInstanceOf(BootHalted);
  return { idbName, group: await foundedGroupOf(idbName) };
}

/** The face's Archive as its island's rest holds it, opened under its own atom. */
async function islandVeil(idbName: string, group: string): Promise<Uint8Array | undefined> {
  const seed = await requireBrowserFaceAtomSeed(idbName, group);
  try { return await openBrowserCeremonyVeil(idbName, group, seed); } finally { seed.fill(0); }
}

describe("the browser vessel keeps no Archive; the face's island keeps its veil", () => {
  test("a real founding rests the veil at the island, sealed under the atom, and the vessel's keystore holds no Archive record", async () => {
    const { idbName, group } = await foundHalted();
    const db = await openVesselIdb(idbName);
    try {
      const records = await idbKeys(db, "keystore");
      expect(records).not.toContain("keyhive-archive");
      expect(records).not.toContain("sealed/keyhive-archive");
      expect(records.filter((k) => k.includes("veil-archive")), "THE VESSEL'S STORE HOLDS NO VEIL ARCHIVE").toEqual([]);
      expect(records.some((k) => /^face-sealed\/[0-9a-f]+\/face-atom$/.test(k)), "the atom rests under the face's own tree").toBe(true);
    } finally { db.close(); }
    const archive = await islandVeil(idbName, group);
    if (!archive) throw new Error("founding rested no veil at the island");
    const faceSeed = await requireBrowserFaceAtomSeed(idbName, group);
    const own = new KeyhiveProvider();
    await own.init({ seed: faceSeed, eventStore: new InMemoryEventStore(), archiveBytes: archive });
    expect((await own.contactCard()).byteLength).toBeGreaterThan(0);
    await own.dispose();
    // ANOTHER ATOM OPENS NOTHING at this rest: the seal names the face's own atom-derived key.
    await bindSyntheticFace(idbName, "other-face");
    await browserFaceAtom(idbName, "other-face");
    const otherSeed = await requireBrowserFaceAtomSeed(idbName, "other-face");
    expect(await openBrowserCeremonyVeil(idbName, group, otherSeed)).toBeUndefined();
    const thief = new KeyhiveProvider();
    await expect(thief.init({ seed: await placeSeed(idbName), eventStore: new InMemoryEventStore(), archiveBytes: archive }))
      .rejects.toBeInstanceOf(ArchiveIdentityMismatch);
  });

  // THE SEAL PROVES THE BYTES at every ceremony landing (the founding and the admit pass this one door): an Archive of another
  // identity, or bytes that decode as none, refuse, and the island's note stands unchanged.
  test("the seal proves the bytes: another identity's Archive, undecodable and empty bytes refuse, the note unchanged", async () => {
    const { idbName, group } = await foundHalted();
    const standing = (await islandVeil(idbName, group))!;
    const stranger = new KeyhiveProvider();
    await stranger.init({ seed: await placeSeed(idbName), eventStore: new InMemoryEventStore() });
    const foreign = await stranger.exportArchiveAfterTheCard();
    await stranger.dispose();
    await expect(landBrowserCeremonyVeil(idbName, group, foreign)).rejects.toBeInstanceOf(ArchiveIdentityMismatch);
    await expect(landBrowserCeremonyVeil(idbName, group, new TextEncoder().encode("no archive at all"))).rejects.toThrow();
    await expect(landBrowserCeremonyVeil(idbName, group, new Uint8Array())).rejects.toThrow(/empty Archive/);
    expect(await islandVeil(idbName, group)).toEqual(standing);
    // CONTROL: the face's own Archive lands.
    await expect(landBrowserCeremonyVeil(idbName, group, standing)).resolves.toBeUndefined();
  });

  test("an earlier custody's keystore veil record stays where it rests, unread, across a boot; the island's veil answers", async () => {
    const { idbName, group } = await foundHalted();
    const standing = (await islandVeil(idbName, group))!;
    const record = `veil-archive-g${group}`;
    await withCustodyRecords(idbName, (records) => records.write(record, new Uint8Array([1, 2, 3])));
    // A BOOT of the worn face walks every vessel-side path a raise does.
    await expect(openBrowserVessel(vesselOptions({ idbName, askWardRoute: fixtureWardDialog, onPhase: (phase: string) => { if (phase === "catalog-ready") throw new BootHalted(); } })))
      .rejects.toBeInstanceOf(BootHalted);
    expect(await withCustodyRecords(idbName, (records) => records.read(record)), "the record stays; removing it stays the operator's hand act").toEqual(new Uint8Array([1, 2, 3]));
    expect(await islandVeil(idbName, group)).toEqual(standing);
  });
});
