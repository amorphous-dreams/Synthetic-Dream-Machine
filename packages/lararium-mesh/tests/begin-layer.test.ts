/**
 * ONE DOOR BEGINS EVERY LAYER, from one shared first change, so two layers begun apart join page by page.
 * Canon: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { describe, expect, test, vi } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beganShared, beginLayer, joinLayer } from "../src/begin-layer.js";
import { emptyLarDoc, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { freshDocUrl } from "../src/layer-address.js";
import { ownEntry } from "../src/stored-value.js";
import { storedLarRecord } from "../src/stored-record.js";
import type { DocHandle } from "@automerge/automerge-repo";

const device = () => openRepo({ backend: new MemoryBackend() });
const put = (h: DocHandle<LarDoc>, title: string, text: string) => h.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text }, "hand"); });
const drop = (h: DocHandle<LarDoc>, title: string) => h.change((d) => { delete d.tiddlers[title]; });
const pages = (h: DocHandle<LarDoc>) => Object.fromEntries(Object.keys(h.doc()!.tiddlers).sort().map((t) => [t, tiddlerText(ownEntry(h.doc()!.tiddlers, t))]));

describe("beginning a layer", () => {
  test("a layer begins blank at the address asked for, or at a fresh one of its own", async () => {
    const repo = device(), url = freshDocUrl(), named = await beginLayer(repo, url), a = await beginLayer(repo), b = await beginLayer(repo);
    expect(named.url).toBe(url); expect(a.url).not.toBe(b.url); expect(pages(a)).toEqual({}); expect(beganShared(a.doc())).toBe(true);
  });
  test("a plain create begins from a first change of its own", async () => { expect(beganShared((await device().create<LarDoc>(emptyLarDoc())).doc())).toBe(false); });
  test("two devices that begin one address apart hold one document once they meet", async () => {
    const url = freshDocUrl(), one = await beginLayer(device(), url), two = await beginLayer(device(), url);
    await put(one, "fire", "bring wood"); await put(two, "tent", "borrow it"); await joinLayer(one, two);
    expect(pages(one)).toEqual({ fire: "bring wood", tent: "borrow it" });
  });
});
describe("joining a layer begun apart", () => {
  test("every page of both stands, the joined one rests untouched, and a second join moves nothing", async () => {
    const one = await beginLayer(device()), two = await beginLayer(device());
    await put(one, "fire", "bring wood"); await put(two, "tent", "borrow it");
    expect(await joinLayer(one, two)).toBe(true); expect(pages(one)).toEqual({ fire: "bring wood", tent: "borrow it" }); expect(pages(two)).toEqual({ tent: "borrow it" });
    expect(await joinLayer(one, two)).toBe(false);
  });
  test("late words arrive after the join, and a page deleted since stays deleted", async () => {
    const one = await beginLayer(device()), two = await beginLayer(device());
    await put(two, "tent", "borrow it"); await put(two, "map", "north"); await joinLayer(one, two); await drop(one, "map"); await put(two, "songs", "guitar");
    expect(await joinLayer(one, two)).toBe(true); expect(pages(one)).toEqual({ songs: "guitar", tent: "borrow it" });
  });
  test("a page both held shows one version, offers the other beside it, and says so as the join lands", async () => {
    const save = (store: AutomergeDocStore, title: string, text: string) => store.put({ tiddler: { title, text }, meta: { authority: "hand" } } as never, { kind: "local" } as never);
    const one = await beginLayer(device()), two = await beginLayer(device()), mine = new AutomergeDocStore(one), theirs = new AutomergeDocStore(two), heard: string[] = [];
    await save(mine, "map", "mine"); await save(theirs, "map", "theirs"); await save(mine, "list", "wood"); await save(theirs, "list", "wood"); await save(theirs, "tent", "borrow it");
    mine.onParallelDrafts(({ title }) => { heard.push(title); });
    await joinLayer(one, two);
    expect(mine.parallelDrafts("map").map((draft) => draft.tiddler["text"]).sort()).toEqual(["mine", "theirs"]); expect(mine.parallelDrafts("tent")).toEqual([]);
    await vi.waitUntil(() => heard.includes("map")); expect(heard).not.toContain("tent");
    expect({ sameWords: mine.parallelDrafts("list").length, heardList: heard.includes("list") }).toEqual({ sameWords: 0, heardList: false });
  });
  test("a layer begun by a first change of its own refuses by code, on either side, and nothing moves", async () => {
    const repo = device(), one = await beginLayer(repo), stray = await repo.create<LarDoc>(emptyLarDoc());
    await put(one, "fire", "bring wood"); await put(stray, "tent", "borrow it");
    await expect(joinLayer(one, stray)).rejects.toMatchObject({ reason: "layer-begun-apart" }); await expect(joinLayer(stray, one)).rejects.toMatchObject({ reason: "layer-begun-apart" });
    expect(pages(one)).toEqual({ fire: "bring wood" }); expect(pages(stray)).toEqual({ tent: "borrow it" });
  });
});
