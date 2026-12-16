/**
 * mcp-door — the aho's door-riding child (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/iris.stands.in-the-forge-surface).
 *
 * A forge bench holds no python seat (no surface container, no venv holding `mcp`), so its `lares mcp aho` answered
 * `initialize` and listed ZERO tools while the same body's `lares get` answered over the vessel's socket. The child resolves
 * where the house's socket stands on this disk and no python seat does, and serves the python seat's five tools over the door
 * the CLI's record calls ride (`houseAsk`).
 *
 * The answers here ride a planted door (`DoorCall`); the resolution reads a planted socket probe; the spawn reads the built
 * entry (`dist/src/mcp-door.js`: a bench builds before it tests). Nothing reaches a live house.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { ahoHost } from "../src/mcp-aho.js";
import { answerFrame, runDoorTool, serveDoor, DOOR_TOOLS, type DoorCall } from "../src/mcp-door.js";
import { doorEntry, resolveLaresDoor, resolveLaresMcp } from "../src/mcp-resolve.js";

let dir: string;
const prior = { root: process.env["LAR_ROOT"], home: process.env["HOME"] };
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mcp-door-"));
  process.env["HOME"] = join(dir, "operator"); // no ~/.lares/lares-surface.env: no container house
  process.env["LAR_ROOT"] = join(dir, "house");
});
afterEach(() => {
  for (const [k, v] of [["LAR_ROOT", prior.root], ["HOME", prior.home]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  rmSync(dir, { recursive: true, force: true });
});

/** A planted door: it records each call and answers as told. */
function planted(answer: (p: Record<string, unknown>) => Awaited<ReturnType<DoorCall>>): { call: DoorCall; sent: Record<string, unknown>[] } {
  const sent: Record<string, unknown>[] = [];
  return { sent, call: async (p) => { sent.push(p); return answer(p); } };
}

describe("the door child resolves where the house's socket stands and no python seat does", () => {
  it("RED without the socket: no child, no entry (the cause still reads); GREEN with it: this Node runs the door entry, the hearth's root in its env", () => {
    const entry = doorEntry();
    expect(resolveLaresDoor({ socket: () => false, entry: () => entry })).toBeNull();
    const door = resolveLaresDoor({ socket: () => true, entry: () => entry });
    expect(existsSync(entry), "the built door entry (pnpm build)").toBe(true);
    expect(door).toEqual({ command: process.execPath, args: [entry], env: { LAR_ROOT: join(dir, "house") } });
  });

  it("a relative or unnamed root resolves no door child", () => {
    process.env["LAR_ROOT"] = "relative/house";
    expect(resolveLaresDoor({ socket: () => true, entry: doorEntry })).toBeNull();
    process.env["LAR_ROOT"] = "";
    expect(resolveLaresDoor({ socket: () => true, entry: doorEntry })).toBeNull();
  });

  it("CONTROL: a scratch root with no socket and no sensorium still records no harness entry", () => {
    expect(resolveLaresMcp(join(dir, "clone"))).toBeNull();
  });
});

describe("the aho over the door child lists the lares tools", () => {
  it("RED: an aho whose child resolves none lists ZERO tools; GREEN: over the built door entry it lists get, put, delete, rename, act", async () => {
    const listed = async (argv: () => { argv: string[] } | null): Promise<unknown> => {
      const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
      const frames: Record<string, unknown>[] = [];
      let buf = "";
      stdout.on("data", (d: Buffer) => { buf += d.toString(); for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) { frames.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
      const host = ahoHost({ argv, stdin, stdout, stderr, pacing: { firstMs: 5, capMs: 20 } });
      stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } })}\n`);
      stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
      stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })}\n`);
      for (let n = 0; n < 200 && !frames.some((f) => f["id"] === 2); n++) await new Promise((r) => setTimeout(r, 25));
      stdin.end();
      await host.done;
      const answer = frames.find((f) => f["id"] === 2) as { result?: { tools?: { name: string }[] } } | undefined;
      return (answer?.result?.tools ?? []).map((t) => t.name);
    };
    expect(await listed(() => null)).toEqual([]);
    expect(await listed(() => ({ argv: [process.execPath, doorEntry()] }))).toEqual(["get", "put", "delete", "rename", "act"]);
  }, 20_000);
});

describe("each tool rides the vessel's call as the python seat's `_door` does", () => {
  it("get sends its own address (by title, or the page address by filter) and the mcp surface", async () => {
    const door = planted(() => ({ ok: true, output: { address: "lar:///engine.record.reads", text: "x" } }));
    await runDoorTool(door.call, "get", { title: "lar:///a.b.c", aperture: "measure" });
    expect(door.sent[0]).toEqual({ verb: "lar:///engine.record.reads", params: { title: "lar:///a.b.c", aperture: "measure" }, surface: "mcp" });
    const paged = planted(() => ({ ok: true, output: { address: "lar:///engine.filter.pages" } }));
    await runDoorTool(paged.call, "get", { filter: "[prefix[x]]", params: { extra_word: 1 } });
    expect(paged.sent[0]).toEqual({ verb: "lar:///engine.filter.pages", params: { "extra-word": 1, filter: "[prefix[x]]" }, surface: "mcp" });
  });

  it("a record tool answered from another class refuses tool-class-crossed", async () => {
    const door = planted(() => ({ ok: true, output: { address: "lar:///engine.law.indexes" } }));
    await expect(runDoorTool(door.call, "put", { title: "t", text: "x" })).rejects.toThrow(/^tool-class-crossed:/);
  });

  it("an unlanded write refuses by its decision; a seat act refuses seat-act-unheld naming the CLI hand; a host act names the terminal", async () => {
    await expect(runDoorTool(planted(() => ({ ok: true, output: { address: "lar:///engine.record.puts", decision: "conflict", refusal: "base-moved" } })).call, "put", { title: "t" }))
      .rejects.toThrow(/^put-conflict: nothing landed · refusal base-moved/);
    await expect(runDoorTool(planted(() => ({ ok: true, output: { handler: "seat", address: "lar:///sense.memory.recalls" } })).call, "act", { address: "lar:///sense.memory.recalls" }))
      .rejects.toThrow(/^seat-act-unheld: .*`lares lar:\/\/\/sense\.memory\.recalls …`/);
    await expect(runDoorTool(planted(() => ({ ok: true, output: { handler: "host", address: "lar:///carriage.residency.moves" } })).call, "act", { address: "lar:///carriage.residency.moves" }))
      .rejects.toThrow(/^host-door:/);
  });

  it("a msg act with no stream lands on the summoned stream; a named stream stands", async () => {
    const door = planted(() => ({ ok: true, output: {} }));
    const env = { LARES_SUMMONED: "pet@lar://forge/x.y.z" };
    await runDoorTool(door.call, "act", { address: "lar:///engine.msg.lands", args: { text: "hi" } }, env);
    await runDoorTool(door.call, "act", { address: "lar:///engine.msg.lands", args: { text: "hi", stream: "mine" } }, env);
    expect(door.sent.map((s) => (s["params"] as Record<string, unknown>)["stream"])).toEqual(["pet@lar://forge/x.y.z", "mine"]);
  });

  it("a door refusal reaches the client as a tool error, and the frames answer by id", async () => {
    const door = planted(() => ({ ok: false, message: "cap-denied: no" }));
    const answer = await answerFrame(door.call, { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "get", arguments: { title: "t" } } });
    expect(answer).toEqual({ jsonrpc: "2.0", id: 7, result: { content: [{ type: "text", text: "cap-denied: no" }], isError: true } });
    expect(await answerFrame(door.call, { jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    expect((await answerFrame(door.call, { jsonrpc: "2.0", id: 8, method: "nope" }))?.["error"]).toMatchObject({ code: -32601 });
  });

  it("serveDoor answers a stream in order and ends with the client", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough();
    let out = "";
    stdout.on("data", (d: Buffer) => { out += d.toString(); });
    const served = serveDoor({ stdin, stdout, call: planted(() => ({ ok: true, output: { address: "lar:///engine.record.reads", ok: 1 } })).call });
    stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })}\n${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get", arguments: { title: "t" } } })}\n`);
    stdin.end();
    await served;
    const frames = out.trim().split("\n").map((l) => JSON.parse(l) as { id: number; result: Record<string, unknown> });
    expect(frames.map((f) => f.id)).toEqual([1, 2]);
    expect((frames[0]!.result["tools"] as unknown[]).length).toBe(DOOR_TOOLS.length);
    expect(frames[1]!.result["isError"]).toBe(false);
  });
});
