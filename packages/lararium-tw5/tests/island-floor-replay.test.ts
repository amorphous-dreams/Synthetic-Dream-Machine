/**
 * island-floor-replay — the floor's entries REACH the island's wiki through its seed: the `@floor` read-face answers its pinned entries
 * (and the live seed entries beneath them) to the composition's per-title read, and the island's seed (`readIslandSeed`) carries
 * each topmost record into the engine, as a preload. Before the floor reached the
 * seed, a wiki's landing and the house palette stood readable through the composite yet never reached the engine: the worker's
 * story fell back to GettingStarted.
 *
 * The second test composes the TREE's genesis floor (seed.json's floor witness, resolved from genesis/cas) under the lares
 * recipe: the one seam node and browser islands both run (`layIslandComposition` over `resolveFloor`).
 */
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { layIslandComposition } from "../src/island-recipe.js";
import { readIslandSeed, type IslandSeed } from "../src/island-seed.js";
import { canonBodyReader } from "../src/canon-from-files.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { GENESIS_FLOOR_TIDDLER, floorSlugs, readFloorIndex, resolveFloor, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { FLOOR_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

/** A real document root beneath each fake one: a store reads its document's heads as it opens. */
const ROOT = (await openRepo({ backend: new MemoryBackend() }).create({ tiddlers: {} })).doc()!;

function fakeHandle(tiddlers: Record<string, LarTiddlerRecord> = {}): DocHandle<LarDoc> {
  const doc = Object.create(ROOT, { tiddlers: { value: tiddlers, enumerable: true } }) as LarDoc;
  return { url: "automerge:floor-replay-test", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {},
    change: async (fn: (d: LarDoc) => void) => fn(doc) } as unknown as DocHandle<LarDoc>;
}

/** What the island's seed carries into the engine off the composition the recipe laid, by title. */
async function seeded(composite: CompositeStore): Promise<IslandSeed["stands"]> {
  const seed = await readIslandSeed(composite, []);
  seed.release();
  expect(seed.preloads.length).toBeGreaterThan(0);
  return seed.stands;
}

const FLOOR_TITLE = "lar:///ha.ka.ba/lares/docs/floor-only";
const SEED_TITLE = "lar:///ha.ka.ba/bags/floor/seed-only";
const SHADOWED = "lar:///ha.ka.ba/lares/docs/both";

describe("the floor reaches the island through its seed", () => {
  test("the seed carries the floor's entries and the unshadowed seed entries once; a seed entry the floor shadows arrives as the floor's; CONTROL: no floor tiddlers, only the seed's", async () => {
    const composite = new CompositeStore();
    layIslandComposition({
      composite, recipe: { wikiSlug: "floor-replay" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle({
        [SEED_TITLE]: { tiddler: { title: SEED_TITLE, text: "seed" } },
        [SHADOWED]: { tiddler: { title: SHADOWED, text: "seed copy" } },
      }) }],
      floorBags: [floorBagOfTiddlers("lararium", {
        [FLOOR_TITLE]: { tiddler: { title: FLOOR_TITLE, text: "floor", tags: ["$:/tags/lares/Landing"] } },
        [SHADOWED]: { tiddler: { title: SHADOWED, text: "floor copy" } },
      })],
    });
    const seen = await seeded(composite);
    expect(seen.get(FLOOR_TITLE)?.record?.tiddler.text).toBe("floor");
    expect(seen.get(FLOOR_TITLE)?.bag).toBe(FLOOR_BAG);
    expect(seen.get(SEED_TITLE)?.record?.tiddler.text).toBe("seed");
    expect(seen.get(SHADOWED)?.record?.tiddler.text).toBe("floor copy");

    const bare = new CompositeStore();
    layIslandComposition({ composite: bare, recipe: { wikiSlug: "floor-replay-control" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle({ [SEED_TITLE]: { tiddler: { title: SEED_TITLE, text: "seed" } } }) }] });
    const control = await seeded(bare);
    expect(control.has(FLOOR_TITLE)).toBe(false);
    expect(control.get(SEED_TITLE)?.record?.tiddler.text).toBe("seed");
  });

  test("the tree's genesis floor composes under the lares recipe: the welcome landing and the gruvbox palette slot reach the island", async () => {
    const root = fileURLToPath(new URL("../../../genesis/", import.meta.url));
    const seed = JSON.parse(readFileSync(`${root}seed.json`, "utf8")) as { tiddlers: Record<string, { tiddler: { cid?: string } }>; blobs: Record<string, { sha256: string; mimeType: string }> };
    const floorCid = seed.tiddlers[GENESIS_FLOOR_TIDDLER]?.tiddler.cid;
    expect(typeof floorCid).toBe("string");
    const onDisk = (path: string) => { try { return new Uint8Array(readFileSync(path)); } catch { return null; } };
    // The doors' envelopes rest in genesis/cas by their own CIDs; every other page reads out of the canon file beside it, as a house reads it.
    const indexes: Record<string, FloorIndex> = {};
    for (const [id, { sha256 }] of Object.entries(seed.blobs)) {
      const slug = /^floor-(.+)\.index$/.exec(id)?.[1], read = slug === undefined ? null : readFloorIndex(onDisk(`${root}cas/${sha256}`)!, sha256);
      if (slug !== undefined && read && "index" in read) indexes[slug] = read.index;
    }
    const canon = canonBodyReader(indexes, (path) => onDisk(fileURLToPath(new URL(`../../../${path}`, import.meta.url))));
    const fromCas = (cid: string) => onDisk(`${root}cas/${cid}`) ?? canon(cid);
    const opened: string[] = [];
    // A page edited since the last bake stays out of this mount, so an edit on a bench turns nothing red here.
    const floor = await resolveFloor(floorCid!, async cid => { opened.push(cid); return fromCas(cid); }, { partial: true });
    if ("refusal" in floor) throw new Error(`${floor.refusal}: ${floor.reason}`);
    const composite = new CompositeStore();
    layIslandComposition({ composite, recipe: { wikiSlug: "lararium" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: wikiSlotUri("lararium", "working"), handle: fakeHandle() }],
      floorBags: floorSlugs(floor.manifest).map((slug) => floor.bags[slug]!) });
    const mounted = opened.length;
    const seen = await seeded(composite);
    // CANON REACHES THE SEED WHOLE: every record of the bag carries its text into the engine, and the seed opens nothing more.
    expect(opened.length).toBe(mounted);
    const lares = floor.bags["lararium"]!;
    const hollow = lares.titles().filter((t) => typeof seen.get(t)?.record?.tiddler.text !== "string" && typeof lares.read(t)!.tiddler.text === "string");
    expect(hollow, "no canon record reaches the engine without its text").toEqual([]);
    expect(lares.titles().length).toBeGreaterThan(1000);
    // A slot's own record arrives too, with its words.
    const slot = seen.get("lar:///ha.ka.ba/lares/api/noosphere-boot#/entry")?.record?.tiddler;
    expect(String(slot?.text)).toContain("You wake as");
  });
});

describe("the composer hands the slots it skipped", () => {
  test("★ a recipe slot the composer bound nothing for stands unread beneath the working layer (a delete there raises a kāpae); an unbound instance slot holds nothing; CONTROL: every slot bound, nothing unread ★", () => {
    const slug = "skipped-slots";
    const realm = "lar:///ha.ka.ba/bags/realm-r";
    const lares = "lar:///ha.ka.ba/bags/lararium";
    const working = wikiSlotUri(slug, "working");
    const recipe = { wikiSlug: slug, canonBag: realm, libraryBags: [lares] } as never;
    const own = `lar:///ha.ka.ba/bags/${slug}`;
    const skipped = new CompositeStore();
    layIslandComposition({ composite: skipped, recipe,
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: working, handle: fakeHandle() }, { slot: lares, handle: fakeHandle() }, { slot: own, handle: fakeHandle() }] as never });
    expect(skipped.unknownBeneath(working), "the realm canon this face does not reach stands unread beneath").toBe(true);
    expect(skipped.unknownBeneath(lares), "nothing unread beneath the library").toBe(false);

    const whole = new CompositeStore();
    layIslandComposition({ composite: whole, recipe,
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: working, handle: fakeHandle() }, { slot: realm, handle: fakeHandle() },
        { slot: lares, handle: fakeHandle() }, { slot: own, handle: fakeHandle() }] as never });
    expect(whole.unknownBeneath(working), "every slot bound (draft and personal unminted): nothing unread").toBe(false);
  });
});
