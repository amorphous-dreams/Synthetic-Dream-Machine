/** fleet-join.fixture — the root holder's half of a fleet join, for every browser suite that lands an answer. All keys synthetic. */
import { admitCarriageCommit } from "@lararium/mesh/carriage-registry";
import { custodyRootDoor, deriveGateBundle, sovereignGateRoot, sovereignRoute, type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { faceKeyGrantImage, fleetJoinAnswerImage, sealAddressSecret, type FleetJoinRequest } from "@lararium/mesh/fleet-join";
import { type VesselFaceKey } from "@lararium/mesh/face-proof-subjects";
import { certificateImage } from "../../lararium-mesh/src/face-proof-subjects.js";
import { signHex, type Chain, type Pair } from "../../lararium-mesh/tests/face-proof-fixture.js";

// `as never` crosses one brand read from mesh's source and its build: the same bytes under two type identities.
const SALT = "5a".repeat(32);
export const ADDRESS_SECRET = new Uint8Array(32).fill(0x6d);
export const pinAt = (nexus: string, tag = 5): GateBundlePin => {
  const bundle = deriveGateBundle(sovereignGateRoot(custodyRootDoor({ derive: () => new Uint8Array(32).fill(tag) })), new TextEncoder().encode(nexus), sovereignRoute("/ws"));
  try { return bundle.pin; } finally { bundle.drop(); }
};

/** The root's signed answer to `request`, whole with the hearth's dial, for the face `face` at its own Nexus. */
export async function answerTo(s: { group: string; root: Pair; face: Chain }, request: FleetJoinRequest, secret: Uint8Array = ADDRESS_SECRET) {
  const { group, root, face } = s, { nexus } = face.scope;
  const carriage = { gatePin: pinAt(nexus), canon: { "lar:///ha.ka.ba/bags/lararium": "automerge:canon-lares" } };
  const body = {
    nonce: request.nonce, atomKey: request.atomKey, personaGroup: group,
    edge: { kind: "device-admit", personaGroupId: group, deviceEdge: "synthetic", hearthTrueName: nexus, personaKelPrefix: "persona-of-the-fixture" },
    carriage,
    reach: { syncUrl: "ws://hearth.synthetic:7777/ws", islandKind: "anchor", islandScope: nexus },
    // The dial the answer carries: the hearth's charter, the face's admit committing to this carriage, its floor pins.
    charter: "the hearth's charter",
    admit: { admit: { nym: face.scope.faceKey, action: "admit", parents: [], sealEpochCid: "epoch", carriageCommit: admitCarriageCommit({ carriage, salt: SALT }) }, lineage: [], salt: SALT },
    floorPins: [],
    secret: sealAddressSecret({ secret, request }),
  };
  const key = request.requests[0]!.vesselFaceKey as VesselFaceKey;
  const certificates = [{ scope: face.scope, vesselFaceKey: key, signature: await signHex(certificateImage(face.scope, key as never), face.face) }];
  const grants = [{ personaGroup: group, scope: face.scope, signature: await signHex(faceKeyGrantImage(group, face.scope as never), root) }];
  return { kind: "fleet-join-answer", ...body, certificates, grants, signature: await signHex(fleetJoinAnswerImage(body as never), root) };
}
