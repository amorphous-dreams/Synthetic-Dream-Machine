/**
 * face-realm-folders — A FACE'S PRIVATE LAYERS REST UNDER THE REALM THAT HOLDS THEIR WIKI (operator, 2026-12-28): two realms may
 * each hold a wiki of one name, so `faces/<face>/<realm>/wikis/<wiki>/{personal,draft,temp}/` names all three. The daemon wiki
 * itself stays at `faces/<face>/wikis/daemon/`, its realm unspoken; a wiki no realm label names (one a face's own shelf declares,
 * one that rests beside its canon source) takes the word `daemon`.
 *
 * ONE FOLDER ANSWERS ONE LAYER'S DOCUMENT. The realm labels give each wiki word one realm, and the folder follows that answer; a
 * second folder for the same layer pours nothing and names itself (`settleFaceFolders`, `poolIngestPorts` `realmOf`).
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DAEMON_SHELF_SLUG, FACE_ROOT_SHELVES, FACE_UNNAMED_SHELVES, FACES_PROJECTION_DIR, facePrivateFolders, facePrivateRel, faceSegmentRefusal, TEMP_LAYER_DIR, type FacePrivatePlace } from "./bag-paths.js";
import { commitFaceMoves } from "./pool-tree.js";
import { realmPlacement } from "./realm-labels.js";
import type { SyncedTree } from "./synced-tree.js";
import { faceLeafShelf } from "./wiki-leaves.js";

/** The realm folder a wiki's private layers rest under inside every face root: the folder its realm stands at now, or null where
 *  no label names the wiki yet. */
export function faceRealmOf(projections: string, slug: string): string | null {
  if (faceLeafShelf(projections, slug, "wikis") !== null) return DAEMON_SHELF_SLUG;
  const base = realmPlacement(projections).wikisBase(slug);
  return base === null ? null : basename(dirname(base));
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

/**
 * THE QUIET POINT'S MOVES inside every face root: a private layer's folder standing anywhere but under its wiki's realm moves there
 * in one rename, its agreements with it (`SyncedTree.movePaths`), and the face's one tree commits the moves together. The
 * agreements move first, so a stop between the two steps finishes at the next settle. AFTER THE RENAME EVERY AGREEMENT THAT HAD
 * ITS FILE STILL HAS IT, or the folder and its agreements go back and the folder reads as held: a move never makes a file read as
 * deleted. A place already holding a folder moves nothing and names itself. An empty folder leaves. Run it only where no vessel
 * holds the folders, after `settleRealmMoves`. `realmOf` answering null leaves a folder where it stands: no label names its wiki yet.
 */
export function settleFaceFolders(projections: string, tree: SyncedTree, realmOf: (slug: string) => string | null = (slug) => faceRealmOf(projections, slug)): FaceSettle {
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
      const realm = realmOf(slug);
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
    for (const was of Object.keys(FACE_UNNAMED_SHELVES)) dropEmpty(join(root, was));
    for (const realm of dirs(root)) if (!FACE_ROOT_SHELVES.includes(realm)) dropEmpty(join(root, realm));
    try { commitFaceMoves(root, pairs); }
    catch (e) { held.push(`${root}: the moves stand on disk, and its tree took no commit (${e instanceof Error ? e.message : String(e)})`); }
  }
  return { moved, held };
}
