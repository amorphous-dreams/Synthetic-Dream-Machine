/**
 * face-realm-folders — A FACE'S PRIVATE LAYERS REST UNDER THE REALM THAT HOLDS THEIR WIKI (operator, 2026-12-28): two realms may
 * each hold a wiki of one name, so `faces/<face>/<realm>/wikis/<wiki>/{personal,temp}/` names all three. The daemon wiki
 * itself stays at `faces/<face>/wikis/daemon/`, its realm unspoken; a wiki no realm label names (one a face's own shelf declares,
 * one that rests beside its canon source) takes the word `daemon`.
 *
 * ONE FOLDER ANSWERS ONE LAYER'S DOCUMENT. The realm labels give each wiki word one realm, and the folder follows that answer; a
 * second folder for the same layer pours nothing and names itself (`settleFaceFolders`, `poolIngestPorts` `realmOf`).
 *
 * A FACE'S `draft/` FOLDER EMPTIES INTO THE `personal/` BESIDE IT: a draft rests in its wiki's working or personal layer now, and
 * those words were typed where one face alone read them, so they stay with that face. Moved once, a draft a person closes stays closed.
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, statSync } from "node:fs";
import { dirname, join, posix, sep } from "node:path";
import { DAEMON_SHELF_SLUG, FACE_ROOT_SHELVES, FACE_UNNAMED_SHELVES, FACES_PROJECTION_DIR, facePrivateFolders, facePrivatePlaceOf, facePrivateRel, faceSegmentRefusal, houseIgnored, TEMP_LAYER_DIR, type FacePrivatePlace } from "./bag-paths.js";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import { folderWordOf, marksHere } from "./folder-marks.js";
import { commitFaceMoves } from "./pool-tree.js";
import { carryFolder, syncedPath, syncedTreeKey, type SyncedTree } from "./synced-tree.js";
import { wikiHomeOf } from "./wiki-home.js";

/** The realm folder a wiki's private layers rest under inside the root of `face`: the folder its realm stands at now, or null where
 *  no label names the wiki yet. */
export function faceRealmOf(projections: string, slug: string, face: string | null): string | null {
  const home = wikiHomeOf(projections, slug, face);
  if (home?.holder === "face") return DAEMON_SHELF_SLUG;
  return home?.shelf("wikis") == null ? null : home.pet;
}

/** The word a wiki's private folder takes inside the root of `face`: the word its own folder wears, and its id where a sibling keeps it in
 *  a root of their own, since no realm stands there to part two wikis of one word. */
export function facePrivateWord(projections: string, slug: string, face: string | null): string {
  const home = wikiHomeOf(projections, slug, face);
  return home?.holder === "face" && home.pet !== face?.normalize("NFC") ? slug : folderWordOf(projections, slug);
}

/** The wiki a private folder holds, or the realm that holds the wiki its word names, where that wiki's layer rests in another folder. */
export type WikiAtPlace = { readonly slug: string } | { readonly heldBy: string };

/**
 * A PRIVATE FOLDER'S PLACE LEADS BACK TO THE WIKI LAID THERE. Realm and word answer together, since a sibling's `notes` and the reader's own
 * wear one word: the wiki whose folder rests exactly here (`faceRealmOf`, `facePrivateWord`). Where none does, the word means the reader's own.
 */
export function wikiAtPlace(projections: string, at: Pick<FacePrivatePlace, "realm" | "slug">, face: string, realmOf: (slug: string) => string | null = (slug) => faceRealmOf(projections, slug, face)): WikiAtPlace {
  const marks = marksHere(projections).filter((one) => one.word === at.slug);
  const here = marks.find(({ id }) => facePrivateWord(projections, id, face) === at.slug && realmOf(id) === at.realm);
  if (here !== undefined) return { slug: here.id };
  const slug = marks.find((one) => one.folder === face.normalize("NFC"))?.id ?? at.slug, realm = realmOf(slug);
  return realm === null || realm === at.realm ? { slug } : { heldBy: realm };
}

/** The marked wiki the house last agreed a folder's files with, or null where nothing below it was agreed. */
function wikiAgreed(projections: string, tree: SyncedTree, dir: string): string | null {
  const below = syncedPath(dir) + sep, marked = new Set(marksHere(projections).map((one) => one.id));
  for (const { bagId, base } of [...tree.entries(), ...tree.shadows().entries()]) if (base.path.startsWith(below)) {
    const slug = wikiSlotOf(bagId)?.slug;
    if (slug !== undefined && marked.has(slug)) return slug;
  }
  return null;
}

/** What a settle did: each folder it moved with the agreements that went along, and each it left standing, by why. */
export interface FaceSettle {
  readonly moved: ReadonlyArray<{ readonly from: string; readonly to: string; readonly bases: number }>;
  readonly held: readonly string[];
}

const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const dirs = (p: string): string[] => { try { return readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort(); } catch { return []; } };
/** Drops a folder that holds no file, its empty folders with it; one that holds a file keeps the folders that lead to it. */
const dropEmpty = (p: string): boolean => {
  for (const d of dirs(p)) dropEmpty(join(p, d));
  try { rmdirSync(p); return true; } catch { return false; }
};

/** Every file below `dir`, posix paths, sorted. */
export const filesUnder = (dir: string, at = ""): string[] => readdirSync(join(dir, at), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap((e) => e.isDirectory() ? filesUnder(dir, posix.join(at, e.name)) : [posix.join(at, e.name)]);

/**
 * One wiki's `draft/` folder empties into the `personal/` folder beside it: each file with its sidecar, its old agreement forgotten, so
 * the ordinary pour reads it as words the personal layer never met. A name `personal/` already holds stays in `draft/`, named.
 */
function foldDrafts(root: string, at: FacePrivatePlace, tree: SyncedTree): { readonly pairs: Array<{ from: string; to: string }>; readonly held: string[] } {
  const was = facePrivateRel(at), now = facePrivateRel({ ...at, layer: "personal" }), pairs: Array<{ from: string; to: string }> = [], held: string[] = [];
  const files = filesUnder(join(root, was)), all = new Set(files), below = syncedPath(join(root, was)) + sep;
  const agreed = [tree, tree.shadows()].flatMap((book) => book.entries().filter(({ base }) => base.path.startsWith(below)).map(({ bagId, uri, base }) => ({ book, key: syncedTreeKey(bagId, uri), path: base.path })));
  for (const file of files) {
    if (houseIgnored(file) !== null || (file.endsWith(".meta") && all.has(file.slice(0, -".meta".length)))) continue;
    const family = [file, ...(all.has(`${file}.meta`) ? [`${file}.meta`] : [])];
    const taken = family.find((f) => existsSync(join(root, now, f)));
    if (taken !== undefined) { held.push(`${join(root, was, file)}: ${join(root, now, taken)} already stands; the draft waits here, unread, for a hand`); continue; }
    for (const f of family) {
      const from = join(root, was, f), to = join(root, now, f);
      for (const { book, key, path } of agreed) if (path === syncedPath(from)) book.deleteAt(key, path);
      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);
      pairs.push({ from: posix.join(was, f), to: posix.join(now, f) });
    }
  }
  dropEmpty(join(root, was));
  return { pairs, held };
}

/**
 * THE QUIET POINT'S MOVES inside every face root: a private layer's folder standing anywhere but under its wiki's realm moves there
 * in one rename, its agreements with it (`SyncedTree.movePaths`), and the face's one tree commits the moves together. The
 * agreements move first, so a stop between the two steps finishes at the next settle. AFTER THE RENAME EVERY AGREEMENT THAT HAD
 * ITS FILE STILL HAS IT, or the folder and its agreements go back and the folder reads as held: a move never makes a file read as
 * deleted. A place already holding a folder moves nothing and names itself. An empty folder leaves. Run it only where no vessel
 * holds the folders, after `settleRealmMoves`. The folder's agreements say whose wiki it holds, and its place where none stand.
 * `realmOf` answering null leaves a folder where it stands: no label names its wiki yet.
 */
export function settleFaceFolders(projections: string, tree: SyncedTree, realmOf: (slug: string, face: string) => string | null = (slug, face) => faceRealmOf(projections, slug, face)): FaceSettle {
  const moved: Array<{ from: string; to: string; bases: number }> = [], held: string[] = [];
  const faces = join(projections, FACES_PROJECTION_DIR);
  for (const face of dirs(faces)) {
    if (faceSegmentRefusal(face) !== null) continue;
    const root = join(faces, face), pairs: Array<{ from: string; to: string }> = [];
    const standing: Array<{ rel: string; slug: string; layer: FacePrivatePlace["layer"] }> = [
      ...Object.entries(FACE_UNNAMED_SHELVES).flatMap(([was, layer]) => dirs(join(root, was)).map((slug) => ({ rel: `${was}/${slug}`, slug, layer }))),
      ...facePrivateFolders(root).map((at) => ({ rel: facePrivateRel(at), slug: at.slug, layer: at.layer })),
    ];
    for (const { rel, slug, layer } of standing) {
      const from = join(root, rel);
      if (dropEmpty(from)) continue;
      const placed = facePrivatePlaceOf(rel), stands = placed === null ? null : wikiAtPlace(projections, placed, face, (wiki) => realmOf(wiki, face));
      const agreed = wikiAgreed(projections, tree, from);
      // A WORD TWO FACES WEAR NAMES NO ONE WIKI. Nothing agreed and no realm of this name: moved on a guess, the pages would read as the wrong wiki's own.
      if (agreed === null && stands !== null && "heldBy" in stands && marksHere(projections).some((one) => one.word === slug && one.folder !== face.normalize("NFC"))) {
        held.push(`${from}: more than one face here keeps a "${slug}", and nothing says whose these private pages sit beside; move the folder by hand`); continue;
      }
      const wiki = agreed ?? (stands !== null && "slug" in stands ? stands.slug : slug);
      const realm = realmOf(wiki, face);
      if (realm === null) continue;
      const to = facePrivateRel({ realm, slug: facePrivateWord(projections, wiki, face), layer });
      if (to === rel) continue;
      const at = join(root, to);
      if (isDir(at) && !dropEmpty(at)) { held.push(`${from}: ${at} already stands, and one folder answers a layer; move one aside by hand`); continue; }
      const { bases, why } = carryFolder(tree, from, at);
      if (why !== null) { held.push(`${from}: ${why}; it stays where it stood`); continue; }
      moved.push({ from, to: at, bases });
      if (layer !== TEMP_LAYER_DIR) pairs.push({ from: rel, to });
    }
    for (const at of facePrivateFolders(root)) if (at.layer === "draft") {
      const fold = foldDrafts(root, at, tree);
      if (fold.pairs.length > 0) moved.push({ from: join(root, facePrivateRel(at)), to: join(root, facePrivateRel({ ...at, layer: "personal" })), bases: 0 });
      pairs.push(...fold.pairs); held.push(...fold.held);
    }
    for (const was of Object.keys(FACE_UNNAMED_SHELVES)) dropEmpty(join(root, was));
    for (const realm of dirs(root)) if (!FACE_ROOT_SHELVES.includes(realm)) dropEmpty(join(root, realm));
    try { commitFaceMoves(root, pairs); }
    catch (e) { held.push(`${root}: the moves stand on disk, and its tree took no commit (${e instanceof Error ? e.message : String(e)})`); }
  }
  return { moved, held };
}
