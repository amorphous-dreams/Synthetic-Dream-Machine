/**
 * face-labels — what a face relation wore, in plaintext where a re-founding never reaches: its pet-name (the LABEL).
 *
 * A face's private mirrors key by its PET NAME (`faces/<pet name>/`, `bag-paths.ts`), so a re-found finds them where they stand.
 * A re-founding clears the hearth (the sealed records that held the pet-name) and keeps `faces/` and `config/`, so the label names
 * which relation wore which pet name (and the face-segment rule reads every other face's name off it):
 * `<root>/config/face-labels/<F>.json` holds `{ relation, petname, handleIndex }`.
 *
 * WHO WRITES. The VESSEL writes it whenever a face stands (`openNodeVessel`), off its sealed pet-name, so it stays true with no
 * CLI door running; the CLI's face reads (`liveFaces`) write it too.
 *
 * THE SHAPE IS SHARED. The label's bytes, its validation and the write-or-not decision live in `@lararium/mesh`
 * `face-label.ts`, which the browser vessel binds too (`browser-face-labels.ts`, its origin-private file system); this
 * module binds them to the node's house root (`config/face-labels/`), synchronously, so a face founded on either device leaves one record.
 *
 * It sits under neither `wikis/` nor `bags/`, so no mirror grant names it: no projector, census, ingest or export walks
 * it as a carrier. When a former face's folders move to ashes, its label moves with them.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import {
  FACE_LABELS_DIR,
  FACE_LABEL_SCHEMA,
  faceLabelFileName,
  faceLabelBytes,
  parseFaceLabel,
  faceLabelToWrite,
  isFaceLabelRelation,
  formerLabel,
  FORMER_FACE,
  faceLabelRelationOfFile,
  type FaceLabel,
  type FaceLabelInput,
} from "@lararium/mesh/face-label";
import { petNameOn, speakFacesBy } from "@lararium/mesh/face-who";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { larHouseRoot } from "./vessel-paths.js";
import { faceSegmentRefusal, LABEL_SHELF_CLASS, type FaceSegmentCode, type FaceSite } from "./bag-paths.js";

export { FACE_LABELS_DIR, FACE_LABEL_SCHEMA, type FaceLabel };

/** `<root>/config/face-labels`: `root` names the house root, the one the face roots stand under (`faces/`). */
export function faceLabelsDir(projections: string): string {
  return join(projections, LABEL_SHELF_CLASS, FACE_LABELS_DIR);
}

/** `<root>/config/face-labels/<F>.json`. */
export function faceLabelPath(relation: string, projections: string): string {
  return join(faceLabelsDir(projections), faceLabelFileName(relation));
}

/** The label a relation holds, or null where none stands or its bytes name no label. */
export function readFaceLabel(relation: string, projections: string): FaceLabel | null {
  let bytes: string;
  try { bytes = readFileSync(faceLabelPath(relation, projections), "utf8"); } catch { return null; }
  return parseFaceLabel(bytes, relation);
}

/**
 * Write one face's label. A label that already says the same thing takes no write; one that names another pet-name takes the
 * present one. Never throws: a label serves as an aid, and no standing face fails over it. Answers whether it wrote.
 */
export function writeFaceLabel(face: FaceLabelInput, projections: string): boolean {
  if (!isFaceLabelRelation(face.relation)) return false;
  const label = faceLabelToWrite(readFaceLabel(face.relation, projections), face);
  if (label === null) return false;
  try {
    mkdirSync(faceLabelsDir(projections), { recursive: true });
    atomicWriteFileSync(faceLabelPath(label.relation, projections), faceLabelBytes(label), undefined, { mode: 0o600 });
    return true;
  } catch { return false; }
}

/** A hearth gets founded, and no face stands in it yet: each label an earlier one left gives up its ordinal and keeps its name. */
export function retireFaceLabels(projections: string): void {
  for (const relation of labelledRelations(projections)) {
    const label = readFaceLabel(relation, projections);
    if (label !== null) writeFaceLabel(formerLabel(label), projections);
  }
}

/** The one pet name this house's labels give a handle, or null where none stands or two disagree. */
export function labelledFaceName(handleIndex: number, projections: string = larHouseRoot()): string | null {
  return petNameOn(labelledRelations(projections).flatMap((r) => readFaceLabel(r, projections) ?? []), handleIndex);
}

/** Seat this thread's reader of pet names (`face-who`). It reads the shelf at each ask, so a renaming speaks at once. */
export const speakFacesFromShelf = (): void => { speakFacesBy((handleIndex) => labelledFaceName(handleIndex)); };

/** Every face label this house holds: each face's relation and the pet name it wears here. A face that stands comes before the labels an
 *  earlier founding left, so whoever looks a name up meets the person who wears it now. */
export function readFaceLabelsHere(projections: string): FaceLabel[] {
  return labelledRelations(projections).flatMap((relation) => readFaceLabel(relation, projections) ?? []).filter((label) => label.petname !== "" && faceSegmentRefusal(label.petname) === null)
    .sort((a, b) => Number(a.handleIndex === FORMER_FACE) - Number(b.handleIndex === FORMER_FACE));
}

/** Every relation a label stands for. */
export function labelledRelations(projections: string): string[] {
  try { return readdirSync(faceLabelsDir(projections)).flatMap((n) => faceLabelRelationOfFile(n) ?? []).sort(); }
  catch { return []; }
}

/**
 * THE FACE'S SITE: its relation and the folder its pet name makes (`faces/<pet name>`), or why it makes none, by name. The other
 * faces' segments come off the label shelf: a label under another relation that carries this very pet name names a former
 * instance of this face (a re-found mints a new relation under the same pet name), so it never collides; a label whose pet name
 * folds onto this one without matching it refuses (`face-segment-collision`), since no two faces share a root.
 */
export function faceSiteOf(face: FaceLabelInput, projections: string): { readonly site: FaceSite } | { readonly refused: { readonly code: FaceSegmentCode; readonly why: string } } {
  const others: string[] = [];
  for (const r of labelledRelations(projections)) {
    if (r === face.relation) continue;
    const label = readFaceLabel(r, projections);
    if (label === null || label.handleIndex === FORMER_FACE || label.petname.normalize("NFC") === face.petname?.normalize("NFC")) continue;
    if (faceSegmentRefusal(label.petname) === null) others.push(label.petname.normalize("NFC"));
  }
  const refused = faceSegmentRefusal(face.petname, others);
  if (refused !== null) return { refused };
  if (!isFaceLabelRelation(face.relation)) return { refused: { code: "face-segment-empty", why: "a face with no relation names no private plane yet" } };
  return { site: { relation: face.relation, segment: face.petname!.normalize("NFC") } };
}

/**
 * A PET-NAME ANOTHER FACE OF THIS HEARTH WEARS, read before any founding or naming mints a byte: the label whose pet name makes
 * the same folder as `petname` (exactly, or folding onto it without case) at ANOTHER ordinal that stands in this hearth's floor
 * index (`standing`). Two such faces would share one disk root (`faces/<pet name>/`), so the act refuses by name. A label at the
 * same ordinal names this face's own former instance (a re-found keeps the pet name), and a label at an ordinal no face stands at
 * names a face that left: neither collides. Answers each colliding label, or an empty list.
 */
export function petnameWornElsewhere(petname: string, handleIndex: number, standing: ReadonlySet<number>, projections: string): FaceLabel[] {
  const out: FaceLabel[] = [];
  for (const r of labelledRelations(projections)) {
    const label = readFaceLabel(r, projections);
    if (label === null || label.handleIndex === handleIndex || !standing.has(label.handleIndex)) continue;
    const same = label.petname.normalize("NFC") === petname.normalize("NFC") || faceSegmentRefusal(petname, [label.petname])?.code === "face-segment-collision";
    if (same) out.push(label);
  }
  return out;
}

/** The sentence a pet-name collision refuses with: the names, the ordinals, the label files, and the two cures. */
export function petnameCollisionWhy(petname: string, handleIndex: number, worn: readonly FaceLabel[], projections: string): string {
  const named = worn.map((l) => `h${l.handleIndex} (${faceLabelPath(l.relation, projections)})`).join(", ");
  return `face-petname-collision: the pet name ${JSON.stringify(petname)} for h${handleIndex} makes the folder another face of this hearth wears: ${named}; two faces never share one disk root, so nothing minted. Name h${handleIndex} another pet name, or, where that label names a face that left, move its label file aside first.`;
}

/** Move a file under face-labels to `dest`; nothing where none stands or `dest` stands. Answers whether it moved. */
export function moveFaceLabelFile(from: string, dest: string): boolean {
  if (!existsSync(from) || existsSync(dest)) return false;
  renameSync(from, dest);
  return true;
}
