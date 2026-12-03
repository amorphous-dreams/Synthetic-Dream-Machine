/**
 * island-store-double — a single test store standing where the wiki's `CompositeStore` stands.
 *
 * The adaptor writes through the composite's bag-naming surface (`writeFamily`, `tombstoneInBag`).
 * A suite that watches ONE store fill gets that surface laid over it: a family lands member by member
 * through the store's own `put` (so a recording `put` sees each member and the bag it named), and its
 * tombstones through `tombstoneInBag` — the store's own when it records one, else its `tombstone`.
 * A store that already carries either method keeps its own.
 */

import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "@lararium/mesh/tiddler-store";
import type { IslandStore } from "../src/island-adaptor.js";

export function asIslandStore<T extends LarTiddlerStore>(store: T, working = "lar:///ha.ka.ba/wikis/test/working", throughPut = false): T & IslandStore {
  const s = store as T & Partial<IslandStore>;
  // A store's own `writeFamily` settles a family in one step; a suite that spies `put` names the through-put form.
  if (throughPut) (s as { writeFamily?: unknown }).writeFamily = undefined;
  s.tombstoneInBag ??= (_bag: string, title: string, origin: ChangeOrigin): Promise<void> => store.tombstone(title, origin);
  s.writeFamily ??= async (
    puts: readonly LarTiddlerRecord[], tombstones: readonly string[], origin: ChangeOrigin, options?: LarWriteOptions,
  ): Promise<void> => {
    for (const record of puts) await store.put(record, origin, options);
    for (const title of tombstones) await s.tombstoneInBag!(options?.bag ?? "", title, origin);
    // A plain delete retracts to absent; a suite that watches where it lands names `removeInBag`, as `tombstoneInBag` does.
    const named = s as { removeInBag?: (bag: string, title: string, origin: ChangeOrigin) => Promise<void> };
    for (const title of options?.retracts ?? []) await (named.removeInBag ? named.removeInBag(options?.bag ?? "", title, origin) : store.remove(title, origin));
  };
  // ONE STORE STANDS FOR THE WHOLE COMPOSITION. It is the working layer (`working`), and every bag a suite
  // names is that one layer, so layer order cannot be told apart here: a tombstone lands where its title
  // landed and a resolved record names the working layer. Suites that witness where a delete lands, or which
  // layer answers, stand over a real `CompositeStore` (`wiki-shore-rig.ts`).
  s.defaultWritableBagId ??= () => working;
  s.layerIndexOf ??= () => 0;
  s.resolveLayered ??= async (title: string) => {
    const record = await store.get(title);
    return record ? { bagId: working, record } : null;
  };
  s.resolveAll ??= async (title: string) => {
    const record = await store.get(title);
    return record && !record.meta?.deleted ? [{ bagId: working, record }] : [];
  };
  return s as T & IslandStore;
}

/**
 * The double with the family laid over the store's own `put` and `tombstone`, for a suite that spies those two: a store that
 * carries its own `writeFamily` (the memory store) never calls them, so the spy would hear nothing.
 */
export function asIslandStoreThroughPut<T extends LarTiddlerStore>(store: T, working?: string): T & IslandStore {
  return asIslandStore(store, working, true);
}
