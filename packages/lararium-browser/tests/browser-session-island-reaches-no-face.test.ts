/**
 * browser-session-island-reaches-no-face — THE BROWSER'S POOL HANDS A SESSION'S ISLAND NO REPO. A session's island asks for the reach and the
 * actor standing on the vessel's Repo, and draws a refusal to each; the wiki's own island beside it draws both (the control). The node's
 * pool answers the same on a real island in `lararium-node/tests/surface-mount-real-island.test.ts`.
 */
import { afterEach, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { repoReach, seatRepoReach, seatRepoWear } from "@lararium/mesh/repo-wear";
import { BrowserVesselIslandPool } from "../src/browser-vessel-island-pool.js";

afterEach(() => { vi.unstubAllGlobals(); });

test("RED: a session's island draws no reach and no actor off the vessel's Repo; CONTROL: a wiki's island draws both", async () => {
  const said: Array<Record<string, unknown>> = [];
  class SilentWorker extends EventTarget { postMessage(msg: Record<string, unknown>): void { said.push(msg); } terminate(): void {} }
  let last: SilentWorker | null = null;
  vi.stubGlobal("Worker", class extends SilentWorker { constructor() { super(); last = this; } });
  const repo = new Repo({ network: [] });
  seatRepoReach(repo, "reach-1");
  seatRepoWear(repo, { actor: async () => "ab" });
  const pool = new BrowserVesselIslandPool({ workerScriptUrl: new URL("https://house.test/island.js"), mainRepo: repo, resolvePluginCids: async () => ({ ok: true, pluginCids: [] }) });
  // The pool's own spawn seam, as an activation calls it.
  const host = (pool as unknown as { _host: { spawnWorker(spawn?: { session: true }): unknown } })._host;
  const drawn = async (spawn?: { session: true }): Promise<unknown[]> => {
    said.length = 0;
    host.spawnWorker(spawn);
    for (const ask of [{ type: "wiki:grant-ask", requestId: "g", under: repoReach(repo, "asker") }, { type: "daemon:wear-actor-request", requestId: "w", face: "group-a", documentId: "d", replica: "r" }]) last!.dispatchEvent(new MessageEvent("message", { data: ask }));
    await new Promise((r) => setTimeout(r, 0));
    return said.map((m) => m["standing"] ?? m["actor"] ?? m["refusal"]);
  };
  expect(await drawn({ session: true })).toEqual(["unavailable", "worn-face-unwritable"]);
  expect(await drawn()).toEqual(["stands", "ab"]);
  await pool.disposeAll();
  await repo.shutdown();
});
