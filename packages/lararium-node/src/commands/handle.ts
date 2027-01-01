/**
 * `lares handle …` — the node's ground under the four acts on a public name (`handleActs`, @lararium/mesh): the store's one
 * holder for the WHO board and the persona board, the vessel's custody for the root and the sealed anchor, and its own record
 * of published names. The acts' law stands in that module alone, and a browser vessel hands its own ground to the same one.
 */
import type { Repo } from "@automerge/automerge-repo";
import { materializeSharedLarDoc, whoBoardDocUrl, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import { handleActs, type HandleActs } from "@lararium/mesh/handle-acts";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { loadFaceAnchorOfGroup } from "../face-anchor-store.js";
import { resolveFace } from "../face-selector.js";
import { loadIdentityAnchors } from "../identity-anchors.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { loadPersonaGroupRootSeed, loadVesselVerifyingKey, makeNodePublicHandleStore } from "../node-vessel-identity.js";
import type { WardCredential } from "../ward-credential.js";

/** The sealed anchor of the face at `handleIndex`, or null where it holds none. */
export async function sealedAnchorAt(handleIndex: number): Promise<FaceAnchor | null> {
  const group = (await loadIdentityAnchors(handleIndex))?.personaGroupId ?? null;
  return group ? loadFaceAnchorOfGroup(group) : null;
}

/** The acts on the public name of the selected face, over the holder's own repo. `ward` opens the root for this one act. */
export async function nodeHandleActs(opts: { readonly repo: Repo; readonly handleIndex?: number; readonly ward?: WardCredential }): Promise<HandleActs> {
  const { repo, ward } = opts;
  const handleIndex = await resolveFace(opts.handleIndex);
  const island = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() });
  return handleActs({
    handleIndex, nexus: island,
    board:      () => materializeSharedLarDoc(repo, whoBoardDocUrl(island), "board:who-face"),
    names:      () => makeNodePublicHandleStore(),
    rootSeed:   () => loadPersonaGroupRootSeed(handleIndex, ward),
    anchor:     () => sealedAnchorAt(handleIndex),
    ownerChain: async (prefix) => personaKelChainForPrefix((await materializeSharedLarDoc(repo, personaKelBoardDocUrl(island), "board:persona-kel")).doc(), prefix),
    rest:       () => repo.flush(),
  });
}
