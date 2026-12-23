/** kept-spec-follows-seat (node) — the shared scenario over the node vessel's own pool and real worker threads. */
import { expect, test } from "vitest";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { ISLAND_BODY, SEAT_FOLLOW_ANSWERS, seatFollowScenario } from "../../lararium-tw5/tests/seat-follow-scenario.js";

const body = new URL(`data:text/javascript,${encodeURIComponent(`import { parentPort } from "node:worker_threads"; parentPort.on("message", (${ISLAND_BODY})((m) => parentPort.postMessage(m)));`)}`);

test("a moved seat, a read's wake, an open page and a rotated face each reach the node vessel's islands", async () => {
  const out = await seatFollowScenario((portPolicy) => new VesselIslandPool({ portPolicy, caps: {}, workerScriptUrl: body, resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }) }));
  expect(out).toEqual(SEAT_FOLLOW_ANSWERS);
});
