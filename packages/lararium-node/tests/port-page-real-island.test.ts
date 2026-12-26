/** A page lease crosses a real worker, echoes one write, and keeps a second binding outside. */
import { describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ENGINE_CORE_ID, emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { wikiUri } from "@lararium/mesh/lar-uris";
import { type PortHolderMsg } from "@lararium/mesh/record-port";
import { resolveSurfaceRecipe } from "../../lararium-mesh/src/surface-recipe.js";
import { casDirForStorage, readCasBlobFromFs } from "../src/node-cas.js";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { setupCasFromGenesis } from "./cas-test-setup.js";
import { GENESIS_SEED, loadGenesisBytes } from "./genesis-test-source.js";

const ISLAND_JS = new URL("../dist/src/node-wiki-island.js", import.meta.url);
const missing = !existsSync(GENESIS_SEED) ? "genesis/seed.json absent — build genesis" :
  !existsSync(fileURLToPath(ISLAND_JS)) ? "dist/src/node-wiki-island.js absent — build node" : null;

/** This vessel files none of these documents under a bag and keeps none for itself. */
const OPEN_BOOKS = { bagOf: () => null, vesselOnly: () => false };

describe("page port on the real island kernel", () => {
  test("write echoes once before written; a second binding cannot close its port", async () => {
    if (missing) throw new Error(missing);
    const genesisBytes = loadGenesisBytes();
    const genesisDoc = automergeLoad<LarDoc>(genesisBytes);
    const coreHash = genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string;
    const cas = setupCasFromGenesis(genesisDoc);
    const repo = openRepo({ backend: new MemoryBackend() });
    const oracle = await repo.import<LarDoc>(genesisBytes);
    const make = async (title: string) => {
      const handle = await repo.create<LarDoc>(emptyLarDoc());
      handle.change((doc) => { doc.tiddlers[title] = storedLarRecord(title, { text: title }, "test"); });
      return handle;
    };
    const catalog = await make("catalog"), canon = await make("Canon"), working = await make("Working"), plane = await make("Plane");
    catalog.change((doc) => { doc.tiddlers[wikiBagUri("port-page")] = storedLarRecord(wikiBagUri("port-page"), { text: canon.url }, "test"); });
    const verdict = await resolveSurfaceRecipe({
      wikiSlug: "port-page",
      planes: { read: (which, title) => (which === "catalog" ? catalog : oracle).doc()?.tiddlers?.[title], floorDocument: oracle.url },
      face: { facePlaneId: plane.url, planes: [{ name: "lar:///ha.ka.ba/bags/persona-synthetic", document: plane.url }], slotDocument: (_wiki, kind) => kind === "working" ? working.url : null },
      mayRead: () => true,
      plugins: { coreHash, islandBlobs: oracle.doc()?.blobs, lookup: () => undefined, readBytes: (cid) => readCasBlobFromFs(cid, casDirForStorage(cas.storageDir)) },
      profile: "face",
    });
    if (!verdict.ok) throw new Error(`${verdict.refusal}: ${verdict.detail}`);
    let edits = false;
    const received: PortHolderMsg[] = [];
    const waiting: Array<() => void> = [];
    const pool = new VesselIslandPool({ caps: {},
      workerScriptUrl: ISLAND_JS, mainRepo: repo, docBooks: OPEN_BOOKS, storageRoot: cas.storageDir, cidDir: cas.cidDir,
      resolvePluginCids: async () => ({ ok: true as const, pluginCids: cas.pluginCids }),
      portPolicy: (binding) => ({ faceId: "face:port-page", actor: binding, edits, bags: [], admin: false }),
      onPortMessage: (_binding, _key, msg) => { received.push(msg); waiting.shift()?.(); },
    });
    const until = async (predicate: () => boolean): Promise<void> => {
      for (let n = 0; n < 32 && !predicate(); n++) await new Promise<void>((resolve) => waiting.push(resolve));
      expect(predicate()).toBe(true);
    };
    try {
      const session = { sessionId: "port-page-session", generation: 0 };
      const key = await pool.mountSurface({ sessionId: "port-page-session", generation: 0, surfaceId: "page", recipe: verdict.recipe });
      const open = { type: "port:open", portId: "p", wikiUri: wikiUri("port-page"), actor: "A", width: "full", edits: true, maxRecordBytes: 8_388_608, maxBatchBytes: 16_777_216 };
      expect(pool.placePort(key, "A", open, session)).toEqual({ ok: true });
      await until(() => received.some((msg) => msg.type === "port:snapshot"));
      expect(pool.placePort(key, "B", { type: "port:close", portId: "p" }, session)).toEqual({ ok: false, reason: "port-owned" });
      expect(pool.placePort(key, "A", { type: "port:write", portId: "p", records: [{ title: "Denied", fields: { text: "no" } }] }, session)).toEqual({ ok: true });
      await until(() => received.some((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "Denied")));
      expect(received.find((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "Denied"))).toMatchObject({ records: [{ title: "Denied", refused: "edits-not-granted" }] });
      edits = true;
      expect(pool.placePort(key, "A", { type: "port:write", portId: "p", records: [{ title: "First", fields: { text: "one" } }] }, session)).toEqual({ ok: true });
      await until(() => received.some((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "First")));
      expect(received.filter((msg) => msg.type === "port:changes" && msg.entries.some((entry) => entry.title === "First"))).toHaveLength(1);
      expect(received.findIndex((msg) => msg.type === "port:changes" && msg.entries.some((entry) => entry.title === "First")))
        .toBeLessThan(received.findIndex((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "First")));
      expect(received.filter((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "First"))).toHaveLength(1);
      expect(pool.placePort(key, "A", { type: "port:write", portId: "p", records: [{ title: "Second", fields: { text: "two" } }] }, session)).toEqual({ ok: true });
      await until(() => received.some((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "Second")));
      expect(received.filter((msg) => msg.type === "port:changes" && msg.entries.some((entry) => entry.title === "Second"))).toHaveLength(1);
      expect(received.filter((msg) => msg.type === "port:changes" && msg.entries.some((entry) => entry.title === "First"))).toHaveLength(1);
      expect(received.filter((msg) => msg.type === "port:written" && msg.records.some((record) => record.title === "First"))).toHaveLength(1);
    } finally {
      await pool.disposeAll(); await repo.shutdown(); cas.cleanup();
    }
  });
});
