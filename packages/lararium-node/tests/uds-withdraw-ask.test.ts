/**
 * uds-withdraw-ask — A CALLER THAT LEAVES A HELD ASK WITHDRAWS IT (lar:///engine.filter.watches, comms-ux-enacts landing 16).
 *
 * A held handler (a watch) stops only where the island hears that its caller left: a socket that closes while the dispatched ask
 * still runs, or a cancel under the ask's id (`session:cancel`), tells the vessel's seat, which hands the island the ask's id
 * (`withdrawAsk`, the `daemon:withdraw-verb` message); the island removes the ask's invocation and the dispatcher aborts the
 * handler's signal. Only a HELD ask withdraws: a write runs on past its caller's hang-up. The island half reads in `packages/lararium-tw5/tests/withdraw-placed-ask.test.ts`; this file reads the seat.
 */
import { describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection, type Socket } from "node:net";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { concludeVerb } from "@lararium/mesh/verb-tiddler";
import { faceScopedId } from "@lararium/mesh/face-scoped-id";
import { faceLives, type FaceLives } from "@lararium/mesh/face-lifecycle";
import type { SessionFace } from "@lararium/mesh/session-contract";
import { heldAsk, makeUdsSeat, serveUdsFront, type UdsSessionDoor } from "../src/uds-channel.js";
import { claimStore } from "../src/owned-store.js";
import { answersFor, landAnswer } from "./answer-fixture.js";

const fixtureMint = async () => ({ ok: true as const, signer: { dropped: false, drop() { (this as { dropped: boolean }).dropped = true; },
  certificate: null, sign: async () => ({ refusal: "test-signs-nothing" }) } });

const face = (name: string): SessionFace => ({ personaGroup: `group-${name}`, proofSubject: `proof-${name}`,
  admitRef: `admit-${name}`, causalRevision: `revision-${name}`,
  planes: { persona: `persona-${name}`, identities: `identities-${name}`,
    sessions: `sessions-${name}`, intents: `intents-${name}` } });

class Peer {
  private buf = "";
  private replies: Array<Record<string, unknown>> = [];
  private waits: Array<(value: Record<string, unknown>) => void> = [];
  private constructor(readonly socket: Socket) {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => {
      this.buf += chunk;
      let end: number;
      while ((end = this.buf.indexOf("\n")) >= 0) {
        const answer = JSON.parse(this.buf.slice(0, end)) as Record<string, unknown>;
        this.buf = this.buf.slice(end + 1);
        const next = this.waits.shift();
        if (next) next(answer); else this.replies.push(answer);
      }
    });
  }
  static async connect(path: string): Promise<Peer> {
    const socket = createConnection(path);
    await new Promise<void>((resolve, reject) => { socket.once("connect", resolve); socket.once("error", reject); });
    return new Peer(socket);
  }
  ask(frame: Record<string, unknown>): Promise<Record<string, unknown>> {
    const next = this.replies.shift();
    const answer = next ? Promise.resolve(next) : new Promise<Record<string, unknown>>((resolve) => this.waits.push(resolve));
    this.socket.write(JSON.stringify(frame) + "\n");
    return answer;
  }
  destroy(): void { this.socket.destroy(); }
}

/** A seat over a fixture door whose `hold` verb never concludes until the test lands its outcome, and whose `withdrawAsk` records. */
async function rig(faceLife?: FaceLives) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const dir = mkdtempSync(join(tmpdir(), "uds-withdraw-ask-"));
  const claim = await claimStore(dir, { holder: "vessel" });
  const door: UdsSessionDoor = { anchorNow: async () => ({ kind: "place" as const, aid: "place-fixture", head: "place-head" }), open: async ({ faceRef }) => ({ ok: true, supply: {
    face: face(faceRef), ordinal: 0, profile: "seat", presenter: `verified-${faceRef}`, anchor: { kind: "place" as const, aid: "place-fixture", head: "place-head" }, caps: ["filter-watch", "tiddler-put"], mint: fixtureMint } }) };
  const placed = new Map<string, { requestId: string; verb: string; face?: string }>();
  const placedWaits = new Map<string, () => void>();
  const withdrawn: string[] = [];
  const withdrawWaits: Array<() => void> = [];
  const front = serveUdsFront({ claim });
  front.attach(makeUdsSeat({ standing: null, ...(faceLife !== undefined && { faceLife, wornOrdinal: () => 0, composedOrdinals: () => [0], faceKey: (o: number) => `atom-h${o}`, litOrdinals: async () => [0, 1] }), answers: answersFor(daemonHandle), claim, repo, sessions: door,
    placeVerb: (o) => { placed.set(o.requestId, o); placedWaits.get(o.requestId)?.(); },
    withdrawAsk: (requestId) => { withdrawn.push(requestId); for (const wake of withdrawWaits.splice(0)) wake(); } }));
  const peers: Peer[] = [];
  const open = async (name: string) => {
    const peer = await Peer.connect(claim.socketPath);
    peers.push(peer);
    const opened = await peer.ask({ op: "session:open", requestId: `open-${name}-${peers.length}`, faceRef: name, hand: "seat" });
    return { peer, env: { ownerEpoch: opened.ownerEpoch, sessionId: opened.sessionId, generation: opened.generation, faceRef: opened.faceRef } };
  };
  const placedOnce = (requestId: string): Promise<void> => new Promise((resolve) => { if (placed.has(requestId)) resolve(); else placedWaits.set(requestId, resolve); });
  const withdrawnOnce = (): Promise<void> => new Promise((resolve) => { if (withdrawn.length > 0) resolve(); else withdrawWaits.push(resolve); });
  /** Land the held ask's outcome, as the island does when its handler settles. */
  const land = (requestId: string): void => {
    const held = placed.get(requestId)!;
    const outcome = concludeVerb({ requestId: held.requestId, verb: held.verb, status: "done", ...(held.face !== undefined && { face: held.face }),
      cause: "test-worker", batchMode: "best-effort", results: { summary: { ok: true } } });
    landAnswer(daemonHandle, outcome);
  };
  const close = async (): Promise<void> => {
    for (const peer of peers) peer.destroy();
    front.close();
    await claim.release();
    rmSync(dir, { recursive: true, force: true });
  };
  /** A raw `{op:"cancel"}` line on a socket of its own, answered by the vessel's receipt. */
  const rawCancel = async (requestId: string): Promise<void> => {
    const peer = await Peer.connect(claim.socketPath);
    peers.push(peer);
    await peer.ask({ op: "cancel", requestId });
  };
  return { open, placedOnce, withdrawnOnce, withdrawn, land, close, rawCancel };
}

describe("a caller that leaves a held ask withdraws it", () => {
  test("RED: only an ask that holds reads as held: a watch, a call naming the watch, a waiting events read; never a write", () => {
    expect(heldAsk("filter-watch", { filter: "[tag[x]]" })).toBe(true);
    expect(heldAsk("call", { verb: "watch", params: {} })).toBe(true);
    expect(heldAsk("call", { verb: "lar:///engine.filter.watches", params: {} })).toBe(true);
    expect(heldAsk("call", { sigil: "<<~ lares act=`watch` filter=`[tag[x]]`>>" })).toBe(true);
    expect(heldAsk("call", { sigil: "<<~ lares act=`lar:///engine.filter.watches`>>" })).toBe(true);
    expect(heldAsk("events", { wait: true })).toBe(true);
    expect(heldAsk("events", {})).toBe(false);
    expect(heldAsk("call", { verb: "events", params: { wait: "true" } })).toBe(true);
    expect(heldAsk("call", { verb: "lar:///engine.status.follows", params: { wait: true } })).toBe(true);
    expect(heldAsk("call", { verb: "events", params: {} })).toBe(false);
    expect(heldAsk("call", { verb: "put", params: {} })).toBe(false);
    expect(heldAsk("call", { sigil: "<<~ lares put=`watch`>>" })).toBe(false);
    expect(heldAsk("tiddler-put", { title: "x" })).toBe(false);
  });

  test("CONTROL: a write whose socket closes mid-ask withdraws nothing; its outcome stays owed", async () => {
    const r = await rig();
    try {
      const line = await r.open("a");
      void line.peer.ask({ op: "session:call", ...line.env, requestId: "write-1", verb: "tiddler-put", args: { title: "x" } });
      await r.placedOnce(faceScopedId("proof-a", "write-1"));
      line.peer.destroy();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(r.withdrawn).toEqual([]);
    } finally { await r.close(); }
  });

  test("RED: a face that closes tells its held asks to end, and closes once they settle; a write under way is only waited for", async () => {
    let drained = 0;
    const lives = faceLives({ light: async () => ({ atomKey: "k0", custody: null }), drainSaves: async () => { drained += 1; }, dropWorker: async () => {},
      teardownHost: () => {}, recompose: async () => {}, log: () => {} }, { nonce: "boot" });
    expect(await lives.light(0)).toBe("lit");
    const r = await rig(lives);
    try {
      const listens = await r.open("a"), writes = await r.open("a");
      const watch = faceScopedId("proof-a", "watch-close"), write = faceScopedId("proof-a", "write-close");
      void listens.peer.ask({ op: "session:call", ...listens.env, requestId: "watch-close", verb: "filter-watch", args: { filter: "[tag[x]]" } });
      void writes.peer.ask({ op: "session:call", ...writes.env, requestId: "write-close", verb: "tiddler-put", args: { title: "x" } });
      await Promise.all([r.placedOnce(watch), r.placedOnce(write)]);
      const closed = lives.close(0, "the lock door closes it", { hold: true });
      await r.withdrawnOnce();
      expect(r.withdrawn, "the watch hears the close; the write does not").toEqual([watch]);
      expect(drained, "the drain waits for both to settle").toBe(0);
      r.land(watch); r.land(write);
      await closed;
      expect(drained).toBe(1);
    } finally { await r.close(); }
  });

  test("RED: a session naming a face still lighting waits for that light alone; a session on a lit face opens beside it", async () => {
    let lit!: () => void;
    const lives = faceLives({ light: (o) => o === 0 ? Promise.resolve({ atomKey: "k0", custody: null }) : new Promise((r) => { lit = () => r({ atomKey: "k1", custody: null }); }),
      drainSaves: async () => {}, dropWorker: async () => {}, teardownHost: () => {}, recompose: async () => {}, log: () => {} }, { nonce: "boot" });
    expect(await lives.light(0)).toBe("lit");
    void lives.light(1);
    const r = await rig(lives);
    try {
      let opened = false;
      const waits = r.open("h1").then((line) => { opened = true; return line; });
      expect((await r.open("h0")).env.sessionId, "the lit face's caller waits on nothing").toBeTruthy();
      expect(opened, "the other caller waits for its face").toBe(false);
      lit();
      expect((await waits).env.sessionId).toBeTruthy();
    } finally { await r.close(); }
  });

  test("CONTROL: a raw cancel rides its own socket, which placed no ask, and withdraws nothing", async () => {
    const r = await rig();
    try {
      const line = await r.open("a");
      void line.peer.ask({ op: "session:call", ...line.env, requestId: "watch-4", verb: "filter-watch", args: { filter: "[tag[x]]" } });
      const scoped = faceScopedId("proof-a", "watch-4");
      await r.placedOnce(scoped);
      await r.rawCancel(scoped);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(r.withdrawn).toEqual([]);
    } finally { await r.close(); }
  });

  test("RED: a socket that closes while its ask runs hands the island the ask's id", async () => {
    const r = await rig();
    try {
      const line = await r.open("a");
      void line.peer.ask({ op: "session:call", ...line.env, requestId: "watch-1", verb: "filter-watch", args: { filter: "[tag[x]]" } });
      const scoped = faceScopedId("proof-a", "watch-1");
      await r.placedOnce(scoped);
      expect(r.withdrawn).toEqual([]);
      line.peer.destroy();
      await r.withdrawnOnce();
      expect(r.withdrawn).toEqual([scoped]);
    } finally { await r.close(); }
  });

  test("RED: a cancel under the ask's id, from another session of the same face, hands the island the ask's id", async () => {
    const r = await rig();
    try {
      const line = await r.open("a");
      void line.peer.ask({ op: "session:call", ...line.env, requestId: "watch-2", verb: "filter-watch", args: { filter: "[tag[x]]" } });
      const scoped = faceScopedId("proof-a", "watch-2");
      await r.placedOnce(scoped);
      const other = await r.open("a");
      await other.peer.ask({ op: "session:cancel", ...other.env, requestId: "watch-2" });
      await r.withdrawnOnce();
      expect(r.withdrawn).toEqual([scoped]);
    } finally { await r.close(); }
  });

  test("CONTROL: an ask that answers before its socket closes withdraws nothing", async () => {
    const r = await rig();
    try {
      const line = await r.open("a");
      const answered = line.peer.ask({ op: "session:call", ...line.env, requestId: "watch-3", verb: "filter-watch", args: { filter: "[tag[x]]" } });
      const scoped = faceScopedId("proof-a", "watch-3");
      await r.placedOnce(scoped);
      r.land(scoped);
      expect(await answered).toMatchObject({ kind: "session:result", requestId: "watch-3", status: "done" });
      line.peer.destroy();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(r.withdrawn).toEqual([]);
    } finally { await r.close(); }
  });
});
