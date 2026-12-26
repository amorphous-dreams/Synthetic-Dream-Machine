/** boot-planes: the documents a face's planes rest in, as the boot record at `path` names them; none for a face it names no plane for.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/boot-planes
 */
import { bootFacePlanes } from "./boot-face-planes.js";
import { readBootTiddlers } from "./vessel-private.js";

export const bootPlanes = (path: string) => (group: string): readonly (string | null | undefined)[] => {
  const record = readBootTiddlers(path) ?? {};
  if (!bootFacePlanes(record, null).personaPlanes.some((plane) => plane.personaGroupId === group)) return [];
  const { personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl } = bootFacePlanes(record, group);
  return [personaUrl, intentsUrl, identitiesUrl, circlesUrl, sessionsUrl];
};
