/**
 * meme-sinks — the store skins of `placeMeme`.
 *
 * `placeMeme` speaks four verbs over whatever holds tiddlers (`MemeSink`). Two skins stand here:
 *
 *   · `storeMemeSink`     — one bag's OWN store (`LarTiddlerStore`): the bag's doc reached by access, a
 *                           mounted layer, a memory store in a test. The store IS the residency; the
 *                           record carries no stamp of it.
 *   · `compositeMemeSink` — a bag the island MOUNTS WRITABLE, looked up through `writableStoreForBag`.
 *                           A bag with no writable layer fails loud, naming the bag: a placement into a
 *                           NAMED bag never shadows up to the default writable (that misroute is the
 *                           confused-deputy bug the residency law forbids).
 *
 * A tombstoned record stays in the store as a kāpae hide; the sink reads it as absent, so the placement
 * never re-tombstones or re-reads a hidden title.
 *
 * `bag` IS USER SPACE. Residency rides the envelope — the store a record sits in, the `bag` option a
 * put carries, the shore's landing book on the wiki side — never a field on the record. An
 * author's own `bag` (an NPC's inventory) lands and reads back whole, and the canonical render — the
 * hash a writer holds as its base — reads the meme alone.
 *
 * Runs daemon-side (a plain module, never a plugin tiddler).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/meme-sinks
 */

import { OVERRIDE_BASE_META } from "@lararium/mesh/override-base";
import { type ChangeOrigin, type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import type { TiddlerFields } from "./deserializer.js";
import type { LeaveChange, MemeSink } from "./place-meme.js";
import { draftsOffLive } from "@lararium/mesh/parallel-drafts";
import { refuseCanonEdit } from "@lararium/mesh/kahu-canon-reach";

/**
 * The `LarTiddlerStore` skin — one bag's own store; the put option names the residency. `baseOf`, handed for a put into a
 * wiki's WORKING layer alone, names the override base each landed record carries on its `meta` envelope (`override-base.ts`),
 * or null for none: the store skin reaches the layer around `CompositeStore.put`, so the fork stamp rides here.
 */
export function storeMemeSink(
  store: LarTiddlerStore, bag: string, origin: ChangeOrigin, baseOf?: (title: string) => Promise<string | null>,
  beneath?: (title: string) => Promise<boolean>,
): MemeSink {
  const recordOf = async (fields: TiddlerFields): Promise<LarTiddlerRecord> => {
    const title = String(fields.title);
    const base = baseOf ? await baseOf(title) : null;
    return { tiddler: { ...(fields as Record<string, unknown>), title }, meta: base !== null ? { [OVERRIDE_BASE_META]: base } : {} };
  };
  // ONE CHANGE where the bag's document writes atomically; member by member where it cannot.
  const move = async (puts: readonly LarTiddlerRecord[], tombstones: readonly string[], retracts: readonly string[], change: LeaveChange = {}): Promise<void> => {
    const said = { ...(change.message !== undefined ? { message: change.message } : {}), ...(change.base !== undefined ? { base: change.base } : {}) };
    if (typeof store.writeFamily === "function") return store.writeFamily(puts, tombstones, origin, { bag, ...said, ...(retracts.length > 0 ? { retracts } : {}) });
    for (const record of puts) await store.put(record, origin, { bag, ...said });
    for (const title of tombstones) await store.tombstone(title, origin, said);
    for (const title of retracts) await store.remove(title, origin);
  };
  return {
    titles: (under) => store.listVisible(under),
    read: async (title) => {
      const rec = await store.get(title);
      if (!rec || rec.meta?.deleted) return undefined;
      return rec.tiddler as unknown as TiddlerFields;
    },
    ...(typeof store.headsNow === "function" ? { headsNow: () => store.headsNow!() } : {}),
    ...(typeof store.holdsHeads === "function" ? { holdsHeads: (heads: readonly string[]) => store.holdsHeads!(heads) } : {}),
    ...(typeof store.editedSince === "function" ? { editedSince: (title: string, base: readonly string[]) => store.editedSince!(title, base) } : {}),
    ...(typeof store.parallelDrafts === "function" ? { crossed: (title: string) => draftsOffLive(store.parallelDrafts!(title)).map((draft) => draft.tiddler as Record<string, unknown>) } : {}),
    ...(typeof store.getAt === "function" ? { readAt: (title: string, heads: readonly string[]) => { const at = store.getAt!(title, heads); return at && !at.meta?.deleted ? at.tiddler as Record<string, unknown> : null; } } : {}),
    setAside: async (title) => (await store.get(title))?.meta?.deleted === true,
    ...(typeof store.carriesMessage === "function" ? { carriesMessage: (message: string) => store.carriesMessage!(message) } : {}),
    ...(typeof store.headsSaying === "function" ? { headsSaying: (message: string) => store.headsSaying!(message) } : {}),
    land: async (fields, writtenOn, message) => {
      const record = await recordOf(fields);
      return store.put(record, origin, { bag, ...(writtenOn !== undefined ? { base: writtenOn } : {}), ...(message !== undefined ? { message } : {}) });
    },
    tombstone: (title, message, base) => store.tombstone(title, origin, message !== undefined || base !== undefined ? { ...(message !== undefined ? { message } : {}), ...(base !== undefined ? { base } : {}) } : undefined),
    landFamily: async (records, leaving, message, base, retracts = []) => move(await Promise.all(records.map(recordOf)), leaving.filter((title) => !retracts.includes(title)), retracts, { ...(message !== undefined ? { message } : {}), ...(base !== undefined ? { base } : {}) }),
    leaveFamily: (tombstones, retracts, change) => move([], tombstones, retracts, change),
    // A SINK THAT KNOWS ITS LAYERS removes in kind: a kāpae where a lower record would surface, a plain retract elsewhere.
    ...(beneath ? { beneath } : {}),
  };
}

/**
 * The composite skin — the bag's WRITABLE layer, or a loud refusal naming the bag. Null from
 * `writableStoreForBag` means the island cannot write that bag; nothing here guesses a default.
 */
export function compositeMemeSink(composite: CompositeStore, bag: string, origin: ChangeOrigin): MemeSink {
  const store = composite.writableStoreForBag(bag);
  if (!store) {
    // Canon answers in its own words: the refusal names the herm and the offer, the road an edit takes.
    refuseCanonEdit(bag, "a write");
    throw new Error(`meme: bag "${bag}" holds no writable layer in this island — a placement never shadows up to the default writable`);
  }
  return storeMemeSink(store, bag, origin, undefined, restsBeneath(composite, bag));
}

/**
 * Whether a layer beneath `bag` holds a title. A layer this composite could not read (a skipped recipe slot, a stand-in for an unread
 * document) counts as holding it: a kāpae, never a plain retract that would let its record surface.
 */
export function restsBeneath(composite: CompositeStore, bag: string): (title: string) => Promise<boolean> {
  const at = composite.layerIndexOf(bag);
  return async (title) => composite.unknownBeneath(bag) || (await composite.resolveAll(title)).some((entry) => composite.layerIndexOf(entry.bagId) < at);
}
