/**
 * heads-rest-wiring — the base pins what sealed, through the production wiring end to end: an island thread's own heads door
 * (`islandHeadsAsker`, over `parentPort`), the worker handle's answer (`attachHeadsAsk`, through `nodeWorkerHandle`), and the
 * vessel's reading off a real Repo's handle table (`repoHeadsRestAt`), keyed as an `AutomergeDocStore` names its document.
 * A document id the two sides spell apart would read `waiting` forever and fail closed in silence; this reads it whole.
 *
 * The island runs the BUILT module (`dist/src/heads-rest.js`), as a vessel's island thread runs it.
 *
 *   W1  an island asks its vessel for heads its Repo holds and its sealed rest keeps none waiting: `rested`; heads it lacks: `waiting`
 *   W2  the vessel's save-book word (`rest:rested`) reaches the island thread's listeners
 *   W3  a vessel whose record stands no `restsAt` answers `unread`, never `rested`
 *   W4  RED: heads of a document its island rests itself read `rested` off the vessel's own count of the saves it took, with
 *       no copy opened on the vessel; a write the disk refused reads `unread`; a save waiting in memory reads `waiting`
 *   W5  RED: a call's touched document its island rests answers settled once the store took it, and owed by name where the
 *       disk refused the write
 */
import { Worker } from "node:worker_threads";
import { afterEach, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import * as A from "@automerge/automerge";
import type { CapabilityRecord } from "@lararium/mesh/capability-record";
import { nodeWorkerHandle } from "../src/worker-handle.js";
import { repoHeadsRestAt } from "../src/heads-rest.js";
import { awaitCallHeads } from "../src/call-heads.js";
import { attachMessageChannelSync, makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { seatRestDoor } from "@lararium/mesh/rest-door";

const BUILT = new URL("../dist/src/heads-rest.js", import.meta.url).href;

/** An island thread that asks once per `ask` message it hears, and reports each reading and each rested word it hears. */
const ISLAND = `
const { parentPort } = require("node:worker_threads");
import(${JSON.stringify(BUILT)}).then(({ islandHeadsAsker }) => {
  const heads = islandHeadsAsker();
  heads.rested((documentId) => parentPort.postMessage({ type: "test:rested", documentId }));
  parentPort.on("message", (m) => {
    if (m && m.type === "test:ask") heads.rests(m.documentId, m.heads).then((reading) => parentPort.postMessage({ type: "test:reading", id: m.id, reading }));
  });
  parentPort.postMessage({ type: "test:ready" });
});
`;

const workers: Array<{ terminate(): void }> = [];
afterEach(() => { for (const w of workers.splice(0)) w.terminate(); });

async function standIsland(caps: CapabilityRecord) {
  const handle = nodeWorkerHandle(new Worker(ISLAND, { eval: true }), { island: "wiki", caps });
  workers.push(handle);
  const heard: Array<Record<string, unknown>> = [];
  const waiters: Array<() => void> = [];
  handle.listen((raw) => { const m = raw as Record<string, unknown>; if (typeof m?.type === "string" && m.type.startsWith("test:")) { heard.push(m); for (const w of waiters.splice(0)) w(); } });
  const next = (pick: (m: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> => new Promise((resolve) => {
    const look = (): void => { const hit = heard.find(pick); if (hit) { heard.splice(heard.indexOf(hit), 1); resolve(hit); } else waiters.push(look); };
    look();
  });
  await next((m) => m.type === "test:ready");
  let seq = 0;
  const ask = async (documentId: string, heads: readonly string[]): Promise<unknown> => {
    const id = ++seq;
    handle.post({ type: "test:ask", id, documentId, heads: [...heads] });
    return (await next((m) => m.type === "test:reading" && m.id === id)).reading;
  };
  return { handle, ask, next };
}

test("W1 an island asks through the production door and reads the vessel's Repo by the document id a store names", async () => {
  const repo = new Repo({ network: [] });
  const doc = repo.create<{ note?: string }>();
  doc.change((d) => { d.note = "a heron stands"; });
  const heads = A.getHeads(doc.doc()!);
  const waiting = new Map<string, number>();
  const island = await standIsland({ restsAt: repoHeadsRestAt(repo as never, (id) => waiting.get(id) ?? 0) });
  // The id an AutomergeDocStore names (`handle.documentId`) reaches the vessel's handle table whole.
  expect(await island.ask(doc.documentId, heads)).toBe("rested");
  expect(await island.ask(doc.documentId, ["0".repeat(64)])).toBe("waiting");
  waiting.set(doc.documentId, 1);
  expect(await island.ask(doc.documentId, heads)).toBe("waiting");
  await repo.shutdown();
}, 20_000);

test("W2 the vessel's save-book word reaches the island thread's listeners", async () => {
  const listeners = new Set<(documentId: string) => void>();
  const island = await standIsland({ rested: (l) => { listeners.add(l); return () => listeners.delete(l); } });
  for (const l of listeners) l("doc-rested");
  expect(await island.next((m) => m.type === "test:rested")).toEqual({ type: "test:rested", documentId: "doc-rested" });
}, 20_000);

test("W3 a vessel whose record stands no restsAt answers unread, never rested", async () => {
  const island = await standIsland({});
  expect(await island.ask("doc-any", ["h1"])).toBe("unread");
}, 20_000);

/** A store in memory that refuses each save while `failing` names a fault. */
class PlantedStore {
  readonly chunks = new Map<string, Uint8Array>();
  failing: string | null = null;
  async load(key: string[]): Promise<Uint8Array | undefined> { return this.chunks.get(key.join("/")); }
  async save(key: string[], data: Uint8Array): Promise<void> { if (this.failing !== null) throw new Error(this.failing); this.chunks.set(key.join("/"), data); }
  async remove(key: string[]): Promise<void> { this.chunks.delete(key.join("/")); }
  async loadRange(prefix: string[]): Promise<Array<{ key: string[]; data: Uint8Array }>> {
    const lead = `${prefix.join("/")}/`;
    return [...this.chunks].filter(([k]) => k.startsWith(lead)).map(([k, data]) => ({ key: k.split("/"), data }));
  }
  async removeRange(prefix: string[]): Promise<void> { const lead = `${prefix.join("/")}/`; for (const k of [...this.chunks.keys()]) if (k.startsWith(lead)) this.chunks.delete(k); }
}

/** A vessel Repo that seats the rest door, and one island Repo that rests its own documents through it. */
async function doorPair() {
  const store = new PlantedStore();
  const vessel = new Repo({ storage: store as never, network: [] });
  seatRestDoor(vessel, store as never);
  const channel = new MessageChannel();
  const detach = attachMessageChannelSync(vessel, channel.port1);
  const island = makeIslandRepo({ syncPort: channel.port2, restDoor: true });
  while (!(island.peers.length === 1 && vessel.peers.includes(island.peerId))) await new Promise((resolve) => setImmediate(resolve));
  const close = async (): Promise<void> => { detach(); channel.port1.close(); channel.port2.close(); };
  return { store, vessel, island, close };
}

test("W4 RED: heads of a document its island rests read off the vessel's own count, with no copy opened on the vessel", async () => {
  const { store, vessel, island, close } = await doorPair();
  const waiting = new Map<string, number>();
  const restsAt = repoHeadsRestAt(vessel as never, (id) => waiting.get(id) ?? 0);
  const doc = island.create<{ note?: string }>();
  // No flush follows: the island's engine alone holds this edit when the vessel reads.
  doc.change((d) => { d.note = "a heron stands"; });
  expect(await restsAt(doc.documentId, A.getHeads(doc.doc()!))).toBe("rested");
  expect([...store.chunks.keys()].some((k) => k.startsWith(doc.documentId)), "the read ran ahead of the island's save").toBe(true);
  expect(vessel.handles[doc.documentId], "the vessel opened the island's document").toBeUndefined();

  waiting.set(doc.documentId, 1);
  expect(await restsAt(doc.documentId, A.getHeads(doc.doc()!))).toBe("waiting");
  waiting.delete(doc.documentId);

  store.failing = "EIO: the disk refused the write";
  doc.change((d) => { d.note = "the heron lifts"; });
  expect(await restsAt(doc.documentId, A.getHeads(doc.doc()!))).toBe("unread");
  store.failing = null;
  expect(await restsAt(doc.documentId, A.getHeads(doc.doc()!))).toBe("rested");
  expect(vessel.handles[doc.documentId]).toBeUndefined();
  // Heads no island's copy holds read unread; so do heads whose island went, though its earlier saves landed.
  expect(await restsAt(doc.documentId, ["0".repeat(64)])).toBe("unread");
  const rested = A.getHeads(doc.doc()!);
  await close();
  while (vessel.peers.includes(island.peerId)) await new Promise((resolve) => setImmediate(resolve));
  expect(await restsAt(doc.documentId, rested)).toBe("unread");
}, 20_000);

test("W5 RED: a call's touched document its island rests settles on the store's answer, and reads owed where the disk refused", async () => {
  const { store, vessel, island, close } = await doorPair();
  const doc = island.create<{ note?: string }>();
  doc.change((d) => { d.note = "written by the call"; });
  expect(await awaitCallHeads(vessel as never, { [doc.documentId]: A.getHeads(doc.doc()!) })).toEqual([]);
  expect(vessel.handles[doc.documentId]).toBeUndefined();

  store.failing = "ENOSPC: no space left";
  doc.change((d) => { d.note = "written while the disk stood full"; });
  expect(await awaitCallHeads(vessel as never, { [doc.documentId]: A.getHeads(doc.doc()!) })).toEqual([doc.documentId]);
  store.failing = null;
  // Heads no living island's copy holds answer owed.
  expect(await awaitCallHeads(vessel as never, { [doc.documentId]: ["0".repeat(64)] })).toEqual([doc.documentId]);
  // A document nobody rests and the vessel never held answers owed by name.
  expect(await awaitCallHeads(vessel as never, { "doc-nobody-holds": ["0".repeat(64)] })).toEqual(["doc-nobody-holds"]);
  await close();
}, 20_000);
