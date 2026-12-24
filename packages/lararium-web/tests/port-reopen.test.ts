/**
 * port-reopen — a lost port becomes the adaptor's own reset, paced; a standing refusal gives up by name.
 */
import { expect, test } from "vitest";
import { reopeningEar, type RoadMessage, type RoadTrouble } from "../src/page/port-reopen.js";

function rig(delays: readonly number[] = [0, 10, 20]) {
  const heard: RoadMessage[] = []; const troubles: RoadTrouble[] = []; const timers: Array<{ run: () => void; ms: number }> = [];
  const ear = reopeningEar({ portId: "p1", forward: (m) => heard.push(m), trouble: (t) => troubles.push(t), delays, later: (run, ms) => timers.push({ run, ms }) });
  const tick = (): number => { const next = timers.shift()!; next.run(); return next.ms; };
  return { ear, heard, troubles, timers, tick };
}

test("a port gone under a standing page reaches the adaptor as one reset, and every other message passes untouched", () => {
  const r = rig();
  r.ear({ type: "port:delta", portId: "p1", cursor: 3 });
  expect(r.heard).toEqual([{ type: "port:delta", portId: "p1", cursor: 3 }]);
  r.ear({ type: "port:gone", portId: "p1", reason: "island-cooled" });
  r.ear({ type: "transport:refused", reason: "port-unknown" });   // the burst that follows a gone port asks once
  expect(r.timers.length).toBe(1);
  expect(r.tick()).toBe(0);
  expect(r.heard[1]).toEqual({ type: "port:reset", portId: "p1", reason: "island-cooled" });
  expect(r.troubles).toEqual([{ kind: "reopening", reason: "island-cooled", attempt: 1 }]);
  // CONTROL: another port's leaving asks nothing here.
  r.ear({ type: "port:gone", portId: "other", reason: "x" });
  expect(r.timers.length).toBe(0);
});

test("a refused placement asks the port open again; a snapshot starts the count afresh", () => {
  const r = rig();
  r.ear({ type: "transport:refused", reason: "port-unknown" });
  r.tick();
  r.ear({ type: "port:snapshot", portId: "p1", i: 1, n: 1 });
  expect(r.troubles.at(-1)).toEqual({ kind: "reopened" });
  expect(r.heard.at(-1)).toEqual({ type: "port:snapshot", portId: "p1", i: 1, n: 1 });
  r.ear({ type: "transport:refused", reason: "port-unknown" });
  expect(r.tick()).toBe(0);   // the first delay again
});

test("a port that keeps refusing gets asked at each delay in turn, then the ear gives up by name until the vessel rebinds", () => {
  const r = rig([0, 10, 20]);
  const paced: number[] = [];
  for (let i = 0; i < 3; i++) { r.ear({ type: "transport:refused", reason: "surface-unknown" }); paced.push(r.tick()); }
  expect(paced).toEqual([0, 10, 20]);
  r.ear({ type: "transport:refused", reason: "surface-unknown" });
  expect(r.timers.length).toBe(0);
  expect(r.troubles.at(-1)).toEqual({ kind: "gave-up", reason: "surface-unknown" });
  r.ear({ type: "transport:refused", reason: "surface-unknown" });
  expect(r.troubles.filter((t) => t.kind === "gave-up").length).toBe(1);
  // The vessel rebinds (this tab took the floor): the ask goes again at once.
  r.ear({ type: "transport:rebound", reason: "tab-took-the-floor" });
  expect(r.tick()).toBe(0);
  expect(r.heard.at(-1)).toEqual({ type: "port:reset", portId: "p1", reason: "tab-took-the-floor" });
});
