/** canon-under-edit.test — a page edited in a working layer covers canon whole, whatever canon says next, on the real store and floor bag. */
import { afterEach, describe, expect, test } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { settleEditsUnderCanon } from "../src/canon-under-edit.js";
import { floorBagOfTiddlers } from "../src/floor-bag.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const T = "lar:///ha.ka.ba/t/page", LAYER = "lar:///ha.ka.ba/wikis/herm/working";
const hand = { kind: "tw-local", instanceId: "test" } as const;
const page = (text: string, more: Record<string, unknown> = {}): LarTiddlerRecord => ({ tiddler: { title: T, text, ...more } });
const cut = (record: LarTiddlerRecord | null) => { const bag = floorBagOfTiddlers("lararium", record ? { [T]: record } : {}); return { bagFor: (title: string) => (bag.cidOf(title) === null ? null : bag) }; };
const repos: Repo[] = [];
afterEach(async () => { await Promise.all(repos.splice(0).map((repo) => repo.shutdown())); });

async function edited(edit: LarTiddlerRecord) {
  const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo);
  const layer = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), LAYER);
  await layer.put(edit, hand);
  return { layer, under: (canon: LarTiddlerRecord | null, more = {}) => settleEditsUnderCanon(layer, { ...cut(canon), ...more }) };
}

describe("a working copy lies over canon as a whole tiddler", () => {
  test("canon moves the same line, another line, or drops the page: the copy stands as written, nothing gets written and no draft stands", async () => {
    const { layer, under } = await edited(page("one, mended\ntwo", { caption: "mine" })), heads = layer.headsNow();
    for (const canon of [page("one\ntwo"), page("one, moved\ntwo"), page("one\ntwo, moved", { tags: "new" }), null]) expect(await under(canon)).toBe(true);
    expect(layer.headsNow()).toEqual(heads);
    expect(await layer.listVisible()).toEqual([T]);
    expect((await layer.get(T))!.tiddler).toMatchObject({ text: "one, mended\ntwo", caption: "mine" });
  });

  test("canon says the copy's own words: the copy leaves, with no mark and no draft", async () => {
    const { layer, under } = await edited(page("one, mended"));
    expect(await under(page("one, mended"))).toBe(true);
    expect(await layer.get(T)).toBeNull();
    expect(await layer.listVisible()).toEqual([]);
  });

  test("a title another layer holds above the floor rests: the copy lies over that one", async () => {
    const { layer, under } = await edited(page("same"));
    await under(page("same"), { heldBetween: () => true });
    expect((await layer.get(T))!.tiddler.text).toBe("same");
  });
});
