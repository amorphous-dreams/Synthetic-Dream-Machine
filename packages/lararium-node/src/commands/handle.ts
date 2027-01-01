/**
 * `lares handle …` — the node's ground under the four acts on a public name (`handleActs`, @lararium/mesh): the store's one
 * holder for the WHO board and the persona board, the vessel's custody for the root and the sealed anchor, and its own record
 * of published names. The acts' law stands in that module alone, and a browser vessel hands its own ground to the same one.
 */
import type { Repo } from "@automerge/automerge-repo";
import { materializeSharedLarDoc, whoBoardDocUrl, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { faceRootCommitment, type FaceAnchor } from "@lararium/mesh/face-anchor";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { handleActs, type HandleActs } from "@lararium/mesh/handle-acts";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { loadFaceAnchorOfGroup } from "../face-anchor-store.js";
import { resolveFace } from "../face-selector.js";
import { loadIdentityAnchors } from "../identity-anchors.js";
import { nodeNexusIsland } from "../nexus-standing.js";
import { loadPersonaGroupRootSeed, loadVesselVerifyingKey, makeNodePublicHandleStore, personaRootExists } from "../node-vessel-identity.js";
import { spendWardCard, wardCardOf, type WardCredential } from "../ward-credential.js";

/** The sealed anchor of the face at `handleIndex`, or null where it holds none. */
export async function sealedAnchorAt(handleIndex: number): Promise<FaceAnchor | null> {
  const group = (await loadIdentityAnchors(handleIndex))?.personaGroupId ?? null;
  return group ? loadFaceAnchorOfGroup(group) : null;
}

/** What signs for the selected face's public name here: this vessel's own root (`held`), or else the card of the face `prefix` names. */
export async function nodeNameSigner(handleIndex?: number): Promise<{ readonly held: boolean; readonly prefix: string | null }> {
  const at = await resolveFace(handleIndex);
  return { held: await personaRootExists(at), prefix: (await sealedAnchorAt(at))?.personaKelPrefix ?? null };
}

/** The root a card grew, for one act; the act zero-fills it. A root this face's sealed anchor never committed to signs nothing. */
export async function rootOffCard(handleIndex: number, ward: WardCredential | undefined): Promise<Uint8Array | null> {
  const card = wardCardOf(ward);
  if (card === null) return null;
  const root = Uint8Array.from(card.rootSeed), anchor = await sealedAnchorAt(handleIndex);
  spendWardCard(ward);
  if (anchor !== null && faceRootCommitment(didFromVerifyingKey(await ed25519VerifyingKeyFromSeed(root))) === anchor.rootCommitment) return root;
  root.fill(0);
  throw new Error("card-another-face: this card grew another face than the one you named; nothing moved");
}

/** The acts on the public name of the selected face, over the holder's own repo. `ward` opens the root for this one act, or carries the one its card grew. */
export async function nodeHandleActs(opts: { readonly repo: Repo; readonly handleIndex?: number; readonly ward?: WardCredential }): Promise<HandleActs> {
  const { repo, ward } = opts;
  const handleIndex = await resolveFace(opts.handleIndex);
  const island = nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() });
  return handleActs({
    handleIndex, nexus: island,
    board:      () => materializeSharedLarDoc(repo, whoBoardDocUrl(island), "board:who-face"),
    names:      () => makeNodePublicHandleStore(),
    rootSeed:   async () => await rootOffCard(handleIndex, ward) ?? loadPersonaGroupRootSeed(handleIndex, ward),
    anchor:     () => sealedAnchorAt(handleIndex),
    ownerChain: async (prefix) => personaKelChainForPrefix((await materializeSharedLarDoc(repo, personaKelBoardDocUrl(island), "board:persona-kel")).doc(), prefix),
    rest:       () => repo.flush(),
  });
}
