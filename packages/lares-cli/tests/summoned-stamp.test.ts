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
  test("RED: a put carries nothing; a msg its stream, writer and heard cursor; a get carries none", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources("ferry"))).plan).toEqual(call("put", { title: "T", text: "x" }));
    expect((await callPlan(parseArgs(["msg", "note=built"]), sources("ferry"))).plan).toEqual(call("msg", { note: "built", stream: "ferry", writer: "ferry", heard: "ferry" }));
    expect((await callPlan(parseArgs(["get", "title=T"]), sources("ferry"))).plan).toEqual(call("get", { title: "T" }));
  });
  test("RED: a msg on another stream carries the writer and moves no cursor; a named writer or heard wins", async () => {
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), sources("ferry"))).plan).toEqual(call("msg", { stream: "tern", note: "n", writer: "ferry" }));
    expect((await callPlan(parseArgs(["msg", "writer=own", "heard=tern", "note=n"]), sources("ferry"))).plan).toEqual(call("msg", { writer: "own", heard: "tern", note: "n", stream: "ferry" }));
  });
  test("a name the call gives wins; a call no summons started stamps nothing", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "work=road"]), sources("ferry"))).plan).toEqual(call("put", { title: "T", work: "road" }));
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources(null))).plan).toEqual(call("put", { title: "T", text: "x" }));
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), sources(null))).plan).toEqual(call("msg", { stream: "tern", note: "n" }));
  });
});

describe("a summoned msg names the stream it leaves (one-msg-shape)", () => {
  const at = "lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act";
  const withAt = (summoned: string | null, address: string | null): CallSources => ({ ...sources(summoned), summonedAt: () => address });
  test("RED: a msg from its own stream carries from=<its stream address>; a named from wins; another stream, a put and no summons carry none", async () => {
    expect((await callPlan(parseArgs(["msg", "to=kite", "note=n"]), withAt("ferry", at))).plan).toEqual(call("msg", { to: "kite", note: "n", stream: "ferry", writer: "ferry", heard: "ferry", from: at }));
    expect((await callPlan(parseArgs(["msg", "to=kite", "from=lar:///elsewhere", "note=n"]), withAt("ferry", at))).plan).toEqual(call("msg", { to: "kite", from: "lar:///elsewhere", note: "n", stream: "ferry", writer: "ferry", heard: "ferry" }));
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), withAt("ferry", at))).plan).toEqual(call("msg", { stream: "tern", note: "n", writer: "ferry" }));
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), withAt("ferry", at))).plan).toEqual(call("put", { title: "T", text: "x" }));
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), withAt(null, null))).plan).toEqual(call("msg", { stream: "tern", note: "n" }));
  });
  test("the summons' address reads whole, or not at all", async () => {
    const { summonedAddress } = await import("../src/summoned-stream.js");
    expect(summonedAddress({ LARES_SUMMONED: `ferry@${at}` })).toBe(at);
    expect(summonedAddress({ LARES_SUMMONED: "ferry" })).toBeNull();
    expect(summonedAddress({ LARES_SUMMONED: "ferry@lar://forge/ha.ka.ba/shrine/spirit/kite/the-act" })).toBeNull();
    expect(summonedAddress({})).toBeNull();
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

describe("a summoned body reads the stream it serves (wake.burns.into-the-stream)", () => {
  test("the address names the stream tiddler, absolute where it crosses; a pet named alone reads with no stream", async () => {
    const { summonedStream, summonedStreamRef } = await import("../src/summoned-stream.js");
    const title = "lar:///ha.ka.ba/shrine/spirit/ferry/the-act";
    const crossing = "lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act";
    expect(summonedStream({ LARES_SUMMONED: `ferry@${crossing}` })).toBe("ferry");
    expect(summonedStreamRef({ LARES_SUMMONED: `ferry@${crossing}` })).toMatchObject({ pet: "ferry", title, island: "forge", recipe: "forge", address: crossing });
    expect(summonedStreamRef({ LARES_SUMMONED: `ferry@${title}` })).toMatchObject({ title, island: null, recipe: "default" });
    expect(summonedStream({ LARES_SUMMONED: "ferry" })).toBe("ferry");
    expect(summonedStreamRef({ LARES_SUMMONED: "ferry" })).toBeNull();
  });
  test("a recipe in the address, a wake record, or another pet's stream reads as no summons", async () => {
    const { summonedStream, summonedStreamRef } = await import("../src/summoned-stream.js");
    for (const bad of ["ferry@forge:lar:///ha.ka.ba/shrine/spirit/ferry/the-act", "ferry@lar:///ha.ka.ba/memory/wake/0123456789abcdef", "ferry@lar://forge/ha.ka.ba/shrine/spirit/kite/the-act", "ferry@lar://Forge/ha.ka.ba/shrine/spirit/ferry/the-act"]) {
      expect(summonedStream({ LARES_SUMMONED: bad })).toBeNull();
      expect(summonedStreamRef({ LARES_SUMMONED: bad })).toBeNull();
    }
  });
});

test("a body message carries no wake provenance: breath stays the caller's own word", async () => {
  const src = sources("ferry");
  expect((await callPlan(parseArgs(["msg", "note=n"]), src)).plan).toEqual(call("msg", { note: "n", stream: "ferry", writer: "ferry", heard: "ferry" }));
  expect((await callPlan(parseArgs(["get", "title=T"]), src)).plan).toEqual(call("get", { title: "T" }));
});
