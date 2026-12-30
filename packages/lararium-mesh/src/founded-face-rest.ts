/**
 * founded-face-rest — WHAT A FACE'S FOUNDING LEAVES AT REST, in one order for every vessel.
 *
 * The ceremony (`foundTheFace`) answers a face; its vessel then keeps the face's atom beside the veil's link to it, its address
 * secret, its sealed anchor and its mount entry. Each boot after lights the face from these. A vessel brings the ports, and this
 * module holds the order and what each record says.
 *
 *   · THE ADDRESS SECRET COMES OFF THE CARD: the private name the card grows, so every device the card founds this face on computes
 *     one address for each layer. A restore hands in the name its bundle carried. Null rests none, for a bundle that carries none.
 *   · THE MOUNT ENTRY RESTS LAST. A founding that stops before it stands leaves no entry a boot could light half a face from.
 *
 * Pure: the ports hold every read and write. The caller zero-fills the atom seed it handed in.
 */
import type { DeviceDelegationTiddler } from "./device-delegation.js";
import { hexToBytes } from "./crypto.js";
import { mintFaceAnchor, type FaceAnchor } from "./face-anchor.js";
import type { FaceFromCard } from "./face-card.js";
import type { FaceMount } from "./persona-vault.js";

/** What the ceremony answered, as far as rest reads it. */
export interface FoundedFace {
  readonly personaGroupId: string;
  readonly personaKelPrefix: string;
  readonly meshCabalDocIdHex: string;
  readonly signerDid: string;
  readonly founderEdge: DeviceDelegationTiddler;
  readonly atomSeed: Uint8Array;
}

/** Where one vessel keeps each record. */
export interface FoundedFacePorts {
  /** Keep the atom's seed under the group it founded, and the link the atom signs from this vessel's veil to the face. */
  readonly keepAtom: (group: string, atomSeed: Uint8Array) => Promise<void>;
  /** Keep the 32-byte address secret. This module zero-fills its own copy after. */
  readonly keepAddressSecret: (group: string, secret: Uint8Array) => Promise<void>;
  readonly keepAnchor: (anchor: FaceAnchor) => Promise<void>;
  readonly keepMount: (mount: Omit<FaceMount, "handleIndex">) => Promise<void>;
}

/** Lay a founded face to rest on this vessel. `privateName` names the face's stores (`face-card`). */
export async function restFoundedFace(face: FoundedFace, privateName: FaceFromCard["name"] | null, ports: FoundedFacePorts): Promise<void> {
  const { personaGroupId, personaKelPrefix, meshCabalDocIdHex, signerDid, founderEdge } = face;
  await ports.keepAtom(personaGroupId, face.atomSeed);
  if (privateName !== null) {
    const secret = hexToBytes(privateName.replace(/^0x/, ""));
    if (secret.length !== 32) throw new Error("founded-face-rest: the private name holds no 32 bytes");
    try { await ports.keepAddressSecret(personaGroupId, secret); } finally { secret.fill(0); }
  }
  await ports.keepAnchor(mintFaceAnchor({ personaGroup: personaGroupId, personaKelPrefix, personaRootDid: founderEdge.personaRootDid, edge: founderEdge, leaseEpoch: 0 }));
  await ports.keepMount({ personaGroupId, meshCabalDocIdHex, signerDid, personaKelPrefix, deviceEdge: founderEdge });
}
