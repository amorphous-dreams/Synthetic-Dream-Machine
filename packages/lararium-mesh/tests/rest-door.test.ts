/**
 * rest-door — AN ISLAND WRITES ITS OWN REST THROUGH THE VESSEL'S ONE STORE, AND THE VESSEL OPENS ITS DOCUMENT ONLY TO CARRY IT.
 *
 * Real Repos over real MessageChannels: a vessel Repo on a store with its compaction above it, an island Repo over the rest
 * door (`makeIslandRepo({ restDoor: true })`), and a far peer on a plain network leg.
 *
 *   R1   a put in the island rests in the store with the vessel never opening the document; a cold second start reads it back.
 *   R2   the island's flush waits for the vessel's answers, and a save the store refuses fails the flush by name.
 *   R3   a port that closes mid-save leaves a store that still loads what landed.
 *   R4   a far peer that asks the vessel takes the document; a later island edit reaches it unasked, and its edit reaches the island.
 *   R5   a far peer asks and leaves; the island edits twice and the vessel opens nothing; the far peer returns and holds both.
 *   R6   RED-FIRST: the vessel compacts while an island's chunk it never folded in rests there, and the chunk survives.
 *        CONTROL: a door seated above the vessel's compaction loses that chunk.
 *   R7   the island compacts while a chunk the vessel wrote, unfolded by the island, rests there, and the chunk survives.
 *   R8   two islands hold one document: the vessel opens it as their relay and each one's edit reaches the other; once one
 *        island's port closes the vessel drops it, and the other's next edit opens nothing.
 *   R9   the ledger names a holder by its open and drops every entry when its port closes.
 *   R10  a peer the vessel's verdict refuses takes no bytes and saves none; a key naming no document chunk refuses.
 *   R11  the island's storage id and sync states never cross.
 *   R12  the vessel's own code keeps what it found: a found document never releases.
 *   R13  the engine's Repo grew no opener past the list the relay reads.
 *   B1   RED: a receipt for a document its island rests issues with the vessel opening nothing, and the vessel asks the
 *        island to hand its bytes over first, so an edit the island had not saved yet rests before the receipt.
 *   B2   RED: a write that fails on disk refuses the receipt by name; once the disk takes writes again the next receipt issues
 *        and both edits rest.
 *   B3   an island that goes before it hands its bytes over leaves the receipt stalled, never issued.
 *   B4   `receiptInStore` opens no handle for such a document, and a save the sealed store holds in memory still refuses.
 *   B5   RED: an island that holds nothing of a document and never answers delays neither that document's receipt nor a
 *        fresh document's, whose asker alone gets asked.
 *   B6   RED: heads that never rested read unvouched once their island went, however many earlier saves landed: the receipt
 *        stalls by name and never issues.
 *   C1   the vessel reads through the island: the saved bytes and a named reader's value cross, the document opens nowhere
 *        on the vessel, and each failure names itself (no holder, no such reader, a reader that throws, a holder whose port closed).
 *   C2   each landed save tells the vessel's listeners, and the ledger lists the documents islands hold.
 *   C3   one flush covers both rests: the vessel's own copies flush in its Repo, an island's documents settle through the
 *        door, and a write the disk refused throws naming the document.
 *   R15  RED: a document neither the store nor any island holds settles as unavailable, for the vessel's own search and for a
 *        far peer's ask, while islands stand on the door.
 *   R16  the vessel's search for a document an island made stays open until its first save lands, then finds it.
 *   R17  CONTROL: a document the store held never opens in an island that did not open it, though the island stood first.
 *   R18  RED: twelve loads the store holds back stop no thirteenth document's search.
 *   R19  RED: a yes that lands while the holder still seats the asker carries the document to the island that waits on it.
 *        CONTROL: a yes that lands once the asker sits carries it too.
 *   R14  a real worker thread, killed while it writes: the store loads every chunk that landed, the ledger drops the dead
 *        island's entries, and the vessel never opened its document. The worker runs the BUILT module (`dist/island-repo.js`).
 */
import { afterEach, describe, expect, test } from "vitest";
import { Worker } from "node:worker_threads";
import { Repo, generateAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";
import type { Chunk, DocHandle, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import * as A from "@automerge/automerge";
import { attachMessageChannelSync, islandPeersOf, makeIslandRepo } from "../src/island-repo.js";
import { compactingStorage } from "../src/compacting-storage.js";
import { openRepo } from "../src/automerge-repo.js";
import { shareConfigOf, type AsksFirstFn } from "../src/federation-gate.js";
import { REST_READS_BYTES, flushRepoAndDoor, islandHearsWhatItOpened, islandRestDoor, seatRestDoor, standRestReader, type RestDoor } from "../src/rest-door.js";
import { REPO_METHODS_READ, standRelay, type Relay } from "../src/relay-release.js";
import { answerReceiptWithHeads, receiptInStore } from "../src/receipt-with-heads.js";

type Doc = { notes: Record<string, string> };

class MemoryStorage implements StorageAdapterInterface {
  readonly data = new Map<string, Uint8Array>();
  /** A save waits here while a gate stands; `failing` refuses each save by name. */
  gate: Promise<void> | null = null;
  failing: string | null = null;
  /** A load waits here while a gate stands. */
  loading: Promise<void> | null = null;
  saves = 0;
  async load(key: StorageKey) { return this.data.get(key.join("\u0000")); }
  async save(key: StorageKey, bytes: Uint8Array) {
    if (this.gate) await this.gate;
    if (this.failing) throw new Error(this.failing);
    this.saves++;
    this.data.set(key.join("\u0000"), bytes);
  }
  async remove(key: StorageKey) { this.data.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> {
    if (this.loading) await this.loading;
    const p = prefix.join("\u0000");
    return [...this.data].filter(([k]) => k.startsWith(p)).map(([k, data]) => ({ key: k.split("\u0000"), data }));
  }
  async removeRange(prefix: StorageKey) { for (const k of [...this.data.keys()]) if (k.startsWith(prefix.join("\u0000"))) this.data.delete(k); }
  /** The document every chunk at rest folds to, as a cold reader loads it. */
  cold(documentId: string): Doc | null {
    const chunks = [...this.data].filter(([k]) => k.startsWith(documentId) && !k.includes("sync-state")).map(([, v]) => v);
    if (chunks.length === 0) return null;
    let doc = A.init<Doc>();
    for (const chunk of chunks) doc = A.loadIncremental(doc, chunk);
    return doc;
  }
  keysOf(documentId: string): string[] { return [...this.data.keys()].filter((k) => k.startsWith(documentId)); }
}

const closing: Array<() => void> = [];
afterEach(() => { for (const close of closing.splice(0)) { try { close(); } catch { /* a closed port closes once */ } } });

async function until(what: string, holds: () => boolean, ms = 8000): Promise<void> {
  const started = Date.now();
  while (!holds()) {
    if (Date.now() - started > ms) throw new Error(`never came true: ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}
const turns = async (n = 40): Promise<void> => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 5)); };

interface Vessel { repo: Repo; store: MemoryStorage; door: RestDoor; relay: Relay; loads: string[]; compacted: string[]; releases: Array<{ documentId: string; dropped: boolean; why: string }> }

/** A vessel Repo over `store`: its compaction above the store, its rest door beneath (or, for the control, above). */
function standVessel(store = new MemoryStorage(), opts: { maxIncrementals?: number; doorAboveCompaction?: boolean } = {}): Vessel {
  let hears: AsksFirstFn = () => false;
  const compacted: string[] = [];
  const compacting = compactingStorage(store, {
    liveDoc: (documentId) => { const h = (repo.handles as Record<string, DocHandle<unknown> | undefined>)[documentId]; return h?.isReady() ? h.doc() as A.Doc<unknown> : null; },
    ...(opts.maxIncrementals !== undefined ? { maxIncrementals: opts.maxIncrementals } : {}),
    onCompacted: (e) => compacted.push(e.documentId),
  });
  const repo: Repo = openRepo({ storage: compacting, network: [], signer: null, share: shareConfigOf(async () => true, undefined, (peerId, documentId) => hears(peerId, documentId)) });
  const door = seatRestDoor(repo, opts.doorAboveCompaction ? compacting : store);
  const islands = islandPeersOf(repo);
  hears = islandHearsWhatItOpened(islands, door.ledger, repo);
  const releases: Vessel["releases"] = [];
  const relay = standRelay(repo, door, { islands, onRelease: (e) => releases.push(e) });
  const loads: string[] = [];
  repo.on("doc-metrics", (e) => { const m = e as { type?: string; documentId?: string }; if (m.type === "doc-loaded" && m.documentId) loads.push(m.documentId); });
  return { repo, store, door, relay, loads, compacted, releases };
}

/** An island Repo over the vessel's rest door, on a real MessageChannel. */
async function standIsland(vessel: Vessel): Promise<{ repo: Repo; close(): void; toVessel: string[] }> {
  const channel = new MessageChannel();
  const toVessel: string[] = [];
  channel.port1.addEventListener("message", (e) => { const m = e.data as { type?: string; documentId?: string }; if ((m?.type === "sync" || m?.type === "request") && m.documentId) toVessel.push(m.documentId); });
  attachMessageChannelSync(vessel.repo, channel.port1);
  const repo = makeIslandRepo({ docsPort: channel.port2, restDoor: true });
  const close = (): void => { channel.port2.close(); channel.port1.close(); };
  closing.push(close);
  await until("the island met the vessel", () => repo.peers.length === 1 && vessel.repo.peers.includes(repo.peerId));
  return { repo, close, toVessel };
}

/** A far peer on a plain network leg: no island of the house. */
async function standFar(vessel: Vessel): Promise<{ repo: Repo; leave(): Promise<void>; rejoin(): Promise<void> }> {
  const repo = new Repo({ network: [] });
  let adapter: MessageChannelNetworkAdapter | null = null;
  let vesselSide: MessageChannelNetworkAdapter | null = null;
  const join = async (): Promise<void> => {
    const channel = new MessageChannel();
    vesselSide = new MessageChannelNetworkAdapter(channel.port1);
    adapter = new MessageChannelNetworkAdapter(channel.port2);
    vessel.repo.networkSubsystem.addNetworkAdapter(vesselSide);
    repo.networkSubsystem.addNetworkAdapter(adapter);
    closing.push(() => { channel.port1.close(); channel.port2.close(); });
    await until("the far peer met the vessel", () => vessel.repo.peers.includes(repo.peerId));
  };
  await join();
  return {
    repo,
    leave: async () => { adapter?.disconnect(); await until("the vessel read the far peer as gone", () => !vessel.repo.peers.includes(repo.peerId)); },
    rejoin: join,
  };
}

/** Why a flush failed, each save's own reason joined; "flushed" where every save landed. */
const flushFault = (repo: Repo): Promise<string> => repo.flush().then(() => "flushed", (e: unknown) =>
  ((e as { errors?: unknown[] }).errors ?? [e]).map((one) => one instanceof Error ? one.message : String(one)).join("; "));

const notesOf = (handle: DocHandle<Doc>): Record<string, string> => ({ ...(handle.doc()?.notes ?? {}) });
const compactions = (vessel: Vessel): number => vessel.compacted.length;
const holdsOpen = (vessel: Vessel, documentId: string): boolean => (vessel.repo.handles as Record<string, unknown>)[documentId] !== undefined;

describe("an island writes its own rest through the vessel's store", () => {
  test("R1: a put in the island rests in the store, the vessel never opens the document, and a cold start reads it back", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["first"] = "written in the island"; });
    await island.repo.flush();
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ first: "written in the island" });
    expect(holdsOpen(vessel, handle.documentId), "the vessel opened the island's document").toBe(false);
    expect(island.toVessel.filter((id) => id === handle.documentId), "the island told the vessel of a document it rests itself").toEqual([]);
    expect(vessel.door.ledger.holders(handle.documentId)).toEqual([island.repo.peerId]);

    // A cold second start over the same store: a fresh vessel Repo and a fresh island.
    island.close();
    const second = standVessel(vessel.store);
    const again = await standIsland(second);
    const read = await again.repo.find<Doc>(handle.url);
    expect(notesOf(read)).toEqual({ first: "written in the island" });
    read.change((d) => { d.notes["second"] = "after the restart"; });
    await again.repo.flush();
    expect(second.store.cold(handle.documentId)?.notes).toEqual({ first: "written in the island", second: "after the restart" });
    expect(holdsOpen(second, handle.documentId)).toBe(false);
    expect(second.loads, "the vessel loaded the document from its store").toEqual([]);
    expect(again.toVessel.filter((id) => id === handle.documentId)).toEqual([]);
  });

  test("R2: the island's flush waits for the vessel's answers, and a save the store refuses fails the flush by name", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    let open!: () => void;
    vessel.store.gate = new Promise<void>((resolve) => { open = resolve; });
    const before = vessel.store.saves;
    handle.change((d) => { d.notes["held"] = "waits at the vessel's store"; });
    let flushed = false;
    const flushing = island.repo.flush().then(() => { flushed = true; });
    await turns();
    expect(flushed, "the flush settled before the vessel's store answered").toBe(false);
    expect(vessel.store.saves).toBe(before);
    vessel.store.gate = null;
    open();
    await flushing;
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ held: "waits at the vessel's store" });

    vessel.store.failing = "ENOSPC: the disk took no write";
    handle.change((d) => { d.notes["lost"] = "never reaches disk"; });
    expect(await flushFault(island.repo)).toMatch(/rest-store-fault: ENOSPC: the disk took no write/);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ held: "waits at the vessel's store" });
  });

  test("R3: a port that closes mid-save leaves a store that still loads what landed", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["landed"] = "before the close"; });
    await island.repo.flush();
    let open!: () => void;
    vessel.store.gate = new Promise<void>((resolve) => { open = resolve; });
    handle.change((d) => { d.notes["midway"] = "posted, the vessel still writing"; });
    const flushing = flushFault(island.repo);
    await turns();
    island.close();
    expect(await flushing, "the island read its save as landed across a closed port").toMatch(/rest-door-closed/);
    // The vessel finishes the write it already took: the store loads whole either way.
    vessel.store.gate = null;
    open();
    await turns();
    const rested = vessel.store.cold(handle.documentId)?.notes ?? {};
    expect(rested["landed"]).toBe("before the close");
    expect(Object.keys(rested).every((k) => k === "landed" || k === "midway")).toBe(true);
    await until("the ledger dropped the closed island", () => vessel.door.ledger.holders(handle.documentId).length === 0);
  });

  test("R4: a far peer that asks the vessel takes the document, hears a later island edit unasked, and its own edit reaches the island", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["a"] = "from the island"; });
    await island.repo.flush();
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);

    const far = await standFar(vessel);
    const theirs = await far.repo.find<Doc>(handle.url);
    expect(notesOf(theirs)).toEqual({ a: "from the island" });
    expect(vessel.relay.relays(handle.documentId), "the vessel holds it as a relay").toBe(true);

    // A later island edit, one the store may not hold yet, reaches the far peer with no new ask.
    handle.change((d) => { d.notes["b"] = "a later island edit"; });
    await until("the island's later edit reached the far peer", () => notesOf(theirs)["b"] === "a later island edit");
    // The far peer's own words reach the island, and rest.
    theirs.change((d) => { d.notes["c"] = "written on another device"; });
    await until("the far peer's edit reached the island", () => notesOf(handle)["c"] === "written on another device");
    // Concurrent words on both sides both survive on both sides.
    handle.change((d) => { d.notes["d"] = "island, at once"; });
    theirs.change((d) => { d.notes["e"] = "far, at once"; });
    await until("both sides hold both", () => notesOf(handle)["e"] === "far, at once" && notesOf(theirs)["d"] === "island, at once");
    await island.repo.flush();
    await vessel.repo.flush();
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ a: "from the island", b: "a later island edit", c: "written on another device", d: "island, at once", e: "far, at once" });
    expect(vessel.releases, "the vessel let go while the far peer stood connected").toEqual([]);
  });

  test("R5: a far peer asks and leaves, the island edits twice and the vessel opens nothing, then the far peer returns and holds both", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["a"] = "from the island"; });
    await island.repo.flush();
    const far = await standFar(vessel);
    const theirs = await far.repo.find<Doc>(handle.url);
    theirs.change((d) => { d.notes["phone"] = "written before leaving"; });
    await until("the far peer's edit reached the island", () => notesOf(handle)["phone"] === "written before leaving");

    await far.leave();
    await until("the vessel dropped the document", () => !holdsOpen(vessel, handle.documentId));
    expect(vessel.releases.at(-1)).toMatchObject({ documentId: handle.documentId, dropped: true });
    expect(vessel.store.cold(handle.documentId)?.notes, "the far peer's words rest before the drop").toMatchObject({ phone: "written before leaving" });

    const loadsBefore = vessel.loads.length;
    const sentBefore = island.toVessel.length;
    handle.change((d) => { d.notes["one"] = "first edit after the phone left"; });
    await island.repo.flush();
    handle.change((d) => { d.notes["two"] = "second edit after the phone left"; });
    await island.repo.flush();
    await turns();
    expect(holdsOpen(vessel, handle.documentId), "an island edit made the vessel open the document again").toBe(false);
    expect(vessel.loads.length).toBe(loadsBefore);
    expect(island.toVessel.length, "the island sent the vessel the document after the release").toBe(sentBefore);

    await far.rejoin();
    await until("the returned far peer holds both edits", () => notesOf(theirs)["one"] !== undefined && notesOf(theirs)["two"] !== undefined);
    expect(notesOf(theirs)).toEqual({ a: "from the island", phone: "written before leaving", one: "first edit after the phone left", two: "second edit after the phone left" });
    // The returned peer's next words still reach the island.
    theirs.change((d) => { d.notes["back"] = "written after returning"; });
    await until("the returned peer's edit reached the island", () => notesOf(handle)["back"] === "written after returning");
  });
});

describe("two Repos rest on one store", () => {
  /** A body past the engine's own small-snapshot line, so its saves rest as incrementals and the count rule compacts. */
  const heavy = Buffer.from(crypto.getRandomValues(new Uint8Array(4096))).toString("base64");
  /** A chunk carrying one change the vessel's live document never folds in, resting through an island's door. */
  async function plantUnfoldedIslandChunk(vessel: Vessel, handle: DocHandle<Doc>): Promise<void> {
    const channel = new MessageChannel();
    closing.push(() => { channel.port1.close(); channel.port2.close(); });
    attachMessageChannelSync(vessel.repo, channel.port1);
    // The island's side as a bare door: its chunk rests, and no sync carries the change to the vessel.
    const peer = new MessageChannelNetworkAdapter(channel.port2);
    const islandRepo = new Repo({ network: [peer], shareConfig: { announce: async () => false, access: async () => false } });
    await until("the bare island met the vessel", () => vessel.repo.peers.includes(islandRepo.peerId));
    const door = islandRestDoor(channel.port2);
    const fork = A.change(A.clone(handle.doc()!), (d) => { d.notes["island-only"] = "a chunk the vessel never folded in"; });
    const chunk = A.saveSince(fork, A.getHeads(handle.doc()!));
    await door.storage.save([handle.documentId, "incremental", "ab".repeat(32)], chunk);
  }

  test("R6 RED-FIRST: the vessel compacts while an island's unfolded chunk rests there, and the chunk survives", async () => {
    const vessel = standVessel(new MemoryStorage(), { maxIncrementals: 4 });
    const handle = vessel.repo.create<Doc>({ notes: { body: heavy } });
    await vessel.repo.flush();
    await plantUnfoldedIslandChunk(vessel, handle);
    for (let i = 0; i < 12; i++) { handle.change((d) => { d.notes[`v${i}`] = "the vessel writes"; }); await vessel.repo.flush(); }
    expect(compactions(vessel), "the vessel's count rule never compacted").toBeGreaterThan(0);
    const rested = vessel.store.cold(handle.documentId)!.notes;
    expect(rested["island-only"], "the vessel's compaction removed a chunk it never folded in").toBe("a chunk the vessel never folded in");
    expect(rested["v11"]).toBe("the vessel writes");
  });

  test("R6 CONTROL: a door seated above the vessel's compaction loses the island's unfolded chunk", async () => {
    const vessel = standVessel(new MemoryStorage(), { maxIncrementals: 4, doorAboveCompaction: true });
    const handle = vessel.repo.create<Doc>({ notes: { body: heavy } });
    await vessel.repo.flush();
    await plantUnfoldedIslandChunk(vessel, handle);
    for (let i = 0; i < 12; i++) { handle.change((d) => { d.notes[`v${i}`] = "the vessel writes"; }); await vessel.repo.flush(); }
    expect(compactions(vessel)).toBeGreaterThan(0);
    expect(vessel.store.cold(handle.documentId)!.notes["island-only"], "the wrong shape kept the chunk; this control proves nothing").toBeUndefined();
  });

  test("R7: the island compacts while a chunk the vessel wrote rests there unfolded, and the chunk survives", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["seed"] = "x".repeat(64); });
    await island.repo.flush();
    // The vessel's side writes one chunk straight to the store; the island never loads it.
    const fork = A.change(A.clone(handle.doc()!), (d) => { d.notes["vessel-only"] = "a chunk the island never folded in"; });
    await vessel.store.save([handle.documentId, "incremental", "cd".repeat(32)], A.saveSince(fork, A.getHeads(handle.doc()!)));
    const snapshotsBefore = vessel.store.keysOf(handle.documentId).filter((k) => k.includes("snapshot")).length;
    // The engine compacts once its incrementals outweigh its snapshot.
    for (let i = 0; i < 40; i++) { handle.change((d) => { d.notes[`i${i}`] = "y".repeat(256); }); await island.repo.flush(); }
    const keys = vessel.store.keysOf(handle.documentId);
    expect(keys.filter((k) => k.includes("incremental")).length, "the island never compacted").toBeLessThan(40);
    expect(keys.filter((k) => k.includes("snapshot")).length).toBeGreaterThanOrEqual(snapshotsBefore);
    const rested = vessel.store.cold(handle.documentId)!.notes;
    expect(rested["vessel-only"]).toBe("a chunk the island never folded in");
    expect(rested["i39"]).toBe("y".repeat(256));
  });
});

describe("the ledger and the relay", () => {
  test("R8: two islands hold one document, the vessel relays between them, and it drops the document once one island's port closes", async () => {
    const vessel = standVessel();
    const one = await standIsland(vessel);
    const two = await standIsland(vessel);
    const handle = one.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["one"] = "written in the first island"; });
    await one.repo.flush();
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);

    const other = await two.repo.find<Doc>(handle.url);
    expect(notesOf(other)).toEqual({ one: "written in the first island" });
    await until("the vessel opened the document as a relay", () => holdsOpen(vessel, handle.documentId));
    expect(vessel.relay.relays(handle.documentId)).toBe(true);
    handle.change((d) => { d.notes["live"] = "after both hold it"; });
    await until("the first island's edit reached the second", () => notesOf(other)["live"] === "after both hold it");
    other.change((d) => { d.notes["back"] = "from the second island"; });
    await until("the second island's edit reached the first", () => notesOf(handle)["back"] === "from the second island");

    two.close();
    await until("the vessel dropped the document", () => !holdsOpen(vessel, handle.documentId));
    expect(vessel.door.ledger.holders(handle.documentId)).toEqual([one.repo.peerId]);
    const loadsBefore = vessel.loads.length;
    handle.change((d) => { d.notes["alone"] = "one holder again"; });
    await one.repo.flush();
    await turns();
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);
    expect(vessel.loads.length).toBe(loadsBefore);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ one: "written in the first island", live: "after both hold it", back: "from the second island", alone: "one holder again" });
  });

  test("R9: the ledger names a holder by its open and drops every entry when its port closes", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const moved: string[] = [];
    vessel.door.ledger.onMoved((documentId) => moved.push(documentId));
    const a = island.repo.create<Doc>({ notes: {} });
    const b = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    expect(vessel.door.ledger.holds(island.repo.peerId, a.documentId)).toBe(true);
    expect(vessel.door.ledger.holders(b.documentId)).toEqual([island.repo.peerId]);
    expect(vessel.door.ledger.holds("some-other-peer", a.documentId)).toBe(false);
    island.close();
    await until("the ledger dropped the island's entries", () => vessel.door.ledger.holders(a.documentId).length === 0 && vessel.door.ledger.holders(b.documentId).length === 0);
    expect(moved.filter((id) => id === a.documentId).length).toBe(2);
  });

  test("R10: a refused peer takes no bytes and saves none, and a key naming no document chunk refuses", async () => {
    const store = new MemoryStorage();
    const repo: Repo = new Repo({ storage: store, network: [], shareConfig: { announce: async () => false, access: async (_peer, documentId) => documentId !== undefined && documentId === allowed } });
    let allowed = "";
    seatRestDoor(repo, store);
    const held = repo.create<Doc>({ notes: { secret: "the vessel's own" } });
    const open = repo.create<Doc>({ notes: { shared: "an island may read" } });
    allowed = open.documentId;
    await repo.flush();
    const channel = new MessageChannel();
    closing.push(() => { channel.port1.close(); channel.port2.close(); });
    attachMessageChannelSync(repo, channel.port1);
    const peer = new Repo({ network: [new MessageChannelNetworkAdapter(channel.port2)], shareConfig: { announce: async () => false, access: async () => false } });
    await until("the peer met the vessel", () => repo.peers.includes(peer.peerId));
    const door = islandRestDoor(channel.port2);
    expect((await door.storage.loadRange([open.documentId, "snapshot"])).length).toBeGreaterThan(0);
    await expect(door.storage.loadRange([held.documentId, "snapshot"])).rejects.toThrow(/rest-access-refused/);
    await expect(door.storage.save([held.documentId, "incremental", "ef".repeat(32)], new Uint8Array([1, 2, 3]))).rejects.toThrow(/rest-access-refused/);
    await expect(door.storage.removeRange([held.documentId, "snapshot"])).rejects.toThrow(/rest-access-refused/);
    await expect(door.storage.load(["vessel-secret", "key", "ab"])).rejects.toThrow(/rest-key-refused/);
    await expect(door.storage.loadRange([open.documentId])).rejects.toThrow(/rest-key-refused/);
    await expect(door.storage.save([open.documentId, "incremental", "../../escape"], new Uint8Array([1]))).rejects.toThrow(/rest-key-refused/);
    expect(store.cold(held.documentId)?.notes).toEqual({ secret: "the vessel's own" });
    expect(store.keysOf(held.documentId).some((k) => k.includes("ef".repeat(32)))).toBe(false);
  });

  test("R11: the island's storage id and sync states never cross", async () => {
    const vessel = standVessel();
    const vesselId = await vessel.repo.storageId();
    const island = await standIsland(vessel);
    const far = await standFar(vessel);
    const handle = island.repo.create<Doc>({ notes: { a: "x" } });
    await island.repo.flush();
    const theirs = await far.repo.find<Doc>(handle.url);
    theirs.change((d) => { d.notes["b"] = "y"; });
    await until("the far edit reached the island", () => notesOf(handle)["b"] === "y");
    await island.repo.flush();
    expect(await island.repo.storageId(), "the island read the vessel's storage id as its own").not.toBe(vesselId);
    expect(new TextDecoder().decode(vessel.store.data.get("storage-adapter-id")!)).toBe(vesselId);
    const islandId = String(await island.repo.storageId());
    const islandSyncStates = [...vessel.store.data.keys()].filter((k) => k.includes("sync-state") && k.endsWith(islandId));
    expect(islandSyncStates).toEqual([]);
  });

  test("R12: a document the vessel's own code found never releases", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: { a: "x" } });
    await island.repo.flush();
    const far = await standFar(vessel);
    await far.repo.find<Doc>(handle.url);
    expect(vessel.relay.relays(handle.documentId)).toBe(true);
    const mine = await vessel.repo.find<Doc>(handle.url);
    expect(vessel.relay.relays(handle.documentId), "the vessel's own find left the document a relay").toBe(false);
    await far.leave();
    await turns();
    expect(holdsOpen(vessel, handle.documentId), "the vessel dropped a document its own code holds").toBe(true);
    // The handle the vessel's code holds still syncs and still rests.
    mine.change((d) => { d.notes["vessel"] = "written by the vessel's own code"; });
    await until("the vessel's edit reached the island", () => notesOf(handle)["vessel"] === "written by the vessel's own code");
    await vessel.repo.flush();
    expect(vessel.store.cold(handle.documentId)?.notes).toMatchObject({ vessel: "written by the vessel's own code" });
  });

  test("R15 RED: a document nobody holds settles as unavailable while islands stand on the door", async () => {
    const vessel = standVessel();
    await standIsland(vessel);
    await standIsland(vessel);
    const absent = (): AutomergeUrl => generateAutomergeUrl();
    await expect(vessel.repo.find(absent()), "the vessel's own search").rejects.toThrow(/unavailable/);
    const far = await standFar(vessel);
    await expect(far.repo.find(absent()), "a far peer's ask, answered through the vessel").rejects.toThrow(/unavailable/);
  });

  test.each([
    ["R19 RED: a yes that lands while the holder still seats the asker", true],
    ["R19 CONTROL: a yes that lands once the asker sits", false],
  ])("%s carries the document to a search already refused", async (_name, whileSeating) => {
    let contracted = false;
    let judged = 0;
    let seat!: () => void;
    const seated = new Promise<void>((resolve) => { seat = resolve; });
    class SlowSeatStorage extends MemoryStorage {
      override async load(key: StorageKey) { if (key.includes("sync-state")) await seated; return super.load(key); }
    }
    if (!whileSeating) seat();
    const holder: Repo = openRepo({ storage: new SlowSeatStorage(), network: [], signer: null, share: shareConfigOf(async () => contracted, (verdict) => { if (verdict.documentId === ford.documentId) judged++; }) });
    const ford = holder.create<Doc>({ notes: { ford: "salt" } });
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const channel = new MessageChannel();
    closing.push(() => { channel.port1.close(); channel.port2.close(); });
    const refusals: string[] = [];
    channel.port1.addEventListener("message", (e) => { const m = e.data as { type?: string; documentId?: string }; if (m?.type === "doc-unavailable" && m.documentId === ford.documentId) refusals.push(m.type); });
    vessel.repo.networkSubsystem.addNetworkAdapter(new MessageChannelNetworkAdapter(channel.port1));
    holder.networkSubsystem.addNetworkAdapter(new MessageChannelNetworkAdapter(channel.port2));
    await until("the holder read its first verdicts of the asker", () => judged >= 2);
    const asked = island.repo.find<Doc>(ford.url).catch(() => null);
    if (!whileSeating) { await asked; await until("the holder refused the asker", () => refusals.length === 1); }
    const before = judged;
    contracted = true;
    holder.shareConfigChanged();
    await until("the holder read its verdicts again", () => judged === before + 2);
    seat();
    await until("the document reached the island", () => (island.repo.handles[ford.documentId]?.doc() as Doc | undefined)?.notes?.["ford"] === "salt");
    expect(notesOf(await island.repo.find<Doc>(ford.url))).toEqual({ ford: "salt" });
  });

  test("R16: the vessel's search for a document an island made stays open until its first save lands, then finds it", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    let open!: () => void;
    vessel.store.gate = new Promise<void>((resolve) => { open = resolve; });
    const handle = island.repo.create<Doc>({ notes: { fresh: "not yet at rest" } });
    let ended = "open";
    const finding = vessel.repo.find<Doc>(handle.url).then((found) => { ended = "found"; return found; }, (e: unknown) => { ended = "absent"; throw e; });
    await turns();
    expect(ended, "a document an island holds read as absent").toBe("open");
    vessel.store.gate = null;
    open();
    expect(notesOf(await finding)).toEqual({ fresh: "not yet at rest" });
  });

  test("R17 CONTROL: a document the store held never opens in an island that did not open it", async () => {
    const store = new MemoryStorage();
    const first = standVessel(store);
    const made = first.repo.create<Doc>({ notes: { rested: "before the island stood" } });
    await first.repo.flush();
    const vessel = standVessel(store);
    const island = await standIsland(vessel);
    expect(notesOf(await vessel.repo.find<Doc>(made.url))).toEqual({ rested: "before the island stood" });
    await turns();
    expect(island.repo.handles[made.documentId], "the vessel pushed a document the island never opened").toBeUndefined();
  });

  test("R18 RED: loads the store holds back stop no other document's search", async () => {
    const vessel = standVessel();
    await standIsland(vessel);
    let open!: () => void;
    vessel.store.loading = new Promise<void>((resolve) => { open = resolve; });
    const held = Array.from({ length: 12 }, () => vessel.repo.find(generateAutomergeUrl()).then(() => "found", () => "absent"));
    await turns(4);
    vessel.store.loading = null;
    await expect(vessel.repo.find(generateAutomergeUrl())).rejects.toThrow(/unavailable/);
    open();
    expect(new Set(await Promise.all(held))).toEqual(new Set(["absent"]));
  });

  test("R13: the engine's Repo grew no opener past the list the relay reads", () => {
    expect(Object.getOwnPropertyNames(Repo.prototype).sort()).toEqual([...REPO_METHODS_READ].sort());
  });
});

describe("a receipt for a document its island rests", () => {
  const askFor = (handle: DocHandle<Doc>, requestId: string) =>
    ({ type: "receipt:request" as const, requestId, documentIds: [handle.documentId], heads: { [handle.documentId]: A.getHeads(handle.doc()!) } });

  test("B1 RED: the receipt issues with the vessel opening nothing, after the island handed over an edit it had not saved", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    // No flush follows this edit: the island's engine still holds it when the receipt asks.
    handle.change((d) => { d.notes["unsaved"] = "in the island's engine alone"; });
    expect(await answerReceiptWithHeads(vessel.repo, askFor(handle, "b1"), island.repo.peerId)).toEqual({ issued: true });
    expect(vessel.store.cold(handle.documentId)?.notes, "the receipt ran ahead of the save").toEqual({ unsaved: "in the island's engine alone" });
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);
    expect(vessel.loads).toEqual([]);
  });

  test("B2 RED: a write that fails on disk refuses the receipt by name, and the next receipt issues once the disk writes again", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    vessel.store.failing = "EIO: the disk refused the write";
    handle.change((d) => { d.notes["first"] = "written while the disk failed"; });
    const refused = await answerReceiptWithHeads(vessel.repo, askFor(handle, "b2"), island.repo.peerId);
    expect(refused.issued).toBe(false);
    expect(refused.why).toMatch(/save-failed-at-rest: .*EIO: the disk refused the write/);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({});

    vessel.store.failing = null;
    handle.change((d) => { d.notes["second"] = "written after the disk healed"; });
    expect(await answerReceiptWithHeads(vessel.repo, askFor(handle, "b2b"), island.repo.peerId)).toEqual({ issued: true });
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ first: "written while the disk failed", second: "written after the disk healed" });
  });

  test("B3: an island that goes before it hands its bytes over leaves the receipt stalled", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    let open!: () => void;
    vessel.store.gate = new Promise<void>((resolve) => { open = resolve; });
    handle.change((d) => { d.notes["late"] = "never handed over"; });
    const ask = askFor(handle, "b3");
    const answering = answerReceiptWithHeads(vessel.repo, ask, island.repo.peerId);
    await turns();
    island.close();
    vessel.store.gate = null;
    open();
    const answer = await answering;
    expect(answer.issued).toBe(false);
    expect(answer.why).toMatch(/went before it handed its bytes over|save-failed-at-rest/);
  });

  test("B4: receiptInStore opens no handle for the document, and a save the sealed store holds in memory still refuses", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["a"] = "x"; });
    const heads = { [handle.documentId]: A.getHeads(handle.doc()!) };
    const leg = { ready: Promise.resolve(island.repo.peerId), onClose: () => () => {} };
    await receiptInStore(vessel.repo, [handle.documentId], leg, heads, { heldOf: () => null, looseOf: () => 0 });
    expect(holdsOpen(vessel, handle.documentId), "the receipt opened the island's document on the vessel").toBe(false);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ a: "x" });
    await expect(receiptInStore(vessel.repo, [handle.documentId], leg, heads, { heldOf: () => "save-unsealed", looseOf: () => 1 }))
      .rejects.toThrow(/save-rests-in-memory/);
  });
});

describe("the vessel asks the holders, and only a living holder vouches for heads", () => {
  const askFor = (handle: DocHandle<Doc>, requestId: string) =>
    ({ type: "receipt:request" as const, requestId, documentIds: [handle.documentId], heads: { [handle.documentId]: A.getHeads(handle.doc()!) } });

  /** An island on the vessel's door that holds nothing and answers no word of the door. */
  async function standMute(vessel: Vessel): Promise<void> {
    const channel = new MessageChannel();
    attachMessageChannelSync(vessel.repo, channel.port1);
    const mute = makeIslandRepo({ docsPort: channel.port2 });
    closing.push(() => { channel.port2.close(); channel.port1.close(); });
    await until("the mute island met the vessel", () => vessel.repo.peers.includes(mute.peerId));
  }

  test("B5 RED: a silent island that holds nothing delays no other document's receipt", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    await standMute(vessel);
    const saved = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    saved.change((d) => { d.notes["a"] = "x"; });
    let answer: { issued: boolean } | undefined;
    void answerReceiptWithHeads(vessel.repo, askFor(saved, "b5"), island.repo.peerId).then((a) => { answer = a; });
    await until("the receipt of a held document issues past the silent island", () => answer !== undefined);
    expect(answer).toEqual({ issued: true });

    // A fresh document has saved nothing yet, so the ledger names nobody: the asker alone gets asked.
    const fresh = island.repo.create<Doc>({ notes: { b: "y" } });
    let second: { issued: boolean } | undefined;
    void answerReceiptWithHeads(vessel.repo, askFor(fresh, "b5b"), island.repo.peerId).then((a) => { second = a; });
    await until("the receipt of a fresh document issues past the silent island", () => second !== undefined);
    expect(second).toEqual({ issued: true });
    expect(vessel.store.cold(fresh.documentId)?.notes).toEqual({ b: "y" });
  });

  test("B6 RED: heads whose island went before saving them read unvouched, though earlier saves landed", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    let open!: () => void;
    vessel.store.gate = new Promise<void>((resolve) => { open = resolve; });
    handle.change((d) => { d.notes["lost"] = "never saved"; });
    const ask = askFor(handle, "b6");
    island.close();
    await until("the vessel hears the island's port close", () => !vessel.repo.peers.includes(island.repo.peerId));
    vessel.store.gate = null; open();
    const answer = await answerReceiptWithHeads(vessel.repo, ask);
    expect(answer.issued).toBe(false);
    expect(answer.why).toMatch(/no living island says its copy of .* holds the heads/);
    expect((await vessel.door.rests(handle.documentId, { heads: ask.heads[handle.documentId]! })).vouched).toBe(false);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({});
  });

  test("C0: two islands hold one document; a read asks one of them", async () => {
    let reads = 0;
    standRestReader("counted", () => { reads++; return "read"; });
    const vessel = standVessel();
    const first = await standIsland(vessel);
    const second = await standIsland(vessel);
    const handle = first.repo.create<Doc>({ notes: { a: "x" } });
    await first.repo.flush();
    const other = await second.repo.find<Doc>(handle.url);
    await other.whenReady();
    await until("the ledger names both holders", () => vessel.door.ledger.holders(handle.documentId).length === 2);
    expect(await vessel.door.read(handle.documentId, "counted")).toEqual({ value: "read" });
    expect(reads).toBe(1);
  });
});

describe("the vessel reads a document through the island that holds it", () => {
  test("C1: bytes and a named reader's value cross; the vessel opens nothing; each failure names itself", async () => {
    standRestReader("note-count", (doc) => Object.keys((doc as Doc).notes).length);
    standRestReader("throws", () => { throw new Error("the reader broke"); });
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["a"] = "x"; d.notes["b"] = "y"; });

    expect(await vessel.door.read(handle.documentId, "note-count")).toEqual({ value: 2 });
    const bytes = await vessel.door.read(handle.documentId, REST_READS_BYTES);
    expect((A.load<Doc>((bytes as { value: Uint8Array }).value)).notes).toEqual({ a: "x", b: "y" });
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);
    expect(vessel.loads).toEqual([]);

    expect(await vessel.door.read(handle.documentId, "no-such-reader")).toEqual({ refusal: expect.stringMatching(/^rest-reader-unnamed: .*"no-such-reader"/) });
    expect(await vessel.door.read(handle.documentId, "throws")).toEqual({ refusal: "rest-reader-fault: the reader broke" });
    expect(await vessel.door.read("4NMNnkMhL8jXrdJ9jamS58PAVdXu", "note-count")).toEqual({ refusal: expect.stringMatching(/^rest-document-unheld: /) });

    island.close();
    await until("the vessel hears the island's port close", () => !vessel.repo.peers.includes(island.repo.peerId));
    expect(await vessel.door.read(handle.documentId, "note-count")).toEqual({ refusal: expect.stringMatching(/^rest-(document-unheld|island-gone): /) });
  });

  test("C2: a landed save tells the vessel's listeners, a refused one tells nobody, and the ledger lists held documents", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const saved: string[] = [];
    const stop = vessel.door.onSaved((documentId) => saved.push(documentId));
    const handle = island.repo.create<Doc>({ notes: {} });
    await island.repo.flush();
    expect(saved).toContain(handle.documentId);
    expect(vessel.door.ledger.documents()).toEqual([handle.documentId]);

    saved.length = 0;
    vessel.store.failing = "EIO";
    handle.change((d) => { d.notes["a"] = "x"; });
    await island.repo.flush().catch(() => {});
    expect(saved).toEqual([]);
    vessel.store.failing = null;
    stop();
    island.close();
    await until("the ledger drops the closed island", () => vessel.door.ledger.documents().length === 0);
  });
});

describe("one flush covers the vessel's copies and the islands' documents", () => {
  test("C3: an island's unsaved edit rests after the flush, and a refused write throws naming its document", async () => {
    const vessel = standVessel();
    const island = await standIsland(vessel);
    const own = vessel.repo.create<Doc>({ notes: { mine: "the vessel's own" } });
    const handle = island.repo.create<Doc>({ notes: {} });
    handle.change((d) => { d.notes["a"] = "unsaved"; });
    await flushRepoAndDoor(vessel.repo, [own.documentId, handle.documentId]);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ a: "unsaved" });
    expect(vessel.store.cold(own.documentId)?.notes).toEqual({ mine: "the vessel's own" });
    expect(holdsOpen(vessel, handle.documentId)).toBe(false);

    handle.change((d) => { d.notes["b"] = "unsaved too"; });
    await flushRepoAndDoor(vessel.repo);
    expect(vessel.store.cold(handle.documentId)?.notes).toEqual({ a: "unsaved", b: "unsaved too" });

    vessel.store.failing = "EIO: the disk refused the write";
    handle.change((d) => { d.notes["c"] = "refused"; });
    await expect(flushRepoAndDoor(vessel.repo, [handle.documentId])).rejects.toThrow(new RegExp(`rest-store-fault: ${handle.documentId} .*EIO`));
    vessel.store.failing = null;
  });
});

const BUILT = new URL("../dist/island-repo.js", import.meta.url).href;
/** An island thread over the rest door: it mints one document and writes to it without pause, naming each write it made. */
const WRITING_ISLAND = `
const { parentPort } = require("node:worker_threads");
import(${JSON.stringify(BUILT)}).then(({ makeIslandRepo }) => {
  parentPort.once("message", ({ port }) => {
    const repo = makeIslandRepo({ docsPort: port, restDoor: true });
    const handle = repo.create({ notes: {} });
    parentPort.postMessage({ type: "test:doc", documentId: handle.documentId, peerId: repo.peerId });
    let n = 0;
    const write = () => {
      handle.change((d) => { d.notes["n" + n] = "x".repeat(2000); });
      parentPort.postMessage({ type: "test:wrote", n: n++ });
      setImmediate(write);
    };
    write();
  });
});
`;

describe("a killed island thread", () => {
  test("R14: the store loads what landed, the ledger drops the dead island, and the vessel never opened its document", async () => {
    const vessel = standVessel();
    const channel = new MessageChannel();
    closing.push(() => { channel.port1.close(); });
    attachMessageChannelSync(vessel.repo, channel.port1);
    const worker = new Worker(WRITING_ISLAND, { eval: true });
    closing.push(() => { void worker.terminate(); });
    let documentId = "", peerId = "", wrote = -1;
    worker.on("message", (m: { type?: string; documentId?: string; peerId?: string; n?: number }) => {
      if (m.type === "test:doc") { documentId = m.documentId!; peerId = m.peerId!; }
      if (m.type === "test:wrote") wrote = m.n!;
    });
    worker.postMessage({ port: channel.port2 }, [channel.port2 as never]);
    await until("the island wrote and rested some of it", () => wrote >= 40 && documentId !== "" && vessel.store.keysOf(documentId).length > 0, 20_000);
    expect(vessel.door.ledger.holders(documentId)).toEqual([peerId]);

    await worker.terminate();
    await until("the ledger dropped the dead island", () => vessel.door.ledger.holders(documentId).length === 0);
    await turns();
    // Every chunk at rest loads, and the notes read as an unbroken run from the first write.
    const rested = Object.keys(vessel.store.cold(documentId)!.notes);
    expect(rested.length).toBeGreaterThan(0);
    expect(rested.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))).toEqual(rested.map((_, i) => `n${i}`));
    expect(holdsOpen(vessel, documentId)).toBe(false);
    expect(vessel.loads).toEqual([]);
  });
});
