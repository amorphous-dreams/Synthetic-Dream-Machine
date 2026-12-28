/**
 * wiki-home — WHERE A WIKI'S WORD LEADS ON DISK, read by one function for every road that starts from the word: the mirrors, the
 * pour, a face's private folders and a retire. The word alone names no wiki, since two faces may each make a `notes`; the worn
 * face says whose is meant, so the answer takes that face's folder beside the word.
 */
import { readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { DAEMON_SHELF_SLUG, ENTITY_SHELVES, FACES_PROJECTION_DIR, faceSegmentRefusal } from "./bag-paths.js";
import { realmPlacement } from "./realm-labels.js";

/** The owner root a wiki's folders rest under: whose it is, the folder's name, and the shelf each plane lays on. */
export interface WikiHome {
  readonly holder: "face" | "realm";
  readonly pet: string;
  /** The shelf a plane lays on; null where the realm labels place none. */
  shelf(plane: "wikis" | "bags"): string | null;
}

const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const names = (dir: string): string[] => { try { return readdirSync(dir).sort(); } catch { return []; } };

/** The faces whose own root holds a folder for this word; a word outside the grammar and the daemon wiki name none. */
function declaringFaces(root: string, word: string): string[] {
  if (!WIKI_WORD.test(word) || word === DAEMON_SHELF_SLUG) return [];
  const faces = join(root, FACES_PROJECTION_DIR);
  return names(faces).filter((face) => faceSegmentRefusal(face) === null && isDir(join(faces, face, ENTITY_SHELVES.wikis, word)));
}

/**
 * THE HOME OF THE WIKI `worn` MEANS BY `word`. A folder `faces/<face>/wikis/<word>/` declares its wiki under that face, and the
 * wiki's mirrors root in that face's own shelves whichever face wears, never in a realm no face named; the first face by name answers
 * where two hold the word. Every other wiki rests in the realm its label names. Null where neither stands.
 */
export function wikiHomeOf(root: string, word: string, _worn: string | null): WikiHome | null {
  const [face] = declaringFaces(root, word);
  if (face !== undefined) return { holder: "face", pet: face, shelf: (plane) => resolve(root, FACES_PROJECTION_DIR, face, ENTITY_SHELVES[plane]) };
  const placement = realmPlacement(root), wikis = placement.wikisBase(word), bags = placement.bagsBase(word), base = wikis ?? bags;
  if (base === null) return null;
  return { holder: "realm", pet: basename(dirname(base)), shelf: (plane) => plane === "wikis" ? wikis : bags };
}
