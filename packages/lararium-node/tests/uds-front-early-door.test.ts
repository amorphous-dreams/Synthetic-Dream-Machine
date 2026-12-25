/**
 * THE EARLY DOOR ON THE UDS FRONT (lar:///front.asks-the.herm-first): before any seat stands, one door may hold a frame and answer it;
 * the front alone writes. A null, now or later, or a fault, sends the frame on as though no door stood. The herm's door takes a
 * faceless `get` of a herm page, or a filter there, and nothing else.
 */
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import type { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { serveUdsFront } from "../src/uds-channel/front.js";
import { hermDoor } from "../src/uds-channel/outcome.js";
import type { UdsSeat } from "../src/uds-channel/shapes.js";

const rig = (socketPath = "/nowhere/front.sock") => {
  let conn: (sock: Socket) => void = () => {};
  const claim = { holder: "vessel", socketPath, serve: (on: (sock: Socket) => void) => { conn = on; }, refuse: () => {} };
  const front = serveUdsFront({ claim: claim as never });
  const send = (frame: object) => {
    const sock = Object.assign(new EventEmitter(), { wrote: [] as string[], destroyed: false, setEncoding: () => {}, write(line: string) { this.wrote.push(line); return true; }, end(line?: string) { if (line !== undefined) this.wrote.push(line); } });
    conn(sock as unknown as Socket);
    sock.emit("data", JSON.stringify(frame) + "\n");
    return sock;
  };
  const seen: unknown[] = [];
  const seat: UdsSeat = { handle: (parsed: unknown) => { seen.push(parsed); }, close: async () => {} } as unknown as UdsSeat;
  return { front, send, seat, seen };
};
const turn = () => new Promise<void>((done) => setImmediate(done));
const late = () => {
  let answer: (line: Record<string, unknown> | null) => void = () => {};
  const held = new Promise<Record<string, unknown> | null>((done) => { answer = done; });
  return { held, answer: (line: Record<string, unknown> | null) => answer(line) };
};

test("the door answers a frame, one parked ahead of it too; a null or a fault parks for the seat", async () => {
  const { front, send, seat, seen } = rig();
  const ahead = send({ verb: "call", requestId: "r0" });
  front.early((parsed) => {
    const id = (parsed as { requestId: string }).requestId;
    if (id === "now") return null;
    if (id === "throws") throw new Error("broke");
    if (id === "faults") return Promise.reject(new Error("broke"));
    return Promise.resolve(id === "later" ? null : { requestId: id });
  });
  const taken = send({ verb: "call", requestId: "r1" });
  const declined = ["now", "later", "throws", "faults"].map((requestId) => send({ verb: "call", requestId }));
  await turn();
  expect(ahead.wrote).toEqual(['{"requestId":"r0"}\n']);
  expect(taken.wrote).toEqual(['{"requestId":"r1"}\n']);
  expect(declined.flatMap((s) => s.wrote)).toEqual([]);
  front.attach(seat);
  expect((seen as { requestId: string }[]).map((f) => f.requestId).sort()).toEqual(["faults", "later", "now", "throws"]);
});

test("a late null after a seat attached goes to the seat, and a closed socket hears nothing", async () => {
  const { front, send, seat, seen } = rig();
  const doors = [late(), late(), late()];
  let next = 0;
  front.early(() => doors[next++]!.held);
  const declinedLate = send({ verb: "call", requestId: "r1" });
  const answeredLate = send({ verb: "call", requestId: "r2" });
  const gone = send({ verb: "call", requestId: "r3" });
  front.attach(seat);
  gone.destroyed = true;
  doors[0]!.answer(null);
  doors[1]!.answer({ requestId: "r2" });
  doors[2]!.answer({ requestId: "r3" });
  await turn();
  expect(seen).toEqual([{ verb: "call", requestId: "r1" }]);
  expect(declinedLate.wrote).toEqual([]);
  expect(answeredLate.wrote).toEqual(['{"requestId":"r2"}\n']);
  expect(gone.wrote).toEqual([]);
  // A door offered after the seat stands seats nothing.
  front.early(() => { throw new Error("asked"); });
  send({ verb: "call", requestId: "r4" });
  expect(seen).toHaveLength(2);
});

test("the herm's door takes a faceless get at a herm address, and a miss or an empty filter answers null", async () => {
  const asked: unknown[] = [];
  const door = hermDoor(async (verb) => { asked.push(verb); return verb.args["params"] && (verb.args["params"] as { title: string }).title.endsWith("gone") ? { tiddler: null, miss: {} } : (verb.args["params"] as { filter?: string }).filter === "[[none]is[tiddler]]" ? { titles: [], total: 0 } : { title: "T" }; });
  const get = (title: string, params: object = {}, frame: object = {}, verb = "get") =>
    door({ verb: "call", args: { verb, params: { title, ...params }, surface: "cli" }, requestedBy: "me", requestId: "r", ...frame });
  for (const declined of [
    get("lar:///ha.ka.ba/x"), get("lar://notes/ha.ka.ba/x"), get("kahu:lar://herm/ha.ka.ba/x"), get("herm:lar://notes/ha.ka.ba/x"), get("Room 4"),
    get("lar://herm/ha.ka.ba/x", { face: 0 }), get("lar://herm/", { filter: "[all[]] :visit[get[title]]" }), get("lar://herm/", { filter: "[tag[wikis]]" }), get("lar:///", { filter: "[all[]]" }), get("lar://herm/ha.ka.ba/x", { as: "h1" }),
    get("lar://herm/ha.ka.ba/x", {}, { ordinal: 1 }), get("lar://herm/ha.ka.ba/x", {}, { op: "session:act" }), get("lar://herm/ha.ka.ba/x", {}, {}, "put"),
  ]) expect(declined).toBeNull();
  expect(asked).toEqual([]);
  for (const title of ["lar://herm/ha.ka.ba/x", "herm:lar:///ha.ka.ba/x", "herm:lar://herm/ha.ka.ba/x"]) {
    expect(await get(title)).toEqual({ status: "done", requestId: "r", results: { summary: { ok: true, output: { title: "T" } } } });
  }
  expect(await get("lar://herm/", { filter: "[all[]]" })).toMatchObject({ status: "done" });
  expect(await get("lar://herm/", { filter: "[[none]is[tiddler]]" })).toBeNull();
  expect(await get("lar://herm/ha.ka.ba/gone")).toBeNull();
});

test("the sign stands while the early door does; a line marked early never parks", async () => {
  const dir = mkdtempSync(join(tmpdir(), "early-sign-"));
  const sign = join(dir, "front.early");
  const { front, send, seat, seen } = rig(join(dir, "front.sock"));
  expect(existsSync(sign)).toBe(false);
  const before = send({ verb: "call", requestId: "r0", early: true });
  front.early((parsed) => (parsed as { requestId: string }).requestId === "taken" ? Promise.resolve({ requestId: "taken" }) : null);
  expect(existsSync(sign)).toBe(true);
  const taken = send({ verb: "call", requestId: "taken", early: true });
  const missed = send({ verb: "call", requestId: "r1", early: true });
  await turn();
  expect(taken.wrote).toEqual(['{"requestId":"taken"}\n']);
  for (const [sock, id] of [[before, "r0"], [missed, "r1"]] as const) {
    expect(sock.wrote.map((line) => JSON.parse(line))).toEqual([expect.objectContaining({ status: "error", requestId: id, refusal: { reason: "vessel-waking" } })]);
  }
  front.attach(seat);
  expect(existsSync(sign)).toBe(false);
  expect(seen).toEqual([]);
  // A seated front takes a marked line as any other.
  send({ verb: "call", requestId: "r2", early: true });
  expect(seen).toHaveLength(1);
  rmSync(dir, { recursive: true, force: true });
});
