/**
 * The receipt capability: an island asks the vessel for a durability receipt over a document its own Repo keeps no
 * store for, and records a pointer to it only on the vessel's receipt. Each test hands the answer its own record.
 *
 *   D1  no `receipt` standing answers `issued: false` naming ReceiptCapabilityUnavailable, and the asker rejects.
 *                                                                            control: a standing capability issues
 *   D2  a capability that faults answers `issued: false` naming the fault.
 *   D3  the asker rejects when no answer arrives inside its own patience.    control: an answer resolves it
 *   D4  the asker ignores an answer for another request id.
 *   D6  an ask that reaches the vessel before the owning island's sync leg has stood waits on that leg, an unrelated
 *       peer's presence changing nothing, and never on a clock: the document rests when its bytes land.
 *   D7  once the leg stands, a document no peer carries reads unavailable and the ask rejects; a vessel that stands
 *       down ends a hold on a leg that never stands.
 *   D9  a document the island imports under a derived id the vessel already asked for and read unavailable still rests: the
 *       capability waits for the vessel's copy to hold the heads the island names, and the cached unavailable settles nothing.
 *       CONTROL: with no earlier ask the same ask rests.
 *   D10 the heads the island names ride the ask to the vessel's capability.
 *   D5  the vessel's own act rests the document in its store before it resolves: a second reader of the same
 *       directory finds the document's bytes the instant the act returns.   control: before the act, it finds none
 */
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Repo, type DocumentId } from "@automerge/automerge-repo";
import { attachMessageChannelSync, makeIslandRepo, replicaHeads } from "@lararium/mesh/island-repo-door";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { DurableNodeFSStorageAdapter } from "../src/durable-storage-adapter.js";
import { vesselHomeDirs } from "../src/vessel-homes.js"; // restingRepo rests by fate: a clear document lands in replica
import { restEvery, restingRepo } from "./resting-repo.js";
import { receiptInStore } from "@lararium/mesh/receipt-with-heads";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapabilityRecord } from "@lararium/mesh/capability-record";
import { answerReceipt, nodeWorkerHandle } from "../src/worker-handle.js";
import { vesselReceiptAsker } from "../src/sovereign-island-model.js";

/** A port pair in one process: what the island posts, the vessel answers through the record's receipt capability. */
function wired(opts: { answer?: boolean } = {}) {
  const island = new EventEmitter();
  const posted: unknown[] = [];
  const port = {
    postMessage: (msg: unknown) => {
      posted.push(msg);
      if (opts.answer === false) return;
      void answerReceipt(caps, msg as { requestId: string; documentIds: string[] }).then((reply) => island.emit("message", reply));
    },
    on: (ev: "message", fn: (m: unknown) => void) => { island.on(ev, fn); },
  };
  return { port, posted, island };
}

/** The record the vessel hands; each test starts from an empty one. */
let caps: CapabilityRecord = {};
beforeEach(() => { caps = {}; });

describe("the receipt capability", () => {
  test("D1 — no capability standing: the ask reads unissued and the asker rejects; a standing capability issues", async () => {
    const w = wired();
    await expect(vesselReceiptAsker(w.port)(["doc-a"])).rejects.toThrow(/did not acknowledge doc-a.*ReceiptCapabilityUnavailable/);
    const rested: string[][] = [];
    caps.receipt = async (ids) => { rested.push([...ids]); };
    expect(await answerReceipt(caps, { requestId: "proof", documentIds: ["doc-a", "doc-b"] }))
      .toMatchObject({ issued: true, proof: { documentIds: ["doc-a", "doc-b"] } });
    await expect(vesselReceiptAsker(w.port)(["doc-a", "doc-b"])).resolves.toBeUndefined();
    expect(rested).toEqual([["doc-a", "doc-b"], ["doc-a", "doc-b"]]);
  });

  test("D2 — a faulting capability answers unissued with its fault", async () => {
    caps.receipt = async () => { throw new Error("the store refused the save"); };
    const reply = await answerReceipt(caps, { requestId: "r1", documentIds: ["doc-a"] });
    expect(reply).toMatchObject({ type: "receipt:issued", requestId: "r1", issued: false, why: "the store refused the save" });
    await expect(vesselReceiptAsker(wired().port)(["doc-a"])).rejects.toThrow(/the store refused the save/);
  });

  test("D3 — the vessel's answer resolves the ask", async () => {
    caps.receipt = async () => {};
    await expect(vesselReceiptAsker(wired().port)(["doc-a"])).resolves.toBeUndefined();
  });

  test("D4 — an answer under another request id settles nothing; its own unissued answer rejects (control)", async () => {
    const w = wired({ answer: false });
    let settled = false;
    const asking = vesselReceiptAsker(w.port)(["doc-a"]).finally(() => { settled = true; });
    asking.catch(() => {});
    w.island.emit("message", { type: "receipt:issued", requestId: "someone-else", issued: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false);
    w.island.emit("message", { type: "receipt:issued", requestId: (w.posted.at(-1) as { requestId?: string } | undefined)?.requestId, issued: false, why: "unissued" });
    await expect(asking).rejects.toThrow(/unissued/);
  });

  test("D5 — the capability's act returns only after the store holds the document", async () => {
    const dir = mkdtempSync(join(tmpdir(), "receipt-"));
    try {
      // A long save debounce: nothing reaches the store on its own inside this test, only through the act.
      const repo = restingRepo(dir, { saveDebounceRate: 60_000 });
      const handle = repo.create<LarDoc>(emptyLarDoc());
      const stored = async (): Promise<number> => (await new DurableNodeFSStorageAdapter(vesselHomeDirs(dir).replica).loadRange([handle.documentId])).length;
      expect(await stored(), "CONTROL: the store holds nothing of the document before the act").toBe(0);
      await receiptInStore(repo, [handle.documentId as DocumentId]);
      expect(await stored(), "the document rests in the store when the act returns").toBeGreaterThan(0);
    } finally {
      await restEvery();
      rmSync(dir, { recursive: true, force: true });
    }
  });
  test("D6 — an ask that outruns the island's sync leg waits for that leg, an unrelated peer standing or not, then rests the document", async () => {
    const dir = mkdtempSync(join(tmpdir(), "receipt-"));
    try {
      const vessel = restingRepo(dir, { saveDebounceRate: 60_000 });
      const owner = new MessageChannel();
      const island = makeIslandRepo({ syncPort: owner.port2 as unknown as MessagePort });
      const handle = island.create<LarDoc>(emptyLarDoc());
      // Another island's leg stands already: a peer is present, and it is not the owner of the document.
      const other = new MessageChannel();
      const otherIsland = makeIslandRepo({ syncPort: other.port2 as unknown as MessagePort });
      attachMessageChannelSync(vessel, other.port1 as unknown as MessagePort);
      await new Promise<void>((resolve) => { if (vessel.peers.length > 0) resolve(); else vessel.networkSubsystem.once("peer", () => resolve()); });
      // The ask posts on a faster road than the owner's sync handshake: the owner's leg has not met the vessel yet.
      let legStands!: () => void;
      const ready = new Promise<void>((resolve) => { legStands = resolve; });
      const onClose = (): (() => void) => () => {};
      let outcome: "pending" | "rested" | { fault: string } = "pending";
      const asking = receiptInStore(vessel, [handle.documentId as DocumentId], { ready, onClose }).then(
        () => { outcome = "rested"; },
        (e: unknown) => { outcome = { fault: e instanceof Error ? e.message : String(e) }; },
      );
      for (let turn = 0; turn < 20; turn++) await new Promise<void>((r) => setImmediate(r));
      expect(outcome, "until the owner's leg stands the ask holds: it neither rests nor reads the document unavailable").toBe("pending");
      attachMessageChannelSync(vessel, owner.port1 as unknown as MessagePort, () => legStands());
      await asking;
      expect(outcome).toBe("rested");
      expect((await new DurableNodeFSStorageAdapter(vesselHomeDirs(dir).replica).loadRange([handle.documentId])).length).toBeGreaterThan(0);
      await island.shutdown(); await otherIsland.shutdown();
      for (const c of [owner, other]) { c.port1.close(); c.port2.close(); }
    } finally {
      await restEvery();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("D7 — once the leg stands a document no peer carries reads unavailable and the ask rejects; a vessel that stands down ends a hold on a leg that never stands", async () => {
    const dir = mkdtempSync(join(tmpdir(), "receipt-"));
    try {
      const vessel = restingRepo(dir, { saveDebounceRate: 60_000 });
      const channel = new MessageChannel();
      const island = makeIslandRepo({ syncPort: channel.port2 as unknown as MessagePort });
      let legStands!: () => void;
      const ready = new Promise<void>((resolve) => { legStands = resolve; });
      attachMessageChannelSync(vessel, channel.port1 as unknown as MessagePort, () => legStands());
      const never = new Promise<void>(() => {});
      const absent = island.create<LarDoc>(emptyLarDoc()).documentId;
      await island.delete(absent);   // the island no longer carries it, and no peer carries it
      await expect(receiptInStore(vessel, [absent], { ready, onClose: () => () => {} })).rejects.toThrow(/is unavailable/);
      await island.shutdown();
      channel.port1.close(); channel.port2.close();
      const closers = new Set<() => void>();
      const holding = receiptInStore(vessel, [absent], { ready: never, onClose: (fn) => { closers.add(fn); return () => { closers.delete(fn); }; } });
      for (let turn = 0; turn < 20; turn++) await new Promise<void>((r) => setImmediate(r));
      for (const close of [...closers]) close();
      await expect(holding).rejects.toThrow(/stood down before the island's sync leg stood/);
    } finally {
      await restEvery();
      rmSync(dir, { recursive: true, force: true });
    }
  });
  test("D8 — a receipt that completes leaves no reaction on the capability's teardown", async () => {
    const dir = mkdtempSync(join(tmpdir(), "receipt-"));
    try {
      const repo = restingRepo(dir, { saveDebounceRate: 60_000 });
      const handle = repo.create<LarDoc>(emptyLarDoc());
      const closers = new Set<() => void>();
      const onClose = (fn: () => void): (() => void) => { closers.add(fn); return () => { closers.delete(fn); }; };
      for (let call = 0; call < 25; call++) await receiptInStore(repo, [handle.documentId as DocumentId], { ready: Promise.resolve(), onClose });
      expect(closers.size, "25 completed rests hold no teardown subscription").toBe(0);
    } finally {
      await restEvery();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  for (const earlierAsk of [true, false]) {
    test(`D9 — ${earlierAsk ? "an earlier unavailable read of the derived id settles nothing" : "CONTROL: no earlier ask"}; the capability waits on the heads the island names`, async () => {
      const dir = mkdtempSync(join(tmpdir(), "receipt-"));
      try {
        const vessel = restingRepo(dir, { saveDebounceRate: 60_000 });
        const channel = new MessageChannel();
        const island = makeIslandRepo({ syncPort: channel.port2 as unknown as MessagePort });
        let peerId = "";
        const ready = new Promise<void>((resolve) => {
          attachMessageChannelSync(vessel, channel.port1 as unknown as MessagePort, (id) => { peerId = id; resolve(); });
        });
        await ready;
        const bytes = (await import("@automerge/automerge")).save((await import("@automerge/automerge")).from({ tiddlers: {} }));
        const derived = (await import("@automerge/automerge-repo")).generateAutomergeUrl();
        const id = derived.slice("automerge:".length);
        if (earlierAsk) {
          // The vessel asked for the derived id before the island held it: the query settles unavailable and stays cached.
          await expect(vessel.find(derived)).rejects.toThrow(/is unavailable/);
        }
        const handle = island.import<LarDoc>(bytes, { docId: id as never });
        await handle.whenReady();
        const heads = { [id]: replicaHeads(handle) };
        const onClose = (): (() => void) => () => {};
        await receiptInStore(vessel, [id as DocumentId], { ready: Promise.resolve(peerId), onClose }, heads);
        expect((await new DurableNodeFSStorageAdapter(vesselHomeDirs(dir).replica).loadRange([id as DocumentId])).length).toBeGreaterThan(0);
        await island.shutdown();
        channel.port1.close(); channel.port2.close();
      } finally {
        await restEvery();
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }

  test("D10 — the heads the island names reach the vessel's capability on the wire", async () => {
    const seen: unknown[] = [];
    caps.receipt = async (ids, heads) => { seen.push([...ids], heads); };
    await vesselReceiptAsker(wired().port)(["doc-a"], undefined, { "doc-a": ["h1", "h2"] });
    expect(seen).toEqual([["doc-a"], { "doc-a": ["h1", "h2"] }]);
  });
});

describe("the node daemon door's settlement round", () => {
  function fakeDaemon() {
    const emitter = new EventEmitter();
    const said: Array<Record<string, unknown>> = [];
    const worker = Object.assign(emitter, {
      postMessage: (msg: unknown) => { said.push(msg as Record<string, unknown>); },
      terminate: async () => 0,
    }) as unknown as Parameters<typeof nodeWorkerHandle>[0];
    return { worker, said, send: (msg: unknown) => { emitter.emit("message", msg); } };
  }
  const turns = async (): Promise<void> => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

  test("F5: an asks-done carrying any other key closes nothing; the bare word closes once the answers posted — CONTROL: the receipt answers before asks-done", async () => {
    let issue!: () => void;
    const d = fakeDaemon();
    nodeWorkerHandle(d.worker, { island: "daemon", caps: { receipt: () => new Promise<void>((resolve) => { issue = resolve; }) } });
    d.send({ type: "receipt:request", requestId: "q1", documentIds: ["doc-a"] });
    d.send({ type: "receipt:asks-done", stray: true });
    issue();
    await turns();
    expect(d.said.map((m) => m.type), "control: the answer leaves; the stray asks-done closes nothing").toEqual(["receipt:issued"]);
    d.send({ type: "receipt:asks-done" });
    await turns();
    expect(d.said.map((m) => m.type)).toEqual(["receipt:issued", "receipt:close"]);
  });
});
