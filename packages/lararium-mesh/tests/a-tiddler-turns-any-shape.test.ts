/**
 * A SAVE REPLACES A TIDDLER WHOLE, so at any save its type may turn to any other and a JSON text to any keys or shape. An edit another device
 * made beside that turn never leaves unheard: it merges, or it waits as a draft in the type it was written under.
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand = { kind: "tw-local", instanceId: "hand" } as const;
const JSON_TYPE = "application/json", DICT = "application/x-tiddler-dictionary", WIKI = "text/vnd.tiddlywiki";
type Words = Record<string, string>;

/** `edit` on one device, `turn` on the other, then both meet: the page as both read it, and every draft either raised. */
async function meet(began: Words, edit: Words, turn: Words, turnFirst: boolean) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const h1 = await repo.create<LarDoc>(emptyLarDoc()), one = new AutomergeDocStore(h1, "working");
  const say = (store: AutomergeDocStore, words: Words) => store.put({ tiddler: { ...words, title: "T" } } as never, hand, { base: store.headsNow()! });
  await say(one, began);
  const h2 = await repo.clone(h1), two = new AutomergeDocStore(h2, "working");
  const drafts = new Map<string, Words>();
  for (const store of [one, two]) store.onParallelDrafts((change) => { for (const { tiddler } of change.drafts) drafts.set(tiddler.title, tiddler as never); });
  await say(turnFirst ? two : one, edit);
  await say(turnFirst ? one : two, turn);
  for (let pass = 0; pass < 3; pass++) { h1.merge(h2); h2.merge(h1); }
  const [page, other] = await Promise.all([one, two].map(async (store) => { const { title: _t, ...words } = (await store.get("T"))!.tiddler; return words as Words; }));
  expect(other, "both devices read alike").toEqual(page);
  // A wiki that opens later finds the same words by the history alone.
  const later = new Map<string, Words>(), opened = new AutomergeDocStore(await repo.clone(h1), "working");
  opened.onParallelDrafts((change) => { for (const { tiddler } of change.drafts) later.set(tiddler.title, tiddler as never); });
  opened.surfaceLost();
  const said = (held: Map<string, Words>) => [...held.values()].map(({ type, text }) => [type, text]).sort();
  expect(said(later), "a later opening finds the same drafts").toEqual(said(drafts));
  return { page: page!, drafts: said(drafts) };
}

const obj = { type: JSON_TYPE, text: '{"a":1,"b":1}' }, edited = { type: JSON_TYPE, text: '{"a":"ours","b":1}' };

describe.each([false, true])("a page turns while another device edits it (turned first: %s)", (first) => {
  test.each<[string, Words, Words, Words]>([
    ["json to wikitext", obj, edited, { type: WIKI, text: "plain words" }],
    ["json to no type at all", obj, edited, { text: "words now" }],
    ["an object to a list", obj, edited, { type: JSON_TYPE, text: '["x"]' }],
    ["json to text that parses as none", obj, edited, { type: JSON_TYPE, text: '{"a":1,' }],
    ["wikitext to json", { type: WIKI, text: "one\ntwo" }, { type: WIKI, text: "one ours\ntwo" }, { type: JSON_TYPE, text: '{"a":1}' }],
  ])("RED: %s: the turned page stands and the edit waits, in its own type", async (_name, began, edit, turn) => {
    expect(await meet(began, edit, turn, first)).toEqual({ page: turn, drafts: [[edit["type"], edit["text"]]] });
  });

  test("RED: the text leaves the page: the edit waits", async () => {
    expect(await meet({ text: "one\ntwo" }, { text: "one ours\ntwo" }, { caption: "c" }, first)).toEqual({ page: { caption: "c" }, drafts: [[undefined, "one ours\ntwo"]] });
  });

  test("a type that turns under the same words takes the edit, and no draft stands", async () => {
    expect(await meet({ type: WIKI, text: "one\ntwo" }, { type: WIKI, text: "one ours\ntwo" }, { type: "text/plain", text: "one\ntwo" }, first)).toEqual({ page: { type: "text/plain", text: "one ours\ntwo" }, drafts: [] });
  });

  test("a turn that saw the edit raises nothing", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const h1 = await repo.create<LarDoc>(emptyLarDoc()), one = new AutomergeDocStore(h1, "working");
    const say = (words: Words) => one.put({ tiddler: { ...words, title: "T" } } as never, hand, { base: one.headsNow()! });
    await say(obj); await say(edited); await say({ type: WIKI, text: "plain" });
    const heard: unknown[] = [];
    one.onParallelDrafts((change) => { heard.push(change); });
    one.surfaceLost();
    expect(heard).toEqual([]);
  });

  test("RED: two turns meet: the page shows one hand's type with that hand's words, and each draft its own", async () => {
    const ours = { text: '{"a":1}', type: JSON_TYPE }, theirs = { type: DICT, text: "a: 2" };
    const { page, drafts } = await meet({ type: WIKI, text: "one" }, ours, theirs, first);
    expect([ours, theirs]).toContainEqual(page);
    expect(drafts).toEqual([[JSON_TYPE, '{"a":1}'], [DICT, "a: 2"]].sort());
  });
});
