/**
 * compaction-by-count — a document's incremental chunks stay bounded by count and by bytes, whatever its snapshot weighs.
 *
 * Measured on a live hearth (vessel-heat-2026-11-26, line 3): the vessel's control document rested a 30 MB snapshot beside
 * 4,396 incremental chunks (12 MB). The engine compacts once incremental bytes reach the snapshot's, so a heavy snapshot
 * leaves thousands of small chunks to seal, open and replay. The control below measures that policy on the same store
 * fixture the resolve suite stands (`MemoryStore`); the laws measure the cure (`compactingStorage`). No clock decides.
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { save } from "@automerge/automerge";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { openRepo, shareWithEveryPeer } from "../src/automerge-repo.js";
import { compactingStorage } from "../src/compacting-storage.js";

class MemoryStore implements StorageAdapterInterface {
  readonly records = new Map<string, { key: StorageKey; data: Uint8Array }>();
  async load(key: StorageKey) { return this.records.get(key.join("\u0000"))?.data; }
  async save(key: StorageKey, data: Uint8Array) { this.records.set(key.join("\u0000"), { key: [...key], data }); }
  async remove(key: StorageKey) { this.records.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> { return [...this.records.values()].filter((r) => prefix.every((p, i) => r.key[i] === p)); }
  async removeRange(prefix: StorageKey) { for (const [name, r] of [...this.records]) if (prefix.every((p, i) => r.key[i] === p)) this.records.delete(name); }
  chunks(documentId: string, role: "snapshot" | "incremental"): number {
    return [...this.records.values()].filter((r) => r.key[0] === documentId && r.key[1] === role).length;
  }
}

/** A store that holds each snapshot save at its door while `hold` stands, and tells when one arrives. */
class HoldingStore extends MemoryStore {
  hold = false;
  snapshotSaves = 0;
  #arrived: Array<() => void> = [];
  #release: Array<() => void> = [];
  /** Resolves once a snapshot save waits at the door. */
  arrival(): Promise<void> { return new Promise((r) => this.#arrived.push(r)); }
  release(): void { this.hold = false; for (const r of this.#release.splice(0)) r(); }
  override async save(key: StorageKey, data: Uint8Array) {
    if (key[1] === "snapshot") {
      this.snapshotSaves++;
      if (this.hold) { for (const r of this.#arrived.splice(0)) r(); await new Promise<void>((r) => this.#release.push(r)); }
    }
    return super.save(key, data);
  }
}

/** A store that refuses every snapshot once `refuseSnapshots` stands (a sealed rest whose seal refused). */
class RefusingStore extends MemoryStore {
  refuseSnapshots = false;
  override async save(key: StorageKey, data: Uint8Array) {
    if (this.refuseSnapshots && key[1] === "snapshot") throw new Error("snapshot-refused");
    return super.save(key, data);
  }
}

type Ledger = { big: string; n: Record<string, string> };

const repos: Repo[] = [];
afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown().catch(() => {}); });

/** A heavy snapshot (64 KiB of text no deflate shrinks) the engine's own policy weighs every incremental against. */
const heavy = (): string => Array.from({ length: 4096 }, (_, i) => (Math.imul(i + 1, 2654435761) >>> 0).toString(36).padStart(16, "0")).join("");

function stand(storage: StorageAdapterInterface): Repo {
  const repo = new Repo({ storage, network: [] });
  repos.push(repo);
  return repo;
}

/** Wrap `inner` beneath a Repo, the live document read off that Repo's handle table (as the vessel wires it). */
function standCompacting(inner: StorageAdapterInterface, opts: { maxIncrementals?: number; maxIncrementalBytes?: number; faults?: unknown[] } = {}) {
  let repo: Repo | null = null;
  const storage = compactingStorage(inner, {
    liveDoc: (documentId) => {
      const handle = (repo!.handles as Record<string, { isReady(): boolean; doc(): unknown } | undefined>)[documentId];
      return handle?.isReady() ? handle.doc() as never : null;
    },
    ...(opts.maxIncrementals !== undefined ? { maxIncrementals: opts.maxIncrementals } : {}),
    ...(opts.maxIncrementalBytes !== undefined ? { maxIncrementalBytes: opts.maxIncrementalBytes } : {}),
    onFault: (_documentId, error) => { opts.faults?.push(error); },
  });
  repo = stand(storage);
  return { repo, storage };
}

/** Write `count` small changes, each flushed as its own save: the door's outcome-per-call shape. */
async function write(repo: Repo, count: number) {
  const handle = repo.create<Ledger>({ big: heavy(), n: {} });
  await repo.flush();
  for (let i = 0; i < count; i++) {
    handle.change((d) => { d.n[`outcome-${i}`] = `answer ${i}`; });
    await repo.flush();
  }
  return handle;
}

describe("compaction by count and bytes", () => {
  test("CONTROL: the engine's own policy leaves every small chunk standing beside a heavy snapshot", async () => {
    const records = new MemoryStore();
    const handle = await write(stand(records), 80);
    expect(records.chunks(handle.documentId, "snapshot")).toBe(1);
    expect(records.chunks(handle.documentId, "incremental")).toBe(80);
  });

  test("LAW: a document's incremental chunks never pass the count, and a fresh Repo reads every change", async () => {
    const records = new MemoryStore();
    const { repo } = standCompacting(records, { maxIncrementals: 32 });
    const handle = await write(repo, 80);
    expect(records.chunks(handle.documentId, "incremental")).toBeLessThan(32);
    expect(records.chunks(handle.documentId, "snapshot")).toBe(1);
    const reread = await stand(records).find<Ledger>(handle.url);
    expect(Object.keys(reread.doc()!.n)).toHaveLength(80);
    expect(reread.doc()!.n["outcome-79"]).toBe("answer 79");
  });

  test("LAW: incremental bytes past the bound compact, whatever the count", async () => {
    const records = new MemoryStore();
    const { repo } = standCompacting(records, { maxIncrementals: 1_000_000, maxIncrementalBytes: 2048 });
    const handle = await write(repo, 80);
    const bytes = [...records.records.values()].filter((r) => r.key[0] === handle.documentId && r.key[1] === "incremental").reduce((n, r) => n + r.data.length, 0);
    expect(bytes).toBeLessThan(2048);
    expect(records.chunks(handle.documentId, "incremental")).toBeLessThan(80);
  });

  test("LAW: a chunk the Repo never received stays at rest through a compaction", async () => {
    const records = new MemoryStore();
    const { repo } = standCompacting(records, { maxIncrementals: 16 });
    const handle = repo.create<Ledger>({ big: heavy(), n: {} });
    await repo.flush();
    const planted: StorageKey = [handle.documentId, "incremental", "planted-by-another-hand"];
    await records.save(planted, new Uint8Array([1, 2, 3]));
    for (let i = 0; i < 40; i++) { handle.change((d) => { d.n[`k${i}`] = String(i); }); await repo.flush(); }
    expect(records.chunks(handle.documentId, "incremental")).toBeLessThan(17);
    expect(await records.load(planted)).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("LAW: a snapshot the rest refuses removes nothing, and the fault is heard", async () => {
    const records = new RefusingStore();
    const faults: unknown[] = [];
    const { repo } = standCompacting(records, { maxIncrementals: 16, faults });
    const handle = repo.create<Ledger>({ big: heavy(), n: {} });
    await repo.flush();
    records.refuseSnapshots = true;
    for (let i = 0; i < 20; i++) { handle.change((d) => { d.n[`k${i}`] = String(i); }); await repo.flush(); }
    expect(faults.length).toBeGreaterThan(0);
    expect(records.chunks(handle.documentId, "incremental")).toBe(20);
    expect(records.chunks(handle.documentId, "snapshot")).toBe(1);
  });

  test("LAW: a save that lands while a compaction runs leaves with the next one, with no further save asked", async () => {
    const records = new HoldingStore();
    const { repo } = standCompacting(records, { maxIncrementalBytes: 1 });
    const handle = repo.create<Ledger>({ big: heavy(), n: {} });
    await repo.flush();
    records.hold = true;
    const waits = records.arrival();
    handle.change((d) => { d.n["first"] = "1"; });
    const first = repo.flush();
    await waits;
    // The compaction's snapshot waits at the store; a second save lands beside it.
    handle.change((d) => { d.n["second"] = "2"; });
    const second = repo.flush();
    while (records.chunks(handle.documentId, "incremental") < 2) await new Promise((r) => setTimeout(r, 1));
    records.release();
    await Promise.all([first, second]);
    expect(records.chunks(handle.documentId, "incremental")).toBe(0);
    expect(records.chunks(handle.documentId, "snapshot")).toBe(1);
    const reread = await stand(records).find<Ledger>(handle.url);
    expect(reread.doc()!.n).toEqual({ first: "1", second: "2" });
  });

  test("LAW: a compaction whose snapshot already rests at the document's heads saves no second snapshot", async () => {
    const records = new HoldingStore();
    const { repo, storage } = standCompacting(records, { maxIncrementalBytes: 1 });
    const handle = repo.create<Ledger>({ big: heavy(), n: {} });
    await repo.flush();
    handle.change((d) => { d.n["first"] = "1"; });
    await repo.flush();
    const saved = records.snapshotSaves;
    // A chunk of the document's own past lands again at unmoved heads (a save that overlapped another).
    const again: StorageKey = [handle.documentId, "incremental", "the-same-past-again"];
    await storage.save(again, new Uint8Array([1]));
    expect(records.snapshotSaves).toBe(saved);
    expect(records.chunks(handle.documentId, "incremental")).toBe(0);
    expect(records.chunks(handle.documentId, "snapshot")).toBe(1);
  });
});

/** A store whose load of the small chunks waits at its door, so a peer's copy can arrive first. */
class SlowStore extends MemoryStore {
  door: Promise<void> | null = null;
  fault = false;
  #gone: Array<() => void> = [];
  /** Resolves as the next chunk leaves. */
  removal(): Promise<void> { return new Promise((r) => this.#gone.push(r)); }
  override async remove(key: StorageKey) { await super.remove(key); for (const r of this.#gone.splice(0)) r(); }
  override async loadRange(prefix: StorageKey): Promise<Chunk[]> {
    const read = await super.loadRange(prefix);
    if (prefix[1] === "incremental" && this.door) await this.door;
    if (prefix[1] === "incremental" && this.fault) throw new Error("load-faulted");
    return read;
  }
}

describe("a peer delivers a document while its load from the store still runs", () => {
  /** Stand a house Repo over `records` beside a peer that already holds the document, one change ahead. */
  async function start(records: SlowStore, documentId: never, peerCopy: Uint8Array, mark: string) {
    const { port1, port2 } = new MessageChannel();
    const far = openRepo({ share: shareWithEveryPeer, signer: null, network: [new MessageChannelNetworkAdapter(port2 as never)] });
    repos.push(far);
    far.import<Ledger>(peerCopy, { docId: documentId }).change((d) => { d.n[`peer-${mark}`] = mark; });
    let open!: () => void;
    records.door = new Promise((r) => { open = r; });
    const repo: Repo = openRepo({
      share: shareWithEveryPeer, signer: null, network: [new MessageChannelNetworkAdapter(port1 as never)],
      storage: records, compaction: {},
    });
    repos.push(repo);
    repo.findWithProgress(documentId);
    const handle = repo.handles[documentId]! as unknown as { doc(): Ledger; isReady(): boolean; on(e: string, f: () => void): void; change(f: (d: Ledger) => void): void };
    await new Promise<void>((arrived) => {
      const look = (): void => { if (handle.isReady() && handle.doc().n?.[`peer-${mark}`] === mark) arrived(); };
      handle.on("heads-changed", look); look();
    });
    const saved = repo.flush([documentId]);
    open();
    return { repo, handle, saved };
  }
  async function rested(): Promise<{ records: SlowStore; documentId: never; copy: Uint8Array }> {
    const records = new SlowStore();
    const first = stand(records);
    const handle = first.create<Ledger>({ big: heavy(), n: {} });
    await first.flush();
    return { records, documentId: handle.documentId as never, copy: save(handle.doc()!) };
  }

  test("LAW: start after start, one whole copy rests, and a fresh Repo reads every word", async () => {
    const { records, documentId, copy } = await rested();
    let held = copy;
    for (const mark of ["a", "b", "c"]) {
      const { repo, handle, saved } = await start(records, documentId, held, mark);
      await saved;
      handle.change((d) => { d.n[`own-${mark}`] = mark; });
      await repo.flush([documentId]);
      held = save(handle.doc() as never);
    }
    records.door = null;
    const reread = await stand(records).find<Ledger>(documentId);
    expect(Object.keys(reread.doc()!.n).sort()).toEqual(["own-a", "own-b", "own-c", "peer-a", "peer-b", "peer-c"]);
  });

  test("LAW: a document nobody edits keeps one whole copy too: the load's end folds it", async () => {
    const { records, documentId, copy } = await rested();
    const folded = records.removal();
    const { saved } = await start(records, documentId, copy, "far");
    await saved;
    await folded;
    expect(records.chunks(documentId, "snapshot")).toBe(1);
    records.door = null;
    expect((await stand(records).find<Ledger>(documentId)).doc()!.n).toEqual({ "peer-far": "far" });
  });

  test("LAW: copies an older engine piled fold into one at the next save", async () => {
    const { records, documentId } = await rested();
    for (const mark of ["x", "y", "z"]) {
      const old = stand(records);
      const handle = await old.find<Ledger>(documentId);
      handle.change((d) => { d.n[mark] = mark; });
      const heads = mark.charCodeAt(0).toString(16).repeat(32);
      await records.save([documentId, "snapshot", heads], save(handle.doc()!));
    }
    expect(records.chunks(documentId, "snapshot")).toBe(4);
    const repo: Repo = openRepo({ share: shareWithEveryPeer, signer: null, storage: records, compaction: {} });
    repos.push(repo);
    const handle = await repo.find<Ledger>(documentId);
    handle.change((d) => { d.n["after"] = "1"; });
    await repo.flush([documentId]);
    expect(records.chunks(documentId, "snapshot")).toBe(1);
    const reread = await stand(records).find<Ledger>(documentId);
    expect(Object.keys(reread.doc()!.n).sort()).toEqual(["after", "x", "y", "z"]);
  });

  test("LAW: a load that faults removes no copy, however many rest", async () => {
    const { records, documentId, copy } = await rested();
    await records.save([documentId, "snapshot", "ab".repeat(32)], copy);
    records.fault = true;
    const { repo, handle, saved } = await start(records, documentId, copy, "far");
    await saved;
    for (const n of ["1", "2", "3"]) { handle.change((d) => { d.n[n] = n; }); await repo.flush([documentId]); }
    expect(await records.load([documentId, "snapshot", "ab".repeat(32)])).toEqual(copy);
    expect(records.chunks(documentId, "snapshot")).toBeGreaterThanOrEqual(3);
  });
});
