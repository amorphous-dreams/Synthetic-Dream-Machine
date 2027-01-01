/**
 * layer-feed: a feed that ends, for whatever reason, says so and can begin once more.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { expect, test } from "vitest";
import type { DocumentBackend, DocumentEvent } from "../src/document-backend.js";
import { layerFeeds } from "../src/layer-feed.js";
import { freshDocUrl } from "../src/layer-address.js";

/** A store that plays one list of events for each session, in turn, and refuses a batch where `refuses` says so. */
function store(...plays: readonly (readonly (DocumentEvent | "waits")[])[]) {
  let opened = 0, refuses = false; const kept: number[] = [], wake: (() => void)[] = [];
  const backend = {
    open: () => {
      const play = plays[opened++] ?? []; let closed = false, leave = (): void => {}; const left = new Promise<void>((resolve) => { leave = resolve; });
      return { events: (async function* () { for (const one of play) { if (one === "waits") await Promise.race([left, new Promise<void>((resolve) => wake.push(resolve))]); else yield one; if (closed) return; } })(), close: async () => { closed = true; leave(); } };
    },
    store: async (_id: unknown, records: readonly unknown[]) => { if (refuses) throw new Error("the face went dark"); kept.push(records.length); },
  } as unknown as Pick<DocumentBackend, "open" | "store">;
  return { backend, kept, opened: () => opened, refuse: (to: boolean) => { refuses = to; }, wake: () => wake.shift()?.() };
}
const LOADED: DocumentEvent = { type: "local-load-complete" }, words = (sequence: number): DocumentEvent => ({ type: "records", sequence, phase: "live", records: [] }), A = freshDocUrl(), G = freshDocUrl();
const heard = () => { const fell: unknown[] = []; return { fell, tell: (out: string, on: string, error: unknown) => { fell.push([out, on, error instanceof Error ? error.message : error]); } }; };

test("a session that ends by itself after its load says so, and the next call feeds from a fresh one", async () => {
  const held = store([words(1), LOADED], [words(1), LOADED, "waits"]), { fell, tell } = heard(), feeds = layerFeeds(held.backend, tell);
  await feeds.feed(A, G); await expect.poll(() => fell).toHaveLength(1); expect(fell).toEqual([[A, G, null]]);
  await feeds.feed(A, G); expect(held.opened()).toBe(2); expect(held.kept).toHaveLength(2); await feeds.feed(A, G); expect(held.opened(), "a standing feed stands").toBe(2); feeds.close();
});
test("a session that ends before its load never says its words rest", async () => {
  const held = store([words(1)], [LOADED, "waits"]), { fell, tell } = heard(), feeds = layerFeeds(held.backend, tell);
  await expect(feeds.feed(A, G)).rejects.toMatchObject({ reason: "feed-ended" }); expect(fell, "whoever asked heard it already").toEqual([]); await feeds.feed(A, G); feeds.close();
});
test("a store that refuses a late word tells the daemon, and a fresh feed takes the word", async () => {
  const held = store([LOADED, "waits", words(1)], [words(1), LOADED, "waits"]), { fell, tell } = heard(), feeds = layerFeeds(held.backend, tell);
  await feeds.feed(A, G); held.refuse(true); held.wake(); await expect.poll(() => fell).toEqual([[A, G, "the face went dark"]]);
  held.refuse(false); await feeds.feed(A, G); expect(held.kept).toHaveLength(1); feeds.close();
});
test("a feed somebody stops ends in silence once it rested, and one stopped before that refuses whoever waits", async () => {
  const held = store([LOADED, "waits"], ["waits", LOADED]), { fell, tell } = heard(), feeds = layerFeeds(held.backend, tell);
  await feeds.feed(A, G); feeds.stop(A); const waits = feeds.feed(A, G), said = expect(waits).rejects.toMatchObject({ reason: "feed-ended" }); feeds.stop(A); await said; expect(fell).toEqual([]);
});
