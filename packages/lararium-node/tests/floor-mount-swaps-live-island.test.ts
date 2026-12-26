/**
 * floor-mount-swaps-live-island — the floor tiddler crosses the worker port to a LIVE island (U1's owed edge).
 *
 * The compiled wiki island (`dist/src/node-wiki-island.js`: the sovereign kernel and a full TW5 engine) boots on its genesis
 * floor through the vessel's island pool. The vessel then writes this recipe's tiddler in the floor document (`publishFloorMounts`)
 * naming a second floor that keeps the genesis code and carries one record the genesis floor never held. No verb crosses: the
 * island hears the tiddler on its own replica's change event (`followFloorMount`), resolves the floor by CID from the vessel's CAS,
 * and swaps its `@floor` read-face, so a COPY out of the floor face finds the record it refused before, and the island's effect
 * ledger tiddler for that copy reaches the owner. The browser island
 * runs the same kernel and the same `followFloorMount`.
 */
import { describe, test, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ENGINE_CORE_ID, emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { FLOOR_BAG, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { wikiUri } from "@lararium/mesh/lar-uris";
import { FLOOR_REQUIRED_SLUGS, GENESIS_FLOOR_TIDDLER, cutFloor, floorCutMembers, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { floorMountOf, publishFloorMounts } from "@lararium/mesh/floor-pin";
import { writeCasEntriesFs } from "../src/node-cas.js";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { setupCasFromGenesis } from "./cas-test-setup.js";
import { GENESIS_SEED, loadGenesisBytes } from "./genesis-test-source.js";

const GENESIS_CAS = fileURLToPath(new URL("../../../genesis/cas", import.meta.url));
const ISLAND_JS = new URL("../dist/src/node-wiki-island.js", import.meta.url);
const SLUG = "floor-follow";
const MOVED = "FloorMovedWitness";

const skipReason =
  !existsSync(GENESIS_SEED) ? "genesis/seed.json absent — run: pnpm --filter @lararium/node build:genesis" :
  !existsSync(fileURLToPath(ISLAND_JS)) ? "dist/src/node-wiki-island.js absent — run: pnpm --filter @lararium/node build" :
  false;

/** This vessel files none of these documents under a bag and keeps none for itself. */
const OPEN_BOOKS = { bagOf: () => null, vesselOnly: () => false };

describe.skipIf(skipReason)(`a live island follows its floor tiddler${skipReason ? ` [SKIPPED: ${skipReason}]` : ""}`, () => {
  test("the vessel moves the tiddler and the island swaps its floor face on the document's change; CONTROL: another slug's tiddler moves nothing", async () => {
    const genesisBytes = loadGenesisBytes();
    const genesisDoc = automergeLoad<LarDoc>(genesisBytes);
    const coreHash = genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string;
    const cas = setupCasFromGenesis(genesisDoc);
    const repo = openRepo({ backend: new MemoryBackend() });
    const floorDoc = await repo.import<LarDoc>(genesisBytes);
    const canon = await repo.create<LarDoc>(emptyLarDoc());
    canon.change((d) => { d.tiddlers["CanonTiddler"] = storedLarRecord("CanonTiddler", { text: "canon" }, "test"); });

    // The second floor keeps the genesis code (engine and plugin offering) and carries the one witness record.
    const genesisFloor = String((genesisDoc.tiddlers[GENESIS_FLOOR_TIDDLER] as { tiddler?: { cid?: unknown } } | undefined)?.tiddler?.cid);
    const opened = readFloorManifest(new Uint8Array(readFileSync(join(GENESIS_CAS, genesisFloor))));
    if (!("manifest" in opened)) throw new Error(`the genesis floor manifest ${genesisFloor} did not open: ${opened.reason}`);
    const moved = cutFloor({
      bags: { ...Object.fromEntries(FLOOR_REQUIRED_SLUGS.map((slug) => [slug, {}])), "floor-witness": { [MOVED]: { tiddler: { title: MOVED, text: "the moved floor's own record" } } } },
      engine: opened.manifest.engine, plugins: opened.manifest.plugins,
    });
    const members = floorCutMembers(moved);
    writeCasEntriesFs([...members.mount, ...members.envelopes], cas.cidDir);

    const pool = new VesselIslandPool({ caps: {},
      workerScriptUrl: ISLAND_JS, mainRepo: repo, docBooks: OPEN_BOOKS, storageRoot: cas.storageDir, cidDir: cas.cidDir,
      resolvePluginCids: async () => ({ ok: true as const, pluginCids: cas.pluginCids }),
    });
    const key = wikiUri(SLUG);
    const copyOut = (n: number) => pool.placeWikiVerb(key, {
      verb: "COPY", requestedBy: "test",
      args: { title: MOVED, "from-bag": FLOOR_BAG, "to-bag": wikiBagUri(SLUG), "change-id": `floor-follow-${n}` },
    });
    try {
      await pool.mountWiki(key, { coreHash, recipe: { wikiSlug: SLUG }, grants: { islandUrl: floorDoc.url, wikiUrl: canon.url } });
      // The island stands on the genesis floor: its floor face holds no witness.
      await expect(copyOut(0)).rejects.toThrow(/does not hold/);

      // CONTROL: another recipe's tiddler moves; this island keeps its floor.
      await publishFloorMounts(floorDoc, ["another-recipe"], () => moved.manifestCid);
      await expect(copyOut(1)).rejects.toThrow(/does not hold/);

      // The vessel writes this recipe's tiddler; the island swaps on the change event its replica raises.
      expect(await publishFloorMounts(floorDoc, [SLUG], () => moved.manifestCid)).toEqual([{ slug: SLUG, from: null, to: moved.manifestCid }]);
      expect(floorMountOf(floorDoc.doc(), SLUG)).toBe(moved.manifestCid);
      let landed = false;
      for (let i = 2; i < 200 && !landed; i++) {
        landed = await copyOut(i).then(() => true, () => false);
        if (!landed) await new Promise((r) => setTimeout(r, 25));
      }
      expect(landed).toBe(true);
      // The island's effect ledger names the copy out of the floor face, and that tiddler reaches the owner through the island's leg
      // (the floor stands beneath the canon too, so the canon's live document carries no copy of an unchanged floor record).
      const ledgered = () => Object.values(canon.doc()?.tiddlers ?? {})
        .map((r) => (r as { tiddler?: Record<string, unknown> }).tiddler ?? {})
        .some((t) => String(t["tiddler-title"]) === MOVED && String(t["source-bag"]) === FLOOR_BAG);
      for (let i = 0; i < 200 && !ledgered(); i++) await new Promise((r) => setTimeout(r, 25));
      expect(ledgered()).toBe(true);
    } finally {
      await pool.disposeAll();
      await repo.shutdown();
      cas.cleanup();
    }
  });
});
