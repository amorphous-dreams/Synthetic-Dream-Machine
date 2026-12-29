/**
 * canon-git-reader — a canon page's body by its CID, cut out of a git history this house already has.
 *
 * A floor's record index names each page by title and CID, and a canon title spells its file's path, so git at the right commit hands
 * the words back (`canonBodyReader`). The commits to look at, the likeliest first:
 *
 *   the one beside the floor pointer   the checkout stood there as the floor got cut (`readCheckoutFloorCommit`)
 *   the checkout's head                a page saved first and committed after the cut
 *   the one that brought the index     a release commits its indexes beside the pages it cut them from, so the commit that first
 *                                      carried `genesis/cas/<index>` holds every page a shipped seed names
 *
 * EACH BODY ANSWERS ONLY WHERE IT HASHES TO ITS CID, so a wrong commit costs a read and never a wrong word. The CID names a form the
 * house's own code computes, so a house whose code cuts a carrier another way draws other CIDs out of the same commit. A body
 * read here therefore enters the holding realm's git with its floor (`holdNamed`), and git stays the place it comes from, never the only one.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { canonBodyReader } from "@lararium/tw5";
import { readFloorIndex, readFloorManifest, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { ownEntry } from "@lararium/mesh/stored-value";
import { repoRoot } from "@lararium/mesh/node";
import { readCheckoutFloorCommit, readCheckoutFloorPointer } from "./checkout-floor.js";
import { genesisCasDir, readGenesisSeed } from "./genesis-artifact.js";
import { gitLine } from "./genesis-resolve.js";
import { gitBlobWalker, readGitHead } from "./git-tree-reader.js";
import { daemonBagsDir } from "./lares-config.js";
import { readVerifiedCasBlobFromFs } from "./node-cas.js";

type BodyByCid = (cid: string) => Uint8Array | null;

export interface CanonGit {
  /** The page `cid` names, cut out of git; null where no floor names it or no commit here holds those words. */
  readonly bodyOf: BodyByCid;
  /** The title a floor gives `cid`; null where no floor names it. */
  readonly titleOf: (cid: string) => string | null;
  /** Where a page got looked for, in words a person reads. */
  readonly looked: () => string;
}

export interface CanonGitPorts {
  /** The floors whose pages answer here, by manifest CID, read at the ask. */
  readonly floors: () => readonly (string | null)[];
  /** A floor's manifest or index by CID, checked. */
  readonly member: BodyByCid;
  /** The checkouts whose git may hold the pages. */
  readonly checkouts: readonly string[];
  /** The commit to ask ahead of a checkout's head. */
  readonly first: () => string | null;
}

interface Floor { readonly indexes: Readonly<Record<string, FloorIndex>>; readonly records: Readonly<Record<string, string>>; readonly homes: ReadonlyMap<string, { readonly slug: string; readonly title: string }> }

/** A floor's record indexes and what each CID in them names; null where a member lacks. */
function floorOf(manifestCid: string, member: BodyByCid): Floor | null {
  const bytes = member(manifestCid), read = bytes && readFloorManifest(bytes);
  if (!read || !("manifest" in read)) return null;
  const indexes: Record<string, FloorIndex> = {}, homes = new Map<string, { slug: string; title: string }>();
  for (const [slug, cid] of Object.entries(read.manifest.records)) {
    const held = member(cid), index = held && readFloorIndex(held, cid);
    if (!index || !("index" in index)) return null;
    indexes[slug] = index.index;
    for (const [title, entry] of Object.entries(index.index)) homes.set(entry.cid, { slug, title });
  }
  return { indexes, records: read.manifest.records, homes };
}

export function canonGit(o: CanonGitPorts): CanonGit {
  const floors = new Map<string, Floor>(), readers = new Map<string, BodyByCid>();
  /** What no commit of `near` answered, and the commit that brought each index; both stand while `near` does. */
  const lacked = new Set<string>(), brought = new Map<string, string | null>();
  let near = "";
  const standing = (): [string, Floor][] => [...new Set(o.floors())].flatMap((cid) => {
    if (cid === null) return [];
    const floor = floors.get(cid) ?? floorOf(cid, o.member);
    if (floor) floors.set(cid, floor);
    return floor ? [[cid, floor] as [string, Floor]] : [];
  });
  const readerAt = (floorCid: string, floor: Floor, checkout: string, commit: string): BodyByCid => {
    const key = `${floorCid} ${commit} ${checkout}`, held = readers.get(key);
    if (held) return held;
    const at = gitBlobWalker();
    const reader = canonBodyReader(floor.indexes, (path) => { try { return at(checkout, commit, path); } catch { return null; } });
    readers.set(key, reader);
    return reader;
  };
  const broughtAt = (checkout: string, indexCid: string): string | null => {
    const key = `${indexCid} ${checkout}`;
    if (!brought.has(key)) brought.set(key, gitLine(checkout, ["log", "-1", "--diff-filter=A", "--format=%H", "--", `genesis/cas/${indexCid}`]) || null);
    return brought.get(key)!;
  };
  const bodyOf: BodyByCid = (cid) => {
    const all = standing(), named = all.filter(([, floor]) => floor.homes.has(cid));
    if (named.length === 0) return null;
    const first = o.first(), heads = o.checkouts.map((checkout) => [checkout, [...new Set([first, readGitHead(checkout)])].filter((c) => c !== null)] as const);
    const now = [...all.map(([at]) => at), ...heads.flat(2)].join(" ");
    if (now !== near) { near = now; lacked.clear(); brought.clear(); readers.clear(); }
    if (lacked.has(cid)) return null;
    for (const [at, floor] of named) for (const [checkout, commits] of heads) {
      for (const commit of commits) { const body = readerAt(at, floor, checkout, commit)(cid); if (body) return body; }
    }
    // The history walk comes last, once an index, since the nearer commits answer all but a page that moved on.
    for (const [at, floor] of named) for (const [checkout] of heads) {
      const commit = broughtAt(checkout, floor.records[floor.homes.get(cid)!.slug]!), body = commit === null ? null : readerAt(at, floor, checkout, commit)(cid);
      if (body) return body;
    }
    lacked.add(cid);
    return null;
  };
  return {
    bodyOf,
    titleOf: (cid) => { for (const [, floor] of standing()) { const home = floor.homes.get(cid); if (home) return home.title; } return null; },
    looked: () => o.checkouts.length === 0 ? "no git history of the canon stands beside this house" : `the git history at ${o.checkouts.join(" and ")} holds none of these words`,
  };
}

/** The folder beside a release's code that holds its canon in git. */
export const CANON_SHELF = "canon";

/**
 * THE HOUSE'S OWN CANON GIT: the floor its checkout cut and the floor its seed ships, read out of the checkout its canon folder stands
 * in, out of the one its own code runs from, and out of the canon a release packs beside its code (`tools/canon-shelf.sh`), so a house with no
 * checkout and no peer still holds every page; or out of the `checkouts` a caller names instead. Where none stands, each miss says so.
 */
export function houseCanonGit(o: { readonly casDir: string; readonly genesisDir: string; readonly checkouts?: readonly string[] | undefined }): CanonGit {
  let seeded: string | null | undefined;
  const checkouts = [...new Set(o.checkouts ?? [dirname(resolve(daemonBagsDir())), repoRoot, join(repoRoot, CANON_SHELF)])].filter((dir) => existsSync(join(dir, ".git")));
  return canonGit({
    floors: () => [readCheckoutFloorPointer(o.casDir), seeded ??= ownEntry(readGenesisSeed(o.genesisDir)?.blobs ?? {}, "floor-manifest")?.sha256 ?? null],
    member: (cid) => readVerifiedCasBlobFromFs(cid, o.casDir) ?? readVerifiedCasBlobFromFs(cid, genesisCasDir(o.genesisDir)),
    checkouts, first: () => readCheckoutFloorCommit(o.casDir),
  });
}
