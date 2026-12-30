/**
 * K20: A FACE ENTRY'S ANSWER RIDES THE SOCKET ALONE. A session's face entry (`STORE_DOOR_FACE_VERBS`: `cabal-face`,
 * `cabal-vouch`, `edge-partial` and their kin) answers in the `session:act` shape: the door runs it as the face the
 * session wears (its ordinal and the presenter the door verified), the answer returns on this socket, and it leaves
 * no record: its receipt, held in the door's memory, names the act and the face, never an argument or the answer. So no
 * synced record pairs the face's atom with the per-Nexus key the entry answers. The `session:call` path, whose outcome body rests in the daemon
 * document beside its requester, refuses a face entry and places nothing.
 */
import { afterEach, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection, type Socket } from "node:net";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { concludeVerb } from "@lararium/mesh/verb-tiddler";
import { ANSWER_HOME_ID } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type SessionFace } from "@lararium/mesh/session-contract";
import { makeUdsSeat, serveUdsFront, type UdsSessionDoor } from "../src/uds-channel.js";
import { claimStore } from "../src/owned-store.js";
import { answersFor, landAnswer } from "./answer-fixture.js";

import { fakeSigner } from "./fake-session-signer.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

/** Where receipt facts rested before they burned: no title stands under it. */
const RECEIPT_TITLES = `${ANSWER_HOME_ID}/receipts/`;

const LEAF = "1eaf".repeat(16);                     // the per-Nexus key the entry answers
const REALM = "c1ab".repeat(16);

const face = (name: string): SessionFace => ({
  personaGroup: `group-${name}`, proofSubject: `proof-${name}`, admitRef: `admit-${name}`, causalRevision: `revision-${name}`,
  planes: { persona: `persona-${name}`, circles: `circles-${name}`, identities: `identities-${name}`, sessions: `sessions-${name}`, intents: `intents-${name}` },
});

class Peer {
  private buf = "";
  private readonly waiters: Array<(reply: Record<string, unknown>) => void> = [];
  constructor(readonly sock: Socket) {
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      this.buf += chunk;
      let nl: number;
      while ((nl = this.buf.indexOf("\n")) !== -1) {
        const reply = JSON.parse(this.buf.slice(0, nl)) as Record<string, unknown>;
        this.buf = this.buf.slice(nl + 1);
        this.waiters.shift()?.(reply);
      }
    });
  }
  ask(frame: Record<string, unknown>): Promise<Record<string, unknown>> {
    const reply = new Promise<Record<string, unknown>>((resolve) => this.waiters.push(resolve));
    this.sock.write(JSON.stringify(frame) + "\n");
    return reply;
  }
}

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const c of cleanups.splice(0).reverse()) await c(); });

async function stand() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const workingHandle = await repo.create<LarDoc>(emptyLarDoc());
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID), writable: true, defaultWritable: false });
  composite.addLayer({ bagId: wikiSlotUri("daemon", "working"), store: new AutomergeDocStore(workingHandle, wikiSlotUri("daemon", "working")), writable: true });
  const dir = mkdtempSync(join(tmpdir(), "uds-face-entry-"));
  const claim = await claimStore(dir, { holder: "vessel" });
  const door: UdsSessionDoor = { anchorNow: async () => ({ kind: "nexus", aid: "nexus-one.synthetic" }), open: async ({ faceRef }) => ({ ok: true, supply: {
    face: face(faceRef.replace(/^hint-/, "")), ordinal: Math.max(0, "abc".indexOf(faceRef.slice(-1))), profile: "seat", presenter: `verified-${faceRef}`,
    anchor: { kind: "nexus", aid: "nexus-one.synthetic" }, mint: async () => ({ ok: true, signer: fakeSigner() }) } }) };
  const placed: Array<{ verb: string; requestId: string }> = [];
  const ran: Array<{ act: string; args: Record<string, unknown>; worn: unknown }> = [];
  const sessionActs = { names: new Set(["cabal-face", "realm-bag"]), run: async (act: string, args: Record<string, unknown>, worn?: unknown) => {
    ran.push({ act, args, worn });
    return { verb: act, realm: args["realm"], nexusAid: "nexus-one.synthetic", face: LEAF };
  } };
  const front = serveUdsFront({ claim });
  front.attach(makeUdsSeat({ standing: null, answers: answersFor(daemonHandle), claim, repo: { flush: (ids) => repo.flush(ids) }, sessions: door,
    switchActs: { write: async () => {} }, sessionVerbs: new Set(["cabal-face"]),
    socketVerbs: new Set(["cabal-face", "realm-bag", "realm-bags", "realm-clock", "nexus-ways"]), sessionActs: sessionActs as never,
    placeVerb: (o) => {
      // The old route: the island runs the entry and its outcome body rests in the daemon document beside its requester.
      placed.push(o);
      const outcome = concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done", cause: "test-worker",
        batchMode: "best-effort", results: { summary: { ok: true, output: { face: LEAF } } } });
      landAnswer(daemonHandle, outcome);
    } }));
  const sock = createConnection(claim.socketPath);
  await new Promise<void>((resolve, reject) => { sock.once("connect", resolve); sock.once("error", reject); });
  const peer = new Peer(sock);
  cleanups.push(async () => { sock.end(); front.close(); await claim.release(); await repo.shutdown(); rmSync(dir, { recursive: true, force: true }); });
  /** Every record either daemon layer holds, as text: what a device the daemon document syncs to could read. */
  const synced = (): string[] => [daemonHandle, workingHandle].flatMap((h) =>
    Object.entries(h.doc()?.tiddlers ?? {}).map(([title, t]) => `${title} ${JSON.stringify(t)}`));
  const open = async (hint: string) => {
    const opened = await peer.ask({ op: "session:open", requestId: `open-${hint}`, faceRef: hint, hand: "cli" });
    return { ownerEpoch: opened["ownerEpoch"], sessionId: opened["sessionId"], generation: opened["generation"], faceRef: opened["faceRef"] };
  };
  return { peer, open, placed, ran, synced };
}

test("RED: a face entry on session:act runs as the session's face, its answer rides the socket alone, and no record rests; CONTROL: its receipt reads back naming the act and the face", async () => {
  const v = await stand();
  const env = await v.open("hint-b");
  const reply = await v.peer.ask({ op: "session:act", ...env, requestId: "face-1", act: "cabal-face", args: { realm: REALM } });
  expect(reply).toMatchObject({ kind: "session:act-result", requestId: "face-1", answer: { verb: "cabal-face", face: LEAF } });
  // The entry runs as the face the session wears: its ordinal, and the presenter the door verified.
  expect(v.ran).toEqual([{ act: "cabal-face", args: { realm: REALM, face: 1 }, worn: { ordinal: 1, presenter: "verified-hint-b" } }]);
  expect(v.placed).toEqual([]);
  // No record either layer holds carries the leaf or the realm the entry named.
  expect(v.synced().filter((r) => r.includes(LEAF) || r.includes(REALM))).toEqual([]);
  // No receipt title rests in either layer: the door's ask book holds the act's verdict for this life.
  expect(v.synced().filter((r) => r.startsWith(RECEIPT_TITLES))).toEqual([]);
  // CONTROL: the receipt reads back on the session, naming the act and the face.
  expect(await v.peer.ask({ op: "session:receipt", ...env, requestId: "face-1" }))
    .toMatchObject({ kind: "session:receipt", requestId: "face-1", receipt: { state: "done", action: "act:cabal-face", face: "proof-b" } });
});

test("RED: a face entry on session:call refuses answers-on-the-socket and places nothing; CONTROL: a place verb on session:call still places", async () => {
  const v = await stand();
  const env = await v.open("hint-b");
  expect(await v.peer.ask({ op: "session:call", ...env, requestId: "call-1", verb: "cabal-face", args: { realm: REALM } }))
    .toMatchObject({ kind: "session:refused", refusal: "answers-on-the-socket" });
  expect(v.placed).toEqual([]);
  expect(v.synced().filter((r) => r.includes(LEAF))).toEqual([]);
  await v.peer.ask({ op: "session:call", ...env, requestId: "call-2", verb: "load", args: {} });
  expect(v.placed.map((p) => p.verb)).toEqual(["load"]);
});

test("RED (Sol's batch-head read, HIGH): realm-bag, realm-bags and realm-clock on session:call refuse answers-on-the-socket and place nothing; CONTROL: realm-bag on session:act runs as the session's face", async () => {
  const v = await stand();
  const env = await v.open("hint-b");
  for (const verb of ["realm-bag", "realm-bags", "realm-clock", "nexus-ways"]) {
    expect(await v.peer.ask({ op: "session:call", ...env, requestId: `call-${verb}`, verb, args: { realm: REALM } }), verb)
      .toMatchObject({ kind: "session:refused", refusal: "answers-on-the-socket" });
  }
  expect(v.placed).toEqual([]);
  expect(await v.peer.ask({ op: "session:act", ...env, requestId: "act-bag", act: "realm-bag", args: { realm: REALM } }))
    .toMatchObject({ kind: "session:act-result" });
  expect(v.ran.at(-1)).toEqual({ act: "realm-bag", args: { realm: REALM, face: 1 }, worn: { ordinal: 1, presenter: "verified-hint-b" } });
});
