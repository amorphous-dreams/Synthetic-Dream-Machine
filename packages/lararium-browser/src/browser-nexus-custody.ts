/**
 * browser-nexus-custody: what a browser brings when its worn face goes to another person's Nexus (`nexus-guest`).
 *
 * THE FACE'S KEY AT A NEXUS rests under that face's own tree (`browserWalkLeaf`), minted at random, so it derives from nothing another
 * Nexus could compare. THE ROOT SIGNS ONCE for each Nexus, under the route the page's ward dialog asks the person for. A certificate
 * that stands asks nobody.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-nexus-custody
 */
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import type { FaceKeyCustody } from "@lararium/mesh/face-authority-door";
import type { FaceScope } from "@lararium/mesh/face-proof-subjects";
import { grantFaceKey, issueOwnCertificate } from "@lararium/mesh/founder-certificate";
import { scopeOfCertificate, type FacePapers } from "@lararium/mesh/joined-face-presentation";
import { GuestRefused, type GuestCustody } from "@lararium/keyhive/nexus-guest";
import { browserVesselFaceKeyCustody, faceRecord, standOrStoreVesselFaceKey } from "./browser-fleet-join.js";
import { composeBrowserFacePresentation } from "./browser-face-presentation.js";
import { FLEET_JOIN_STORE, idbGet, idbPut, openVesselIdb } from "./browser-vessel-identity.js";
import { browserWalkLeaf } from "./browser-walk.js";

export function browserNexusCustody(ports: {
  readonly idbName: string;
  readonly group: string;
  readonly vesselKey: string;
  /** The face's root as one act's signer; it asks the person at `page`, by the words of `act`. */
  readonly rootSigner: (act: string, page?: string) => Promise<{ readonly key: string; sign(bytes: Uint8Array): Promise<string> }>;
}): GuestCustody {
  const { idbName, group } = ports;
  const papers = async (): Promise<FacePapers | undefined> => {
    const db = await openVesselIdb(idbName);
    try { return await idbGet<FacePapers>(db, FLEET_JOIN_STORE, faceRecord(group)); } finally { db.close(); }
  };
  const at = (one: unknown, scope: FaceScope): boolean => { const named = scopeOfCertificate(one); return named?.nexus === scope.nexus && named.faceKey === scope.faceKey; };
  return {
    leaf: (nexus) => browserWalkLeaf(idbName, nexus, group),
    async certify(nexus, leaf, page) {
      const scope = { faceKey: leaf.verifyingKey, nexus } as FaceScope, held = await papers();
      if (held?.certificates.some((one) => at(one, scope)) && held.grants.some((one) => at(one, scope))) return;
      const root = await ports.rootSigner("join another person's Nexus", page), apart = [root.key, ports.vesselKey];
      if (held && held.rootKey !== root.key) throw new GuestRefused("root-other", "this browser keeps this face's papers under another root");
      const fresh = crypto.getRandomValues(new Uint8Array(32));
      let mine: Uint8Array | null = null, vesselFaceKey: string;
      try { mine = await standOrStoreVesselFaceKey(idbName, group, scope, fresh); vesselFaceKey = hex(await ed25519.getPublicKeyAsync(mine)); } finally { fresh.fill(0); mine?.fill(0); }
      const face: FaceKeyCustody = { signAsFace: async (_scope, image) => ed25519.signAsync(image, leaf.seed) };
      const issued = await issueOwnCertificate({ scope, vesselFaceKey, apart, vessel: browserVesselFaceKeyCustody(idbName, group), face });
      if ("refusal" in issued) throw new GuestRefused(issued.refusal, issued.detail);
      const grant = await grantFaceKey({ personaGroup: group, scope, rootKey: root.key, sign: (image) => root.sign(image) });
      if (grant === null) throw new GuestRefused("grant-unread", "the root's word over this face's key does not read back");
      const kept: FacePapers & { personaGroup: string } = { personaGroup: group, rootKey: root.key,
        certificates: [...(held?.certificates ?? []).filter((one) => !at(one, scope)), issued.certificate], grants: [...(held?.grants ?? []).filter((one) => !at(one, scope)), grant] };
      const db = await openVesselIdb(idbName);
      try { await idbPut(db, FLEET_JOIN_STORE, faceRecord(group), kept); } finally { db.close(); }
    },
    present: (pin, way) => composeBrowserFacePresentation({ idbName, pin, personaGroup: group, way }),
    async heldKeys(nexus) {
      const leaf = await browserWalkLeaf(idbName, nexus, group), held = await papers();
      leaf.seed.fill(0);
      return { personaGroupRoots: held ? [held.rootKey] : [], veiledHandles: [], vesselKeys: [ports.vesselKey], nexusScopedKeys: [leaf.verifyingKey] };
    },
  };
}
