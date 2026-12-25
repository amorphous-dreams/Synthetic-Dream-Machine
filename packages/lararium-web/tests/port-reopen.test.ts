/**
 * port-reopen — a lost port becomes the adaptor's own reset; events pace it and no clock does; a standing refusal gives up by name.
 */
import { expect, test } from "vitest";
import { reopeningEar, type RoadMessage, type RoadTrouble } from "../src/page/port-reopen.js";

function rig(attempts = 3) {
  const heard: RoadMessage[] = []; const troubles: RoadTrouble[] = []; const steps: Array<() => void> = [];
  const ear = reopeningEar({ portId: "p1", forward: (m) => heard.push(m), trouble: (t) => troubles.push(t), attempts, settle: (step) => steps.push(step) });
  /** The burst passed: run the step it left. */
  const pass = (): void => { steps.shift()!(); };
  return { ear, heard, troubles, steps, pass };
}

test("a port gone under a standing page reaches the adaptor as one reset, and every other message passes untouched", () => {
  const r = rig();
  r.ear({ type: "port:delta", portId: "p1", cursor: 3 });
  expect(r.heard).toEqual([{ type: "port:delta", portId: "p1", cursor: 3 }]);
  r.ear({ type: "port:gone", portId: "p1", reason: "island-cooled" });
  r.ear({ type: "transport:refused", reason: "port-unknown" });   // the burst that follows a gone port asks once
  expect(r.steps.length).toBe(1);
  r.pass();
  expect(r.heard[1]).toEqual({ type: "port:reset", portId: "p1", reason: "island-cooled" });
  expect(r.troubles).toEqual([{ kind: "reopening", reason: "island-cooled", attempt: 1 }]);
  // CONTROL: another port's leaving, and a refusal that names another port, ask nothing here.
  r.ear({ type: "port:gone", portId: "other", reason: "x" });
  r.ear({ type: "transport:refused", portId: "other", reason: "port-unleased" });
  expect(r.steps.length).toBe(0);
});

test("a refused placement asks the port open again; a snapshot starts the count afresh", () => {
  const r = rig();
  r.ear({ type: "transport:refused", reason: "port-unknown" });
  r.pass();
  r.ear({ type: "port:snapshot", portId: "p1", i: 1, n: 1 });
  expect(r.troubles.at(-1)).toEqual({ kind: "reopened" });
  expect(r.heard.at(-1)).toEqual({ type: "port:snapshot", portId: "p1", i: 1, n: 1 });
  r.ear({ type: "transport:refused", reason: "port-unknown" });
  r.pass();
  expect(r.troubles.at(-1)).toEqual({ kind: "reopening", reason: "port-unknown", attempt: 1 });
});

test("each refusal of the module's own ask spends one attempt; past the last it gives up by name, and outside events start a new run", () => {
  const r = rig(3);
  // Each refused open sends two messages; the pair reads as one answer.
  const refuse = (): void => { r.ear({ type: "transport:refused", portId: "p1", reason: "surface-unknown" }); r.ear({ type: "port:gone", portId: "p1", reason: "surface-unknown" }); };
  refuse(); r.pass();
  refuse(); r.pass();
  refuse(); r.pass();
  expect(r.troubles.filter((t) => t.kind === "reopening").map((t) => (t as { attempt: number }).attempt)).toEqual([1, 2, 3]);
  refuse(); r.pass();
  expect(r.troubles.at(-1)).toEqual({ kind: "gave-up", reason: "surface-unknown" });
  expect(r.steps.length).toBe(0);
  expect(r.heard.filter((m) => m.type === "port:reset").length).toBe(3);
  // The person writes again and the vessel refuses that placement: a new run asks.
  r.ear({ type: "transport:refused", portId: "p1", reason: "port-unleased" });
  r.pass();
  expect(r.troubles.at(-1)).toEqual({ kind: "reopening", reason: "port-unleased", attempt: 1 });
  // The vessel rebinds (this tab took the floor): the ask goes at once, with no step between.
  r.ear({ type: "transport:rebound", reason: "tab-took-the-floor" });
  expect(r.heard.at(-1)).toEqual({ type: "port:reset", portId: "p1", reason: "tab-took-the-floor" });
  expect(r.troubles.at(-1)).toEqual({ kind: "reopening", reason: "tab-took-the-floor", attempt: 1 });
});
