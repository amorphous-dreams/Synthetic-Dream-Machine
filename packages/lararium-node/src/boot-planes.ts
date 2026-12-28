/** boot-planes: the documents a face's home holds before anyone opens them. The boot record at `path` names its planes, and the
 * face's own sealed record its fleet root, whose edge board says which of the face's devices stand aside. That board crosses to
 * those devices alone, so it rests in the face's home and never in the place's. The register of the realm the face's edge binds rests
 * there too: under the place's own lock each device would keep a register its siblings cannot open. A face the record names no plane
 * for holds none.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/boot-planes
 */
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { fleetEdgeBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { realmDocUrl } from "@lararium/mesh/realm-bag";
import { homesOf, lightFaceOn } from "@lararium/keyhive/repo-homes";
import { bootFacePlanes } from "./boot-face-planes.js";
import { CustodyLocked } from "./custody-holder.js";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { readBootTiddlers } from "./vessel-private.js";

/** A face's edge board and its realm's register, off its own anchors; none while its custody rests locked or before its edge rests. A sibling's record that
 *  does not read never stops this face; where no record names the face, the one that did not read may be its own, so its fault stands. */
async function edgeDocumentsOf(group: string): Promise<readonly string[]> {
  let unread: { readonly fault: unknown } | null = null;
  const lit = await listAnchoredPersonas().catch((fault: unknown): number[] => { if (fault instanceof CustodyLocked) return []; throw fault; });
  for (const index of lit) {
    try {
      const anchors = await loadIdentityAnchors(index);
      if (anchors?.personaGroupId === group) return anchors.deviceEdge ? [fleetEdgeBoardDocUrl(anchors.deviceEdge.personaRootDid), realmDocUrl(anchors.deviceEdge.hearthTrueName)] : [];
    } catch (fault) { if (!(fault instanceof CustodyLocked)) unread ??= { fault }; }
  }
  if (unread) throw unread.fault;
  return [];
}

export const bootPlanes = (path: string) => async (group: string): Promise<readonly (string | null | undefined)[]> => {
  const record = readBootTiddlers(path) ?? {};
  if (!bootFacePlanes(record, null).personaPlanes.some((plane) => plane.personaGroupId === group)) return [];
  const { personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl } = bootFacePlanes(record, group);
  return [personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl, ...await edgeDocumentsOf(group)];
};

/** The founding face takes its realm's register into its own home before the first registration lands, since a document stays where it began. */
export async function realmBeginsWithFace(repo: Repo, group: string, realmId: string): Promise<void> {
  const seed = await loadFaceAtomOfGroup(group);
  if (!seed) throw new Error("face-atom-absent: the founding face holds no atom, so its realm's register has no home");
  try {
    const { key } = faceAtomKeyFromSeed(seed, group);
    await lightFaceOn(repo, key, seed, group);
    await homesOf(repo).hives.begins(parseAutomergeUrl(realmDocUrl(realmId) as AutomergeUrl).documentId, key);
  } finally { seed.fill(0); }
}
