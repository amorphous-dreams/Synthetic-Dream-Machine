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
 *   S4  a change the vessel holds in memory past its last stored chunk reaches the seeded island through sync.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import type { AutomergeUrl, Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";
import { getHeads } from "@automerge/automerge";
import { attachMessageChannelSync, makeIslandRepo, type SeedReport } from "../src/island-repo.js";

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
  const vessel = new Repo({ storage, network: [] });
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
});
