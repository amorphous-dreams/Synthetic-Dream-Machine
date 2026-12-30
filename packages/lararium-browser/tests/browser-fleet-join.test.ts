/**
 * browser-fleet-join — the fleet-join door's joining half in a real browser origin: real IndexedDB, real WebCrypto.
 *
 *   B0  two faces' joins pend apart; one leaves by name with its face locked, and all its request minted goes. A tree that holds
 *       more refuses whole, and a face that already stands keeps its tree
 *   B1  the browser reads an offer, mints its own face-scoped key per scope, and requests; the request reads back
 *       against the offer, and the same offer again answers the request already kept
 *   B3  an answer whose pin a carrier moved refuses `answer-admit-other-commit` and lands nothing. The good answer lands, and again:
 *       the admit carries the signed pin, canon and reach, the address secret and the record rest here, and the join stays landed
 *       until it ends, then refuses `join-absent`; a standing secret under other bytes refuses untouched. What waits reads with the
 *       face locked at each step, and the kept answer hands its admit back under the face's own key alone
 *   B4  the custody door signs only under the key its record holds
 *   B6  a second face's root landing under a group this browser joined refuses `record-other`, and writes nothing
 *   B7  two requests at once keep one pending join: the other answers it, or refuses `join-pending`
 */
import { bindFirstFaceSlot, faceTreeIdOf, lockFaceCustody, unlockFaceCustody, writeFaceRecord } from "../src/browser-face-custody.js";
import { describe, expect, test } from "vitest";
import { seatWardWorkerSpawn } from "../src/testing.js";
import {
  fleetJoinOffer,
  readFleetJoinRequest,
  type FleetJoinOffer,
  type FleetJoinRequest,
} from "@lararium/mesh/fleet-join";
import { carriedAdmitOfFleetJoin } from "@lararium/keyhive";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { DOMAIN_ROOT } from "@lararium/mesh/domains";
import { vesselFaceTagFields, vesselFaceTagHolds } from "@lararium/mesh/vessel-face-tag";
import { generateOrLoadBrowserVesselIdentity, openVesselIdb, idbGet, idbKeys, idbPut, FLEET_JOIN_STORE } from "../src/browser-vessel-identity.js";
import { readKeystoreRecord } from "../src/browser-custody.js";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import {
  browserFleetJoinAbandon, browserFleetJoinKept, browserFleetJoinLand, browserFleetJoinsWaiting, browserFleetJoinRequest, browserVesselFaceKeyCustody,
} from "../src/browser-fleet-join.js";
import { chain, pair } from "../../lararium-mesh/tests/face-proof-fixture.js";
import { ADDRESS_SECRET as SECRET, answerTo, pinAt } from "./fleet-join.fixture.js";
import { browserVesselFaceTagDoor, readBrowserFaceAtom } from "../src/browser-face-atom.js";
import { placeSeed } from "./browser-place-seed.fixture.js";
import { runWardAct } from "../src/ward-core.js";

/** The ward worker run in-process, and the route the synthetic custody slot opens: a re-read of a standing ward key signs its pop here. */
const spawn = () => ({
  postMessage(_m: unknown, transfer: Transferable[]) { const port = transfer[0] as MessagePort; port.onmessage = async (m) => { port.postMessage(await runWardAct(m.data)); }; },
  terminate() {},
});
seatWardWorkerSpawn(spawn);
/** A re-request of a face whose ward key already stood signs its pop through the ward under this route. */
const FIXTURE_WARD = { route: async () => "browser fixture custody slot" };
const FIXTURE_SLOT = { kind: "passphrase", passphrase: "browser fixture custody slot" } as const;
/** The tag reads apart from the pop: these reads compare tags alone, so the pop's signer answers nothing. */
const NO_POP = async (): Promise<string> => "";
import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
import type { VesselFaceKey } from "@lararium/mesh/face-proof-subjects";

const GROUP = "0xb7f1c2a9d4e60381";
const HEARTH_NEXUS = "nexus-hearth.synthetic";
const PIN = pinAt(HEARTH_NEXUS);
let seq = 0;

async function stage(): Promise<{ idbName: string; group: string; offer: FleetJoinOffer; root: Awaited<ReturnType<typeof pair>>; face: Awaited<ReturnType<typeof chain>> }> {
  const idbName = `lares:fleet-join-${Date.now()}-${seq++}`;
  await generateOrLoadBrowserVesselIdentity(idbName);
  // Each joinee face's own tree binds before the join's first secret.
  await bindSyntheticBrowserCustodySlot(idbName, GROUP, "0xb7f1c2a9d4e60382");
  const root = await pair("browser fleet root");
  const face = await chain("browser fleet face", HEARTH_NEXUS);
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  return { idbName, group: GROUP, root, face, offer: fleetJoinOffer({ personaGroup: GROUP, rootKey: root.key, nonce, scopes: [face.scope] }) };
}

const pendingOf = (idbName: string) => readKeystoreRecord(idbName, `fleet-join-pending/${GROUP}`);

describe("the browser's fleet join", () => {
  test("B0 — two faces' joins stand pending at once; anyone abandons one by name with its face locked, and every secret its request minted leaves with it", async () => {
    const s = await stage();
    const GROUP_B = "0xb7f1c2a9d4e60382";
    const offerB = fleetJoinOffer({ personaGroup: GROUP_B, rootKey: s.root.key, nonce: "cd".repeat(32), scopes: [s.face.scope] });
    const rests = async () => { const db = await openVesselIdb(s.idbName); try { return (await idbKeys(db, "keystore")).sort(); } finally { db.close(); } };
    await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    const treeB = (await faceTreeIdOf(s.idbName, GROUP_B))!;
    const mine = (r: string) => r.includes(treeB) || r.includes(GROUP_B);
    const others = (await rests()).filter((r) => !mine(r));
    await browserFleetJoinRequest({ offer: offerB, idbName: s.idbName, ward: FIXTURE_WARD });
    lockFaceCustody(s.idbName, GROUP_B);
    expect(await browserFleetJoinAbandon(s.idbName, GROUP_B)).toBe(true);
    expect(await rests(), "A's records and the place's stand; nothing of B's rests").toEqual(others);
    expect(await browserFleetJoinsWaiting(s.idbName)).toEqual([{ face: GROUP, waitsOn: "answer" }]);
    expect(await browserFleetJoinAbandon(s.idbName, GROUP_B), "nothing waits to abandon").toBe(false);

    // WHAT ELSE STANDS UNDER A FACE STAYS: a record no join mints refuses the leaving whole.
    await writeFaceRecord(s.idbName, GROUP, "ember/kept-words", new Uint8Array(4));
    const before = await rests();
    await expect(browserFleetJoinAbandon(s.idbName, GROUP)).rejects.toThrow(/face-holds-more/);
    expect(await rests()).toEqual(before);
    // A FACE THIS BROWSER ALREADY STANDS keeps its tree: only the renewed join leaves.
    expect(await browserFleetJoinAbandon(s.idbName, GROUP, { stands: true })).toBe(true);
    expect(await rests()).toEqual(before.filter((r) => !r.endsWith("/fleet-join-pending")));
  });

  test("B1 — the browser mints its own face-scoped key and requests; the same offer again answers the kept request", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: JSON.parse(JSON.stringify(s.offer)), idbName: s.idbName, ward: FIXTURE_WARD });
    expect(request.requests.map((q) => q.scope)).toEqual([s.face.scope]);
    expect(request.requests[0]!.vesselFaceKey).not.toBe(request.atomKey);
    expect(await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD })).toEqual(request);
    const other = fleetJoinOffer({ ...s.offer, nonce: "ef".repeat(32) });
    await expect(browserFleetJoinRequest({ offer: other, idbName: s.idbName, ward: FIXTURE_WARD })).rejects.toThrow(/join-pending/);
  });

  test("RED: the browser's request carries its own vessel's tag for this face, read through the shared reader; another face and another browser vessel tag apart", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    expect(vesselFaceTagHolds(GROUP, request.atomKey, request)).toBe(true);
    expect(readFleetJoinRequest(JSON.parse(JSON.stringify(request)), s.offer, [s.offer.rootKey])).toEqual(request);
    const door = browserVesselFaceTagDoor(s.idbName, FIXTURE_WARD);
    expect((await door(GROUP, request.atomKey)).vesselTag).toBe(request.vesselTag);
    await bindFirstFaceSlot(s.idbName, "0xc3c3c3c3c3c3c3c3", { kind: "passphrase", passphrase: "another face's route" });
    expect((await door("0xc3c3c3c3c3c3c3c3", request.atomKey)).vesselTag).not.toBe(request.vesselTag);
    const other = await stage();
    expect((await browserVesselFaceTagDoor(other.idbName, FIXTURE_WARD)(GROUP, request.atomKey)).vesselTag).not.toBe(request.vesselTag);
  });

  test("RED: the browser's tag secret rests random in its face's own record, so a thief holding the place seed computes no face's tag", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    // The place seed's HKDF child under the tag secret's old name: what a stolen keystore record would compute.
    const seed = await placeSeed(s.idbName);
    const ikm = await crypto.subtle.importKey("raw", new Uint8Array(seed), "HKDF", false, ["deriveBits"]);
    const child = new Uint8Array(await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(`${DOMAIN_ROOT}/vessel-face-tag-secret`) }, ikm, 256));
    seed.fill(0);
    expect((await vesselFaceTagFields(child, GROUP, request.atomKey, request.wardKey, NO_POP)).vesselTag).not.toBe(request.vesselTag);
    // The face's own record holds the 32 random bytes the tag stands on; a re-join on the face presents them again.
    const record = await readKeystoreRecord(s.idbName, `vessel-face-tag/${GROUP}`);
    expect(record instanceof Uint8Array && record.length === 32).toBe(true);
    expect((await vesselFaceTagFields(record as Uint8Array, GROUP, request.atomKey, request.wardKey, NO_POP)).vesselTag).toBe(request.vesselTag);
    await browserFleetJoinAbandon(s.idbName, GROUP, { stands: true });
    const again = await browserFleetJoinRequest({ offer: fleetJoinOffer({ ...s.offer, nonce: "9a".repeat(32) }), idbName: s.idbName, ward: FIXTURE_WARD });
    expect(again.vesselTag).toBe(request.vesselTag);
    expect(again.requests[0]!.vesselFaceKey, "the key an ended join left at rest answers the next request").toBe(request.requests[0]!.vesselFaceKey);
    // CONTROL: another face's record stands apart and tags apart.
    const otherGroup = "0xb7f1c2a9d4e60383";
    await bindFirstFaceSlot(s.idbName, otherGroup, { kind: "passphrase", passphrase: "another face's route" });
    const otherFace = await browserFleetJoinRequest({ offer: fleetJoinOffer({ ...s.offer, personaGroup: otherGroup, nonce: "9b".repeat(32) }), idbName: s.idbName, ward: FIXTURE_WARD });
    expect(otherFace.vesselTag).not.toBe(request.vesselTag);
    expect(await readKeystoreRecord(s.idbName, `vessel-face-tag/${otherGroup}`)).not.toEqual(record);
  });

  test("the selected face atom signs its fleet request; the place key and another face fail the request reader", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    const atom = await readBrowserFaceAtom(s.idbName, GROUP);
    const placeKey = placeSignerFromSeed(await placeSeed(s.idbName)).key;
    expect(request.atomKey).toBe(atom?.key);
    expect(request.atomKey).not.toBe(placeKey);
    expect(readFleetJoinRequest(request, s.offer, [s.offer.rootKey])).not.toHaveProperty("refusal");
    expect(readFleetJoinRequest({ ...request, atomKey: placeKey }, s.offer, [s.offer.rootKey])).toHaveProperty("refusal");
    const otherGroup = "0xb7f1c2a9d4e60382";
    const otherOffer = fleetJoinOffer({ ...s.offer, personaGroup: otherGroup, nonce: "ab".repeat(32) });
    const otherRequest = await browserFleetJoinRequest({ offer: otherOffer, idbName: s.idbName, ward: FIXTURE_WARD });
    expect(otherRequest.atomKey).not.toBe(request.atomKey);
    expect(readFleetJoinRequest({ ...request, atomKey: otherRequest.atomKey }, s.offer, [s.offer.rootKey])).toHaveProperty("refusal");
  });

  test("B3 — a moved pin refuses and lands nothing; the good answer lands, keeps, and ends", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    const good = await answerTo(s, request);
    await expect(browserFleetJoinLand({ answer: { ...good, carriage: { ...good.carriage, gatePin: pinAt(HEARTH_NEXUS, 6) } }, idbName: s.idbName }))
      .rejects.toThrow(/answer-admit-other-commit/);
    expect(await pendingOf(s.idbName)).not.toHaveProperty("landed");
    const bare = await openVesselIdb(s.idbName);
    try {
      expect(await readKeystoreRecord(s.idbName, `face-address-secret/${GROUP}`)).toBeUndefined();
      expect(await idbGet(bare, FLEET_JOIN_STORE, `record:${GROUP}`)).toBeUndefined();
    } finally { bare.close(); }
    const waitsLocked = async () => { lockFaceCustody(s.idbName, GROUP); return browserFleetJoinsWaiting(s.idbName); };
    expect(await browserFleetJoinKept(s.idbName, GROUP), "no answer landed yet").toBeNull();
    expect(await waitsLocked()).toEqual([{ face: GROUP, waitsOn: "answer" }]);
    await unlockFaceCustody(s.idbName, GROUP, [FIXTURE_SLOT]);
    const { admit, answer } = await browserFleetJoinLand({ answer: JSON.parse(JSON.stringify(good)), idbName: s.idbName });
    expect(admit).toMatchObject({ hearthGatePubKey: PIN.signingKey, hearthGatePin: PIN, syncUrl: "ws://hearth.synthetic:7777/ws", hearthIslandKind: "anchor" });
    expect(answer.certificates[0]!.vesselFaceKey).toBe(request.requests[0]!.vesselFaceKey);
    expect(await waitsLocked()).toEqual([{ face: GROUP, waitsOn: "boot" }]);
    await expect(browserFleetJoinKept(s.idbName, GROUP), "the kept answer rests under the face's own key").rejects.toThrow(/face-locked/);
    await unlockFaceCustody(s.idbName, GROUP, [FIXTURE_SLOT]);
    // A boot that never came up retries from the kept answer, or from the same paste.
    expect(await browserFleetJoinKept(s.idbName, GROUP)).toEqual(admit);
    await browserFleetJoinLand({ answer: good, idbName: s.idbName });
    // An answer sealing another secret for the same face refuses, and the landed secret stands.
    await expect(browserFleetJoinLand({ answer: await answerTo(s, request, new Uint8Array(32).fill(9)), idbName: s.idbName }))
      .rejects.toThrow(/secret-other/);
    const db = await openVesselIdb(s.idbName);
    try {
      expect(Array.from((await readKeystoreRecord(s.idbName, `face-address-secret/${GROUP}`)) as Uint8Array)).toEqual(Array.from(SECRET));
      expect(await idbGet(db, FLEET_JOIN_STORE, `record:${GROUP}`)).toMatchObject({ personaGroup: GROUP, rootKey: s.root.key });
    } finally { db.close(); }
    await browserFleetJoinAbandon(s.idbName, GROUP, { stands: true });
    await expect(browserFleetJoinLand({ answer: good, idbName: s.idbName })).rejects.toThrow(/join-absent/);
  });

  test("B4 — the custody door signs only under the key its record holds", async () => {
    const s = await stage();
    const request = await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD });
    const custody = browserVesselFaceKeyCustody(s.idbName, GROUP);
    const image = new TextEncoder().encode("synthetic image");
    expect(await custody.signAsVesselFace(s.face.scope, request.requests[0]!.vesselFaceKey, image)).toHaveLength(64);
    await expect(custody.signAsVesselFace(s.face.scope, request.atomKey as VesselFaceKey, image)).rejects.toThrow(/face-key-other/);
    await expect(custody.signAsVesselFace({ ...s.face.scope, nexus: "nexus-other.synthetic" } as never, request.atomKey as VesselFaceKey, image)).rejects.toThrow(/face-key-absent/);
  });

  test("B6 — another root's landing under a group this browser joined refuses record-other and writes nothing", async () => {
    const s = await stage();
    await browserFleetJoinLand({ answer: await answerTo(s, await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD })), idbName: s.idbName });
    await browserFleetJoinAbandon(s.idbName, GROUP, { stands: true });
    // A second root claims the same group; its offer reaches this same browser.
    const other = { ...s, root: await pair("browser fleet other root") };
    const nonce = "ab".repeat(32);
    const offer = fleetJoinOffer({ personaGroup: GROUP, rootKey: other.root.key, nonce, scopes: [s.face.scope] });
    const request = await browserFleetJoinRequest({ offer, idbName: s.idbName, ward: FIXTURE_WARD });
    await expect(browserFleetJoinLand({ answer: await answerTo(other, request), idbName: s.idbName })).rejects.toThrow(/record-other/);
    const db = await openVesselIdb(s.idbName);
    try {
      expect(await idbGet(db, FLEET_JOIN_STORE, `record:${GROUP}`)).toMatchObject({ rootKey: s.root.key });
      expect(Array.from((await readKeystoreRecord(s.idbName, `face-address-secret/${GROUP}`)) as Uint8Array)).toEqual(Array.from(SECRET));
    } finally { db.close(); }
    expect(await pendingOf(s.idbName)).not.toHaveProperty("landed");
  });

  test("B8 RED — a face this browser founded from the same card refuses the join at its offer and at its answer, and nothing of the join rests", async () => {
    const s = await stage(), ALONE = "0xb7f1c2a9d4e60383";
    const stands = async (face: Record<string, string> | null): Promise<void> => { const db = await openVesselIdb(s.idbName); try { await idbPut(db, "bootstrap", "social-bootstrap", face === null ? {} : { personaGroupId: ALONE, ...face }); } finally { db.close(); } };
    await stands({ signerDid: didFromVerifyingKey(s.root.key) });
    await expect(browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD })).rejects.toThrow(/face-founded-here.*stay safe/);
    expect(await pendingOf(s.idbName)).toBeUndefined();
    await stands({ signerDid: didFromVerifyingKey((await pair("another card")).key) });   // CONTROL: another card's face stands in nobody's way
    const answer = await answerTo(s, await browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD }));
    // The face's key turned since: its root differs, and its log's prefix still names it.
    const { personaKelPrefix } = carriedAdmitOfFleetJoin(answer as never) as { personaKelPrefix: string };
    await stands({ personaKelPrefix });
    await expect(browserFleetJoinLand({ answer, idbName: s.idbName })).rejects.toThrow(/face-founded-here/);
    expect(await readKeystoreRecord(s.idbName, `face-address-secret/${GROUP}`)).toBeUndefined();
    await stands(null);
    await browserFleetJoinLand({ answer, idbName: s.idbName });
    expect(await pendingOf(s.idbName)).toHaveProperty("landed");
  });

  test("B7 — two requests at once keep one pending join", async () => {
    const s = await stage();
    const both = await Promise.allSettled([
      browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD }),
      browserFleetJoinRequest({ offer: s.offer, idbName: s.idbName, ward: FIXTURE_WARD }),
    ]);
    const kept = (await pendingOf(s.idbName)) as { request: FleetJoinRequest };
    for (const r of both) {
      if (r.status === "fulfilled") expect(r.value.sealKey).toBe(kept.request.sealKey);
      else expect(String(r.reason)).toMatch(/join-pending/);
    }
    expect(both.some((r) => r.status === "fulfilled" && r.value.sealKey === kept.request.sealKey)).toBe(true);
  });
});
