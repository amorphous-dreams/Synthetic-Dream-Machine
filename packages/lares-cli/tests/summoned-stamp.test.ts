/**
 * seat-stamp.test.ts — A SUMMONED CALL STAMPS AS ITS SPIRIT (one-circle: the stream the summon forks).
 *
 * A process a summons started carries `LARES_SUMMONED` (the launch cap sets it): a put or msg carries its pet as `work=` (the
 * touch log), a msg its `stream=`, its `writer=` and, on its own stream, its heard cursor (`heard=<pet>`); a floor run holds as
 * its pet. A name the call gives wins; a call no summons started stamps nothing.
 */
import { describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { floorLineOf } from "../src/floor-gate.js";
import { parseArgs } from "../src/parse-args.js";

const sources = (summoned: string | null = null): CallSources => ({
  read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => summoned,
});
const call = (verb: string, params: Record<string, unknown>) => ({ verb: "call", args: { verb, params, surface: "cli" } });

describe("a summoned call stamps as its Spirit", () => {
  test("RED: a put carries the pet as work; a msg its work, stream, writer and heard cursor; a get carries none", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources("ferry"))).plan).toEqual(call("put", { title: "T", text: "x", work: "ferry" }));
    expect((await callPlan(parseArgs(["msg", "note=built"]), sources("ferry"))).plan).toEqual(call("msg", { note: "built", stream: "ferry", work: "ferry", writer: "ferry", heard: "ferry" }));
    expect((await callPlan(parseArgs(["get", "title=T"]), sources("ferry"))).plan).toEqual(call("get", { title: "T" }));
  });
  test("RED: a msg on another stream carries the writer and moves no cursor; a named writer or heard wins", async () => {
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), sources("ferry"))).plan).toEqual(call("msg", { stream: "tern", note: "n", work: "ferry", writer: "ferry" }));
    expect((await callPlan(parseArgs(["msg", "writer=own", "heard=tern", "note=n"]), sources("ferry"))).plan).toEqual(call("msg", { writer: "own", heard: "tern", note: "n", stream: "ferry", work: "ferry" }));
  });
  test("a name the call gives wins; a call no summons started stamps nothing", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "work=road"]), sources("ferry"))).plan).toEqual(call("put", { title: "T", work: "road" }));
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources(null))).plan).toEqual(call("put", { title: "T", text: "x" }));
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), sources(null))).plan).toEqual(call("msg", { stream: "tern", note: "n" }));
  });
});

describe("a summoned floor run holds as its Spirit", () => {
  test("RED: the summoned pet holds where the line names none; a named holder wins; no summons holds as the user", () => {
    expect(floorLineOf(["run", "x"], {}, "joshu", "ferry").holder).toBe("ferry");
    expect(floorLineOf(["run", "x"], { holder: "own" }, "joshu", "ferry").holder).toBe("own");
    expect(floorLineOf(["run", "x"], {}, "joshu", null).holder).toBe("joshu");
  });
});

describe("a spirit verb forwards whole", () => {
  test("RED: hum, om and ah forward to the vessel like every spirit verb; no seat half stays on the host", async () => {
    const { decideRoute } = await import("../src/host-bridge.js");
    const base = { env: { HOME: "/h" }, fsProbe: { exists: () => true }, tty: false, shim: "/s", commands: ["spirit"] };
    expect(decideRoute({ ...base, argv: ["spirit", "hum", "file=-"] })).toBe("forward");
    expect(decideRoute({ ...base, argv: ["spirit", "hum", "ferry", "end=compaction", "file=-"] })).toBe("forward");
    expect(decideRoute({ ...base, argv: ["spirit", "om", "ferry"] })).toBe("forward");
  });
});

describe("a summoned breath carries its wake", () => {
  test("two wakes keep one pet and carry distinct provenance; a pet named alone reads with no wake", async () => {
    const { summonedStream, summonedBreath } = await import("../src/summoned-stream.js");
    const a = "lar:///ha.ka.ba/memory/wake/0123456789abcdef";
    const b = "lar:///ha.ka.ba/memory/wake/fedcba9876543210";
    expect(summonedStream({ LARES_SUMMONED: `ferry@${a}` })).toBe("ferry");
    expect(summonedStream({ LARES_SUMMONED: `ferry@${b}` })).toBe("ferry");
    expect(summonedBreath({ LARES_SUMMONED: `ferry@${a}` })).toBe(a);
    expect(summonedBreath({ LARES_SUMMONED: `ferry@${b}` })).toBe(b);
    expect(summonedStream({ LARES_SUMMONED: "ferry" })).toBe("ferry");
    expect(summonedBreath({ LARES_SUMMONED: "ferry" })).toBeNull();
    expect(summonedBreath({ LARES_SUMMONED: "ferry@bad" })).toBeNull();
  });
  test("a wake that crosses from its wiki names that wiki, and the title reads the same either way (ah.finds.its-stream)", async () => {
    const { summonedStream, summonedBreath, summonedWake } = await import("../src/summoned-stream.js");
    const a = "lar:///ha.ka.ba/memory/wake/owed-0123456789abcdef";
    expect(summonedStream({ LARES_SUMMONED: `ferry@forge:${a}` })).toBe("ferry");
    expect(summonedWake({ LARES_SUMMONED: `ferry@forge:${a}` })).toEqual({ title: a, recipe: "forge" });
    expect(summonedBreath({ LARES_SUMMONED: `ferry@forge:${a}` })).toBe(a);
    expect(summonedWake({ LARES_SUMMONED: `ferry@${a}` })).toEqual({ title: a, recipe: null });
    expect(summonedWake({ LARES_SUMMONED: "ferry" })).toBeNull();
    for (const bad of [`ferry@Forge:${a}`, `ferry@:${a}`, `ferry@forge:`, `ferry@for ge:${a}`]) expect(summonedWake({ LARES_SUMMONED: bad })).toBeNull();
  });
});

test("a body message carries its wake without overriding an explicit breath", async () => {
  const wake = "lar:///ha.ka.ba/memory/wake/0123456789abcdef";
  const src: CallSources = { ...sources("ferry"), breath: () => wake };
  expect((await callPlan(parseArgs(["msg", "note=n"]), src)).plan).toEqual(call("msg", { note: "n", stream: "ferry", work: "ferry", writer: "ferry", heard: "ferry", breath: wake }));
  const named = "lar:///ha.ka.ba/memory/wake/fedcba9876543210";
  expect((await callPlan(parseArgs(["msg", `breath=${named}`, "note=n"]), src)).plan).toEqual(call("msg", { note: "n", breath: named, stream: "ferry", work: "ferry", writer: "ferry", heard: "ferry" }));
  expect((await callPlan(parseArgs(["get", "title=T"]), src)).plan).toEqual(call("get", { title: "T" }));
});
