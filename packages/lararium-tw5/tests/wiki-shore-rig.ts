/**
 * The rig every suite over the wiki shore stands on: a real TiddlyWiki
 * through `test-wiki.ts`, real `AutomergeDocStore`s over a real automerge-repo `Repo`, a `CompositeStore`
 * with a read-only canon layer plus writable working and draft layers, and `ManualBoundary`.
 *
 * Every composite store call is recorded SYNCHRONOUSLY at the call, so a vector reads what the shore
 * issued in a given turn, with the exact `base` argument and the bag.
 */
import { vi } from "vitest";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { plainEntries } from "@lararium/mesh/stored-value";
import { IslandAdaptor } from "../src/island-adaptor.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { bootTestWiki } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

export const canonBag = wikiBagUri("shore-road");
export const workingBag = wikiSlotUri("shore-road", "working");
export const draftBag = wikiSlotUri("shore-road", "draft");
export const personalBag = wikiSlotUri("shore-road", "personal");
export const tempBag = wikiSlotUri("shore-road", "temp");
export const remote = { kind: "crdt-remote", edgeIsland: "shore-road-peer" } as const;

/** A document as a test reads it: `tiddlers` holds plain records, every stored value unwrapped. */
export interface PlainDoc { readonly tiddlers: Record<string, LarTiddlerRecord> }
export function plainDoc(doc: LarDoc | undefined): PlainDoc {
  return { tiddlers: Object.fromEntries(plainEntries(doc?.tiddlers)) };
}

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
const automerge = meshRequire("@automerge/automerge") as {
  save(doc: LarDoc): Uint8Array;
  getAllChanges(doc: LarDoc): unknown[];
};

export const turns = async (n = 8): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };
/** Resolves after the wiki's own `change` dispatch (TiddlyWiki dispatches on `process.nextTick`, FIFO). */
export const afterDispatch = (): Promise<void> => new Promise<void>((resolve) => process.nextTick(resolve));

export class ManualBoundary {
  private adaptor: IslandAdaptor | null = null;
  bind(adaptor: IslandAdaptor): void { this.adaptor = adaptor; }
  pending(): number { return this.adaptor?.pendingTitles().length ?? 0; }
  fire(): void { if (!this.adaptor) throw new Error("boundary has no adaptor"); void this.adaptor.boundary().catch(() => {}); }
  /** The boundary, awaited: resolves once the drain it started rests, a refusal and its alert included (a refused drain answers, never throws). */
  settle(): Promise<void> { if (!this.adaptor) throw new Error("boundary has no adaptor"); return this.adaptor.boundary().catch(() => {}); }
}

export interface StoreCall {
  readonly kind: "family" | "tombstone";
  readonly bag: string | undefined;
  readonly puts: readonly string[];
  readonly deletes: readonly string[];
  /** The titles the call retracted to absent in the same change (a plain delete: no kāpae rises). */
  readonly retracts?: readonly string[];
  readonly base: readonly string[] | undefined;
}

export interface RigOptions {
  readonly instanceId?: string;
  /** The hearth's short name, as its island's manifest carries it. */
  readonly hearth?: string;
  readonly boundary?: ManualBoundary;
  readonly yieldHost?: () => Promise<void>;
  /** An engine to stand over in place of a fresh boot. */
  readonly engine?: TW5Engine;
  /** What a slot's pointer names, where it departs from the wiki's own slot. */
  readonly pointers?: Readonly<Record<string, string>>;
  /** Whether the canon layer accepts writes (default: it does not). */
  readonly canonWritable?: boolean;
  /** The id the canon layer answers to (default `canonBag`), so a suite can seat a named bag at the floor. */
  readonly canonId?: string;
  /** Mount the personal layer (above working) and the temp layer (on top), as a recipe's composition does. */
  readonly upperSlots?: boolean;
  /** The face holds no writer's seat: the shared layers read only, and its `personal` layer takes the saves, as `slotLayerFlags` lays them. Needs `upperSlots`. */
  readonly seatless?: boolean;
  /** Leave the working layer unmounted, though the recipe pointers still name it. */
  readonly noWorking?: boolean;
  /** Leave the draft layer unmounted, as the daemon wiki stands (one writable top), though the draft pointer still names it. */
  readonly noDraft?: boolean;
  /** Saved docs to import, so a second shore stands over the same history as a first. */
  readonly docs?: { canon?: Uint8Array; working?: Uint8Array; draft?: Uint8Array; personal?: Uint8Array };
}

export type Rig = Awaited<ReturnType<typeof shoreRig>>;

export async function shoreRig(opts: RigOptions = {}) {
  const instanceId = opts.instanceId ?? "shore-road";
  const engine = opts.engine ?? await bootTestWiki();
  const wiki = engine.$tw.wiki as unknown as {
    addTiddler(t: unknown): void;
    deleteTiddler(t: string): void;
    getTiddler(t: string): { fields: Record<string, unknown> } | undefined;
    getChangeCount(t: string): number;
    allTitles(): string[];
    filterTiddlers(filter: string): string[];
    addEventListener(type: "change", fn: (changes: unknown) => void): void;
  };
  const Tiddler = (engine.$tw as unknown as { Tiddler: new (...f: Array<Record<string, unknown>>) => unknown }).Tiddler;
  for (const [name, value] of [["bag", opts.seatless === true ? personalBag : workingBag], ["temp", wikiSlotUri("shore-road", "temp")], ["draft", draftBag], ["personal", wikiSlotUri("shore-road", "personal")]]) {
    wiki.addTiddler(new Tiddler({ title: `lar:///ha.ka.ba/lararium/config/current-wiki-${name}`, text: opts.pointers?.[name!] ?? value }));
  }
  const repo = openRepo({ backend: new MemoryBackend() });
  const open = async (saved: Uint8Array | undefined) => saved ? await repo.import<LarDoc>(saved) : await repo.create<LarDoc>(emptyLarDoc());
  const canonHandle = await open(opts.docs?.canon);
  const workingHandle = await open(opts.docs?.working);
  const draftHandle = await open(opts.docs?.draft);
  const canon = new AutomergeDocStore(canonHandle, opts.canonId ?? canonBag);
  const working = new AutomergeDocStore(workingHandle, workingBag);
  const draft = new AutomergeDocStore(draftHandle, draftBag);
  const personalHandle = await open(opts.docs?.personal);
  const personal = new AutomergeDocStore(personalHandle, personalBag);
  const temp = new MemoryTiddlerStore();
  const composite = new CompositeStore();
  composite.addLayer({ bagId: opts.canonId ?? canonBag, store: canon, writable: opts.canonWritable === true, defaultWritable: false });
  if (opts.noWorking !== true) composite.addLayer({ bagId: workingBag, store: working, writable: opts.seatless !== true, defaultWritable: opts.seatless !== true });
  if (opts.upperSlots === true) composite.addLayer({ bagId: personalBag, store: personal, writable: true, defaultWritable: opts.seatless === true });
  if (opts.noDraft !== true) composite.addLayer({ bagId: draftBag, store: draft, writable: true, defaultWritable: false });
  if (opts.upperSlots === true) composite.addLayer({ bagId: tempBag, store: temp, writable: true, defaultWritable: false });

  const calls: StoreCall[] = [];
  /** Every hand-origin put or tombstone the shore sent into a bag outside this wiki's own slots. */
  const outsideSlots: string[] = [];
  const ownSlots = new Set<string>([workingBag, draftBag, wikiSlotUri("shore-road", "temp"), wikiSlotUri("shore-road", "personal")]);
  const writeFamily = composite.writeFamily.bind(composite);
  const tombstoneInBag = composite.tombstoneInBag.bind(composite);
  const failures: { family: Error | null; /** The one bag `family` refuses in; null refuses in all. */ in: string | null; tombstone: Error | null; gate: Promise<void> | null; hold: Promise<void> | null; deleteTitle: string | null; holdDelete: { title: string; until: Promise<void> } | null } = { family: null, in: null, tombstone: null, gate: null, hold: null, deleteTitle: null, holdDelete: null };
  vi.spyOn(composite, "writeFamily").mockImplementation((puts, deletes, origin, options) => {
    const destination = options?.bag ?? composite.defaultWritableBagId() ?? undefined;
    if (destination && !ownSlots.has(destination) && origin.kind === "tw-local") outsideSlots.push(`family ${destination}`);
    calls.push({ kind: "family", bag: destination, puts: puts.map((p) => p.tiddler.title), deletes: [...deletes], ...(options?.retracts?.length ? { retracts: [...options.retracts] } : {}), base: options?.base });
    const leaving = [...deletes, ...options?.retracts ?? []];
    if (failures.holdDelete && leaving.includes(failures.holdDelete.title)) return failures.holdDelete.until.then(() => writeFamily(puts, deletes, origin, options));
    if (failures.hold && options?.bag === draftBag) { const held = failures.hold; return held.then(() => writeFamily(puts, deletes, origin, options)); }
    if (failures.deleteTitle && leaving.includes(failures.deleteTitle)) return Promise.reject(new Error("source removal refused"));
    // A refused plain delete (a retract) fails as a refused tombstone does: the title stays owed.
    if (failures.tombstone && options?.retracts?.length) return Promise.reject(failures.tombstone);
    if (failures.family && (failures.in === null || failures.in === destination)) { const fault = failures.family; return (failures.gate ?? Promise.resolve()).then(() => { throw fault; }); }
    return writeFamily(puts, deletes, origin, options);
  });
  vi.spyOn(composite, "tombstoneInBag").mockImplementation((bag, title, origin, options) => {
    const destination = bag || composite.defaultWritableBagId() || "";
    if (!ownSlots.has(destination) && origin.kind === "tw-local") outsideSlots.push(`tombstone ${destination}`);
    calls.push({ kind: "tombstone", bag, puts: [], deletes: [title], base: options?.base });
    if (failures.tombstone) return Promise.reject(failures.tombstone);
    return tombstoneInBag(bag, title, origin, options);
  });

  const adaptor = new IslandAdaptor(engine, composite, instanceId, opts.hearth);
  opts.boundary?.bind(adaptor);
  // A mount tells the shore where each layer stood when the wiki read it.
  adaptor.standFromSeed({ stands: new Map(), layerHeads: new Map([canon, working, draft, personal].map((store) => [store.bagId!, store.headsNow()!])) });
  adaptor.installLandingQueue(opts.yieldHost);
  // A changeset closes a store change after its URI changes, so a title is heard when its changeset arrives.
  const arrivals: string[] = [];
  const hearers = new Set<() => void>();
  const hearArrival = (): void => { for (const hearer of [...hearers]) hearer(); };
  const onChangeset = adaptor.onChangeset.bind(adaptor);
  vi.spyOn(adaptor, "onChangeset").mockImplementation((changes) => { for (const change of changes) arrivals.push(change.title); onChangeset(changes); hearArrival(); });
  adaptor.start();
  const unbridge = bridgeWikiToAdaptor(engine, adaptor);
  await turns();
  return {
    engine, wiki, Tiddler, repo, instanceId, composite, adaptor, unbridge, calls, failures, arrivals, hearers, outsideSlots,
    canonHandle, workingHandle, draftHandle, personalHandle, canon, working, draft, personal, temp,
    handles: { [canonBag]: canonHandle, [workingBag]: workingHandle, [draftBag]: draftHandle, [personalBag]: personalHandle } as Record<string, typeof canonHandle>,
    saved: () => ({
      canon: automerge.save(canonHandle.doc()!), working: automerge.save(workingHandle.doc()!), draft: automerge.save(draftHandle.doc()!),
    }),
    // A bag's document as a test reads it: every record unwrapped through the one door (`plainEntries`).
    doc: (bag: string): PlainDoc => plainDoc((({ [canonBag]: canonHandle, [workingBag]: workingHandle, [draftBag]: draftHandle, [personalBag]: personalHandle } as Record<string, typeof canonHandle>)[bag]!).doc() as LarDoc),
    changes: (bag: string): number => automerge.getAllChanges((({ [canonBag]: canonHandle, [workingBag]: workingHandle, [draftBag]: draftHandle, [personalBag]: personalHandle } as Record<string, typeof canonHandle>)[bag]!).doc() as LarDoc).length,
    stop: async (): Promise<void> => {
      unbridge();
      try {
        await adaptor.stop();
        if (outsideSlots.length > 0) throw new Error(`a hand wrote outside the wiki's own slots: ${outsideSlots.join(", ")}`);
      } finally { await repo.shutdown(); }
    },
  };
}

/**
 * Land every record a bag's document holds (a tombstone included) through the shore's own door, one wave per title carrying the
 * document's heads: what a fresh shore over standing documents hears when that layer joins it (`CompositeStore.addLayer`).
 */
export function landWhole(adaptor: IslandAdaptor, store: AutomergeDocStore): void {
  const doc = (store as unknown as { handle: { doc(): LarDoc | undefined } }).handle.doc();
  const heads = store.headsNow() ?? undefined;
  const bag = store.bagId;
  for (const title of Object.keys(doc?.tiddlers ?? {})) {
    const { record } = store.readNow(title);
    if (!record) continue;
    adaptor.onUriChanged({ title, record, origin: { kind: "crdt-remote", edgeIsland: bag ?? "automerge" }, ...(bag !== undefined ? { bag } : {}), ...(heads !== undefined ? { heads } : {}) });
  }
}

/** A second actor over its own Repo: imports the bag's doc, writes, and merges back into the shore's handle. */
export async function peerWrite(r: Rig, bag: string, records: readonly LarTiddlerRecord[], beforeMerge?: () => void): Promise<void> {
  const peerRepo = openRepo({ backend: new MemoryBackend() });
  const peerHandle = await peerRepo.import<LarDoc>(automerge.save(r.handles[bag]!.doc()!));
  const peerStore = new AutomergeDocStore(peerHandle, bag);
  for (const record of records) await peerStore.put(record, { kind: "crdt-remote", edgeIsland: `peer-of-${r.instanceId}` });
  const before = r.arrivals.length;
  beforeMerge?.();
  r.handles[bag]!.merge(peerHandle);
  await arrived(r, before, records.map((record) => record.tiddler.title));
  await peerRepo.shutdown();
}

/**
 * Waits on the store's own event until the shore has heard every title since `before` arrivals. No clock and no turn
 * count. A caller that wants the landing those arrivals queued asks the adaptor's `landingIdle()` next; a held host
 * yield keeps the landing parked on purpose. A title the store never raises hangs the wait to the test's own timeout.
 */
export async function arrived(r: Rig, before: number, titles: readonly string[]): Promise<void> {
  await new Promise<void>((resolve) => {
    const check = (): void => {
      const heard = new Set(r.arrivals.slice(before));
      if (titles.every((title) => heard.has(title))) { r.hearers.delete(check); resolve(); }
    };
    r.hearers.add(check);
    check();
  });
}

/** A `change` listener registered after the bridge: records how many store calls stood when the dispatch reached it. */
export function atDispatch(r: Rig): { readonly seen: () => number } {
  let seen = -1;
  r.wiki.addEventListener("change", () => { seen = r.calls.length; });
  return { seen: () => seen };
}

export const draftTitleOf = (target: string): string => `Draft of '${target}'`;

/** What `makeDraftTiddler` writes: the target's fields, a title, and the two draft fields. */
export function openDraft(r: Rig, target: string, text = "draft"): string {
  const title = draftTitleOf(target);
  const standing = r.wiki.getTiddler(target)?.fields ?? {};
  r.wiki.addTiddler(new r.Tiddler({ text: "" }, standing, { title, "draft.title": target, "draft.of": target, text }));
  return title;
}

/** One keystroke on a draft: the editor writes the draft with the new text. */
export function typeInto(r: Rig, title: string, text: string, extra: Record<string, unknown> = {}): void {
  const standing = r.wiki.getTiddler(title)!.fields;
  r.wiki.addTiddler(new r.Tiddler(standing, { text }, extra));
}

/** The synchronous sequence `handleSaveTiddlerEvent` performs (one `change` dispatch). */
export function saveSequence(r: Rig, draftTitle: string, extra: Record<string, unknown> = {}): { target: string } {
  const fields = r.wiki.getTiddler(draftTitle)!.fields;
  const draftOf = String(fields["draft.of"] ?? "");
  const target = String(fields["draft.title"] ?? "").trim() || draftOf;
  r.wiki.addTiddler(new r.Tiddler(fields, { title: target, "draft.title": undefined, "draft.of": undefined }, extra));
  r.wiki.deleteTiddler(draftTitle);
  if (target !== draftOf) r.wiki.deleteTiddler(draftOf);
  return { target };
}

export function storeText(r: Rig, bag: string, title: string): string | undefined {
  const record = r.doc(bag).tiddlers[title];
  return record && !record.meta?.deleted ? String(record.tiddler.text) : undefined;
}
export function storeDeleted(r: Rig, bag: string, title: string): boolean {
  return r.doc(bag).tiddlers[title]?.meta?.deleted === true;
}
/** Whether a bag's document holds no entry for the title at all: a plain delete leaves neither record nor kāpae. */
export function storeAbsent(r: Rig, bag: string, title: string): boolean {
  return r.doc(bag).tiddlers[title] === undefined;
}
export type { TW5Engine };

type Layer = "canon" | "working" | "personal" | "draft";
type Fields = Record<string, unknown> & { title: string };
export const BAGS: Record<Layer, string> = { canon: canonBag, working: workingBag, personal: personalBag, draft: draftBag };
export const POINTER = (slot: string): string => `lar:///ha.ka.ba/lararium/config/current-wiki-${slot}`;

/** Engines at rest, each holding exactly what it booted with; a shore takes one and hands it back as it stops. */
const resting: Array<{ engine: TW5Engine; stood: Map<string, unknown>; hears: unknown[] }> = [];
async function engineAtRest(): Promise<(typeof resting)[number]> {
  const held = resting.pop();
  if (held) return held;
  const engine = await bootTestWiki();
  const wiki = engine.wiki as unknown as { allTitles(): string[]; getTiddler(title: string): unknown; eventListeners?: { change?: unknown[] } };
  return { engine, stood: new Map(wiki.allTitles().map((title) => [title, wiki.getTiddler(title)])), hears: [...(wiki.eventListeners?.change ?? [])] };
}

const standingNow = new Set<() => Promise<void>>();
/** Stop every shore a case stood and rest its engine; each suite hangs it on `afterEach`. */
export async function stopShores(): Promise<void> { for (const stop of [...standingNow]) await stop(); }

export type Shore = Awaited<ReturnType<typeof shore>>;
/**
 * A shore over records its layers already hold, with the gestures a person makes on the page and what each place then says. A store's
 * place reads as its words, `(kapae)` for a raised mark, null for nothing.
 */
export async function shore(layers: Partial<Record<Layer, readonly Fields[]>> = {}, more: RigOptions = {}) {
  const at = await engineAtRest();
  let gate: Promise<void> | null = null, open = (): void => {};
  const boundary = new ManualBoundary();
  const r = await shoreRig({ boundary, upperSlots: true, yieldHost: async () => { await (gate ?? turns(1)); }, engine: at.engine, ...more });
  const seat = async (layer: Layer, records: readonly Fields[]): Promise<void> => { if (records.length > 0) await r[layer].writeFamily(records.map((tiddler) => ({ tiddler }) as LarTiddlerRecord), [], remote); };
  for (const layer of ["canon", "working", "personal", "draft"] as const) await seat(layer, layers[layer] ?? []);
  await turns();
  // A layer that opens over a standing document lands it whole, canon first.
  if (more.docs) for (const store of [r.canon, r.working, r.personal, r.draft]) landWhole(r.adaptor, store);
  await r.adaptor.armSeedCheckpoint();
  await r.adaptor.landingIdle();
  /** What the page did leaves, what the stores answered lands. A held queue stays held. */
  const rest = async (): Promise<void> => {
    for (let pass = 0; pass < 2; pass++) {
      await afterDispatch();
      if (gate) { boundary.fire(); await turns(24); } else { await boundary.settle(); await r.adaptor.landingIdle(); await turns(2); }
    }
  };
  let stopped: Promise<void> | null = null, spent = false;
  const stop = (): Promise<void> => stopped ??= (async () => {
    standingNow.delete(stop);
    await open();
    r.failures.family = r.failures.tombstone = r.failures.deleteTitle = null;
    r.unbridge();
    // A case that leaves a write owed says so itself; every case answers for a write outside the wiki's own slots.
    try { await r.adaptor.stop().catch(() => {}); if (r.outsideSlots.length > 0) throw new Error(`a hand wrote outside the wiki's own slots: ${r.outsideSlots.join(", ")}`); } finally {
      await r.repo.shutdown();
      const wiki = at.engine.wiki as unknown as { allTitles(): string[]; getTiddler(title: string): unknown; addTiddler(t: unknown): void; deleteTiddler(title: string): void; eventListeners?: { change?: unknown[] } };
      for (const title of wiki.allTitles()) if (!at.stood.has(title)) wiki.deleteTiddler(title);
      for (const [title, tiddler] of at.stood) if (wiki.getTiddler(title) !== tiddler) wiki.addTiddler(tiddler);
      await turns(2);
      if (wiki.eventListeners?.change) wiki.eventListeners.change = [...at.hears];
      if (!spent) resting.push(at);
    }
  })();
  standingNow.add(stop);
  const fields = (title: string): Record<string, unknown> => r.wiki.getTiddler(title)?.fields ?? { title };
  const live = (bag: string): Array<Record<string, unknown>> => Object.values(r.doc(bag).tiddlers).filter((held) => !held.meta?.deleted).map((held) => held.tiddler as Record<string, unknown>);
  return {
    ...r, boundary, rest, stop, seat, fields,
    /** This case changed the engine past what a rest undoes: no later shore stands over it. */
    spend: (): void => { spent = true; },
    /** Hold the landing queue: what a store changes stands there while the page has not heard it. */
    hold: (): void => { gate = new Promise<void>((resolve) => { open = resolve; }); },
    release: async (): Promise<void> => { gate = null; await open(); await turns(24); await rest(); },
    /** Type on the page: the standing fields under the new ones, one `addTiddler`. */
    type: (title: string, change: string | Record<string, unknown>): void => r.wiki.addTiddler(new r.Tiddler(fields(title), { title }, typeof change === "string" ? { text: change } : change)),
    /** Lay records into the page whole. */
    lay: (...tiddlers: Fields[]): void => { for (const tiddler of tiddlers) r.wiki.addTiddler(new r.Tiddler(tiddler)); },
    /** Open a draft of a title and type into it; the draft reaches its store. */
    draftOf: async (target: string, text: string, as?: string): Promise<string> => {
      const draft = openDraft(r, target, text);
      if (as !== undefined) typeInto(r, draft, text, { "draft.title": as });
      await rest();
      return draft;
    },
    /** Press save on a draft: TiddlyWiki's own sequence, in one dispatch. */
    save: (draft: string): void => { saveSequence(r, draft); },
    /** A vessel that answers each write's receipt while `ok` stands, and refuses it while it does not. */
    vessel: (): { ok: boolean } => {
      const answers = { ok: true };
      r.adaptor.caps.receipt = {
        begin: () => ({ done: () => {} }), held: () => null, idle: async () => {}, answer: () => false, stalledAsks: () => 0, close: () => {},
        ack: async () => { if (!answers.ok) throw new Error("no receipt came"); },
      } as never;
      return answers;
    },
    /** One layer's document as another stand would open it. */
    export: (layer: Layer): Uint8Array => automerge.save(r.handles[BAGS[layer]]!.doc()!),
    /** What the page shows. */
    /** The layer the words that show rest in, as the wiki's connector answers it. */
    restsIn: (title: string): string | null | undefined => (r.wiki as unknown as { bagOf?(title: string): string | null | undefined }).bagOf?.(title),
    says: (title: string): string | null => { const held = r.wiki.getTiddler(title); return held ? String(held.fields["text"] ?? "") : null; },
    /** What one store holds. */
    held: (layer: Layer, title: string): string | null => {
      const { record } = r[layer].readNow(title);
      return record ? record.meta?.deleted ? "(kapae)" : String(record.tiddler["text"] ?? "") : null;
    },
    /** The words resting beneath a kāpae. */
    beneath: (layer: Layer, title: string): string | null => { const { record } = r[layer].readNow(title); return record?.meta?.deleted ? String(record.tiddler["text"] ?? "") : null; },
    /** The words of each draft that keeps another hand's edit of a title, in the draft layer. */
    kept: (target: string): string[] => live(draftBag).filter((draft) => draft["draft.of"] === target && draft["lar-conflict-fields"] !== undefined).map((draft) => String(draft["text"])).sort(),
    /** Each alert that stands on the page. */
    alerts: (): string[] => r.wiki.filterTiddlers("[tag[$:/tags/Alert]]").map((title) => title.replace("$:/temp/lares/alert/", "")),
    /** The writes the page sent since `mark`, each as `layer: titles`; a minus marks a raised kāpae, a cross a plain leaving. */
    sent: (mark = 0): string[] => r.calls.slice(mark).map((call) => `${Object.entries(BAGS).find(([, bag]) => bag === call.bag)?.[0] ?? (call.bag === tempBag ? "temp" : call.bag)}: ${[...call.puts, ...call.deletes.map((t) => `-${t}`), ...(call.retracts ?? []).map((t) => `x${t}`)].join(" ")}`),
    /** Another device over the same bag's history: it acts apart, then its document meets this one. */
    peer: async (layer: Layer, act: (store: AutomergeDocStore) => Promise<void>, meanwhile?: () => Promise<void>): Promise<void> => {
      const repo = openRepo({ backend: new MemoryBackend() });
      const handle = await repo.import<LarDoc>(automerge.save(r.handles[BAGS[layer]]!.doc()!));
      await act(new AutomergeDocStore(handle, BAGS[layer]));
      await meanwhile?.();
      r.handles[BAGS[layer]]!.merge(handle);
      await turns(12);
      if (!gate) await rest();
      await repo.shutdown();
    },
  };
}

const CARRIER = "text/memetic-wikitext+tiddlywiki";
export const slotMark = (...slots: string[]): string => slots.map((slot) => `<<~ kahea ahu slot=\`#/${slot}\`>>\n`).join("\n");
/** A meme as the stores hold it placed: a root naming two slots, the first holding a slot of its own. */
export const familyOf = (root: string): Fields[] => [
  { title: root, type: CARRIER, text: `intro\n\n${slotMark("a", "b")}` },
  { title: `${root}#/a`, type: CARRIER, text: `a body\n\n${slotMark("a/deep")}` },
  { title: `${root}#/a/deep`, type: CARRIER, text: "deep body" },
  { title: `${root}#/b`, type: CARRIER, text: "b body" },
];
/** The same kind of page as a person types it: framed whole, each slot's body in place. */
export const framed = (root: string, ...slots: string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${root}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${root.slice("lar:///".length)}"\n\`\`\`\n\n` +
  slots.map((slot) => `<<~ ahu slot=\`#/${slot}\`>>\n\n${slot} typed\n\n<<~/ahu>>\n`).join("\n") + `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
