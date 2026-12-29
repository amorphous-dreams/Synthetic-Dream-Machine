/**
 * founder-certificate: a vessel that holds a face's root certifies its own key at a Nexus, as the root certifies a joined vessel's.
 *
 * Two records come out. The CERTIFICATE says the face's key at that Nexus vouches for this vessel's own key there. The GRANT says the
 * face's root owns the face's key. A gate reads the first; the vessel reads both before it opens a session. Each vessel brings its two
 * custodies and the root's signature, and keeps what comes back where it keeps such records.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/founder-certificate
 */
import { foldWithdrawals, issueCertificate, requestCertificate, type FaceKeyCustody, type VesselFaceKeyCustody } from "./face-authority-door.js";
import type { FaceScope } from "./face-proof-subjects.js";
import { faceKeyGrantImage, readFaceKeyGrant } from "./fleet-join.js";

export type OwnCertificateRefusal = "certificate-refused" | "history-unfolded" | "certificate-other-vessel";
type Refused<R extends string> = { readonly refusal: R; readonly detail: string };

/** Issue this vessel's certificate over its own key at a scope, under the face's key there. */
export async function issueOwnCertificate(at: {
  readonly scope: FaceScope;
  readonly vesselFaceKey: string;
  /** The keys no certificate may name: the face's root and the vessel's own. */
  readonly apart: readonly string[];
  readonly vessel: VesselFaceKeyCustody;
  readonly face: FaceKeyCustody;
}): Promise<{ readonly certificate: unknown } | Refused<OwnCertificateRefusal>> {
  const { scope, vesselFaceKey, apart } = at;
  const requested = await requestCertificate({ scope, vesselFaceKey: vesselFaceKey as never, apart, custody: at.vessel });
  if (!("request" in requested)) return { refusal: "certificate-refused", detail: `the request over this vessel's own key was refused: ${requested.refusal}.` };
  const fold = foldWithdrawals(scope);
  if (!("memory" in fold)) return { refusal: "history-unfolded", detail: `the face's withdrawal history does not fold: ${fold.refusal}.` };
  const issued = await issueCertificate({ request: requested.request, history: fold.memory, apart, custody: at.face });
  if (!("certificate" in issued)) return { refusal: "certificate-refused", detail: `no certificate issued: ${issued.refusal}.` };
  if (issued.certificate.vesselFaceKey.toLowerCase() !== vesselFaceKey.toLowerCase()) return { refusal: "certificate-other-vessel", detail: "the issued certificate names another key than this vessel's custody record." };
  return { certificate: issued.certificate };
}

/** The root's grant over the face's key at a scope; null where the signature does not read back under the root's own key. */
export async function grantFaceKey(at: { readonly personaGroup: string; readonly scope: FaceScope; readonly rootKey: string; readonly sign: (image: Uint8Array) => Promise<string> }): Promise<unknown | null> {
  const { personaGroup, scope } = at, grant = { personaGroup, scope, signature: await at.sign(faceKeyGrantImage(personaGroup, scope)) };
  return readFaceKeyGrant(grant, at.rootKey) === null ? null : grant;
}
