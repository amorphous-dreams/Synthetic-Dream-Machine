/**
 * vessel-homes — the node vessel's three homes by fate (lar:///ha.ka.ba/lararium/mesh/fate-storage).
 *
 * Every store door names a vessel by its storage dir alone (`open-node-vessel`, `owned-store`, the load probe, the census),
 * so both durable homes nest inside it: `<storageDir>/custody/` and `<storageDir>/replica/`, each an automerge-repo NodeFS
 * layout (`<id[0..2]>/<id rest>/{snapshot,incremental}/<hash>`); transit rests in this process's memory. A document id's
 * two-letter shard never spells `custody` or `replica`, so the homes never collide with the flat prefix pile beside them.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The two durable homes under a vessel's storage dir. */
export function vesselHomeDirs(storageDir: string): { readonly custody: string; readonly replica: string } {
  return { custody: join(storageDir, "custody"), replica: join(storageDir, "replica") };
}

/**
 * The vessel's CAS cache: `<storageDir>/replica/cas`, replica-fated. It holds only bytes some git head re-derives (a realm's
 * pinned body, an offering's ref, a body a live record pins under `refs/held/*`, the genesis floor the kindle lays at each
 * stand), so a rebuild drops it whole and the next read refetches through the git reader. A received body no head carries yet
 * rests as an offering in its realm's git (`offering.ts`); a body the founding record, a held floor, a promotion ledger or a
 * published offering pins rests under its held ref (`held-git.ts`); none rests here alone. Its three-letter name never reads
 * as a two-letter document shard.
 */
export function vesselCasCacheDir(storageDir: string): string {
  return join(vesselHomeDirs(storageDir).replica, "cas");
}

/**
 * How a store dir rests, read off its own shape: `fate` where a `custody/` or `replica/` dir stands; `flat` where a two-letter
 * shard dir stands at the root and neither home does (a NodeFS store a test opens bare keeps the
 * plain automerge-repo layout); `unfounded` where neither stands yet. A writer that founds the homes (`open-node-vessel`,
 * `owned-store`) opens by fate whatever it finds; every reader asks here.
 */
export function storeLayout(storageDir: string): "fate" | "flat" | "unfounded" {
  const homes = vesselHomeDirs(storageDir);
  if (existsSync(homes.custody) || existsSync(homes.replica)) return "fate";
  try {
    return readdirSync(storageDir).some((name) => /^[0-9A-Za-z]{2}$/.test(name)) ? "flat" : "unfounded";
  } catch {
    return "unfounded";
  }
}

/**
 * The shard dir a document rests in. A store that rests by fate answers custody's dir where custody holds the document, else
 * replica's (where a fresh save lands); any other store answers the flat `<storageDir>/<id[0..2]>/<id rest>`.
 */
export function docHomePath(storageDir: string, documentId: string): string {
  const under = (root: string): string => join(root, documentId.slice(0, 2), documentId.slice(2));
  if (storeLayout(storageDir) !== "fate") return under(storageDir);
  const homes = vesselHomeDirs(storageDir);
  return existsSync(under(homes.custody)) ? under(homes.custody) : under(homes.replica);
}
