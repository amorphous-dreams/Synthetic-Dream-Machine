import { test } from "node:test";
import assert from "node:assert/strict";
import { stopIfIdle } from "./forge-lifecycle.mjs";

function house(counts) {
  let state = { phase: "running", nonce: "one", base: 1 };
  let stopped = 0;
  return {
    read: async () => state,
    openEdges: async () => counts.shift(),
    cas: async (_forge, old, next) => old.base !== state.base ? null : (state = { ...next, base: state.base + 1 }),
    stop: async () => { stopped++; },
    current: () => state,
    stops: () => stopped,
  };
}

test("an idle forge stops after the second edge count", async () => {
  const doors = house([0, 0]);
  assert.deepEqual(await stopIfIdle("forge", doors), { decision: "stopped" });
  assert.equal(doors.current().phase, "stopped");
  assert.equal(doors.stops(), 1);
});

test("an edge admitted during the claim cancels the stop", async () => {
  const doors = house([0, 1]);
  assert.deepEqual(await stopIfIdle("forge", doors), { decision: "busy" });
  assert.equal(doors.current().phase, "running");
  assert.equal(doors.stops(), 0);
});

test("an unreadable second count leaves the stopping claim and never stops", async () => {
  const doors = house([0]);
  let calls = 0;
  doors.openEdges = async () => { if (++calls === 1) return 0; throw new Error("unreadable"); };
  await assert.rejects(stopIfIdle("forge", doors), /unreadable/);
  assert.equal(doors.current().phase, "stopping");
  assert.equal(doors.stops(), 0);
});
