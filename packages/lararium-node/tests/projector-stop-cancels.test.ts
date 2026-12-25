/**
 * THE PROJECTOR'S STOP TAKES NO NEW WORK, THEN TELLS THE RUNNING RECONCILE TO END (founding-heal break 3: a face turn's `yes` hung).
 *
 *   B1 a reconcile that never resolves ends the wait because the gate told it to end (no clock): the stop names the root it left behind
 *      and answers, so the recompose behind a face turn goes on
 *   B2 a mark that lands after the stop began admits nothing: the gate takes no new root
 *   C  control: a gate that settles in time answers no root and names nothing
 */
import { describe, expect, test } from "vitest";
import { CoalesceSeat, type CoalesceOptions } from "@lararium/mesh/nalu";
import { yieldToHost } from "@lararium/mesh/host-task";
import { stop } from "../src/disk-projector/start.js";
import type { ProjectorCore } from "../src/disk-projector/core.js";
import { reconcileCarrier } from "../src/disk-projector/reconcile.js";
import { flush } from "../src/disk-projector/flush.js";

const seatOf = (run: CoalesceOptions<string>["run"]): CoalesceSeat<string> =>
  new CoalesceSeat<string>({ run, yieldPort: yieldToHost, report: (error) => { throw error; } });

const coreWith = (gate: CoalesceSeat<string>): ProjectorCore => ({
  stopping: false, gate, writing: new Set(["lar:///x"]), settleInboxes: new Set(), settleWakes: new Set(),
}) as unknown as ProjectorCore;

describe("the projector's stop ends the wait by cancellation, never by a clock", () => {
  test("a cancelled carrier reconcile does not write after a held bag read returns", async () => {
    let release!: () => void;
    let entered!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const reading = new Promise<void>((resolve) => { entered = resolve; });
    const writes: string[] = [];
    const core = {
      composition: { resolve: async () => ({ bagId: "winner" }), draw: async (uri: string) => ({ bags: new Map([[uri, "winner"]]), file: null }) },
      mirrors: [{ bagId: "winner" }, { bagId: "other" }], recordFileFn: () => {},
      bagStore: () => ({ get: async () => { entered(); await held; return null; } }),
      topRecordFn: async () => null, flush: async () => { writes.push("flush"); },
    } as unknown as ProjectorCore;
    const abort = new AbortController();
    const running = reconcileCarrier(core, "lar:///test.root.moves", abort.signal);
    await reading;
    abort.abort();
    release();
    await running;
    expect(writes).toEqual([]);
  });
  test("F1: the reconcile hands its signal to the flush it runs, so the cancellation reaches the write", async () => {
    const seen: Array<AbortSignal | undefined> = [];
    const core = {
      composition: { resolve: async () => ({ bagId: "winner" }), draw: async (uri: string) => ({ bags: new Map([[uri, "winner"]]), file: null }) },
      mirrors: [{ bagId: "winner" }], topRecordFn: async () => null, pending: new Map(),
      flush: async (_bag: string, _uri: string, _own?: boolean, signal?: AbortSignal) => { seen.push(signal); },
    } as unknown as ProjectorCore;
    const abort = new AbortController();
    await reconcileCarrier(core, "lar:///test.root.moves", abort.signal);
    expect(seen).toEqual([abort.signal]);
  });
  test("F2: a flush told to end while its render runs writes nothing after the render returns", async () => {
    let release!: () => void;
    let entered!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const rendering = new Promise<void>((resolve) => { entered = resolve; });
    const writes: string[] = [];
    const core = {
      mirrors: [{ bagId: "winner", mirrorRoot: "/nowhere" }],
      _tw5: { $tw: { wiki: { getTiddler: () => undefined } } },
      carrierFileFn: async () => { entered(); await held; return { ext: ".tid", body: "title: x\n\nbody\n", encoding: "utf8" }; },
      atomicWrite: async (path: string) => { writes.push(path); return true; },
      sited: new Map(), syncedTree: { baseAt: () => null }, pending: new Map(), writing: new Set(), projectedBags: new Set(), measure: { holdsSinceChange: 0 },
    } as unknown as ProjectorCore;
    const abort = new AbortController();
    const running = flush(core, "winner", "lar:///ha.ka.ba/probe/flush-told", false, abort.signal);
    await rendering;
    abort.abort();
    release();
    await expect(running).resolves.toBeUndefined();
    expect(writes).toEqual([]);
  });
  test("B1/B2: a reconcile that never resolves: the stop cancels, names the root, and admits no later mark", async () => {
    const ran: string[] = [];
    const gate = seatOf((root) => { ran.push(root); return new Promise<void>(() => {}); });
    gate.mark("lar:///stuck");
    await new Promise((r) => setTimeout(r, 10));
    const core = coreWith(gate);
    const said: string[] = [];
    const left = await stop(core, (line) => said.push(line));
    expect(left).toEqual(["lar:///stuck"]);
    expect(said.join("\n")).toMatch(/1 reconcile\(s\) cancelled mid-run \(lar:\/\/\/stuck\); the stop goes on/);
    expect(core.stopping).toBe(true);
    expect(core.writing.size).toBe(0);
    gate.mark("lar:///later");
    await new Promise((r) => setTimeout(r, 10));
    expect(ran).toEqual(["lar:///stuck"]);
  });
  test("S: a reconcile that observes its signal ends by it, and the stop names nothing", async () => {
    let seen = false;
    const gate = seatOf((_root, signal) => new Promise<void>((resolve) => signal.addEventListener("abort", () => { seen = true; resolve(); })));
    gate.mark("lar:///listening");
    await new Promise((r) => setTimeout(r, 10));
    const said: string[] = [];
    expect(await stop(coreWith(gate), (line) => said.push(line))).toEqual([]);
    expect(seen).toBe(true);
  });
  test("C: a gate that settles in time answers no root and names nothing", async () => {
    const gate = seatOf(async () => {});
    gate.mark("lar:///quick");
    const said: string[] = [];
    expect(await stop(coreWith(gate), (line) => said.push(line))).toEqual([]);
    expect(said).toEqual([]);
  });
});
