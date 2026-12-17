/**
 * outbox — Iris keeps an outbox (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/iris.keeps.an-outbox).
 *
 * When the house sleeps or sits down, a hand's put, msg or hum must not vanish or refuse wordless: a write that finds no door
 * rests on the body's disk, one file per write, its intent whole, names itself queued, and pours when a hand next reaches the
 * door. Both hands (the CLI and the MCP door child) share the one outbox.
 *
 * Every door here is planted; no test reaches a live house (a live `cmdCall` in a forge would find the vessel's socket).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { burn, callPourAnswer, enqueue, intentId, listOutbox, outboxDir, OutboxUnseated, pour, pourLine, POURING_ENV, unhold, type OutboxEntry, type PourAnswer } from "../src/outbox.js";
import { pourBeforeCall } from "../src/outbox-live.js";
import { answerFrame, runDoorTool, type DoorCall } from "../src/mcp-door.js";
import { queueCall } from "../src/commands/call.js";
import { queueSpiritLine } from "../src/commands/spirit.js";
import { stdinWords, useStdin } from "../src/commands/spirit/words.js";
import { exitFor } from "../src/render.js";
import type { ParsedArgs } from "../src/parse-args.js";

let dir: string;
let box: string;
const prior = { outbox: process.env["LARES_OUTBOX"], pouring: process.env[POURING_ENV], summoned: process.env["LARES_SUMMONED"] };
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "outbox-"));
  box = join(dir, "outbox");
  process.env["LARES_OUTBOX"] = box;
  delete process.env[POURING_ENV];
  delete process.env["LARES_SUMMONED"];
});
afterEach(() => {
  for (const [k, v] of [["LARES_OUTBOX", prior.outbox], [POURING_ENV, prior.pouring], ["LARES_SUMMONED", prior.summoned]] as const) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  rmSync(dir, { recursive: true, force: true });
});

const putIntent = (text: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "Room 4", text, base: "sha256-abc" }, surface: "cli" } });
const files = (): string[] => (existsSync(box) ? readdirSync(box).filter((n) => n.endsWith(".json")) : []);

describe("the outbox seats on the body's disk", () => {
  it("LARES_OUTBOX, then the forge body's home, then the house root's run dir; a process naming none refuses outbox-unseated", () => {
    expect(outboxDir({ LARES_OUTBOX: "/x/box", LARES_FORGE_HOME: "/home/forge", LAR_ROOT: "/lar" })).toBe("/x/box");
    expect(outboxDir({ LARES_FORGE_HOME: "/home/forge", LAR_ROOT: "/lar" })).toBe("/home/forge/.lares/outbox");
    expect(outboxDir({ LAR_ROOT: "/lar" })).toBe("/lar/run/outbox");
    expect(outboxDir({ LARES_HOUSE: "/h" })).toBe("/h/run/outbox");
    expect(outboxDir({ LAR_ROOT: "relative", HOME: "/home/op" })).toBeNull();
    expect(() => enqueue(putIntent("a"), { hand: "cli", why: "w", dir: null })).toThrow(OutboxUnseated);
  });
});

describe("a write rests whole, one file per write, idempotent by intent", () => {
  it("the intent rests whole (verb, params, base) under its digest; the same intent queued twice rests once with one request id", () => {
    const first = enqueue(putIntent("hello"), { hand: "cli", why: "daemon-unreachable" });
    expect(first.fresh).toBe(true);
    expect(first.path).toBe(join(box, `${intentId(putIntent("hello"))}.json`));
    const rested = JSON.parse(readFileSync(first.path, "utf8")) as OutboxEntry;
    expect(rested.intent).toEqual(putIntent("hello"));
    expect(rested.base).toBe("sha256-abc");
    expect(rested.requestId).toMatch(/^outbox-/);
    const again = enqueue(putIntent("hello"), { hand: "mcp", why: "door-silent" });
    expect(again.fresh).toBe(false);
    expect(again.entry.requestId).toBe(first.entry.requestId);
    expect(files()).toHaveLength(1);
    enqueue(putIntent("another"), { hand: "cli", why: "w" });
    expect(files()).toHaveLength(2);
  });
});

describe("the pour: a landed entry burns, a refusal holds by name, a silent door keeps everything", () => {
  it("landed burns; refused holds with its words and pours no more; silent stops the pour", async () => {
    const a = enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry;
    const b = enqueue(putIntent("b"), { hand: "cli", why: "w" }).entry;
    const sent: string[] = [];
    const answers: Record<string, PourAnswer> = { [a.id]: { state: "landed" }, [b.id]: { state: "refused", message: "conflict: nothing landed · observed sha256-new" } };
    const report = await pour(async (e) => { sent.push(e.requestId); return answers[e.id]!; });
    expect(report.landed).toEqual([a.id]);
    expect(report.held).toEqual([{ id: b.id, message: "conflict: nothing landed · observed sha256-new" }]);
    expect(sent.sort()).toEqual([a.requestId, b.requestId].sort());
    expect(listOutbox().map((e) => [e.id, e.held])).toEqual([[b.id, "conflict: nothing landed · observed sha256-new"]]);
    expect(pourLine(report)).toMatch(/poured 1 · held 1/);
    // A held entry pours no more until a hand lifts it; a hand may burn it.
    const second = await pour(async () => { throw new Error("never sent"); });
    expect(second.landed).toEqual([]);
    expect(unhold(b.id)).toBe(true);
    expect(listOutbox()[0]!.held).toBeUndefined();
    expect(burn(b.id)).toBe(true);
    expect(files()).toEqual([]);
  });

  it("a door still silent stops the pour and keeps every entry, its request id unchanged for the retry", async () => {
    const a = enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry;
    enqueue(putIntent("b"), { hand: "cli", why: "w" });
    let dials = 0;
    const report = await pour(async () => { dials++; return { state: "silent", message: "daemon-unreachable" }; });
    expect(dials).toBe(1);
    expect(report.silent).toBe("daemon-unreachable");
    expect(report.resting).toBe(2);
    expect(listOutbox().find((e) => e.id === a.id)!.requestId).toBe(a.requestId);
  });

  it("the kairos pours only where something rests, and a replayed line never pours in turn", async () => {
    let sends = 0;
    const send = async (): Promise<PourAnswer> => { sends++; return { state: "landed" }; };
    expect(await pourBeforeCall(send)).toBeNull();
    enqueue(putIntent("a"), { hand: "cli", why: "w" });
    expect(await pourBeforeCall(send, { ...process.env, [POURING_ENV]: "1" })).toBeNull();
    expect(sends).toBe(0);
    expect((await pourBeforeCall(send))!.landed).toHaveLength(1);
    expect(sends).toBe(1);
  });

  it("a write's unlanded decision reads as a refusal; owed's kin and a plain answer land", () => {
    expect(callPourAnswer({ ok: true, output: { decision: "conflict", observed: "sha256-x" } })).toEqual({ state: "refused", message: "conflict: nothing landed · observed sha256-x" });
    expect(callPourAnswer({ ok: false, error: "cap-denied: no" })).toEqual({ state: "refused", message: "cap-denied: no" });
    expect(callPourAnswer({ ok: true, output: { decision: "put" } })).toEqual({ state: "landed" });
  });
});

/** A planted door: it records each call and answers as told. */
function planted(answer: (p: Record<string, unknown>) => Awaited<ReturnType<DoorCall>>): { call: DoorCall; sent: Record<string, unknown>[] } {
  const sent: Record<string, unknown>[] = [];
  return { sent, call: async (p) => { sent.push(p); return answer(p); } };
}
const silent = planted(() => ({ ok: false, silent: true, message: "door-silent: no house door answers this process" }));

describe("the MCP hand: a write that finds no door rests in the outbox and answers queued", () => {
  it("put on a silent door answers band/queued (before the outbox it refused door-silent and kept nothing); its call rests whole", async () => {
    const out = await runDoorTool(silent.call, "put", { title: "Room 4", text: "hi", base: "sha256-abc" }, process.env) as Record<string, unknown>;
    expect(out["decision"]).toBe("queued");
    expect(out["band"]).toBe("queued");
    expect(String(out["has"])).toMatch(/band\/queued/);
    const [entry] = listOutbox();
    expect(entry!.hand).toBe("mcp");
    expect(entry!.base).toBe("sha256-abc");
    expect(entry!.intent).toEqual({ kind: "call", verb: "call", args: { verb: "lar:///engine.record.puts", params: { title: "Room 4", text: "hi", base: "sha256-abc" }, surface: "mcp" } });
  });

  it("a msg through act queues on its own stream; a read on a silent door still refuses by name, keeping nothing", async () => {
    const env = { ...process.env, LARES_SUMMONED: "iris-sprite-awakens@lar://forge/x" };
    const out = await runDoorTool(silent.call, "act", { address: "lar:///engine.msg.lands", args: { note: "crest" } }, env) as Record<string, unknown>;
    expect(out["decision"]).toBe("queued");
    expect((listOutbox()[0]!.intent as unknown as { args: { params: Record<string, unknown> } }).args.params["stream"]).toBe("iris-sprite-awakens@lar://forge/x");
    await expect(runDoorTool(silent.call, "get", { title: "Room 4" }, env)).rejects.toThrow(/door-silent/);
    expect(listOutbox()).toHaveLength(1);
  });

  it("a refusal the house names (not a silent door) never queues", async () => {
    const refused = planted(() => ({ ok: false, message: "cap-denied: the cap does not reach the bag" }));
    await expect(runDoorTool(refused.call, "put", { title: "Room 4", text: "hi" }, process.env)).rejects.toThrow(/cap-denied/);
    expect(listOutbox()).toEqual([]);
  });

  it("a tool call pours first: the pour's words ride the answer", async () => {
    const live = planted(() => ({ ok: true, output: { decision: "put" } }));
    const answer = await answerFrame(live.call, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "put", arguments: { title: "Room 4", text: "hi" } } }, process.env, async () => "outbox: poured 2") as { result: { content: { text: string }[]; isError: boolean } };
    expect(answer.result.isError).toBe(false);
    expect(answer.result.content.map((c) => c.text)).toContain("outbox: poured 2");
  });
});

const parsed = (command: string, positional: string[]): ParsedArgs => ({ command, positional, options: {}, flags: {} });

describe("the CLI hand: a write that finds no door rests in the outbox and exits queued", () => {
  it("a put queues its whole plan (the call the door would have sent) and exits owed's kin; a get never queues", async () => {
    const sources = { read: () => Buffer.from(""), stdin: async () => Buffer.from(""), summoned: () => null };
    const exit = await queueCall(parsed("put", ["title=Room 4", "text=hello", "base=sha256-abc"]), sources, new Error("no lares daemon at /x.sock"));
    expect(exit).toBe(exitFor("queued"));
    expect(exitFor("queued")).toBe(6);
    const [entry] = listOutbox();
    expect(entry!.hand).toBe("cli");
    expect(entry!.why).toMatch(/no lares daemon/);
    expect(entry!.intent).toEqual({ kind: "call", verb: "call", args: { verb: "put", params: { title: "Room 4", text: "hello", base: "sha256-abc" }, surface: "cli" } });
    expect(await queueCall(parsed("get", ["title=Room 4"]), sources, new Error("x"))).toBeNull();
    expect(listOutbox()).toHaveLength(1);
  });

  it("a summoned msg queues on the summoned stream, as the door would have sent it", async () => {
    const sources = { read: () => Buffer.from(""), stdin: async () => Buffer.from(""), summoned: () => "iris-sprite-awakens@lar://forge/x" };
    await queueCall(parsed("msg", ["note=crest: one line"]), sources, new Error("no lares daemon"));
    const params = (listOutbox()[0]!.intent as unknown as { args: { params: Record<string, unknown> } }).args.params;
    expect(params["stream"]).toBe("iris-sprite-awakens@lar://forge/x");
    expect(params["writer"]).toBe("iris-sprite-awakens@lar://forge/x");
  });

  it("a hum's line rests whole with the report it read on stdin; the CLI and MCP hands share the one outbox", async () => {
    // The hum read its words off stdin (the one road a breath's words ride) before the door answered nothing; the line keeps them.
    const argv = ["spirit", "hum", "iris-sprite-awakens", "bearing=iris.keeps.an-outbox"];
    useStdin(async () => "the report");
    expect(await stdinWords()).toBe("the report");
    const exit = await queueSpiritLine(parsed("spirit", ["hum", "iris-sprite-awakens"]), argv, stdinWords, "no lares daemon");
    useStdin(null);
    expect(exit).toBe(6);
    await runDoorTool(silent.call, "put", { title: "Room 5", text: "x" }, process.env);
    const kinds = listOutbox().map((e) => e.intent.kind).sort();
    expect(kinds).toEqual(["call", "line"]);
    const line = listOutbox().find((e) => e.intent.kind === "line")!.intent;
    expect(line).toEqual({ kind: "line", argv, stdin: "the report" });
  });
});
