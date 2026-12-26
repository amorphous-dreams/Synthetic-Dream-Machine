/** canon-under-edit.test — a page edited in a working layer meets the release that rewrites it, on the real store and floor bag. */
import { afterEach, describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import * as Automerge from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { carrierHashOf } from "../src/carrier-form.js";
import { editBases, forkMarks, settleEditsUnderCanon } from "../src/canon-under-edit.js";
import { floorBagOfTiddlers } from "../src/floor-bag.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { floorBaseOf, floorDraftTitle } from "../src/floor-overlay.js";
import { OVERRIDE_BASE_META, overrideBaseOf } from "../src/override-base.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const T = "lar:///ha.ka.ba/t/page", LAYER = "lar:///ha.ka.ba/wikis/herm/working";
const hand = { kind: "tw-local", instanceId: "test" } as const;
const V1 = "title\n\na tpyo here\n\nmiddle\n\nthe old closing\n", V2 = V1.replace("the old closing", "a new closing"), V3 = V2.replace("title", "a better title");
const page = (text: string, more: Record<string, unknown> = {}): LarTiddlerRecord => ({ tiddler: { title: T, text, ...more } });
const cut = (record: LarTiddlerRecord | null) => { const bag = floorBagOfTiddlers("lararium", record ? { [T]: record } : {}); return { bagFor: (title: string) => (bag.cidOf(title) === null ? null : bag), openBase: opens }; };
/** Every version this file ever cut, by CID, as a vessel's store holds them; `lost` names one no road reaches now. */
const cas = new Map([V1, V2, V3].map((text) => [floorEnvelopeCid(page(text)), page(text)])), lost = new Set<string>();
const opens = async (cid: string): Promise<LarTiddlerRecord | null> => (lost.has(cid) ? null : cas.get(cid) ?? null);
const repos: Repo[] = [];
afterEach(async () => { await Promise.all(repos.splice(0).map((repo) => repo.shutdown())); });

/** An edit of canon V1, saved with the mark every save road gives it, then settled once under V1. */
async function edited(edit: LarTiddlerRecord, marked = true) {
  const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo);
  const handle = await repo.create<LarDoc>(emptyLarDoc()), layer = new AutomergeDocStore(handle, LAYER);
  await layer.put({ ...edit, ...(marked ? { meta: { [OVERRIDE_BASE_META]: carrierHashOf(page(V1).tiddler) } } : {}) }, hand);
  await settleEditsUnderCanon(layer, cut(page(V1)));
  return { handle, layer, under: (canon: LarTiddlerRecord | null) => settleEditsUnderCanon(layer, cut(canon)) };
}

describe("an edit meets the release that moves its page", () => {
  test("an edit saved with its hash alone takes the version standing now by CID, and a second pass writes nothing", async () => {
    const { layer, under } = await edited(page(V1.replace("tpyo", "typo")));
    const held = (await layer.get(T))!;
    expect(await opens(floorBaseOf(held)!)).toEqual(page(V1));
    expect([...editBases([held])]).toEqual([[floorBaseOf(held), T]]);
    const heads = layer.headsNow();
    await under(page(V1));
    expect(layer.headsNow()).toEqual(heads);
  });

  test("two releases rewrite the text: the edit of another field stands over both, with no draft", async () => {
    const { layer, under } = await edited(page(V1, { caption: "mine" }));
    for (const release of [V2, V3]) {
      await under(page(release));
      expect((await layer.get(T))!.tiddler).toMatchObject({ text: release, caption: "mine" });
    }
    expect(await layer.listVisible()).toEqual([T]);
  });

  test("a release and an edit both move the text: canon shows, and the edit's words stand whole in one draft", async () => {
    const { layer, under } = await edited(page(V1.replace("the old closing", "my closing")));
    await under(page(V2));
    expect(await layer.get(T)).toBeNull();
    expect((await layer.get(floorDraftTitle(T)))!.tiddler).toMatchObject({ "draft.of": T, text: V1.replace("the old closing", "my closing"), "lar-conflict-fields": "text" });
  });

  test("a second clash never writes over the draft a person has not settled: the edit waits, and stands its own once the first leaves", async () => {
    const { layer, under } = await edited(page(V1.replace("the old closing", "my closing")));
    await under(page(V2));
    await layer.put({ tiddler: page(V2.replace("a new closing", "my second closing")).tiddler, meta: forkMarks(T, page(V2)) }, hand);
    const V4 = V2.replace("a new closing", "a third closing");
    await under(page(V4));
    const draft = async () => (await layer.get(floorDraftTitle(T)))!.tiddler.text;
    expect([await draft(), (await layer.get(T))!.tiddler.text]).toEqual([V1.replace("the old closing", "my closing"), V2.replace("a new closing", "my second closing")]);
    await layer.remove(floorDraftTitle(T), hand);
    await under(page(V4));
    expect(await draft()).toBe(V2.replace("a new closing", "my second closing"));
  });

  test("an edit canon now carries whole leaves, with no draft", async () => {
    const mended = V1.replace("tpyo", "typo");
    const { layer, under } = await edited(page(mended));
    await under(page(mended));
    expect(await layer.listVisible()).toEqual([]);
  });

  test("canon drops the page: the edit stays, on its own", async () => {
    const { layer, under } = await edited(page("my words"));
    await under(null);
    const held = (await layer.get(T))!;
    expect([held.tiddler.text, overrideBaseOf(held), floorBaseOf(held)]).toEqual(["my words", null, null]);
  });

  test("a version no road reaches leaves the edit as it stands, and the edit meets canon once it opens", async () => {
    const { layer, under } = await edited(page(V1, { caption: "mine" }));
    const cid = floorBaseOf((await layer.get(T))!)!;
    lost.add(cid);
    try { await under(page(V2)); } finally { lost.delete(cid); }
    expect((await layer.get(T))!.tiddler.text).toBe(V1);
    await under(page(V2));
    expect((await layer.get(T))!.tiddler.text).toBe(V2);
  });

  test("an edit naming nothing, or whose hash names another canon, stands whole in a draft", async () => {
    const bare = await edited(page("my words"), false);
    expect([await bare.layer.get(T), (await bare.layer.get(floorDraftTitle(T)))!.tiddler.text]).toEqual([null, "my words"]);
    const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo);
    const layer = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), LAYER);
    await layer.put({ ...page("my words"), meta: { [OVERRIDE_BASE_META]: carrierHashOf(page(V1).tiddler) } }, hand);
    await settleEditsUnderCanon(layer, cut(page(V2)));
    expect([await layer.get(T), (await layer.get(floorDraftTitle(T)))!.tiddler.text]).toEqual([null, "my words"]);
  });

  test("a title another layer holds above the floor rests: the edit began from that record", async () => {
    const { layer } = await edited(page("my words"));
    const heads = layer.headsNow();
    await settleEditsUnderCanon(layer, { ...cut(page(V2)), heldBetween: () => true });
    expect(layer.headsNow()).toEqual(heads);
  });

  test("two vessels settle one release at once: the page reads alike on both and raises no draft", async () => {
    const one = await edited(page(V1, { caption: "mine" }));
    const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo);
    const handle = await repo.import<LarDoc>(Automerge.save(one.handle.doc()!)), two = new AutomergeDocStore(handle, LAYER);
    await one.under(page(V2)); await settleEditsUnderCanon(two, cut(page(V2)));
    one.handle.merge(handle); handle.merge(one.handle);
    for (const layer of [one.layer, two]) {
      expect((await layer.get(T))!.tiddler).toMatchObject({ text: V2, caption: "mine" });
      expect(layer.parallelDrafts(T)).toEqual([]);
    }
  });
});
