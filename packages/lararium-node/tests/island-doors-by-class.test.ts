/**
 * The vessel's capabilities, by the class of island that asks: an island reaches only the capabilities its class owns,
 * and only through the record its vessel handed it at construction.
 *
 *   D1  NO CUSTODY WRITE DOOR STANDS: custody follows the keys, so no island hands its vessel bytes to seal. A
 *       `custody:write` from a daemon, wiki or session island reaches no record member and draws no answer.
 *   D3  a wiki island's `cas:want` reaches its record's `cas` (a wiki reads the blobs its own tiddlers name).
 *                                                 control: with no `cas` standing it reads a miss
 *   D4  a SESSION island reaches none of the capabilities: each ask it posts answers refused by name.
 *                                                 control: the same asks on a daemon island each draw one
 *   D7  two vessels in ONE process keep separate capabilities: each daemon island answers through its OWN record,
 *       and a record the second vessel stands never overwrites the first's (the global setter this record replaced).
 */
import { EventEmitter } from "node:events";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test, vi, afterEach } from "vitest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { type CapabilityRecord } from "@lararium/mesh/capability-record";
import { nodeWorkerHandle } from "../src/worker-handle.js";
import { layReplicaEntriesFs } from "../src/node-cas.js";

/** The worker type the handle wraps, read off the handle itself: this suite stands no thread, only an emitter. */
type Worker = Parameters<typeof nodeWorkerHandle>[0];

/** A stand-in worker: an emitter whose `postMessage` collects what the vessel answers. */
function island(): { worker: Worker; said: Array<Record<string, unknown>>; ask(msg: unknown): Promise<void> } {
  const emitter = new EventEmitter();
  const said: Array<Record<string, unknown>> = [];
  const worker = Object.assign(emitter, {
    postMessage: (m: unknown) => { said.push(m as Record<string, unknown>); },
    terminate: async () => 0,
  }) as unknown as Worker;
  return {
    worker, said,
    async ask(msg) { emitter.emit("message", msg); await new Promise((r) => setTimeout(r, 10)); },
  };
}

const custodyAsk = (requestId: string) => ({ type: "custody:write", requestId, carrier: "veil", bytes: new Uint8Array([7, 7, 7]), face: "group-of-the-exporting-face" });
const dyadAsk = (requestId: string) => ({ type: "dyad:ask", requestId, fleetRoot: "fleet", deviceKey: "device" });
const casAsk = (requestId: string) => ({ type: "cas:want", requestId, cid: "sha256:" + "ab".repeat(32) });

afterEach(() => { vi.restoreAllMocks(); });

describe("the vessel's doors answer by island class", () => {
  test("D1 — no custody write door stands: an island of any class that posts `custody:write` reaches nothing and hears nothing", async () => {
    const reached: string[] = [];
    const caps = { custodyWrite: async () => { reached.push("custody"); } } as unknown as CapabilityRecord;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const kind of ["daemon", "wiki", "session"] as const) {
      const one = island();
      nodeWorkerHandle(one.worker, { island: kind, caps });
      await one.ask(custodyAsk(`${kind}-1`));
      expect(one.said, kind).toEqual([]);
    }
    expect(reached).toEqual([]);
  });

  test("D3 — a wiki island's fetch reaches its record's cas", async () => {
    const caps: CapabilityRecord = {};
    const wiki = island();
    nodeWorkerHandle(wiki.worker, { island: "wiki", caps });
    await wiki.ask(casAsk("miss"));
    expect(wiki.said.map((m) => [m["type"], m["requestId"], m["bytes"]])).toEqual([["cas:block", "miss", null]]);   // control: no door, a miss
    const wanted: string[] = [];
    caps.cas = async (cid) => { wanted.push(cid); return new Uint8Array([1]); };   // the vessel stands it late, on the record the island holds
    await wiki.ask(casAsk("hit"));
    expect(wanted).toHaveLength(1);
    expect(wiki.said[1]).toMatchObject({ type: "cas:block", requestId: "hit", bytes: new Uint8Array([1]) });
  });

  test("D3b — bodies an island asked for and missed reach the store: the island hears one word, and a body nobody missed says nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lar-arrived-"));
    try {
      const body = (word: string) => { const bytes = new TextEncoder().encode(word); return { cid: sha256HexBytesSync(bytes), bytes }; };
      const one = body("one"), two = body("two"), wiki = island();
      nodeWorkerHandle(wiki.worker, { island: "wiki", caps: { cas: async () => null } });
      for (const { cid } of [one, two]) await wiki.ask({ type: "cas:want", requestId: cid, cid });
      const said = () => wiki.said.filter((m) => m["type"] === "cas:arrived").length;
      layReplicaEntriesFs([body("three")], dir);
      expect(said()).toBe(0);
      layReplicaEntriesFs([one, two], dir);
      expect(said()).toBe(1);
      layReplicaEntriesFs([one, two], dir);
      expect(said()).toBe(1);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("D4 — a session island reaches none of the capabilities, and every ask it posts answers refused by name (F3: none waits on silence)", async () => {
    const reached: string[] = [];
    const caps: CapabilityRecord = {
      cas: async () => { reached.push("cas"); return null; },
      dyad: () => { reached.push("dyad"); return "clear"; },
    };

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const session = island();
    nodeWorkerHandle(session.worker, { island: "session", caps });
    for (const ask of [casAsk("s3"), dyadAsk("s4"), { type: "session:sign", requestId: "s5", op: "sign", ask: "a", verb: "v", payload: new Uint8Array([1]) }]) await session.ask(ask);
    expect(reached).toEqual([]);
    // RED: before F3 a session island drew no answer, so its portTransit `cas:want` on a local miss waited forever.
    expect(session.said.find((m) => m["requestId"] === "s3")).toEqual({ type: "cas:block", requestId: "s3", bytes: null });
    expect(session.said.find((m) => m["requestId"] === "s4")).toMatchObject({ type: "dyad:read", standing: "aside" });
    expect(session.said.find((m) => m["requestId"] === "s5")).toMatchObject({ type: "session:signed", refusal: "signer-unavailable" });
    expect(warn.mock.calls.some(([line]) => /CasRefused: a session island asked for the cas capability/.test(String(line)))).toBe(true);

    const daemon = island();
    nodeWorkerHandle(daemon.worker, { island: "daemon", caps });
    for (const ask of [casAsk("d3"), dyadAsk("d4")]) await daemon.ask(ask);
    expect(reached.sort()).toEqual(["cas", "dyad"]);
    expect(daemon.said).toHaveLength(2);
  });

  test("D7 — two vessels in one process keep separate capabilities", async () => {
    const capsA: CapabilityRecord = { cas: async () => new Uint8Array([1]), dyad: () => "clear" };
    const capsB: CapabilityRecord = { cas: async () => new Uint8Array([2]), dyad: () => "owing" };
    const a = island();
    const b = island();
    nodeWorkerHandle(a.worker, { island: "daemon", caps: capsA });
    nodeWorkerHandle(b.worker, { island: "daemon", caps: capsB });   // vessel B stands AFTER vessel A: it overwrites nothing of A's
    await a.ask(casAsk("a2"));
    await b.ask(casAsk("b2"));
    expect(a.said.find((m) => m["requestId"] === "a2")).toMatchObject({ bytes: new Uint8Array([1]) });
    expect(b.said.find((m) => m["requestId"] === "b2")).toMatchObject({ bytes: new Uint8Array([2]) });
    await a.ask(dyadAsk("a5")); await b.ask(dyadAsk("b5"));
    expect(a.said.find((m) => m["requestId"] === "a5")).toMatchObject({ standing: "clear" });
    expect(b.said.find((m) => m["requestId"] === "b5")).toMatchObject({ standing: "owing" });
    // control: dropping vessel A's capability leaves vessel B's standing
    capsA.cas = undefined;
    await a.ask(casAsk("a3")); await b.ask(casAsk("b3"));
    expect(a.said.find((m) => m["requestId"] === "a3")).toMatchObject({ bytes: null });
    expect(b.said.find((m) => m["requestId"] === "b3")).toMatchObject({ bytes: new Uint8Array([2]) });
  });

  test("D5 — one daemon-class spawn in the tree, in the daemon VM's opener; the pool spawns wiki and session alone", () => {
    const src = join(__dirname, "..", "src");
    const code = (file: string): string => readFileSync(join(src, file), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/\/\/.*$/, "")).join("\n");
    const calls = (name: string): string[] => readdirSync(src).filter((f) => f.endsWith(".ts") && f !== "worker-handle.ts")
      .flatMap((f) => (code(f).match(new RegExp(`\\b${name}\\s*\\(`, "g")) ?? []).map(() => f));
    expect(calls("nodeSpawnDaemonWorker")).toEqual(["open-daemon-vm.ts"]);
    expect(calls("nodeSpawnWikiWorker")).toEqual(["vessel-island-pool.ts"]);       // control: the scanner sees a spawn
    expect(calls("nodeSpawnSessionWorker")).toEqual(["vessel-island-pool.ts"]);
    expect(calls("nodeWorkerHandle")).toEqual([]);                                 // no file wraps a worker under a class of its own choosing
  });

});
