/**
 * The floor document holds genesis seed entries alone; each vessel keeps its pointers in its own catalog.
 * TESTIMONY — 2026-10-18: the pointer converged to one value.
 */
import { getHeads } from "@automerge/automerge";
import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { CROSSROADS_DOC_URI, LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, tiddlerText } from "@lararium/mesh/base-doc";
import { materializeGenesisIsland } from "@lararium/mesh/genesis-intake";
import { readGenesisSeed } from "../src/genesis-artifact.js";
import { registerCrossroadsPointer } from "@lararium/mesh/who-face";

const genesisDir = join(repoRoot, "genesis");
const repo = () => openRepo({ backend: new MemoryBackend() });
async function vessel(label: string, r: Repo, nexus: string) {
  const seed = readGenesisSeed(genesisDir);
  if (!seed) throw new Error(`tracked genesis seed missing under ${genesisDir}`);
  const floor = await materializeGenesisIsland(r, seed, label);
  const catalog = await r.create(emptyLarDoc());
  await registerCrossroadsPointer(r, catalog, nexus);
  return { floor, catalog, nexus };
}

describe("shared @floor document is a seed, not a registry", () => {
  test("two vessels of one seed keep their own pointers in their catalogs", async () => {
    const aRepo = repo(), bRepo = repo();
    try {
      const a = await vessel("probe-A", aRepo, "a1".repeat(32));
      const b = await vessel("probe-B", bRepo, "b2".repeat(32));
      const seedTitle = Object.keys(readGenesisSeed(genesisDir)!.tiddlers).find((key) => key !== CROSSROADS_DOC_URI);
      if (!seedTitle) throw new Error("tracked genesis seed has no non-pointer entry");

      const aSeed = () => tiddlerText(a.floor.doc()?.tiddlers?.[seedTitle]);
      const bSeed = () => tiddlerText(b.floor.doc()?.tiddlers?.[seedTitle]);
      expect(getHeads(a.floor.doc()!), "one seed materializes one document").toEqual(getHeads(b.floor.doc()!));
      expect(aSeed()).toBe(bSeed());

      // The crossroads pointer stands per vessel, in its own catalog; the shared document names none of it.
      expect(tiddlerText(a.catalog.doc()?.tiddlers?.[CROSSROADS_DOC_URI])).toBeTruthy();
      expect(tiddlerText(b.catalog.doc()?.tiddlers?.[CROSSROADS_DOC_URI])).toBeTruthy();
      expect(tiddlerText(a.catalog.doc()?.tiddlers?.[CROSSROADS_DOC_URI])).not.toBe(tiddlerText(b.catalog.doc()?.tiddlers?.[CROSSROADS_DOC_URI]));
      // The live system documents rest in the Kahu realm: no catalog carries an entry for either bag, and the shared
      // document names neither (the entries retire; no second home).
      for (const title of [LARARIUM_DOC_URI, CROSSROADS_DOC_URI]) {
        expect(a.floor.doc()?.tiddlers?.[title]).toBeUndefined();
        expect(b.floor.doc()?.tiddlers?.[title]).toBeUndefined();
      }
      for (const title of [LARARIUM_DOC_URI]) {
        expect(a.catalog.doc()?.tiddlers?.[title]).toBeUndefined();
        expect(b.catalog.doc()?.tiddlers?.[title]).toBeUndefined();
      }
    } finally {
      await aRepo.shutdown(); await bRepo.shutdown();
    }
  });
});
