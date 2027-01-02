import { describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection, type Socket } from "node:net";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { concludeVerb } from "@lararium/mesh/verb-tiddler";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type SessionFace } from "@lararium/mesh/session-contract";
import { startUdsChannel, type UdsSessionDoor } from "../src/uds-channel.js";
import { claimStore } from "../src/owned-store.js";
import { answersFor, landAnswer } from "./answer-fixture.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** The fixture door's mint: a signer the seat can drop, holding no key. */
const fixtureMint = async () => ({ ok: true as const, signer: {
  dropped: false, drop() { (this as { dropped: boolean }).dropped = true; },
  certificate: null, sign: async () => ({ refusal: "fixture-holds-no-key" }),
} });

const face = (name: string): SessionFace => ({
  personaGroup: `group-${name}`, proofSubject: `proof-${name}`, admitRef: `admit-${name}`,
  causalRevision: `revision-${name}`,
  planes: { persona: `persona-${name}`, identities: `identities-${name}`,
    sessions: `sessions-${name}`, intents: `intents-${name}` },
});
class Peer {
  private buf = "";
  private readonly replies: Array<Record<string, unknown>> = [];
  private readonly waiters: Array<(reply: Record<string, unknown>) => void> = [];
  private constructor(readonly sock: Socket) {
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      this.buf += chunk;
      let nl: number;
      while ((nl = this.buf.indexOf("\n")) !== -1) {
        const reply = JSON.parse(this.buf.slice(0, nl)) as Record<string, unknown>;
        this.buf = this.buf.slice(nl + 1);
        const waiter = this.waiters.shift();
        if (waiter) waiter(reply); else this.replies.push(reply);
      }
    });
  }
  static async connect(path: string): Promise<Peer> {
    const sock = createConnection(path);
    await new Promise<void>((resolve, reject) => { sock.once("connect", resolve); sock.once("error", reject); });
    return new Peer(sock);
  }
  next(): Promise<Record<string, unknown>> {
    const reply = this.replies.shift();
    return reply ? Promise.resolve(reply) : new Promise((resolve) => this.waiters.push(resolve));
  }
  ask(frame: Record<string, unknown>): Promise<Record<string, unknown>> {
    const reply = this.next();
    this.sock.write(JSON.stringify(frame) + "\n");
    return reply;
  }
  end(): void { this.sock.end(); }
}

describe("UDS session socket", () => {
  test("worn opens the current face and refuses when none stands worn", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const dir = mkdtempSync(join(tmpdir(), "uds-worn-"));
    const claim = await claimStore(dir, { holder: "vessel" });
    let worn: number | null = 1;
    const door: UdsSessionDoor = { anchorNow: async () => ({ kind: "place" as const, aid: "place-fixture", head: "place-head" }), open: async ({ faceRef }) => ({ ok: true, supply: {
      face: face(faceRef), ordinal: Number(faceRef.slice(1)), profile: "seat", presenter: faceRef, anchor: { kind: "place" as const, aid: "place-fixture", head: "place-head" }, caps: [], mint: fixtureMint,
    } }) };
    const channel = startUdsChannel({ standing: null, answers: answersFor(daemonHandle), claim, repo, sessions: door, wornOrdinal: () => worn, composedOrdinals: () => worn === null ? [] : [worn], faceKey: (o) => `atom-h${o}`, placeVerb: () => {} });
    const peers: Peer[] = [];
    try {
      for (const ordinal of [1, 2]) {
        worn = ordinal;
        const peer = await Peer.connect(claim.socketPath); peers.push(peer);
        expect(await peer.ask({ op: "session:open", requestId: `open-${ordinal}`, faceRef: "worn", hand: "cli" }))
          .toMatchObject({ kind: "session:opened", faceRef: `proof-h${ordinal}` });
      }
      worn = null;
      const peer = await Peer.connect(claim.socketPath); peers.push(peer);
      expect(await peer.ask({ op: "session:open", requestId: "missing", faceRef: "worn", hand: "cli" }))
        .toMatchObject({ kind: "session:refused", refusal: "face-not-worn", message: expect.stringContaining("lares wear") });
    } finally {
      for (const peer of peers) peer.end();
      channel.close(); await claim.release(); rmSync(dir, { recursive: true, force: true });
    }
  });
  test("binding and face refusals leave both sessions acting; the worker sees the supplier's presenter", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const workingHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID), writable: true, defaultWritable: false });
    composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(workingHandle, wikiSlotUri("daemon", "working")), writable: true });
    const dir = mkdtempSync(join(tmpdir(), "uds-session-"));
    const claim = await claimStore(dir, { holder: "vessel" });
    const placed: Array<{ requestedBy: string; face?: string; requestId: string }> = [];
    const door: UdsSessionDoor = { anchorNow: async () => ({ kind: "place" as const, aid: "place-fixture", head: "place-head" }), open: async ({ faceRef }) => ({ ok: true, supply: {
      face: face(faceRef === "hint-b" ? "b" : "a"), ordinal: Math.max(0, "abc".indexOf(faceRef.slice(-1))), profile: "seat", presenter: `verified-${faceRef}`, anchor: { kind: "place" as const, aid: "place-fixture", head: "place-head" }, caps: ["load"], mint: fixtureMint,
    } }) };
    const start = (sessions?: UdsSessionDoor) => startUdsChannel({
      standing: null, answers: answersFor(daemonHandle), claim, repo, ...(sessions && { sessions }),
      placeVerb: (o) => {
        placed.push(o);
        const outcome = concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done",
          cause: "test-worker", batchMode: "best-effort", results: { summary: { ok: true } } });
        landAnswer(daemonHandle, outcome);
      },
    });
    const channel = start(door);
    const a = await Peer.connect(claim.socketPath);
    const b = await Peer.connect(claim.socketPath);
    try {
      const openedA = await a.ask({ op: "session:open", requestId: "open-a", faceRef: "hint-a", hand: "seat" });
      const openedB = await b.ask({ op: "session:open", requestId: "open-b", faceRef: "hint-b", hand: "seat" });
      expect(openedA).toMatchObject({ kind: "session:opened", faceRef: "proof-a", generation: 0, caps: ["load"] });
      expect(openedB).toMatchObject({ kind: "session:opened", faceRef: "proof-b" });
      expect(await a.ask({ op: "session:open", requestId: "open-again", faceRef: "hint-b", hand: "seat" }))
        .toMatchObject({ kind: "session:refused", refusal: "binding-already-bound" });
      const envA = { ownerEpoch: openedA["ownerEpoch"], sessionId: openedA["sessionId"],
        generation: openedA["generation"], faceRef: openedA["faceRef"] };
      const envB = { ownerEpoch: openedB["ownerEpoch"], sessionId: openedB["sessionId"],
        generation: openedB["generation"], faceRef: openedB["faceRef"] };
      const call = (env: Record<string, unknown>, requestId: string) =>
        ({ op: "session:call", ...env, requestId, verb: "load", args: {}, requestedBy: "forged-other-face" });
      const before = placed.length;
      expect(await b.ask(call(envA, "copied"))).toMatchObject({ kind: "session:refused", refusal: "unbound-session" });
      expect(await a.ask(call({ ...envA, faceRef: "proof-b" }, "wrong"))).toMatchObject({ kind: "session:refused", refusal: "wrong-face" });
      expect(await a.ask(call({ ...envA, generation: 1 }, "stale"))).toMatchObject({ kind: "session:refused", refusal: "stale-generation" });
      expect(placed).toHaveLength(before);
      expect(await a.ask(call(envA, "good-a"))).toMatchObject({ kind: "session:result", status: "done" });
      expect(placed.at(-1)).toMatchObject({ requestedBy: "verified-hint-a", face: "proof-a" });
      expect(await b.ask(call(envB, "good-b"))).toMatchObject({ kind: "session:result", status: "done" });
      expect(placed.at(-1)).toMatchObject({ requestedBy: "verified-hint-b", face: "proof-b" });
      const maintenance = await Peer.connect(claim.socketPath);
      expect(await maintenance.ask({ verb: "load", args: {}, requestedBy: "maintenance", requestId: "one-shot" })).toMatchObject({ status: "done" });
      maintenance.end();
      expect(await a.ask({ op: "session:close", ...envA })).toMatchObject({ kind: "session:closed" });
      expect(await b.ask({ op: "session:close", ...envB })).toMatchObject({ kind: "session:closed" });
    } finally {
      a.end(); b.end(); channel.close(); await claim.release(); rmSync(dir, { recursive: true, force: true });
    }
  });
  test("a session open with no supplier refuses by name", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
    const workingHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID), writable: true, defaultWritable: false });
    composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(workingHandle, wikiSlotUri("daemon", "working")), writable: true });
    const dir = mkdtempSync(join(tmpdir(), "uds-no-door-"));
    const claim = await claimStore(dir, { holder: "vessel" });
    const channel = startUdsChannel({ standing: null, answers: answersFor(daemonHandle), claim, repo, placeVerb: () => { throw new Error("no verb should run"); } });
    const peer = await Peer.connect(claim.socketPath);
    try {
      expect(await peer.ask({ op: "session:open", requestId: "no-door", faceRef: "hint-a", hand: "seat" }))
        .toMatchObject({ kind: "session:refused", requestId: "no-door", refusal: "no-session-door" });
    } finally {
      peer.end(); channel.close(); await claim.release(); rmSync(dir, { recursive: true, force: true });
    }
  });

});
