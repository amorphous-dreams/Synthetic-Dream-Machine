/**
 * folder-marks — the folder marks (`@lararium/mesh` `wiki-folder.ts`) bound to this house's disk: `<root>/config/folder-marks/<relation>.json`,
 * one file a face, beside the face labels. A founding clears the hearth and keeps `config/`, so a folder leads to the wiki it held before.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spellsId } from "@lararium/mesh/place-book";
import { FOLDER_MARKS_DIR, folderMarksBytes, markTaken, parseFolderMarks, type MarkedFolder } from "@lararium/mesh/wiki-folder";
import { LABEL_SHELF_CLASS } from "./bag-paths.js";
import { readFaceLabelsHere } from "./face-labels.js";
import { atomicWriteFileSync } from "./fs-atomic.js";

export type { MarkedFolder };
/** A face as a folder act names it. `relation` tells two cards of one pet name apart; without it every card of the name answers. */
export interface FolderFace { readonly folder: string; readonly petname?: string | undefined; readonly relation?: string | null | undefined }

const pathOf = (root: string, relation: string): string => join(root, LABEL_SHELF_CLASS, FOLDER_MARKS_DIR, `${relation}.json`);

/** A face's marks as its file holds them: none where no file stands, and null where the file stands and says nothing a mark says. */
function readMarks(root: string, relation: string): MarkedFolder[] | null {
  let bytes: string;
  try { bytes = readFileSync(pathOf(root, relation), "utf8"); } catch (error) { return (error as NodeJS.ErrnoException).code === "ENOENT" ? [] : null; }
  return parseFolderMarks(bytes, relation);
}
/** The folders one face's wikis rest in, in the order they took them. */
export const markedFolders = (root: string, relation: string): MarkedFolder[] => readMarks(root, relation) ?? [];
/** Whether a face's marks stand on disk and nobody can read them: a folder then names no wiki, and a wiki made for it might be its second. */
export const marksTorn = (root: string, relation: string): boolean => readMarks(root, relation) === null;

const write = (root: string, relation: string, folders: readonly MarkedFolder[]): void => {
  const path = pathOf(root, relation);
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteFileSync(path, folderMarksBytes(relation, folders), undefined, { mode: 0o600 });
};

/** Each mark of this house with the face that holds it. */
export const marksHere = (root: string): ReadonlyArray<MarkedFolder & { readonly relation: string; readonly folder: string; readonly petname: string }> =>
  readFaceLabelsHere(root).flatMap(({ relation, petname }) => markedFolders(root, relation).map((one) => ({ ...one, relation, petname, folder: petname.normalize("NFC") })));

const wears = (face: FolderFace) => (one: { readonly relation: string; readonly folder: string; readonly petname: string }): boolean =>
  (one.folder === face.folder.normalize("NFC") || one.petname === face.petname) && (face.relation == null || one.relation === face.relation);

/** The id of the wiki a face's folder of this word holds, or null where no mark says. */
export const idAtFolder = (root: string, face: FolderFace, word: string): string | null =>
  marksHere(root).find((one) => one.word === word && wears(face)(one))?.id ?? null;

/** The id a folder of this word is marked with, whichever face marked it. */
export const idMarkedAt = (root: string, word: string): string | null => marksHere(root).find((one) => one.word === word)?.id ?? null;

/** What a folder of this word held under this person's earlier cards: the marks a new card's own mark takes the place of. */
export const formerIdsAt = (root: string, face: FolderFace, word: string): string[] =>
  face.relation == null ? [] : marksHere(root).filter((one) => one.word === word && one.relation !== face.relation && wears({ ...face, relation: undefined })(one)).map((one) => one.id);

/** The folder a wiki rests in, by its id; any other name, and an id no mark holds, as it stands. */
export const folderWordOf = (root: string, slug: string): string => spellsId(slug) ? marksHere(root).find((one) => one.id === slug)?.word ?? slug : slug;

/**
 * Say which folder holds a wiki, and answer the folder's word. A mark that stands answers as it stands. A card of the same pet name that
 * marked this word before gives it up: the folder's pages now pour into this card's wiki.
 */
export function markFolder(root: string, face: FolderFace, { id, word }: MarkedFolder): string {
  const cards = readFaceLabelsHere(root).map(({ relation, petname }) => ({ relation, petname, folder: petname.normalize("NFC") })).filter(wears({ ...face, relation: undefined }));
  const card = face.relation == null ? cards.at(-1) : cards.find((one) => one.relation === face.relation);
  // Bytes nobody can read stay for a person to weigh, so nothing writes over them.
  const held = card === undefined ? null : readMarks(root, card.relation), taken = held && markTaken(held, { id, word });
  if (card === undefined || !held || !taken) return id;
  // This card's mark rests first, and every ask clears the earlier cards' marks: a stop between the two writes leaves the folder marked.
  if (!held.includes(taken)) write(root, card.relation, [...held, taken]);
  for (const other of cards) {
    const theirs = other.relation === card.relation ? [] : markedFolders(root, other.relation);
    if (theirs.some((one) => one.word === taken.word)) write(root, other.relation, theirs.filter((one) => one.word !== taken.word));
  }
  return taken.word;
}

/** A folder that stepped aside holds its wiki no more. */
export function unmarkFolder(root: string, id: string): void {
  for (const one of marksHere(root)) if (one.id === id) write(root, one.relation, markedFolders(root, one.relation).filter((mark) => mark.id !== id));
}
