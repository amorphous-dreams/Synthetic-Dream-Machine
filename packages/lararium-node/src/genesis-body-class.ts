/**
 * THE BAKE NAMES WHAT IT AUTHORED AND WHAT IT BUILT (lar:///forge-hand.bake.splits-authored-from-derived). A genesis/cas body
 * reads one class, by the hand that writes it:
 *
 *   · `authored` ~ house canon: each `floor-<slug>.index` and every envelope an index names (the cut reads them from bags/).
 *   · `stamp`    ~ the bake's own small writes the floor pins by CID: `floor-manifest` and `floor-plugin-offering`.
 *   · `built`    ~ a body the plugin build makes from the commit's source (each skin, the boot shadows, a stock theme, an
 *                  operator plugin); its bytes also rest at its build output under packages/lararium-tw5/plugins.
 *   · `vendored` ~ a body a pin fetches from another repository: the TW5 engine core (`build:tw5-vendor`) and each shelf plugin
 *                  the library realm carries (`shelf-plugin-pins.ts`).
 *
 * A member the seed names no blob for reads `authored`: only a floor index names it. Pure; the caller reads the seed and the dir.
 *
 * Sketch: lar:///ha.ka.ba/lararium/node/genesis-island · awaits bake-split
 *
 * No production source reads the class yet: `tools/third-way/bake-splits-authored-from-derived.md` §4 parks the steps
 * that do (step 2 teaches `pruneGenesisCas` and genesis parity the class; step 3 holds each pinned built body at raise).
 */
import type { GenesisSeed } from "@lararium/mesh/genesis-doc";

export type GenesisBodyClass = "authored" | "stamp" | "built" | "vendored";

const STAMPS = new Set(["floor-manifest", "floor-plugin-offering"]);
const ENGINE = "tiddlywikicore";

/** One seed blob's class, off its id, its declared kind and `shelf`, the plugin ids the library pins name. */
export function genesisBlobClass(id: string, blob: { readonly kind?: string }, shelf: ReadonlySet<string>): GenesisBodyClass {
  if (id === ENGINE || shelf.has(id)) return "vendored";
  if (blob.kind === "floor") return STAMPS.has(id) ? "stamp" : "authored";
  return "built";
}

/** Every named CAS member's class: a seed blob's own class, else `authored` (an envelope a floor index names). */
export function classifyGenesisCas(seed: GenesisSeed, cids: readonly string[], shelf: ReadonlySet<string>): Map<string, GenesisBodyClass> {
  const bySha = new Map<string, GenesisBodyClass>();
  for (const [id, blob] of Object.entries(seed.blobs)) bySha.set(blob.sha256, genesisBlobClass(id, blob, shelf));
  return new Map(cids.map((cid) => [cid, bySha.get(cid) ?? "authored"]));
}
