/**
 * browser-face-presentation — what this browser presents at a gate: the face a fleet join seated here, or nothing
 * but the floor.
 *
 * THE FLOOR FIRST (operator ruling 2026-10-16: browser devices stand at the floor). A browser device begins as an anon
 * capability stack, and the person decides which faces to join to it. A device holding no joined face presents nothing at a
 * gate: it reads the Nexus's floor off the hearth's porch (`browser-floor-read`), which answers by a name the reader brings
 * and needs no proof, so no faceless key mints and no pointer is signed over a floor.
 *
 * A JOINED FACE. `composeBrowserFacePresentation` reads what the fleet-join door left in this browser's store, the
 * way the node's joinee does (`lararium-node` `dial-presentation`, the joinee branch): the face's record (the root
 * holder's certificates and grants, `record:<group>`), the dial the root-signed answer carried (the hearth's charter
 * and the face's own admit at the hearth's Nexus, `dial:<group>`), and the face-scoped key the request minted into
 * this browser's own custody record. The admit reads at the root the KEPT charter seats (`presentedAdmitReader`), never
 * at one the gate or a URL names; the session opens on the mesh's one door (`openJoinedFaceSession`). Each absence is
 * named: the pin's Nexus, the face's group, the join, the dial, the charter, the admit's verdict, the scope, the grant,
 * the key, or the session's own refusal.
 *
 * WHICH FACE. The one face this vessel's boot stands on (the bootstrap's PersonaGroup, which the fleet-join admit
 * seated). A session wears the face and the vessel wears none (stable-founding-road, "A SESSION wears the face"): a
 * per-tab face and the recorded switch act wait on ONE FACE, and this module wires neither.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-presentation
 */
import * as ed25519 from "@noble/ed25519";
import { admittedKeyOf } from "@lararium/mesh/nexus-key-line";
import { checkVesselChain, foldWithdrawals } from "@lararium/mesh/face-authority-door";
import { faceKeyGrantRevision, readFaceKeyGrant } from "@lararium/mesh/fleet-join";
import { heldNexusRoot } from "@lararium/mesh/held-nexus-root";
import { hex } from "@lararium/mesh/crypto";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { nexusAidOfPin, type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { openJoinedFaceSession } from "@lararium/mesh/session-face";
import { parseNexusDoc } from "@lararium/mesh/nexus-doc-text";
import { presentedAdmitReader } from "@lararium/mesh/face-gate-door";
import { sessionBinding, SessionTable, type SessionBinding } from "@lararium/mesh/session-contract";
import { type FacePresentation } from "@lararium/mesh/lar-ws-client-adapter";
import { type FaceScope } from "@lararium/mesh/face-proof-subjects";
import { browserVesselFaceKeyCustody, dialRecord, faceKeyRecord, type KeptFleetJoinDial } from "./browser-fleet-join.js";
import { FaceCustodyRefused } from "./browser-face-custody.js";
import { FLEET_JOIN_STORE, idbGet, openVesselIdb } from "./browser-vessel-identity.js";
import { BrowserCustodyRefused, readKeystoreRecord } from "./browser-custody.js";

/** Why no face presentation stands, by name. */
export interface BrowserFacePresentationRefusal { readonly refusal: string; readonly detail?: string }

interface KeptFaceRecord { readonly personaGroup: string; readonly rootKey: string; readonly certificates: readonly unknown[]; readonly grants: readonly unknown[] }

const scopeOf = (value: unknown): FaceScope | null => {
  try {
    const at = (value as { scope?: { faceKey?: unknown; nexus?: unknown } }).scope;
    return typeof at?.faceKey === "string" && typeof at.nexus === "string" ? { faceKey: at.faceKey, nexus: at.nexus } as FaceScope : null;
  } catch { return null; }
};

/**
 * The face presentation this browser makes at `pin`'s Nexus, for the face `personaGroup` names: its own certificate
 * from the join, a session on the handed table, the admit as its arm, and the face's withdrawal memory.
 */
export async function composeBrowserFacePresentation(args: {
  readonly idbName:      string;
  readonly pin:          GateBundlePin;
  readonly personaGroup: string | null | undefined;
  /** The dial's own session table; one per dial where none is handed. */
  readonly table?:       SessionTable;
  readonly binding?:     SessionBinding;
  readonly profile?:     unknown;
}): Promise<{ readonly presentation: FacePresentation } | BrowserFacePresentationRefusal> {
  const aid = nexusAidOfPin(args.pin);
  if (aid === null) return { refusal: "pin-nexus-unreadable" };
  if (!args.personaGroup) return { refusal: "face-group-absent", detail: "this vessel stands at the floor: no face is joined to it" };
  const group = args.personaGroup;
  const db = await openVesselIdb(args.idbName);
  let record: KeptFaceRecord | undefined;
  let dial: KeptFleetJoinDial | undefined;
  try {
    record = await idbGet<KeptFaceRecord>(db, FLEET_JOIN_STORE, `record:${group}`);
    dial = await idbGet<KeptFleetJoinDial>(db, FLEET_JOIN_STORE, dialRecord(group));
  } finally { db.close(); }
  if (record === undefined) return { refusal: "join-absent", detail: "no fleet join of this face landed in this browser" };
  if (dial === undefined) return { refusal: "dial-absent", detail: "the join landed before its dial was kept; land a fresh fleet-join answer" };

  // THE ROOT the admit reads at: the charter the root-signed answer carried, kept here, never one the gate names.
  const charter = typeof dial.charter === "string" ? parseNexusDoc(dial.charter) : null;
  const charterAid = nexusAidOf(charter);
  if (charter === null || charterAid === null) return { refusal: "charter-unread" };
  if (charterAid !== aid) return { refusal: "charter-other-nexus", detail: "the kept charter names another Nexus than the pin" };
  const root = heldNexusRoot({ nexus: aid, charter, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) return { refusal: "charter-absent", detail: root.absent };
  const arm = { kind: "admit", admit: dial.admit.admit, lineage: dial.admit.lineage } as const;
  const admit = await presentedAdmitReader(() => root).read({ admit: arm.admit, lineage: arm.lineage });
  if ("refusal" in admit) return { refusal: "admit-unread", detail: admit.refusal };

  // THE SCOPE: the certificate the join issued at this Nexus over the key the admit names. A browser holds no
  // hand-over line of its own, so the admitted key answers itself.
  const nym = String(dial.admit.admit.nym).toLowerCase();
  const scopes = new Map<string, { scope: FaceScope; certificate: unknown }>();
  for (const certificate of record.certificates) {
    const scope = scopeOf(certificate);
    if (scope !== null && scope.nexus === aid && admittedKeyOf({ nexus: aid, key: scope.faceKey, carried: [] }) === nym) scopes.set(scope.faceKey, { scope, certificate });
  }
  if (scopes.size !== 1) return { refusal: "scope-absent", ...(scopes.size > 1 ? { detail: "two certificates at this Nexus answer the admit" } : {}) };
  const [{ scope, certificate }] = [...scopes.values()] as [{ scope: FaceScope; certificate: unknown }];
  const grant = record.grants.map((g) => readFaceKeyGrant(g, record!.rootKey))
    .find((g) => g !== null && g.scope.faceKey === scope.faceKey && g.scope.nexus === scope.nexus) ?? null;
  if (grant === null) return { refusal: "grant-absent" };

  // THIS BROWSER'S OWN KEY for the scope, named from its custody record and never from the certificate.
  let secret: unknown;
  try { secret = await readKeystoreRecord(args.idbName, faceKeyRecord(group, scope)); }
  catch (error) {
    if (error instanceof BrowserCustodyRefused && error.reading === "sealed-locked") return { refusal: "custody-locked" };
    if (error instanceof FaceCustodyRefused && error.reading === "face-locked") return { refusal: "custody-locked" };
    throw error;
  }
  if (!(secret instanceof Uint8Array) || secret.length !== 32) return { refusal: "vessel-face-key-absent" };
  const held = Uint8Array.from(secret);
  let vesselFaceKey: string;
  try { vesselFaceKey = hex(await ed25519.getPublicKeyAsync(held)); } finally { held.fill(0); }

  const fold = foldWithdrawals(scope);
  if (!("memory" in fold)) return { refusal: "history-unfolded", detail: fold.refusal };
  const opened = await openJoinedFaceSession({
    table: args.table ?? new SessionTable(`browser-dial-${crypto.randomUUID()}`),
    binding: args.binding ?? sessionBinding("socket"),
    profile: args.profile ?? "face",
    admitted: scope, certificate, memory: fold.memory, vesselFaceKey, admit,
    grant: { personaGroup: grant.personaGroup, faceKey: grant.scope.faceKey, nexus: grant.scope.nexus, revision: faceKeyGrantRevision(grant) },
    apart: [record.rootKey], custody: browserVesselFaceKeyCustody(args.idbName, group),
  });
  if (!("signer" in opened)) return { refusal: opened.refusal };
  const chain = checkVesselChain({ admitted: scope, certificate, memory: fold.memory });
  if (chain.verdict !== "verified") return { refusal: "chain-refused", detail: chain.verdict };
  return { presentation: { certificate: chain.chain.certificate, signer: opened.signer, arm, history: fold.memory } };
}
