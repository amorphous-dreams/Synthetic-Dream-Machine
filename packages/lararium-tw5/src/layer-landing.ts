/**
 * layer-landing — the one step by which words enter a layer this wiki shows, whoever brings them: a call that names the
 * layer, or a wave of files.
 *
 * The words enter the wiki as any hand's edit does, and the wiki's shore lands them in the layer as one change at the heads
 * their reader stood on. A title another layer covers edits nothing the wiki shows, so its family lands by the layer's own
 * store, as does every title where no shore stands.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-adaptor
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerMeta, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import { rootAddressOf } from "@lararium/mesh/family";
import { neverPersists, type WholeAct } from "./island-adaptor.js";
import { wikiHandsLeave, wikiHasShore, wikiHoldsHand, wikiLandsWhole } from "./island-recipe.js";

/** One change of one layer. `leaves` names every title that goes, `retracts` those among them that go to absent; the others raise a kāpae. */
export interface LayerChange extends Omit<WholeAct, "puts" | "metas" | "retracts" | "own"> {
  readonly puts: readonly LarTiddlerRecord[];
  readonly retracts: readonly string[];
}

/**
 * Land one change in a layer of this wiki. Each family the wiki shows enters the wiki, all of them in one act; `beneath` takes the
 * families another layer covers. A hand still waiting on its save leaves first, and the change stands on the heads before it, so both merge.
 */
export async function landsInLayer(tw5: object, composite: CompositeStore, change: LayerChange, beneath: (covered: LayerChange) => unknown): Promise<void> {
  const at = composite.layerIndexOf(change.bag), titleOf = (record: LarTiddlerRecord): string => String(record.tiddler.title);
  const covered = new Set<string>();
  for (const title of [...change.puts.map(titleOf), ...change.leaves]) {
    const family = rootAddressOf(title);
    if (covered.has(family)) continue;
    const top = await composite.resolveLayered(title);
    if (neverPersists(title) || (top !== null && composite.layerIndexOf(top.bagId) > at)) covered.add(family);
  }
  const part = (under: boolean): LayerChange => {
    const mine = (title: string): boolean => covered.has(rootAddressOf(title)) === under;
    return { ...change, puts: change.puts.filter((record) => mine(titleOf(record))), leaves: change.leaves.filter(mine), retracts: change.retracts.filter(mine) };
  };
  const shown = part(false), titles = [...shown.puts.map(titleOf), ...shown.leaves];
  if (titles.length > 0) {
    const waiting = titles.filter((title) => wikiHoldsHand(tw5, title));
    if (waiting.length > 0) await wikiHandsLeave(tw5, waiting);
    const metas = new Map<string, LarTiddlerMeta>(shown.puts.flatMap((record) => record.meta ? [[titleOf(record), record.meta] as const] : []));
    await wikiLandsWhole(tw5, { ...shown, puts: shown.puts.map((record) => fieldStringsOf(record.tiddler as Record<string, unknown>)), ...(metas.size > 0 ? { metas } : {}) });
  }
  if (covered.size > 0) await beneath(part(true));
}

/** Land one change by the layer's own store: one write where the store takes a family whole, else record by record, in order. */
export async function landsByStore(store: LarTiddlerStore, change: LayerChange, origin: Parameters<LarTiddlerStore["put"]>[1]): Promise<void> {
  const gone = change.leaves.filter((title) => !change.retracts.includes(title)), base = change.base ? { base: change.base } : {};
  if (typeof store.writeFamily === "function") {
    await store.writeFamily(change.puts, gone, origin, { ...base, ...(change.retracts.length > 0 ? { retracts: change.retracts } : {}) });
    return;
  }
  for (const record of change.puts) await store.put(record, origin);
  for (const title of gone) await store.tombstone(title, origin);
  for (const title of change.retracts) await store.remove(title, origin);
}

/** One decided write; `base` names the heads its words were drawn from, where its writer names any. */
type Held = ({ readonly put: LarTiddlerRecord } | { readonly leaves: "kapae" | "absent" }) & { readonly base?: readonly string[] };

/** One wave's writes, held over the layer's store. */
export interface HeldWave {
  /** The layer's store as the wave reads it: what the wave decided so far, over what the store holds. Each write waits. */
  readonly store: LarTiddlerStore;
  /** True where a decided write waits. */
  waits(): boolean;
  /** Land every waiting write as one change. Called between two carriers, so no page leaves half decided. */
  land(): Promise<void>;
  /** The wave has decided: a write that comes after (a rename's move, a family whose turn another hand held) lands at once, alone. */
  ends(): void;
}

/**
 * A WAVE DECIDES, THEN LANDS TOGETHER. `lands` takes one change at a time, at the heads the wave began from, so an edit made meanwhile
 * merges beside it. A write that names its own beginning lands there. A title this wave already landed builds on the change that carried it, so an edit made since merges as well: titles that
 * began in different places leave in changes of their own.
 */
export function heldWave(store: LarTiddlerStore, lands: (change: Pick<LayerChange, "puts" | "leaves" | "retracts" | "base">) => Promise<void>): HeldWave {
  const began = store.headsNow?.() ?? undefined, carriedAt = new Map<string, readonly string[]>();
  let held = new Map<string, Held>(), leaving: ReadonlyMap<string, Held> = new Map(), last: Promise<void> = Promise.resolve(), ended = false;
  const drawn = (base: readonly string[] | undefined): { readonly base?: readonly string[] } => base ? { base } : {};
  const decided = (title: string): Held | undefined => held.get(title) ?? leaving.get(title);
  const flush = async (writes: ReadonlyMap<string, Held>): Promise<void> => {
    const groups = new Map<string, { readonly base: readonly string[] | undefined; readonly puts: LarTiddlerRecord[]; readonly leaves: string[]; readonly retracts: string[] }>();
    for (const [title, write] of writes) {
      const base = write.base ?? carriedAt.get(title) ?? began, key = (base ?? []).join(" ");
      let group = groups.get(key);
      if (!group) groups.set(key, group = { base, puts: [], leaves: [], retracts: [] });
      if ("put" in write) { group.puts.push(write.put); continue; }
      group.leaves.push(title);
      if (write.leaves === "absent") group.retracts.push(title);
    }
    leaving = writes;
    // The store names the change that carried each title as it lands: the first telling reads as this wave's own.
    const told = new Map<string, readonly string[]>();
    const stopHearing = store.subscribe((change) => { if (change.writtenAt && writes.has(change.title) && !told.has(change.title)) told.set(change.title, change.writtenAt); });
    try {
      for (const { base, ...change } of groups.values()) await lands({ ...change, ...(base ? { base } : {}) });
    } finally { leaving = new Map(); stopHearing(); }
    for (const [title, heads] of told) carriedAt.set(title, heads);
  };
  const land = (): Promise<void> => {
    const writes = held;
    held = new Map();
    const mine = last.then(() => writes.size > 0 ? flush(writes) : undefined);
    last = mine.catch(() => undefined);
    return mine;
  };
  const take = async (writes: Iterable<readonly [string, Held]>): Promise<void> => {
    for (const [title, write] of writes) { held.delete(title); held.set(title, write); }
    if (ended) await land();
  };
  const doors: Partial<LarTiddlerStore> = {
    get: async (title) => {
      const write = decided(title);
      if (!write) return store.get(title);
      return "put" in write ? write.put : write.leaves === "absent" ? null : { tiddler: { title } as LarTiddlerRecord["tiddler"], meta: { deleted: true } };
    },
    listVisible: async (under = "") => {
      const standing = await store.listVisible(under), waiting = new Map([...leaving, ...held]);
      if (waiting.size === 0) return standing;
      return [...standing.filter((title) => !waiting.has(title)), ...[...waiting].flatMap(([title, write]) => "put" in write && title.startsWith(under) ? [title] : [])];
    },
    put: (record, _origin, options) => take([[String(record.tiddler.title), { put: record, ...drawn(options?.base) }]]),
    tombstone: (title, _origin, options) => take([[title, { leaves: "kapae", ...drawn(options?.base) }]]),
    remove: (title) => take([[title, { leaves: "absent" }]]),
    writeFamily: (puts, tombstones, _origin, options) => take([
      ...puts.map((put) => [String(put.tiddler.title), { put, ...drawn(options?.base) }] as const),
      ...tombstones.map((title) => [title, { leaves: "kapae", ...drawn(options?.base) }] as const),
      ...(options?.retracts ?? []).map((title) => [title, { leaves: "absent", ...drawn(options?.base) }] as const),
    ]),
  };
  return {
    store: new Proxy(store, {
      get(target, prop) {
        if (Object.hasOwn(doors, prop)) return doors[prop as keyof LarTiddlerStore];
        const value = Reflect.get(target, prop, target) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    }),
    waits: () => held.size > 0,
    land,
    ends: () => { ended = true; },
  };
}

/** True where a write of `store`'s layer may enter the wiki: a shore stands, and this wiki's own stack mounts that very store to write. */
export function layerEntersWiki(tw5: object, composite: CompositeStore, bag: string, store: LarTiddlerStore): boolean {
  return wikiHasShore(tw5) && composite.writableStoreForBag(bag) === store;
}
