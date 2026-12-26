/**
 * leaf-identity — present one selected face's atom and ContactCard at a peer gate.
 * The face's atom opens through its custody record; its card is the one its island last rested beside the face's veil archive
 * (`veil-island-rest`), public bytes, so this thread never opens the archive. A faceless carriage uses the public place card
 * and pin without a Keyhive leaf identity.
 */

import type { LeafIdentity } from "@lararium/mesh/leaf-presentation";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { readFaceVeilCard } from "./veil-island-rest.js";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";

// LeafIdentity lifted to platform-blind mesh (both vessels + the isomorphic adapter share it);
// re-exported here for node consumers.
export type { LeafIdentity } from "@lararium/mesh/leaf-presentation";

/**
 * Load the selected face's light leaf identity from its atom and the card its island rested.
 */
export async function loadLeafIdentity(face: { handleIndex: number; personaGroupId: string }, storageDir?: string): Promise<LeafIdentity> {
  if (!face) throw new Error("a face leaf names its worn handle and PersonaGroup");
  const seed = await loadFaceAtomOfGroup(face.personaGroupId);
  if (!seed) throw new Error("this face holds no atom; re-found or re-admit it");
  try {
    const card = await readFaceVeilCard(face.personaGroupId, storageDir);
    if (!card) throw new Error("this face's island has rested no card yet; raise the vessel so its island lights the face");
    const atom = faceAtomKeyFromSeed(seed, face.personaGroupId);
    return { arm: "face", contactCard: Buffer.from(card).toString("base64"), peerPubKey: atom.key, sign: atom.sign };
  } finally { seed.fill(0); }
}
