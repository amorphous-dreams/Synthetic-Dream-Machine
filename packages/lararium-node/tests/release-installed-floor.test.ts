import { afterEach, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ownedStore } from "../src/owned-store.js";
import { buildGenesisDoc, computeEngineCid, type GenesisPluginEntry } from "@lararium/mesh/genesis-doc";
import { cutFloor } from "@lararium/mesh/floor-manifest";
import { openFloorEnvelope } from "@lararium/mesh/floor-envelope";
import { signFloorOffering, resolveFloorWhole } from "@lararium/mesh/floor-offering";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { vesselMountFloorCid } from "@lararium/mesh/floor-pin";
import { bootSetPluginCids } from "@lararium/mesh/cas";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { genesisCasDir, genesisSeedFileBytes, loadOrMaterializeFloor, readGenesisCasManifest } from "../src/genesis-artifact.js";
import { mirrorGenesisCasFs, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { PAGE, PLUGIN, PLUGIN_TEXT } from "../../lararium-mesh/tests/release-floor-fixture.js";

const PLACE = { key: "ee".repeat(32), seed: async () => new Uint8Array(32).fill(11), fault: (where: string, error: unknown) => { throw new Error(`${where}: ${String(error)}`); } };

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

test("an installed package loads and restarts canon/plugins from its mirrored seed inventory with no checkout or network", async () => {
  const root = mkdtempSync(join(tmpdir(), "installed-release-")); roots.push(root);
  const genesisDir = join(root, "package/genesis"); mkdirSync(genesisDir, { recursive: true });
  const coreBlob = new TextEncoder().encode("core"), blob = new TextEncoder().encode(PLUGIN_TEXT);
  const plugin: GenesisPluginEntry = { id: PLUGIN, version: "unknown", sha256: sha256HexBytesSync(blob), blob, mimeType: "application/json", kind: "plugin" };
  const grammarBytes = new TextEncoder().encode(JSON.stringify({ title: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, text: "{}" }));
  const grammar: GenesisPluginEntry = { ...plugin, id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, blob: grammarBytes, sha256: sha256HexBytesSync(grammarBytes), kind: "grammar" };
  const plugins = [plugin, grammar];
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(47), blobs: plugins.map((p) => ({ id: p.id, version: "unknown", sha256: p.sha256,
    provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" } })) });
  const floor = cutFloor({ engine: computeEngineCid(sha256HexBytesSync(coreBlob)), plugins: offering.cid, bags: {
    ledger: { [PAGE]: { tiddler: { title: PAGE, text: "offline installed canon" } } },
    lararium: { [PLUGIN]: { tiddler: { title: PLUGIN, text: PLUGIN_TEXT, "plugin-type": "plugin" } } },
  } });
  const artifact = buildGenesisDoc({ actorSeed: "11".repeat(32), coreBlob, coreVersion: "1", plugins, floor: { ...floor, offering } });
  writeFileSync(join(genesisDir, "seed.json"), genesisSeedFileBytes(artifact.seed));
  writeCasEntriesFs(artifact.casEntries, genesisCasDir(genesisDir));
  const runtimeCas = join(root, "house/hearth/cas");
  const inventory = readGenesisCasManifest(genesisDir)!;
  // The vessel's own mirror lays the runtime CAS: every shipped blob, and each snapshot's envelopes by CID.
  mirrorGenesisCasFs(inventory, genesisCasDir(genesisDir), runtimeCas);
  for (const path of [".git", "bags", "house/cache/floor"]) expect(existsSync(join(root, path))).toBe(false);
  const storageDir = join(root, "house/hearth/repo");
  for (let boot = 0; boot < 2; boot++) {
    await ownedStore(storageDir, PLACE, async (repo) => {
      const island = await loadOrMaterializeFloor(repo, genesisDir);
      const cid = await vesselMountFloorCid({ source: "release", daemon: async () => null, pick: { nexus: null }, islandDoc: () => island.doc() });
      expect(cid).toBe(floor.manifestCid);
      const read = await resolveFloorWhole(cid!, async (c) => readVerifiedCasBlobFromFs(c, runtimeCas), { required: [PLUGIN] });
      expect(read).toHaveProperty("members");
      for (const [slug, text] of [["ledger", "offline installed canon"], ["lararium", PLUGIN_TEXT]]) {
        const envelope = floor.bags[slug!]!.envelopes[0]!;
        expect(openFloorEnvelope(readVerifiedCasBlobFromFs(envelope.cid, runtimeCas)!, envelope.cid).tiddler.text).toBe(text);
      }
      expect(new Set(bootSetPluginCids(island.doc()!.blobs))).toEqual(new Set(plugins.map((p) => p.sha256)));
      expect(Object.hasOwn(island.doc()!.tiddlers, PAGE)).toBe(false);
      await repo.flush();
    });
  }
});
