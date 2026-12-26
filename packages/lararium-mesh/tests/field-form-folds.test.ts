/**
 * field-form-folds — landings 3b, 3c and 4 of research/tw5-field-forms-crdt-bindings.
 *
 * L3b CONTAINER FOLD: two vessels each add a first tag at once, so two list containers stand on one key; the form names the
 * intent, so the store folds the losing container's members into the winner (idempotent) and no draft surfaces.
 * L3c JSON TEXT FORM: a tiddler whose `type` is `application/json` rests its text as Automerge JSON, and
 * `application/x-tiddler-dictionary` as a map; two face-layout vessels navigate at once and `$:/HistoryList` holds both.
 * L4 STAMPS ALONE SURFACE NOTHING: two vessels edit DIFFERENT fields, both write `modified`; no draft surfaces. A conflict that
 * touches any other field surfaces as before, stamps riding along.
 */
import { describe, test, expect } from "vitest";
import { type DocHandle } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const door: ChangeOrigin = { kind: "lares-verb", requestId: "door" };
const island: ChangeOrigin = { kind: "tw-local", instanceId: "island" };

async function twoVessels(): Promise<{ glass: AutomergeDocStore; page: AutomergeDocStore; hg: DocHandle<LarDoc>; hp: DocHandle<LarDoc> }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const hg = await repo.create<LarDoc>(emptyLarDoc());
  const hp = await repo.clone(hg);
  return { glass: new AutomergeDocStore(hg, "working"), page: new AutomergeDocStore(hp, "working"), hg, hp };
}

const at = (store: AutomergeDocStore): { base: readonly string[] } => ({ base: store.headsNow()! });
const restOf = (handle: DocHandle<LarDoc>, title: string): Record<string, unknown> =>
  (handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[title]!.tiddler;
const JSON_TYPE = "application/json";
const DICT_TYPE = "application/x-tiddler-dictionary";
const titlesOf = (text: unknown): string[] => (JSON.parse(String(text)) as Array<{ title: string }>).map((e) => e.title);

describe("L3b the container fold", () => {
  test("RED: two vessels each add a first tag at once; both tags stand and no draft surfaces", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((c) => { heard.push(c); });
    page.onParallelDrafts((c) => { heard.push(c); });
    await glass.put({ tiddler: { title: "Note", text: "words" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "words", tags: "FromGlass" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "words", tags: ["FromPage"] } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    const live = (await glass.get("Note"))!.tiddler["tags"] as string[];
    expect([...live].sort()).toEqual(["FromGlass", "FromPage"]);
    expect((await page.get("Note"))!.tiddler["tags"]).toEqual(live);
    expect(glass.parallelDrafts("Note")).toEqual([]);
    expect(page.parallelDrafts("Note")).toEqual([]);
    expect(heard).toEqual([]);
  });

  test("the fold is idempotent: a further merge in either direction moves no head", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", text: "w" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "w", tags: "A" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "w", tags: "B" } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    hg.merge(hp);
    hp.merge(hg);
    const settledG = glass.headsNow();
    const settledP = page.headsNow();
    hg.merge(hp);
    hp.merge(hg);
    expect(glass.headsNow()).toEqual(settledG);
    expect(page.headsNow()).toEqual(settledP);
    expect([...((await page.get("Note"))!.tiddler["tags"] as string[])].sort()).toEqual(["A", "B"]);
  });

  test("a tag removed after the fold stays removed", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", text: "w" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "w", tags: "A" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "w", tags: "B" } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    hg.merge(hp);
    const folded = (await glass.get("Note"))!.tiddler["tags"] as string[];
    const kept = folded.filter((t) => t !== "B");
    await glass.put({ tiddler: { title: "Note", text: "w", tags: kept.join(" ") } }, island, at(glass));
    hp.merge(hg);
    hg.merge(hp);
    expect((await glass.get("Note"))!.tiddler["tags"]).toEqual(["A"]);
    expect((await page.get("Note"))!.tiddler["tags"]).toEqual(["A"]);
  });
});

describe("L3c the JSON text form", () => {
  test("RED: a json tiddler rests its text as Automerge JSON and reads back as TW5's text", async () => {
    const { glass, hg } = await twoVessels();
    await glass.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"A"}]' } }, island);
    expect(Array.isArray(restOf(hg, "$:/HistoryList")["text"])).toBe(true);
    expect(titlesOf((await glass.get("$:/HistoryList"))!.tiddler["text"])).toEqual(["A"]);
  });

  test("RED: a dictionary tiddler rests its text as a map", async () => {
    const { glass, hg } = await twoVessels();
    await glass.put({ tiddler: { title: "$:/palette", type: DICT_TYPE, text: "a: 1\nb: two" } }, island);
    const rest = restOf(hg, "$:/palette")["text"] as Record<string, unknown>;
    expect(typeof rest).toBe("object");
    expect(Array.isArray(rest)).toBe(false);
    expect(Object.keys(rest).sort()).toEqual(["a", "b"]);
    expect(String((await glass.get("$:/palette"))!.tiddler["text"]).split("\n").sort()).toEqual(["a: 1", "b: two"]);
  });

  test("RED: two face-layout vessels navigate at once; the history holds both, with no draft", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((c) => { heard.push(c); });
    page.onParallelDrafts((c) => { heard.push(c); });
    await glass.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"A"}]' } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"A"},{"title":"G"}]' } }, island, at(glass));
    await page.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"A"},{"title":"P"}]' } }, island, at(page));
    hg.merge(hp);
    hp.merge(hg);
    const live = titlesOf((await glass.get("$:/HistoryList"))!.tiddler["text"]);
    expect([...live].sort()).toEqual(["A", "G", "P"]);
    expect(titlesOf((await page.get("$:/HistoryList"))!.tiddler["text"])).toEqual(live);
    expect(glass.parallelDrafts("$:/HistoryList")).toEqual([]);
    expect(heard).toEqual([]);
  });

  test("RED: two vessels each create the history at once; the containers fold, both entries stand, no draft", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"G"}]' } }, island, at(glass));
    await page.put({ tiddler: { title: "$:/HistoryList", type: JSON_TYPE, text: '[{"title":"P"}]' } }, island, at(page));
    hg.merge(hp);
    hp.merge(hg);
    expect([...titlesOf((await glass.get("$:/HistoryList"))!.tiddler["text"])].sort()).toEqual(["G", "P"]);
    expect(glass.parallelDrafts("$:/HistoryList")).toEqual([]);
  });

  test("RED: two vessels set different dictionary keys at once; both keys stand, no draft", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "$:/palette", type: DICT_TYPE, text: "a: 1" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "$:/palette", type: DICT_TYPE, text: "a: 1\ng: green" } }, island, at(glass));
    await page.put({ tiddler: { title: "$:/palette", type: DICT_TYPE, text: "a: 1\np: pink" } }, island, at(page));
    hg.merge(hp);
    hp.merge(hg);
    expect(String((await glass.get("$:/palette"))!.tiddler["text"]).split("\n").sort()).toEqual(["a: 1", "g: green", "p: pink"]);
    expect(glass.parallelDrafts("$:/palette")).toEqual([]);
  });

  test("a json text that does not parse stays a register string", async () => {
    const { glass, hg } = await twoVessels();
    await glass.put({ tiddler: { title: "Broken", type: JSON_TYPE, text: "{not json" } }, island);
    expect(Array.isArray(restOf(hg, "Broken")["text"])).toBe(false);
    expect(String(restOf(hg, "Broken")["text"])).toBe("{not json");
    expect((await glass.get("Broken"))!.tiddler["text"]).toBe("{not json");
  });

  test("a plugin tiddler holds its json text whole: its bytes stay its identity", async () => {
    const { glass, hg } = await twoVessels();
    const text = '{\n    "tiddlers": {}\n}';
    await glass.put({ tiddler: { title: "$:/plugins/x/y", type: JSON_TYPE, "plugin-type": "plugin", text } }, island);
    expect(Array.isArray(restOf(hg, "$:/plugins/x/y")["text"])).toBe(false);
    expect((await glass.get("$:/plugins/x/y"))!.tiddler["text"]).toBe(text);
  });
});

describe("L4 stamps alone surface nothing", () => {
  test("RED: two vessels edit DIFFERENT fields; both land and the stamp conflict raises no draft", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((c) => { heard.push(c); });
    await glass.put({ tiddler: { title: "Note", text: "t", caption: "c", modified: "20261128100000000" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "t2", caption: "c", modified: "20261128100001000" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "t", caption: "c2", modified: "20261128100002000" } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    expect((await glass.get("Note"))!.tiddler).toMatchObject({ text: "t2", caption: "c2" });
    expect(glass.parallelDrafts("Note")).toEqual([]);
    expect(page.parallelDrafts("Note")).toEqual([]);
    expect(heard).toEqual([]);
  });

  test("a conflict on another field still surfaces, the stamps riding along", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", text: "t", modified: "20261128100000000" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "from glass", modified: "20261128100001000" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "from page", modified: "20261128100002000" } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    const drafts = glass.parallelDrafts("Note");
    expect(drafts.length).toBe(2);
    expect(drafts.every((d) => String(d.tiddler["lar-conflict-fields"]).split(" ").includes("text"))).toBe(true);
  });
});
