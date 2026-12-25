/**
 * a-moved-tiddler-redraws — a tiddler that moves from bag to bag with its words unchanged tells the wiki nothing: the page
 * reads the same. The bags' own stores tell the projector, so the file leaves the first mirror and stands in the second.
 */
import { afterEach, expect, test } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import type { TW5Engine } from "@lararium/tw5";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { LarDiskProjector } from "../src/disk-projector.js";

const origin = { kind: "lares-verb", requestId: "moved" } as const;
let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

test("a tiddler moved between bags leaves the first mirror and stands in the second, with no word from the wiki", async () => {
  root = mkdtempSync(join(tmpdir(), "lar-moved-"));
  const HOME = "home-bag", SHARED = "shared-bag", URI = "lar:///a.b.c/moved", REL = "a.b.c/moved.tid";
  const composite = new CompositeStore();
  const stores = new Map<string, LarTiddlerStore>([SHARED, HOME].map((bag) => [bag, new MemoryTiddlerStore(bag)]));
  for (const [bagId, store] of stores) composite.addLayer({ bagId, store, writable: true, defaultWritable: false });
  const record = { tiddler: { title: URI, text: "the same words" } };
  await stores.get(HOME)!.put(record, origin);
  const file = async (bag: string | null) => {
    const found = bag === null ? (await composite.resolveLayered(URI))?.record : await stores.get(bag)!.get(URI);
    return !found || found.meta?.deleted ? null : { ext: ".tid", body: `title: ${URI}\n\nthe same words`, encoding: "utf8" as const };
  };
  const projector = new LarDiskProjector({
    mirrors: [HOME, SHARED].map((bagId) => ({ bagId, mirrorRoot: join(root, bagId) })),
    carrierFileFn: () => file(null),
    recordFileFn: (bag) => file(bag),
    composition: {
      resolve: (title) => composite.resolveLayered(title),
      titles: async (bag) => await stores.get(bag)?.listVisible() ?? [],
      draw: async (uri) => { const found = await composite.resolveLayered(uri); return found === null || found.record.meta?.deleted ? null : { file: await file(null), bags: new Map([[uri, found.bagId]]) }; },
    },
    bagStore: (bag) => stores.get(bag) ?? null,
  });
  // The wiki holds the page throughout and fires nothing.
  const stop = projector.start({ $tw: { wiki: { getTiddler: () => ({ fields: { ...record.tiddler } }), allTitles: () => [URI] } } } as unknown as TW5Engine);
  await projector.idle();
  expect([HOME, SHARED].map((bag) => existsSync(join(root, bag, REL)))).toEqual([true, false]);

  await stores.get(SHARED)!.put(record, origin);
  await stores.get(HOME)!.tombstone(URI, origin);
  await projector.idle();
  expect(readFileSync(join(root, SHARED, REL), "utf8")).toContain("the same words");
  await stop();
  expect(existsSync(join(root, HOME, REL))).toBe(false);
});
