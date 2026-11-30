/**
 * THE PROJECTOR'S STOP TAKES NO NEW WORK, THEN WAITS A BOUNDED WHILE (founding-heal break 3: a face turn's `yes` hung).
 *
 *   B1 a reconcile that never resolves holds the stop no longer than its bound: the stop names the root it left running
 *      and answers, so the recompose behind a face turn goes on
 *   B2 a mark that lands after the stop began admits nothing: the gate takes no new root
 *   C  control: a gate that settles in time answers no root and names nothing
 */
import { describe, expect, test } from "vitest";
import { KeyedReconcileGate } from "@lararium/mesh/projection-nalu";
import { stop } from "../src/disk-projector/start.js";
import type { ProjectorCore } from "../src/disk-projector/core.js";

const coreWith = (gate: KeyedReconcileGate<string>): ProjectorCore => ({
  stopping: false, gate, writing: new Set(["lar:///x"]), settleInboxes: new Set(), settleWakes: new Set(),
}) as unknown as ProjectorCore;

describe("the projector's stop answers within its bound", () => {
  test("B1/B2: a reconcile that never resolves: the stop answers past the bound, names the root, and admits no later mark", async () => {
    const ran: string[] = [];
    const gate = new KeyedReconcileGate<string>({ reconcile: (root) => { ran.push(root); return new Promise<void>(() => {}); }, yieldFn: async () => {} });
    gate.mark("lar:///stuck");
    await new Promise((r) => setTimeout(r, 10));
    const core = coreWith(gate);
    const said: string[] = [];
    const t0 = Date.now();
    const left = await stop(core, 100, (line) => said.push(line));
    expect(Date.now() - t0).toBeLessThan(2_000);
    expect(left).toEqual(["lar:///stuck"]);
    expect(said.join("\n")).toMatch(/1 reconcile\(s\) still ran after 100ms \(lar:\/\/\/stuck\); the stop goes on/);
    expect(core.stopping).toBe(true);
    expect(core.writing.size).toBe(0);
    gate.mark("lar:///later");
    await new Promise((r) => setTimeout(r, 10));
    expect(ran).toEqual(["lar:///stuck"]);
  });
  test("C: a gate that settles in time answers no root and names nothing", async () => {
    const gate = new KeyedReconcileGate<string>({ reconcile: async () => {}, yieldFn: async () => {} });
    gate.mark("lar:///quick");
    const said: string[] = [];
    expect(await stop(coreWith(gate), 1_000, (line) => said.push(line))).toEqual([]);
    expect(said).toEqual([]);
  });
});
