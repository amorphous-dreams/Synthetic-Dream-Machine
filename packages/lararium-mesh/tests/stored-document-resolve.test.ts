/**
 * stored-document-resolve — the resolve waits on the library's events, and no clock decides absence.
 *
 * Measured on a live house after a host reboot: face h1's 22 MB daemon document needed ~124 s to sync from the vessel into
 * the daemon island, while the vessel stayed silent loading it, and the resolve's 60 s clock refused it as "not in this
 * vessel's store". No-Global-Now holds as Causal Island Law: unknown means wait. The resolve now ends on one of two events
 * only: the library delivers the document, or the library answers it unavailable, and the refusal names the sources that
 * answered.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { DocumentUnavailableRefusal, findOrThrow } from "../src/find-or-throw.js";

/** Longer than every clock the resolve once carried (8 s peer, 60 s hang) and than the measured 124 s sync. */
const PAST_EVERY_FORMER_BOUND_MS = 125_000;

class MemoryStore implements StorageAdapterInterface {
  readonly rows = new Map<string, { key: StorageKey; data: Uint8Array }>();
  async load(key: StorageKey) { return this.rows.get(key.join("\u0000"))?.data; }
  async save(key: StorageKey, data: Uint8Array) { this.rows.set(key.join("\u0000"), { key: [...key], data }); }
  async remove(key: StorageKey) { this.rows.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> { return [...this.rows.values()].filter((r) => prefix.every((p, i) => r.key[i] === p)); }
  async removeRange(prefix: StorageKey) { for (const [name, r] of [...this.rows]) if (prefix.every((p, i) => r.key[i] === p)) this.rows.delete(name); }
}

/** A store whose range reads hold until the test releases them: a cold load of any length. */
class HeldStore extends MemoryStore {
  private gate: () => void = () => {};
  private readonly opened = new Promise<void>((resolve) => { this.gate = resolve; });
  release(): void { this.gate(); }
  override async loadRange(prefix: StorageKey): Promise<Chunk[]> { await this.opened; return super.loadRange(prefix); }
}

const repos: Repo[] = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const repo of repos.splice(0)) await repo.shutdown().catch(() => {});
});
const standRepo = (storage: StorageAdapterInterface): Repo => { const repo = new Repo({ storage, network: [] }); repos.push(repo); return repo; };

/** A document written through one repo and flushed, so a fresh repo over the same rows holds it only in the store. */
async function restedUrl(rows: MemoryStore): Promise<string> {
  const writer = new Repo({ storage: rows, network: [] });
  const handle = writer.create<LarDoc>(emptyLarDoc());
  handle.change((doc) => { doc.tiddlers["lar:///stored/seed"] = { tiddler: { title: "lar:///stored/seed", text: "from the store" } } as never; });
  await writer.flush();
  await writer.shutdown();
  return handle.url;
}

/** Reads a promise's state without awaiting it. */
function watch<T>(pending: Promise<T>): () => "pending" | "resolved" | "rejected" {
  let state: "pending" | "resolved" | "rejected" = "pending";
  pending.then(() => { state = "resolved"; }, () => { state = "rejected"; });
  return () => state;
}

describe("the resolve waits on events, never on a clock", () => {
  test("a store whose load runs past every former bound still resolves, and the wait stays open the whole time", async () => {
    const rows = new MemoryStore();
    const url = await restedUrl(rows);
    const held = new HeldStore();
    for (const [name, row] of rows.rows) held.rows.set(name, row);
    vi.useFakeTimers();
    const resolving = findOrThrow(standRepo(held), url, "a stored slot");
    const state = watch(resolving);
    await vi.advanceTimersByTimeAsync(PAST_EVERY_FORMER_BOUND_MS);
    expect(state(), "a clock ended the wait while the store still loaded").toBe("pending");
    vi.useRealTimers();
    held.release();
    const handle = await resolving;
    expect(handle.doc()?.tiddlers?.["lar:///stored/seed"]).toBeDefined();
  }, 30_000);

  test("a source that never answers holds the wait open: unknown means wait, and no refusal fires", async () => {
    vi.useFakeTimers();
    const silent = {
      findWithProgress: () => ({ peek: () => ({ state: "loading", sources: { storage: "pending", sync: "pending" } }), subscribe: () => () => {} }),
      find: () => new Promise<never>(() => {}),
    } as unknown as Repo;
    const state = watch(findOrThrow(silent, "automerge:silent", "a silent document"));
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
    expect(state()).toBe("pending");
    expect(vi.getTimerCount(), "the resolve armed a clock").toBe(0);
  });
});

describe("the library's own answer refuses by name", () => {
  test("a document no source holds refuses, naming each source the library asked, never 'this vessel's store'", async () => {
    const lone = standRepo(new MemoryStore());
    const origin = new Repo({ network: [] });
    const absent = origin.create<LarDoc>(emptyLarDoc()).url;
    await origin.shutdown();
    const refusal = await findOrThrow(lone, absent, "an absent slot").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    const message = (refusal as Error).message;
    expect(message).toContain("[document-unavailable] an absent slot unavailable");
    expect(message).toContain("was reported unavailable by every source this repo asked");
    expect(message).toContain("storage: unavailable");
    expect(message).not.toContain("this vessel's store");
    expect(message).not.toMatch(/\d+ms/);
  });

  test("a library's unavailable answer refuses by name with the sources it reports", async () => {
    const answered = {
      findWithProgress: () => ({ peek: () => ({ state: "unavailable", sources: { storage: "unavailable", sync: "unavailable" } }), subscribe: () => () => {} }),
      find: () => Promise.reject(new Error("Document 4Xy is unavailable")),
    } as unknown as Repo;
    const refusal = await findOrThrow(answered, "automerge:4Xy", "a named document").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as DocumentUnavailableRefusal).answered).toBe("was reported unavailable by every source this repo asked (storage: unavailable, sync: unavailable)");
  });

  test("a failed query refuses naming the failure, not as an unavailable document", async () => {
    const failed = { find: () => Promise.reject(new Error("Document 4Xy was deleted")) } as unknown as Repo;
    const refusal = await findOrThrow(failed, "automerge:4Xy", "a deleted document").catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as Error).message).toContain("the library's query failed (Document 4Xy was deleted)");
  });
});
