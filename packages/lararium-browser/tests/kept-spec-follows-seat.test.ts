/**
 * kept-spec-follows-seat (browser) — the shared scenario over the browser vessel's own pool and worker handle. This project
 * runs in Node, which holds no Web Worker: a stand-in serves the one global the pool spawns, on this thread.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { BrowserVesselIslandPool } from "../src/browser-vessel-island-pool.js";
import { NO_PLUGINS, mountSpec } from "../../lararium-mesh/tests/island-rig.js";
import { ISLAND_BODY, SEAT_FOLLOW_ANSWERS, seatFollowScenario } from "../../lararium-tw5/tests/seat-follow-scenario.js";

type Hear = (m: unknown) => void;
const workerScriptUrl = new URL("https://vessel.test/island.js");
const islandBody = (0, eval)(ISLAND_BODY) as (say: Hear) => Hear;

class StandInWorker extends EventTarget {
  private readonly hear: Hear = islandBody((m) => this.say(m));
  private gone = false;
  constructor() { super(); this.say({ type: "ready" }); }
  private say(data: unknown): void { setImmediate(() => { if (!this.gone) this.dispatchEvent(new MessageEvent("message", { data })); }); }
  postMessage(m: unknown): void { this.hear(m); }
  terminate(): void { this.gone = true; }
}
beforeAll(() => { vi.stubGlobal("Worker", StandInWorker); });
afterAll(() => { vi.unstubAllGlobals(); });

test("a moved seat, a read's wake and a rotated face each reach the browser vessel's islands", async () => {
  const out = await seatFollowScenario(() => new BrowserVesselIslandPool({ workerScriptUrl, resolvePluginCids: NO_PLUGINS }));
  expect(out).toEqual(SEAT_FOLLOW_ANSWERS);
});

test("a page's port opens by the policy the vessel hands in", async () => {
  const pool = new BrowserVesselIslandPool({ workerScriptUrl, resolvePluginCids: NO_PLUGINS, portPolicy: (binding) => ({ faceId: "face", actor: binding, edits: false, bags: [], admin: false }) });
  await pool.mountWiki("garden", mountSpec());
  expect(pool.placePort("garden", "page", { type: "port:open", portId: "p", wikiUri: "garden", actor: "page", width: "full", maxRecordBytes: 4096, maxBatchBytes: 8192 })).toEqual({ ok: true });
  await pool.disposeAll();
});
