/**
 * face-realms — EACH LIT FACE'S REALM, BOUND TO ITS DAEMON WIKI, as the node reads it (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki).
 *
 * The decision lives in `@lararium/mesh` `face-label.ts` (`faceRealmsOfLabels`), which the browser's island reads too; this module
 * hands it the node's label shelf (`config/face-labels/`), read at each call, so a face that lights, shuts or renames while the
 * island stands changes the map with no restart. Reach stays with the doors: the map only names a wiki.
 */
import { faceRealmsOfLabels, type FaceLabel, type LitFaceOrdinal } from "@lararium/mesh/face-label";
import { readFaceLabel, labelledRelations } from "./face-labels.js";
import { larHouseRoot } from "./vessel-paths.js";

/** The faces' realms as the caller sees them, off the label shelf under `projections`. */
export function faceRealmsOf(projections: string, faces: { readonly caller: LitFaceOrdinal | null; readonly others: readonly LitFaceOrdinal[] }) {
  const shelf = faces.caller === null ? [] : labelledRelations(projections).map((r) => readFaceLabel(r, projections)).filter((l): l is FaceLabel => l !== null);
  return faceRealmsOfLabels(shelf, faces);
}

/** The island's own reader: the house root names the label shelf, read at each call. */
export const houseFaceRealms = (faces: { readonly caller: LitFaceOrdinal | null; readonly others: readonly LitFaceOrdinal[] }) => faceRealmsOf(larHouseRoot(), faces);
