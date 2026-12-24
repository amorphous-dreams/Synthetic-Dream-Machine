/**
 * outbox — Iris keeps an outbox (lar:///ha.ka.ba/shrine/sprite/iris#/outbox).
 *
 * When the house sleeps or sits down, a hand's put, msg or hum must not vanish or refuse wordless: a write that finds no door
 * rests on the body's disk, one file per write, its intent whole, names itself queued, and pours when a hand next reaches the
 * door. The CLI hand writes and pours the outbox.
 *
 * Every door here is planted; no test reaches a live house (a live `cmdCall` in a forge would find the vessel's socket).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { burn, callPourAnswer, enqueue, intentId, listOutbox, outboxDir, outboxOwed, OutboxUnseated, pour, pourLine, POURING_ENV, rest, settle, unhold, withdraw, type OutboxEntry, type PourAnswer } from "../src/outbox.js";
import { pourBeforeCall, pouredIntent } from "../src/outbox-live.js";
import { cmdCall, queueCall, withdrawCall } from "../src/commands/call.js";
import { flockOn } from "../src/kernel-lock.js";
import { cmdShore } from "../src/commands/shore.js";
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
  it("LARES_OUTBOX, then the house root's run dir; a process naming none refuses outbox-unseated", () => {
    expect(outboxDir({ LARES_OUTBOX: "/x/box", LAR_ROOT: "/lar" })).toBe("/x/box");
    expect(outboxDir({ LAR_ROOT: "/tmp/scratch" })).toBe("/tmp/scratch/run/outbox"); // a house inside the forge never sees the real writes
    expect(outboxDir({ LARES_FORGE_HOME: "/home/forge", LAR_ROOT: "/lar" }), "no home folder holds a letter").toBe("/lar/run/outbox");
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
  it("a hand waits for its own busy wiki before sending its new write", async () => {
    const letter = (text: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "lar://forge/note", text } } });
    const old = enqueue(letter("old"), { hand: "cli", why: "w" }).entry;
    let release!: () => void, started!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    const ready = new Promise<void>((resolve) => { started = resolve; });
    const sent: string[] = [];
    const first = pour(async (entry) => { sent.push(entry.id); started(); await wait; return { state: "landed" }; });
    await ready;
    const own = rest(letter("new"), { hand: "cli" })!.entry;
    const second = pour(async () => ({ state: "landed" }), { hand: { entry: own, run: async () => { sent.push(own.id); } } });
    try {
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(sent).toEqual([old.id]);
    } finally { release(); await Promise.all([first, second]); }
    expect(sent).toEqual([old.id, own.id]);
  });

  it("a silent older write keeps a newer hand from passing it", async () => {
    const old = enqueue(putIntent("old"), { hand: "cli", why: "w" }).entry;
    const own = rest(putIntent("new"), { hand: "cli", flight: false })!.entry;
    let sent = false;
    await expect(pour(async () => ({ state: "silent", message: "outcome unknown" }), {
      hand: { entry: own, run: async () => { sent = true; } },
    })).rejects.toThrow("outcome unknown");
    expect(sent).toBe(false);
    expect(listOutbox().map((entry) => entry.requestId)).toEqual([old.requestId, own.requestId]);
  });

  it("an older rested hand can pour before it reaches the wiki lock", async () => {
    const letter = (text: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: "lar://forge/note", text } } });
    const old = rest(letter("old"), { hand: "cli", flight: false })!.entry;
    const own = rest(letter("new"), { hand: "cli", flight: false })!.entry;
    const sent: string[] = [];
    await pour(async (entry) => { sent.push(entry.id); return { state: "landed" }; }, { hand: { entry: own, run: async () => { sent.push(own.id); } } });
    expect(sent).toEqual([old.id, own.id]);
  });

  it("a claimed line already in flight holds later writes until its hand finishes", async () => {
    const old = rest({ kind: "line", argv: ["spirit", "hum", "iris"] }, { hand: "cli" })!.entry;
    const lock = await flockOn(join(box, `.claim-${old.id}.lock`), true, "older-hand");
    expect(lock).not.toBeNull();
    const own = rest(putIntent("newer"), { hand: "cli", flight: false })!.entry;
    let sent = false;
    const second = pour(async () => ({ state: "landed" }), { hand: { entry: own, run: async () => { sent = true; } } });
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 100));
      expect(sent).toBe(false);
    } finally {
      settle(old.id, "landed");
      await lock!();
      await second;
    }
    expect(sent).toBe(true);
  });

  it("a lost answer after another hand delivered the request keeps the same request id", async () => {
    const entry = rest(putIntent("retry"), { hand: "cli", flight: false })!.entry;
    await pour(async () => ({ state: "landed" }));
    expect(listOutbox()).toHaveLength(0);
    const again = enqueue(putIntent("retry"), { hand: "cli", why: "door-silent", requestId: entry.requestId }).entry;
    expect(again.requestId).toBe(entry.requestId);
  });

  it("an answer never burns a later request that reused the same entry path", async () => {
    const old = enqueue(putIntent("repeat"), { hand: "cli", why: "w" }).entry;
    let release!: () => void, started!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const ready = new Promise<void>((resolve) => { started = resolve; });
    const pouring = pour(async () => { started(); await gate; return { state: "landed" }; });
    await ready;
    burn(old.id);
    const newer = enqueue(putIntent("repeat"), { hand: "cli", why: "new ask" }).entry;
    release();
    await pouring;
    expect(listOutbox().map((entry) => entry.requestId)).toEqual([newer.requestId]);
  });

  it("a hand finishes its own wiki without waiting for another wiki's silent sender", async () => {
    const letter = (wiki: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: `lar://${wiki}/note`, text: wiki } } });
    const stuck = enqueue(letter("lararium"), { hand: "cli", why: "w" }).entry;
    const own = rest(letter("forge"), { hand: "cli" })!.entry;
    let release!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    let ran = false, sent = false;
    const pending = pour(async () => { sent = true; await wait; return { state: "silent", message: "closed" }; }, { hand: { entry: own, run: async () => { ran = true; } } });
    try {
      const done = await Promise.race([pending.then(() => true), new Promise<false>((resolve) => setTimeout(() => resolve(false), 500))]);
      expect(done).toBe(true);
      expect(ran).toBe(true);
      expect(sent).toBe(false);
      expect(listOutbox().find((entry) => entry.id === stuck.id)?.requestId).toBe(stuck.requestId);
    } finally { release(); await pending; }
  });

  it("a missing flock still pours rather than looking like a busy lock", async () => {
    const path = process.env["PATH"];
    enqueue(putIntent("missing-flock"), { hand: "cli", why: "w" });
    try {
      process.env["PATH"] = "";
      expect(await flockOn(join(dir, "floor.lock"), false, "floor")).toBeNull();
      const report = await pour(async () => ({ state: "landed" }));
      expect(report.landed).toHaveLength(1);
    } finally { if (path === undefined) delete process.env["PATH"]; else process.env["PATH"] = path; }
  });
  it("a wiki that never answers does not stop another wiki's letter", async () => {
    const letter = (wiki: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title: `lar://${wiki}/note`, text: wiki } } });
    const stuck = enqueue(letter("lararium"), { hand: "cli", why: "w" }).entry;
    const free = enqueue(letter("forge"), { hand: "cli", why: "w" }).entry;
    let release!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    let sent = false;
    let freeSent!: () => void;
    const freeArrived = new Promise<void>((resolve) => { freeSent = resolve; });
    const reported: string[] = [];
    const pouring = pour(async (entry) => {
      if (entry.id === stuck.id) { await wait; return { state: "silent", message: "closed" }; }
      sent = true;
      freeSent();
      return { state: "landed" };
    }, { onAnswer: (entry, answer) => { if (answer.state === "landed") reported.push(entry.id); } });
    try {
      await Promise.race([freeArrived, new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(sent).toBe(true);
      expect(listOutbox().map((entry) => entry.id)).not.toContain(free.id);
      expect(reported).toEqual([free.id]);
    } finally { release(); await pouring; }
  });

  it("two hands keep one wiki in order while another hand pours a different wiki", async () => {
    const letter = (title: string) => ({ kind: "call" as const, verb: "call", args: { verb: "put", params: { title, text: title } } });
    const first = enqueue(letter("lar://forge/first"), { hand: "cli", why: "w" }).entry;
    const next = enqueue(letter("lar://forge/next"), { hand: "cli", why: "w" }).entry;
    let release!: () => void, started!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    const ready = new Promise<void>((resolve) => { started = resolve; });
    const sent: string[] = [];
    const send = async (entry: OutboxEntry): Promise<PourAnswer> => {
      sent.push(entry.id);
      if (entry.id === first.id) { started(); await wait; }
      return { state: "landed" };
    };
    const one = pour(send);
    await ready;
    const other = enqueue(letter("lar://herm/other"), { hand: "cli", why: "w" }).entry;
    try {
      const report = await pour(send);
      expect(report.landed).toContain(other.id);
      expect(sent).toEqual([first.id, other.id]);
    } finally { release(); await one; }
    expect(sent).toEqual([first.id, other.id, next.id]);
  });

  it("lines with an addressed title and older recipe calls share that wiki's lock", async () => {
    const first = enqueue({ kind: "line", argv: ["put", "title=lar://forge/note", "text=a"] }, { hand: "cli", why: "w" }).entry;
    const next = enqueue({ kind: "call", verb: "call", args: { verb: "put", params: { title: "note", recipe: "forge", text: "b" } } }, { hand: "cli", why: "w" }).entry;
    let release!: () => void, started!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    const ready = new Promise<void>((resolve) => { started = resolve; });
    const sent: string[] = [];
    const one = pour(async (entry) => { sent.push(entry.id); if (entry.id === first.id) { started(); await wait; } return { state: "landed" }; });
    await ready;
    try { await pour(async (entry) => { sent.push(entry.id); return { state: "landed" }; }); expect(sent).toEqual([first.id]); }
    finally { release(); await one; }
    expect(sent).toEqual([first.id, next.id]);
  });
  it("keeps a caller's outcome message owed until it lands, without replaying the write", async () => {
    const target = "lar://forge/ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    const entry = enqueue({ ...putIntent("message"), notify: target }, { hand: "mcp", why: "vessel-dark" }).entry;
    const sent: OutboxEntry[] = [];
    await pour(async (e) => { sent.push(e); return sent.length === 1 ? { state: "landed" } : { state: "silent", message: "door dark" }; });
    expect(sent).toHaveLength(2);
    expect(sent[1]!.intent).toMatchObject({ kind: "call", args: { verb: "lar:///engine.msg.lands", params: { to: target, note: expect.stringContaining(entry.id) } } });
    expect(listOutbox()).toHaveLength(1);
    expect(listOutbox()[0]!.id).not.toBe(entry.id);
    const again: OutboxEntry[] = [];
    await pour(async (e) => { again.push(e); return { state: "landed" }; });
    expect(again.map((e) => e.id)).toEqual([sent[1]!.id]);
    expect(listOutbox()).toEqual([]);
  });

  it("reports a terminal refusal but keeps an unsealed outcome waiting", async () => {
    const target = "lar://forge/ha.ka.ba/shrine/spirit/owl/watch.house.waits";
    const entry = enqueue({ ...putIntent("conflict"), notify: target }, { hand: "mcp", why: "vessel-dark" }).entry;
    await pour(async () => ({ state: "owed", message: "not sealed" }));
    expect(listOutbox().map((e) => e.id)).toEqual([entry.id]);
    const sent: OutboxEntry[] = [];
    await pour(async (e) => {
      sent.push(e);
      return e.id === entry.id ? { state: "refused", message: "conflict: base moved" } : { state: "landed" };
    });
    expect(sent[1]!.intent).toMatchObject({ args: { params: { to: target, note: expect.stringContaining("refused: conflict: base moved") } } });
    expect(listOutbox()).toMatchObject([{ id: entry.id, held: "conflict: base moved" }]);
  });
  it("a write queued in the older words (`recipe` beside a hostless title) pours at its wiki's address, every other param whole", () => {
    const queued = (params: Record<string, unknown>, verb = "put") => ({ kind: "call" as const, verb: "call", args: { verb, params, surface: "cli" } });
    expect(pouredIntent(queued({ title: "Room 4", recipe: "forge", text: "kept", fields: '{"a":"1"}' })))
      .toEqual(queued({ title: "lar://forge/#Room%204", text: "kept", fields: '{"a":"1"}' }));
    expect(pouredIntent(queued({ title: "lar:///ha.ka.ba/x", recipe: "forge", bag: "forge", because: "custody", text: "kept" })))
      .toEqual(queued({ title: "lar://forge/ha.ka.ba/x", bag: "forge", because: "custody", text: "kept" }));
    expect(pouredIntent(queued({ title: "Room 4", recipe: "default", text: "kept" }))).toEqual(queued({ title: "Room 4", text: "kept" }));
    expect(pouredIntent(queued({ title: "Room 4", recipe: "forge", base: "sha256-1" }, "delete"))).toEqual(queued({ title: "lar://forge/#Room%204", base: "sha256-1" }, "delete"));
    expect(pouredIntent(queued({ title: "Room 4", to: "Room Four", recipe: "forge" }, "rename"))).toEqual(queued({ title: "lar://forge/#Room%204", to: "Room Four" }, "rename"));
    expect(pouredIntent(queued({ stream: "tern", recipe: "default", note: "kept" }, "msg"))).toEqual(queued({ stream: "tern", note: "kept" }, "msg"));
    // CONTROLS: a title that already names a place, a visit, a read and a put with no such word pour as queued.
    for (const as of [queued({ stream: "tern", recipe: "herm", note: "kept" }, "msg"), queued({ title: "lar://herm/ha.ka.ba/x", recipe: "forge", text: "kept" }), queued({ title: "Room 4", recipe: "forge", target: "h1", text: "kept" }),
      queued({ title: "Room 4", recipe: "forge" }, "get"), queued({ title: "Room 4", text: "kept" })]) expect(pouredIntent(as)).toBe(as);
  });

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

  it("the pour replays in the order the seat counted the writes, never by digest or clock", async () => {
    // Queue enough writes that their digests' order differs from the order they were made.
    const made = ["z", "y", "x", "w", "v", "u"].map((t) => enqueue(putIntent(t), { hand: "cli", why: "w" }).entry);
    expect(made.map((e) => e.count)).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...made].sort((a, b) => a.id.localeCompare(b.id)).map((e) => e.id)).not.toEqual(made.map((e) => e.id));
    const sent: string[] = [];
    await pour(async (e) => { sent.push(e.id); return { state: "landed" }; });
    expect(sent).toEqual(made.map((e) => e.id));
    // The same intent queued again keeps its first count.
    const a = enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry;
    enqueue(putIntent("b"), { hand: "cli", why: "w" });
    expect(enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry.count).toBe(a.count);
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
    expect(callPourAnswer({ ok: true, output: { decision: "exists" } }, "lar:///engine.msg.lands")).toMatchObject({ state: "void" });
    expect(callPourAnswer({ ok: true, output: { decision: "exists" } }, "lar:///engine.record.puts")).toMatchObject({ state: "refused" });
  });
});

describe("the caller withdraws its own held call (iris#/outbox, mu=arcana)", () => {
  it("a withdrawal names the id and the head its own call carried; another head's entry stays, an absent id answers absent", () => {
    const put = enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry;
    const hum = enqueue({ kind: "line", argv: ["spirit", "hum", "iris"], stdin: "r" }, { hand: "cli", why: "w" }).entry;
    expect(withdraw(put.id, "msg")).toEqual({ state: "another", head: "put" });
    expect(listOutbox()).toHaveLength(2);
    expect(withdraw(put.id, "put")).toEqual({ state: "withdrawn", head: "put" });
    expect(withdraw(hum.id, "spirit")).toEqual({ state: "withdrawn", head: "spirit hum" });
    expect(listOutbox()).toHaveLength(0);
    expect(withdraw(put.id, "put")).toEqual({ state: "absent" });
  });

  it("the CLI line `lares put act=<id> mu=arcana` (or mu=00) withdraws without dialing a door; a line naming no act stays a call", async () => {
    const put = enqueue(putIntent("a"), { hand: "cli", why: "w" }).entry;
    expect(withdrawCall(parsed("put", ["title=x"]))).toBeNull();
    expect(withdrawCall(parsed("put", [`act=${put.id}`]))).toBeNull();
    expect(withdrawCall(parsed("msg", [`act=${put.id}`, "mu=arcana"]))).toBe(exitFor("cap-denied"));
    expect(listOutbox()).toHaveLength(1);
    expect(withdrawCall(parsed("put", [`act=${put.id}`, "mu=00"]))).toBe(0);
    expect(listOutbox()).toHaveLength(0);
    expect(withdrawCall(parsed("put", [`act=${put.id}`, "mu=arcana"]))).toBe(exitFor("not-found"));
  });
});

describe("void on replay: an act that already stands pours as a no-op and burns", () => {
  it("a noop decision reads void; the pour burns it and names it voided, never held", async () => {
    expect(callPourAnswer({ ok: true, output: { decision: "noop", reason: "cid-matches-current" } })).toEqual({ state: "void", message: "noop: the act already stands · reason cid-matches-current" });
    enqueue(putIntent("a"), { hand: "cli", why: "w" });
    enqueue(putIntent("b"), { hand: "cli", why: "w" });
    const report = await pour(async (e) => ((e.intent as unknown as { args: { params: { text: string } } }).args.params.text === "a"
      ? { state: "void", message: "noop: the act already stands" } : { state: "landed" }));
    expect(report.voided).toHaveLength(1);
    expect(report.landed).toHaveLength(1);
    expect(report.held).toHaveLength(0);
    expect(listOutbox()).toHaveLength(0);
    expect(pourLine(report)).toMatch(/poured 1 · voided 1 \(each already stood\)/);
  });
});

describe("the floor reads the outbox: what still owes stays visible", () => {
  it("outboxOwed counts the entries owed and held, each named by id, head and why, in the seat's count", () => {
    expect(outboxOwed()).toEqual({ dir: box, owed: 0, held: 0, entries: [] });
    const put = enqueue(putIntent("a"), { hand: "cli", why: "no lares daemon" }).entry;
    const hum = enqueue({ kind: "line", argv: ["spirit", "hum", "iris"] }, { hand: "cli", why: "door-silent" }).entry;
    writeFileSync(join(box, `${hum.id}.json`), JSON.stringify({ ...hum, held: "conflict: nothing landed" }));
    const owed = outboxOwed();
    expect(owed.owed).toBe(1);
    expect(owed.held).toBe(1);
    expect(owed.entries).toEqual([
      { id: put.id, count: 1, head: "put", why: "no lares daemon", base: "sha256-abc" },
      { id: hum.id, count: 2, head: "spirit hum", why: "door-silent", held: "conflict: nothing landed" },
    ]);
    expect(outboxOwed(null)).toEqual({ dir: null, owed: 0, held: 0, entries: [] });
  });

  it("`lares shore list` names the outbox's owed entries even where no vessel answers (a raise that died stays visible)", async () => {
    const put = enqueue(putIntent("a"), { hand: "cli", why: "no lares daemon" }).entry;
    const root = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = dir;
    const said: string[] = [];
    const err = console.error;
    console.error = (...a: unknown[]) => { said.push(a.map(String).join(" ")); };
    let exit: number;
    try { exit = await cmdShore({ command: "shore", positional: ["list"], options: {}, flags: {} }); }
    finally { console.error = err; if (root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = root; }
    expect(exit).not.toBe(0);
    expect(said.join("\n")).toContain(`outbox: 1 owed, 0 held at ${box}`);
    expect(said.join("\n")).toContain(`1. put act/${put.id} base/sha256-abc · owed: no lares daemon`);
  });
});

const parsed = (command: string, positional: string[]): ParsedArgs => ({ command, positional, options: {}, flags: {} });

describe("the CLI hand: a write that finds no door rests in the outbox and exits queued", () => {
  it("a put queues its whole plan (the call the door would have sent) and exits owed's kin; a get never queues", async () => {
    const sources = { read: () => Buffer.from(""), stdin: async () => Buffer.from(""), summoned: () => null };
    const said: unknown[] = [];
    const write = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array) => { try { said.push(JSON.parse(String(chunk))); } catch { said.push(chunk); } return true; }) as typeof process.stdout.write;
    let exit: number | null;
    try { exit = await queueCall({ ...parsed("put", ["title=Room 4", "text=hello", "base=sha256-abc"]), flags: { json: true } }, sources, new Error("no lares daemon at /x.sock")); } finally { process.stdout.write = write; }
    expect(exit).toBe(exitFor("queued"));
    expect(exitFor("queued")).toBe(6);
    const [entry] = listOutbox();
    expect(entry!.hand).toBe("cli");
    expect(entry!.why).toMatch(/no lares daemon/);
    expect(entry!.intent).toEqual({ kind: "call", verb: "call", args: { verb: "put", params: { title: "Room 4", text: "hello", base: "sha256-abc" }, surface: "cli" } });
    // THE ANSWER RIDES THE OWED BAND (iris#/outbox): the held call's id and the base it names.
    expect(said.at(-1)).toMatchObject({ ok: false, data: { band: "owed", act: entry!.id, base: "sha256-abc", queued: entry!.id }, error: { code: "queued" } });
    expect(String((said.at(-1) as { error: { message: string } }).error.message)).toMatch(new RegExp(`^band/owed act/${entry!.id} base/sha256-abc · `));
    expect(await queueCall(parsed("get", ["title=Room 4"]), sources, new Error("x"))).toBeNull();
    expect(listOutbox()).toHaveLength(1);
  });

  it("a get answers while another hand's pour holds the queue, and names the writes that still wait", async () => {
    enqueue(putIntent("hello"), { hand: "cli", why: "door-silent" });
    const root = process.env["LAR_ROOT"];
    const error = console.error;
    const said: string[] = [];
    // A house root of its own: no socket stands there, so no live house can answer.
    process.env["LAR_ROOT"] = dir;
    console.error = (...words: unknown[]) => { said.push(words.join(" ")); };
    const release = await flockOn(join(box, ".pour.lock"), true, "another-hand");
    try { await cmdCall(parsed("get", ["title=Room 4"])); }
    finally { await release?.(); console.error = error; if (root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = root; }
    expect(release).not.toBeNull();
    expect(said.join("\n")).toMatch(/1 write\(s\) still wait for the house/);
    expect(listOutbox()).toHaveLength(1);
  });

  it("a summoned msg queues carrying its summons word whole, as the door would have sent it", async () => {
    const sources = { read: () => Buffer.from(""), stdin: async () => Buffer.from(""), summoned: () => "iris-sprite-awakens@lar://forge/x" };
    await queueCall(parsed("msg", ["note=crest: one line"]), sources, new Error("no lares daemon"));
    const params = (listOutbox()[0]!.intent as unknown as { args: { params: Record<string, unknown> } }).args.params;
    expect(params["summoned"]).toBe("iris-sprite-awakens@lar://forge/x");
    expect(params["stream"]).toBeUndefined();
  });

  it("a hum's line rests whole with the report it read on stdin, beside a call entry in the one outbox", async () => {
    // The hum read its words off stdin (the one road a breath's words ride) before the door answered nothing; the line keeps them.
    const argv = ["spirit", "hum", "iris-sprite-awakens", "bearing=iris.keeps.an-outbox"];
    useStdin(async () => "the report");
    expect(await stdinWords()).toBe("the report");
    const exit = await queueSpiritLine(parsed("spirit", ["hum", "iris-sprite-awakens"]), argv, stdinWords, "no lares daemon");
    useStdin(null);
    expect(exit).toBe(6);
    enqueue(putIntent("x"), { hand: "cli", why: "door-silent" });
    const kinds = listOutbox().map((e) => e.intent.kind).sort();
    expect(kinds).toEqual(["call", "line"]);
    const line = listOutbox().find((e) => e.intent.kind === "line")!.intent;
    expect(line).toEqual({ kind: "line", argv, stdin: "the report" });
  });
});
