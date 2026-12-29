/**
 * face-keeper: a node vessel's two ports under the shared `face-keeping`: the pūlama, and this process's own custody (a hand's act,
 * a vessel with no pūlama).
 *
 * Meme: lar:///ha.ka.ba/lararium/node/face-keeper
 */
import { faceKeeping } from "@lararium/keyhive/face-keeping";
import { FaceAtomMissing } from "@lararium/mesh/face-atom-custody";
import { openedCustody } from "./custody-seat.js";
import { resolveFace } from "./face-selector.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";

export const { acts: faceActsOf, key: faceKeyOf, stand: standFaceOn, nexusHome: nexusHomeOn } = faceKeeping({
  keeper: async (group) => (await openedCustody()).faceActs?.(group) ?? null,
  seed: async (group) => {
    const seed = await loadFaceAtomOfGroup(group);
    if (seed === null) throw new FaceAtomMissing(group);
    return seed;
  },
});

/** The acting face's atom key (`face`, else the one face standing open) names its local realm and edge ledgers. */
export async function loadFaceAtomKey(face?: number): Promise<string> {
  const anchors = await loadIdentityAnchors(await resolveFace(face));
  const key = anchors ? await faceKeyOf(anchors.personaGroupId) : null;
  if (key === null) throw new Error("this face holds no atom; re-found or re-admit it");
  return key;
}
