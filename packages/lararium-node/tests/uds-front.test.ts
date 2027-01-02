import { afterEach, describe, expect, test } from "vitest";
import { answerStore } from "@lararium/mesh/answer-home";
import { answersFor, landAnswer } from "./answer-fixture.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection, type Socket } from "node:net";
import { claimStore } from "../src/owned-store.js";
import { makeUdsSeat, serveUdsFront, startUdsChannel, type UdsSeat } from "../src/uds-channel.js";
import { arrival, type Arrival } from "../../lararium-mesh/tests/handshake.js";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const dirs: string[] = [];
const sockets: Socket[] = [];
function setup() {
  const dir = mkdtempSync(join(tmpdir(), "uds-front-"));
  dirs.push(dir);
  return claimStore(dir, { holder: "vessel" });
}
function dial(path: string, frame: unknown): { sock: Socket; read: () => string; sent: Promise<void> } {
  const sock = createConnection(path);
  sockets.push(sock);
  sock.setEncoding("utf8");
  let data = "";
  sock.on("data", (chunk: string) => { data += chunk; });
  const sent = new Promise<void>((resolve, reject) => {
    sock.once("connect", () => { sock.write(JSON.stringify(frame) + "\n", (err) => err ? reject(err) : resolve()); });
    sock.once("error", reject);
  });
  return { sock, read: () => data, sent };
}
/**
 * The front's own word for each frame it reads (`onFrame`, called before a frame reaches a seat or the hold, with
 * the front's side of the caller's socket). `read` resolves when the front has read that frame, and `gone` when
 * the front's socket for it has closed: the reader's close listener stands before the front's own, so the front has
 * dropped a held caller by the time `gone` answers. No pause stands in for "the frame reached the front".
 */
function frameReader(): { onFrame: (parsed: unknown, sock: Socket) => boolean; read: (frame: unknown) => Promise<void>; gone: (frame: unknown) => Promise<void> } {
  const words = new Map<string, { read: Arrival<void>; gone: Arrival<void> }>();
  const of = (frame: unknown) => {
    const key = JSON.stringify(frame);
    let word = words.get(key);
    if (!word) {
      word = { read: arrival<void>(`the front reading the frame ${key}`), gone: arrival<void>(`the front's socket for the frame ${key} closing`) };
      words.set(key, word);
    }
    return word;
  };
  return {
    onFrame: (parsed, sock) => { const word = of(parsed); sock.once("close", () => { word.gone.arrive(); }); word.read.arrive(); return false; },
    read: (frame) => of(frame).read.arrived,
    gone: (frame) => of(frame).gone.arrived,
  };
}
function seenSeat(seen: unknown[]): UdsSeat {
  return { handle: (parsed) => { seen.push(parsed); }, close: () => {} };
}
async function noBytes(client: ReturnType<typeof dial>) {
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(client.read()).toBe("");
  expect(client.sock.destroyed).toBe(false);
}
afterEach(() => {
  for (const sock of sockets.splice(0)) sock.destroy();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("uds front", () => {
  test("T3: close resolves only once the seat's own close settled, so a stand-down awaits each session's flush before it goes on", async () => {
    const claim = await setup();
    const front = serveUdsFront({ claim });
    let release!: () => void;
    let flushed = false;
    const seatClosed = new Promise<void>((resolve) => { release = resolve; });
    front.attach({ handle: () => {}, close: async () => { await seatClosed; flushed = true; } });
    let settled = false;
    const closing = Promise.resolve(front.close()).then(() => { settled = true; });
    await new Promise((resolve) => setTimeout(resolve, 25));
    // The setup took: the seat's flush still stands open, and the close has not settled past it.
    expect(flushed).toBe(false);
    expect(settled).toBe(false);
    release();
    await closing;
    expect(flushed).toBe(true);
  });

  test("R1: seats hand frames across detach; start channel remains a working control", async () => {
    const claim = await setup();
    const reader = frameReader();
    const front = serveUdsFront({ claim, onFrame: reader.onFrame });
    const a: unknown[] = [], b: unknown[] = [];
    front.attach(seenSeat(a));
    const first = dial(claim.socketPath, { verb: "first" });
    await first.sent;
    await reader.read({ verb: "first" });             // the front read it, and hands a frame on in that same step
    expect(a).toEqual([{ verb: "first" }]);
    await front.detach();
    const parked = dial(claim.socketPath, { verb: "parked" });
    await parked.sent;
    await reader.read({ verb: "parked" });            // the front holds it: no seat stands
    await noBytes(parked);
    front.attach(seenSeat(b));                     // a seat takes every held frame as it attaches
    expect(b).toEqual([{ verb: "parked" }]);
    expect(a).toEqual([{ verb: "first" }]);
    front.close();
    await claim.release();

    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID), writable: true, defaultWritable: false });
    composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), wikiSlotUri("daemon", "working")), writable: true });
    const ctlClaim = await setup();
    const channel = startUdsChannel({ standing: null, answers: answersFor(daemonHandle), placeVerb: (o) => {
      landAnswer(daemonHandle, { tiddler: { title: `${OUTCOME_URI_PREFIX}${o.requestId}`, status: "done", requestId: o.requestId, results: "{}" }, meta: {} } as never);
    }, claim: ctlClaim, repo });
    const result = dial(ctlClaim.socketPath, { verb: "ok", requestedBy: "did:key:test", requestId: "front-control" });
    await result.sent;
    await new Promise((resolve) => result.sock.once("data", resolve));
    expect(result.read()).toContain('"status":"done"');
    channel.close();
    await ctlClaim.release();
  });

  test("R2: closed parked callers are discarded and connected callers replay", async () => {
    const claim = await setup();
    const reader = frameReader();
    const front = serveUdsFront({ claim, onFrame: reader.onFrame });
    const closed = dial(claim.socketPath, { n: 1 });
    await closed.sent;
    await reader.read({ n: 1 });                      // held
    await noBytes(closed);
    closed.sock.destroy();
    await reader.gone({ n: 1 });                      // the front met the hang-up and dropped the held caller
    const live = dial(claim.socketPath, { n: 2 });
    await live.sent;
    await reader.read({ n: 2 });
    await noBytes(live);
    const seen: unknown[] = [];
    front.attach(seenSeat(seen));
    expect(seen).toEqual([{ n: 2 }]);
    front.close();
    await claim.release();
  });

  test("R3: hold limit refuses the oldest caller and keeps the remaining queue", async () => {
    const claim = await setup();
    const reader = frameReader();
    const front = serveUdsFront({ claim, holdLimit: 2, onFrame: reader.onFrame });
    // One caller at a time, each read by the front before the next dials: caller 1 stands oldest because the
    // front read it first, never because three dials happened to land in the order they started.
    const callers: Array<ReturnType<typeof dial>> = [];
    for (const n of [1, 2, 3]) {
      const caller = dial(claim.socketPath, { n });
      callers.push(caller);
      await caller.sent;
      await reader.read({ n });
    }
    // The third frame pushed the hold past its limit; the refusal travels back on the oldest caller's own socket.
    if (callers[0]!.read() === "") await new Promise((resolve) => callers[0]!.sock.once("data", resolve));
    expect(callers[0]!.read()).toContain('"reason":"recomposing"');
    expect(callers[1]!.read()).toBe("");
    expect(callers[2]!.read()).toBe("");
    const seen: unknown[] = [];
    front.attach(seenSeat(seen));
    expect(seen).toEqual([{ n: 2 }, { n: 3 }]);
    front.close();
    await claim.release();
  });

  test("R4: onFrame consumes before the seat only when it returns true", async () => {
    const claim = await setup();
    const passed: unknown[] = [];
    const reader = frameReader();
    const front = serveUdsFront({ claim, onFrame: (frame, sock) => { reader.onFrame(frame, sock); return (frame as { consume?: boolean }).consume === true; } });
    front.attach(seenSeat(passed));
    const consumed = dial(claim.socketPath, { consume: true });
    await consumed.sent;
    await reader.read({ consume: true });
    const forwarded = dial(claim.socketPath, { consume: false });
    await forwarded.sent;
    await reader.read({ consume: false });            // both frames passed `onFrame`; the seat holds what it let through
    expect(passed).toEqual([{ consume: false }]);
    front.close();
    await claim.release();
  });

  // A SEAT DRAINS BEFORE IT LEAVES. A frame already handed to a seat finishes against that seat's own ask book and
  // worker: `detach` resolves only once its answer leaves, so the composition beneath never tears down under it.
  test("R5: detach waits for a frame the seat already holds; an idle seat detaches at once", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID), writable: true, defaultWritable: false });
    composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), wikiSlotUri("daemon", "working")), writable: true });
    const claim = await setup();
    const front = serveUdsFront({ claim });
    let land: (() => void) | null = null;
    const placed = new Promise<void>((resolve) => {
      front.attach(makeUdsSeat({ standing: null, answers: answersFor(daemonHandle), claim, repo, placeVerb: (o) => {
        land = () => landAnswer(daemonHandle, { tiddler: { title: `${OUTCOME_URI_PREFIX}${o.requestId}`, status: "done", requestId: o.requestId, results: "{}" }, meta: {} } as never);
        resolve();
      } }));
    });
    const caller = dial(claim.socketPath, { verb: "slow", requestedBy: "did:key:test", requestId: "front-drain" });
    await caller.sent;
    await placed;                                  // the seat dispatched; the outcome has not landed
    let detached = false;
    const leaving = front.detach().then(() => { detached = true; });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(detached, "the seat still holds an unanswered frame").toBe(false);
    expect(caller.read()).toBe("");
    land!();                                       // the worker's outcome lands; the seat answers and drains
    await leaving;
    expect(detached).toBe(true);
    if (!caller.read().includes("\n")) await new Promise((resolve) => caller.sock.once("data", resolve));
    expect(JSON.parse(caller.read().trim())).toMatchObject({ status: "done", requestId: "front-drain" });
    // CONTROL: a seat holding nothing detaches at once.
    front.attach(seenSeat([]));
    await front.detach();
    front.close();
    await claim.release();
  });

  test("★ a seat waits out a cancel whose caller hung up: detach resolves only once the cancel's read ended ★", async () => {
    for (const hold of [true, false]) {
      const repo = openRepo({ backend: new MemoryBackend() });
      const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
      const composite = new CompositeStore();
      composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID), writable: true, defaultWritable: false });
      composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), wikiSlotUri("daemon", "working")), writable: true });
      const claim = await setup();
      const front = serveUdsFront({ claim });
      // The handshake: the cancel's own read of the answer store tells the test it began, and ends when the test says so.
      let began!: () => void, release!: () => void;
      const readBegan = new Promise<void>((r) => { began = r; });
      const gate = new Promise<void>((r) => { release = r; });
      const control = answerStore();
      const get = control.get.bind(control);
      control.get = async (title: string) => { began(); if (hold) await gate; return get(title); };
      front.attach(makeUdsSeat({ standing: null, answers: control, placeVerb: () => {}, claim, repo }));
      const caller = dial(claim.socketPath, { op: "cancel", requestId: `front-cancel-${hold}` });
      await caller.sent;
      await readBegan;
      if (hold) {
        caller.sock.destroy();
        await new Promise<void>((r) => setImmediate(() => setImmediate(r)));   // the seat meets the caller's close
      }
      let detached = false;
      const leaving = front.detach().then(() => { detached = true; });
      await new Promise<void>((r) => setImmediate(() => setImmediate(r)));
      // CONTROL (hold false): with the read ended and its answer written, the seat leaves at once.
      if (hold) { expect(detached).toBe(false); release(); }
      await leaving;
      expect(detached).toBe(true);
      front.close();
      await claim.release();
      await repo.shutdown();
    }
  });

  test("an ask a beginning composition kept from running waits for the next seat, which answers it once; CONTROL: a seat no front takes back from refuses", async () => {
    for (const again of [true, false]) {
      const repo = openRepo({ backend: new MemoryBackend() });
      const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
      const claim = await setup();
      const front = serveUdsFront({ claim });
      const placed: string[] = [];
      let fall!: () => void;
      const waits = new Promise<void>((resolve) => { fall = resolve; });
      const holds = arrival<void>("the first seat holding the ask");
      // The worn face still lights, so the ask waits for it, and a composition begins instead.
      const falling: UdsSeat = makeUdsSeat({ standing: null, answers: answersFor(daemonHandle), claim, repo,
        placeVerb: (o) => { placed.push(`first ${o.verb}`); }, wornOrdinal: () => 1, composedOrdinals: () => [],
        faceLife: { known: () => true, state: () => ({ kind: "lighting" }), stopped: () => true, light: async () => { holds.arrive(); await waits; }, admitWork: () => null, admitVisit: () => null } as never,
        ...(again ? { askAgain: (parsed: unknown, sock: Socket) => front.again(falling, parsed, sock) } : {}) });
      front.attach(falling);
      const caller = dial(claim.socketPath, { verb: "slow", args: {}, requestedBy: "did:key:test", requestId: `front-again-${again}` });
      const ended = new Promise<void>((resolve) => { caller.sock.once("end", () => { resolve(); }); });
      await caller.sent;
      await holds.arrived;
      const leaving = front.detach();
      fall();
      await leaving;   // the retiring seat waits on no ask it handed back
      front.attach(makeUdsSeat({ standing: null, answers: answersFor(daemonHandle), claim, repo, placeVerb: (o) => {
        placed.push(`next ${o.verb}`);
        landAnswer(daemonHandle, { tiddler: { title: `${OUTCOME_URI_PREFIX}${o.requestId}`, status: "done", requestId: o.requestId, results: "{}" }, meta: {} } as never);
      } }));
      await ended;
      expect(placed).toEqual(again ? ["next slow"] : []);
      expect(JSON.parse(caller.read())).toMatchObject(again ? { status: "done" } : { status: "error", refusal: { reason: "vessel-composing" } });
      await front.close();
      await claim.release();
      await repo.shutdown();
    }
  });
});
