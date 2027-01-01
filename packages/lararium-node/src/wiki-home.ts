/**
 * wiki-home — WHERE A WIKI'S WORD LEADS ON DISK, read by one function for every road that starts from the word: the mirrors, the
 * pour, a face's private folders and a retire. The word alone names no wiki, since two faces may each make a `notes`; the worn
 * face says whose is meant, so the answer takes that face's folder beside the word.
 *
 * A HANDED WIKI RESTS WHERE ITS MAKER KEEPS IT. Its reader runs it under a slug computed from the maker and the word
 * (`handed-wiki`). Where the maker lives in this house, that slug leads to the maker's own folder of the word, so one folder answers
 * one shared layer whichever face wears. Where the maker lives elsewhere, the wiki rests in a realm of its own, `<maker>-<word>`.
 * The house's face labels and realm labels hold both halves of the slug, so no other record says which is which.
 *
 * A NAME THE RUNTIME HOLDS AND A NAME THE DISK HOLDS MEET HERE. A wiki a face made runs under its id and rests in a folder of its word
 * (`folder-marks`). Each function takes either name; the labels, the folders and the answers of this module speak the folder's word alone.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, renameSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { spokenName } from "@lararium/mesh/names-at-the-shore";
import { calledOf, handedSlugOf, type HandedWiki } from "@lararium/mesh/handed-wiki";
import type { RealmWord } from "@lararium/mesh/island";
import { shortKey } from "@lararium/mesh/name-for";
import { readFaceLabelsHere } from "./face-labels.js";
import { DAEMON_SHELF_SLUG, ENTITY_SHELVES, FACES_PROJECTION_DIR, faceRoot, faceSegmentRefusal, isPrivateProjectionSlug } from "./bag-paths.js";
import { folderWordOf, idAtFolder, marksHere, unmarkFolder } from "./folder-marks.js";
import { ensureRealmLabel, markWikiFounded, readRealmLabels, realmPlacement, unmarkWikiFounder, wikiOwnerOf } from "./realm-labels.js";

/** The owner root a wiki's folders rest under: whose it is, the folder's name, and the shelf each plane lays on. */
export interface WikiHome {
  readonly holder: "face" | "realm";
  readonly pet: string;
  /** The name of the wiki's own folder on each shelf. */
  readonly word: string;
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
export const sameFace = (founder: string, face: { readonly folder: string; readonly petname?: string | undefined }): boolean =>
  founder === face.petname || founder.normalize("NFC") === face.folder;

/** Each wiki word a face of this house may have made: one its own root declares, and one a realm label names it the founder of. */
function wordsMadeBy(root: string, face: { readonly petname: string }): string[] {
  const folder = face.petname.normalize("NFC");
  return [...new Set([
    ...marksHere(root).filter((one) => one.petname === face.petname).map((one) => one.word),
    ...names(join(root, FACES_PROJECTION_DIR, folder, ENTITY_SHELVES.wikis)).filter((word) => WIKI_WORD.test(word) && word !== DAEMON_SHELF_SLUG),
    ...readRealmLabels(root).flatMap((l) => l.realms).filter((r) => r.owner !== undefined && sameFace(r.owner, { folder, petname: face.petname })).map((r) => r.slug),
  ])];
}

/** The slug a face's own wiki of this word runs under: its id where a mark says it, else the word. */
const ownSlug = (root: string, face: { readonly petname: string; readonly relation: string }, word: string): string =>
  idAtFolder(root, { folder: face.petname, petname: face.petname, relation: face.relation }, word) ?? word;
/** The face whose own wiki runs under this id, with the folder's word; null where no mark holds the id. */
const ownAt = (root: string, slug: string): { readonly folder: string; readonly word: string } | null => marksHere(root).find((one) => one.id === slug) ?? null;

/** The face of this house that made the wiki a computed slug names, by its folder, with the word it made it under; null where none did. */
export function madeHere(root: string, slug: string): { readonly folder: string; readonly word: string } | null {
  if (!/-[0-9a-f]{10}$/.test(slug)) return null;
  for (const face of readFaceLabelsHere(root)) {
    const word = wordsMadeBy(root, face).find((one) => handedSlugOf(face.relation, ownSlug(root, face, one)) === slug);
    if (word !== undefined) return { folder: face.petname.normalize("NFC"), word };
  }
  return null;
}

/** The slug the worn face runs a wiki under, given who made it: its id for its own where a mark holds one, else the word; the computed slug for another face's. */
export function runsUnder(root: string, word: string, maker: string | undefined, worn: string | null): string {
  if (worn === null || isPlaceWiki(word) || isPrivateProjectionSlug(word)) return word;
  if (maker === undefined || sameFace(maker, { folder: worn })) return idAtFolder(root, { folder: worn }, word) ?? word;
  const face = readFaceLabelsHere(root).find((f) => sameFace(maker, { folder: f.petname.normalize("NFC"), petname: f.petname }));
  return face === undefined ? word : handedSlugOf(face.relation, ownSlug(root, face, word));
}

/** Each wiki of this house's faces by the names a reader may type: under its maker, under the realm that holds it, with the slug it runs under. */
export function handedWords(root: string): RealmWord[] {
  const labels = readRealmLabels(root), out: RealmWord[] = [];
  for (const face of readFaceLabelsHere(root)) for (const word of wordsMadeBy(root, face)) {
    const space = handedSlugOf(face.relation, ownSlug(root, face, word)), realm = labels.find((l) => l.realms.some((r) => r.slug === word && r.owner !== undefined && sameFace(r.owner, { folder: face.petname.normalize("NFC"), petname: face.petname })));
    out.push({ owner: spokenName(face.petname), slug: word, space, maker: true });
    if (realm !== undefined && realm.petName !== spokenName(face.petname)) out.push({ owner: realm.petName, slug: word, space });
  }
  return out;
}

/**
 * A HANDED WIKI TAKES ITS PLACE ON DISK before anything lays there: its maker's own folder where the maker lives in this house, a realm
 * named `<maker>-<word>` where it does not, the word its maker published where they named one. Run again it changes nothing.
 */
export function settleHandedWiki(root: string, { slug, word, maker, handle }: HandedWiki): void {
  const face = readFaceLabelsHere(root).find((f) => f.relation === maker);
  if (face === undefined) ensureRealmLabel(root, slug, { word, maker, name: `by-${shortKey(maker)}-${calledOf({ word, ...(handle !== undefined ? { handle } : {}) })}`.toLowerCase().slice(0, 63) });
  else if (madeHere(root, slug) === null) settleOwnWiki(root, word, { folder: face.petname.normalize("NFC"), petname: face.petname });
}

/**
 * THE HOME OF THE WIKI `worn` MEANS BY `word`. A folder `faces/<worn>/wikis/<word>/` says the worn face made one of its own, and
 * that answers first. Else the word means its founder's (the realm label names who): in the founder's own root where a folder there
 * declares it, and in the realm the label names otherwise. Where no label names a founder, the first face whose root declares the
 * word answers. Null where nothing holds the word. A handed wiki's computed slug answers with its maker's home.
 */
export function wikiHomeOf(root: string, word: string, worn: string | null): WikiHome | null {
  const made = ownAt(root, word) ?? madeHere(root, word);
  if (made !== null) return wikiHomeOf(root, made.word, made.folder);
  const declaring = declaringFaces(root, word), founder = declaring.length > 0 ? wikiOwnerOf(root, word) : undefined;
  const face = declaring.find((f) => f === worn) ?? (founder === undefined ? declaring[0] : declaring.find((folder) => sameFace(founder, { folder })));
  if (face !== undefined) return { holder: "face", pet: face, word, shelf: (plane) => resolve(root, FACES_PROJECTION_DIR, face, ENTITY_SHELVES[plane]) };
  const placement = realmPlacement(root), wikis = placement.wikisBase(word), bags = placement.bagsBase(word), base = wikis ?? bags;
  if (base === null) return null;
  return { holder: "realm", pet: basename(dirname(base)), word, shelf: (plane) => plane === "wikis" ? wikis : bags };
}

/**
 * WHETHER A FACE'S OWN HAND FILLS THE FOLDER OF A WIKI it runs under `slug`: the folder rests in that face's root, or in the realm whose
 * label names that face its founder. Two faces may stand lit at once, and one island writes a folder: another maker's folder waits for the seat.
 */
export function fillsFolder(root: string, slug: string, face: { readonly folder: string; readonly petname?: string | undefined }): boolean {
  if (isPlaceWiki(slug) || isPrivateProjectionSlug(slug) || madeHere(root, slug) !== null) return false;
  const own = ownAt(root, slug);
  if (own !== null) return own.folder === face.folder && fillsFolder(root, own.word, face);
  const home = wikiHomeOf(root, slug, face.folder);
  if (home?.holder === "face") return home.pet === face.folder;
  const founder = wikiOwnerOf(root, slug);
  return founder !== undefined && sameFace(founder, face);
}

/** Whether the worn face keeps its own wiki of this word in its own root, apart from any realm's. */
export const keepsItsOwn = (root: string, slug: string, worn: string | null): boolean => {
  const own = ownAt(root, slug), word = own?.word ?? slug;
  if (own !== null && own.folder !== worn) return false;
  const home = worn === null || madeHere(root, word) !== null ? null : wikiHomeOf(root, word, worn);
  return home?.holder === "face" && home.pet === worn;
};

/**
 * A FACE'S OWN WIKI TAKES ITS PLACE ON DISK, told as the face makes it and again at each wear for the wikis its catalog says it made
 * (a second device hears of them by sync alone). The first maker of a word names the realm label's founder. A face whose word another
 * founder already holds takes a folder in its own root, so two makers' files never share one. Run again it changes nothing.
 */
export function settleOwnWiki(root: string, slug: string, face: { readonly folder: string; readonly petname?: string | undefined }): "founder" | "own-folder" | "stands" {
  const word = folderWordOf(root, slug);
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
  const word = folderWordOf(root, slug), base = wikiHomeOf(root, slug, worn)?.shelf("wikis") ?? null;
  const id = word !== slug ? slug : worn === null ? null : idAtFolder(root, { folder: worn }, word);
  if (worn !== null) unmarkWikiFounder(root, word, worn);
  if (id !== null) unmarkFolder(root, id);
  if (base === null) return null;
  const from = join(base, word);
  if (names(from).length === 0) return null;
  const to = `${from}.retired-${tag}`;
  renameSync(from, to);
  return { from, to };
}
