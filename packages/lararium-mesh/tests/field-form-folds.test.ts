/**
 * field-form-folds — landings 3b, 3c and 4 of research/tw5-field-forms-crdt-bindings (lar:///ha.ka.ba/kahua/memory/research/tw5-field-forms-crdt-bindings).
 *
 * L3b CONTAINER FOLD: two vessels each add a first tag at once, so two list containers stand on one key; the form names the
 * intent, so the store folds the losing container's members into the winner (idempotent) and no draft surfaces.
 * L3c JSON TEXT FORM: a tiddler whose `type` is `application/json` rests its text as Automerge JSON, and
 * `application/x-tiddler-dictionary` as a map; two face-layout vessels navigate at once and `$:/HistoryList` holds both.
 * L4 STAMPS ALONE SURFACE NOTHING: two vessels edit DIFFERENT fields, both write `modified`; no draft surfaces. A conflict that
 * touches any other field surfaces as before, stamps riding along.
 */
import { describe, test, expect } from "vitest";
import { Repo, type DocHandle } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";

const door: ChangeOrigin = { kind: "lares-verb", requestId: "door" };
const island: ChangeOrigin = { kind: "tw-local", instanceId: "island" };

function twoVessels(): { glass: AutomergeDocStore; page: AutomergeDocStore; hg: DocHandle<LarDoc>; hp: DocHandle<LarDoc> } {
  const repo = new Repo({ network: [] });
  const hg = repo.create<LarDoc>(emptyLarDoc());
  const hp = repo.clone(hg);
  return { glass: new AutomergeDocStore(hg, "working"), page: new AutomergeDocStore(hp, "working"), hg, hp };
}

const at = (store: AutomergeDocStore): { base: readonly string[] } => ({ base: store.headsNow()! });

describe("L3b the container fold", () => {
  test("RED: two vessels each add a first tag at once; both tags stand and no draft surfaces", async () => {
    const { glass, page, hg, hp } = twoVessels();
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
    const { glass, page, hg, hp } = twoVessels();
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
    const { glass, page, hg, hp } = twoVessels();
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

