/**
 * rotate-recipe — a fresh canon, the old one kept as a previous-canon underlay addressed by its own document id and
 * linked to the canon it followed (`rotated-from`). No counter orders the canons: no `canon/vN` address, no
 * `rotation-gen`, no `generation` in the answer.
 */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { storedRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { makeRotateRecipeReactor } from "../src/rotate-recipe.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

async function rig(meta: Record<string, unknown> = {}) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const slug = "garden";
  const wikiKey = wikiBagUri(slug);
  const recipeTitle = recipeUri("catalog", slug);
  const first = await repo.create<LarDoc>(emptyLarDoc());
  const catalogDoc = await repo.create<LarDoc>(emptyLarDoc());
  catalogDoc.change((d) => {
    d.tiddlers[recipeTitle] = storedRecord({ tiddler: { title: recipeTitle, "bag-stack": `lar:///ha.ka.ba/bags/lararium ${wikiKey}` }, ...(Object.keys(meta).length > 0 ? { meta } : {}) } as never);
    d.tiddlers[wikiKey] = storedRecord({ tiddler: { title: wikiKey, text: first.url } });
  });
  const entry = (title: string): LarTiddlerRecord | null => {
    const r = catalogDoc.doc()?.tiddlers[title] as LarTiddlerRecord | undefined;
    return r ? JSON.parse(JSON.stringify(r)) as LarTiddlerRecord : null;
  };
  const catalog = {
    handle: async () => catalogDoc,
    urlOf: async (uri: string) => (entry(uri)?.tiddler.text as string | undefined) ?? null,
    recordOf: async (title: string) => entry(title),
  } as unknown as CatalogAccessor;
  const posted: unknown[] = [];
  const rotate = makeRotateRecipeReactor({ repo, catalog, post: (m: unknown) => { posted.push(m); } } as never);
  return { slug, wikiKey, recipeTitle, first, entry, rotate, posted };
}

describe("rotate-recipe names each previous canon by its document id and links the chain", () => {
  test("RED: a wiki another face shared rotates by its maker's hand alone, and nothing moves", async () => {
    const r = await rig({ shareHanded: "yes", shareHandle: "garden", shareMaker: "f".repeat(64) }), before = r.entry(r.wikiKey)?.tiddler["text"];
    await expect(r.rotate({ slug: r.slug }, {} as VerbContext)).rejects.toThrow(/not-the-owner: another face shared "garden"/);
    expect([r.entry(r.wikiKey)?.tiddler["text"], r.posted]).toEqual([before, []]);
  });

  test("two rotations: each underlay rides its old doc's id; the second links the first by rotated-from; no counter rides", async () => {
    const r = await rig();
    const one = await r.rotate({ slug: r.slug }, {} as VerbContext) as Record<string, unknown>;
    const firstId = r.first.url.replace(/^automerge:/, "");
    expect(one["previousCanonUri"]).toBe(`${r.wikiKey}/canon/${firstId}`);
    expect(one).not.toHaveProperty("generation");
    expect(r.entry(r.wikiKey)?.tiddler["rotated-from"]).toBe(one["previousCanonUri"]);
    expect(r.entry(one["previousCanonUri"] as string)?.tiddler).not.toHaveProperty("rotated-from");   // the first canon followed none

    const two = await r.rotate({ slug: r.slug }, {} as VerbContext) as Record<string, unknown>;
    const secondId = String(one["newCanonDocUrl"]).replace(/^automerge:/, "");
    expect(two["previousCanonUri"]).toBe(`${r.wikiKey}/canon/${secondId}`);
    // ORDER RIDES THE LINK: the second previous canon names the first as the canon it followed.
    expect(r.entry(two["previousCanonUri"] as string)?.tiddler["rotated-from"]).toBe(one["previousCanonUri"]);
    expect(r.entry(r.wikiKey)?.tiddler["rotated-from"]).toBe(two["previousCanonUri"]);
    expect(two["stack"]).toEqual(["lar:///ha.ka.ba/bags/lararium", one["previousCanonUri"], two["previousCanonUri"], r.wikiKey]);
    for (const title of [r.wikiKey, r.recipeTitle, one["previousCanonUri"] as string, two["previousCanonUri"] as string]) {
      const fields = r.entry(title)?.tiddler ?? {};
      expect(fields).not.toHaveProperty("rotation-gen");
      expect(fields).not.toHaveProperty("rotation");
      expect(JSON.stringify(fields)).not.toMatch(/\/canon\/v\d+(?![A-Za-z0-9])/); // a counter segment, never a document id that opens on "v<digit>"
    }
  });
});
