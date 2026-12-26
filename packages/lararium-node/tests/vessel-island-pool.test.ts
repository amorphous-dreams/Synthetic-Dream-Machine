/** vessel-island-pool (node) — what the core cannot show: a real worker thread hears the vessel's documents, and the node pool hands its port policy through. */
import { afterEach, expect, test, vi } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { NO_PLUGINS, mountSpec } from "../../lararium-mesh/tests/island-rig.js";

const WIKI = "garden", workerScriptUrl = new URL("./fixtures/repo-in-island-echo.mjs", import.meta.url);
/** The vessel files every document here under the wiki it mounts. */
const books = { bagOf: () => wikiBagUri(WIKI), vesselOnly: () => false };
let pool: VesselIslandPool | undefined;
afterEach(async () => { await pool?.disposeAll(); });

test("a change on the vessel's Repo reaches the island over its sync port, and the fresh island after a cooling", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), doc = await repo.create<{ tiddlers: Record<string, unknown> }>({ tiddlers: {} });
  const heard: string[] = [];
  pool = new VesselIslandPool({ caps: {}, workerScriptUrl, resolvePluginCids: NO_PLUGINS, mainRepo: repo, docBooks: books, onWorkerEvent: (id, msg) => { if (msg.type === "event") heard.push(`${id} ${msg.listenable} ${msg.payload["tiddlerCount"]}`); } });
  for (const [before, title] of [[0, "a"], [1, "b"]] as const) {
    await pool.mountWiki(WIKI, mountSpec({ wikiUrl: doc.url }));
    await vi.waitFor(() => expect(heard).toContain(`${WIKI} repo:synced ${before}`), 5000);
    await doc.change((d) => { d.tiddlers[title] = { title }; });
    await vi.waitFor(() => expect(heard).toContain(`${WIKI} repo:change ${before + 1}`), 5000);
    await pool.unmountWiki(WIKI);
  }
  await repo.shutdown();
});

test("a page's port opens by the policy the vessel hands in", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), doc = await repo.create({ tiddlers: {} });
  pool = new VesselIslandPool({ caps: {}, workerScriptUrl, resolvePluginCids: NO_PLUGINS, mainRepo: repo, docBooks: books, portPolicy: (binding) => ({ faceId: "face", actor: binding, edits: false, bags: [], admin: false }) });
  await pool.mountWiki(WIKI, mountSpec({ wikiUrl: doc.url }));
  expect(pool.placePort(WIKI, "page", { type: "port:open", portId: "p", wikiUri: WIKI, actor: "page", width: "full", maxBatchBytes: 8192 })).toEqual({ ok: true });
  await repo.shutdown();
});
