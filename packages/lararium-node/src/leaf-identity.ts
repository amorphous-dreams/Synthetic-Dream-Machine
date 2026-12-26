/**
 * leaf-identity — present one selected face's atom and ContactCard at a peer gate.
 * The face's atom opens through its custody record; its card comes from the face's own hive (`faceHiveCard`). A faceless
 * carriage uses the public place card and pin without a Keyhive leaf identity.
 */

import type { LeafIdentity } from "@lararium/mesh/leaf-presentation";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { faceHiveCard } from "./hive-files.js";
import { larDataDir } from "./vessel-paths.js";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";

// LeafIdentity lifted to platform-blind mesh (both vessels + the isomorphic adapter share it);
// re-exported here for node consumers.
export type { LeafIdentity } from "@lararium/mesh/leaf-presentation";

/**
 * Load the selected face's light leaf identity from its atom and its hive's card.
 */
export async function loadLeafIdentity(face: { handleIndex: number; personaGroupId: string }, storageDir?: string): Promise<LeafIdentity> {
  if (!face) throw new Error("a face leaf names its worn handle and PersonaGroup");
  const seed = await loadFaceAtomOfGroup(face.personaGroupId);
  if (!seed) throw new Error("this face holds no atom; re-found or re-admit it");
  try {
    const card = await faceHiveCard(storageDir ?? larDataDir(), face.personaGroupId, seed);
    const atom = faceAtomKeyFromSeed(seed, face.personaGroupId);
    return { arm: "face", contactCard: Buffer.from(card).toString("base64"), peerPubKey: atom.key, sign: atom.sign };
  } finally { seed.fill(0); }
}
