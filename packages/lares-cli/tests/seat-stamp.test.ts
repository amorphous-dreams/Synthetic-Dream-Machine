/**
 * seat-stamp.test.ts — THE CLI READS THE PLACE (lar:///ha.ka.ba/memory/forge/seat-by-intent#/the-bench-carries-the-seat).
 *
 * Every `lares` call walks up from its working directory to the seat card and stamps as the seat: a put or msg carries the
 * seat's `work=` (the touch log), a msg its `stream=`, a floor run its `holder=`. A name the call gives wins; a summons
 * (`LARES_SUMMONED`) stamps ahead of the card; a call outside any bench stamps as nobody and says so.
 */
import { describe, expect, test } from "vitest";
import { callPlan, type CallSources } from "../src/commands/call.js";
import { floorLineOf } from "../src/floor-gate.js";
import { parseArgs } from "../src/parse-args.js";
import type { SeatStamp } from "../src/seat-card.js";

const SEATED: SeatStamp = { work: "ferry", holder: "ferry#1", stream: "ferry" };
const NOBODY: SeatStamp = { nobody: "no seat card stands above /tmp/x, so this call stamps as nobody" };
const sources = (seat: SeatStamp, summoned: string | null = null): CallSources => ({
  read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); }, summoned: () => summoned, seat: () => seat,
});
const call = (verb: string, params: Record<string, unknown>) => ({ verb: "call", args: { verb, params, surface: "cli" } });

describe("a call inside a bench stamps as its seat", () => {
  test("RED: a put carries the seat's work, a msg its work and stream; a get carries neither", async () => {
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), sources(SEATED))).plan).toEqual(call("put", { title: "T", text: "x", work: "ferry" }));
    expect((await callPlan(parseArgs(["msg", "note=built"]), sources(SEATED))).plan).toEqual(call("msg", { note: "built", stream: "ferry", work: "ferry" }));
    expect((await callPlan(parseArgs(["get", "title=T"]), sources(SEATED))).plan).toEqual(call("get", { title: "T" }));
  });
  test("a name the call gives wins, and a summons stamps ahead of the card", async () => {
    expect((await callPlan(parseArgs(["msg", "stream=tern", "work=road", "note=n"]), sources(SEATED))).plan).toEqual(call("msg", { stream: "tern", work: "road", note: "n" }));
    expect((await callPlan(parseArgs(["msg", "note=n"]), sources(SEATED, "braid#1"))).plan).toEqual(call("msg", { note: "n", stream: "braid#1", work: "braid" }));
  });
  test("outside any bench a put or msg stamps as nobody and says so; a read says nothing", async () => {
    const put = await callPlan(parseArgs(["put", "title=T", "text=x"]), sources(NOBODY));
    expect(put.plan).toEqual(call("put", { title: "T", text: "x" }));
    expect(put.nobody).toContain("stamps as nobody");
    expect((await callPlan(parseArgs(["get", "title=T"]), sources(NOBODY))).nobody).toBeNull();
    // A summoned process stamps as its summons, so it never reads as nobody.
    expect((await callPlan(parseArgs(["msg", "note=n"]), sources(NOBODY, "braid#1"))).nobody).toBeNull();
  });
});

describe("a beat inside a bench carries its writer and moves its seat's cursor (weave#/hearing)", () => {
  const MIRRORED: SeatStamp = { work: "ferry", holder: "ferry:writer", stream: "ferry", mirror: "lar:///ha.ka.ba/memory/seat/ferry/1" };
  const SEAT = "lar:///ha.ka.ba/memory/seat/ferry/1";
  test("RED: a msg on the seat's own stream (named or not, by its pet) stamps writer=<holder> and heard=<mirror>; a #<n> stream reads as no stream of the seat's", async () => {
    expect((await callPlan(parseArgs(["msg", "note=n"]), sources(MIRRORED))).plan).toEqual(call("msg", { note: "n", stream: "ferry", work: "ferry", writer: "ferry:writer", heard: SEAT }));
    expect((await callPlan(parseArgs(["msg", "stream=ferry", "note=n"]), sources(MIRRORED))).plan).toEqual(call("msg", { stream: "ferry", note: "n", work: "ferry", writer: "ferry:writer", heard: SEAT }));
    const { seatStampArgv } = await import("../src/host-bridge.js");
    expect(seatStampArgv(["msg", "note=n"], MIRRORED, null)).toEqual(["msg", "note=n", "stream=ferry", "work=ferry", "writer=ferry:writer", `heard=${SEAT}`]);
    expect(seatStampArgv(["msg", "stream=ferry#1", "note=n"], MIRRORED, null)).toEqual(["msg", "stream=ferry#1", "note=n", "work=ferry", "writer=ferry:writer"]);
  });
  test("RED: a msg on another stream carries the writer and moves no cursor; a named writer or heard wins; a put stamps neither", async () => {
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=n"]), sources(MIRRORED))).plan).toEqual(call("msg", { stream: "tern", note: "n", work: "ferry", writer: "ferry:writer" }));
    expect((await callPlan(parseArgs(["msg", "writer=own", "heard=ferry", "note=n"]), sources(MIRRORED))).plan).toEqual(call("msg", { writer: "own", heard: "ferry", note: "n", stream: "ferry", work: "ferry" }));
    expect((await callPlan(parseArgs(["put", "title=T"]), sources(MIRRORED))).plan).toEqual(call("put", { title: "T", work: "ferry" }));
    const { seatStampArgv } = await import("../src/host-bridge.js");
    expect(seatStampArgv(["msg", "stream=tern", "note=n"], MIRRORED, null)).toEqual(["msg", "stream=tern", "note=n", "work=ferry", "writer=ferry:writer"]);
    expect(seatStampArgv(["put", "title=T"], MIRRORED, null)).toEqual(["put", "title=T", "work=ferry"]);
  });
});

describe("a floor run inside a bench holds as its seat", () => {
  test("RED: the seat's holder stands where the line names none; a named holder wins; no seat holds as the user", () => {
    expect(floorLineOf(["run", "x"], {}, "joshu", "ferry#1").holder).toBe("ferry#1");
    expect(floorLineOf(["run", "x"], { holder: "own#9" }, "joshu", "ferry#1").holder).toBe("own#9");
    expect(floorLineOf(["run", "x"], {}, "joshu", null).holder).toBe("joshu");
  });
});

describe("a forwarded call carries the stamp the host walk reads", () => {
  test("RED: the bridge stamps put and msg from the seat card before the call crosses the wall; a named value wins; a read stays bare", async () => {
    const { seatStampArgv } = await import("../src/host-bridge.js");
    expect(seatStampArgv(["put", "title=T"], SEATED, null)).toEqual(["put", "title=T", "work=ferry"]);
    expect(seatStampArgv(["msg", "note=n"], SEATED, null)).toEqual(["msg", "note=n", "stream=ferry", "work=ferry"]);
    expect(seatStampArgv(["msg", "note=n", "work=road"], SEATED, null)).toEqual(["msg", "note=n", "work=road", "stream=ferry"]);
    expect(seatStampArgv(["get", "title=T"], SEATED, null)).toEqual(["get", "title=T"]);
    expect(seatStampArgv(["put", "title=T"], NOBODY, null)).toEqual(["put", "title=T"]);
    expect(seatStampArgv(["put", "title=T"], SEATED, "braid#1")).toEqual(["put", "title=T"]);
  });
  test("RED: a spirit seat or a returning hum with no house root stays on the host, and rides to the vessel only with the bridged half", async () => {
    const { decideRoute } = await import("../src/host-bridge.js");
    const base = { env: { HOME: "/h" }, fsProbe: { exists: () => true }, tty: false, shim: "/s", commands: ["spirit"] };
    expect(decideRoute({ ...base, argv: ["spirit", "seat", "work=x", "body=codex"] })).toBe("local");
    expect(decideRoute({ ...base, argv: ["spirit", "hum", "file=-"] })).toBe("local");
    expect(decideRoute({ ...base, argv: ["spirit", "hum", "ferry"] })).toBe("forward");
    expect(decideRoute({ ...base, argv: ["spirit", "hum", "ferry", "end=compaction", "file=-"] })).toBe("forward");
    expect(decideRoute({ ...base, argv: ["spirit", "seat", "work=x", "bridged=AAA"] })).toBe("forward");
    expect(decideRoute({ ...base, argv: ["spirit", "om", "ferry"] })).toBe("forward");
  });
});

describe("a stream card names its own stream (lar:///ha.ka.ba/memory/forge/last-close)", () => {
  test("RED: LARES_SEAT_CARD naming a stream card stamps that stream's holder; no gesture env reads", async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { cardText, seatHere, seatStamp, streamCardOf, streamCardPathOf, writeStreamCard } = await import("../src/seat-card.js");
    const b = mkdtempSync(join(tmpdir(), "stamp-"));
    try {
      const card = { instance: "ferry#1", pet: "ferry", n: "1", work: "lar:///ha.ka.ba/memory/forge/ferry", body: "codex" as const, model: "unreported", bench: b, branch: "", stream: "ferry#1", holder: "ferry:writer", mandate: "m@x", shrine: "s", mirror: "lar:///ha.ka.ba/memory/seat/ferry/1", seated: "t", depth: "1", current: "auto", bearing: "ferry.seated.carries", session: "lar://ferry@b/ferry.seated.carries", gesture: "writer" };
      mkdirSync(join(b, ".lares")); writeFileSync(join(b, ".lares", "seat"), cardText(card));
      expect(streamCardOf(card, "reader")).toMatchObject({ gesture: "reader", holder: "ferry:reader" });
      const at = writeStreamCard(card, "reader");
      expect(at).toBe(streamCardPathOf(card, "reader"));
      expect(streamCardPathOf(card, "writer")).toBe(join(b, ".lares", "seat"));
      expect(seatStamp(seatHere("/", { LARES_SEAT_CARD: at }), "/")).toMatchObject({ holder: "ferry:reader", stream: "ferry" });
      expect(seatStamp(seatHere(b, { LARES_SEAT_GESTURE: "reader" }), b)).toMatchObject({ holder: "ferry:writer" });
    } finally { rmSync(b, { recursive: true, force: true }); }
  });
});
