/**
 * node-steward-vault: what a node vessel brings to the steward door (`@lararium/keyhive/realm-steward`): its acting face's key at a
 * Nexus, its own keys by class, and the Handle chains its faces verified.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-steward-signer
 */
import { namesReading } from "@lararium/keyhive/names-reading";
import type { StewardVault } from "@lararium/keyhive/realm-steward";
import type { SealReading } from "@lararium/mesh/realm-bag";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { StewardRefused } from "@lararium/mesh/realm-plane";
import { FaceNotNamed } from "./face-selector.js";
import { heldNexusLeaves, mintFaceNexusLeaf } from "./nexus-leaf.js";
import { readFaceAddressSecret } from "./fleet-join-custody.js";
import { unlockedFaceOrdinals } from "./custody-seat.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { listPersonaRoots, loadPersonaGroupRootVerifyingKey, loadVesselVerifyingKey } from "./node-vessel-identity.js";

/** The node vault's reading: the acting face's key at the Nexus, and every key class this vessel can name. */
export const nodeStewardVault: StewardVault = {
  async faceLeaf(nexusAid, face) {
    const leaf = await mintFaceNexusLeaf(nexusAid, face).catch((err: unknown) => { throw err instanceof FaceNotNamed ? new StewardRefused("face-not-named", err.message) : err; });
    return leaf ? { verifyingKey: leaf.verifyingKey.toLowerCase(), seed: leaf.seed } : null;
  },
  async heldKeys(nexusAid) {
    const personaGroupRoots: string[] = [];
    for (const index of await listPersonaRoots()) {
      const key = await loadPersonaGroupRootVerifyingKey(index);
      if (key) personaGroupRoots.push(key.replace(/^0x/i, "").toLowerCase());
    }
    const vesselKey = await loadVesselVerifyingKey().catch(() => "");
    return {
      personaGroupRoots,
      vesselKeys: vesselKey ? [vesselKey.slice(-64).toLowerCase()] : [],
      nexusScopedKeys: (await heldNexusLeaves(nexusAid)).map((leaf) => leaf.verifyingKey.toLowerCase()),
      veiledHandles: [],
    };
  },
};

/** What this node knows of a name that sealed (`names-reading`): the boards of its Nexus, and the names book of each face standing open here. */
export function nodeNamesReading(at: { readonly nexus: string; readonly read: (url: string) => Promise<LarDoc | null> }): SealReading {
  return namesReading({
    nexuses: () => [at.nexus], read: at.read,
    privateNames: async () => (await Promise.all((await unlockedFaceOrdinals()).map(async (face) => {
      const group = (await loadIdentityAnchors(face))?.personaGroupId;
      return group ? await readFaceAddressSecret(group) : null;
    }))).flatMap((name) => name ?? []),
  });
}
