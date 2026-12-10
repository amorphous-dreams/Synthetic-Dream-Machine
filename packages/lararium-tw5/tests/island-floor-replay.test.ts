/**
 * island-floor-replay — the floor's rows REACH the island's wiki through its seed: the `@floor` read-face answers its pinned rows
 * (and the live seed rows beneath them) to the composition's per-title read, and the island's seed (`readIslandSeed`) carries
 * each topmost record into the engine, as a preload. Before the floor reached the
 * seed, a wiki's landing and the house palette stood readable through the composite yet never reached the engine: the worker's
 * story fell back to GettingStarted.
 *
 * The second test composes the TREE's genesis floor (seed.json's floor witness, resolved from genesis/cas) under the lares
 * recipe: the one seam node and browser islands both run (`layIslandComposition` over `resolveFloor`).
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { layIslandComposition } from "../src/island-recipe.js";
import { readIslandSeed, type IslandSeed } from "../src/island-seed.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { FLOOR_SNAPSHOT_MIME, GENESIS_FLOOR_TIDDLER, floorSlugs, floorSnapshotEnvelopes, resolveFloorIndexed } from "@lararium/mesh/floor-manifest";
import { FLOOR_CID_FIELD, floorBagOfRows } from "@lararium/mesh/floor-bag";
import { FLOOR_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

function fakeHandle(tiddlers: Record<string, LarTiddlerRecord> = {}): DocHandle<LarDoc> {
  const doc = { tiddlers } as unknown as LarDoc;
  return { url: "automerge:floor-replay-test", doc: () => doc, heads: () => [], view: () => ({ doc: () => doc }), on: () => {},
    change: (fn: (d: LarDoc) => void) => fn(doc) } as unknown as DocHandle<LarDoc>;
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
  test("the seed carries the floor's rows and the unshadowed seed rows once; a seed row the floor shadows arrives as the floor's; CONTROL: no floor rows, only the seed's", async () => {
    const composite = new CompositeStore();
    layIslandComposition({
      composite, recipe: { wikiSlug: "floor-replay" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle({
        [SEED_TITLE]: { tiddler: { title: SEED_TITLE, text: "seed" } },
        [SHADOWED]: { tiddler: { title: SHADOWED, text: "seed copy" } },
      }) }],
      floorBags: [floorBagOfRows("lares", {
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
    const fromCas = (cid: string) => { try { return new Uint8Array(readFileSync(`${root}cas/${cid}`)); } catch { return null; } };
    // The envelopes rest where the vessel's CAS mirror writes them: out of each genesis snapshot, by their own CIDs.
    const envelopes = new Map<string, Uint8Array>();
    for (const blob of Object.values(seed.blobs)) {
      if (blob.mimeType !== FLOOR_SNAPSHOT_MIME) continue;
      for (const envelope of floorSnapshotEnvelopes(fromCas(blob.sha256)!, blob.sha256)) envelopes.set(envelope.cid, envelope.bytes);
    }
    const opened: string[] = [];
    const floor = await resolveFloorIndexed(floorCid!, async cid => { opened.push(cid); return fromCas(cid) ?? envelopes.get(cid) ?? null; });
    if ("refusal" in floor) throw new Error(`${floor.refusal}: ${floor.reason}`);
    const composite = new CompositeStore();
    layIslandComposition({ composite, recipe: { wikiSlug: "lares" },
      ready: [{ slot: FLOOR_BAG, handle: fakeHandle() }, { slot: wikiSlotUri("lares", "working"), handle: fakeHandle() }],
      floorBags: floorSlugs(floor.manifest).map((slug) => floor.bags[slug]!) });
    const mounted = opened.length;
    const seen = await seeded(composite);
    // THE SEED OPENS NO ORDINARY ENVELOPE (G3): an untagged carrier boots as its skinny header, named by its envelope CID.
    expect(opened.length).toBe(mounted);
    const lares = floor.bags["lares"]!;
    const ordinary = lares.titles().find((t) => t.startsWith("lar:///") && !lares.peek(t)!.tiddler.text);
    expect(ordinary, "an ordinary carrier stays unopened").toBeDefined();
    const header = seen.get(ordinary!)?.record?.tiddler;
    expect(header?.text).toBeUndefined();
    expect(header?.[FLOOR_CID_FIELD]).toBe(lares.cidOf(ordinary!));
    // A full read opens that envelope alone, verified.
    expect(typeof (await composite.get(ordinary!))?.tiddler.text).toBe("string");
    expect(opened.length).toBe(mounted + 1);
    const welcome = seen.get("lar:///ha.ka.ba/lares/docs/welcome")?.record?.tiddler;
    expect(welcome?.tags).toContain("$:/tags/lares/Landing");
    const palette = seen.get("lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-dark#/palette")?.record?.tiddler;
    expect(palette?.type).toBe("application/x-tiddler-dictionary");
    expect(String(palette?.text)).toContain("#282828");
  });
});

describe("the composer hands the slots it skipped", () => {
  test("★ a recipe slot the composer bound nothing for stands unread beneath the working layer (a delete there raises a kāpae); an unbound instance slot holds nothing; CONTROL: every slot bound, nothing unread ★", () => {
    const slug = "skipped-slots";
    const realm = "lar:///ha.ka.ba/bags/realm-r";
    const lares = "lar:///ha.ka.ba/bags/lares";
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
