/** A page of ours over a plugin's page of the same name stands as ours in the wiki, even where both say the same words. */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { wikiCanonOf, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { layIslandComposition, mountIslandShore, seedDrained } from "../src/island-recipe.js";
import { readIslandSeed } from "../src/island-seed.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { bootTestWiki, houseSkins, skipNote, wikiSkip } from "./test-wiki.js";

const SLUG = "own-over-plugin", CANON = wikiCanonOf({ wikiSlug: SLUG }), WORKING = wikiSlotUri(SLUG, "working");
const NAME = "$:/config/OfficialPluginLibrary", origin = { kind: "canon-hydrate", receipt: "own-over-plugin-test" } as const;
interface Wiki { deleteTiddler(title: string): void; tiddlerExists(title: string): boolean; isShadowTiddler(title: string): boolean; getTiddler(title: string): { getFieldStrings(): Record<string, string> } | undefined }

describe.skipIf(wikiSkip)(`a page of ours over a plugin's${skipNote}`, () => {
  const ends: (() => Promise<unknown> | void)[] = [];
  afterEach(async () => { for (const end of ends.splice(0).reverse()) await end(); });

  async function stand(first: Record<string, string> | null) {
    const repo = openRepo({ backend: new MemoryBackend() });
    ends.push(() => repo.shutdown());
    const ready = [{ slot: CANON, handle: await repo.create<LarDoc>(emptyLarDoc()) }, { slot: WORKING, handle: await repo.create<LarDoc>(emptyLarDoc()) }];
    const working = new AutomergeDocStore(ready[1]!.handle, WORKING);
    if (first) await working.put({ tiddler: first as { title: string } }, origin);
    const composite = new CompositeStore(), laid = layIslandComposition({ composite, recipe: { wikiSlug: SLUG }, ready });
    const seed = await readIslandSeed(composite, houseSkins()), engine = await bootTestWiki({ seed: seed.preloads });
    ends.push(() => engine.dispose());
    const { adaptor } = mountIslandShore(engine, laid, seed);
    ends.push(() => adaptor.stop());
    ends.push(bridgeWikiToAdaptor(engine, adaptor));
    await seedDrained(engine);
    const holds = async (): Promise<boolean> => { const record = await composite.storeForBag(WORKING)!.get(NAME); return record !== null && record !== undefined && record.meta?.deleted !== true; };
    return { wiki: engine.$tw.wiki as unknown as Wiki, adaptor, holds, land: async (tiddler: Record<string, string>) => {
      await composite.storeForBag(WORKING)!.put({ tiddler: tiddler as { title: string } }, origin);
      await new Promise((resolve) => setImmediate(resolve));
      await adaptor.landingIdle();
    }, lift: async () => {
      await composite.storeForBag(WORKING)!.tombstone(NAME, origin);
      await new Promise((resolve) => setImmediate(resolve));
      await adaptor.landingIdle();
    } };
  }

  test("landing later: the same words stand as ours, and one we hide shows the plugin's page once more", async () => {
    const { wiki, land, lift } = await stand(null);
    expect(wiki.isShadowTiddler(NAME)).toBe(true);
    expect(wiki.tiddlerExists(NAME), "CONTROL: only the plugin's page stands").toBe(false);
    const words = wiki.getTiddler(NAME)!.getFieldStrings();
    await land(words);
    expect(wiki.tiddlerExists(NAME)).toBe(true);
    await lift();
    expect(wiki.tiddlerExists(NAME)).toBe(false);
    expect(wiki.getTiddler(NAME)!.getFieldStrings()).toEqual(words);
  });

  test("landing later with a word of our own: it stands too", async () => {
    const { wiki, land } = await stand(null);
    await land({ ...wiki.getTiddler(NAME)!.getFieldStrings(), caption: "ours" });
    expect(wiki.tiddlerExists(NAME)).toBe(true);
  });

  test("resting before the start: the same words stand as ours", async () => {
    const words = (await stand(null)).wiki.getTiddler(NAME)!.getFieldStrings();
    const { wiki } = await stand({ ...words, title: NAME });
    expect(wiki.tiddlerExists(NAME)).toBe(true);
  });

  test.each(["landed later", "resting before the start"])("a delete takes our page from the store, though the plugin's says the same (%s)", async (when) => {
    const words = { ...(await stand(null)).wiki.getTiddler(NAME)!.getFieldStrings(), title: NAME };
    const { wiki, adaptor, land, holds } = await stand(when === "landed later" ? null : words);
    if (when === "landed later") await land(words);
    expect(await holds()).toBe(true);
    await adaptor.landWhole({ act: "test", bag: WORKING, puts: [], leaves: [NAME], retracts: [NAME] } as Parameters<typeof adaptor.landWhole>[0]);
    expect(await holds()).toBe(false);
    expect([wiki.tiddlerExists(NAME), wiki.isShadowTiddler(NAME)]).toEqual([false, true]);
  });

  test("a hand deletes a setting it had changed: the plugin's page shows, and no copy of it stays in the store as ours", async () => {
    const { wiki, adaptor, land, holds } = await stand(null);
    await land({ ...wiki.getTiddler(NAME)!.getFieldStrings(), caption: "ours" });
    wiki.deleteTiddler(NAME);
    await adaptor.awaitWikiDispatch();
    await adaptor.handsLeave([NAME]);
    await adaptor.landingIdle();
    expect(await holds()).toBe(false);
    expect([wiki.tiddlerExists(NAME), wiki.isShadowTiddler(NAME)]).toEqual([false, true]);
  });

  test("a door deletes a page whose words differ from the plugin's: the plugin's shows, and no copy of it lands in the store as ours", async () => {
    const { wiki, adaptor, land, holds } = await stand(null);
    await land({ ...wiki.getTiddler(NAME)!.getFieldStrings(), caption: "ours" });
    await adaptor.landWhole({ act: "test", bag: WORKING, puts: [], leaves: [NAME], retracts: [NAME] } as Parameters<typeof adaptor.landWhole>[0]);
    expect(await holds()).toBe(false);
    expect([wiki.tiddlerExists(NAME), wiki.isShadowTiddler(NAME)]).toEqual([false, true]);
  });
});
