/**
 * A DRAFT REMEMBERS WHICH PAGE IT LEFT (lar:///ha.ka.ba/memory/rulings/a-draft-remembers-which-page-it-left). The fork point rests beside the
 * draft in its record's `meta`, lands with the draft's words in one change, and leaves with the draft. No field of a tiddler carries it.
 */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin, ForkPoint } from "../src/tiddler-store.js";
import { oneMerge } from "../src/one-merge.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand: ChangeOrigin = { kind: "tw-local", instanceId: "ana" };
const D = "Draft of 'Soup'", open: Array<{ shutdown(): Promise<unknown> }> = [];
const draft = (text: string, more: Record<string, unknown> = {}) => ({ title: D, "draft.of": "Soup", "draft.title": "Soup", text, ...more });
const at = (n: number): ForkPoint => ({ bag: "lar:///t/working", title: "Soup", heads: [String(n).repeat(64)] });
async function layer() {
  const repo = openRepo({ backend: new MemoryBackend() }); open.push(repo);
  const handle = await repo.create<LarDoc>(emptyLarDoc()), store = new AutomergeDocStore(handle, "lar:///t/draft");
  return { repo, handle, store, fork: (title = D) => store.readNow(title).record?.meta?.fork };
}
afterEach(async () => { for (const repo of open.splice(0)) await repo.shutdown(); });

describe("a draft's fork point", () => {
  test("a write that moves the fork point alone lands, and the same one again writes nothing", async () => {
    const { store, fork } = await layer();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    await store.put({ tiddler: draft("mine"), meta: { fork: at(2) } }, hand);
    expect(fork()).toEqual(at(2));
    const heads = store.headsNow();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(2) } }, hand);
    expect(store.headsNow()).toEqual(heads);
  });

  test("a save of the draft that names no fork point leaves it standing, and an unmoved one counts as no change", async () => {
    const { store, fork } = await layer();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    const heads = store.headsNow();
    await store.put({ tiddler: draft("mine") }, hand);
    expect(store.headsNow()).toEqual(heads);
    await store.put({ tiddler: draft("mine, more") }, hand);
    await store.put({ tiddler: draft("mine, on that") }, hand, { base: heads! });
    expect(fork()).toEqual(at(1));
  });

  test("words and fork point land in one change", async () => {
    const { store, fork, handle } = await layer();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    let changes = 0; handle.on("change", () => { changes++; });
    await store.put({ tiddler: draft("caught up"), meta: { fork: at(2) } }, hand);
    expect([changes, store.readNow(D).record!.tiddler.text, fork()]).toEqual([1, "caught up", at(2)]);
  });

  test("two devices that accept one update apart hold the words once, one fork point, and no clash", async () => {
    const one = await layer();
    await one.store.put({ tiddler: draft("one\ntwo mine\nthree\n"), meta: { fork: at(1) } }, hand);
    const other = await one.repo.clone(one.handle), two = new AutomergeDocStore(other, "lar:///t/draft");
    const caught = { tiddler: draft("one\nNEW theirs\ntwo mine\nthree theirs\n"), meta: { fork: at(2) } };
    await one.store.put(caught, hand); await two.put(caught, { kind: "tw-local", instanceId: "desk" });
    one.handle.merge(other); other.merge(one.handle);
    for (const store of [one.store, two]) {
      const { record } = store.readNow(D);
      expect([record!.tiddler.text, record!.meta!.fork, store.parallelDrafts(D)]).toEqual([caught.tiddler.text, at(2), []]);
    }
  });

  test("two devices that accept two different updates end on one of the two fork points whole, the same on both", async () => {
    const one = await layer();
    await one.store.put({ tiddler: draft("one\ntwo\n"), meta: { fork: at(1) } }, hand);
    const other = await one.repo.clone(one.handle), two = new AutomergeDocStore(other, "lar:///t/draft");
    const [b, c] = [{ ...at(2), bag: "lar:///t/b" }, { ...at(3), title: "Stew" }];
    await one.store.put({ tiddler: draft("ONE\ntwo\n"), meta: { fork: b } }, hand); await two.put({ tiddler: draft("one\nTWO\n"), meta: { fork: c } }, hand);
    one.handle.merge(other); other.merge(one.handle);
    const [x, y] = [one.store, two].map((store) => store.readNow(D).record!);
    expect(y).toEqual(x);
    expect([b, c]).toContainEqual(x!.meta!.fork);
    expect(x!.tiddler.text).toBe("ONE\nTWO\n");
  });

  test("a draft leaves with its fork point: the next draft of that title begins with none, or with its own", async () => {
    const { store, fork } = await layer();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    await store.tombstone(D, hand);
    await store.put({ tiddler: draft("again") }, hand);
    expect(fork()).toBeUndefined();
    await store.tombstone(D, hand);
    await store.put({ tiddler: draft("a third time"), meta: { fork: at(3) } }, hand);
    expect(fork()).toEqual(at(3));
  });

  test("a page that drafts nothing keeps none, whether its writer copied one along or the draft itself became the page", async () => {
    const { store, fork } = await layer();
    await store.put({ tiddler: { title: "Soup", text: "saved" }, meta: { fork: at(1), changeId: "c" } }, hand);
    expect(store.readNow("Soup").record!.meta).toEqual({ changeId: "c" });
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    await store.put({ tiddler: { title: D, text: "a page of its own now" } }, hand);
    expect(fork()).toBeUndefined();
  });

  test("no field of the tiddler carries it", async () => {
    const { store } = await layer();
    await store.put({ tiddler: draft("mine"), meta: { fork: at(1) } }, hand);
    expect(store.readNow(D).record!.tiddler).toEqual(draft("mine"));
  });

  test("the page as it read at the fork point, the draft and the page now meet in a document of one tiddler", async () => {
    const { store } = await layer();
    for (let n = 0; n < 40; n++) await store.put({ tiddler: { title: `Page ${n}`, text: "words\n".repeat(20) } }, hand);
    await store.put({ tiddler: { title: "Soup", text: "one\ntwo\nthree\nfour\n", caption: "old" } }, hand);
    const heads = store.headsNow()!;
    await store.put({ tiddler: { title: "Soup", text: "one\ntwo\nthree\nFOUR theirs\n", caption: "theirs" } }, hand);
    const before = store.headsNow();
    const met = oneMerge("Soup", store.getAt("Soup", heads)!.tiddler, { title: "Soup", text: "one\nTWO mine\nthree\nfour\n", caption: "old" }, store.readNow("Soup").record!.tiddler);
    expect(met).toEqual({ merged: { title: "Soup", text: "one\nTWO mine\nthree\nFOUR theirs\n", caption: "theirs" }, conflicts: [], ours: { title: "Soup", text: "one\nTWO mine\nthree\nFOUR theirs\n", caption: "theirs" } });
    expect(store.headsNow()).toEqual(before);
    // A layer that never held those heads says so before anyone asks for the page: a miss never reads as an empty beginning.
    expect(store.holdsHeads(at(9).heads)).toBe(false);
    expect(() => store.getAt("Soup", at(9).heads)).toThrow(/outside this document's history/);
  });
});
