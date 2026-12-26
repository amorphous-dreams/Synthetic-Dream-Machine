/**
 * blob-sovereignty.test.ts — §6 pono federation gate.
 *
 * Proves: a wiki island pulls the TW5 core + plugin bytes by CID from the local
 * CAS (the CID plane), boots TW5, and declares `ea` — without receiving raw bytes
 * over the sync port and without reading them from a CRDT doc.
 *
 * Gate condition: island ea fires ↔ the CID plane served the engine. With no CAS
 * (no resolver / a miss), the island posts fault and ea never fires (pool times
 * out → test fails).
 *
 * Uses the real compiled node-wiki-island.js entry (not a fixture).
 * Requires: pnpm --filter @lararium/node build (dist/src/node-wiki-island.js present).
 *
 * Meme: lar:///ha.ka.ba/lararium/node/blob-sovereignty
 */

import { describe, test, expect } from "vitest";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { setupCasFromGenesis } from "./cas-test-setup.js";
import { GENESIS_SEED, loadGenesisBytes } from "./genesis-test-source.js";

const ISLAND_JS   = new URL("../dist/src/node-wiki-island.js", import.meta.url);

const WIKI_ID = "lar:///ha.ka.ba/bags/test/blob-sovereignty-wiki";

// Skip the entire suite when build artifacts are absent rather than silently
// passing mid-test. A skip in CI is visible; a silent return is not.
const missingGenesis = !existsSync(GENESIS_SEED);
const missingIsland  = !existsSync(fileURLToPath(ISLAND_JS));
const skipReason =
  missingGenesis ? "genesis/seed.json absent — run: pnpm --filter @lararium/node build:genesis" :
  missingIsland  ? "dist/src/node-wiki-island.js absent — run: pnpm --filter @lararium/node build" :
  false;

/** This vessel files none of these documents under a bag and keeps none for itself. */
const OPEN_BOOKS = { bagOf: () => null, vesselOnly: () => false };

describe.skipIf(skipReason)(`§6 blob sovereignty — island reads coreBlob from the CID plane${skipReason ? ` [SKIPPED: ${skipReason}]` : ""}`, () => {
  test("island boots TW5 and declares ea from CAS-sourced bytes", async () => {

    // Load the genesis LarDoc — the CRDT carries blob METADATA only (no bytes); the
    // sha256 is the CID the worker requests from the CAS plane.
    const genesisBytes = loadGenesisBytes();
    const genesisDoc   = automergeLoad<LarDoc>(genesisBytes);
    const coreHash     = (genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string | undefined) ?? null;
    expect(coreHash).toBeTruthy();                                   // metadata present
    expect(genesisDoc.blobs?.[ENGINE_CORE_ID]?.blob).toBeFalsy();    // bytes stripped from the CRDT

    // The CID plane: mirror the genesis CAS files (genesis/cas/<cid>, via the manifest)
    // into a local fs CAS. Each wiki island's nodefs storage is a child of cas.storageDir,
    // so the worker derives the same `<storageDir>/cas` dir and pulls engine + plugins by CID.
    const cas = setupCasFromGenesis(genesisDoc);

    // Seed a vessel Repo — the island needs the lararium doc only for its structural tiddlers;
    // the engine bytes ride the CID plane, never the doc.
    const vesselRepo    = openRepo({ backend: new MemoryBackend() });
    const laraiumHandle = await vesselRepo.import<LarDoc>(genesisBytes);

    const wikiHandle = await vesselRepo.create<LarDoc>();
    wikiHandle.change((d) => {
      (d as unknown as Record<string, unknown>)["tiddlers"] = {};
    });

    const pool = new VesselIslandPool({ caps: {},
      workerScriptUrl: ISLAND_JS,
      mainRepo:        vesselRepo,
      docBooks:        OPEN_BOOKS,
      storageRoot:     cas.storageDir, cidDir:     cas.cidDir,
      resolvePluginCids: async () => ({ ok: true as const, pluginCids: cas.pluginCids }),
    });

    try {
      // mountWiki awaits ea. Timeout → island failed to resolve bytes from the CID plane.
      await pool.mountWiki(WIKI_ID, {
        coreHash,
        recipe:   { wikiSlug: "test" },
        grants:   { islandUrl: laraiumHandle.url, wikiUrl: wikiHandle.url },
      });

      expect(pool.tier(WIKI_ID)).toBe("wela");
    } finally {
      await pool.disposeAll();
      await vesselRepo.shutdown();
      cas.cleanup();
    }
  });
});
