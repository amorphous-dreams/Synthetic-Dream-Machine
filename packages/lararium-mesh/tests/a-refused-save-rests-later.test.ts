/**
 * ONE STORE FAULT NO LONGER SHUTS A DOCUMENT. Mara's disk fills while she writes, and her save reads owed. She frees some space and
 * saves again: both saves rest, with no restart, and nothing gets written twice.
 */
import { MessageChannel } from "node:worker_threads";
import { afterEach, expect, test, vi } from "vitest";
import { openRepo, owedTitles, type DocHandle, type Repo } from "../src/automerge-repo.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { portBackend, serveBackend } from "../src/backend-port.js";
import { MemoryBackend, type DocumentAddress, type DocumentBackend, type RecordBatch } from "../src/document-backend.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";

const FULL = "no space left on the device";
const hand = { kind: "test" } as never;
const words = (title: string, text: string) => ({ tiddler: { title, text } }) as never;
/** A store that takes no word while `full`, and tells which records it kept. */
class Disk extends MemoryBackend {
  full = false;
  readonly kept: string[] = [];
  override async store(id: DocumentAddress, batch: RecordBatch): Promise<void> {
    if (this.full) throw new Error(FULL);
    await super.store(id, batch);
    for (const record of batch) this.kept.push(record.kind === "commit" ? record.id : `fold ${record.head}`);
  }
}
const read = (handle: DocHandle<LarDoc>, title: string): unknown => (handle.doc()?.tiddlers[title] as { tiddler?: { text?: unknown } } | undefined)?.tiddler?.text?.toString();
const refusal = async (ask: Promise<unknown>): Promise<string> => ask.then(() => "rested", (error: unknown) => error instanceof AggregateError ? error.errors.map(String).join("; ") : String(error));
const stand = async (backend: DocumentBackend): Promise<{ repo: Repo; handle: DocHandle<LarDoc>; store: AutomergeDocStore }> => {
  const repo = openRepo({ backend }), handle = await repo.create<LarDoc>(emptyLarDoc());
  if (backend instanceof Disk) backend.kept.length = 0;   // the count starts past the document's own birth
  return { repo, handle, store: new AutomergeDocStore(handle, "lar:///ha.ka.ba/wikis/garden/working") };
};
/** One save as the house takes it: the write, then the ask whether it rests. */
const save = async (repo: Repo, handle: DocHandle<LarDoc>, store: AutomergeDocStore, title: string, text: string): Promise<void> => {
  await store.put(words(title, text), hand);
  await repo.flush([handle.documentId]);
};
const ports: MessageChannel[] = [];
afterEach(() => { for (const { port1, port2 } of ports.splice(0)) { port1.close(); port2.close(); } vi.restoreAllMocks(); });

test("Mara saves again once her disk has room, and both saves rest", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk);
  disk.full = true;
  expect(await refusal(save(repo, handle, store, "Seed", "one"))).toContain(FULL);
  expect(await refusal(save(repo, handle, store, "Leaf", "two")), "the disk stays full").toContain(FULL);
  expect(await refusal(repo.flush([handle.documentId]))).toContain(FULL);
  expect(read(handle, "Seed"), "her words stand in memory").toBe("one");

  disk.full = false;
  await store.put(words("Leaf", "two"), hand);
  await repo.flush([handle.documentId]);
  // Read back from the store alone, by a Repo that never saw her write.
  const after = await openRepo({ backend: disk }).find<LarDoc>(handle.url);
  expect([read(after, "Seed"), read(after, "Leaf")]).toEqual(["one", "two"]);
  expect(new Set(disk.kept).size, "no record rests twice").toBe(disk.kept.length);
});

test("asking whether her words rest tries again too, and lays no change", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk);
  disk.full = true;
  expect(await refusal(save(repo, handle, store, "Seed", "one"))).toContain(FULL);
  disk.full = false;
  await repo.flush([handle.documentId]);
  expect(disk.kept).toHaveLength(1);
  expect(read(await openRepo({ backend: disk }).find<LarDoc>(handle.url), "Seed")).toBe("one");
});

test("whoever holds the document follows it: a store, a listener, and a handle taken before the fault", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk), heard: string[] = [];
  store.subscribe((change) => { heard.push(`${change.title} ${change.origin.kind}`); });
  disk.full = true;
  await refusal(save(repo, handle, store, "Seed", "one"));
  disk.full = false;
  heard.length = 0;
  // Two hands write at once into the document that stopped: one through the old handle, one through its store.
  await Promise.all([handle.change((doc) => { (doc.tiddlers as Record<string, unknown>)["Root"] = { tiddler: { title: "Root", text: "three" } }; }), store.put(words("Leaf", "two"), hand)]);
  const now = await repo.find<LarDoc>(handle.url);
  expect(["Seed", "Leaf", "Root"].map((title) => read(now, title))).toEqual(["one", "two", "three"]);
  expect(["Seed", "Leaf", "Root"].map((title) => read(handle, title))).toEqual(["one", "two", "three"]);
  expect(handle.heads()).toEqual(now.heads());
  await now.change((doc) => { (doc.tiddlers["Leaf"] as unknown as { tiddler: { text: string } }).tiddler.text = "four"; });
  await store.deliveriesQuiet();
  await vi.waitFor(() => { expect(heard.filter((one) => one === "Leaf crdt-remote").length, "the store still hears its document").toBeGreaterThan(0); });
  expect(heard, "her own words come back to her as nobody else's").not.toContain("Seed crdt-remote");
});

test("a page's words follow through its port, and a neighbour's words reach the document that stopped", async () => {
  const disk = new Disk(), { handle } = await stand(disk);
  const channel = new MessageChannel(); ports.push(channel);
  let full = false;
  serveBackend({ ...bound(disk), store: (id, batch) => full ? Promise.reject(new Error(FULL)) : disk.store(id, batch) }, channel.port1 as never, () => true);
  const repo = openRepo({ backend: portBackend(channel.port2 as never) }), hers = await repo.find<LarDoc>(handle.url), store = new AutomergeDocStore(hers, "lar:///t/working");
  full = true;
  expect(await refusal(save(repo, hers, store, "Seed", "one"))).toContain(FULL);
  await handle.change((doc) => { (doc.tiddlers as Record<string, unknown>)["Stone"] = { tiddler: { title: "Stone", text: "Ben's" } }; });
  await vi.waitFor(() => { expect(read(hers, "Stone")).toBe("Ben's"); });
  full = false;
  await store.put(words("Leaf", "two"), hand);
  await vi.waitFor(() => { expect(["Seed", "Leaf", "Stone"].map((title) => read(handle, title))).toEqual(["one", "two", "Ben's"]); });
});

test("a document that owes words stays in memory when its Repo lets it go, and a Repo that ends names each title it loses", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk);
  disk.full = true;
  await refusal(save(repo, handle, store, "Seed", "one"));
  expect(owedTitles(repo)).toEqual(["Seed"]);
  expect(await refusal(repo.removeFromCache(handle.documentId))).toContain(FULL);
  expect(read(await repo.find<LarDoc>(handle.url), "Seed")).toBe("one");
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  await repo.shutdown();
  expect(said.mock.calls.map(String).join()).toContain('"Seed"');
});

test("words the store refused rest at the end where it takes them by then", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk);
  disk.full = true;
  await refusal(save(repo, handle, store, "Seed", "one"));
  disk.full = false;
  expect(disk.kept).toEqual([]);
  await repo.shutdown();
  expect(disk.kept).toHaveLength(1);
  expect(owedTitles(repo)).toEqual([]);
});

test("words a neighbour writes while the document opens again reach its listeners", async () => {
  const disk = new Disk(), { repo, handle, store } = await stand(disk), ben = await openRepo({ backend: disk }).find<LarDoc>(handle.url), heard: string[] = [];
  store.subscribe((change) => { heard.push(`${change.title} ${change.origin.kind}`); });
  disk.full = true;
  await refusal(save(repo, handle, store, "Seed", "one"));
  disk.full = false;
  const open = disk.open.bind(disk);
  vi.spyOn(disk, "open").mockImplementation((id) => { void ben.change((doc) => { (doc.tiddlers as Record<string, unknown>)["Stone"] = { tiddler: { title: "Stone", text: "Ben's" } }; }); return open(id); });
  await repo.flush([handle.documentId]);
  await vi.waitFor(() => { expect(heard).toContain("Stone crdt-remote"); });
  expect([read(handle, "Seed"), read(handle, "Stone")]).toEqual(["one", "Ben's"]);
});

function bound(backend: DocumentBackend): DocumentBackend {
  return { create: (r, o) => backend.create(r, o), open: (id) => backend.open(id), store: (id, b) => backend.store(id, b), flush: (ids) => backend.flush(ids), deleteLocal: (id) => backend.deleteLocal(id), close: () => backend.close() };
}
