/**
 * wiki-home — WHERE A WIKI'S WORD LEADS ON DISK, read by one function for every road that starts from the word: the mirrors, the
 * pour, a face's private folders and a retire. The word alone names no wiki, since two faces may each make a `notes`; the worn
 * face says whose is meant, so the answer takes that face's folder beside the word.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, renameSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { DAEMON_SHELF_SLUG, ENTITY_SHELVES, FACES_PROJECTION_DIR, faceRoot, faceSegmentRefusal, isPrivateProjectionSlug } from "./bag-paths.js";
import { markWikiFounded, realmPlacement, unmarkWikiFounder, wikiOwnerOf } from "./realm-labels.js";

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

/** A face as the disk and the labels spell it: its folder, and its pet name where the two could differ in form. */
const sameFace = (founder: string, face: { readonly folder: string; readonly petname?: string | undefined }): boolean =>
  founder === face.petname || founder.normalize("NFC") === face.folder;

/**
 * THE HOME OF THE WIKI `worn` MEANS BY `word`. A folder `faces/<worn>/wikis/<word>/` says the worn face made one of its own, and
 * that answers first. Else the word means its founder's (the realm label names who): in the founder's own root where a folder there
 * declares it, and in the realm the label names otherwise. Where no label names a founder, the first face whose root declares the
 * word answers. Null where nothing holds the word.
 */
export function wikiHomeOf(root: string, word: string, worn: string | null): WikiHome | null {
  const declaring = declaringFaces(root, word), founder = declaring.length > 0 ? wikiOwnerOf(root, word) : undefined;
  const face = declaring.find((f) => f === worn) ?? (founder === undefined ? declaring[0] : declaring.find((folder) => sameFace(founder, { folder })));
  if (face !== undefined) return { holder: "face", pet: face, shelf: (plane) => resolve(root, FACES_PROJECTION_DIR, face, ENTITY_SHELVES[plane]) };
  const placement = realmPlacement(root), wikis = placement.wikisBase(word), bags = placement.bagsBase(word), base = wikis ?? bags;
  if (base === null) return null;
  return { holder: "realm", pet: basename(dirname(base)), shelf: (plane) => plane === "wikis" ? wikis : bags };
}

/** Whether the worn face keeps its own wiki of this word in its own root, apart from any realm's. */
export const keepsItsOwn = (root: string, word: string, worn: string | null): boolean => {
  const home = worn === null ? null : wikiHomeOf(root, word, worn);
  return home?.holder === "face" && home.pet === worn;
};

/**
 * A FACE'S OWN WIKI TAKES ITS PLACE ON DISK, told as the face makes it and again at each wear for the wikis its catalog says it made
 * (a second device hears of them by sync alone). The first maker of a word names the realm label's founder. A face whose word another
 * founder already holds takes a folder in its own root, so two makers' files never share one. Run again it changes nothing.
 */
export function settleOwnWiki(root: string, word: string, face: { readonly folder: string; readonly petname?: string | undefined }): "founder" | "own-folder" | "stands" {
  if (isPlaceWiki(word) || isPrivateProjectionSlug(word) || keepsItsOwn(root, word, face.folder) && wikiOwnerOf(root, word) !== undefined) return "stands";
  const home = wikiHomeOf(root, word, face.folder), founder = wikiOwnerOf(root, word) ?? (home?.holder === "face" ? home.pet : undefined);
  if (founder === undefined || sameFace(founder, face)) return markWikiFounded(root, word, face.petname ?? face.folder) ? "founder" : "stands";
  mkdirSync(join(faceRoot(root, face.folder), ENTITY_SHELVES.wikis, word), { recursive: true });
  return "own-folder";
}

/**
 * A RETIRED WIKI'S FOLDER STEPS ASIDE (`lares wiki retire`): the folder of the wiki the worn face meant moves BY RENAME to
 * `<slug>.retired-<hex>` beside it, never deleted, so the next owner's working layer lays into a fresh folder and its catch-up
 * ingests none of the retired shell's files; the label drops that face as the founder. A folder that holds nothing, or none at all,
 * stays as it is (null). A folder beside a canon source (a checkout-sourced slug's) rests under no home here and never moves.
 */
export function setAsideRetiredWiki(root: string, slug: string, worn: string | null, tag: string = randomBytes(4).toString("hex")): { readonly from: string; readonly to: string } | null {
  if (!WIKI_WORD.test(slug)) return null;
  const base = wikiHomeOf(root, slug, worn)?.shelf("wikis") ?? null;
  if (worn !== null) unmarkWikiFounder(root, slug, worn);
  if (base === null) return null;
  const from = join(base, slug);
  if (names(from).length === 0) return null;
  const to = `${from}.retired-${tag}`;
  renameSync(from, to);
  return { from, to };
}
