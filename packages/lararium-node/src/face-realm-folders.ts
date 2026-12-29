/**
 * face-realm-folders — A FACE'S PRIVATE LAYERS REST UNDER THE REALM THAT HOLDS THEIR WIKI (operator, 2026-12-28): two realms may
 * each hold a wiki of one name, so `faces/<face>/<realm>/wikis/<wiki>/{personal,temp}/` names all three. The daemon wiki
 * itself stays at `faces/<face>/wikis/daemon/`, its realm unspoken; a wiki no realm label names (one a face's own shelf declares,
 * one that rests beside its canon source) takes the word `daemon`.
 *
 * ONE FOLDER ANSWERS ONE LAYER'S DOCUMENT. The realm labels give each wiki word one realm, and the folder follows that answer; a
 * second folder for the same layer pours nothing and names itself (`settleFaceFolders`, `poolIngestPorts` `realmOf`).
 *
 * AN OLDER HOUSE'S `draft/` FOLDER EMPTIES INTO `personal/` BESIDE IT: a draft rests in its wiki's working or personal layer now, and
 * those words were typed where one face alone read them, so they stay with that face. Moved once, a draft a person closes stays closed.
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, statSync } from "node:fs";
import { dirname, join, posix, sep } from "node:path";
import { DAEMON_SHELF_SLUG, FACE_ROOT_SHELVES, FACE_UNNAMED_SHELVES, FACES_PROJECTION_DIR, facePrivateFolders, facePrivateRel, faceSegmentRefusal, houseIgnored, TEMP_LAYER_DIR, type FacePrivatePlace } from "./bag-paths.js";
import { commitFaceMoves } from "./pool-tree.js";
import { syncedPath, syncedTreeKey, type SyncedTree } from "./synced-tree.js";
import { wikiHomeOf } from "./wiki-home.js";

/** The realm folder a wiki's private layers rest under inside the root of `face`: the folder its realm stands at now, or null where
 *  no label names the wiki yet. */
export function faceRealmOf(projections: string, slug: string, face: string | null): string | null {
  const home = wikiHomeOf(projections, slug, face);
  if (home?.holder === "face") return DAEMON_SHELF_SLUG;
  return home?.shelf("wikis") == null ? null : home.pet;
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

/** The agreements at or below `dir` whose file stands on disk, or stands at the same place below `files`. */
const standingBases = (tree: SyncedTree, dir: string, files = dir): number =>
  [...tree.entries(), ...tree.shadows().entries()].filter(({ base }) => (base.path === dir || base.path.startsWith(`${dir}/`)) && existsSync(files + base.path.slice(dir.length))).length;

/** Every file below `dir`, posix paths, sorted. */
const filesUnder = (dir: string, at = ""): string[] => readdirSync(join(dir, at), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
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
 * holds the folders, after `settleRealmMoves`. `realmOf` answering null leaves a folder where it stands: no label names its wiki yet.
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
      const realm = realmOf(slug, face);
      if (realm === null) continue;
      const to = facePrivateRel({ realm, slug, layer });
      if (to === rel) continue;
      const at = join(root, to);
      if (isDir(at) && !dropEmpty(at)) { held.push(`${from}: ${at} already stands, and one folder answers a layer; move one aside by hand`); continue; }
      // A settle that stopped between its two moves leaves agreements naming the place ahead while their files stand here.
      const before = standingBases(tree, from) + standingBases(tree, at, from);
      const bases = tree.movePaths(from, at);
      let why: string | null = null;
      try {
        mkdirSync(dirname(at), { recursive: true });
        renameSync(from, at);
        const after = standingBases(tree, at);
        if (after !== before) { why = `${before} agreed file(s) stood before the move and ${after} after`; renameSync(at, from); }
      } catch (e) { why = e instanceof Error ? e.message : String(e); }
      if (why !== null) { tree.movePaths(at, from); held.push(`${from}: ${why}; it stays where it stood`); continue; }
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
