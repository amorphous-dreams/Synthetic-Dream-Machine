/**
 * outbox-rest — a put, msg or closing hum RESTS IN THE OUTBOX BEFORE IT IS SENT (kina a-killed-call-loses-its-word).
 *
 * What a killed call leaves behind is exactly what rests on disk while its send still waits, so each vector reads the outbox
 * from inside the planted door. The door and the vessel key are planted; no test reaches a live house.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const door = vi.hoisted(() => ({ sent: [] as Array<{ verb: unknown; requestId: string | undefined; resting: unknown[]; face?: number }>, answer: null as null | ((requestId: string) => unknown) }));
vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => "did:key:ztest" }));
vi.mock("../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/verb-call.js")>()),
  runVerb: async (_verb: string, args: Record<string, unknown>, _did: string, opts: { requestId?: string } = {}) => {
    const { listOutbox } = await import("../src/outbox.js");
    door.sent.push({ verb: args["verb"], requestId: opts.requestId, resting: listOutbox() });
    return door.answer!(opts.requestId ?? "fresh");
  },
  runVerbAsFace: async (_verb: string, args: Record<string, unknown>, face: number, opts: { requestId?: string } = {}) => {
    door.sent.push({ verb: args["verb"], requestId: opts.requestId, resting: [], face });
    return door.answer!(opts.requestId ?? "fresh");
  },
}));

import { cmdCall } from "../src/commands/call.js";
import { callPourAnswer, enqueue, listOutbox, pour, rest, settle, burnRequest, type OutboxEntry, type PourAnswer } from "../src/outbox.js";
import { parseArgs } from "../src/parse-args.js";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { DaemonUnreachable } from "../src/verb-call.js";
import { OutcomeUnknown } from "../src/local-connector.js";
import { udsSocketPath } from "../src/local-connector.js";

let dir: string;
const prior = process.env["LARES_OUTBOX"];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "outbox-rest-"));
  process.env["LARES_OUTBOX"] = join(dir, "outbox");
  door.sent.length = 0;
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  if (prior === undefined) delete process.env["LARES_OUTBOX"]; else process.env["LARES_OUTBOX"] = prior;
  rmSync(dir, { recursive: true, force: true });
});

const done = (output: Record<string, unknown>, more: Record<string, unknown> = {}) => (requestId: string) =>
  ({ status: "done", requestId, results: { [VERB_RESULT_KEY]: { ok: true, output } }, ...more });
const put = (): Promise<number> => cmdCall(parseArgs(["put", "title=Room 4", "text=kept"]));
const unsealed = { rest: { band: "owed", documents: [{ documentId: "d", refusal: "save-waiting" }] } };

describe("a put or msg rests before it is sent", () => {
  it.each([["put", ["put", "title=Room 4", "text=kept"]], ["msg", ["msg", "to=ahi-nalu", "note=a word"]]])("a waiting %s already rests whole under the request id it rides", async (head, argv) => {
    door.answer = done({ decision: "put" });
    expect(await cmdCall(parseArgs(argv))).toBe(0);
    const [call] = door.sent;
    expect(call!.resting).toHaveLength(1);
    expect(call!.resting[0]).toMatchObject({ requestId: call!.requestId, intent: { kind: "call", args: { verb: head } } });
    expect(listOutbox()).toEqual([]);   // landed: burned
  });

  it("owed keeps the entry, and the next call sends it again under the same id until the house says it sealed", async () => {
    door.answer = done({ decision: "put" }, unsealed);
    expect(await put()).toBe(6);
    const [kept] = listOutbox();
    expect(kept!.requestId).toBe(door.sent[0]!.requestId);
    expect(kept!.flight).toBeUndefined();
    const sent: string[] = [];
    const still = await pour(async (e) => { sent.push(e.requestId); return { state: "owed", message: "save-waiting" }; });
    expect(still.owed).toHaveLength(1);
    const sealed = await pour(async (e) => { sent.push(e.requestId); return { state: "landed" }; });
    expect(sealed.landed).toEqual([kept!.id]);
    expect(sent).toEqual([kept!.requestId, kept!.requestId]);
  });

  it("an unknown outcome keeps the entry; a refusal this caller heard burns it", async () => {
    door.answer = (requestId) => { throw new OutcomeUnknown("call", requestId); };
    expect(await put()).not.toBe(0);
    expect(listOutbox()).toHaveLength(1);
    rmSync(join(dir, "outbox"), { recursive: true, force: true });
    door.answer = done({ decision: "conflict", carrier: { carrier: "lar:///engine.record.puts" } });
    expect(await put()).not.toBe(0);
    expect(listOutbox()).toEqual([]);
  });

  it("a door that answers nothing leaves it queued, owned by no one", async () => {
    door.answer = () => { throw new DaemonUnreachable("/nowhere"); };
    expect(await put()).toBe(6);
    const [kept] = listOutbox();
    expect(kept).toBeDefined();
    expect(kept!.flight).toBeUndefined();
  });

  it("a read and a delete rest nothing while the door answers", async () => {
    door.answer = done({ decision: "removed" });
    await cmdCall(parseArgs(["delete", "title=Room 4"]));
    expect(door.sent[0]!.resting).toEqual([]);
  });
});

describe("one hand sends an entry at a time", () => {
  const intent = { kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "a" } } };

  it("no pour touches an entry a live hand is sending; a dead hand's mark reads as none", async () => {
    const mine = rest(intent, { hand: "cli" })!.entry;
    let sends = 0;
    const send = async (): Promise<PourAnswer> => { sends++; return { state: "landed" }; };
    await pour(send);
    expect(sends).toBe(0);
    // The same pid with another start time names a hand that died.
    const { writeFileSync } = await import("node:fs");
    writeFileSync(join(dir, "outbox", `${mine.id}.json`), JSON.stringify({ ...mine, flight: { pid: process.pid, start: "0" } }));
    await pour(send);
    expect(sends).toBe(1);
  });

  it("two pours at once send each entry once", async () => {
    enqueue(intent, { hand: "cli", why: "w" });
    enqueue({ ...intent, args: { verb: "put", params: { title: "b" } } }, { hand: "cli", why: "w" });
    const sent: string[] = [];
    const send = async (e: { id: string }): Promise<PourAnswer> => { sent.push(e.id); await new Promise((r) => setTimeout(r, 50)); return { state: "landed" }; };
    await Promise.all([pour(send), pour(send)]);
    expect(sent).toHaveLength(2);
    expect(new Set(sent).size).toBe(2);
  });

  it("a live put waits behind an older in-flight put to its wiki", async () => {
    const old = enqueue({ kind: "call", verb: "call", args: { verb: "put", params: { title: "lar://forge/note", text: "old" } } }, { hand: "cli", why: "w" }).entry;
    let release!: () => void, started!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const entered = new Promise<void>((resolve) => { started = resolve; });
    const first = pour(async () => { started(); await gate; return { state: "landed" }; });
    await entered;
    door.answer = done({ decision: "put" });
    const second = cmdCall(parseArgs(["put", "title=lar://forge/note", "text=new"]));
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 100));
      expect(door.sent).toHaveLength(0);
      expect(listOutbox().some((entry) => entry.id === old.id)).toBe(true);
    } finally { release(); }
    await first;
    expect(await second).toBe(0);
    expect(door.sent).toHaveLength(1);
  });

  it("a held entry sent again on purpose takes a fresh id", () => {
    const first = rest(intent, { hand: "cli" })!.entry;
    settle(first.id, { keep: "w" });
    expect(rest(intent, { hand: "cli" })!.entry.requestId).toBe(first.requestId);
    const [e] = listOutbox();
    return import("node:fs").then(({ writeFileSync }) => {
      writeFileSync(join(dir, "outbox", `${e!.id}.json`), JSON.stringify({ ...e, held: "exists: nothing landed", flight: undefined }));
      expect(rest(intent, { hand: "cli" })!.entry.requestId).not.toBe(first.requestId);
    });
  });

  it("an earlier hand cannot settle a newer request that reused its entry path", () => {
    const first = rest(intent, { hand: "cli", flight: false })!.entry;
    settle(first.id, "landed");
    const second = rest(intent, { hand: "cli", flight: false })!.entry;
    expect(second.requestId).not.toBe(first.requestId);
    settle(first.id, "landed", undefined, first.requestId);
    expect(listOutbox().map((entry) => entry.requestId)).toEqual([second.requestId]);
  });
});

it.each(["call", "line"] as const)("the CLI exits after its own write while a %s to another wiki never answers", async (kind) => {
  const socketPath = udsSocketPath(join(dir, "hearth", "vessel"));
  mkdirSync(dirname(socketPath), { recursive: true });
  mkdirSync(join(dir, "hearth", "identity"), { recursive: true });
  writeFileSync(join(dir, "hearth", "identity", ".vessel-key.json"), JSON.stringify({ verifyingKey: "a".repeat(64) }));
  const intent = kind === "call"
    ? { kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "lar://lararium/note", text: "waiting" } } }
    : { kind: "line" as const, argv: ["put", "title=lar://lararium/note", "text=waiting"] };
  const stuck = enqueue(intent, { hand: "cli", why: "w" }).entry;
  let silent = false;
  let ready: (() => void) | undefined;
  const sockets = new Set<Socket>();
  const server = createServer((sock) => {
    sockets.add(sock);
    sock.on("close", () => sockets.delete(sock));
    sock.on("error", () => {});
    sock.once("data", (data) => {
      const request = JSON.parse(String(data).split("\n")[0]!) as { requestId: string; args?: { params?: { title?: string } } };
      if (request.args?.params?.title === "lar://lararium/note") { silent = true; ready?.(); return; }
      const reply = (): void => { sock.end(JSON.stringify({ status: "done", requestId: request.requestId, results: { [VERB_RESULT_KEY]: { ok: true, output: { decision: "put" } } } }) + "\n"); };
      if (silent) reply(); else ready = reply;
    });
  });
  await new Promise<void>((resolve) => server.listen(socketPath, resolve));
  const bin = fileURLToPath(new URL("../bin/lares.mjs", import.meta.url));
  const child = spawn(process.execPath, [bin, "put", "title=lar://forge/note", "text=own"], { env: { ...process.env, LAR_ROOT: dir, LARES_HOUSE: dir, LARES_OUTBOX: join(dir, "outbox") }, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", (data: Buffer) => { output += data.toString(); });
  child.stderr.on("data", (data: Buffer) => { output += data.toString(); });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const code = await Promise.race([new Promise<number | null>((resolve) => child.once("exit", resolve)), new Promise<"hung">((resolve) => { timer = setTimeout(() => resolve("hung"), 15000); })]);
    expect(code, output).toBe(0);
    expect(silent).toBe(true);
    expect(listOutbox().find((entry) => entry.id === stuck.id)?.requestId).toBe(stuck.requestId);
  } finally {
    clearTimeout(timer);
    child.kill();
    for (const sock of sockets) sock.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 20000);

it("a spirit hand does not wait for another wiki's silent line", async () => {
  const socketPath = udsSocketPath(join(dir, "hearth", "vessel"));
  mkdirSync(dirname(socketPath), { recursive: true });
  mkdirSync(join(dir, "hearth", "identity"), { recursive: true });
  writeFileSync(join(dir, "hearth", "identity", ".vessel-key.json"), JSON.stringify({ verifyingKey: "a".repeat(64) }));
  enqueue({ kind: "call", verb: "call", args: { verb: "put", params: { title: "lar://forge/note", text: "waiting" } } }, { hand: "cli", why: "w" });
  const sockets = new Set<Socket>();
  const server = createServer((sock) => { sockets.add(sock); sock.on("close", () => sockets.delete(sock)); sock.on("error", () => {}); });
  await new Promise<void>((resolve) => server.listen(socketPath, resolve));
  const bin = fileURLToPath(new URL("../bin/lares.mjs", import.meta.url));
  const child = spawn(process.execPath, [bin, "spirit", "ah"], { env: { ...process.env, LAR_ROOT: dir, LARES_HOUSE: dir, LARES_OUTBOX: join(dir, "outbox") }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.resume(); child.stderr.resume();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const code = await Promise.race([new Promise<number | null>((resolve) => child.once("exit", resolve)), new Promise<"hung">((resolve) => { timer = setTimeout(() => resolve("hung"), 7000); })]);
    expect(code).not.toBe("hung");
  } finally {
    clearTimeout(timer); child.kill();
    for (const sock of sockets) sock.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 12000);

it("a spirit ah lands while a different wiki's line stays silent", async () => {
  const socketPath = udsSocketPath(join(dir, "hearth", "vessel"));
  mkdirSync(dirname(socketPath), { recursive: true });
  mkdirSync(join(dir, "hearth", "identity"), { recursive: true });
  writeFileSync(join(dir, "hearth", "identity", ".vessel-key.json"), JSON.stringify({ verifyingKey: "a".repeat(64) }));
  const stuck = enqueue({ kind: "call", verb: "call", args: { verb: "put", params: { title: "lar://forge/note", text: "waiting" } } }, { hand: "cli", why: "w" }).entry;
  const sockets = new Set<Socket>();
  let silent = false, wrote = false;
  let ownReady: (() => void) | undefined;
  const server = createServer((sock) => {
    sockets.add(sock); sock.on("close", () => sockets.delete(sock)); sock.on("error", () => {});
    sock.once("data", (data) => {
      const request = JSON.parse(String(data).split("\n")[0]!) as { requestId: string; verb?: string; args?: { title?: string; text?: string; params?: { title?: string } } };
      if (request.args?.params?.title === "lar://forge/note") { silent = true; ownReady?.(); return; }
      const reply = (): void => { sock.end(JSON.stringify({ status: "done", requestId: request.requestId, results: { [VERB_RESULT_KEY]: { ok: true, output: { decision: "put", tiddlers: [], titles: [] } } } }) + "\n"); };
      if (request.verb === "tiddler-put") { wrote = request.args?.text === "one breath"; if (silent) reply(); else ownReady = reply; }
      else reply();
    });
  });
  await new Promise<void>((resolve) => server.listen(socketPath, resolve));
  const bin = fileURLToPath(new URL("../bin/lares.mjs", import.meta.url));
  const child = spawn(process.execPath, [bin, "spirit", "ah", "iris", "home=engineer"], { env: { ...process.env, LAR_ROOT: dir, LARES_HOUSE: dir, LARES_OUTBOX: join(dir, "outbox"), LARES_SUMMONED: "" }, stdio: ["pipe", "pipe", "pipe"] });
  child.stdin.end("one breath\n");
  let output = "";
  child.stdout.on("data", (data: Buffer) => { output += data.toString(); });
  child.stderr.on("data", (data: Buffer) => { output += data.toString(); });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const code = await Promise.race([new Promise<number | null>((resolve) => child.once("exit", resolve)), new Promise<"hung">((resolve) => { timer = setTimeout(() => resolve("hung"), 15000); })]);
    expect(code, output).toBe(0);
    expect(wrote).toBe(true);
    expect(silent).toBe(true);
    expect(listOutbox().find((entry) => entry.id === stuck.id)?.requestId).toBe(stuck.requestId);
  } finally {
    clearTimeout(timer); child.kill();
    for (const sock of sockets) sock.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 20000);

it("a dead claimed hand releases its wiki and its letter keeps its request id", async () => {
  const outbox = new URL("../dist/src/outbox.js", import.meta.url).href;
  const kernel = new URL("../dist/src/kernel-lock.js", import.meta.url).href;
  const script = `
    import { mkdirSync } from 'node:fs';
    import { join } from 'node:path';
    import { intentId, rest } from ${JSON.stringify(outbox)};
    import { flockOn } from ${JSON.stringify(kernel)};
    const dir = process.env.LARES_OUTBOX;
    const intent = { kind: 'line', argv: ['spirit', 'hum', 'iris'] };
    mkdirSync(dir, { recursive: true });
    await flockOn(join(dir, '.claim-' + intentId(intent) + '.lock'), true, 'test-hand');
    const entry = rest(intent, { hand: 'cli' }).entry;
    process.stdout.write(JSON.stringify(entry) + '\\n');
    process.stdin.resume();
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, LARES_OUTBOX: join(dir, "outbox") }, stdio: ["pipe", "pipe", "pipe"] });
  child.stderr.resume();
  let output = "";
  try {
    const first = await new Promise<OutboxEntry>((resolve, reject) => {
      child.once("exit", () => reject(new Error(`claim holder exited before ready: ${output}`)));
      child.stdout.on("data", (data: Buffer) => {
        output += data.toString();
        if (output.includes("\n")) resolve(JSON.parse(output.split("\n")[0]!) as OutboxEntry);
      });
    });
    const own = rest({ kind: "call", verb: "call", args: { verb: "put", params: { title: "note", text: "new" } } }, { hand: "cli", flight: false })!.entry;
    const sent: string[] = [];
    const waiting = pour(async (entry) => { sent.push(entry.requestId); return { state: "landed" }; }, { hand: { entry: own, run: async () => { sent.push(own.requestId); } } });
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    expect(sent).toEqual([]);
    child.kill("SIGKILL");
    await waiting;
    expect(sent).toEqual([first.requestId, own.requestId]);
  } finally { child.kill("SIGKILL"); }
}, 20000);

describe("only an answer that says it landed burns", () => {
  it.each([
    [{ decision: "put" }, "landed"], [{ decision: "removed" }, "landed"], [{ decision: "renamed" }, "landed"], [{ decision: "retracted" }, "landed"],
    [{ decision: "noop" }, "void"], [{ decision: "put", rested: false }, "owed"], [{ decision: "owed" }, "owed"], [{ decision: "asks" }, "owed"],
    [{}, "owed"], [{ decision: "exists" }, "refused"], [{ decision: "absent" }, "refused"],
  ])("%j reads %s", (output, state) => {
    expect(callPourAnswer({ ok: true, output }).state).toBe(state);
  });

  it("a delete that finds nothing stands done", () => {
    expect(callPourAnswer({ ok: true, output: { decision: "absent" } }, "delete").state).toBe("void");
  });
});

describe("a not-yet waits, and old words never land over new", () => {
  const notYet = (requestId: string) => ({ status: "error", requestId, errorMessage: 'wiki-unreached: call — no wiki "forge" this face reaches' });
  const whole = (text: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "mark", text } } });

  it("a live wiki-unreached keeps the entry under a fresh request id, so the vessel never hands the refusal back", async () => {
    door.answer = notYet;
    expect(await put()).not.toBe(0);
    const [kept] = listOutbox();
    expect(kept!.held).toBeUndefined();
    expect(kept!.requestId).not.toBe(door.sent[0]!.requestId);
  });

  it("a poured wiki-unreached waits, never held, and pours again under a fresh id", async () => {
    const made = enqueue(whole("a"), { hand: "cli", why: "w" }).entry;
    await pour(async () => callPourAnswer({ ok: false, error: "wiki-unreached: no wiki forge" }));
    const [kept] = listOutbox();
    expect(kept!.held).toBeUndefined();
    expect(kept!.requestId).not.toBe(made.requestId);
    expect((await pour(async () => ({ state: "landed" }))).landed).toEqual([made.id]);
  });

  it.each([
    "vessel-stops: the vessel (pid 7) on this store stops — run again once it has gone",
    "vessel-composing: the vessel recomposes — run again",
    "mount-pours: the stand pours another face and returns to h1",
    "request-abandoned: this vessel already refused request r before dispatch — mint a fresh request id",
  ])("a letter that meets a vessel between two standings waits for the next one, never held: %s", async (error) => {
    const made = enqueue(whole("a"), { hand: "cli", why: "w" }).entry;
    await pour(async () => callPourAnswer({ ok: false, error }));
    expect(listOutbox()[0]!.held).toBeUndefined();
    expect((await pour(async () => ({ state: "landed" }))).landed).toEqual([made.id]);
  });

  it("a votum answer that says landed burns its letter, though it names no decision", () => {
    expect(callPourAnswer({ ok: true, output: { status: "landed", landed: true, outcome: "o1" } })).toEqual({ state: "landed" });
    expect(callPourAnswer({ ok: true, output: { status: "landed", landed: false } }).state).toBe("owed");
    expect(callPourAnswer({ ok: true, output: { landed: true, rested: false } }).state).toBe("owed");
  });

  it("a withdrawn request takes its letter along, and no other", () => {
    const gone = enqueue(whole("a"), { hand: "cli", why: "w" }).entry;
    const stays = enqueue(whole("b"), { hand: "cli", why: "w" }).entry;
    expect(burnRequest(gone.requestId)).toBe(true);
    expect(burnRequest("nobody")).toBe(false);
    expect(listOutbox().map((e) => e.id)).toEqual([stays.id]);
  });

  it("a newer whole put that lands holds the older one of the same page, words kept; an append stays owed", async () => {
    const old = enqueue(whole("readying"), { hand: "cli", why: "w" }).entry;
    const append = enqueue({ ...whole("x"), args: { verb: "put", params: { title: "mark", append: "line" } } }, { hand: "cli", why: "w" }).entry;
    const newer = rest(whole("ready"), { hand: "cli" })!.entry;
    settle(newer.id, "landed");
    const left = listOutbox();
    expect(left.find((e) => e.id === old.id)!.held).toMatch(/^superseded/);
    expect(left.find((e) => e.id === old.id)!.intent).toEqual(whole("readying"));
    expect(left.find((e) => e.id === append.id)!.held).toBeUndefined();
  });
});

describe("a word kept in the dark belongs to the hat it was written under", () => {
  const house = process.env["LARES_HOUSE"];
  const wearing = (face: number): void => { mkdirSync(join(dir, "config"), { recursive: true }); writeFileSync(join(dir, "config", "last-worn-face"), `${face}\n`); };
  const dark = (): never => { throw new DaemonUnreachable("/planted"); };
  beforeEach(() => { process.env["LARES_HOUSE"] = dir; });
  afterEach(() => { if (house === undefined) delete process.env["LARES_HOUSE"]; else process.env["LARES_HOUSE"] = house; });

  it("RED: written under h1 and poured under h0, it goes as h1; a shut h1 keeps it waiting; CONTROL: the same hat pours as the worn face", async () => {
    wearing(1); door.answer = dark;
    await put();
    expect(listOutbox()).toMatchObject([{ intent: { worn: 1 } }]);
    const [entry] = listOutbox();
    const { liveSend } = await import("../src/outbox-live.js");
    door.sent.length = 0;
    const { seatHouseAsk } = await import("../src/house-door.js");
    const { runVerb } = await import("../src/verb-call.js");
    seatHouseAsk(async (verb, args, opts) => runVerb(verb, args, "did:key:ztest", opts));
    wearing(0); door.answer = () => ({ status: "error", requestId: "", errorMessage: "face-not-open: face h1 stands shut on this vessel (face-dark); nothing ran" });
    expect((await liveSend(entry!)).state).toBe("waiting");
    door.answer = done({ decision: "put" });
    expect((await liveSend(entry!)).state).toBe("landed");
    wearing(1);
    expect((await liveSend(entry!)).state).toBe("landed");
    expect(door.sent.map((s) => s.face)).toEqual([1, 1, undefined]);
    seatHouseAsk(null);
  });

  it("RED: a newer save of a page under one hat holds no older save of that page under another", async () => {
    wearing(1); door.answer = dark; await put();
    wearing(0); await cmdCall(parseArgs(["put", "title=Room 4", "text=newer"]));
    const [older, newer] = listOutbox();
    settle(newer!.id, "landed");
    expect(listOutbox()).toMatchObject([{ id: older!.id }]);
    expect(listOutbox()[0]!.held).toBeUndefined();
  });
});
