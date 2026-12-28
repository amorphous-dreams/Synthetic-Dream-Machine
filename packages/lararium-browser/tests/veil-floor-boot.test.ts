/**
 * THE BROWSER'S VEIL FLOOR, AND A FACE AS AN OVERLAY (the-veil-ladder#/the-base-model: "every vessel … stands anon at its floor
 * … A PersonaGroup rides as an OVERLAY, never a promotion that consumes the anon").
 *
 *   VF1  a fresh browser boots its floor and asks nobody: the record names a place and no face; no custody record rests; no slot
 *        binds and no place KEL arms.
 *   VF2  the founding act asks for a face (`foundFace`): the face lands OVER that floor; the floor record stays byte-equal.
 *   VF3  an admit overlays the floor: its ceremony meets the floor's own daemon document, and the floor record stays. The write
 *        that lands its record ends the join that carried it, so a boot that stops right after leaves nothing waiting.
 *   VF5  the burn's fall back: a booted face whose custody left this browser drops its overlay, and the vessel boots at its
 *        floor record; a locked face never reads as burned; another face's overlay stands.
 *   VF6  each face keeps its own veil-lift link: signed by the vessel's key, naming the join's fresh atom, resting under that
 *        face's tree alone, and never naming another face.
 *   VF4  a second admit never replaces the first: both overlays stand, keyed by PersonaGroup, neither naming the other; a
 *        hello that names either face boots under it, and a face the record holds no overlay for refuses `face-not-worn`.
 */
import { describe, expect, test, vi } from "vitest";
import { BootHalted, admitNaming } from "./wire-vessel-rig.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog } from "./browser-custody-fixture.js";
import { openBrowserVessel, readBrowserVesselFaces, type BrowserVesselOptions } from "../src/open-browser-vessel.js";
import { fleetJoinRecords } from "../src/browser-fleet-join.js";
import { openVesselIdb, idbCommit, idbGet, idbKeys, loadBrowserPlaceKel, makeBrowserPersonaPetnameStore } from "../src/browser-vessel-identity.js";
import { readBrowserCustody, writeKeystoreRecord } from "../src/browser-custody.js";
import { clearFaceCustody, lockFaceCustody } from "../src/browser-face-custody.js";
import { verifyVeilLift, type VeilLiftRecord } from "@lararium/mesh/veil-lift";
import { mintJoiningHive } from "@lararium/keyhive";
import { keepBrowserVeilLift, readBrowserVeilLift } from "../src/browser-veil-lift.js";
import { readBrowserFaceAtom, standBrowserFaceAtomSeed } from "../src/browser-face-atom.js";
import { generateOrLoadBrowserVesselIdentity } from "../src/browser-vessel-identity.js";
import { testCardAsk } from "./test-face-card.js";

const met: Array<{ group: string; daemonUrl: string }> = [];
vi.mock("@lararium/keyhive", async (orig) => {
  const rig = await import("./wire-vessel-rig.js");
  return {
    ...(await orig<object>()),
    runApplyAdmitPayload: async (input: { daemonHandle: { url: string }; payload: { personaGroupId: string; deviceEdge?: unknown } }) => {
      met.push({ group: input.payload.personaGroupId, daemonUrl: input.daemonHandle.url });
      return rig.fakeAdmitResult(input);
    },
  };
});

type Record_ = { daemonUrl: string; personaGroupId?: string; floor?: { daemonUrl: string }; faces?: Record<string, { personaGroupId?: string; personaUrl?: string }>; personaPlanes: unknown[] };
async function recordOf(idbName: string): Promise<Record_ | undefined> {
  const idb = await openVesselIdb(idbName);
  try {
    return await new Promise((resolve, reject) => { const q = idb.transaction("bootstrap").objectStore("bootstrap").getAll(); q.onsuccess = () => resolve((q.result as Record_[])[0]); q.onerror = () => reject(q.error); });
  } finally { idb.close(); }
}
async function keystoreRecords(idbName: string): Promise<string[]> {
  const idb = await openVesselIdb(idbName);
  try { return (await idbKeys(idb, "keystore")).map(String).sort(); } finally { idb.close(); }
}
const halted = (extra: Partial<BrowserVesselOptions>): BrowserVesselOptions =>
  ({ onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); }, ...extra }) as BrowserVesselOptions;
const boot = (extra: Partial<BrowserVesselOptions>) => expect(openBrowserVessel(halted(extra))).rejects.toBeInstanceOf(BootHalted);

describe("the browser's veil floor stands first, and a face lands over it", () => {
  test("VF1 · VF2 a fresh browser stands its floor and asks nobody; a founding then lays face 0 over the same floor", async () => {
    const idbName = `veil-floor-${crypto.randomUUID()}`;
    const asked: string[] = [];
    await boot({ idbName, askCustody: async (q: { readonly kind: string }) => { asked.push(q.kind); return null; } } as never);
    expect(asked, "the floor asks no custody, no ward and no card").toEqual([]);
    const floor = await recordOf(idbName);
    expect(floor?.daemonUrl).toMatch(/^automerge:/);
    expect(floor?.personaGroupId).toBeUndefined();
    expect(floor?.floor).toEqual({ daemonUrl: floor!.daemonUrl });
    expect(floor?.faces).toBeUndefined();
    expect(floor?.personaPlanes).toEqual([]);
    expect(await readBrowserVesselFaces(idbName)).toEqual([]);
    // THE BARE FLOOR RESTS NO CUSTODY RECORD: no slot stands and no place KEL arms. The vessel's key rests
    // outside the keystore (clear in bootstrap, beside its place KEL), as a node's `.vessel-key.json` rests.
    expect((await readBrowserCustody(idbName)).reading).toBe("clear");
    expect(await keystoreRecords(idbName), "the floor keeps the public catalog pointer alone").toEqual(["catalog-url"]);
    expect(await keystoreRecords(idbName), "the vessel key rests outside custody").not.toContain("vessel-key");
    // RED (the 2026-11-09 ruling, whole on the browser): a veil boot mints NO secret home.
    expect(await keystoreRecords(idbName), "no secret-home record at the floor").not.toContain("secret-home");
    expect((await keystoreRecords(idbName)).some((record) => record.startsWith("sealed/"))).toBe(false);
    expect(await loadBrowserPlaceKel(idbName)).toBeNull();
    // A SECOND BOOT READS THE SAME FLOOR (it founds nothing twice).
    await boot({ idbName });
    expect(await recordOf(idbName)).toEqual(floor);

    // VF2: the founding act asks for a face, and its first bind closes the window.
    await bindSyntheticBrowserCustodySlot(idbName);
    expect((await keystoreRecords(idbName)), "the first bind stands the place tree").toContain("custody-slots");
    expect(await keystoreRecords(idbName)).not.toContain("sealed/secret-home");
    await boot({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog });
    // THE FACE MINTS ITS SECRET HOME: the address lands under the seal.
    expect(await keystoreRecords(idbName)).toContain("sealed/secret-home");
    const faced = await recordOf(idbName);
    expect(faced?.personaGroupId).toMatch(/^(0x)?[0-9a-f]+$/);
    expect(faced?.floor, "the floor record stays byte-equal").toEqual(floor!.floor);
    expect(faced?.daemonUrl, "the face lands in the floor's own daemon document").toBe(floor!.daemonUrl);
    expect(Object.keys(faced?.faces ?? {})).toEqual([faced!.personaGroupId]);
    expect(await readBrowserVesselFaces(idbName)).toEqual([faced!.personaGroupId]);
    // THE FACE WEARS THE PET NAME THE PERSON GAVE, at its own ordinal on this browser's face index (its first face: 0).
    expect(await (await makeBrowserPersonaPetnameStore(idbName)).entries(), "the founded face reads gecko@daemon").toEqual([[0, "gecko"]]);
  });

  test("VF2b RED a second face founds through the door with its own root and atom, and neither record names the other — CONTROL: the founding ask run again founds nothing twice", async () => {
    const idbName = `veil-second-${crypto.randomUUID()}`;
    await boot({ idbName });
    const floor = await recordOf(idbName);
    await bindSyntheticBrowserCustodySlot(idbName);
    await boot({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog });
    const one = await recordOf(idbName);
    const first = one!.personaGroupId!;
    const wardsOf = async () => (await keystoreRecords(idbName)).filter((r) => r.startsWith("ward/root/"));
    const firstWard = await wardsOf();
    expect(firstWard.length, "CONTROL: the first face's root rests under one ward").toBe(3);
    // A FACE FOUNDED AGAIN COLLIDES WITH NOTHING: the same ask over the record it already founded reads that record back.
    await boot({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog });
    expect(await recordOf(idbName), "the first founding's ask, run again, founds nothing").toEqual(one);
    expect(await wardsOf()).toEqual(firstWard);
    // THE SECOND FACE: the door's ask names the faces the person saw standing, and the founding lays a second overlay beside them.
    await bindSyntheticBrowserCustodySlot(idbName);
    await boot({ idbName, foundFace: { beside: [first] }, faceCard: testCardAsk, faceName: "moth", askWardRoute: fixtureWardDialog });
    const two = await recordOf(idbName);
    const second = two!.personaGroupId!;
    expect(second).not.toBe(first);
    expect(Object.keys(two?.faces ?? {}).sort()).toEqual([first, second].sort());
    expect(two?.faces?.[first], "the first face's overlay stands as it stood").toEqual(one!.faces![first]);
    expect(two?.floor, "the floor record stays byte-equal").toEqual(floor!.floor);
    expect(two?.daemonUrl, "the second face keeps its pins in a daemon document of its own").not.toBe(floor!.daemonUrl);
    const a = JSON.stringify(two!.faces![first]), b = JSON.stringify(two!.faces![second]);
    expect(a.includes(second), "the first face's overlay names nothing of the second").toBe(false);
    expect(b.includes(first), "the second face's overlay names nothing of the first").toBe(false);
    // TWO ROOTS, EACH UNDER ITS OWN FACE'S TREE; TWO ATOMS, EACH UNDER ITS OWN GROUP.
    const wards = await wardsOf();
    expect(wards.length, "two wards stand").toBe(6);
    expect(wards.filter((r) => firstWard.includes(r)), "the first face's ward records stand where they stood").toEqual(firstWard);
    expect(await readBrowserVesselFaces(idbName)).toEqual(expect.arrayContaining([first, second]));
    const atomOne = await readBrowserFaceAtom(idbName, first), atomTwo = await readBrowserFaceAtom(idbName, second);
    expect(atomOne, "each face holds an atom").toBeDefined();
    expect(atomTwo).toBeDefined();
    expect(JSON.stringify(atomTwo)).not.toBe(JSON.stringify(atomOne));
    // THE SAME ASK RUN AGAIN names a set of faces that no longer matches what stands, so it founds nothing more.
    await bindSyntheticBrowserCustodySlot(idbName);
    await boot({ idbName, foundFace: { beside: [first] }, faceCard: testCardAsk, faceName: "moth", askWardRoute: fixtureWardDialog });
    expect(Object.keys((await recordOf(idbName))?.faces ?? {}).sort(), "the second founding's ask, run again, founds no third face").toEqual([first, second].sort());
    expect((await wardsOf()).length).toBe(6);
  });

  test("VF3 · VF4 an admit overlays the floor, and a second admit never replaces the first", async () => {
    const idbName = `veil-overlay-${crypto.randomUUID()}`;
    await boot({ idbName });
    const floor = await recordOf(idbName);
    await bindSyntheticBrowserCustodySlot(idbName);
    met.length = 0;
    const first = admitNaming("cd".repeat(32), {});
    await bindSyntheticFace(idbName, first.personaGroupId);
    // A join that waits, as the fleet-join door keeps it: the waiting word in the clear, and the pending record under the face's key.
    // The boot that lands the admit reads the hive the join minted back out of that record, so the record holds a real one.
    const atomSeed = await standBrowserFaceAtomSeed(idbName, first.personaGroupId);
    const { archive } = await mintJoiningHive(atomSeed).finally(() => { atomSeed.fill(0); });
    await writeKeystoreRecord(idbName, `fleet-join-pending/${first.personaGroupId}`, { offer: { kind: "fleet-join-offer" }, request: { kind: "fleet-join-request" }, sealSecret: "ab".repeat(32), archive });
    const join = await fleetJoinRecords(idbName, first.personaGroupId), db = await openVesselIdb(idbName);
    const [waits] = join;
    await idbCommit(db, { puts: [[waits![0], waits![1], { face: first.personaGroupId, waitsOn: "boot" }]] });
    expect((await Promise.all(join.map(([store, key]) => idbGet(db, store, key)))).every((v) => v !== undefined), "the setup took: both join records stand").toBe(true);
    await boot({ idbName, admit: first });
    expect(await Promise.all(join.map(([store, key]) => idbGet(db, store, key))), "RED the record's own write ends the join").toEqual([undefined, undefined]);
    db.close();
    expect(met, "the first overlay's ceremony meets the floor's own daemon document").toEqual([{ group: first.personaGroupId, daemonUrl: floor!.daemonUrl }]);
    const one = await recordOf(idbName);
    expect(one?.floor).toEqual(floor!.floor);
    expect(one?.personaGroupId).toBe(first.personaGroupId);
    expect(Object.keys(one?.faces ?? {})).toEqual([first.personaGroupId]);

    // VF4: a second face joins. Its overlay lands beside the first, which stays exactly as it stood.
    const second = { ...admitNaming("ce".repeat(32), {}), personaGroupId: "b2".repeat(16) } as typeof first;
    await bindSyntheticFace(idbName, second.personaGroupId);
    await boot({ idbName, admit: second });
    const two = await recordOf(idbName);
    expect(two?.floor, "the floor record stays byte-equal").toEqual(floor!.floor);
    expect(Object.keys(two?.faces ?? {}).sort()).toEqual([first.personaGroupId, second.personaGroupId].sort());
    expect(two?.faces?.[first.personaGroupId], "the first face's overlay stands as it stood").toEqual(one!.faces![first.personaGroupId]);
    expect(two?.personaGroupId).toBe(second.personaGroupId);
    // NO RECORD LINKS ONE FACE TO ANOTHER: neither overlay names the other's group or plane.
    const a = JSON.stringify(two!.faces![first.personaGroupId]), b = JSON.stringify(two!.faces![second.personaGroupId]);
    expect(a.includes(second.personaGroupId)).toBe(false);
    expect(b.includes(first.personaGroupId)).toBe(false);
    expect(b.includes(String(two!.faces![first.personaGroupId]!.personaUrl))).toBe(false);
    expect((await readBrowserVesselFaces(idbName)).sort()).toEqual([first.personaGroupId, second.personaGroupId].sort());
    // THE HELLO NAMES THE FACE IT WEARS: either overlay boots, the record at rest stays, and an unknown face refuses by name.
    await boot({ idbName, face: first.personaGroupId });
    await boot({ idbName, face: second.personaGroupId });
    expect(await recordOf(idbName)).toEqual(two);
    await expect(openBrowserVessel(halted({ idbName, face: "c3".repeat(16) }))).rejects.toMatchObject({ refusal: "face-not-worn" });
  });

  test("VF5 THE BURN'S FALL BACK: a face whose custody left this browser severs forward, and the vessel boots at its floor", async () => {
    const idbName = `veil-burn-${crypto.randomUUID()}`;
    await boot({ idbName });
    const floor = await recordOf(idbName);
    await bindSyntheticBrowserCustodySlot(idbName);
    const first = admitNaming("cd".repeat(32), {});
    const second = { ...admitNaming("ce".repeat(32), {}), personaGroupId: "b2".repeat(16) } as typeof first;
    await bindSyntheticFace(idbName, first.personaGroupId);
    await boot({ idbName, admit: first });
    await bindSyntheticFace(idbName, second.personaGroupId);
    await boot({ idbName, admit: second });
    const both = await recordOf(idbName);
    expect(both?.personaGroupId, "the setup took: the record boots the second face").toBe(second.personaGroupId);
    // CONTROL: a face whose tree stands LOCKED still boots as that face (a lock never reads as a burn).
    lockFaceCustody(idbName, second.personaGroupId);
    await boot({ idbName });
    expect((await recordOf(idbName))?.personaGroupId).toBe(second.personaGroupId);
    // THE BURN: the person clears the booted face's custody. Its tree and every record under it leave this browser.
    const cleared = await clearFaceCustody(idbName, second.personaGroupId, [{ kind: "passphrase", passphrase: "browser fixture custody slot" }], () => true);
    expect(cleared.reading).toBe("cleared");
    await boot({ idbName });
    const after = await recordOf(idbName);
    expect(after?.personaGroupId, "the vessel stands at its floor, wearing no face").toBeUndefined();
    expect(after?.daemonUrl).toBe(floor!.floor!.daemonUrl);
    expect(after?.floor, "the floor record stays byte-equal").toEqual(floor!.floor);
    expect(after?.personaPlanes).toEqual([]);
    expect(Object.keys(after?.faces ?? {}), "the burned overlay left; the other face's overlay stands").toEqual([first.personaGroupId]);
    expect(after?.faces?.[first.personaGroupId]).toEqual(both!.faces![first.personaGroupId]);
    // A hello that names the face still standing boots under it; the burned face refuses by name.
    await boot({ idbName, face: first.personaGroupId });
    await expect(openBrowserVessel(halted({ idbName, face: second.personaGroupId }))).rejects.toMatchObject({ refusal: "face-not-worn" });
    // A REPLAY FALLS NOWHERE FURTHER.
    await boot({ idbName });
    expect(await recordOf(idbName)).toEqual(after);
  });

  test("VF6 each face keeps its own veil-lift link, signed by the vessel's key, under its own tree, naming no other face", async () => {
    const idbName = `veil-link-${crypto.randomUUID()}`;
    await boot({ idbName });
    await bindSyntheticBrowserCustodySlot(idbName);
    const first = admitNaming("cd".repeat(32), {});
    const second = { ...admitNaming("ce".repeat(32), {}), personaGroupId: "b2".repeat(16) } as typeof first;
    const links: Record<string, VeilLiftRecord> = {};
    for (const admit of [first, second]) {
      await bindSyntheticFace(idbName, admit.personaGroupId);
      await boot({ idbName, admit });
      const link = await readBrowserVeilLift(idbName, admit.personaGroupId);
      expect(link, `${admit.personaGroupId} holds its link`).not.toBeNull();
      expect(await verifyVeilLift(link), "the face's atom signed it").toEqual(link);
      expect(link!.face).toBe(admit.personaGroupId);
      expect(link!.atom, "it names the fresh atom this join minted").toBe((await readBrowserFaceAtom(idbName, admit.personaGroupId))!.key);
      links[admit.personaGroupId] = link!;
    }
    const a = links[first.personaGroupId]!, b = links[second.personaGroupId]!;
    // ONE VEIL, TWO FACES: the records share the veil's key and nothing else, and each atom differs from the veil's key.
    expect(a.veil).toBe(b.veil);
    expect(a.veil).toBe((await generateOrLoadBrowserVesselIdentity(idbName)).verifyingKey);
    expect(a.atom).not.toBe(b.atom);
    expect(a.atom).not.toBe(a.veil);
    expect(JSON.stringify(a)).not.toContain(second.personaGroupId);
    expect(JSON.stringify(b)).not.toContain(first.personaGroupId);
    // EACH RESTS UNDER ITS OWN FACE'S TREE ALONE: no clear record, no record under the place tree, none in the boot record.
    const records = await keystoreRecords(idbName);
    expect(records.filter((record) => record.includes("veil-lift") && !record.startsWith("face-sealed/"))).toEqual([]);
    expect(records.filter((record) => record.startsWith("face-sealed/") && record.endsWith("/veil-lift"))).toHaveLength(2);
    expect(JSON.stringify(await recordOf(idbName))).not.toContain(a.signature);
    // A REPLAYED LANDING KEEPS THE LINK IT HOLDS (the rig's admit carries no real Archive, so the replay runs at the keep itself).
    { const again = await standBrowserFaceAtomSeed(idbName, second.personaGroupId); expect(await keepBrowserVeilLift(idbName, second.personaGroupId, b.veil, again)).toEqual(b); }
    expect(await readBrowserVeilLift(idbName, second.personaGroupId)).toEqual(b);
    // A LOCKED FACE'S LINK READS FOR NO ONE.
    lockFaceCustody(idbName, first.personaGroupId);
    await expect(readBrowserVeilLift(idbName, first.personaGroupId)).rejects.toMatchObject({ reading: "face-locked" });
  });
});
