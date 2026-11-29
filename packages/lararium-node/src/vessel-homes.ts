/**
 * vessel-homes — the node vessel's three homes by fate (lar:///ha.ka.ba/lararium/mesh/fate-storage).
 *
 * Every store door names a vessel by its storage dir alone (`open-node-vessel`, `owned-store`, the load probe, the census),
 * so both durable homes nest inside it: `<storageDir>/custody/` and `<storageDir>/replica/`, each an automerge-repo NodeFS
 * layout (`<id[0..2]>/<id rest>/{snapshot,incremental}/<hash>`); transit rests in this process's memory. A document id's
 * two-letter shard never spells `custody` or `replica`, so the homes never collide with the flat prefix pile beside them.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

/** The two durable homes under a vessel's storage dir. */
export function vesselHomeDirs(storageDir: string): { readonly custody: string; readonly replica: string } {
  return { custody: join(storageDir, "custody"), replica: join(storageDir, "replica") };
}

/**
 * The shard dir a document rests in, read off the store's own shape. A store that rests by fate (a `custody/` or `replica/`
 * dir stands) answers custody's dir where custody holds the document, else replica's (where a fresh save lands). A store
 * with neither home rests flat (a daemon worker's NodeFS store, `daemon/` or `daemon-owned/`, keeps the plain automerge-repo
 * layout), so it answers `<storageDir>/<id[0..2]>/<id rest>`.
 */
export function docHomePath(storageDir: string, documentId: string): string {
  const homes = vesselHomeDirs(storageDir);
  const under = (root: string): string => join(root, documentId.slice(0, 2), documentId.slice(2));
  if (!existsSync(homes.custody) && !existsSync(homes.replica)) return under(storageDir);
  return existsSync(under(homes.custody)) ? under(homes.custody) : under(homes.replica);
}
