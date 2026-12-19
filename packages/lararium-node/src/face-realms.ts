/**
 * face-realms — EACH LIT FACE'S REALM, BOUND TO ITS DAEMON WIKI (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki).
 *
 * `<face>:lar:///x` names a face's realm with a blank wiki, and the address fold reads that as the face's daemon wiki, whose
 * space reads `default` (a face reaches its own daemon wiki alone, in its own engine, by `recipe: default`). The fold takes a
 * map from each face's pet name to that space; this module builds it off the label shelf (`config/face-labels/`), which
 * carries each relation's pet name and ordinal. It reads the shelf at each call, so a face that lights, shuts or renames
 * while the island stands changes the map with no restart. Reach stays with the doors: the map only names a wiki, and a face
 * the caller may not read still refuses at the door as before.
 */
import { readFaceLabel, labelledRelations } from "./face-labels.js";
import { larHouseRoot } from "./vessel-paths.js";

/** The space a face's daemon wiki answers to. */
const DAEMON_SPACE = "default";

/** The pet name of each lit face, bound to its daemon wiki's space; a face whose label stands unwritten names no realm. */
export function faceRealmsOf(projections: string, lit: ReadonlyArray<{ readonly handleIndex: number; readonly relation: string | null }>): Record<string, string> {
  const realms: Record<string, string> = {};
  const labels = lit.some((face) => face.relation === null) ? labelledRelations(projections).map((r) => readFaceLabel(r, projections)) : [];
  for (const face of lit) {
    // A relation names its own label; where the island knows none, the label that carries this ordinal answers.
    const label = face.relation !== null ? readFaceLabel(face.relation, projections) : labels.find((l) => l !== null && l.handleIndex === face.handleIndex) ?? null;
    if (label !== null && label.handleIndex === face.handleIndex) realms[label.petname] = DAEMON_SPACE;
  }
  return realms;
}

/** The island's own reader: the house root names the label shelf, read at each call. */
export const houseFaceRealms = (lit: ReadonlyArray<{ readonly handleIndex: number; readonly relation: string | null }>): Record<string, string> => faceRealmsOf(larHouseRoot(), lit);
