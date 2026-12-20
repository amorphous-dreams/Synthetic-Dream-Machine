/**
 * face-realms — EACH LIT FACE'S REALM, BOUND TO ITS DAEMON WIKI (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki).
 *
 * `<realm>:lar:///x` names a face's realm with a blank wiki, and the address fold reads that as the face's daemon wiki, whose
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
 * The faces' realms as the caller sees them (lit-faces; faces-are-one-human): the caller's own pet name bound to its daemon wiki
 * (`own`) and its ordinal (`self`), each other lit face's pet name bound to its ordinal (`lit`, a realm that folds to a visit), and
 * the pet names the shelf holds for faces that stand shut (`dark`, a realm that refuses `face-not-open`). Where the island cannot
 * tell which face calls (`caller` null), nothing maps.
 */
export function faceRealmsOf(projections: string, faces: { readonly caller: Lit | null; readonly others: readonly Lit[] }): { readonly own: Record<string, string>; readonly self: number | null; readonly lit: Record<string, number>; readonly dark: string[] } {
  const own: Record<string, string> = {};
  const lit: Record<string, number> = {};
  const dark: string[] = [];
  if (faces.caller === null) return { own, self: null, lit, dark };
  const shelf = labelledRelations(projections).map((r) => readFaceLabel(r, projections));
  const labels = () => shelf;
  const mine = petnameOf(projections, faces.caller, labels);
  if (mine !== null) own[mine] = DAEMON_SPACE;
  for (const face of faces.others) {
    const name = petnameOf(projections, face, labels);
    if (name !== null && name !== mine) lit[name] = face.handleIndex;
  }
  // A face the house holds that no lit face wears stands shut; a former instance of a lit face's pet name never counts.
  for (const label of shelf) {
    if (label !== null && label.petname !== mine && !(label.petname in lit) && !dark.includes(label.petname)) dark.push(label.petname);
  }
  return { own, self: faces.caller.handleIndex, lit, dark };
}

/** The island's own reader: the house root names the label shelf, read at each call. */
export const houseFaceRealms = (faces: { readonly caller: Lit | null; readonly others: readonly Lit[] }) => faceRealmsOf(larHouseRoot(), faces);
