/**
 * THE AI SEAT PROPOSES; THE OPERATOR'S HAND LIFTS. A session opened by the `seat` hand (a spirit: the MCP surface, an
 * agent) carries the `seat` profile, and the vessel refuses it every kahua entry that pins, lifts or withdraws, before the
 * entry runs and before any grant out of custody loads. A seat proposes and reads. The cryptographic split (a hand-only key
 * the AI cannot reach) stays owed to the operator; this gate refuses the declared hand.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage#/caps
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
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type SessionFace } from "@lararium/mesh/session-contract";
import { HAND_PROFILES } from "@lararium/mesh/session-contract";
import { KAHUA_OPERATOR_VERBS, PROMOTE_HAND_CODES, STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS } from "../src/store-door-verbs.js";
import { makeUdsSeat, serveUdsFront, type UdsSessionDoor } from "../src/uds-channel.js";
import { shoreHandCode, stampUnattendedIngest } from "../src/shore-verb.js";
import { claimStore } from "../src/owned-store.js";
import { answersFor, landAnswer } from "./answer-fixture.js";

import { fakeSigner } from "./fake-session-signer.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const KAHUA_ENTRIES = ["kahua-propose", "kahua-lift", "kahua-withdraw", "kahua-carry", "kahua-read",
  "promote-prepare", "promote-commit", "promote-drop", "promote-orphan", "promote-list", "kapae-raise", "kapae-lower", "kapae-flag",
  "lei-show", "lei-kui", "lei-unstring", "lei-restring",
  "rite-land", "rite-abandon"] as const;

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
  composite.addLayer({ bagId: wikiSlotUri("daemon", "personal"), store: new AutomergeDocStore(workingHandle, wikiSlotUri("daemon", "personal")), writable: true });
  const dir = mkdtempSync(join(tmpdir(), "uds-seat-"));
  const claim = await claimStore(dir, { holder: "vessel" });
  const door: UdsSessionDoor = { anchorNow: async () => ({ kind: "nexus", aid: "nexus-one.synthetic" }), open: async ({ faceRef, hand }) => ({ ok: true, supply: {
    face: face(faceRef.replace(/^hint-/, "")), ordinal: Math.max(0, "abc".indexOf(faceRef.slice(-1))), profile: HAND_PROFILES[hand], presenter: `verified-${faceRef}`,
    anchor: { kind: "nexus", aid: "nexus-one.synthetic" }, mint: async () => ({ ok: true, signer: fakeSigner() }) } }) };
  const placed: Array<{ verb: string; requestId: string; args?: unknown }> = [];
  const ran: Array<{ act: string; args: Record<string, unknown>; worn: unknown }> = [];
  const settled: Array<{ act: string; args: Record<string, unknown> }> = [];
  const sessionActs = { names: new Set([...KAHUA_ENTRIES]), settled: (act: string, args: Record<string, unknown>) => { settled.push({ act, args }); }, run: async (act: string, args: Record<string, unknown>, worn?: unknown) => {
    ran.push({ act, args, worn });
    return { verb: act, ran: true };
  } };
  const front = serveUdsFront({ claim });
  // The client runs in this process, so its peer reads `hand`; the suite says so, and needs no `ss` on the host.
  front.attach(makeUdsSeat({ peerKind: async () => "hand", standing: null, answers: answersFor(daemonHandle), claim, repo: { flush: (ids) => repo.flush(ids) }, sessions: door,
    switchActs: { write: async () => {} }, sessionVerbs: new Set([...KAHUA_ENTRIES]), handOnlyActs: STORE_DOOR_HAND_ONLY_ACTS, handOnlyCodes: STORE_DOOR_HAND_CODES, handOnlyOp: shoreHandCode, unattendedIngest: stampUnattendedIngest,
    socketVerbs: new Set([...KAHUA_ENTRIES]), sessionActs: sessionActs as never,
    placeVerb: (o) => {
      // The old route: the island runs the entry and its outcome body rests in the daemon document beside its requester.
      placed.push(o);
      const outcome = concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done", cause: "test-worker",
        batchMode: "best-effort", results: { summary: { ok: true, output: {} } } });
      landAnswer(daemonHandle, outcome);
    } }));
  const sock = createConnection(claim.socketPath);
  await new Promise<void>((resolve, reject) => { sock.once("connect", resolve); sock.once("error", reject); });
  const peer = new Peer(sock);
  cleanups.push(async () => { sock.end(); front.close(); await claim.release(); await repo.shutdown(); rmSync(dir, { recursive: true, force: true }); });
  /** Every record either daemon layer holds, as text: what a device the daemon document syncs to could read. */
  const synced = (): string[] => [daemonHandle, workingHandle].flatMap((h) =>
    Object.entries(h.doc()?.tiddlers ?? {}).map(([title, t]) => `${title} ${JSON.stringify(t)}`));
  const open = async (hint: string, hand: "cli" | "seat") => {
    const opened = await peer.ask({ op: "session:open", requestId: `open-${hint}-${hand}`, faceRef: hint, hand });
    return { ownerEpoch: opened["ownerEpoch"], sessionId: opened["sessionId"], generation: opened["generation"], faceRef: opened["faceRef"] };
  };
  /** A fresh connection that writes one-shot lines (a session's socket carries session frames alone). */
  const line = async (): Promise<Peer> => {
    const other = createConnection(claim.socketPath);
    await new Promise<void>((resolve, reject) => { other.once("connect", resolve); other.once("error", reject); });
    cleanups.push(() => { other.destroy(); });
    return new Peer(other);
  };
  return { peer, open, placed, ran, synced, settled, line };
}


test("RED: a seat session's kahua lift, withdraw and carry refuse beyond-profile and run nothing; CONTROL: the seat proposes and reads", async () => {
  const v = await stand();
  const env = await v.open("hint-a", "seat");
  for (const act of ["kahua-lift", "kahua-withdraw", "kahua-carry"]) {
    const reply = await v.peer.ask({ op: "session:act", ...env, requestId: `seat-${act}`, act, args: { title: "t", text: "x", taint: [] } });
    expect(reply).toMatchObject({ kind: "session:refused", refusal: "beyond-profile" });
  }
  expect(v.ran).toEqual([]);
  expect(await v.peer.ask({ op: "session:act", ...env, requestId: "seat-propose", act: "kahua-propose", args: { proposals: [] } }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "kahua-propose", ran: true } });
  expect(await v.peer.ask({ op: "session:act", ...env, requestId: "seat-read", act: "kahua-read", args: { action: "list" } }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "kahua-read", ran: true } });
  expect(v.ran.map((r) => r.act)).toEqual(["kahua-propose", "kahua-read"]);
});

test("CONTROL: the operator's hand (a cli session) runs the kahua lift entry", async () => {
  const v = await stand();
  const env = await v.open("hint-a", "cli");
  expect(await v.peer.ask({ op: "session:act", ...env, requestId: "cli-lift", act: "kahua-lift", args: { title: "t", text: "x", taint: [] } }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "kahua-lift", ran: true } });
  expect(KAHUA_OPERATOR_VERBS).toEqual(new Set(["kahua-lift", "kahua-withdraw", "kahua-carry"]));
});

test("RED: a seat session's promote commit, drop and orphan refuse `promote-needs-hand`, its kapae raise and lower refuse `kapae-needs-hand`, and nothing runs; CONTROL: the seat prepares, flags and reads, and the kahua entries keep `beyond-profile`", async () => {
  const v = await stand();
  const env = await v.open("hint-a", "seat");
  for (const act of ["promote-commit", "promote-drop", "promote-orphan"]) {
    expect(await v.peer.ask({ op: "session:act", ...env, requestId: `seat-${act}`, act, args: { digest: "d".repeat(64) } }), act)
      .toMatchObject({ kind: "session:refused", refusal: "promote-needs-hand" });
  }
  for (const act of ["kapae-raise", "kapae-lower"]) {
    expect(await v.peer.ask({ op: "session:act", ...env, requestId: `seat-${act}`, act, args: { digest: "d".repeat(64) } }), act)
      .toMatchObject({ kind: "session:refused", refusal: "kapae-needs-hand" });
  }
  expect(await v.peer.ask({ op: "session:act", ...env, requestId: "seat-lift", act: "kahua-lift", args: { title: "t", text: "x", taint: [] } }))
    .toMatchObject({ kind: "session:refused", refusal: "beyond-profile" });
  expect(v.ran).toEqual([]);
  for (const act of ["promote-prepare", "kapae-flag", "promote-list"]) {
    expect(await v.peer.ask({ op: "session:act", ...env, requestId: `seat-${act}`, act, args: { digest: "d".repeat(64), why: "x" } }), act)
      .toMatchObject({ kind: "session:act-result", answer: { verb: act, ran: true } });
  }
});

test("RED: a seat session's hand store lei entries refuse `lei-needs-hand` and run nothing; CONTROL: the seat reads lei-show, and the cli hand runs all four", async () => {
  const v = await stand();
  const seat = await v.open("hint-a", "seat");
  for (const act of ["lei-kui", "lei-unstring", "lei-restring"]) {
    expect(await v.peer.ask({ op: "session:act", ...seat, requestId: `seat-${act}`, act, args: { value: 1 } }), act)
      .toMatchObject({ kind: "session:refused", refusal: "lei-needs-hand" });
  }
  expect(v.ran).toEqual([]);
  expect(await v.peer.ask({ op: "session:act", ...seat, requestId: "seat-lei-show", act: "lei-show", args: {} }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "lei-show", ran: true } });
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  for (const act of ["lei-kui", "lei-unstring", "lei-restring", "lei-show"]) {
    expect(await w.peer.ask({ op: "session:act", ...cli, requestId: `cli-${act}`, act, args: { value: 1 } }), act)
      .toMatchObject({ kind: "session:act-result", answer: { verb: act, ran: true } });
  }
});

test("RED (the-lei-sets-down-a-begun-half): a seat session's rite abandon passes the socket and reaches the vessel, as its landing does (the lei, read in the vessel, decides it); CONTROL: the cli hand runs it the same way", async () => {
  const v = await stand();
  const seat = await v.open("hint-a", "seat");
  const tessera = { tessera: "c".repeat(64) };
  expect(await v.peer.ask({ op: "session:act", ...seat, requestId: "seat-rite-abandon", act: "rite-abandon", args: tessera }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "rite-abandon", ran: true } });
  expect(STORE_DOOR_HAND_CODES.has("rite-abandon")).toBe(false);
  expect(await v.peer.ask({ op: "session:act", ...seat, requestId: "seat-rite-land", act: "rite-land", args: { ...tessera, head: "a".repeat(40) } }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "rite-land", ran: true } });
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  expect(await w.peer.ask({ op: "session:act", ...cli, requestId: "cli-rite-abandon", act: "rite-abandon", args: tessera }))
    .toMatchObject({ kind: "session:act-result", answer: { verb: "rite-abandon", ran: true } });
});

test("CONTROL: the operator's hand (a cli session) runs the promote commit and the kapae raise", async () => {
  const v = await stand();
  const env = await v.open("hint-a", "cli");
  for (const act of ["promote-commit", "kapae-raise"]) {
    expect(await v.peer.ask({ op: "session:act", ...env, requestId: `cli-${act}`, act, args: { digest: "d".repeat(64) } }), act)
      .toMatchObject({ kind: "session:act-result", answer: { verb: act, ran: true } });
  }
  expect([...PROMOTE_HAND_CODES]).toEqual([["promote-commit", "promote-needs-hand"], ["promote-drop", "promote-needs-hand"], ["promote-orphan", "promote-needs-hand"], ["nexus-approve-open", "promote-needs-hand"], ["nexus-approve-sign", "promote-needs-hand"], ["kapae-raise", "kapae-needs-hand"], ["kapae-lower", "kapae-needs-hand"]]);
});

test("RED: the session act's `settled` hook fires once per RUN act, after its reply is written, with the very args `run` took; CONTROL: a refused act runs nothing and settles nothing", async () => {
  const v = await stand();
  const env = await v.open("hint-a", "cli");
  const reply = await v.peer.ask({ op: "session:act", ...env, requestId: "cli-settle", act: "kapae-raise", args: { digest: "d".repeat(64) } });
  expect(reply).toMatchObject({ kind: "session:act-result" });
  await new Promise((r) => setTimeout(r, 50));
  expect(v.settled.map((s) => s.act)).toEqual(["kapae-raise"]);
  expect(v.settled[0]!.args, "the same object `run` took").toBe(v.ran.find((r) => r.act === "kapae-raise")!.args);
  const seat = await v.open("hint-a", "seat");
  await v.peer.ask({ op: "session:act", ...seat, requestId: "seat-settle", act: "kapae-raise", args: { digest: "d".repeat(64) } });
  await new Promise((r) => setTimeout(r, 50));
  expect(v.settled.map((s) => s.act), "a refusal ran nothing, so nothing settles").toEqual(["kapae-raise"]);
});

test("RED: a seat session's `retire-wiki` call refuses `retire-needs-hand` and places nothing; CONTROL: a cli session's call places it", async () => {
  expect(STORE_DOOR_HAND_CODES.get("retire-wiki")).toBe("retire-needs-hand");
  expect(STORE_DOOR_HAND_ONLY_ACTS.has("retire-wiki")).toBe(true);
  const v = await stand();
  const seat = await v.open("hint-a", "seat");
  expect(await v.peer.ask({ op: "session:call", ...seat, requestId: "seat-retire", verb: "retire-wiki", args: { slug: "s" } }))
    .toMatchObject({ kind: "session:refused", refusal: "retire-needs-hand" });
  expect(v.placed).toEqual([]);
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  await w.peer.ask({ op: "session:call", ...cli, requestId: "cli-retire", verb: "retire-wiki", args: { slug: "s" } });
  expect(w.placed.map((p) => p.verb)).toEqual(["retire-wiki"]);
});

test("RED: a seat's `share-apply` and `share-set` refuse `share-needs-hand` at the socket, on a session call and a one-shot line, and place nothing; CONTROL: a cli session's call places it", async () => {
  for (const verb of ["share-apply", "share-set"]) {
    expect(STORE_DOOR_HAND_CODES.get(verb)).toBe("share-needs-hand");
    expect(STORE_DOOR_HAND_ONLY_ACTS.has(verb)).toBe(true);
  }
  const v = await stand();
  const seat = await v.open("hint-a", "seat");
  expect(await v.peer.ask({ op: "session:call", ...seat, requestId: "seat-share", verb: "share-apply", args: { faces: [] } }))
    .toMatchObject({ kind: "session:refused", refusal: "share-needs-hand" });
  const line = await (await v.line()).ask({ verb: "share-set", requestedBy: "seat-line", requestId: "seat-share-line", seat: "ai", args: { slug: "s", kind: "wiki", read: [], write: [] } });
  expect(JSON.stringify(line)).toContain("share-needs-hand");
  expect(v.placed).toEqual([]);
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  await w.peer.ask({ op: "session:call", ...cli, requestId: "cli-share", verb: "share-apply", args: { faces: [] } });
  expect(w.placed.map((p) => p.verb)).toEqual(["share-apply"]);
});

test("RED: a seat's `wiki-render-out` refuses `render-output-needs-hand` at the socket, on a session call and a one-shot line, and places nothing; CONTROL: a cli session's call places it", async () => {
  expect(STORE_DOOR_HAND_CODES.get("wiki-render-out")).toBe("render-output-needs-hand");
  const v = await stand();
  const seat = await v.open("hint-a", "seat");
  expect(await v.peer.ask({ op: "session:call", ...seat, requestId: "seat-render", verb: "wiki-render-out", args: { recipe: "notes", output: "workspace", filter: "[all[]]" } }))
    .toMatchObject({ kind: "session:refused", refusal: "render-output-needs-hand" });
  const line = await (await v.line()).ask({ verb: "wiki-render-out", requestedBy: "seat-line", requestId: "seat-render-line", seat: "ai", args: { recipe: "notes", output: "workspace", filter: "[all[]]" } });
  expect(JSON.stringify(line)).toContain("render-output-needs-hand");
  expect(v.placed).toEqual([]);
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  await w.peer.ask({ op: "session:call", ...cli, requestId: "cli-render", verb: "wiki-render-out", args: { recipe: "notes", output: "workspace", filter: "[all[]]" } });
  expect(w.placed.map((p) => p.verb)).toEqual(["wiki-render-out"]);
});

test("RED: a seat-marked one-shot line's shore restore and remove refuse `hand-act-only` and place nothing, on the shore verb and through wiki-act; a seat session's call refuses the same; CONTROL: the seat lists, and a cli session's remove places", async () => {
  const v = await stand();
  for (const op of ["restore", "remove"]) {
    for (const [verb, args] of [["shore", { op, uris: ["lar:///a.b.c/x"] }], ["wiki-act", { verb: "shore", args: { op, uris: ["lar:///a.b.c/x"] } }]] as const) {
      const reply = await (await v.line()).ask({ verb, requestedBy: "seat-line", requestId: `seat-${verb}-${op}`, seat: "ai", args });
      expect(JSON.stringify(reply), `${verb} ${op}`).toContain("hand-act-only");
    }
  }
  const env = await v.open("hint-a", "seat");
  expect(await v.peer.ask({ op: "session:call", ...env, requestId: "seat-call-remove", verb: "shore", args: { op: "remove", uris: ["lar:///a.b.c/x"] } }))
    .toMatchObject({ kind: "session:refused", refusal: "hand-act-only" });
  expect(v.placed).toEqual([]);
  await (await v.line()).ask({ verb: "shore", requestedBy: "seat-line", requestId: "seat-list", seat: "ai", args: { op: "list" } });
  expect(v.placed.map((p) => p.verb)).toEqual(["shore"]);
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  await w.peer.ask({ op: "session:call", ...cli, requestId: "cli-remove", verb: "shore", args: { op: "remove", uris: ["lar:///a.b.c/x"] } });
  expect(w.placed.map((p) => p.verb)).toEqual(["shore"]);
});

test("RED H1: an inner verb wrapped in an array never slips the gate: a seat's wiki-act naming `verb: [\"shore\"]` for remove or restore refuses on a one-shot line and on a session call, and places nothing", async () => {
  const v = await stand();
  for (const op of ["remove", "restore"]) {
    const args = { verb: ["shore"], args: { op, uris: ["lar:///a.b.c/x"] } };
    const reply = await (await v.line()).ask({ verb: "wiki-act", requestedBy: "seat-line", requestId: `seat-wrapped-${op}`, seat: "ai", args });
    expect(reply["status"], op).toBe("error");
    expect(JSON.stringify(reply), op).toMatch(/hand-act-only|routing-arg-malformed/);
  }
  const env = await v.open("hint-a", "seat");
  for (const op of ["remove", "restore"]) {
    expect(await v.peer.ask({ op: "session:call", ...env, requestId: `seat-call-wrapped-${op}`, verb: "wiki-act", args: { verb: ["shore"], args: { op, uris: ["lar:///a.b.c/x"] } } }), op)
      .toMatchObject({ kind: "session:refused" });
  }
  expect(v.placed).toEqual([]);
});

test("RED M2: an INGEST a seat sends places unattended, whatever it claims, on a one-shot line (direct and through wiki-act) and on a session call; CONTROL: a cli session's wave keeps its own claim", async () => {
  const v = await stand();
  const wave = { "to-bag": "lar:///ha.ka.ba/wikis/probe/working", carriers: [], unattended: false };
  await (await v.line()).ask({ verb: "INGEST", requestedBy: "seat-line", requestId: "seat-ingest", seat: "ai", args: wave });
  await (await v.line()).ask({ verb: "wiki-act", requestedBy: "seat-line", requestId: "seat-ingest-act", seat: "ai", args: { verb: "INGEST", args: wave } });
  const env = await v.open("hint-a", "seat");
  await v.peer.ask({ op: "session:call", ...env, requestId: "seat-call-ingest", verb: "wiki-act", args: { verb: "INGEST", args: wave } });
  const inner = (p: { verb: string; args?: unknown }) => (p.verb === "INGEST" ? p.args : (p.args as { args?: unknown }).args) as Record<string, unknown>;
  expect(v.placed.length).toBe(3);
  for (const p of v.placed) expect(inner(p)["unattended"], p.requestId).toBe(true);
  // CONTROL: a cli session's wave claims nothing (an attended claim reads malformed, `ingest-seat-unattended` U2) and stays so.
  const { unattended: _claim, ...plain } = wave;
  const w = await stand();
  const cli = await w.open("hint-a", "cli");
  await w.peer.ask({ op: "session:call", ...cli, requestId: "cli-ingest", verb: "wiki-act", args: { verb: "INGEST", args: plain } });
  expect(inner(w.placed[0]!)["unattended"]).toBeUndefined();
});

test("RED L3: a session opened with hand cli but marked by a seat (`seat: \"ai\"`) wears the seat's profile, as its one-shot line does: its shore remove refuses", async () => {
  const v = await stand();
  const opened = await v.peer.ask({ op: "session:open", requestId: "open-marked", faceRef: "hint-a", hand: "cli", seat: "ai" });
  const env = { ownerEpoch: opened["ownerEpoch"], sessionId: opened["sessionId"], generation: opened["generation"], faceRef: opened["faceRef"] };
  expect(await v.peer.ask({ op: "session:call", ...env, requestId: "marked-remove", verb: "shore", args: { op: "remove", uris: ["lar:///a.b.c/x"] } }))
    .toMatchObject({ kind: "session:refused", refusal: "hand-act-only" });
  expect(v.placed).toEqual([]);
});

test("RED H1b: case and nesting never slip the gate: a seat's `SHORE`/`Remove`, and a wiki-act nested in a wiki-act, refuse and place nothing", async () => {
  const v = await stand();
  const asks: Array<[string, Record<string, unknown>]> = [
    ["SHORE", { op: "remove", uris: ["lar:///a.b.c/x"] }],
    ["wiki-act", { verb: "Shore", args: { op: "Remove", uris: ["lar:///a.b.c/x"] } }],
    ["wiki-act", { verb: "wiki-act", args: { verb: "shore", args: { op: "remove", uris: ["lar:///a.b.c/x"] } } }],
  ];
  for (const [verb, args] of asks) {
    const reply = await (await v.line()).ask({ verb, requestedBy: "seat-line", requestId: `seat-${verb}-${JSON.stringify(args).length}`, seat: "ai", args });
    expect(reply["status"], JSON.stringify(args)).toBe("error");
  }
  expect(v.placed).toEqual([]);
});

