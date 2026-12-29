/** A device with no root asks for a pass to another person's Nexus, and the root's vessel answers only by a person's own route. */
import { afterEach, expect, test } from "vitest";
import { join } from "node:path";
import * as ed from "@noble/ed25519";
import { admitCarriageCommit, signCarriageContract, signCarriageQuorum, type AdmitOpening } from "@lararium/mesh/carriage-registry";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { hex } from "@lararium/mesh/crypto";
import { NOWHERE_ABROAD, facesAbroad, sayAskAbroad, sayWayAbroad } from "@lararium/mesh/face-abroad";
import { custodyRootDoor, deriveGateBundle, sovereignGateRoot, sovereignRoute } from "@lararium/mesh/gate-bundle-door";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import type { FaceScope } from "@lararium/mesh/face-proof-subjects";
import { SessionTable, sessionBinding } from "@lararium/mesh/session-contract";
import type { AbroadPorts } from "@lararium/keyhive/face-abroad-seats";
import { heldCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { readKeptAdmitBundle } from "../src/admit-bundle.js";
import { composeDialPresentation } from "../src/dial-presentation.js";
import { storeFaceProofKey } from "../src/face-key-custody.js";
import { keepFaceJoinRecord } from "../src/fleet-join-custody.js";
import { persistIdentityAnchors } from "../src/identity-anchors.js";
import { writeNexusDoc } from "../src/nexus-doc.js";
import { answerPassesAbroad, asksWaiting, holdPassAbroad, waitingLine } from "../src/pass-abroad.js";
import { fixtureWard, seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";
import { landTestRoot } from "./support/test-face-root.js";

const GROUP = "0xb7f1c2a9d4e60381", PHONE = "d4".repeat(32), STRANGER = "e5".repeat(32), SALT = "5a".repeat(32), FACE = new Uint8Array(32).fill(9);
const KAHU = [1, 2].map((n) => new Uint8Array(32).fill(n));
const pubOf = async (seed: Uint8Array): Promise<string> => hex(await ed.getPublicKeyAsync(seed)), signerOf = (seed: Uint8Array) => async (bytes: Uint8Array): Promise<string> => hex(await ed.signAsync(bytes, seed));
let custody: SeatedScratchCustody | null = null;
afterEach(async () => { await custody?.drop(); custody = null; });

/** One scratch custody plays both vessels: it holds the face's root and its key at the Nexus, and the join record a rootless device keeps. */
async function stand() {
  custody = await seatScratchCustody("pass-abroad");
  const sealHome = join(custody.root, "seal"), keys = await Promise.all(KAHU.map(pubOf));
  const charter = heldCharter({ keys, threshold: 2 }).doc({ labels: ["one", "two"] }), nexus = nexusAidOf(charter)!, faceKey = await pubOf(FACE);
  writeNexusDoc(sealHome, charter);
  const { verifyingKey } = await landTestRoot(0, fixtureWard()), rootKey = verifyingKey.toLowerCase().replace(/^0x/, "");
  await storeFaceProofKey({ faceKey, nexus } as FaceScope, FACE, 0);
  await persistIdentityAnchors({ personaGroupId: GROUP, meshCabalDocIdHex: "cd".repeat(16) }, 0);
  await keepFaceJoinRecord({ personaGroup: GROUP, rootKey, certificates: [], grants: [] });
  const gate = deriveGateBundle(sovereignGateRoot(custodyRootDoor({ derive: () => new Uint8Array(32).fill(7) })), new TextEncoder().encode(nexus), sovereignRoute("/ws")), { pin } = gate;
  gate.drop();
  const opening: AdmitOpening = { carriage: { gatePin: pin, canon: {} }, salt: SALT }, epoch = charter.sealEpochCid!;
  const consent = await signCarriageContract(faceKey, epoch, signerOf(FACE));
  const admit = await signCarriageQuorum({ nym: faceKey, action: "admit", parents: [], sealEpochCid: epoch, carriageCommit: admitCarriageCommit(opening) }, await Promise.all(KAHU.map(async (s) => ({ signer: await pubOf(s), sign: signerOf(s) }))), consent);
  const doc = emptyLarDoc() as LarDoc, seated = new Set([PHONE]);
  sayWayAbroad(doc, nexus, { consent: JSON.stringify({ nym: faceKey, sealEpochCid: epoch, contractSig: consent.sig }), admit: JSON.stringify({ aid: nexus, gatePubKey: pin.signingKey, admit, lineage: [], opening }) });
  const ports = (device: string): AbroadPorts => ({ nexus, device, mine: async () => seated, stand: async () => null,
    record: { read: () => facesAbroad(doc).get(nexus) ?? NOWHERE_ABROAD, say: async (write) => { write(doc); } } });
  const presents = () => composeDialPresentation({ sealHome, pin, personaGroup: GROUP, doors: { rootHeld: async () => false }, table: new SessionTable("a-dial"), binding: sessionBinding("socket"), profile: "face" });
  return { sealHome, nexus, faceKey, doc, seated, ports, presents, holds: () => holdPassAbroad(sealHome, 0, GROUP, ports(PHONE)) };
}

test("a device asks once, a person's route answers, and the device then presents the face at that gate by itself", async () => {
  const at = await stand(), way = () => facesAbroad(at.doc);
  await at.holds();
  const asked = JSON.stringify(way().get(at.nexus)!.asks.get(PHONE));
  await at.holds();
  expect(asked).toContain(at.faceKey);
  expect(JSON.stringify(way().get(at.nexus)!.asks.get(PHONE)), "a second look asks nothing new").toBe(asked);
  expect(asksWaiting(way(), PHONE)).toEqual([at.nexus]);
  expect(waitingLine(at.nexus)).toContain("lares edge devices pass=true");
  expect(readKeptAdmitBundle(at.sealHome, at.nexus), "no pass, so no admit kept").toBeNull();
  expect(await at.presents()).toMatchObject({ refusal: "admit-absent" });

  await expect(answerPassesAbroad(0, GROUP, at.ports("laptop"), undefined)).rejects.toThrow(/^ward-needs-fresh-unlock/);
  await expect(answerPassesAbroad(0, GROUP, at.ports("laptop"), fixtureWard("another passphrase"))).rejects.toThrow();
  expect(asksWaiting(way(), PHONE), "neither answered").toEqual([at.nexus]);

  expect(await answerPassesAbroad(0, GROUP, at.ports("laptop"), fixtureWard())).toBe(1);
  expect(asksWaiting(way(), PHONE)).toEqual([]);
  expect(await answerPassesAbroad(0, GROUP, at.ports("laptop"), undefined), "nobody waits, so nothing asks for a route").toBe(0);
  await at.holds(); await at.holds();
  const presented = await at.presents();
  expect("presentation" in presented ? presented.presentation.certificate.scope : presented).toEqual({ faceKey: at.faceKey, nexus: at.nexus });
});

test("a device the circle seats no longer gets no pass, and a torn ask stops nobody else", async () => {
  const at = await stand();
  await at.holds();
  sayAskAbroad(at.doc, at.nexus, STRANGER, { torn: true });
  at.seated.clear();
  expect(await answerPassesAbroad(0, GROUP, at.ports("laptop"), fixtureWard())).toBe(0);
  at.seated.add(PHONE).add(STRANGER);
  expect(await answerPassesAbroad(0, GROUP, at.ports("laptop"), fixtureWard())).toBe(1);
  expect([...facesAbroad(at.doc).get(at.nexus)!.passes.keys()]).toEqual([PHONE]);
});
