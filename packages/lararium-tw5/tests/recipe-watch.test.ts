import { overDocument } from "./document-root.js";
import { describe, test, expect, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { LARARIUM_BAG, FLOOR_BAG, wikiBagUri, wikiSlotUri, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { handedSlugOf } from "@lararium/mesh/handed-wiki";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { REALM_BAG_DOMAIN } from "@lararium/mesh/domains";
import { realmDocPointer, realmDocUrl, realmStandingDocUrl, realmStandingPointer } from "@lararium/mesh/realm-bag";
import { type DocHandle, type Repo } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerChange, type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { startRecipeWatch } from "../src/recipe-watch.js";
import { layIslandComposition } from "../src/island-recipe.js";
import { REBOOT_ALERT_TITLE, systemAlertTitle } from "../src/wiki-behavior.js";
import type { IslandContext } from "../src/island-context.js";

const SLUG     = "test-wiki";
const WIKI_BAG = wikiBagUri(SLUG);
const LIB_BAG  = "lar:///ha.ka.ba/bags/corpus/elyncia";
const RECIPE   = recipeUri("catalog", SLUG);
const WORKING  = wikiSlotUri(SLUG, "working");
const TEMP_BAG = wikiSlotUri(SLUG, "temp");

type Tiddlers = Record<string, LarTiddlerRecord>;

/** Fake DocHandle: mutable tiddlers + manual change firing. */
function fakeHandle(url: string, tiddlers: Tiddlers = {}) {
  const listeners = new Set<(p: { patches: unknown[] }) => void>();
  const handle = {
    url,
    doc: () => overDocument({ tiddlers }),
    whenReady: async () => {},
    isUnavailable: () => false,
    on:  (_ev: string, fn: (p: { patches: unknown[] }) => void) => { listeners.add(fn); },
    off: (_ev: string, fn: (p: { patches: unknown[] }) => void) => { listeners.delete(fn); },
  } as unknown as DocHandle<LarDoc>;
  const set = (title: string, rec: LarTiddlerRecord) => {
    tiddlers[title] = rec;
    for (const fn of [...listeners]) fn({ patches: [] });
  };
  return { handle, set, tiddlers };
}

const rec = (title: string, fields: Record<string, string> = {}): LarTiddlerRecord =>
  ({ tiddler: { title, ...fields } });

function harness(opts: { stack: string[]; libMounted?: boolean; libTiddlers?: Tiddlers }) {
  const wikiDoc = fakeHandle("automerge:wiki-1");
  const libDoc  = fakeHandle("automerge:lib-1", opts.libTiddlers ?? { "lib-note": rec("lib-note", { text: "from lib" }) });
  const catalog = fakeHandle("automerge:catalog", {
    // The lararium bag stands as a LIBRARY the record names (the minters write it beneath the canon), never a
    // structural slot — a stack that dropped it would unmount it live.
    [RECIPE]:   rec(RECIPE, { "bag-stack": [LARARIUM_BAG, ...opts.stack].join(" ") }),
    [WIKI_BAG]: rec(WIKI_BAG, { text: "automerge:wiki-1" }),
    [LIB_BAG]:  rec(LIB_BAG,  { text: "automerge:lib-1" }),
  });
  const byUrl = new Map([
    ["automerge:catalog", catalog.handle],
    ["automerge:wiki-1",  wikiDoc.handle],
    ["automerge:lib-1",   libDoc.handle],
  ]);
  const repo = { find: async (url: string) => {
    const h = byUrl.get(url);
    if (!h) throw new Error(`no fake doc at ${url}`);
    return h;
  } } as unknown as Repo;
  const registerDoc = (url: string, h: ReturnType<typeof fakeHandle>) => byUrl.set(url, h.handle);

  const composite = new CompositeStore();
  const laresStore = new MemoryTiddlerStore(LARARIUM_BAG);
  // oracle is the structural floor (operator ruling 2026-06-16); lararium is a
  // library, not a structural pre-mount. The floor + lares persona seat here.
  composite.addLayer({ bagId: FLOOR_BAG, store: new MemoryTiddlerStore(FLOOR_BAG), writable: true, defaultWritable: false });
  composite.addLayer({ bagId: LARARIUM_BAG,    store: laresStore,                            writable: true, defaultWritable: false });
  const handles = new Map<string, DocHandle<LarDoc>>([[WIKI_BAG, wikiDoc.handle]]);
  if (opts.libMounted) {
    const libStore = new MemoryTiddlerStore(LIB_BAG);
    for (const r of Object.values(libDoc.tiddlers)) void libStore.put(r, { kind: "canon-hydrate", receipt: "test-boot" });
    composite.addLayer({ bagId: LIB_BAG, store: libStore, writable: true, defaultWritable: false });
    handles.set(LIB_BAG, libDoc.handle);
  }
  composite.addLayer({ bagId: WIKI_BAG, store: new MemoryTiddlerStore(WIKI_BAG), writable: true, defaultWritable: false });
  const tempStore = new MemoryTiddlerStore(TEMP_BAG);
  composite.addLayer({ bagId: TEMP_BAG, store: tempStore, writable: true, defaultWritable: true });

  const recipe: WikiRecipe = { wikiSlug: SLUG };
  // The island's own start over this composition: what it lays, the watch lays.
  const laid = layIslandComposition({ composite, recipe, ready: [] });
  const ctx = {
    standLayers: async (...[arrived, over]: Parameters<NonNullable<IslandContext["standLayers"]>>) => {
      for (const bound of arrived) if ("handle" in bound) handles.set(bound.slot, bound.handle);
      await laid.stand(arrived, over);
    },
    composite, handles, repo,
    post: () => {},
    catalogUrl: "automerge:catalog",
    recipe,
    engine: { sha256: "x", version: "0" },
  } as unknown as IslandContext;

  return { ctx, composite, catalog, wikiDoc, libDoc, laresStore, tempStore, registerDoc };
}

describe("recipe-watch", () => {
  test("no catalog access → no watch", async () => {
    const { ctx } = harness({ stack: [WIKI_BAG] });
    (ctx as { catalogUrl: string | null }).catalogUrl = null;
    expect(await startRecipeWatch(ctx)).toBeUndefined();
  });

  test("bag added to the recipe mounts live, above lares", async () => {
    const h = harness({ stack: [WIKI_BAG] });
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${WIKI_BAG} ${LIB_BAG}` }));
    await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(true));
    expect(h.composite.layerIndexOf(LIB_BAG)).toBe(h.composite.layerIndexOf(LARARIUM_BAG) + 1);
    expect(h.composite.layerIndexOf(LIB_BAG)).toBeLessThan(h.composite.layerIndexOf(WIKI_BAG));
    const note = await h.composite.get("lib-note");
    expect(note?.tiddler["text"]).toBe("from lib");
    expect(h.ctx.handles.get(LIB_BAG)).toBeDefined();
    stop?.();
  });

  test("a bag nobody here registered mounts from the realm that shares it, once the realm names it; one's own entry of that word wins", async () => {
    const BOOK = "lar:///ha.ka.ba/bags/ford", REALM = "nexus-ford", bothNamed = "automerge:own-ford";
    const h = harness({ stack: [WIKI_BAG, BOOK] }), book = fakeHandle("automerge:ford-1", { salt: rec("salt", { text: "two sacks" }) });
    h.registerDoc("automerge:ford-1", book); h.registerDoc(bothNamed, fakeHandle(bothNamed, { salt: rec("salt", { text: "my own salt" }) }));
    const stop = await startRecipeWatch(h.ctx);
    expect(h.composite.hasBag(BOOK)).toBe(false);
    const pointer = realmDocPointer(REALM), standing = realmStandingPointer(REALM);
    h.catalog.set(pointer, rec(pointer, { text: realmDocUrl(REALM) }));
    h.catalog.set(standing, rec(standing, { text: JSON.stringify([{ kind: REALM_BAG_DOMAIN, realmId: REALM, bagUri: BOOK, docUrl: "automerge:ford-1", keptBy: ["aa".repeat(32)], readTier: "contract", signatures: [] }]) }));
    expect(realmStandingDocUrl(h.catalog.handle.doc(), BOOK), "CONTROL: the realm's standing reads").toBe("automerge:ford-1");
    await vi.waitFor(async () => expect((await h.composite.get("salt"))?.tiddler["text"]).toBe("two sacks"));
    h.catalog.set(BOOK, rec(BOOK, { text: bothNamed }));
    await vi.waitFor(async () => expect((await h.composite.get("salt"))?.tiddler["text"]).toBe("my own salt"));
    stop?.();
  });

  test("bag removed from the recipe unmounts live; departed titles tombstone to projections", async () => {
    const h = harness({ stack: [WIKI_BAG, LIB_BAG], libMounted: true });
    const seen: LarTiddlerChange[] = [];
    h.composite.addProjection({ onUriChanged: (c: LarTiddlerChange) => { seen.push(c); } } as never);
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${WIKI_BAG}` }));
    await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(false));
    expect(h.ctx.handles.has(LIB_BAG)).toBe(false);
    const departed = seen.find((c) => c.title === "lib-note" && c.record === null);
    expect(departed).toBeDefined();
    stop?.();
  });

  test("oracle URL move swaps the layer in place (same cascade position)", async () => {
    const h = harness({ stack: [WIKI_BAG] });
    const wiki2 = fakeHandle("automerge:wiki-2", { "fresh": rec("fresh", { text: "post-epoch" }) });
    h.registerDoc("automerge:wiki-2", wiki2);
    const posBefore = h.composite.layerIndexOf(WIKI_BAG);
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set(WIKI_BAG, rec(WIKI_BAG, { text: "automerge:wiki-2" }));
    await vi.waitFor(() => expect(h.ctx.handles.get(WIKI_BAG)?.url).toBe("automerge:wiki-2"));
    expect(h.composite.layerIndexOf(WIKI_BAG)).toBe(posBefore);
    const fresh = await h.composite.get("fresh");
    expect(fresh?.tiddler["text"]).toBe("post-epoch");
    stop?.();
  });

  test("a successful live reconcile clears the reboot-pending alert", async () => {
    const h = harness({ stack: [WIKI_BAG] });
    await h.tempStore.put(rec(REBOOT_ALERT_TITLE, { text: "Bag added — reboot to mount it." }), { kind: "canon-hydrate", receipt: "test" });
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${WIKI_BAG} ${LIB_BAG}` }));
    await vi.waitFor(async () => {
      const alert = await h.composite.get(REBOOT_ALERT_TITLE);
      expect(alert === null || alert.meta?.deleted === true).toBe(true);
    });
    stop?.();
  });

  test("a library the reconcile cannot resolve stands unread: a delete above it counts it as holding the title (`unknownBeneath`); CONTROL: a library that mounts leaves nothing unread", async () => {
    const LOST = "lar:///ha.ka.ba/bags/corpus/lost";
    const h = harness({ stack: [WIKI_BAG] });
    const stop = await startRecipeWatch(h.ctx);
    expect(h.composite.unknownBeneath(WIKI_BAG)).toBe(false);
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${LOST} ${WIKI_BAG}` }));
    await vi.waitFor(() => expect(h.composite.unknownBeneath(WIKI_BAG)).toBe(true));
    expect(h.composite.hasBag(LOST)).toBe(false);
    expect(h.composite.unknownBeneath(LARARIUM_BAG)).toBe(false);
    // CONTROL: the recipe trades the lost library for one that resolves; it mounts and nothing beneath stays unread.
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${LIB_BAG} ${WIKI_BAG}` }));
    await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(true));
    await vi.waitFor(() => expect(h.composite.unknownBeneath(WIKI_BAG)).toBe(false));
    stop?.();
  });

  test("RED: a bag a shared wiki stacks and nobody shared with this reader shows, and its word stays unsaid; it leaves the screen once the bag arrives, and the reader's own bag of that word never mounts", async () => {
    const MARA = "0x" + "a1".repeat(32), HANDED = bagUri(handedSlugOf(MARA, "cooking")), OWN = bagUri("cooking");
    const h = harness({ stack: [WIKI_BAG] });
    h.catalog.set(OWN, rec(OWN, { text: "automerge:lib-1" }));
    h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${HANDED} ${WIKI_BAG}` }));
    const stop = await startRecipeWatch(h.ctx);
    const shown = async () => (await h.composite.listVisible()).filter((title) => title.startsWith(`${systemAlertTitle("bag-absent")}/`));
    await vi.waitFor(async () => expect(await shown()).toHaveLength(1));
    const alert = (await h.tempStore.get((await shown())[0]!))!;
    expect(String(alert.tiddler.text)).toContain("a bag nobody shared with you");
    expect(String(alert.tiddler.text), "the reader never learns its word").not.toContain("cooking");
    expect(alert.tiddler.tags).toBe("$:/tags/Alert");
    expect([h.composite.hasBag(OWN), h.composite.hasBag(HANDED)]).toEqual([false, false]);
    h.registerDoc("automerge:maras", fakeHandle("automerge:maras", { soup: rec("soup", { text: "Mara's" }) }));
    h.catalog.set(HANDED, rec(HANDED, { text: "automerge:maras" }));
    await vi.waitFor(async () => { expect(h.composite.hasBag(HANDED)).toBe(true); expect(await shown()).toEqual([]); });
    expect((await h.composite.get("soup"))!.tiddler.text).toBe("Mara's");
    stop?.();
  });

  test("RED: a page, whose recipe arrives resolved and never moves, names the absent bag at its start; CONTROL: with every bag mounted it says nothing", async () => {
    const HANDED = bagUri(handedSlugOf("0x" + "a1".repeat(32), "cooking"));
    for (const libraryBags of [[HANDED], [LIB_BAG]]) {
      const h = harness({ stack: [WIKI_BAG], libMounted: true });
      expect(await startRecipeWatch({ ...h.ctx, resolvedMount: true, recipe: { wikiSlug: SLUG, libraryBags } } as never)).toBeUndefined();
      const shown = (await h.composite.listVisible()).filter((title) => title.startsWith(`${systemAlertTitle("bag-absent")}/`));
      expect(shown).toHaveLength(libraryBags[0] === HANDED ? 1 : 0);
      if (shown[0]) expect(String((await h.composite.get(shown[0]))!.tiddler.text)).toContain("until the person who shared this wiki shares that bag too");
    }
  });

  test("an oracle move whose new document cannot resolve drops the slot, and it stands unread beneath the working layer above it; CONTROL: a move that resolves leaves nothing unread", async () => {
    const h = harness({ stack: [WIKI_BAG] });
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set(WIKI_BAG, rec(WIKI_BAG, { text: "automerge:wiki-gone" }));
    await vi.waitFor(() => expect(h.composite.hasBag(WIKI_BAG)).toBe(false));
    await vi.waitFor(() => expect(h.composite.unknownBeneath(WORKING)).toBe(true));
    // CONTROL: a fresh island whose move resolves.
    const c = harness({ stack: [WIKI_BAG] });
    c.registerDoc("automerge:wiki-2", fakeHandle("automerge:wiki-2"));
    const cstop = await startRecipeWatch(c.ctx);
    c.catalog.set(WIKI_BAG, rec(WIKI_BAG, { text: "automerge:wiki-2" }));
    await vi.waitFor(() => expect(c.ctx.handles.get(WIKI_BAG)?.url).toBe("automerge:wiki-2"));
    expect(c.composite.unknownBeneath(WORKING)).toBe(false);
    stop?.();
    cstop?.();
  });

  test("RED: a slot the mount withholds on purpose never counts as unread, whatever the live record moves; CONTROL: the same slot unwithheld counts", async () => {
    for (const withheld of [[WIKI_BAG], []]) {
      const h = harness({ stack: [WIKI_BAG] });
      (h.ctx as { recipe: WikiRecipe }).recipe = { ...h.ctx.recipe, withheld };
      const stop = await startRecipeWatch(h.ctx);
      h.catalog.set(WIKI_BAG, rec(WIKI_BAG, { text: "automerge:wiki-gone" }));
      await vi.waitFor(() => expect(h.composite.hasBag(WIKI_BAG)).toBe(false));
      h.catalog.set(RECIPE, rec(RECIPE, { "bag-stack": `${LARARIUM_BAG} ${WIKI_BAG} ${LIB_BAG}` }));
      await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(true));
      await vi.waitFor(() => expect(h.composite.unreadBeneath(WORKING).map((one) => one.bag)).toEqual(withheld.length > 0 ? [] : [WIKI_BAG]));
      stop?.();
    }
  });

  describe("two planes: the vessel's own composition shadows a system wiki's default", () => {
    const FLOOR_RECIPE = recipeUri("floor", SLUG);
    const withFloor = (h: ReturnType<typeof harness>, stack: string[]) => {
      const oracle = fakeHandle("automerge:oracle", {
        [FLOOR_RECIPE]: rec(FLOOR_RECIPE, { "bag-stack": [FLOOR_BAG, ...stack].join(" ") }),
      });
      h.registerDoc("automerge:oracle", oracle);
      (h.ctx as { floorUrl: string | null }).floorUrl = "automerge:oracle";
      return oracle;
    };

    test("the catalog's recipe mounts over the oracle default, and its tombstone returns the default", async () => {
      const h = harness({ stack: [WIKI_BAG, LIB_BAG] });
      withFloor(h, [LARARIUM_BAG, WIKI_BAG]);
      const stop = await startRecipeWatch(h.ctx);
      await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(true));
      h.catalog.set(RECIPE, { tiddler: { title: RECIPE }, meta: { deleted: true } });
      await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(false));
      stop?.();
    });

    test("control: with no catalog recipe the oracle default stands", async () => {
      const h = harness({ stack: [WIKI_BAG] });
      delete h.catalog.tiddlers[RECIPE];
      withFloor(h, [LARARIUM_BAG, WIKI_BAG, LIB_BAG]);
      const stop = await startRecipeWatch(h.ctx);
      await vi.waitFor(() => expect(h.composite.hasBag(LIB_BAG)).toBe(true));
      stop?.();
    });
  });

  test("no recipe record → watch idles without throwing", async () => {
    const h = harness({ stack: [WIKI_BAG] });
    delete h.catalog.tiddlers[RECIPE];
    const stop = await startRecipeWatch(h.ctx);
    h.catalog.set("unrelated", rec("unrelated", { text: "noise" }));
    await new Promise((r) => setTimeout(r, 20));
    expect(h.composite.hasBag(LIB_BAG)).toBe(false);
    stop?.();
  });
});
