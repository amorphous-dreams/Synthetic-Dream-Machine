import { describe, expect, test } from "vitest";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { mountWikiSlot } from "../src/open-vessel-core.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { recipeHostFacets, wikiBagUri } from "../src/wiki-recipe.js";
import { floorCanonAddress } from "../src/house-canon-doc.js";

import type { ChangeOrigin } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

describe("working layer residency", () => {
  test("the host mount routes bagless writes into the working Repo document", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const wikiHandle = await repo.create<LarDoc>(emptyLarDoc());
    const draftHandle = await repo.create<LarDoc>(emptyLarDoc());
    const workingHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const keel = {
      repo,
      catalogHandle: await repo.create<LarDoc>(emptyLarDoc()),
      waitHandle: async <T>(url: string) => repo.find(url as never) as unknown as Promise<T>,
      tempStore: () => new MemoryTiddlerStore(),
    } as never;

    await mountWikiSlot(
      keel,
      composite,
      { ...recipeHostFacets("host"), wikiKey: wikiHandle.url },
      async () => draftHandle.url,
      async () => workingHandle.url,
      wikiHandle,
    );
    const working = recipeHostFacets("host").workingBagId;
    await composite.put({ tiddler: { title: "lar:///host/hand", text: "landed" } }, { kind: "operator-import" } as ChangeOrigin);

    expect(composite.defaultWritableBagId()).toBe(working);
    expect(Object.keys(workingHandle.doc()!.tiddlers)).toContain("lar:///host/hand");
    expect(Object.keys(wikiHandle.doc()!.tiddlers)).not.toContain("lar:///host/hand");
  });

  /**
   * HOUSE CANON TAKES NO STAND-IN (offering#/the-canon-offer, "One canon document"). A house canon bag's live document rests in
   * the Kahu realm; a vessel the realm names none to reads the bag's floor snapshot through `@floor`. So a mount of the `lares`
   * wiki with no realm document named mints no document, lays no canon layer and files no catalog entry: no registry entry can then
   * answer a door for `bags/lararium` beside the realm's standing document. Its slot bindings key on the bag's floor address, one
   * name on every boot.
   */
  async function mountOf(slug: string) {
    const repo = openRepo({ backend: new MemoryBackend() });
    const draftHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
    const keel = { repo, catalogHandle, waitHandle: async <T>(url: string) => repo.find(url as never) as unknown as Promise<T>, tempStore: () => new MemoryTiddlerStore() } as never;
    const keyedOn: string[] = [];
    const mount = await mountWikiSlot(
      keel, composite,
      recipeHostFacets(slug),
      async (address) => { keyedOn.push(address); return draftHandle.url; },
      async () => null,
    );
    return { mount, composite, catalogHandle, keyedOn };
  }

  test("the lares wiki mounted with no realm document files no catalog entry for bags/lararium", async () => {
    const lares = wikiBagUri("lararium");
    const first = await mountOf("lararium");
    expect(Object.keys(first.catalogHandle.doc()!.tiddlers)).not.toContain(lares);
    expect(first.composite.hasBag(lares)).toBe(false);          // no canon layer: the floor answers through @floor
    expect(first.mount.wikiHandle).toBeNull();
    // The bindings key on the bag's floor address, the same name on a second boot (a per-boot document would fork them).
    expect(first.keyedOn).toEqual([floorCanonAddress(lares)]);
    expect((await mountOf("lararium")).keyedOn).toEqual(first.keyedOn);
  });

  test("the herm and the lararium wiki key their layers apart, whichever canon the herm reads", async () => {
    const herm = await mountOf("herm");
    expect(herm.keyedOn).toEqual([floorCanonAddress(wikiBagUri("herm"))]);
    expect((await mountOf("lararium")).keyedOn).not.toEqual(herm.keyedOn);
  });

  test("CONTROL: a user wiki's first stand mints its canon document and files its catalog entry", async () => {
    const garden = wikiBagUri("garden");
    const { mount, composite, catalogHandle, keyedOn } = await mountOf("garden");
    expect(mount.wikiHandle).not.toBeNull();
    expect(tiddlerText(catalogHandle.doc()!.tiddlers[garden])).toBe(mount.wikiHandle!.url);
    expect(composite.hasBag(garden)).toBe(true);
    expect(keyedOn).toEqual([mount.wikiHandle!.url]);
  });
});
