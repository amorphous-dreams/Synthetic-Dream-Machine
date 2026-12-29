/**
 * mcp-aho — the Node host's binding of the aho (road L45a): `lares mcp aho -- <child argv…>`.
 *
 * The binding owns the client's stdio, spawns the surface as a child, frames JSON-RPC by the line and spaces each respawn
 * on a cadence that decides nothing. A FAKE child stands in for the surface here (`fixtures/aho/fake-mcp-child.mjs`): the test kills it,
 * lets it die mid-call, and holds it down, and the client's stream reads on through every one. No container runs.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { darkRead, keepShelf, shelfPath, takeShelf } from "../src/mcp-dark.js";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { ahoHost, poured, signedCall, type AhoHost } from "../src/mcp-aho.js";
import { ewerBeside } from "../src/mcp-ewer.js";
import { listOutbox, type OutboxEntry } from "../src/outbox.js";
import { seatHouseAsk } from "../src/house-door.js";

const CHILD = join(import.meta.dirname, "fixtures", "aho", "fake-mcp-child.mjs");
const BIN = join(import.meta.dirname, "..", "bin", "lares.mjs");
const MARK = "s3cr3t-payload-marker";
const INIT = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "fixture-client", version: "1" } };

type Frame = Record<string, unknown>;

/** The client's side of a stream pair: frames out by the line, and a wait for the next frame a predicate names. */
function wire(write: (line: string) => void, read: NodeJS.ReadableStream) {
  const frames: Frame[] = [];
  const waiters: { want: (f: Frame) => boolean; done: (f: Frame) => void }[] = [];
  let buffer = "";
  read.setEncoding("utf8");
  read.on("data", (chunk: string) => {
    buffer += chunk;
    for (let at = buffer.indexOf("\n"); at !== -1; at = buffer.indexOf("\n")) {
      const frame = JSON.parse(buffer.slice(0, at)) as Frame; buffer = buffer.slice(at + 1);
      frames.push(frame);
      const i = waiters.findIndex((w) => w.want(frame));
      if (i !== -1) waiters.splice(i, 1)[0]!.done(frame);
    }
  });
  const next = (want: (f: Frame) => boolean): Promise<Frame> => new Promise((done) => {
    const had = frames.find(want);
    if (had) done(had); else waiters.push({ want, done });
  });
  const send = (frame: Frame): void => write(`${JSON.stringify(frame)}\n`);
  return { frames, next, send, ask: (frame: Frame): Promise<Frame> => { send(frame); return next((f) => f["id"] === frame["id"] && f["method"] === undefined); } };
}

/** Text off a stream, and a wait for a line a pattern names (the seat's own log speaks the one signal a respawn gives). */
function logOf(read: NodeJS.ReadableStream) {
  let text = "";
  const waiters: { want: RegExp; done: () => void }[] = [];
  read.setEncoding("utf8");
  read.on("data", (chunk: string) => {
    text += chunk;
    for (const w of waiters.filter((x) => x.want.test(text))) { waiters.splice(waiters.indexOf(w), 1); w.done(); }
  });
  return { text: () => text, heard: (want: RegExp): Promise<void> => new Promise((done) => { if (want.test(text)) done(); else waiters.push({ want, done }); }) };
}

const textOf = (frame: Frame): string => String((frame["result"] as { content?: { text?: string }[] } | undefined)?.content?.[0]?.text);
const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (holds: () => boolean): Promise<void> => { while (!holds()) await new Promise((r) => setTimeout(r, 5)); };

let dir: string;
let host: AhoHost | null;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mcp-aho-"));
  writeFileSync(join(dir, "tools.json"), JSON.stringify(["echo", "hang", "die"]));
  host = null;
});
afterEach(async () => {
  host?.close();
  await host?.done;
  seatHouseAsk(null);
  rmSync(dir, { recursive: true, force: true });
});

const pid = (): number => Number(readFileSync(join(dir, "pid"), "utf8"));
const seen = (): { pid: number; method: string | null; params: unknown }[] =>
  readFileSync(join(dir, "seen.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

/** A seat over the fake child, its client streams in hand, opened through `initialize` and the first tool list. */
async function opened(pacing: { firstMs: number; capMs: number } = { firstMs: 5, capMs: 40 }) {
  const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
  host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr, pacing });
  const client = wire((line) => stdin.write(line), stdout), log = logOf(stderr);
  const init = await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
  client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
  const listed = await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  return { stdin, client, log, init, listed };
}

describe("the aho's Node binding, over a fake child", () => {
  it("rests a write when the surface lives but the vessel refuses before dispatch", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), landed: unknown[] = [];
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox }, pacing: { firstMs: 5, capMs: 40 },
      outboxSend: async (entry) => { landed.push(entry); return { state: "landed" }; } });
    const client = wire((line) => stdin.write(line), stdout);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "vessel-unknown"), "");
    const uncertain = await client.ask({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.unknown.write", text: "maybe" } } });
    expect(textOf(uncertain)).toMatch(/^outcome-unknown:/);
    expect(listOutbox(outbox)).toHaveLength(0);
    rmSync(join(dir, "vessel-unknown"));
    writeFileSync(join(dir, "vessel-dark"), "");
    writeFileSync(join(dir, "projection-fallback"), "");
    const read = await client.ask({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "get", arguments: { title: "lar:///test.read.waits" } } });
    expect(textOf(read)).toMatch(/^<<~ has name=`get` params=`band\/owed ~ the house sleeps/);
    const answer = await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } });
    expect(textOf(answer)).toMatch(/^vessel-dark:/);
    expect(listOutbox(outbox)).toHaveLength(1);
    rmSync(join(dir, "vessel-dark"));
    const live = await client.ask({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "get", arguments: { title: "lar:///test.read.waits" } } });
    expect(JSON.parse(textOf(live))).toMatchObject({ "house-down": "true", title: "live record" });
    await client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: {} } });
    await until(() => landed.length === 1);
    expect(listOutbox(outbox)).toHaveLength(0);
  });
  it("keeps a write the house could not rest, and sends it again after a call that lands", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), landed: OutboxEntry[] = [];
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox }, pacing: { firstMs: 5, capMs: 40 },
      outboxSend: async (entry) => { landed.push(entry); return { state: "landed" }; } });
    const client = wire((line) => stdin.write(line), stdout);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "store-full"), "");
    const owed = textOf(await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.full.disk", text: "Mara's words" } } }));
    expect(owed).toMatch(/^owed: .*no space left\. This seat keeps your words at /);
    expect(owed).not.toContain("send them again");
    expect(listOutbox(outbox)).toHaveLength(1);
    rmSync(join(dir, "store-full"));
    await client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: {} } });
    await until(() => landed.length === 1);
    expect(landed[0]!.intent).toMatchObject({ args: { verb: "lar:///engine.record.puts", params: { title: "lar:///test.full.disk", text: "Mara's words" } } });
    expect(listOutbox(outbox)).toHaveLength(0);
  });
  it("pours a stopped-child write through the live house-door sender", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), landed: unknown[] = [];
    seatHouseAsk(async (verb, args, opts) => { landed.push({ verb, args, requestId: opts?.requestId }); return { status: "done", requestId: opts!.requestId!, results: { summary: { ok: true, output: { decision: "put" } } } }; });
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr, env: { ...process.env, LARES_OUTBOX: outbox }, pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout), log = logOf(stderr);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "sleep"), "");
    process.kill(pid(), "SIGKILL");
    await log.heard(/child-down generation=1\b/);
    expect(textOf(await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } }))).toMatch(/^vessel-dark:/);
    const resting = listOutbox(outbox);
    expect(resting).toHaveLength(1);
    rmSync(join(dir, "sleep"));
    await log.heard(/child-standing generation=(?!1\b)\d+\b/);
    await until(() => listOutbox(outbox).length === 0);
    expect(landed).toEqual([{ verb: "call", args: { verb: "lar:///engine.record.puts", params: { title: "lar:///test.dark.write", text: "kept" }, surface: "mcp" }, requestId: resting[0]!.requestId }]);
  });
  it("addresses the poured write's outcome to the summoned stream", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), sent: OutboxEntry[] = [];
    const stream = "lar://forge/ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox, LARES_SUMMONED: `owl@${stream}` }, pacing: { firstMs: 5, capMs: 40 },
      outboxSend: async (entry) => { sent.push(entry); return { state: "landed" }; } });
    const client = wire((line) => stdin.write(line), stdout);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "vessel-dark"), "");
    await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } });
    const id = listOutbox(outbox)[0]!.id;
    rmSync(join(dir, "vessel-dark"));
    await client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: {} } });
    await until(() => sent.length === 2);
    expect(sent[1]!.intent).toMatchObject({ args: { verb: "lar:///engine.msg.lands", params: { to: stream, note: expect.stringContaining(id) } } });
  });
  it("rests a wake said while the house stands dark, whichever msg head names it, signed by the summoned stream", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), stream = "lar://forge/ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox, LARES_SUMMONED: `owl@${stream}` }, pacing: { firstMs: 5, capMs: 40 }, outboxSend: async () => ({ state: "landed" }) });
    const client = wire((line) => stdin.write(line), stdout);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "vessel-dark"), "");
    const args = { to: "heron/hull.takes.tar", work: "read", model: "sonnet", note: "Read the hull." };
    for (const [id, address] of [[3, "msg"], [4, "lar:///engine.msg.wakes"]] as const) {
      await client.ask({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "act", arguments: { address, args } } });
    }
    expect(listOutbox(outbox).map((e) => e.intent)).toMatchObject([{ args: { verb: "msg", params: { ...args, summoned: `owl@${stream}` } } }, { args: { verb: "lar:///engine.msg.wakes", params: args } }]);
  });
  it("signs a msg by the stream the session's title names, as the terminal does, and touches no other call", () => {
    mkdirSync(join(dir, "run", "familiar"), { recursive: true });
    writeFileSync(join(dir, "run", "familiar", "stop-s1.json"), JSON.stringify({ title: "owl:familiar/watch.house.waits" }));
    const env = { LAR_ROOT: dir, CLAUDE_CODE_SESSION_ID: "s1" }, own = "owl@lar:///ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    const act = (address: string, args: Record<string, unknown>) => ({ name: "act", arguments: { address, args } });
    expect(signedCall(act("lar:///engine.msg.wakes", { to: "heron/hull.takes.tar" }), env)).toEqual(act("lar:///engine.msg.wakes", { to: "heron/hull.takes.tar", summoned: own }));
    expect(signedCall(act("msg", {}), { ...env, LARES_SUMMONED: "tern@lar:///x" })).toEqual(act("msg", { summoned: "tern@lar:///x" }));
    for (const [call, at] of [[act("msg", { summoned: "kite" }), env], [act("lar:///engine.filter.watches", {}), env], [{ name: "get", arguments: { title: "msg" } }, env], [act("msg", {}), {}]] as const) {
      expect(signedCall(call, at)).toBe(call);
    }
  });
  it("sends the outcome through the live house door after the dark write lands", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox"), calls: Record<string, unknown>[] = [];
    const stream = "lar://forge/ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    seatHouseAsk(async (_verb, args, opts) => {
      calls.push(args);
      return { status: "done", requestId: opts!.requestId!, results: { summary: { ok: true, output: { decision: "put" } } } };
    });
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox, LARES_SUMMONED: `owl@${stream}` }, pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "vessel-dark"), "");
    await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } });
    const id = listOutbox(outbox)[0]!.id;
    rmSync(join(dir, "vessel-dark"));
    await client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: {} } });
    await until(() => calls.length === 2 && listOutbox(outbox).length === 0);
    expect(calls[0]).toMatchObject({ verb: "lar:///engine.record.puts" });
    expect(calls[1]).toMatchObject({ verb: "lar:///engine.msg.lands", params: { to: stream, note: expect.stringContaining(id) } });
  });
  it("rests a dark write and pours it once when the child stands", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    const outbox = join(dir, "outbox");
    const landed: unknown[] = [];
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr,
      env: { ...process.env, LARES_OUTBOX: outbox }, pacing: { firstMs: 5, capMs: 40 },
      outboxSend: async (entry) => { landed.push(entry.intent); return { state: "landed" }; } });
    const client = wire((line) => stdin.write(line), stdout), log = logOf(stderr);
    await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    writeFileSync(join(dir, "sleep"), "");
    process.kill(pid(), "SIGKILL");
    await log.heard(/child-down generation=1\b/);
    const answer = await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } });
    expect(textOf(answer)).toMatch(/^vessel-dark:.*outbox/s);
    expect(listOutbox(outbox)).toHaveLength(1);
    expect(landed).toHaveLength(0);
    const second = await client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.dark.write", text: "kept" } } });
    expect(textOf(second)).toMatch(/^vessel-dark:/);
    expect(listOutbox(outbox)).toHaveLength(2);
    const read = await client.ask({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "get", arguments: { title: "lar:///test.dark.write" } } });
    expect(textOf(read)).toMatch(/^<<~ has name=`get` params=`band\/owed ~ the house sleeps/);
    const msgRead = await client.ask({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "act", arguments: { address: "lar:///engine.msg.lands", args: { mu: "?0" } } } });
    expect(textOf(msgRead)).toMatch(/^hearth-sleeps:/);
    expect(listOutbox(outbox)).toHaveLength(2);
    rmSync(join(dir, "sleep"));
    await log.heard(/child-standing generation=(?!1\b)\d+\b/);
    await until(() => landed.length === 2);
    expect(landed).toHaveLength(2);
    expect(landed[0]).toMatchObject({ kind: "call", verb: "call", args: { verb: "lar:///engine.record.puts", params: { title: "lar:///test.dark.write", text: "kept" }, surface: "mcp" } });
    expect(listOutbox(outbox)).toHaveLength(0);
  });
  it("first rushed list waits for the spawned child's catalog", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    host = ahoHost({ argv: [process.execPath, CHILD, dir], stdin, stdout, stderr });
    const client = wire((line) => stdin.write(line), stdout);
    client.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
    client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    client.send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const list = await client.next((f) => f["id"] === 2);
    expect(list).toMatchObject({ result: { tools: [{ name: "echo" }, { name: "hang" }, { name: "die" }] } });
    expect(client.frames.findIndex((f) => f["id"] === 1)).toBeLessThan(client.frames.findIndex((f) => f["id"] === 2));
  });
  it("seat-outlives-child: the child killed three times over leaves the seat open and the client's stream whole", async () => {
    const s = await opened();
    expect(s.init["result"]).toMatchObject({ serverInfo: { name: "fake-surface" }, capabilities: { tools: { listChanged: true } } });
    const pids = [pid()];
    for (let round = 2; round <= 4; round++) {
      process.kill(pids.at(-1)!, "SIGKILL");
      await s.log.heard(new RegExp(`child-standing generation=${round}\\b`));
      pids.push(pid());
      const said = JSON.parse(textOf(await s.client.ask({ jsonrpc: "2.0", id: `echo-${round}`, method: "tools/call", params: { name: "echo", arguments: { round } } })));
      expect(said).toEqual({ pid: pids.at(-1), arguments: { round } });
    }
    expect(new Set(pids).size).toBe(4);
    // The client read answers alone: no frame told it a child fell.
    expect(s.client.frames.filter((f) => f["method"] !== undefined)).toEqual([]);
    let ended = false;
    void host!.done.then(() => { ended = true; });
    await new Promise((r) => setTimeout(r, 20));
    expect(ended).toBe(false);
    s.stdin.end();
    expect(await host!.done).toBe(0);
    await until(() => !alive(pids.at(-1)!));
  });

  it("seat-resumes-without-reinit: each new child reads the client's own initialize from the seat, and the client sent it once", async () => {
    const s = await opened();
    const first = pid();
    process.kill(first, "SIGKILL");
    await s.log.heard(/child-standing generation=2\b/);
    const second = seen().filter((r) => r.pid !== first);
    expect(second.map((r) => r.method)).toEqual(["initialize", "notifications/initialized", "tools/list"]);
    expect(second[0]!.params).toEqual(INIT);
    expect(s.client.frames.filter((f) => (f["result"] as { serverInfo?: unknown } | undefined)?.serverInfo !== undefined)).toHaveLength(1);
  });

  it("seat-in-flight-unknown: a call in flight at the death answers `outcome-unknown` and no child reads it twice; a call with none standing answers `hearth-sleeps`", async () => {
    const s = await opened();
    const first = pid();
    const died = await s.client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "die", arguments: { text: MARK } } });
    expect(died["result"]).toMatchObject({ isError: true });
    expect(textOf(died)).toBe("outcome-unknown: re-read before re-trying");
    await s.log.heard(/child-standing generation=2\b/);
    expect(seen().filter((r) => r.method === "tools/call")).toEqual([{ pid: first, method: "tools/call", params: { name: "die", arguments: { text: MARK } } }]);
    // Hold the child down: it exits at each spawn, so none stands.
    writeFileSync(join(dir, "sleep"), "");
    process.kill(pid(), "SIGKILL");
    await s.log.heard(/child-down generation=2\b/);
    const asleep = await s.client.ask({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "echo", arguments: { text: MARK } } });
    expect(asleep["result"]).toMatchObject({ isError: true });
    expect(textOf(asleep)).toMatch(/^hearth-sleeps\b/);
    rmSync(join(dir, "sleep"));
    await s.log.heard(/child-standing generation=(?!1\b|2\b)\d+\b/);
    // The seat parked nothing: the child that woke read no call.
    expect(seen().filter((r) => r.method === "tools/call")).toHaveLength(1);
    expect(JSON.parse(textOf(await s.client.ask({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "echo", arguments: {} } })))).toMatchObject({ pid: pid() });
  });

  it("seat-lists-from-cache: with the child held down, the tool list and initialize answer as the child answered them", async () => {
    const s = await opened();
    writeFileSync(join(dir, "sleep"), "");
    process.kill(pid(), "SIGKILL");
    await s.log.heard(/child-down generation=1\b/);
    const cold = await s.client.ask({ jsonrpc: "2.0", id: 6, method: "tools/list" });
    expect(cold["result"]).toEqual(s.listed["result"]);
    expect((cold["result"] as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(["echo", "hang", "die"]);
    expect((await s.client.ask({ jsonrpc: "2.0", id: 7, method: "initialize", params: INIT }))["result"]).toEqual(s.init["result"]);
  });

  it("seat-list-changed-on-new-tools: a child that wakes with another tool list draws one list_changed; a mere respawn draws none", async () => {
    const s = await opened();
    process.kill(pid(), "SIGKILL");
    await s.log.heard(/child-standing generation=2\b/);
    writeFileSync(join(dir, "tools.json"), JSON.stringify(["echo", "hang", "die", "fresh"]));
    process.kill(pid(), "SIGKILL");
    await s.client.next((f) => f["method"] === "notifications/tools/list_changed");
    const listed = await s.client.ask({ jsonrpc: "2.0", id: 8, method: "tools/list" });
    expect((listed["result"] as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(["echo", "hang", "die", "fresh"]);
    process.kill(pid(), "SIGKILL");
    await s.log.heard(/child-standing generation=4\b/);
    expect(s.client.frames.filter((f) => f["method"] === "notifications/tools/list_changed")).toHaveLength(1);
  });

  it("seat-logs-no-payload: the seat's log names events and counts, and carries no byte of a call; CONTROL: the child read the marker", async () => {
    const s = await opened();
    expect(JSON.parse(textOf(await s.client.ask({ jsonrpc: "2.0", id: `${MARK}-id`, method: "tools/call", params: { name: "echo", arguments: { text: MARK } } })))).toMatchObject({ arguments: { text: MARK } });
    s.client.send({ jsonrpc: "2.0", id: `${MARK}-hang`, method: "tools/call", params: { name: "hang", arguments: { text: MARK } } });
    await until(() => seen().some((r) => r.method === "tools/call" && (r.params as { name?: string }).name === "hang"));
    process.kill(pid(), "SIGKILL");
    await s.client.next((f) => f["id"] === `${MARK}-hang`);
    s.stdin.write(`${MARK} not json\n`);
    await s.log.heard(/child-standing generation=2\b/);
    await s.log.heard(/frame-unparsed/);
    expect(s.log.text()).not.toContain(MARK);
    for (const line of s.log.text().trim().split("\n")) expect(line).toMatch(/^aho: [a-z-]+ generation=\d+ pending=\d+$/);
    expect(JSON.stringify(seen())).toContain(MARK);
  });
});

describe("the aho resolves its own child at each spawn", () => {
  it("keeps a modern dark call's response in the modern result shape", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    host = ahoHost({ argv: () => null, stdin, stdout, stderr, env: { ...process.env, LARES_OUTBOX: join(dir, "outbox") }, pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout);
    const answer = await client.ask({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "put", arguments: { title: "lar:///test.modern.write", text: "kept" }, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } } });
    expect(answer).toMatchObject({ result: { resultType: "complete", isError: true, content: [{ text: expect.stringMatching(/^vessel-dark:/) }] } });
  });
  it("answers a dark read without waiting for the ewer", async () => {
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    host = ahoHost({ argv: () => null, stdin, stdout, stderr, pour: () => new Promise(() => {}), pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout);
    const answer = await client.ask({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get", arguments: { title: "lar:///test.dark.read" } } });
    expect(textOf(answer)).toMatch(/band\/owed ~ the house sleeps/);
  });
  it("a dark house still greets, lists and reads: the shelf from the last seat, the words off the disk", async () => {
    const env = { ...process.env, LARES_OUTBOX: "", LARES_FORGE_HOME: "", LAR_ROOT: "", LAR_BAGS: "", LARES_HOUSE: dir };
    const seat = async (argv: readonly string[] | (() => null)) => {
      const stdin = new PassThrough(), stdout = new PassThrough();
      host = ahoHost({ argv, env, shelf: { held: await takeShelf(env), keep: (next) => keepShelf(next, env) }, stdin, stdout, stderr: new PassThrough(), pacing: { firstMs: 5, capMs: 40 } });
      return wire((line) => stdin.write(line), stdout);
    };
    const greet = async (client: Awaited<ReturnType<typeof seat>>) => {
      const init = await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
      client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
      return [init, await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" })];
    };
    const shipped = await greet(await seat(() => null));
    expect((shipped[1]!["result"] as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(expect.arrayContaining(["get", "put"]));
    host!.close(); await host!.done;
    await greet(await seat([process.execPath, CHILD, dir]));
    await until(() => existsSync(shelfPath(env)!));
    const kept = await takeShelf(env);
    host!.close(); await host!.done;
    mkdirSync(join(dir, "faces/engineer/wikis/daemon/test.dark"), { recursive: true });
    writeFileSync(join(dir, "faces/engineer/wikis/daemon/test.dark/read.tid"), "title: lar:///test.dark/read\n\nkept words\n");
    const dark = await seat(() => null);
    expect(await greet(dark)).toMatchObject([{ result: { serverInfo: kept.greeting!["serverInfo"] } }, { result: { tools: [{ name: "echo" }, { name: "hang" }, { name: "die" }] } }]);
    const get = (id: number, args: Record<string, unknown>) => dark.ask({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "get", arguments: args } });
    const read = await get(3, { title: "lar:///test.dark/read" });
    expect(textOf(read)).toMatch(/layer\/disk band\/answered ~ the house sleeps[^]*kept words/);
    expect((read["result"] as { isError?: boolean }).isError).toBeUndefined();
    expect(textOf(await get(4, { filter: "[tag[x]]" }))).toMatch(/band\/owed[^]*lares get/);
    // Canon never projects into a house: with no bags named, the checkout's own answer.
    expect(textOf(await get(5, { title: "lar:///ha.ka.ba/lares/api/noosphere-boot" }))).toMatch(/band\/owed/);
    expect(await darkRead({ name: "get", arguments: { title: "lar:///ha.ka.ba/lares/api/noosphere-boot" } }, { LARES_HOUSE: dir })).toMatch(/layer\/disk band\/answered/);
    // A waking house's herm answers ahead of the disk, a page or a filter; a line it never takes asks no herm.
    const asked: string[][] = [], herm = async (argv: readonly string[]) => { asked.push([...argv]); return argv.includes("title=lar://herm/") ? "the herm's words" : null; };
    const dark2 = (args: Record<string, unknown>) => darkRead({ name: "get", arguments: args }, { LARES_HOUSE: dir }, herm);
    expect(await dark2({ title: "lar://herm/", filter: "[all[]]" })).toBe("the herm's words");
    expect(await dark2({ title: "lar://herm/ha.ka.ba/none" })).toMatch(/band\/owed/);
    expect(await dark2({ title: "lar:///test.dark/read" })).toMatch(/kept words/);
    expect(asked).toEqual([["get", "title=lar://herm/", "filter=[all[]]"], ["get", "title=lar://herm/ha.ka.ba/none"]]);
  });
  it("harness-seat-records-the-lares-verb-alone: a resolver that names no child leaves the seat answering, and the child it names later stands; a resolver's new answer rides the next spawn", async () => {
    const other = mkdtempSync(join(tmpdir(), "mcp-aho-other-"));
    writeFileSync(join(other, "tools.json"), JSON.stringify(["echo"]));
    let child: { argv: string[] } | null = null;
    let asked = 0;
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    host = ahoHost({ argv: () => { asked++; return child; }, stdin, stdout, stderr, pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout), log = logOf(stderr);
    try {
      // No child resolves: the seat answers the handshake itself and a call reads hearth-sleeps.
      const init = await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
      expect(init["result"]).toMatchObject({ serverInfo: { name: "iris" } });
      client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
      expect(textOf(await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "echo", arguments: {} } }))).toMatch(/^hearth-sleeps\b/);
      await log.heard(/child-unresolved/);
      child = { argv: [process.execPath, CHILD, dir] };
      await log.heard(/child-standing/);
      expect(JSON.parse(textOf(await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "echo", arguments: {} } })))).toMatchObject({ pid: pid() });
      // What stands beneath the verb changes; the next spawn reads the resolver again.
      child = { argv: [process.execPath, CHILD, other] };
      const before = asked;
      process.kill(pid(), "SIGKILL");
      await client.next((f) => f["method"] === "notifications/tools/list_changed");
      expect(asked).toBeGreaterThan(before);
      expect(Number(readFileSync(join(other, "pid"), "utf8"))).toBeGreaterThan(0);
    } finally {
      host.close(); await host.done; host = null;
      rmSync(other, { recursive: true, force: true });
    }
  });
});

describe("a child's death rides its own exit", () => {
  it("seat-child-death-by-exit: at the client's close the seat ends at once and sends a stubborn child the polite stop alone", async () => {
    writeFileSync(join(dir, "stubborn"), "");
    const s = await opened({ firstMs: 5, capMs: 40 });
    const stubbornPid = pid();
    expect(alive(stubbornPid)).toBe(true);
    try {
      s.stdin.end();
      expect(await host!.done).toBe(0);
      for (let i = 0; i < 100; i++) await new Promise<void>((r) => setImmediate(r));
      expect(alive(stubbornPid)).toBe(true);   // no hard kill rides a clock; the child's own exit ends it
    } finally {
      process.kill(stubbornPid, "SIGKILL");
      await until(() => !alive(stubbornPid));
    }
  });
});

describe("`lares mcp aho` as a process", () => {
  it("the committed bin runs the seat: it answers through the fake child, outlives it, and exits 0 when the client closes", async () => {
    const proc = spawn(process.execPath, [BIN, "mcp", "aho", "--", process.execPath, CHILD, dir], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, LAR_ROOT: join(dir, "house") } });
    const client = wire((line) => proc.stdin.write(line), proc.stdout), log = logOf(proc.stderr);
    const exit = new Promise<number | null>((done) => proc.on("exit", (code) => done(code)));
    try {
      const init = await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
      expect(init["result"]).toMatchObject({ serverInfo: { name: "fake-surface" } });
      client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
      await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      const first = pid();
      process.kill(first, "SIGKILL");
      await log.heard(/child-standing generation=2\b/);
      expect(JSON.parse(textOf(await client.ask({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "echo", arguments: {} } }))).pid).not.toBe(first);
      expect(proc.exitCode).toBeNull();
      const last = pid();
      proc.stdin.end();
      expect(await exit).toBe(0);
      await until(() => !alive(last));
    } finally {
      if (proc.exitCode === null) proc.kill("SIGKILL");
      if (existsSync(join(dir, "pid")) && alive(pid())) process.kill(pid(), "SIGKILL");
    }
  });

  it("the ewer takes a fresh body as the surface stands again, off the release standing then, and leaves with its seat", async () => {
    // A release is a link that moves (`~/.lares/cli/current`): the seat runs from it, and so does each new ewer.
    const release = join(dir, "lares.mjs"), stood = join(dir, "ewers");
    const fake = (word: string): void => writeFileSync(join(dir, `${word}.mjs`), `import { appendFileSync } from "node:fs";
      if (process.argv[3] !== "ewer") await import(${JSON.stringify(BIN)});
      else { appendFileSync(${JSON.stringify(stood)}, "${word} " + process.argv[4] + "\\n"); console.log("standing"); process.stdin.resume().on("end", () => { appendFileSync(${JSON.stringify(stood)}, "${word} left\\n"); }); }`);
    fake("old"); fake("new");
    symlinkSync(join(dir, "old.mjs"), release);
    const proc = spawn(process.execPath, [release, "mcp", "aho", "--", process.execPath, CHILD, dir], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, LAR_ROOT: join(dir, "house") } });
    const client = wire((line) => proc.stdin.write(line), proc.stdout), log = logOf(proc.stderr);
    const heard = (): string[] => existsSync(stood) ? readFileSync(stood, "utf8").trim().split("\n") : [];
    try {
      await client.ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: INIT });
      client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
      await client.ask({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      await until(() => heard().length === 1);
      rmSync(release); symlinkSync(join(dir, "new.mjs"), release);
      process.kill(pid(), "SIGKILL");
      await log.heard(/child-standing generation=2\b/);
      await until(() => heard().length === 3);
      expect(heard()).toEqual([`old ${process.pid}`, `new ${process.pid}`, "old left"]);
      proc.stdin.end();
      await until(() => heard().length === 4);
      expect(heard()[3]).toBe("new left");
    } finally {
      if (proc.exitCode === null) proc.kill("SIGKILL");
    }
  });

  it("an ewer that falls rises once by its own end; a second fall waits for the next surface", async () => {
    const bin = join(dir, "ewer.mjs"), stood = join(dir, "stood");
    writeFileSync(bin, `import { appendFileSync } from "node:fs"; appendFileSync(${JSON.stringify(stood)}, process.pid + "\\n"); console.log("standing"); process.stdin.resume();`);
    const pids = (): number[] => existsSync(stood) ? readFileSync(stood, "utf8").trim().split("\n").map(Number) : [];
    const fall = async (): Promise<void> => {
      const last = pids().at(-1)!;
      // The seat counts a body as standing once it read its word, a breath after the word was written.
      await new Promise((r) => setTimeout(r, 200));
      process.kill(last, "SIGKILL");
      await until(() => !alive(last));
    };
    const ewer = ewerBeside({ bin, body: 1 });
    try {
      ewer.renew();
      await until(() => pids().length === 1);
      await fall();
      await until(() => pids().length === 2);
      await fall();
      await new Promise((r) => setTimeout(r, 400));
      expect(pids()).toHaveLength(2);
      ewer.renew();
      await until(() => pids().length === 3);
    } finally { ewer.close(); }
    await until(() => !alive(pids()[2]!));
    expect(pids()).toHaveLength(3);
  });

  it("a seat named no child refuses by usage and exits 2", async () => {
    const proc = spawn(process.execPath, [BIN, "mcp", "aho", "--"], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, LAR_ROOT: join(dir, "house") } });
    const log = logOf(proc.stderr);
    expect(await new Promise<number | null>((done) => proc.on("exit", (code) => done(code)))).toBe(2);
    expect(log.text()).toMatch(/lares mcp aho \[-- <child argv/);
  });
});

describe("Python MCP 2.4.0 child", () => {
  // Set IRIS_MCP_PYTHON to a Python containing mcp==2.4.0 to run the live interoperability test.
  const python = process.env["IRIS_MCP_PYTHON"];
  it.skipIf(!python)("accepts discovery and calls across a child respawn", async () => {
    const script = `import os, sys\nopen(sys.argv[1], "w").write(str(os.getpid()))\nfrom mcp.server.mcpserver import MCPServer\nm = MCPServer("iris-python-fixture")\n@m.tool()\ndef hello(name: str) -> str:\n    return "hello " + name\nm.run()\n`;
    const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough();
    host = ahoHost({ argv: [python!, "-c", script, join(dir, "python-pid")], stdin, stdout, stderr, pacing: { firstMs: 5, capMs: 40 } });
    const client = wire((line) => stdin.write(line), stdout), log = logOf(stderr);
    const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} };
    const discover = await client.ask({ jsonrpc: "2.0", id: 100, method: "server/discover", params: { _meta: meta } });
    expect(discover).toMatchObject({ result: { supportedVersions: expect.arrayContaining(["2026-07-28"]) } });
    await log.heard(/child-standing generation=1\b/);
    const listed = await client.ask({ jsonrpc: "2.0", id: 101, method: "tools/list", params: { _meta: meta } });
    expect(listed).toMatchObject({ result: { resultType: "complete", tools: [{ name: "hello" }] } });
    const call = await client.ask({ jsonrpc: "2.0", id: 102, method: "tools/call", params: { _meta: meta, name: "hello", arguments: { name: "owl" } } });
    expect(call).toMatchObject({ result: { content: [{ text: "hello owl" }] } });
    const first = Number(readFileSync(join(dir, "python-pid"), "utf8"));
    process.kill(first, "SIGKILL");
    await log.heard(/child-standing generation=2\b/);
    const second = Number(readFileSync(join(dir, "python-pid"), "utf8"));
    expect(second).not.toBe(first);
    const again = await client.ask({ jsonrpc: "2.0", id: 103, method: "tools/call", params: { _meta: meta, name: "hello", arguments: { name: "again" } } });
    expect(again).toMatchObject({ result: { content: [{ text: "hello again" }] } });
    stdin.end();
  });
});

// the seat lays the ewer's pour beside a tool call's answer, as one more text block; an error crosses unread.
describe("the pour beside the answer", () => {
  const answer = { jsonrpc: "2.0", id: 7, result: { content: [{ type: "text", text: "the answer" }] } } as const;
  it("lays the words as the answer's last block, and leaves an error or no words untouched", () => {
    expect(poured(answer, "Iris hears 1 moved")).toEqual({ ...answer, result: { content: [...answer.result.content, { type: "text", text: "Iris hears 1 moved" }] } });
    expect(poured(answer, null)).toBe(answer);
    const failed = { ...answer, result: { ...answer.result, isError: true } };
    expect(poured(failed, "words")).toBe(failed);
  });
});
