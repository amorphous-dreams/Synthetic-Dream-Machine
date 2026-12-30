/**
 * pass-abroad: how a device that holds no root of its face gets a pass of its own to another person's Nexus.
 *
 * The gate there admits a face by the key it keeps at that Nexus, and that key rests on the root's vessel alone. Without a pass such a
 * device reads the far books only through the root's vessel, and goes stale while that one sleeps. So the device mints a key of its own
 * for that one Nexus and asks, in the face's sealed record (`face-abroad`), for a certificate over it. The root's vessel answers in the
 * same record. The device keeps the answer beside its join record, takes the face's admit, and dials that gate from the home it keeps there.
 *
 * AN ANSWER NEEDS A PERSON. It signs with the face's root, so it runs only inside an act that carries a fresh unlock, never by itself
 * (seat-harness#/the-ward). An ask that waits names the act a person owes it (`asksWaiting`).
 *
 * THE GATE LEARNS ONE FACE'S DEVICE. The key serves one Nexus, and the certificate names the face's key there, which that Nexus admitted.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/pass-abroad
 */
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { foldWithdrawals, issueCertificate, mintVesselFaceKey, requestCertificate } from "@lararium/mesh/face-authority-door";
import { sayAskAbroad, sayPassAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { readCertificate, readCertificateRequest, readFaceScope, sameFaceScope, type FaceScope } from "@lararium/mesh/face-proof-subjects";
import { faceKeyGrantImage, readFaceKeyGrant } from "@lararium/mesh/fleet-join";
import type { AbroadPorts } from "@lararium/keyhive/face-abroad-seats";
import { takeAdmitBundle } from "./admit-bundle.js";
import { readConsentText } from "@lararium/keyhive/nexus-papers";
import { nodeFaceKeyCustody, nodeVesselFaceKeyCustody, readVesselFaceKeyPublic, storeVesselFaceKey } from "./face-key-custody.js";
import { refuseWhileProvisional } from "./face-provisional.js";
import { readFaceJoinRecord } from "./fleet-join-custody.js";
import { keepCertificateAtScope } from "./founder-self-certificate.js";
import { readJoinedFaceProof } from "./joined-face-proof.js";
import { loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import type { WardCredential } from "./ward-credential.js";

/** The face's key at the Nexus, as the consent it signed there names it. */
function scopeAbroad(nexus: string, { consent }: FaceAbroad): FaceScope | null {
  const nym = consent === null ? undefined : readConsentText(consent)?.nym, scope = readFaceScope({ faceKey: nym, nexus });
  return "read" in scope ? scope.read : null;
}

/** The device's half: keep the pass the record holds for it, else ask for one. It says and keeps only what differs. */
export async function holdPassAbroad(sealHome: string, face: number, group: string, { nexus, device, record }: AbroadPorts): Promise<void> {
  const way = record.read(), scope = scopeAbroad(nexus, way), joined = await readFaceJoinRecord(group);
  if (scope === null || joined === null || way.admit === null) return;
  const { rootKey } = joined;
  let mine = await readVesselFaceKeyPublic(scope);
  if (!("grant" in await readJoinedFaceProof({ personaGroup: group, scope }))) {
    const pass = way.passes.get(device), certificate = readCertificate(pass?.certificate, [rootKey]), grant = readFaceKeyGrant(pass?.grant, rootKey);
    if (mine === null || !("read" in certificate) || certificate.read.vesselFaceKey !== mine || !sameFaceScope(certificate.read.scope, scope) || grant?.personaGroup !== group || !sameFaceScope(grant.scope, scope)) {
      if (way.asks.has(device) && mine !== null) return;
      if (mine === null) {
        const minted = await mintVesselFaceKey();
        try { await storeVesselFaceKey(face, scope, minted.secret); } finally { minted.secret.fill(0); }
        mine = minted.publicKey;
      }
      const asked = await requestCertificate({ scope, vesselFaceKey: mine as never, apart: [rootKey], custody: nodeVesselFaceKeyCustody });
      if (!("request" in asked)) throw new Error(`pass-abroad: this device's own request at ${nexus} reads ${asked.refusal}`);
      await record.say((draft) => { sayAskAbroad(draft, nexus, device, asked.request); });
      return;
    }
    await keepCertificateAtScope({ personaGroup: group, rootKey, scope, certificate: pass!.certificate, grant: pass!.grant });
  }
  await takeAdmitBundle({ sealHome, raw: way.admit, leaves: async () => [{ handleIndex: face, verifyingKey: scope.faceKey, seed: new Uint8Array(0) }] });
}

/** Whether a device's ask still waits for the root's vessel. */
const waits = (way: FaceAbroad, device: string): boolean => way.asks.has(device) && !way.passes.has(device);
/** Each Nexus where this device's ask waits for a person. */
export const asksWaiting = (ways: ReadonlyMap<string, FaceAbroad>, device: string): string[] => [...ways].filter(([, way]) => waits(way, device)).map(([nexus]) => nexus);
export const waitingLine = (nexus: string): string =>
  `This device reads ${nexus.slice(0, 18)}… only while your other device stays on. To let it call there by itself, keep it on and run \`lares edge devices pass=true\` once on the device where you joined that Nexus. It asks your passphrase.`;

/** The root's half: answer each device the face's circle still seats. It opens the root by `ward` once per Nexus, and only where an ask waits. */
export async function answerPassesAbroad(face: number, group: string, { nexus, record, mine }: AbroadPorts, ward: WardCredential | undefined): Promise<number> {
  const way = record.read(), scope = scopeAbroad(nexus, way), seated = await mine();
  const owed = [...way.asks].filter(([device]) => waits(way, device) && seated.has(device));
  if (scope === null || owed.length === 0) return 0;
  const rootKey = (await loadPersonaGroupRootVerifyingKey(face))?.toLowerCase().replace(/^0x/, "");
  if (rootKey === undefined) return 0;
  await refuseWhileProvisional(face, "a device's pass");
  const seed = await loadPersonaGroupRootSeed(face, ward);
  let signature: string;
  try { signature = hex(await ed25519.signAsync(faceKeyGrantImage(group, scope), seed)); } finally { seed.fill(0); }
  const history = foldWithdrawals(scope);
  if (!("memory" in history)) throw new Error(`pass-abroad: the face's history at ${nexus} reads ${history.refusal}`);
  let answered = 0;
  for (const [device, ask] of owed) {
    const request = readCertificateRequest(ask, [rootKey]);
    if (!("read" in request) || !sameFaceScope(request.read.scope, scope)) continue;
    const issued = await issueCertificate({ request: request.read, history: history.memory, apart: [rootKey], custody: nodeFaceKeyCustody });
    if (!("certificate" in issued)) throw new Error(`pass-abroad: no certificate at ${nexus}: ${issued.refusal}`);
    await record.say((draft) => { sayPassAbroad(draft, nexus, device, { certificate: issued.certificate, grant: { personaGroup: group, scope, signature } }); });
    answered += 1;
  }
  return answered;
}
