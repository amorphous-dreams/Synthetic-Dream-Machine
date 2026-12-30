/**
 * node-steward-vault: what a node vessel brings to the steward door (`@lararium/keyhive/realm-steward`): its acting face's key at a
 * Nexus, its own keys by class, and the Handle chains its faces verified.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-steward-signer
 */
import type { StewardVault } from "@lararium/keyhive/realm-steward";
import type { RealmBagFoldOptions } from "@lararium/mesh/realm-bag";
import { StewardRefused } from "@lararium/mesh/realm-plane";
import { FaceNotNamed } from "./face-selector.js";
import { heldNexusLeaves, mintFaceNexusLeaf } from "./nexus-leaf.js";
import { loadNodeHandleBook } from "./node-circle-store.js";
import { unlockedFaceOrdinals } from "./custody-seat.js";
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

/**
 * What this vessel knows of a Handle that sealed: the chain its own HANDLE BOOK holds for that one prefix (the
 * recogniser's private memory of the cards it verified). The realm plane reads every Handle steward's seal
 * against it, so a seal under a head this vessel saw retired stops counting here. A book that will not open
 * (custody at the floor) throws, and the seal's verifier then reads the seal as no seal.
 */
export function nodeHandleBookReading(): RealmBagFoldOptions {
  return {
    heldChain: async (prefix) => {
      // Each unlocked face keeps its own book; the chain any of them verified answers.
      for (const face of await unlockedFaceOrdinals()) {
        const chain = (await loadNodeHandleBook(face)).get(prefix)?.card?.chain;
        if (chain) return chain;
      }
      return null;
    },
  };
}
