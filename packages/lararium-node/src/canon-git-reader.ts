/**
 * canon-git-reader — the bodies of the floor this house stands on, by CID, read out of the checkout's git.
 *
 * The shelf keeps the floor's manifest and its record indexes. Every body behind them names a canon file, so git at the commit the
 * floor was cut from hands the words back (`canonBodyReader`), and the shelf's own copy serves as a cache anyone may drop.
 * A floor cut over edits nobody committed holds words git lacks: those CIDs answer null here, and the shelf keeps them.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { canonBodyReader } from "@lararium/tw5";
import { readFloorIndex, readFloorManifest, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { readCheckoutFloorMember, readCheckoutFloorPointer } from "./checkout-floor.js";
import { gitBlobWalker } from "./git-tree-reader.js";

type BodyByCid = (cid: string) => Uint8Array | null;

/** The record indexes of the floor `manifestCid` names, by bag; null where the shelf lacks one. */
function indexesOf(casDir: string, manifestCid: string): Record<string, FloorIndex> | null {
  const bytes = readCheckoutFloorMember(casDir, manifestCid), read = bytes && readFloorManifest(bytes);
  if (!read || !("manifest" in read)) return null;
  const out: Record<string, FloorIndex> = {};
  for (const [slug, cid] of Object.entries(read.manifest.records)) {
    const member = readCheckoutFloorMember(casDir, cid), index = member && readFloorIndex(member, cid);
    if (!index || !("index" in index)) return null;
    out[slug] = index.index;
  }
  return out;
}

/**
 * The floor's bodies by CID. `commits` names where to look, the likeliest first: the commit the floor was cut at, then the
 * checkout's head. Each body answers only where it hashes back to its CID, so a wrong commit costs a read and never a wrong word.
 */
export function canonGitReader(o: { readonly casDir: string; readonly checkout: string; readonly commits: () => readonly string[] }): BodyByCid {
  let floor: { readonly cid: string; readonly indexes: Record<string, FloorIndex> } | null = null;
  const readers = new Map<string, BodyByCid>();
  const readerAt = (commit: string, indexes: Record<string, FloorIndex>): BodyByCid => {
    const standing = readers.get(commit);
    if (standing) return standing;
    const at = gitBlobWalker();
    const reader = canonBodyReader(indexes, (path) => { try { return at(o.checkout, commit, path); } catch { return null; } });
    readers.set(commit, reader);
    return reader;
  };
  return (cid) => {
    const pointer = readCheckoutFloorPointer(o.casDir);
    if (pointer === null) return null;
    if (floor?.cid !== pointer) {
      const indexes = indexesOf(o.casDir, pointer);
      if (indexes === null) return null;
      floor = { cid: pointer, indexes };
      readers.clear();
    }
    for (const commit of new Set(o.commits())) {
      const body = readerAt(commit, floor.indexes)(cid);
      if (body !== null) return body;
    }
    return null;
  };
}
