/**
 * joined-face-presentation: what a vessel presents at a gate for a face it holds a certificate of, whatever kind of vessel asks.
 *
 * The caller brings what it keeps: the face's record (the root's certificates and grants), the way to the Nexus (its charter, and the
 * admit its keeper signed), and its own custody of the key the certificate names. The admit reads at the root the KEPT charter seats
 * (`presentedAdmitReader`), never at one the gate or a URL names, and the session opens on the one door (`openJoinedFaceSession`).
 * Each absence names itself: the charter, the admit's verdict, the scope, the grant, the key, or the session's own refusal.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/joined-face-presentation
 */
import { admittedKeyOf } from "./nexus-key-line.js";
import type { CarriageEntry, PresentedLineageAct } from "./carriage-registry.js";
import { checkVesselChain, foldWithdrawals, type VesselFaceKeyCustody } from "./face-authority-door.js";
import { presentedAdmitReader } from "./face-gate-door.js";
import { type FaceScope } from "./face-proof-subjects.js";
import { faceKeyGrantRevision, readFaceKeyGrant } from "./fleet-join.js";
import { type FacePresentation } from "./gate-dial.js";
import { heldNexusRoot } from "./held-nexus-root.js";
import { makeMultiSigQuorumVerifier } from "./kapae-antigen.js";
import { parseNexusDoc } from "./nexus-doc-text.js";
import { nexusAidOf } from "./nexus-seal-seed.js";
import { sessionBinding, SessionTable, type SessionBinding } from "./session-contract.js";
import { openJoinedFaceSession } from "./session-face.js";

/** Why no face presentation stands, by name. */
export interface PresentationRefusal { readonly refusal: string; readonly detail?: string }
/** A face's own papers as a vessel keeps them: the root's key, and what it signed for this vessel at each Nexus. */
export interface FacePapers { readonly rootKey: string; readonly certificates: readonly unknown[]; readonly grants: readonly unknown[] }
/** The way to one Nexus: its charter's text, and the face's admit there. */
export interface AdmittedWay { readonly charter: unknown; readonly admit: { readonly admit: CarriageEntry; readonly lineage: readonly PresentedLineageAct[] } }

/** The scope a certificate names, or null where it reads torn. */
export function scopeOfCertificate(value: unknown): FaceScope | null {
  try {
    const at = (value as { scope?: { faceKey?: unknown; nexus?: unknown } }).scope;
    return typeof at?.faceKey === "string" && typeof at.nexus === "string" ? { faceKey: at.faceKey, nexus: at.nexus } as FaceScope : null;
  } catch { return null; }
}

export async function presentJoinedFace(at: {
  readonly nexus: string;
  readonly papers: FacePapers;
  readonly way: AdmittedWay;
  /** This vessel's own key at a scope, read from its custody and never from the certificate. */
  readonly keyAt: (scope: FaceScope) => Promise<string | PresentationRefusal>;
  readonly custody: VesselFaceKeyCustody;
  /** The dial's own session table; one per dial where none is handed. */
  readonly table?: SessionTable;
  readonly binding?: SessionBinding;
  readonly profile?: unknown;
}): Promise<{ readonly presentation: FacePresentation } | PresentationRefusal> {
  const { nexus, papers, way } = at;
  const charter = typeof way.charter === "string" ? parseNexusDoc(way.charter) : null, charterAid = nexusAidOf(charter);
  if (charter === null || charterAid === null) return { refusal: "charter-unread" };
  if (charterAid !== nexus) return { refusal: "charter-other-nexus", detail: "the kept charter names another Nexus than the pin" };
  const root = heldNexusRoot({ nexus, charter, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) return { refusal: "charter-absent", detail: root.absent };
  const arm = { kind: "admit", admit: way.admit.admit, lineage: way.admit.lineage } as const;
  const admit = await presentedAdmitReader(() => root).read({ admit: arm.admit, lineage: arm.lineage });
  if ("refusal" in admit) return { refusal: "admit-unread", detail: admit.refusal };

  // THE SCOPE: the certificate that names this Nexus over the key the admit names.
  const nym = String(arm.admit.nym).toLowerCase(), scopes = new Map<string, { scope: FaceScope; certificate: unknown }>();
  for (const certificate of papers.certificates) {
    const scope = scopeOfCertificate(certificate);
    if (scope !== null && scope.nexus === nexus && admittedKeyOf({ nexus, key: scope.faceKey, carried: [] }) === nym) scopes.set(scope.faceKey, { scope, certificate });
  }
  if (scopes.size !== 1) return { refusal: "scope-absent", ...(scopes.size > 1 ? { detail: "two certificates at this Nexus answer the admit" } : {}) };
  const [{ scope, certificate }] = [...scopes.values()] as [{ scope: FaceScope; certificate: unknown }];
  const grant = papers.grants.map((one) => readFaceKeyGrant(one, papers.rootKey)).find((one) => one !== null && one.scope.faceKey === scope.faceKey && one.scope.nexus === scope.nexus) ?? null;
  if (grant === null) return { refusal: "grant-absent" };
  const vesselFaceKey = await at.keyAt(scope);
  if (typeof vesselFaceKey !== "string") return vesselFaceKey;

  const fold = foldWithdrawals(scope);
  if (!("memory" in fold)) return { refusal: "history-unfolded", detail: fold.refusal };
  const opened = await openJoinedFaceSession({
    table: at.table ?? new SessionTable(`dial-${crypto.randomUUID()}`), binding: at.binding ?? sessionBinding("socket"), profile: at.profile ?? "face",
    admitted: scope, certificate, memory: fold.memory, vesselFaceKey, admit,
    grant: { personaGroup: grant.personaGroup, faceKey: grant.scope.faceKey, nexus: grant.scope.nexus, revision: faceKeyGrantRevision(grant) },
    apart: [papers.rootKey], custody: at.custody,
  });
  if (!("signer" in opened)) return { refusal: opened.refusal };
  const chain = checkVesselChain({ admitted: scope, certificate, memory: fold.memory });
  if (chain.verdict !== "verified") return { refusal: "chain-refused", detail: chain.verdict };
  return { presentation: { certificate: chain.chain.certificate, signer: opened.signer, arm, history: fold.memory } };
}
