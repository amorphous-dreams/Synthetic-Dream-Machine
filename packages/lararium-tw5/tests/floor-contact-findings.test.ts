/**
 * THE FLOOR'S THREE CONTACT FINDINGS (island-hunt#24; research lar:///ha.ka.ba/memory/forge/island-hunt/research-floor-lazy-read).
 *
 * 1. THE MARKER LIE. Stock TW5's `getTiddlerText` tests `_is_skinny` and never the text (wiki.js:1491): a tiddler holding the
 *    marker beside its landed body reads null ("loading") forever. The house resolver must let the marker leave when the
 *    body lands, so a hydrated tiddler reads its text through TW5's own door. The `textCid` stays: the projector reads the
 *    handle at rest by it (`meme-write.ts`, `place-meme.ts`).
 * 2. READ-SIDE DEDUPE. A live layer entry equal to the floor body reads as the floor (the one equality the store already
 *    holds, `contentEquals`), so no retraction write needs to run. RED: the composite answers the live layer today.
 * 3. A LIVE TOMBSTONE HIDES A FLOOR TITLE. Kāpae: a tombstone above stops the cascade, and the floor title beneath never
 *    surfaces in the resolvers or in what the island boots holding. Holds today; no cure owed.
 */

import { describe, test, expect } from "vitest";
import { createHash } from "node:crypto";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { floorBagOfTiddlers, floorReadFace } from "@lararium/mesh/floor-bag";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { LarTiddlerChange, LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { installLazyResolver } from "../src/lazy-resolver.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { readIslandSeed } from "../src/island-seed.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

const flush = () => new Promise<void>((r) => setImmediate(r));
const BOOT = { kind: "boot" } as never;

describe.skipIf(wikiSkip)(`1 · the marker leaves when the body lands${skipNote}`, () => {
  test("a hydrated skinny tiddler reads its text through TW5's own getTiddlerText", async () => {
    const engine = await bootTestWiki();
    const $tw = engine.$tw as unknown as {
      wiki: { getTiddlerText(t: string, d?: string): string | null; getTiddler(t: string): { fields: Record<string, unknown> } | undefined };
      lares?: Record<string, unknown>;
    };
    // The shore's landing door, reduced to its effect: the spliced record lands in the wiki.
    const lares = ($tw.lares ??= {});
    lares["enqueueNalu"] = (change: LarTiddlerChange) => { if (change.record) engine.setTiddler(change.record.tiddler as never); };

    const title = "lar:///ha.ka.ba/bags/crossroads/library/marker-lie";
    const body = "the body that left the CRDT for the cid tier";
    const cid = createHash("sha256").update(body, "utf8").digest("hex");
    engine.setTiddler({ title, _is_skinny: "yes", textCid: cid, size: String(body.length) });
    installLazyResolver(engine, async (c) => (c === cid ? new TextEncoder().encode(body) : null));

    expect($tw.wiki.getTiddlerText(title), "a bodyless handle reads loading and raises lazyLoad").toBeNull();
    await flush();

    const landed = $tw.wiki.getTiddler(title)!.fields;
    expect(landed["text"], "the splice landed the body").toBe(body);
    expect(landed["textCid"], "the handle's address stays for the projector").toBe(cid);
    expect(landed["_is_skinny"], "the marker left with the landing").toBeUndefined();
    expect($tw.wiki.getTiddlerText(title), "TW5's own door reads the landed body").toBe(body);
  });
});

const FLOOR_BAG = bagUri("lares");
const LIVE_BAG = "lar:///ha.ka.ba/wikis/test/working";
const T = "lar:///ha.ka.ba/lares/test/floor-title";
const floorTiddler: LarTiddlerRecord = { tiddler: { title: T, text: "the floor body", type: "text/vnd.tiddlywiki", tags: ["a", "b"] } };

/** Two layers: the floor face below (read-only entries over an empty base), one live layer above. */
function twoLayer(): { composite: CompositeStore; live: MemoryTiddlerStore } {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: FLOOR_BAG, store: floorReadFace({ bags: [floorBagOfTiddlers("lares", { [T]: floorTiddler })], base: new MemoryTiddlerStore(FLOOR_BAG) }), writable: false });
  const live = new MemoryTiddlerStore(LIVE_BAG);
  composite.addLayer({ bagId: LIVE_BAG, store: live, writable: true });
  return { composite, live };
}

describe("2 · a live entry equal to the floor reads as the floor", () => {
  test("CONTROL: a live entry that differs answers from the live layer", async () => {
    const { composite, live } = twoLayer();
    await live.put({ tiddler: { ...floorTiddler.tiddler, text: "a steward's edit" } }, BOOT);
    expect((await composite.resolveTopmost(T))?.bagId).toBe(LIVE_BAG);
  });

  // RED, standing (island-hunt#24): the composite answers the topmost layer holding the title, equal or not. The cure the
  // research leans toward: a layer marked as floor answers a title whose live entry above `contentEquals` its entry, so the
  // entry reads as the floor and no retraction write runs. `test.fails` turns red the day the dedupe lands: drop the mark.
  test.fails("RED: a live entry equal to the floor tiddler answers from the floor's bag", async () => {
    const { composite, live } = twoLayer();
    await live.put({ tiddler: { ...floorTiddler.tiddler, tags: ["a", "b"] } }, BOOT);
    expect((await composite.resolveTopmost(T))?.bagId).toBe(FLOOR_BAG);
  });
});

describe("3 · a live tombstone hides a floor title", () => {
  test("CONTROL: with no live entry the floor title answers and lists", async () => {
    const { composite } = twoLayer();
    expect((await composite.resolveTopmost(T))?.bagId).toBe(FLOOR_BAG);
    expect(await composite.listVisible()).toContain(T);
  });

  // `listVisible` names candidates and still lists the floor's title (composite-store.test.ts pins that: the composite never
  // suppresses a lower layer retroactively); the seed needs the name to stand the tombstone in the shore's books. The hiding
  // lives in the resolvers and in what the engine boots holding.
  test("the resolvers stop at the tombstone, and the island seed boots without the floor title", async () => {
    const { composite, live } = twoLayer();
    await live.tombstone(T, BOOT);
    expect(await composite.getLive(T)).toBeNull();
    expect(await composite.resolveTopmost(T)).toBeNull();
    expect((await composite.resolveLayered(T))?.record.meta?.deleted).toBe(true);

    const seed = await readIslandSeed(composite, []);
    seed.release();
    expect(seed.titles.has(T), "the engine boots without the title").toBe(false);
    expect(seed.preloads.some((p) => p["title"] === T)).toBe(false);
    expect(seed.stands.get(T)?.bag, "the shore's books stand the live tombstone").toBe(LIVE_BAG);
    expect(seed.stands.get(T)?.record.meta?.deleted).toBe(true);
  });
});
