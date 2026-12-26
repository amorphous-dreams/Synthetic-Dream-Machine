/**
 * browser-session-island-reaches-no-face — THE BROWSER'S POOL HANDS A SESSION'S ISLAND NO REPO. A session's island asks for the reach
 * standing on the vessel's Repo and draws a refusal; the wiki's own island beside it draws the reach (the control). The node's
 * pool answers the same on a real island in `lararium-node/tests/surface-mount-real-island.test.ts`.
 */
import { afterEach, expect, test, vi } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { repoReach, seatRepoReach } from "@lararium/mesh/repo-wear";
import { BrowserVesselIslandPool } from "../src/browser-vessel-island-pool.js";

afterEach(() => { vi.unstubAllGlobals(); });

test("RED: a session's island draws no reach off the vessel's Repo; CONTROL: a wiki's island draws it", async () => {
  const said: Array<Record<string, unknown>> = [];
  class SilentWorker extends EventTarget { postMessage(msg: Record<string, unknown>): void { said.push(msg); } terminate(): void {} }
  let last: SilentWorker | null = null;
  vi.stubGlobal("Worker", class extends SilentWorker { constructor() { super(); last = this; } });
  const repo = openRepo({ backend: new MemoryBackend() });
  seatRepoReach(repo, "reach-1");
  const pool = new BrowserVesselIslandPool({ workerScriptUrl: new URL("https://house.test/island.js"), mainRepo: repo, docBooks: { vesselOnly: () => false, bagOf: () => null }, resolvePluginCids: async () => ({ ok: true, pluginCids: [] }) });
  // The pool's own spawn seam, as an activation calls it.
  const host = (pool as unknown as { _host: { spawnWorker(spawn?: { session: true }): unknown } })._host;
  const drawn = async (spawn?: { session: true }): Promise<unknown[]> => {
    said.length = 0;
    host.spawnWorker(spawn);
    last!.dispatchEvent(new MessageEvent("message", { data: { type: "wiki:grant-ask", requestId: "g", under: repoReach(repo, "asker") } }));
    await new Promise((r) => setTimeout(r, 0));
    return said.map((m) => m["standing"]);
  };
  expect(await drawn({ session: true })).toEqual(["unavailable"]);
  expect(await drawn()).toEqual(["stands"]);
  await pool.disposeAll();
  await repo.shutdown();
});
