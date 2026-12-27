/**
 * browser-persona-vault.test.ts — the browser persona multitude over REAL IndexedDB + WebCrypto.
 *
 * PLURALITY PONO at the identity layer: a human wears a SET of personas, so the browser vault holds a SET
 * of PersonaGroup-roots keyed by handle-index, WEARS one at a time, and MAY switch. These tests stand the
 * browser adapter (makeBrowserIdbPersonaVault) against the SAME mesh core the node fs vault rides, over the
 * origin's real IDB and WebCrypto — no mock, no fake-indexeddb.
 *
 * The load-bearing claims:
 *   · a multitude of two DISTINCT roots persists + rosters over IDB, and wearing gates on custody-by-type;
 *   · the founding mints a DISTINCT persona-root as the edge SIGNER (signerDid != deviceDid) — the
 *     self-sign floor is gone, replaced by the two-key atom (device inits keyhive; persona-root signs the edge);
 *   · a fresh browser founds ONE persona (not the self-signed floor), and the worn root selects which
 *     binding feeds the worker;
 *   · a joinee (no root) reads its persona through the anchor, never a root it lacks.
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { bindSyntheticBrowserCustodySlot, FIXTURE_WARD } from "./browser-custody-fixture.js";
import { describe, test, expect, afterEach } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { runFoundingCeremony } from "@lararium/keyhive";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import {
  generateOrLoadBrowserVesselIdentity, loadBrowserPersonaRootSeed,
  wearBrowserPersona, loadBrowserActivePersona, listBrowserPersonaRoots,
  browserPersonaRootExists, browserJoineePersonaIndex,
  makeBrowserIdbPersonaVault, keepBrowserFaceMount, wearFaceOfVessel,
} from "../src/browser-vessel-identity.js";
import { landTestBrowserRoot } from "./support/test-face-root.js";
import type { IdentityAnchors } from "@lararium/mesh/anchor-store";
import type { DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import type { LarDid } from "@lararium/mesh/lar-did";
import { readFaceMount } from "@lararium/mesh/persona-vault";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

let created = 0;
const freshIdb = (): string => `lares:test-persona:${Date.now()}:${created++}`;
const opened = new Set<string>();
function idb(name?: string): string { const n = name ?? freshIdb(); opened.add(n); return n; }

function deleteIdb(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

afterEach(async () => {
  for (const n of opened) await deleteIdb(n);
  opened.clear();
});

describe("the browser persona multitude over IndexedDB", () => {
  test("one root per face — the founding handle mints under the face the vessel wears; a second handle names no face and refuses", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    const h0 = await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    expect(h0.created).toBe(true);
    await expect(landTestBrowserRoot(name, 1)).rejects.toMatchObject({ reading: "face-names-a-handle" });
    expect(await listBrowserPersonaRoots(name)).toEqual([0]);
    expect(await browserPersonaRootExists(name, 0)).toBe(true);
    expect(await browserPersonaRootExists(name, 1)).toBe(false);
  });

  test("generate-or-load is idempotent per index — a re-mint LOADS, never a fresh key", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    const first  = await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    await bindSyntheticBrowserCustodySlot(name);
    const second = await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.verifyingKey).toBe(first.verifyingKey);
    expect(await listBrowserPersonaRoots(name)).toEqual([0]);   // one mint → one roster mark, no dup
  });

  test("wears the face's root — the selector moves, the root never does", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    await wearBrowserPersona(name, 0);
    expect(await loadBrowserActivePersona(name)).toBe(0);
    await expect(wearBrowserPersona(name, 1), "a second handle names no face").rejects.toThrow();
    expect(await listBrowserPersonaRoots(name)).toEqual([0]);
  });

  test("custody-by-type — wearing a persona whose root this vessel does NOT hold REFUSES", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    await expect(wearBrowserPersona(name, 5)).rejects.toThrow(/cannot wear persona h5|no persona-root/);
    expect(await loadBrowserActivePersona(name)).toBe(0);   // the refusal moved nothing: the one root held is still the face worn
  });

  test("the seed loads only where a root is HELD; an unheld index throws", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    const seed = await loadBrowserPersonaRootSeed(name, 0, FIXTURE_WARD);
    expect(seed).toBeInstanceOf(Uint8Array);
    expect(seed.length).toBe(32);
    await expect(loadBrowserPersonaRootSeed(name, 9, FIXTURE_WARD)).rejects.toMatchObject({ reading: "face-names-a-handle" });
  });
});

describe("the True Name Model — the founding mints a DISTINCT persona-root as the edge signer", () => {
  let repo: Repo | null = null;
  afterEach(async () => { await repo?.shutdown(); repo = null; });

  test("a fresh browser founds ONE persona — signerDid is the ROOT, never the device (no self-sign floor)", async () => {
    const name = idb();
    repo = openRepo({ backend: new MemoryBackend() });

    // The exact subsequence open-browser-vessel runs on FOUND: the face atom inits Keyhive; a distinct
    // persona-root signs the edge; the vessel wears the founded root.
    const device = await generateOrLoadBrowserVesselIdentity(name, "Test Operator");
    await bindSyntheticBrowserCustodySlot(name);
    const root = await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    const signerSeed = await loadBrowserPersonaRootSeed(name, 0, FIXTURE_WARD);
    await wearBrowserPersona(name, 0);

    const f = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)),
      repo,
      placeVerifyingKey: device.verifyingKey,
      vesselDisplayName: "Test Operator",
      binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) },
      hearthTrueName: "",
      nexusPubkey: device.verifyingKey,
    });

    // signerDid = "0x" + <signer verifying-key hex>. The persona-root SIGNS, so it is the root's DID —
    // DISTINCT from the device DID. The self-signed floor (signerDid == deviceDid) is gone.
    expect(f.signerDid).toBe(`0x${root.verifyingKey}`);
    expect(f.signerDid).not.toBe(`0x${device.verifyingKey}`);
    expect(f.founderEdge.personaRootDid).toBe(f.signerDid);      // the edge chains to the root
    // The delegate is the face's atom: a random key under the face, never the device key.
    expect(f.founderEdge.deviceDid).not.toBe(`0x${device.verifyingKey}`);
    expect(f.founderEdge.deviceDid).toBe(faceAtomKeyFromSeed(f.atomSeed, f.personaGroupId).did);

    // A fresh browser founds ONE persona, worn.
    expect(await listBrowserPersonaRoots(name)).toEqual([0]);
    expect(await loadBrowserActivePersona(name)).toBe(0);
  });

  test("the worn root selects which binding feeds the worker — found h0; a second root refuses", async () => {
    const name = idb();
    repo = openRepo({ backend: new MemoryBackend() });

    const device = await generateOrLoadBrowserVesselIdentity(name, "Op");
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    const signer0 = await loadBrowserPersonaRootSeed(name, 0, FIXTURE_WARD);
    await wearBrowserPersona(name, 0);
    await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...(await memorySecretHome(repo)),
      repo, placeVerifyingKey: device.verifyingKey,
      vesselDisplayName: "Op", binding: { mode: "self-stood", signerSeed: signer0, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: device.verifyingKey,
    });

    // ONE ROOT PER FACE: a second root names a second face, which founds through its own founding; the worn root stays h0.
    await expect(landTestBrowserRoot(name, 1, FIXTURE_WARD)).rejects.toMatchObject({ reading: "face-names-a-handle" });
    expect(await browserJoineePersonaIndex(name)).toBe(0);
    expect(await loadBrowserActivePersona(name)).toBe(0);
    expect(await listBrowserPersonaRoots(name)).toEqual([0]);
  });
});

describe("the joinee-wear path — a joinee reads its persona through the anchor, never a root", () => {
  test("no root held → listRoots is empty; the joinee index reads the worn face's ANCHOR", async () => {
    const name = idb();
    wearFaceOfVessel(name, "aa11");
    const vault = await makeBrowserIdbPersonaVault(name);
    // A joinee's vault holds NO root (root-on-founder).
    expect(await vault.listRoots()).toEqual([]);
    expect(await browserJoineePersonaIndex(name)).toBeUndefined();   // neither founder nor admitted yet

    // The admit lands the joined face's mount entry, keyed by its PersonaGroup — public doc-ids, no secret.
    const anchors: IdentityAnchors = { personaGroupId: "aa11", meshCabalDocIdHex: "bb22" };
    await keepBrowserFaceMount(name, anchors);
    // The joinee reads "which persona am I" from the anchor — a root it never held. The worn face stands at ordinal 0.
    expect(await browserJoineePersonaIndex(name)).toBe(0);
    expect((await makeBrowserIdbPersonaVault(name)).anchors.load(0)).toEqual(anchors);
    expect(await listBrowserPersonaRoots(name)).toEqual([]);   // still no root — custody-by-type intact
  });

  test("each face keeps its own mount entry: a fresh vault reads the entry of the face it wears, and a second face's entry leaves the first standing", async () => {
    const name = idb();
    await keepBrowserFaceMount(name, { personaGroupId: "d1", meshCabalDocIdHex: "d2" });
    await keepBrowserFaceMount(name, { personaGroupId: "e1", meshCabalDocIdHex: "e2" });
    wearFaceOfVessel(name, "d1");
    expect((await (await makeBrowserIdbPersonaVault(name)).anchors.load(0))?.meshCabalDocIdHex).toBe("d2");
    wearFaceOfVessel(name, "e1");
    expect((await (await makeBrowserIdbPersonaVault(name)).anchors.load(0))?.meshCabalDocIdHex).toBe("e2");
    // CONTROL: a face with no entry reads none, and no ordinal past 0 names a face.
    wearFaceOfVessel(name, "f1");
    const bare = await makeBrowserIdbPersonaVault(name);
    expect(bare.anchors.load(0)).toBeNull();
    expect(bare.anchors.list()).toEqual([]);
  });

  test("a founded face's mount entry lights it on the next boot (ceremony-e2e K2: the founding wrote none, so h0 refused to mount)", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    await wearBrowserPersona(name, 0);
    const edge: DeviceDelegationTiddler = { kind: "device-delegation", personaRootDid: "0xdid0" as LarDid, deviceDid: "0xbb22" as LarDid, deviceVerifyingKey: "cc".repeat(32), hearthTrueName: "", boundEpoch: "1", signature: "dd".repeat(64), atomSignature: "ee".repeat(64) };
    const worn = (await import("../src/browser-vessel-identity.js")).faceOfVessel(name);
    expect(worn, "the fixture wears a face").not.toBeNull();
    await keepBrowserFaceMount(name, { personaGroupId: worn!, meshCabalDocIdHex: "bb0", signerDid: "0xdid0", personaKelPrefix: "EKEL0", deviceEdge: edge });
    const mounted = await readFaceMount(await makeBrowserIdbPersonaVault(name), undefined, { refuse: "throw" });
    expect(mounted?.personaGroupId).toBe(worn);
    expect(mounted?.signerDid).toBe("0xdid0");
  });
});

/**
 * THE FACE MOUNT, BROWSER SIDE. The reading is mesh's, over the `PersonaVault` both vessel classes implement — so this
 * suite proves the browser adapter answers the node's question identically: every face, the founding face among them,
 * lights from its own mount entry (pin step 6).
 */
describe("the face mount over the browser IDB vault", () => {
  const edgeFor = (rootDid: string): DeviceDelegationTiddler => ({
    kind: "device-delegation",
    personaRootDid: rootDid as LarDid,
    deviceDid: "0xbb22" as LarDid,
    deviceVerifyingKey: "cc".repeat(32),
    hearthTrueName: "",
    boundEpoch: "1",
    signature: "dd".repeat(64),
    atomSignature: "ee".repeat(64),
  });
  const anchorsFor = (n: number, withMount: boolean): IdentityAnchors => ({
    personaGroupId: `aa${n}`, meshCabalDocIdHex: `bb${n}`,
    // A full mount entry names the face's public signer, KEL prefix and device edge; this file stands the browser twin
    // of lararium-node's multi-persona fixture.
  ...(withMount ? { signerDid: `0xdid${n}`, personaKelPrefix: `EKEL${n}`, deviceEdge: edgeFor(`0xdid${n}`), veilTag: `veil-h${n}` } : {}),
  });

  test("RED before the burn: the FOUNDING face lights from its OWN entry", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    await landTestBrowserRoot(name, 0, FIXTURE_WARD);
    const vault = await makeBrowserIdbPersonaVault(name);

    vault.anchors.save(0, anchorsFor(0, true));
    await wearBrowserPersona(name, 0);
    const mounted = await readFaceMount(vault);
    expect(mounted?.handleIndex).toBe(0);
    expect(mounted?.personaGroupId).toBe("aa0");
    expect(mounted?.signerDid).toBe("0xdid0");
  });
});
