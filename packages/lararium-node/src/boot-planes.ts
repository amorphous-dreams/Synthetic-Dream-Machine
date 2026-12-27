/** boot-planes: the documents a face's home holds before anyone opens them. The boot record at `path` names its planes, and the
 * face's own sealed record its fleet root, whose edge board says which of the face's devices stand aside. That board crosses to
 * those devices alone, so it rests in the face's home and never in the place's. A face the record names no plane for holds none.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/boot-planes
 */
import { fleetEdgeBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { bootFacePlanes } from "./boot-face-planes.js";
import { CustodyLocked } from "./custody-holder.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { readBootTiddlers } from "./vessel-private.js";

/** A face's edge board, off its own anchors; null while its custody rests locked or before its edge rests. A sibling's record that
 *  does not read never stops this face; where no record names the face, the one that did not read may be its own, so its fault stands. */
async function fleetBoardOf(group: string): Promise<string | null> {
  let unread: { readonly fault: unknown } | null = null;
  const lit = await listAnchoredPersonas().catch((fault: unknown): number[] => { if (fault instanceof CustodyLocked) return []; throw fault; });
  for (const index of lit) {
    try {
      const anchors = await loadIdentityAnchors(index);
      if (anchors?.personaGroupId === group) return anchors.deviceEdge ? fleetEdgeBoardDocUrl(anchors.deviceEdge.personaRootDid) : null;
    } catch (fault) { if (!(fault instanceof CustodyLocked)) unread ??= { fault }; }
  }
  if (unread) throw unread.fault;
  return null;
}

export const bootPlanes = (path: string) => async (group: string): Promise<readonly (string | null | undefined)[]> => {
  const record = readBootTiddlers(path) ?? {};
  if (!bootFacePlanes(record, null).personaPlanes.some((plane) => plane.personaGroupId === group)) return [];
  const { personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl } = bootFacePlanes(record, group);
  return [personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl, await fleetBoardOf(group)];
};
