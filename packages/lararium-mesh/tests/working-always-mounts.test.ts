import { describe, expect, test } from "vitest";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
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
  async function mountingOf(slug: string) {
    const repo = openRepo({ backend: new MemoryBackend() });
    const draftHandle = await repo.create<LarDoc>(emptyLarDoc());
    const composite = new CompositeStore();
    const catalogHandle = await repo.create<LarDoc>(emptyLarDoc());
    const keel = { repo, catalogHandle, waitHandle: async <T>(url: string) => repo.find(url as never) as unknown as Promise<T>, tempStore: () => new MemoryTiddlerStore() } as never;
    const keyedOn: string[] = [];
    const mount = () => mountWikiSlot(
      keel, composite,
      recipeHostFacets(slug),
      async (address) => { keyedOn.push(address); return draftHandle.url; },
      async () => null,
    );
    return { mount, repo, composite, catalogHandle, keyedOn };
  }
  async function mountOf(slug: string) {
    const rig = await mountingOf(slug);
    return { ...rig, mount: await rig.mount() };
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

  test("a boot founds no wiki: a user wiki the catalog names nowhere refuses by name, and nothing gets minted or filed", async () => {
    const { mount, repo, catalogHandle, composite, keyedOn } = await mountingOf("garden");
    const held = Object.keys(repo.handles);
    await expect(mount()).rejects.toMatchObject({ name: "UnfoundedWikiRefusal", reason: "wiki-not-founded", wikiId: "garden" });
    expect(Object.keys(repo.handles)).toEqual(held);
    expect(Object.keys(catalogHandle.doc()!.tiddlers)).toEqual([]);
    expect(composite.layerIds).toEqual([]);
    expect(keyedOn).toEqual([]);
  });

  test("a user wiki the catalog names mounts that very document", async () => {
    const { mount, repo, catalogHandle, composite, keyedOn } = await mountingOf("garden");
    const garden = wikiBagUri("garden");
    const canon = await repo.create<LarDoc>(emptyLarDoc());
    await catalogHandle.change((d) => { d.tiddlers[garden] = { tiddler: { title: garden, text: canon.url }, meta: { authority: "test" } } as never; });
    expect((await mount()).wikiHandle!.url).toBe(canon.url);
    expect(composite.hasBag(garden)).toBe(true);
    expect(keyedOn).toEqual([canon.url]);
  });
});
