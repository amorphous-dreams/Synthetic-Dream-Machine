/**
 * late-words: a page written beside a retire stands its wiki again, on every device of the face alike.
 *
 * Two devices hold one face's catalog and one wiki's working layer. One retires the wiki while the other writes.
 */
import { afterEach, describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { plainField } from "@lararium/mesh/stored-value";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { buildEffectRecordTiddler } from "@lararium/mesh/effect-record";
import type { DocHandle } from "@lararium/mesh/automerge";
import { retiredWikis } from "@lararium/tw5";
import { watchLateWords } from "../src/late-words.js";
import { memoryRepo } from "./memory-repo.js";

const SLUG = "garden", GARDEN = wikiBagUri(SLUG), RECIPE = recipeUri("catalog", SLUG), CANON = "automerge:first", LEFT = `${GARDEN}/canon/first`;
const put = (at: DocHandle<LarDoc>, title: string, fields: Record<string, string>) => at.change((d) => { d.tiddlers[title] = storedLarRecord(title, fields, "test"); });
const names = (at: DocHandle<LarDoc>) => [GARDEN, RECIPE].map((title) => at.doc()?.tiddlers[title] !== undefined);
const stops: (() => void)[] = [];
afterEach(() => { for (const stop of stops.splice(0)) stop(); });

/** A retired garden: the canon it left stays named, its layer stands empty. */
async function retired() {
  const repo = memoryRepo(), catalog = await repo.create<LarDoc>(emptyLarDoc()), layer = await repo.create<LarDoc>(emptyLarDoc());
  await put(catalog, LEFT, { text: CANON, kind: "retired-canon" });
  const faults: string[] = [], asked: string[] = [];
  const watch = (at = catalog, own: DocHandle<LarDoc> | null = layer) => {
    const late = watchLateWords({ catalog: at, layer: async (slug) => { asked.push(slug); return own; }, fault: (slug, e) => { faults.push(`${slug}: ${String(e)}`); } });
    stops.push(late.stop);
    return late;
  };
  return { repo, catalog, layer, watch, faults, asked };
}

describe("a page written beside a retire", () => {
  test("stands the wiki again on the canon it left, whether the page waits already or arrives later", async () => {
    const early = await retired(); await put(early.layer, "late page", { text: "words" });
    await early.watch().read();
    expect([names(early.catalog), plainField(early.catalog.doc()?.tiddlers[GARDEN], "text")]).toEqual([[true, true], CANON]);
    const later = await retired(), late = later.watch(); await late.read();
    expect(names(later.catalog)).toEqual([false, false]);
    await put(later.layer, "late page", { text: "words" }); await late.read();
    expect([names(later.catalog), later.faults]).toEqual([[true, true], []]);
  });

  test("two devices that each stand it write one answer, and a second reading writes nothing", async () => {
    const a = await retired(); await put(a.layer, "late page", { text: "words" });
    const other = await a.repo.clone(a.catalog), own = await a.repo.clone(a.layer);
    await a.watch().read(); await a.watch(other, own).read();
    const said = (at: DocHandle<LarDoc>) => [GARDEN, RECIPE].map((title) => JSON.stringify(at.doc()?.tiddlers[title]));
    expect(said(other)).toEqual(said(a.catalog));
    await a.catalog.merge(other);
    const heads = a.catalog.heads(); await a.watch().read();
    expect([retiredWikis(a.catalog), a.catalog.heads()]).toEqual([[], heads]);
  });
});

describe("a retired wiki stays retired", () => {
  test("where its layer holds nothing, or the house's own effect record alone", async () => {
    const r = await retired(), bag = wikiSlotUri(SLUG, "working");
    await r.watch().read();
    const effect = buildEffectRecordTiddler({ eventId: "e1", archivalVerb: "accession", actionVerb: "ADD" as never, requestId: "r", bag, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" });
    await r.layer.change((d) => { d.tiddlers[effect.tiddler.title] = effect as never; }); await r.watch().read();
    expect([names(r.catalog), r.asked.length > 0, r.faults]).toEqual([[false, false], true, []]);
  });

  test("a bag dropped from under a standing recipe, and a canon a new making followed, name no retired wiki", async () => {
    const dropped = await retired(); await put(dropped.catalog, RECIPE, { text: "" }); await put(dropped.layer, "a page", { text: "words" });
    await dropped.watch().read();
    expect([names(dropped.catalog), dropped.asked]).toEqual([[false, true], []]);
    const followed = await retired(); await put(followed.catalog, LEFT, { text: CANON, "remade-to": "automerge:second" });
    expect(retiredWikis(followed.catalog)).toEqual([]);
  });

  test("a layer that will not open names its wiki as waiting, and the next change asks again", async () => {
    const r = await retired(); let shut = true; await put(r.layer, "late page", { text: "words" });
    const faults: string[] = [], late = watchLateWords({ catalog: r.catalog, layer: async () => { if (shut) throw new Error("shut"); return r.layer; }, fault: (slug) => { faults.push(slug); } });
    stops.push(late.stop); await late.read();
    expect([names(r.catalog), faults]).toEqual([[false, false], [SLUG]]);
    shut = false; await put(r.catalog, "lar:///t/other", { text: "moved" }); await late.read();
    expect(names(r.catalog)).toEqual([true, true]);
  });
});
