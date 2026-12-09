/**
 * working-document-resolve — a wiki's working slot mounts the NAMED document or refuses by name.
 *
 * Driven over real Repos. A document whose delivery over a network adapter takes longer than any clock the
 * resolve once carried still mounts at its named url; a document the library answers unavailable refuses with
 * WorkingDocumentUnavailableRefusal, and no other document stands in its place. No clock decides: unknown means wait.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { MessageChannel } from "node:worker_threads";
import { Repo, parseAutomergeUrl } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { mountWikiSlot } from "../src/open-vessel-core.js";
import { DocumentUnavailableRefusal, findOrThrow, WorkingDocumentUnavailableRefusal } from "../src/find-or-throw.js";
import { wikiBagUri, wikiSlotUri } from "../src/wiki-recipe.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";

const catalogIds = new WeakMap<Repo, string>();
/** Longer than every clock the resolve once carried (8 s peer, 60 s hang) and than the measured 124 s daemon-doc sync. */
const PAST_EVERY_FORMER_BOUND_MS = 125_000;
afterEach(() => { vi.useRealTimers(); });

function keelOver(repo: Repo) {
  const catalogHandle = repo.create<LarDoc>(emptyLarDoc());
  catalogIds.set(repo, parseAutomergeUrl(catalogHandle.url).documentId as string);
  return {
    repo,
    catalogHandle,
    waitHandle: async <T>(url: string) => repo.find(url as never) as unknown as Promise<T>,
    tempStore: () => new MemoryTiddlerStore(),
  } as never;
}

describe("a working slot resolves its named document", () => {
  test("a document whose delivery takes longer than any former bound still mounts at its named url, and mints no substitute", async () => {
    const holder = new Repo({ network: [] });
    const working = holder.create<LarDoc>(emptyLarDoc());
    working.change((doc) => { doc.tiddlers["lar:///late/seed"] = { tiddler: { title: "lar:///late/seed", text: "from the holder" } } as never; });
    const { port1, port2 } = new MessageChannel();
    // The holder's replies cross a link the test holds shut: the document arrives only after the mount waited past every
    // former bound.
    let open = false;
    const queued: Array<() => void> = [];
    class SlowAdapter extends MessageChannelNetworkAdapter {
      override send(message: Parameters<MessageChannelNetworkAdapter["send"]>[0]): void { if (open) super.send(message); else queued.push(() => super.send(message)); }
    }
    holder.networkSubsystem.addNetworkAdapter(new SlowAdapter(port2 as never));
    const mounter = new Repo({ network: [new MessageChannelNetworkAdapter(port1 as never)] });
    const wiki = mounter.create<LarDoc>(emptyLarDoc());
    const draft = mounter.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const named = new Set([working.url, wiki.url, draft.url].map((url) => parseAutomergeUrl(url).documentId as string));
    const mounting = mountWikiSlot(
      keelOver(mounter), composite,
      { wikiSlug: "late", wikiKey: wiki.url, wikiBagId: wikiBagUri("late"), draftBagId: wikiSlotUri("late", "draft") },
      async () => draft.url, async () => working.url, wiki,
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval"] });
    await vi.advanceTimersByTimeAsync(PAST_EVERY_FORMER_BOUND_MS);
    vi.useRealTimers();
    let settled = false;
    void mounting.then(() => { settled = true; }, () => { settled = true; });
    await new Promise((resolve) => setImmediate(resolve));
    expect(settled, "a clock ended the mount before its document arrived").toBe(false);
    expect(composite.hasBag(wikiSlotUri("late", "working")), "the slot mounted before its document arrived").toBe(false);
    open = true;
    for (const send of queued.splice(0)) send();
    await mounting;
    const store = composite.storeForBag(wikiSlotUri("late", "working"));
    expect((await store!.get("lar:///late/seed"))?.tiddler.text).toBe("from the holder");
    const strangers = Object.keys(mounter.handles).filter((id) => !named.has(id) && id !== (catalogIds.get(mounter)));
    expect(strangers, "a document beyond the named ones stands").toEqual([]);
    await mounter.shutdown(); await holder.shutdown();
  }, 30_000);

  test("a document no peer holds refuses by name and creates no document", async () => {
    const origin = new Repo({ network: [] });
    const missing = origin.create<LarDoc>(emptyLarDoc()).url;
    const lone = new Repo({ network: [] });
    const wiki = lone.create<LarDoc>(emptyLarDoc());
    const draft = lone.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const handlesBefore = new Set(Object.keys(lone.handles));
    await expect(mountWikiSlot(
      keelOver(lone), composite,
      { wikiSlug: "gone", wikiKey: wiki.url, wikiBagId: wikiBagUri("gone"), draftBagId: wikiSlotUri("gone", "draft") },
      async () => draft.url, async () => missing, wiki,
    )).rejects.toBeInstanceOf(WorkingDocumentUnavailableRefusal);
    expect(composite.hasBag(wikiSlotUri("gone", "working"))).toBe(false);
    const created = Object.keys(lone.handles).filter((id) => !handlesBefore.has(id));
    // The only handle beyond the booted ones is the one the resolve asked for; no blank document stands.
    expect(created.filter((id) => id !== parseAutomergeUrl(missing).documentId && id !== catalogIds.get(lone))).toEqual([]);
    await lone.shutdown(); await origin.shutdown();
  }, 30_000);

  test("a peer that stays silent holds the resolve open: no clock refuses, however long the silence", async () => {
    vi.useFakeTimers();
    const silent = {
      findWithProgress: () => ({
        peek: () => ({ state: "loading", sources: { storage: "unavailable", sync: "pending" } }),
        subscribe: () => () => {},
      }),
      find: () => new Promise<never>(() => {}),
    } as unknown as Repo;
    let settled = false;
    void findOrThrow(silent, "automerge:silent", "a silent document").then(() => { settled = true; }, () => { settled = true; });
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
    expect(settled).toBe(false);
  });

  test("the library's unavailable answer refuses the working slot by name", async () => {
    const answered = {
      findWithProgress: () => ({ peek: () => ({ state: "unavailable", sources: { storage: "unavailable", sync: "unavailable" } }), subscribe: () => () => {} }),
      find: () => Promise.reject(new Error("Document gone is unavailable")),
    } as unknown as Repo;
    const refusal = await findOrThrow(answered, "automerge:gone", "a working slot", { refusal: WorkingDocumentUnavailableRefusal }).catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(WorkingDocumentUnavailableRefusal);
    expect(refusal).toBeInstanceOf(DocumentUnavailableRefusal);
    expect((refusal as Error).message).toContain("[document-unavailable] a working slot unavailable: doc automerge:gone was reported unavailable by every source this repo asked (storage: unavailable, sync: unavailable)");
  });
});
