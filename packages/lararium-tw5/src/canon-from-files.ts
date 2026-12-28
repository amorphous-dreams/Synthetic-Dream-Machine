/**
 * canon-from-files — a canon page's body by its CID, cut again from the file it came from.
 *
 * An envelope's CID names a computed form, so no file store can look it up. The floor's record index already says which title wears
 * the CID, and a canon carrier's title spells its path under its bag (`readCheckoutCanon` refuses one that disagrees). So the index
 * read backwards names the file, and no list of files stands beside it. The file gets cut as the floor cut it, and the body
 * answers only where it hashes back to the CID: a file that moved on answers nothing.
 *
 * `fileAt` hands over a file's bytes at the version the index was cut from: git at a commit, a pack, a folder.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { floorIndexEntryOf } from "@lararium/mesh/floor-bag";
import type { FloorIndex } from "@lararium/mesh/floor-manifest";
import { rootAddressOf } from "@lararium/mesh/family";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { deserializeCarrier } from "./deserializer.js";

/** A canon file's bytes by its path in the checkout; null where that version holds none. */
export type CanonFileAt = (path: string) => Uint8Array | null;

/** The paths a canon title's carrier may rest at, the house's own form first. */
const pathsOf = (slug: string, root: string): string[] => root.startsWith("lar:///") ? [".mem", ".tid"].map((ext) => `bags/${slug}/${root.slice("lar:///".length)}${ext}`) : [];

/** Bodies by CID over one floor's record indexes, by bag. One cut answers a page and every section of it. */
export function canonBodyReader(indexes: Readonly<Record<string, FloorIndex>>, fileAt: CanonFileAt): (cid: string) => Uint8Array | null {
  let homes: Map<string, { readonly slug: string; readonly title: string }> | null = null;
  let last: { readonly at: string; readonly bodies: ReadonlyMap<string, Uint8Array> } | null = null;
  const homeOf = (cid: string): { readonly slug: string; readonly title: string } | undefined => {
    homes ??= new Map(Object.entries(indexes).flatMap(([slug, index]) => Object.entries(index).map(([title, entry]) => [entry.cid, { slug, title }] as const)));
    return homes.get(cid);
  };
  const bodiesOf = (slug: string, root: string): ReadonlyMap<string, Uint8Array> => {
    const at = `${slug} ${root}`;
    if (last?.at === at) return last.bodies;
    const bodies = new Map<string, Uint8Array>();
    for (const path of pathsOf(slug, root)) {
      const bytes = fileAt(path);
      if (bytes === null) continue;
      for (const fields of deserializeCarrier(new TextDecoder().decode(bytes), { title: root }).records) {
        const { cid, envelope } = floorIndexEntryOf({ tiddler: fields as LarTiddlerRecord["tiddler"] });
        bodies.set(cid, envelope);
      }
      break;
    }
    last = { at, bodies };
    return bodies;
  };
  return (cid) => {
    const home = homeOf(cid);
    return home ? bodiesOf(home.slug, rootAddressOf(home.title)).get(cid) ?? null : null;
  };
}
