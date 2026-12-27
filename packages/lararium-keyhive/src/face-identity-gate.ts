/**
 * face-identity-gate — the identity checks a face clears before its daemon island answers for it.
 *
 * A face's keys live in its hive, at the vessel. This gate holds no key and starts no provider: it reads the hive's public
 * id and the face's pins, and it either clears whole or refuses by name. The gate never softens: a face with no pins has
 * no caps to gate (the floor answers), and a face holding some pins and not others reads torn.
 *
 *   Gate A            the hive that answers for this face carries the face's own atom key
 *   the Binding Gate  the signed device edge verifies against the persona-KEL head under the pinned prefix, at the lease
 *                     epoch the sealed anchor admits, for a device its fleet has not set aside, and it names this atom
 *   the sealed anchor the pins belong to THIS device's face
 *
 * Boot proves identity only. Membership of a cabal or a Nexus reads at access, never here.
 */
import { checkFacePins, leaseEpochUnderAnchor, type FaceAnchor } from "@lararium/mesh/face-anchor";
import { verifyEdgeAgainstPersonaKel, type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { type EdgeStanding } from "@lararium/mesh/edge-kapae";

export interface FaceIdentityInput {
  /** The public id of the hive that answers for this face (`HiveDoor.id`). */
  readonly hiveId: string;
  /** The face atom's public key. */
  readonly faceVerifyingKey?: string;
  readonly personaGroupId?: string;
  readonly faceAnchor?: FaceAnchor | null;
  readonly signerDid?: string;
  /** The persona-KEL pin and the local replica's chain the gate walks. */
  readonly personaKel?: { readonly prefix: string; readonly chain: readonly PersonaKelEvent[] };
  readonly deviceEdge?: DeviceDelegationTiddler;
  /** The face's verified signed lease epoch, read locally; absent, a persona-bound stand refuses. */
  readonly expectedEpoch?: number;
  /** The dyad's reading over this device's own edge, off the vessel's fold of its fleet board. */
  readonly dyad?: EdgeStanding;
}

/** No face stands: nothing to gate, and the floor answers. */
export class FacelessIdentityRefused extends Error {
  override readonly name = "FacelessIdentityRefused";
  constructor() { super("[face-gate] waking-floor: lightAFace before asking for a face's identity"); }
}

/** Clear the face's identity whole, or throw the refusal by name. Answers what the KEL walk could not read, or null. */
export async function standFaceIdentity(input: FaceIdentityInput): Promise<{ readonly unreadable: string | null }> {
  const facePins = [input.personaGroupId, input.signerDid, input.personaKel, input.deviceEdge];
  const facesHeld = facePins.filter((p) => p !== undefined).length;
  if (facesHeld === 0 && !input.faceVerifyingKey) throw new FacelessIdentityRefused();
  if (facesHeld > 0 && !input.faceAnchor) throw new Error("[face-gate] Face anchor: anchor-missing; re-found the face");
  if (facesHeld !== facePins.length || !input.faceVerifyingKey) throw new Error("[face-gate] the face this vessel pins reads TORN — re-found the face");

  // Gate A binds the hive to the selected atom, never the public place key.
  if (!input.hiveId.toLowerCase().endsWith(input.faceVerifyingKey.toLowerCase())) {
    throw new Error(`[face-gate] Gate A: identity drift — hive=${input.hiveId.slice(0, 18)}… does not match atom=${input.faceVerifyingKey.slice(0, 16)}…`);
  }
  // THE BINDING GATE, on the persona-KEL pin (the continuity anchor): the op-key rotates beneath a fixed prefix, so
  // continuity rides the log. It refuses a chain whose genesis prefix mismatches the pin, an unreachable or below-quorum
  // head, and an edge that does not chain to the head.
  const { prefix, chain } = input.personaKel!;
  if (chain.length === 0 || chain[0]!.prefix !== prefix) {
    throw new Error(`[face-gate] Binding Gate: persona-KEL pin/chain mismatch — the local chain does not head the pinned identifier ${prefix.slice(0, 20)}…`);
  }
  if (input.expectedEpoch === undefined) throw new Error("[face-gate] Binding Gate: current lease frontier unavailable — refusing persona-bound boot");
  const anchorEpoch = leaseEpochUnderAnchor(input.faceAnchor!, input.expectedEpoch);
  const binding = await verifyEdgeAgainstPersonaKel(input.deviceEdge!, chain, { expectedEpoch: anchorEpoch.epoch });
  // Events that do not verify move nothing at the gate; the stand says so.
  const unreadable = binding.unreadable ?? null;
  if (unreadable) console.warn(`[face-gate] Binding Gate: ${unreadable}`);
  if (!binding.ok) throw new Error(`[face-gate] Binding Gate: device-delegation edge failed verification against the persona-KEL head op-key. ${binding.reason ?? ""}`);
  // THE DYAD'S SHADOW (kapae#/reach): no seat, no bind.
  if (input.dyad === "unknown") throw new Error("[face-gate] Binding Gate: no qualifying signed edge frontier — refusing persona-bound boot");
  if (input.dyad === "aside") {
    throw new Error(
      "[face-gate] Binding Gate: this device stands SET ASIDE from its fleet — a shadow stands over its own device edge, " +
      "so its delegation binds nothing. The fleet root lifts it (`lares edge un-kapae device=<key>`), and the device then takes a fresh seat.",
    );
  }
  // The edge delegates to THIS face's key: a valid edge for another vessel carries no authority here.
  if (input.deviceEdge!.deviceVerifyingKey !== input.faceVerifyingKey) {
    throw new Error(`[face-gate] Binding Gate: edge delegates to ${input.deviceEdge!.deviceVerifyingKey.slice(0, 16)}…, not this face ${input.faceVerifyingKey.slice(0, 16)}…`);
  }
  // THE SEALED ANCHOR decides which face this reads as: a coherent bundle of another face's pins stops here, by name.
  const pins = checkFacePins(input.faceAnchor!, {
    personaGroup: input.personaGroupId,
    personaKelPrefix: input.personaKel?.prefix,
    personaRootDid: input.deviceEdge?.personaRootDid,
    edge: input.deviceEdge,
  });
  if (!pins.ok) throw new Error(`[face-gate] Face anchor: ${pins.refusal}; re-found the face`);
  return { unreadable };
}
