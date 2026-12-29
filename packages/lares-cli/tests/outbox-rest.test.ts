/**
 * outbox-rest — a put, msg or closing hum RESTS IN THE OUTBOX BEFORE IT IS SENT (kina a-killed-call-loses-its-word).
 *
 * What a killed call leaves behind is exactly what rests on disk while its send still waits, so each vector reads the outbox
 * from inside the planted door. The door and the vessel key are planted; no test reaches a live house.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const door = vi.hoisted(() => ({ sent: [] as Array<{ verb: unknown; requestId: string | undefined; resting: unknown[]; face?: number }>, answer: null as null | ((requestId: string) => unknown) }));
const child = vi.hoisted(() => ({ heard: [] as Array<readonly string[]>, says: null as null | { exit: number; out: string } }));
vi.mock("node:child_process", async (orig) => {
  const real = await orig<typeof import("node:child_process")>();
  const { EventEmitter } = await import("node:events");
  return { ...real, spawn: (...call: Parameters<typeof real.spawn>) => {
    if (child.says === null) return real.spawn(...call);
    const { exit, out } = child.says;
    child.heard.push(call[1] as readonly string[]);
    const planted = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), stdin: { end: () => {} } });
    setImmediate(() => { planted.stdout.emit("data", Buffer.from(out)); planted.emit("close", exit); });
    return planted;
  } };
});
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
import { callPourAnswer, enqueue, listOutbox, rest, settle, burnRequest, type PourAnswer } from "../src/outbox.js";
import { pour } from "../src/outbox-pour.js";
import { parseArgs } from "../src/parse-args.js";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { DaemonUnreachable } from "../src/verb-call.js";
import { OutcomeUnknown } from "../src/local-connector.js";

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
const unrested = { rested: false, restCode: "refused", restWhy: "the disk took no word" };

describe("a put or msg rests before it is sent", () => {
  it.each([["put", ["put", "title=Room 4", "text=kept"]], ["msg", ["msg", "to=ahi-nalu", "note=a word"]]])("a waiting %s already rests whole under the request id it rides", async (head, argv) => {
    door.answer = done({ decision: "put" });
    expect(await cmdCall(parseArgs(argv))).toBe(0);
    const [call] = door.sent;
    expect(call!.resting).toHaveLength(1);
    expect(call!.resting[0]).toMatchObject({ requestId: call!.requestId, intent: { kind: "call", args: { verb: head } } });
    expect(listOutbox()).toEqual([]);   // landed: burned
  });

  it("owed keeps the entry, and the next call sends it again under a fresh id each time, since a kept id hears its old answer, until the words rest", async () => {
    door.answer = done({ decision: "put", ...unrested });
    expect(await put()).toBe(6);
    const [kept] = listOutbox();
    expect(kept!.requestId).not.toBe(door.sent[0]!.requestId);
    expect(kept!.flight).toBeUndefined();
    const sent: string[] = [];
    const still = await pour(async (e) => { sent.push(e.requestId); return { state: "owed", message: "owed: the disk took no word", ran: true }; });
    expect(still.owed).toHaveLength(1);
    const sealed = await pour(async (e) => { sent.push(e.requestId); return { state: "landed" }; });
    expect(sealed.landed).toEqual([kept!.id]);
    expect(sent[0]).toBe(kept!.requestId);
    expect(new Set([door.sent[0]!.requestId, ...sent]).size).toBe(3);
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

  it("a waking vessel's answer never burns the letter", async () => {
    door.answer = (requestId) => ({ status: "error", requestId, errorMessage: "vessel-waking: the house wakes", refusal: { reason: "vessel-waking" } });
    expect(await put()).not.toBe(0);
    expect(listOutbox()).toHaveLength(1);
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
});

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

  it("a newer whole put that lands holds the older one of the same page, words kept; a field patch stays owed", async () => {
    const old = enqueue(whole("readying"), { hand: "cli", why: "w" }).entry;
    const patch = enqueue({ ...whole("x"), args: { verb: "put", params: { title: "mark", fields: { status: "seen" } } } }, { hand: "cli", why: "w" }).entry;
    const newer = rest(whole("ready"), { hand: "cli" })!.entry;
    settle(newer.id, "landed");
    const left = listOutbox();
    expect(left.find((e) => e.id === old.id)!.held).toMatch(/^superseded/);
    expect(left.find((e) => e.id === old.id)!.intent).toEqual(whole("readying"));
    expect(left.find((e) => e.id === patch.id)!.held).toBeUndefined();
  });
});

describe("a word kept in the dark belongs to the hat it was written under", () => {
  const house = process.env["LARES_HOUSE"];
  const wearing = (face: number): void => { mkdirSync(join(dir, "config"), { recursive: true }); writeFileSync(join(dir, "config", "last-worn-face"), `${face}\n`); };
  const named = (names: readonly string[]): void => {
    mkdirSync(join(dir, "config", "face-labels"), { recursive: true });
    names.forEach((petname, handleIndex) => writeFileSync(join(dir, "config", "face-labels", `${handleIndex}.json`), JSON.stringify({ petname, handleIndex })));
  };
  const dark = (): never => { throw new DaemonUnreachable("/planted"); };
  beforeEach(() => { process.env["LARES_HOUSE"] = dir; named(["trial-wren", "trial-heron"]); });
  afterEach(() => { if (house === undefined) delete process.env["LARES_HOUSE"]; else process.env["LARES_HOUSE"] = house; });

  it("RED: written under h1 and poured under h0, it goes as h1; a shut h1 keeps it waiting; CONTROL: the same hat pours as the worn face", async () => {
    wearing(1); door.answer = dark;
    await put();
    expect(listOutbox()).toMatchObject([{ intent: { who: "trial-heron" } }]);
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

  it("RED: a line written under h1 goes home to h1's face by its pet name under another hat, and names none under its own", async () => {
    wearing(1);
    const { entry } = enqueue({ kind: "line", argv: ["spirit", "hum", "ahi-nalu"], stdin: "words" }, { hand: "cli", why: "w" });
    expect(entry.intent).toMatchObject({ who: "trial-heron" });
    const { liveSend } = await import("../src/outbox-live.js");
    const homes = () => child.heard.map((argv) => argv.filter((word) => word.startsWith("home=")));
    try {
      child.says = { exit: 0, out: "" }; child.heard.length = 0;
      wearing(0);
      named(["trial-wren", "trial-stork"]);
      expect((await liveSend(entry)).state).toBe("waiting");   // no face here goes by the writer's name: the words wait, never the wrong face
      expect(child.heard).toEqual([]);
      named(["trial-wren", "trial-heron"]);
      expect((await liveSend(entry)).state).toBe("landed");
      wearing(1); expect((await liveSend(entry)).state).toBe("landed");
      expect(homes()).toEqual([["home=trial-heron"], []]);
    } finally { child.says = null; }
  });

  it("RED: a founding that deals the seats anew sends the word to the face of that name, never to the old number", async () => {
    wearing(1); door.answer = dark;
    await put();
    const [entry] = listOutbox();
    const { liveSend } = await import("../src/outbox-live.js");
    const { seatHouseAsk } = await import("../src/house-door.js");
    const { runVerb } = await import("../src/verb-call.js");
    seatHouseAsk(async (verb, args, opts) => runVerb(verb, args, "did:key:ztest", opts));
    try {
      named(["trial-heron", "trial-wren"]);
      door.sent.length = 0; door.answer = done({ decision: "put" });
      expect((await liveSend(entry!)).state).toBe("landed");
      expect(door.sent.map((s) => s.face)).toEqual([0]);
    } finally { seatHouseAsk(null); }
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
