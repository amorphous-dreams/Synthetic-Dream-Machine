/** boot-planes: the documents a face's home holds before anyone opens them. The boot record at `path` names its planes, and the
 * face's own sealed record its fleet root, whose edge board says which of the face's devices stand aside. That board crosses to
 * those devices alone, so it rests in the face's home and never in the place's. The register of the realm the face's edge binds rests
 * there too: under the place's own lock each device would keep a register its siblings cannot open. A face the record names no plane
 * for holds none.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/boot-planes
 */
import { fleetEdgeBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { realmDocUrl } from "@lararium/mesh/realm-bag";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { bootFacePlanes } from "./boot-face-planes.js";
import { standFaceOn } from "./face-keeper.js";
import { loadAnchorsOfGroup } from "./identity-anchors.js";
import { readBootTiddlers } from "./vessel-private.js";

/** A face's edge board and its realm's register, off its own anchors; none while its custody rests locked or before its edge rests. */
async function edgeDocumentsOf(group: string): Promise<readonly string[]> {
  const edge = (await loadAnchorsOfGroup(group))?.deviceEdge;
  return edge ? [fleetEdgeBoardDocUrl(edge.personaRootDid), realmDocUrl(edge.hearthTrueName)] : [];
}

export const bootPlanes = (path: string) => async (group: string): Promise<readonly (string | null | undefined)[]> => {
  const record = readBootTiddlers(path) ?? {};
  if (!bootFacePlanes(record, null).personaPlanes.some((plane) => plane.personaGroupId === group)) return [];
  const { personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl } = bootFacePlanes(record, group);
  return [personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl, ...await edgeDocumentsOf(group)];
};

/** The founding face takes its realm's register into its own home before the first registration lands, since a document stays where it began. */
export async function realmBeginsWithFace(repo: Repo, group: string, realmId: string): Promise<void> {
  const atom = await standFaceOn(repo, group);
  if (!atom) throw new Error("face-atom-absent: the founding face holds no atom, so its realm's register has no home");
  await homesOf(repo).hives.begins(parseAutomergeUrl(realmDocUrl(realmId) as AutomergeUrl).documentId, atom.key);
}
