/**
 * seed-from-rest — A STORE-LESS ISLAND SEEDS EACH DOCUMENT FROM THE VESSEL'S REST, AS BYTES, BEFORE IT JOINS SYNC.
 *
 * A real Automerge document rests in the vessel's store; a real MessageChannel stands in for the crossing a node
 * worker_thread and a browser Worker each hold. The island asks, the vessel moves the stored chunks across with a transfer
 * list, the island imports them, and sync then carries only what differs.
 *
 *   C1  CONTROL: an island that keeps a store (so it takes no seed) pulls the document whole: sync traffic reaches its size.
 *   S1  the seeded island reaches the vessel's heads with sync traffic far below the document's size.
 *   S2  sync stays the truth path after a seed: a change on either side reaches the other.
 *   S3  a peer the vessel's share verdict refuses takes no seed bytes.
 *   T1  the seed's bytes cross by transfer: the vessel's buffer reads detached (byteLength 0) after the post.
 *   S6  an island that joined long before it asked (the vessel's share asks an island first) still takes the saved bytes; both
 *       sides' later changes and later documents cross.
 *   S4  a change the vessel holds in memory past its last stored chunk reaches the seeded island through sync.
 *   B1  the seed names its load bill: the operations and changes the imported history holds, and how far the import raised
 *       the engine's memory where an armed meter publishes it (null where none does).
 *   B2  the boot meter hears a Repo's store load: a load at or past the heavy line, or one that raises the engine's high
 *       water, reaches the display with its operations; a light load inside the high water stays quiet.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import type { AutomergeUrl, Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";
import { getHeads } from "@automerge/automerge";
import { attachMessageChannelSync, islandAsksFirst, makeIslandRepo, seedBeforeFind, publishEngineBytes, watchDocumentLoads, type DocumentLoadReading, type SeedReport } from "../src/island-repo.js";
import { shareConfigOf, type AsksFirstFn } from "../src/federation-gate.js";

class MemoryStorage implements StorageAdapterInterface {
  readonly data = new Map<string, Uint8Array>();
  async load(key: StorageKey) { return this.data.get(key.join("\u0000")); }
  async save(key: StorageKey, bytes: Uint8Array) { this.data.set(key.join("\u0000"), bytes); }
  async remove(key: StorageKey) { this.data.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> {
    const p = prefix.join("\u0000");
    return [...this.data].filter(([k]) => k.startsWith(p)).map(([k, data]) => ({ key: k.split("\u0000"), data }));
  }
  async removeRange(prefix: StorageKey) { for (const k of [...this.data.keys()]) if (k.startsWith(prefix.join("\u0000"))) this.data.delete(k); }
}

type Doc = { tiddlers: Record<string, { text: string }> };
const SYNC = new Set(["sync", "request", "doc-unavailable"]);
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** Text that compresses poorly, so the document's size reads near a live face's grain. */
const randomText = (n: number): string => Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString("base64");

/** A vessel Repo with a store, holding one document of many changes, flushed to rest. */
async function vesselWithDoc(changes = 200): Promise<{ vessel: Repo; url: AutomergeUrl; restBytes: number }> {
  const storage = new MemoryStorage();
  // The vessel's own share: its islands ask first (`shareConfigOf`), read through a cell the standing Repo fills.
  let asksFirst: AsksFirstFn = () => false;
  const vessel = new Repo({ storage, network: [], shareConfig: shareConfigOf(async () => true, undefined, (peerId, documentId) => asksFirst(peerId, documentId)) });
  asksFirst = islandAsksFirst(vessel);
  const handle = vessel.create<Doc>({ tiddlers: {} });
  for (let i = 0; i < changes; i++) handle.change((d) => { d.tiddlers[`t${i}`] = { text: randomText(2048) }; });
  await vessel.flush();
  let restBytes = 0;
  for (const [k, v] of storage.data) if (k.startsWith(handle.documentId)) restBytes += v.byteLength;
  return { vessel, url: handle.url, restBytes };
}

/** Cross a real MessageChannel, counting the sync bytes each way (seed messages stay out of the count). */
function crossing(vessel: Repo) {
  const channel = new MessageChannel();
  let syncBytes = 0;
  const count = (e: MessageEvent) => { const m = e.data as { type?: string; data?: Uint8Array }; if (m && SYNC.has(m.type ?? "") && m.data) syncBytes += m.data.byteLength; };
  channel.port1.addEventListener("message", count);
  channel.port2.addEventListener("message", count);
  // Witness each transfer list a seed answer posts with (T1).
  const transferred: ArrayBuffer[] = [];
  const post = channel.port1.postMessage.bind(channel.port1);
  channel.port1.postMessage = ((message: unknown, transfer?: Transferable[]) => {
    if ((message as { type?: string })?.type === "lar:seed") for (const t of transfer ?? []) if (t instanceof ArrayBuffer) transferred.push(t);
    post(message, transfer ?? []);
  }) as typeof channel.port1.postMessage;
  const detach = attachMessageChannelSync(vessel, channel.port1 as unknown as MessagePort);
  return { syncPort: channel.port2 as unknown as MessagePort, syncBytes: () => syncBytes, transferred, close: () => { detach(); channel.port1.close(); channel.port2.close(); } };
}

async function settled(a: () => readonly string[], b: () => readonly string[]): Promise<void> {
  for (let i = 0; i < 500; i++) { if (JSON.stringify([...a()].sort()) === JSON.stringify([...b()].sort())) { await tick(50); return; } await tick(); }
  throw new Error("heads never met");
}

describe("a store-less island seeds from the vessel's rest", { timeout: 60_000 }, () => {
  test("C1 control: an island that keeps a store pulls the document whole over sync", async () => {
    const { vessel, url, restBytes } = await vesselWithDoc();
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, storage: new MemoryStorage(), onSeeded: (r) => seeds.push(r) });
    const h = await island.find<Doc>(url);
    const v = await vessel.find<Doc>(url);
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(seeds).toEqual([]);
    console.log(`[seed-from-rest] control: rest ${restBytes} bytes; whole-pull sync ${x.syncBytes()} bytes`);
    expect(x.syncBytes()).toBeGreaterThan(restBytes / 2);
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("S1 + S2: the seeded island reaches the doc with sync far below its size, and sync stays the truth path", async () => {
    const { vessel, url, restBytes } = await vesselWithDoc();
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, onSeeded: (r) => seeds.push(r) });
    const h = await island.find<Doc>(url);
    const v = await vessel.find<Doc>(url);
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(Object.keys(h.doc()!.tiddlers)).toHaveLength(200);
    expect(seeds).toHaveLength(1);
    expect(seeds[0]!.source).toBe("store");
    expect(seeds[0]!.bytes).toBe(restBytes);
    expect(seeds[0]!.covers, "the seed alone covers the heads the vessel held as it answered").toBe(true);
    // T1: the one transferred buffer reads detached on the vessel's side.
    expect(x.transferred).toHaveLength(1);
    expect(x.transferred[0]!.byteLength).toBe(0);
    const seededSync = x.syncBytes();
    console.log(`[seed-from-rest] rest ${restBytes} bytes; island load ${seeds[0]!.islandLoadMs}ms; sync after the seed ${seededSync} bytes`);
    expect(seededSync).toBeLessThan(restBytes / 20);

    h.change((d) => { d.tiddlers["from-island"] = { text: "i" }; });
    v.change((d) => { d.tiddlers["from-vessel"] = { text: "v" }; });
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(v.doc()!.tiddlers["from-island"]?.text).toBe("i");
    expect(h.doc()!.tiddlers["from-vessel"]?.text).toBe("v");
    // A second find asks nothing more.
    await island.find<Doc>(url);
    expect(seeds).toHaveLength(1);
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("S3: a peer the vessel's share verdict refuses takes no bytes", async () => {
    const { vessel, url } = await vesselWithDoc(20);
    vessel.shareConfig = { announce: async () => false, access: async () => false };
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, onSeeded: (r) => seeds.push(r) });
    await island.find<Doc>(url).catch(() => undefined);
    expect(seeds).toEqual([expect.objectContaining({ bytes: 0, source: "none" })]);
    expect(x.transferred).toHaveLength(0);
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("S5: a slot's `findWithProgress` takes the seed first; a refused seed settles and leaves the pull", async () => {
    const { vessel, url, restBytes } = await vesselWithDoc();
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, onSeeded: (r) => seeds.push(r) });
    await seedBeforeFind(island, url);
    const h = await island.findWithProgress<Doc>(url).whenReady();
    const v = await vessel.find<Doc>(url);
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(seeds).toEqual([expect.objectContaining({ source: "store", bytes: restBytes, covers: true })]);
    expect(x.syncBytes()).toBeLessThan(restBytes / 20);
    // A document the island holds asks nothing more, and a Repo that seeds nothing answers at once.
    await seedBeforeFind(island, url);
    await seedBeforeFind(vessel, url);
    expect(seeds).toHaveLength(1);
    x.close(); await island.shutdown(); await vessel.shutdown();

    const refused = await vesselWithDoc(20);
    refused.vessel.shareConfig = { announce: async () => false, access: async () => false };
    const y = crossing(refused.vessel);
    const none: SeedReport[] = [];
    const barred = makeIslandRepo({ seedFromRest: true, syncPort: y.syncPort, onSeeded: (r) => none.push(r) });
    await seedBeforeFind(barred, refused.url);
    expect(none).toEqual([expect.objectContaining({ bytes: 0, source: "none" })]);
    expect(y.transferred).toHaveLength(0);
    y.close(); await barred.shutdown(); await refused.vessel.shutdown();
  });

  test("S6: a vessel that holds the document open hands the saved bytes to an island that joined long before it asked", async () => {
    const { vessel, url, restBytes } = await vesselWithDoc();
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, onSeeded: (r) => seeds.push(r) });
    await tick(400);
    expect(x.syncBytes(), "nothing crosses before the island asks").toBe(0);
    await seedBeforeFind(island, url);
    const h = await island.findWithProgress<Doc>(url).whenReady();
    const v = await vessel.find<Doc>(url);
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(seeds).toEqual([expect.objectContaining({ source: "store", bytes: restBytes, covers: true })]);
    expect(x.syncBytes()).toBeLessThan(restBytes / 20);
    v.change((d) => { d.tiddlers["from-vessel"] = { text: "v" }; });
    h.change((d) => { d.tiddlers["from-island"] = { text: "i" }; });
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    // A document the island mints reaches the vessel, and one the vessel mints later reaches the island's ask.
    const mint = island.create<Doc>({ tiddlers: { m: { text: "minted" } } });
    expect((await vessel.find<Doc>(mint.url)).doc()!.tiddlers["m"]!.text).toBe("minted");
    const late = vessel.create<Doc>({ tiddlers: { l: { text: "late" } } });
    expect((await island.find<Doc>(late.url)).doc()!.tiddlers["l"]!.text).toBe("late");
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("S7: a vessel that looks for a document nobody holds hears so while an island stands joined", async () => {
    const { vessel } = await vesselWithDoc(1);
    const x = crossing(vessel);
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort });
    await tick(100);
    const nowhere = new Repo({ network: [] }).create<Doc>({ tiddlers: {} }).url;
    await expect(vessel.find<Doc>(nowhere)).rejects.toThrow(/unavailable/);
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("S4: a change past the last stored chunk reaches the seeded island through sync", async () => {
    const { vessel, url } = await vesselWithDoc(50);
    const v = await vessel.find<Doc>(url);
    // Changed without a flush: the store may lag the vessel's memory; the seed carries the rest, sync the difference.
    v.change((d) => { d.tiddlers["late"] = { text: "late" }; });
    const x = crossing(vessel);
    const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort });
    const h = await island.find<Doc>(url);
    await settled(() => getHeads(h.doc()!), () => getHeads(v.doc()!));
    expect(h.doc()!.tiddlers["late"]?.text).toBe("late");
    x.close(); await island.shutdown(); await vessel.shutdown();
  });

  test("B1: the seed names its load bill, and the engine's raise where a meter publishes one", async () => {
    const { vessel, url } = await vesselWithDoc(30);
    const x = crossing(vessel);
    const seeds: SeedReport[] = [];
    let engine = 1_000;
    // A stand-in meter: each read climbs, so the import's before and after differ by one step.
    publishEngineBytes(() => (engine += 65_536));
    try {
      const island = makeIslandRepo({ seedFromRest: true, syncPort: x.syncPort, onSeeded: (r) => seeds.push(r) });
      await island.find<Doc>(url);
      expect(seeds).toHaveLength(1);
      // 30 changes, each one map put plus a scalar text: the history's operations count past the changes.
      expect(seeds[0]!.changes).toBe(31);
      expect(seeds[0]!.ops).toBeGreaterThanOrEqual(30);
      expect(seeds[0]!.engineRaisedBytes).toBe(65_536);
      await island.shutdown();
    } finally { publishEngineBytes(null); }
    const y = crossing(vessel);
    const unmetered: SeedReport[] = [];
    const bare = makeIslandRepo({ seedFromRest: true, syncPort: y.syncPort, onSeeded: (r) => unmetered.push(r) });
    await bare.find<Doc>(url);
    expect(unmetered[0]!.engineRaisedBytes).toBeNull();
    x.close(); y.close(); await bare.shutdown(); await vessel.shutdown();
  });

  test("B2: the boot meter hears a heavy store load and stays quiet on a light one", async () => {
    const storage = new MemoryStorage();
    const writer = new Repo({ storage, network: [] });
    const light = writer.create<Doc>({ tiddlers: {} });
    light.change((d) => { d.tiddlers["a"] = { text: "a" }; });
    const heavy = writer.create<Doc>({ tiddlers: {} });
    for (let i = 0; i < 40; i++) heavy.change((d) => { d.tiddlers[`t${i}`] = { text: "x" }; });
    await writer.flush(); await writer.shutdown();

    const reader = new Repo({ storage, network: [] });
    const heard: DocumentLoadReading[] = [];
    let engine = 5_000_000;
    const stop = watchDocumentLoads(reader, (r) => heard.push(r), { heavyOps: 40, engineBytes: () => engine });
    await reader.find<Doc>(light.url);
    expect(heard, "a light load inside the high water stays quiet").toHaveLength(0);
    await reader.find<Doc>(heavy.url);
    expect(heard).toEqual([expect.objectContaining({ documentId: heavy.documentId, raisedBytes: 0, engineBytes: 5_000_000 })]);
    expect(heard[0]!.ops).toBeGreaterThanOrEqual(40);
    stop();
    // A light load that raises the high water speaks too.
    const again = new Repo({ storage, network: [] });
    const raised: DocumentLoadReading[] = [];
    const stop2 = watchDocumentLoads(again, (r) => raised.push(r), { heavyOps: 1_000_000, engineBytes: () => engine });
    engine += 2_097_152;
    await again.find<Doc>(light.url);
    expect(raised).toEqual([expect.objectContaining({ documentId: light.documentId, raisedBytes: 2_097_152 })]);
    stop2(); await reader.shutdown(); await again.shutdown();
  });
});
