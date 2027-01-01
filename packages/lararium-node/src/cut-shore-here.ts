/** What this node vessel lends the cut of a face's backup (`@lararium/keyhive/face-bundle-cut`): its own sealed records, one reading each. */
import type { CutShore } from "@lararium/keyhive/face-bundle-cut";
import { listFaceProofKeys } from "./face-key-custody.js";
import { readFaceAddressSecret } from "./fleet-join-custody.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { listPersonaRosterLines, loadPersonaGroupRootSeed, makeNodePersonaDeclarationStore, makeNodePersonaPetnameStore } from "./node-vessel-identity.js";
import { readRecoveryContactSet } from "./recovery-contact-enrolment.js";
import { bundleCarriers } from "./vault-carriers.js";
import type { WardCredential } from "./ward-credential.js";

/**
 * This vessel's records for a cut. A cut hands the root off the vessel, so it opens under the face's `ward`; `"at-the-pulama"` says the
 * root rests with the keeper, who writes it in.
 */
export const cutShoreHere = (ward: WardCredential | "at-the-pulama" | undefined): CutShore => ({
  carriers: () => bundleCarriers().map(({ record }) => record),
  line: async (face) => (await listPersonaRosterLines()).find(({ handleIndex }) => handleIndex === face) ?? null,
  root: ward === "at-the-pulama" ? null : (face) => loadPersonaGroupRootSeed(face, ward),
  proofKeys: listFaceProofKeys,
  anchors: (face) => loadIdentityAnchors(face),
  petname: async (face) => (await makeNodePersonaPetnameStore()).get(face),
  handle: async (face) => (await (await makeNodePersonaDeclarationStore()).get(face))?.handle,
  addressSecret: readFaceAddressSecret,
  recoveryContacts: readRecoveryContactSet,
});
