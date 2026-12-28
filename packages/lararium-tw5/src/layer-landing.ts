/**
 * layer-landing — the one step by which words enter a layer this wiki shows, whoever brings them: a call that names the
 * layer, or a wave of files.
 *
 * The words enter the wiki as any hand's edit does, and the wiki's shore lands them in the layer as one change at the heads
 * their reader stood on. A title a higher layer covers edits nothing the wiki shows, so the shore writes it in that same change
 * and the wiki keeps showing the page above. Where no shore stands, the change lands by the layer's own store.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-adaptor
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { LarTiddlerMeta, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import { neverPersists, type WholeAct } from "./island-adaptor.js";
import { COVERED_WORDS_ALERT_PREFIX } from "./record-port-projection.js";
import { wikiHandsLeave, wikiHasShore, wikiHoldsHand, wikiLandsWhole } from "./island-recipe.js";

/** One change of one layer. `leaves` names every title that goes, `retracts` those among them that go to absent; the others raise a kāpae. */
export interface LayerChange extends Omit<WholeAct, "puts" | "metas" | "retracts" | "own" | "beneath"> {
  readonly puts: readonly LarTiddlerRecord[];
  readonly retracts: readonly string[];
}

/** The alert's words. A page leaves the list once the copy above it goes, so the list always says what a copy covers now. */
const COVERED = `<$let layer={{!!bag}}><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[1]]" variable="any" emptyMessage="Every page that took new words here shows them.">` +
  `New words landed in <$text text=<<layer>>/> under pages this wiki shows from a copy above. Each keeps showing the copy; delete the copy to see the new words.</$list>` +
  `<ul><$list filter="[list[!!list]] :filter[lar.bag[]!match<layer>] +[limit[12]]"><li><$link/></li></$list></ul></$let>`;

/** Say on the alert rail which pages took new words under a copy above, one alert a layer. It rests in the wiki's temp layer, so an open page hears it too (`islandSays`). */
async function sayCovered(tw5: object, composite: CompositeStore, bag: string, pages: readonly string[]): Promise<void> {
  const temp = composite.layerIds.find((id) => id.endsWith("/temp"));
  if (pages.length === 0 || temp === undefined) return;
  const title = COVERED_WORDS_ALERT_PREFIX + bag, stood = (await composite.get(title))?.tiddler["list"];
  const { utils } = (tw5 as { $tw: { utils: { parseStringArray(value: unknown): string[] | null; stringifyList(list: readonly string[]): string } } }).$tw;
  const list = utils.stringifyList([...new Set([...pages, ...(utils.parseStringArray(stood ?? "") ?? [])])]);
  await composite.put({ tiddler: { title, tags: "$:/tags/Alert", component: "lararium", "alert-kind": "covered-words", bag, list, text: COVERED } },
    { kind: "lares-verb", requestId: `covered-words-${bag}` }, { bag: temp },
  ).catch((error: unknown) => { console.warn(`[layer-landing] ${pages.length} page(s) of ${bag} took words under a copy above, and the alert did not stand: ${String(error)}`); });
}

/**
 * Land one change in a layer of this wiki, by its shore. Each title the wiki shows from this layer enters the wiki; a title a higher
 * layer covers lies beneath what the wiki shows, and leaves by the shore in the same change. Answers how many titles lie beneath. A hand
 * still waiting on its save leaves first, and the change stands on the heads before it, so both merge.
 */
export async function landsInLayer(tw5: object, composite: CompositeStore, change: LayerChange): Promise<number> {
  const at = composite.layerIndexOf(change.bag), titleOf = (record: LarTiddlerRecord): string => String(record.tiddler.title);
  const covered = new Set<string>(), unseen: string[] = [], textOf = new Map(change.puts.map((record) => [titleOf(record), record.tiddler["text"] ?? ""] as const));
  for (const title of new Set([...change.puts.map(titleOf), ...change.leaves])) {
    const top = await composite.resolveLayered(title);
    if (neverPersists(title) || (top !== null && composite.layerIndexOf(top.bagId) > at)) covered.add(title);
    // The person sees the copy above, so words that differ from it land where nobody looks.
    if (top !== null && !top.record.meta?.deleted && covered.has(title) && !neverPersists(title) && !title.startsWith("$:/") && textOf.has(title) && textOf.get(title) !== (top.record.tiddler["text"] ?? "")) unseen.push(title);
  }
  const shown = change.puts.filter((record) => !covered.has(titleOf(record))), leaves = change.leaves.filter((title) => !covered.has(title));
  const waiting = [...shown.map(titleOf), ...leaves].filter((title) => wikiHoldsHand(tw5, title));
  if (waiting.length > 0) await wikiHandsLeave(tw5, waiting);
  const metas = new Map<string, LarTiddlerMeta>(shown.flatMap((record) => record.meta ? [[titleOf(record), record.meta] as const] : []));
  await wikiLandsWhole(tw5, {
    ...change, leaves, puts: shown.map((record) => fieldStringsOf(record.tiddler as Record<string, unknown>)), ...(metas.size > 0 ? { metas } : {}),
    ...(covered.size > 0 ? { beneath: { puts: change.puts.filter((record) => covered.has(titleOf(record))), leaves: change.leaves.filter((title) => covered.has(title)) } } : {}),
  });
  await sayCovered(tw5, composite, change.bag, unseen);
  return covered.size;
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
