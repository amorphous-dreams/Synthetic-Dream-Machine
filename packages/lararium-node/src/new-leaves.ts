/**
 * new-leaves — A FOLDER A PERSON LAYS UNDER `wikis/` WHILE THE HOUSE STANDS, noticed as the boot notices those it finds.
 *
 * The boot reads the wiki folders once (`wikiLeavesOf`) and arms each. This hears the shelves they rest on, and hands over each folder
 * that turns up later, once. A folder with no file in it waits: a file manager lays "untitled-folder" before a person types its name, and
 * a name alone declares no wiki. One watch stands per shelf, and an empty folder holds its own until its first file.
 *
 * A FOLDER THAT LEAVES GETS FORGOTTEN, by its name: a retire sets it aside, or a person moves it. A watch follows the folder that left, so
 * whatever stands under that name next arrives like any other folder, and takes a watch of its own.
 */
import { existsSync, readdirSync, watch, type FSWatcher } from "node:fs";
import { join, sep } from "node:path";
import { ENTITY_SHELVES, FACES_PROJECTION_DIR, faceSegmentRefusal, REALMS_PROJECTION_DIR } from "./bag-paths.js";
import { watchFolders, type TreeWatch } from "./folder-watch.js";
import { wikiLeavesOf, type WikiLeaf } from "./wiki-leaves.js";

/** Whether a folder holds one file a person laid; a hidden name (an editor's, a file manager's) counts as none. */
function holdsAFile(dir: string): boolean {
  try {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
      .some((e) => e.isFile() && !join(e.parentPath, e.name).slice(dir.length + 1).split(sep).some((part) => part.startsWith(".")));
  } catch { return false; }
}

const childrenOf = (dir: string): string[] => { try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };

export interface NewLeafOptions {
  readonly houseRoot: string;
  /** The worn face's folder under `faces/`; null hears the realms alone. */
  readonly face: string | null;
  /** Whether the house reads this folder already: the boot armed it, or a mirror laid it. */
  readonly known: (leaf: WikiLeaf) => boolean;
  /** A folder nobody read stands with a file in it. A `malformed` one names no wiki, and the caller says so. */
  readonly arrived: (leaf: WikiLeaf) => void;
  /** A folder that stood on a shelf stands there no more. */
  readonly left: (dir: string) => void;
  readonly log: (line: string) => void;
}

export interface NewLeafWatch {
  /** Read the shelves now, for a caller that wants its answer before any event lands. */
  look(): void;
  close(): void;
}

export function watchNewLeaves(o: NewLeafOptions): NewLeafWatch {
  const shelves = new Map<string, FSWatcher>(), empty = new Map<string, TreeWatch>(), told = new Set<string>(), stood = new Set<string>();
  const realms = join(o.houseRoot, REALMS_PROJECTION_DIR);
  let closed = false;
  const standing = (): string[] => [
    ...(o.face !== null ? [join(o.houseRoot, FACES_PROJECTION_DIR, o.face), join(o.houseRoot, FACES_PROJECTION_DIR, o.face, ENTITY_SHELVES.wikis)] : []),
    realms, ...childrenOf(realms).filter((pet) => faceSegmentRefusal(pet) === null).flatMap((pet) => [join(realms, pet), join(realms, pet, ENTITY_SHELVES.wikis)]),
  ].filter((dir) => existsSync(dir));
  const look = (): void => {
    if (closed) return;
    const now = new Set(standing());
    for (const [dir, w] of shelves) if (!now.has(dir)) { shelves.delete(dir); w.close(); }
    // EACH SHELF TAKES ITS WATCH BEFORE ITS FOLDERS GET READ, so a folder laid between the two still gets heard.
    for (const dir of now) if (!shelves.has(dir)) {
      try {
        const w = watch(dir, () => { look(); });
        w.on("error", () => { shelves.delete(dir); w.close(); });
        shelves.set(dir, w);
      } catch (e) { o.log(`${dir}: a new wiki folder here waits for the next start, since the shelf takes no watch (${e instanceof Error ? e.message : String(e)})`); }
    }
    const leaves = wikiLeavesOf(o.houseRoot, o.face), here = new Set(leaves.map((l) => l.dir));
    for (const [dir, w] of empty) if (!here.has(dir)) { empty.delete(dir); w.close(); }
    for (const dir of stood) if (!here.has(dir)) { stood.delete(dir); told.delete(dir); o.left(dir); }
    for (const dir of here) stood.add(dir);
    for (const leaf of leaves) {
      if (told.has(leaf.dir) || o.known(leaf)) continue;
      if (!empty.has(leaf.dir)) {
        try { const w = watchFolders(leaf.dir, () => { look(); }); w.on("error", () => { empty.delete(leaf.dir); w.close(); }); empty.set(leaf.dir, w); }
        catch { continue; }
      }
      if (!holdsAFile(leaf.dir)) continue;
      told.add(leaf.dir);
      empty.get(leaf.dir)!.close();
      empty.delete(leaf.dir);
      o.arrived(leaf);
    }
  };
  look();
  return { look, close: () => { closed = true; for (const w of [...shelves.values(), ...empty.values()]) w.close(); shelves.clear(); empty.clear(); } };
}
