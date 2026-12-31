/**
 * A landing carries another joined face beside the one a vessel wears.
 */
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

/** A face standing in the bootstrap reads as its plane-entry membership entry; no entry pins one face as worn. */
const membershipOf = (group: string): string => `lar:///ha.ka.ba/bags/persona/membership/${group}`;
const seam = vi.hoisted(() => ({ bootstrapPath: "", writes: [] as string[], gateless: false, startedOn: null as string | null, standing: [] as Array<{ personaGroupId: string; personaKelPrefix: string }> }));

const HOUSEHOLD = vi.hoisted(() => ({ aid: "nexus-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", admit: { nym: "d" }, lineage: [], opening: { carriage: { gatePin: "pin", canon: {} }, salt: "s" } }));
vi.mock("../src/face-household-admit.js", () => ({ ensureFaceHouseholdLeaf: async () => ({ seed: new Uint8Array(32) }), ensureFaceHouseholdAdmit: async () => HOUSEHOLD }));
vi.mock("../src/admit-bundle.js", () => ({ takeAdmitBundle: async () => { seam.writes.push("bundle"); } }));
vi.mock("../src/hearth-sovereign-pin.js", () => ({ stoodFloorPins: () => [] }));
vi.mock("../src/nexus-doc.js", () => ({ nexusCharterDocPath: () => seam.bootstrapPath, parseNexusDoc: () => ({}) }));
vi.mock("../src/fs-atomic.js", () => ({ atomicWriteFileSync: () => { seam.writes.push("floor-pins"); } }));
vi.mock("../src/vessel-paths.js", () => ({ larBootstrapPath: () => seam.bootstrapPath, larSealHome: () => `${seam.bootstrapPath}.seal` }));
vi.mock("../src/carried-set.js", () => ({ importCarriedCharter: () => { seam.writes.push("charter"); }, readCarriedCharters: () => new Map(), primaryNexusAid: () => null }));
vi.mock("../src/identity-anchors.js", () => ({ listFaceOrdinals: () => seam.standing.map((_, index) => index), listAnchoredPersonas: async () => seam.standing.map((_, index) => index), loadIdentityAnchors: async (index = 0) => seam.standing[index] ?? null }));
vi.mock("../src/face-key-custody.js", () => ({ nodeFaceKeyCustody: {}, nodeVesselFaceKeyCustody: {} }));
vi.mock("../src/node-vessel-identity.js", () => ({ vesselFloorKeyDoor: async () => ({}) }));
vi.mock("../src/face-provisional.js", () => ({ FaceProvisional: class extends Error {}, refuseWhileProvisional: async () => {} }));
vi.mock("../src/commands/device-admit.js", () => ({ runDeviceAdmit: async () => ({}) }));
vi.mock("../src/commands/init.js", () => ({ runInit: async (o: { archiveBytes?: Uint8Array }) => { seam.writes.push("init"); seam.startedOn = o.archiveBytes ? new TextDecoder().decode(o.archiveBytes) : null; } }));
vi.mock("../src/fleet-join-custody.js", () => ({
  readPendingFleetJoin: async () => ({ offer: {}, request: {}, sealSecret: "00".repeat(32), archive: "kept-archive" }),
  readFaceJoinRecord: async () => null,
  readFaceAddressSecret: async () => null,
  landFaceAddressSecret: async () => { seam.writes.push("secret"); },
  keepFaceJoinRecord: async () => { seam.writes.push("record"); },
  clearPendingFleetJoin: async () => { seam.writes.push("clear"); return true; },
}));
vi.mock("@noble/ed25519", () => ({}));
// The landing opens the archive that waited with the join (`openJoiningHive`) and starts the hive on it.
vi.mock("@lararium/keyhive", () => ({ carriedAdmitOfFleetJoin: () => ({ kind: "device-admit", personaKelPrefix: "persona-one-card" }), openJoiningHive: (_seed: Uint8Array, archive: string) => new TextEncoder().encode(`opened:${archive}`) }));
// The veil-lift link a landing keeps (node-veil-lift), signed over the atom the join minted.
vi.mock("../src/node-veil-lift.js", () => ({ keepNodeVeilLift: async () => { seam.writes.push("veil-lift"); } }));
vi.mock("../src/face-atom-store.js", () => ({ standFaceAtom: async () => new Uint8Array(32) }));
// The suite's mesh primitives, built ONCE and shared by every mesh module mock below (each module carries its own names).
const meshStubs = vi.hoisted(() => {
  let made: Promise<Record<string, unknown>> | undefined;
  return (): Promise<Record<string, unknown>> => (made ??= (async () => {
    const { composerOverStubs } = await import("./fixtures/fleet-join-composer-seam.js");
    const stubs: Record<string, unknown> = {
      faceAtomKeyFromSeed: () => ({ key: "c".repeat(64) }),
      // The own-property door, as `stored-value.ts` spells it: the bootstrap read asks it by name.
      ownEntry: (map: Record<string, unknown> | null | undefined, key: string) => (map && key !== "__proto__" && Object.hasOwn(map, key) ? map[key] : undefined),
      gateBundleDigest: (pin: unknown) => JSON.stringify(pin),
      admitGatePinDigest: () => "a".repeat(64),
      nexusAidOf: () => "nexus-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      heldNexusRoot: () => ({ nexus: "nexus-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }),
      makeMultiSigQuorumVerifier: () => ({}),
      verifySignedAdmitBundle: async () => ({ carriage: {} }),
      readGateBundlePin: () => ({ refusal: "pin-malformed" }),
      readFleetJoinOffer: () => ({ personaGroup: "group-two", rootKey: "root" }),
      readFleetJoinRequest: () => ({ nonce: "n" }),
      readFleetJoinAnswer: () => ({ answer: seam.gateless ? {
        // A root holder that stood no gate (a browser, a phone): the answer carries no hearth's dial.
        personaGroup: "group-two", certificates: [], grants: [], edge: { hearthTrueName: "" }, carriage: null,
        reach: { syncUrl: null }, charter: null, admit: null, floorPins: [],
      } : {
        personaGroup: "group-two", certificates: [], grants: [], edge: { hearthTrueName: "nexus-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }, carriage: { gatePin: { signingKey: "k" }, canon: {} },
        reach: { syncUrl: null }, charter: "charter", admit: { admit: { nym: "d" }, lineage: [], salt: "s" }, floorPins: [],
      }, addressSecret: new Uint8Array(32) }),
    };
    return { ...stubs, ...composerOverStubs(stubs) };
  })());
});
vi.mock("@lararium/mesh/face-atom", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["faceAtomKeyFromSeed"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/stored-value", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["ownEntry"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/gate-bundle-door", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["gateBundleDigest","readGateBundlePin"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/admit-gate-pin", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["admitGatePinDigest"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/nexus-seal-seed", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["nexusAidOf"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/held-nexus-root", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["heldNexusRoot","verifySignedAdmitBundle"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/kapae-antigen", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["makeMultiSigQuorumVerifier"].map((key) => [key, all[key]])) }; });
vi.mock("@lararium/mesh/fleet-join", async (real) => { const all = await meshStubs(); return { ...(await real<Record<string, unknown>>()), ...Object.fromEntries(["readFleetJoinOffer","readFleetJoinRequest","readFleetJoinAnswer","FleetJoinRootRefused","fleetJoinHearthOf","composeFleetJoinOffer","composeFleetJoinAnswer"].map((key) => [key, all[key]])) }; });

import { runFleetJoinLand } from "../src/commands/fleet-join.js";
import { encodeSocialBootstrap } from "../src/social-bootstrap.js";

const bootstrapNaming = (group: string | null) => writeFileSync(seam.bootstrapPath, encodeSocialBootstrap(group === null ? {} : { [membershipOf(group)]: { text: group } } as never));

describe("a landing keeps the face a joined vessel wears", () => {
  beforeEach(() => {
    seam.writes = []; seam.gateless = false; seam.standing = [];
    seam.bootstrapPath = join(tmpdir(), `lar-fleet-join-land-face-${process.pid}.json`);
  });
  afterAll(() => { rmSync(seam.bootstrapPath, { force: true }); rmSync(`${seam.bootstrapPath}.seal`, { recursive: true, force: true }); });

  test("CONTROL: a bare place lands the face", async () => {
    bootstrapNaming(null);
    await runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } });
    expect(seam.writes).toEqual(["charter", "bundle", "floor-pins", "secret", "record", "veil-lift", "init", "clear"]);
    // The hive starts on the archive that made the request's card: another archive holds other prekeys and opens no seat.
    expect(seam.startedOn).toBe("opened:kept-archive");
  });

  test("CONTROL: the same face lands again", async () => {
    bootstrapNaming("group-two");
    await runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } });
    expect(seam.writes).toContain("init");
  });

  test("LAND_KEEPS_THE_WORN_FACE: another face's answer lands beside the worn face", async () => {
    bootstrapNaming("group-zero");
    await runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } });
    expect(seam.writes).toEqual(["charter", "bundle", "floor-pins", "secret", "record", "veil-lift", "init", "clear"]);
  });

  test("RED: an answer from a root holder that stood no gate lands the face with no charter, admit or floor pin", async () => {
    bootstrapNaming(null);
    seam.gateless = true;
    await runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } });
    expect(seam.writes).toEqual(["secret", "record", "veil-lift", "init", "clear"]);
  });

  test("RED: a face founded here from the same card refuses the join by name and writes nothing; CONTROL: another card's face lets it land", async () => {
    bootstrapNaming(null);
    seam.standing = [{ personaGroupId: "group-zero", personaKelPrefix: "persona-other-card" }, { personaGroupId: "group-alone", personaKelPrefix: "persona-one-card" }];
    await expect(runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } })).rejects.toMatchObject({ refusal: "face-founded-here", message: expect.stringContaining("stay safe") });
    expect(seam.writes).toEqual([]);
    seam.standing = seam.standing.slice(0, 1);
    await runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } });
    expect(seam.writes).toContain("init");
  });

  test("a torn bootstrap refuses bootstrap-torn and writes nothing", async () => {
    writeFileSync(seam.bootstrapPath, "{not json");
    await expect(runFleetJoinLand({ repo: {} as never, answer: { personaGroup: "group-two" } })).rejects.toMatchObject({ refusal: "bootstrap-torn" });
    expect(seam.writes).toEqual([]);
  });
});
