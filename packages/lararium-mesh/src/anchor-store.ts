/**
 * anchor-store — the veiled-Handle's sentinel-anchor SHORE (platform-blind).
 *
 * A vessel binds to its veiled Handle through three sentinel ids the founding ceremony mints off
 * keyhive's CSPRNG — unreproducible from any seed. Those ids live OUTSIDE the wiped substrate so a
 * rebirth reforges the store while re-reading the SAME anchors, and the Handle survives the substrate.
 *
 * The core owns only the SHAPE + the roster contract; the platform supplies HOW it persists, and whether the
 * records rest sealed (a shore that seals them answers by promise, and refuses rather than answer for a record it
 * cannot open). The ids name which Handles one vessel wears, so a shore that can close them at rest does.
 *
 * PLURALITY PONO at the identity layer: a vessel that wears several personas anchors EACH to its OWN
 * veiled Handle (a distinct PersonaGroup + MeshCabal + agentId), so the store keys by handle-index. The
 * ROSTER reads the store's OWN keys — an explicit record the writer maintains, never a dir-scan pattern.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/anchor-store
 */

import type { DeviceDelegationTiddler } from "./device-delegation.js";

/** What every device of a face holds of the face's circle key: its public name, and the archive it closed on (base64), sealed under
 *  the key's own seed. The person's card grows that seed, so this opens beside the card alone. A backup carries it. */
export interface CircleFile { readonly key: string; readonly archive: string }

/** The anchors that bind a vessel to ONE veiled Handle: the PersonaGroup's id (a Keyhive group) and the MeshCabal
 *  sentinel's id, both public. */
export interface IdentityAnchors {
  readonly personaGroupId: string;
  readonly meshCabalDocIdHex: string;
  /** The persona-root DID this face signs as. PUBLIC (a verifying-key identifier, never a secret). */
  readonly signerDid?: string;
  /** The prefix of this face's persona-KEL — its continuity anchor, walkable from the shared board. PUBLIC. */
  readonly personaKelPrefix?: string;
  /** The SIGNED device→persona delegation edge this face founds or its admission carried. PUBLIC (a signed grant
   *  record, no secret). With the signer DID and the KEL prefix it completes the face's MOUNT ENTRY: every face, the
   *  founding face among them, lights from its own anchors (register-many), and its `hearthTrueName` names the
   *  Nexus the face binds. The boot re-verifies the edge's signature (the gate checks a signature, never a list).
   *  OPTIONAL in the shape; a face lacking it refuses to mount (`readFaceMount`). */
  readonly deviceEdge?: DeviceDelegationTiddler;
  /** The digest of the founding ask that minted this face. A re-seeded founding of the same ask re-enters the
   *  group's atom through it. PUBLIC (a hash, never a seed). OPTIONAL: a joinee holds none. */
  readonly foundingAskDigest?: string;
  /** The face's circle key, closed. SEALED under a seed no device holds. A device without it cuts no backup. */
  readonly circle?: CircleFile;
}

/**
 * How a runtime persists the veiled-Handle anchor SET — keyed by handle-index (one anchor set per
 * persona the vessel holds). `list` returns the roster from the store's OWN explicit record, never a
 * regex dir-scan. A joinee holds anchors at its admitted index with no matching root (listRoots()=[]).
 */
export interface AnchorStore {
  /** Read ONE persona's anchors back, or null when that index holds none. */
  load(handleIndex: number): IdentityAnchors | null | Promise<IdentityAnchors | null>;
  /** Write ONE persona's anchors, recording the index into the roster. */
  save(handleIndex: number, anchors: IdentityAnchors): void | Promise<void>;
  /** The anchored-persona roster — every handle-index this vessel anchors, ascending. */
  list(): number[] | Promise<number[]>;
}

/**
 * Validate an anchor shape read back from a store — every field a present hex string. Returns the
 * value branded as IdentityAnchors, or null when a field is absent/mistyped (a torn write reads null,
 * never a half-anchor the Handle would trust).
 */
export function readIdentityAnchors(parsed: Partial<IdentityAnchors> | null | undefined): IdentityAnchors | null {
  if (
    parsed &&
    typeof parsed.personaGroupId === "string" &&
    typeof parsed.meshCabalDocIdHex === "string" &&
    !("veilTag" in parsed) &&
    // The wear-reboot mount material is optional (old anchors, joinees, and h0 hold none), but a PRESENT
    // one must be well-shaped — a torn signerDid/prefix (non-string) or a device edge that is not a record
    // reads the WHOLE anchor as null, so the re-pin never hands verifyDeviceDelegation a half-grant.
    (parsed.signerDid === undefined || typeof parsed.signerDid === "string") &&
    (parsed.personaKelPrefix === undefined || typeof parsed.personaKelPrefix === "string") &&
    (parsed.deviceEdge === undefined || (typeof parsed.deviceEdge === "object" && parsed.deviceEdge !== null)) &&
    (parsed.foundingAskDigest === undefined || typeof parsed.foundingAskDigest === "string") &&
    (parsed.circle === undefined || (typeof parsed.circle?.key === "string" && typeof parsed.circle.archive === "string"))
  ) {
    return parsed as IdentityAnchors;
  }
  return null;
}
