/**
 * browser-handle-acts — a browser's ground under the four acts on a public name (`handleActs`, @lararium/mesh): the two boards
 * its boot already holds, and this origin's IndexedDB for the root, the sealed anchor and the vessel's own published names.
 * The acts' law stands in that module alone, the one a node hands its own ground to.
 */
import type { DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { handleActs, type HandleActs } from "@lararium/mesh/handle-acts";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { loadPersonaRootSeed } from "@lararium/mesh/persona-vault";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import { loadBrowserFaceAnchor } from "./browser-face-anchor.js";
import { makeBrowserIdbPersonaVault, makeBrowserPublicHandleStore } from "./browser-vessel-identity.js";
import type { WardRoute } from "./ward-core.js";

export function browserHandleActs(opts: {
  /** The WHO board and the persona board of the Nexus this vessel crossed to. */
  readonly board:       DocHandle<LarDoc>;
  readonly kelBoard:    Pick<DocHandle<LarDoc>, "doc">;
  /** That Nexus, by its key. */
  readonly nexus:       string;
  readonly handleIndex: number;
  readonly idbName:     string;
  /** The route the person typed for this act: the root opens under the ward. */
  readonly ward?:       WardRoute;
  /** Where the face's root rests on another device: the root its card grows, asked for this one act by the face's prefix. The act zero-fills it. */
  readonly byCard?:     (prefix: string) => Promise<Uint8Array>;
}): HandleActs {
  const { idbName, handleIndex, nexus, byCard } = opts;
  const anchor = async (): Promise<FaceAnchor | null> => {
    const group = (await (await makeBrowserIdbPersonaVault(idbName)).anchors.load(handleIndex))?.personaGroupId ?? null;
    return group ? loadBrowserFaceAnchor(idbName, group) : null;
  };
  return handleActs({
    handleIndex, nexus,
    board:      async () => opts.board,
    names:      () => makeBrowserPublicHandleStore(idbName),
    rootSeed:   async () => {
      const prefix = byCard ? (await anchor())?.personaKelPrefix : undefined;
      return byCard && prefix ? byCard(prefix) : loadPersonaRootSeed(await makeBrowserIdbPersonaVault(idbName, opts.ward), handleIndex);
    },
    anchor,
    ownerChain: async (prefix) => personaKelChainForPrefix(opts.kelBoard.doc() as LarDoc, prefix),
  });
}
