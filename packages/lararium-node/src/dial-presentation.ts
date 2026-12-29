/**
 * dial-presentation — what this vessel presents when it dials a hearth's pinned gate.
 *
 * The Nexus comes from the pin the pair index holds (its `nexus` is the hex of the AID's bytes). The admit comes from
 * the bundle this vessel TOOK for that Nexus (`admit-bundle`), read again at the Nexus's charter held here: the verdict
 * the dial presents is the held-root reader's own (`presentedAdmitReader`), never one this module spelled.
 *
 * WHICH FACE PRESENTS. The face `personaGroup` names, worn or lit beside the worn one, under its own kept admit, and no other: the face whose anchors name that
 * group (`loadIdentityAnchors`). Where this vessel holds that face's root it is the face's FOUNDER, and its leaf is that
 * face's own held Nexus key whose admitted key is the admit's nym (`readFounderFaceProof`, the lazy self-certificate). A
 * leaf of ANOTHER face that answers the nym refuses `leaf-other-face`: a grant for group A is never signed with face B's
 * root. Where it holds no root for the mounted face it is a JOINEE: it keeps no roster line, so its scope comes from the
 * certificate its join record keeps at the dialed Nexus, whose admitted key must be the admit's nym, and its proof is
 * read as the join left it (`readJoinedFaceProof`). Where no single face names the group (two do, or none) and this vessel
 * holds any face root, it presents nothing (`face-unworn`). Each absence is named: the pin, the kept admit, the charter, the
 * verdict, the leaf, the face's group, or the proof's own piece.
 *
 * The session table belongs to the dial and is handed in, as the mesh's opener requires. The fleet-edge arm and the
 * walker arm are not composed here: the card-alone and fleet shapes stay with the boot's own presentation owner.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/dial-presentation
 */
import { admittedKeyOf } from "@lararium/mesh/nexus-key-line";
import { heldNexusRoot } from "@lararium/mesh/held-nexus-root";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { nexusAidOfPin, type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { presentedAdmitReader } from "@lararium/mesh/face-gate-door";
import { readFaceScope, type FaceScope } from "@lararium/mesh/face-proof-subjects";
import { type JoinedFaceTarget } from "@lararium/mesh/session-face";
import { type PresentationArm } from "@lararium/mesh/gate-exchange-door";
import { readKeptAdmitsAt } from "./admit-bundle.js";
import { type AdmitBundle } from "@lararium/keyhive/nexus-papers";
import { charterHomeFor, readKeyLine } from "./carried-set.js";
import { readFaceJoinRecord } from "./fleet-join-custody.js";
import { ensureFounderCertificate, FounderCertificateRefused, type FounderCertificateDoors } from "./founder-self-certificate.js";
import type { WardCredential } from "./ward-credential.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { nodeFacePresentation, nodeFaceTarget, type NodeFacePresentation, type NodeFacePresentationRefusal } from "./node-face-presentation.js";
import { heldNexusLeaves, type NexusLeaf } from "./nexus-leaf.js";
import { loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import { readNexusDoc } from "./nexus-doc.js";

type FaceInputs = Pick<Parameters<typeof nodeFacePresentation>[0], "table" | "binding" | "profile">;

/** The doors this module reaches beyond the seal home; a vector replaces them, a vessel uses the defaults. */
export interface DialPresentationDoors {
  /** The face whose anchors name `personaGroup`, or null where none does. */
  readonly faceOfGroup?: (personaGroup: string) => Promise<number | null>;
  /** Does this vessel hold the root of face `face`? */
  readonly rootHeld?:    (face: number) => Promise<boolean>;
  /** Does this vessel hold the root of ANY face it anchors? */
  readonly anyRootHeld?: () => Promise<boolean>;
  /** The Nexus keys this vessel's held roots keep at `nexus`. */
  readonly leaves?:      (nexus: string) => Promise<readonly NexusLeaf[]>;
  /** Handed through to the founder's self-certificate. */
  readonly founder?:     FounderCertificateDoors;
}

/** The face whose anchors name `personaGroup`: the face this vessel wears. Two faces naming one group name none. */
export async function faceOfGroup(personaGroup: string): Promise<number | null> {
  const faces: number[] = [];
  for (const face of await listAnchoredPersonas()) {
    if ((await loadIdentityAnchors(face))?.personaGroupId === personaGroup) faces.push(face);
  }
  return faces.length === 1 ? faces[0]! : null;
}

const scopeOfCertificate = (certificate: unknown): FaceScope | null => {
  try {
    const read = readFaceScope((certificate as { scope?: unknown }).scope);
    return "read" in read ? read.read : null;
  } catch { return null; }
};

export async function composeDialPresentation(args: FaceInputs & DialFaceArgs): Promise<{ readonly presentation: NodeFacePresentation } | NodeFacePresentationRefusal> {
  return dialFaceAt(args, (scope, founder, admit, arm) => nodeFacePresentation({
    personaGroup: args.personaGroup!, scope, founder, table: args.table, binding: args.binding, profile: args.profile, admit, arm,
    ...(args.doors?.founder ? { doors: args.doors.founder } : {}),
  }));
}

/**
 * The face a session at `pin`'s Nexus would wear, described and not yet taken: the same reading the dial makes (the
 * kept admit, the charter's held root, the founder's leaf or the joinee's certificate), ending at the face and its
 * signer's mint (`nodeFaceTarget`) in place of an open. It writes nothing: the founder's certificate stands from the
 * dial's presentation. The session socket's door preflights through this.
 */
export async function composeFaceTarget(args: DialFaceArgs): Promise<{ readonly target: JoinedFaceTarget } | NodeFacePresentationRefusal> {
  return dialFaceAt(args, (scope, _founder, admit) => nodeFaceTarget({ personaGroup: args.personaGroup!, scope, admit }));
}

/**
 * THE TAKE CERTIFIES THE FOUNDER WHERE NO DIAL CARRIES IT. The founder's certificate at a new scope reads the root, a ward act
 * (seat-harness#/the-ward), so it issues only inside an act that carries a route: the boot dial, or a take's re-present. A
 * lararium that takes its own admit at its own Nexus dials no hearth there, so the take's route issues the certificate here,
 * through the same reading the dial makes (the kept admit, the charter's held root, the daemon mount's own leaf); the carriage
 * pull's presentation at that Nexus then reads it standing with no route. A joinee holds no root and certifies nothing
 * (`founder-absent`); a certificate already standing writes nothing; a founder refusal comes back by name.
 */
export async function certifyFounderAt(args: Omit<DialFaceArgs, "pin"> & { readonly nexus: string; readonly ward: WardCredential }): Promise<{ readonly state: "issued" | "standing" } | NodeFacePresentationRefusal> {
  return faceAtNexus(args.nexus, args, async (scope, founder) => {
    if (founder === null) return { refusal: "founder-absent", detail: "this vessel holds no root for the worn face: its root holder certifies it" };
    try {
      return await ensureFounderCertificate({ face: founder.face, personaGroup: args.personaGroup!, scope }, { ...(args.doors?.founder ?? {}), ward: args.ward });
    } catch (error) {
      if (error instanceof FounderCertificateRefused) return { refusal: error.refusal, detail: error.message };
      throw error;
    }
  });
}

interface DialFaceArgs {
  readonly sealHome:     string;
  readonly pin:          GateBundlePin;
  readonly personaGroup: string | null | undefined;
  readonly doors?:       DialPresentationDoors;
}

async function dialFaceAt<R>(args: DialFaceArgs,
  presentAt: (scope: FaceScope, founder: { readonly face: number } | null, admit: unknown, arm: PresentationArm) => Promise<R | NodeFacePresentationRefusal>,
): Promise<R | NodeFacePresentationRefusal> {
  const aid = nexusAidOfPin(args.pin);
  if (aid === null) return { refusal: "pin-nexus-unreadable" };
  return faceAtNexus(aid, args, presentAt);
}

async function faceAtNexus<R>(aid: string, args: Omit<DialFaceArgs, "pin">,
  presentAt: (scope: FaceScope, founder: { readonly face: number } | null, admit: unknown, arm: PresentationArm) => Promise<R | NodeFacePresentationRefusal>,
): Promise<R | NodeFacePresentationRefusal> {
  const doors = args.doors ?? {};
  if (!args.personaGroup) return { refusal: "face-group-absent" };
  const personaGroup = args.personaGroup;
  const keptHere = readKeptAdmitsAt(args.sealHome, aid);
  if (keptHere.length === 0) return { refusal: "admit-absent" };
  const home = charterHomeFor(args.sealHome, aid);
  const root = heldNexusRoot({ nexus: aid, charter: home ? readNexusDoc(home) : null, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) return { refusal: "charter-absent", detail: root.absent };
  const line = readKeyLine(args.sealHome, aid);
  // EACH FACE PRESENTS ITS OWN ADMIT: the kept one whose nym its key answers. Another face's admit here leaves it nothing to present.
  const admitOf = (key: string): AdmitBundle | undefined => keptHere.find((kept) => admittedKeyOf({ nexus: aid, key, carried: line }) === kept.admit.nym.toLowerCase());
  const answers = (key: string): boolean => admitOf(key) !== undefined;
  const present = async (scope: FaceScope, founder: { readonly face: number } | null): Promise<R | NodeFacePresentationRefusal> => {
    const { admit, lineage } = admitOf(scope.faceKey)!, read = await presentedAdmitReader(() => root).read({ admit, lineage });
    return "refusal" in read ? { refusal: "admit-unread", detail: read.refusal } : await presentAt(scope, founder, read, { kind: "admit", admit, lineage });
  };

  const worn = await (doors.faceOfGroup ?? faceOfGroup)(personaGroup);
  const rootHeld = doors.rootHeld ?? (async (face: number) => (await loadPersonaGroupRootVerifyingKey(face)) !== undefined);
  if (worn !== null && await rootHeld(worn)) {
    // THE FOUNDER: the mounted face's own leaf, and no other face's.
    const leaves = await (doors.leaves ?? heldNexusLeaves)(aid);
    try {
      const answering = leaves.filter((l) => answers(l.verifyingKey));
      const leaf = answering.find((l) => l.handleIndex === worn);
      if (leaf === undefined) return { refusal: answering.length > 0 ? "leaf-other-face" : "leaf-absent" };
      const scope = readFaceScope({ faceKey: leaf.verifyingKey, nexus: aid });
      if (!("read" in scope)) return { refusal: "leaf-absent", detail: scope.refusal };
      return await present(scope.read, { face: worn });
    } finally { for (const leaf of leaves) leaf.seed.fill(0); }
  }
  // NO SINGLE WORN FACE: two faces name the group, or none does. A vessel holding a face root here is no joinee of this
  // group; it presents nothing rather than fall to the joinee branch under a face it does not wear.
  if (worn === null && await (doors.anyRootHeld ?? (async () => {
    for (const face of await listAnchoredPersonas()) if (await rootHeld(face)) return true;
    return false;
  }))()) {
    return { refusal: "face-unworn", detail: "this vessel holds a face root, yet no single face it wears names the group" };
  }
  // THE JOINEE: no roster line, so its scope is the one its join record's certificate names at this Nexus.
  const record = await readFaceJoinRecord(personaGroup);
  if (record === null) return { refusal: "join-absent" };
  const scopes = new Map<string, FaceScope>();
  for (const certificate of record.certificates) {
    const scope = scopeOfCertificate(certificate);
    if (scope !== null && scope.nexus === aid && answers(scope.faceKey)) scopes.set(scope.faceKey, scope);
  }
  if (scopes.size !== 1) return { refusal: "leaf-absent", ...(scopes.size > 1 ? { detail: "two certificates at this Nexus answer the admit" } : {}) };
  return await present([...scopes.values()][0]!, null);
}
