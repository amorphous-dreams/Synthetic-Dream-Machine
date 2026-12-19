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

/** A lit face as the island knows it: its ordinal and relation. */
interface Lit { readonly handleIndex: number; readonly relation: string | null }

/** The pet name a lit face wears on the label shelf, or null where its label stands unwritten or names another ordinal. */
function petnameOf(projections: string, face: Lit, labels: () => ReturnType<typeof readFaceLabel>[]): string | null {
  // A relation names its own label; where the island knows none, the label that carries this ordinal answers.
  const label = face.relation !== null ? readFaceLabel(face.relation, projections) : labels().find((l) => l !== null && l.handleIndex === face.handleIndex) ?? null;
  return label !== null && label.handleIndex === face.handleIndex ? label.petname : null;
}

/**
 * The caller's own pet name bound to its daemon wiki (`own`), and the pet names of the other lit faces (`others`), which refuse by
 * name. A face reaches its own daemon wiki alone, so a realm of another face never maps to `default`. Where the island cannot tell
 * which face calls (`caller` null), nothing maps and no realm names a face.
 */
export function faceRealmsOf(projections: string, faces: { readonly caller: Lit | null; readonly others: readonly Lit[] }): { readonly own: Record<string, string>; readonly others: string[] } {
  const own: Record<string, string> = {};
  const others: string[] = [];
  if (faces.caller === null) return { own, others };
  const labels = () => labelledRelations(projections).map((r) => readFaceLabel(r, projections));
  const mine = petnameOf(projections, faces.caller, labels);
  if (mine !== null) own[mine] = DAEMON_SPACE;
  for (const face of faces.others) {
    const name = petnameOf(projections, face, labels);
    if (name !== null && name !== mine) others.push(name);
  }
  return { own, others };
}

/** The island's own reader: the house root names the label shelf, read at each call. */
export const houseFaceRealms = (faces: { readonly caller: Lit | null; readonly others: readonly Lit[] }) => faceRealmsOf(larHouseRoot(), faces);
