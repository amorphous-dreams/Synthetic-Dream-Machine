/**
 * wiki-folder — WHICH WIKI A FOLDER HOLDS, the rule every vessel with folders binds to its own store. A wiki runs under its id, and its
 * folder wears the word a person reads; each face's marks join the two.
 *
 * A mark rests beside the house's own labels, outside every mirror and share, and never in the folder: a copied folder would then claim the
 * wiki twice. A folder with no mark reads as its name does in the face's book of names (`place-book`), and the book alone says what a word means.
 *
 * A WIKI KEEPS THE FOLDER IT FIRST TOOK, whatever its person calls it later, and ONE FOLDER HOLDS ONE WIKI: a second wiki of a word takes
 * the word with the shortest counter that parts them.
 */
import { spellsId } from "./place-book.js";
import { WIKI_WORD } from "./realm-prefix.js";

const SCHEMA = "lar-folder-marks";
/** The shelf the marks rest on, one file a face, beside the face labels. */
export const FOLDER_MARKS_DIR = "folder-marks";

export interface MarkedFolder { readonly id: string; readonly word: string }

/** The bytes of one face's marks. */
export const folderMarksBytes = (relation: string, folders: readonly MarkedFolder[]): string => `${JSON.stringify({ schema: SCHEMA, relation, folders }, null, 2)}\n`;

/** One face's marks off their bytes, or null where the bytes say nothing a mark says. */
export function parseFolderMarks(bytes: string, relation: string): MarkedFolder[] | null {
  try {
    const held = JSON.parse(bytes) as { schema?: unknown; relation?: unknown; folders?: unknown };
    if (held.schema !== SCHEMA || held.relation !== relation || !Array.isArray(held.folders)) return null;
    const folders = held.folders as ReadonlyArray<{ id?: unknown; word?: unknown } | null>;
    return folders.every((one) => typeof one?.id === "string" && spellsId(one.id) && typeof one.word === "string" && WIKI_WORD.test(one.word)) ? folders.map((one) => ({ id: one!.id as string, word: one!.word as string })) : null;
  } catch { return null; }
}

/** The mark a wiki takes among those its face holds: the one that stands, or a new one on the nearest free word. Null where no id or no word names it. */
export function markTaken(held: readonly MarkedFolder[], { id, word }: MarkedFolder): MarkedFolder | null {
  if (!spellsId(id) || spellsId(word) || !WIKI_WORD.test(word)) return null;
  const stands = held.find((one) => one.id === id);
  if (stands) return stands;
  let free = word;
  for (let n = 2; held.some((one) => one.word === free); n += 1) free = `${word.slice(0, 63 - String(n).length - 1)}-${n}`;
  return { id, word: free };
}
