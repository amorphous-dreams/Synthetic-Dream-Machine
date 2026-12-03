/**
 * island-store-double — a single test store standing where the wiki's `CompositeStore` stands.
 *
 * The adaptor writes through the composite's bag-naming surface (`writeFamily`, `tombstoneInBag`).
 * A suite that watches ONE store fill gets that surface laid over it: the test double's family write
 * sends each member through the store's own `put` (so a recording `put` sees each member and its bag),
 * and tombstones through `tombstoneInBag` — the store's own when it records one, else its `tombstone`.
 * This deliberately models a non-atomic composite facade; atomic family behavior has dedicated tests.
 */

import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions } from "@lararium/mesh/tiddler-store";
import type { IslandStore } from "../src/island-adaptor.js";

export function asIslandStore<T extends LarTiddlerStore>(
  store: T,
  working = "lar:///ha.ka.ba/wikis/test/working",
  options: { preserveNativeFamily?: boolean } = {},
): T & IslandStore {
  const s = store as T & Partial<IslandStore>;
  s.tombstoneInBag ??= (_bag: string, title: string, origin: ChangeOrigin): Promise<void> => store.tombstone(title, origin);
  if (!options.preserveNativeFamily || typeof s.writeFamily !== "function") {
    s.writeFamily = async (
      puts: readonly LarTiddlerRecord[], tombstones: readonly string[], origin: ChangeOrigin, writeOptions?: LarWriteOptions,
    ): Promise<void> => {
      writeOptions?.guard?.();
      for (const record of puts) await store.put(record, origin, writeOptions);
      for (const title of tombstones) await s.tombstoneInBag!(writeOptions?.bag ?? "", title, origin);
      // A plain delete retracts to absent; a suite that watches where it lands names `removeInBag`, as `tombstoneInBag` does.
      const named = s as { removeInBag?: (bag: string, title: string, origin: ChangeOrigin) => Promise<void> };
      for (const title of writeOptions?.retracts ?? []) await (named.removeInBag ? named.removeInBag(writeOptions?.bag ?? "", title, origin) : store.remove(title, origin));
    };
  }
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
