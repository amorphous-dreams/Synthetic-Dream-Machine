/**
 * The rig the tiddler-door suites share: a real wiki, a store per layer beneath it, a small shore that lands each store change in
 * the wiki, and the door's verbs bound to both. An engine boots once per suite file; each `rig()` hands it back as it booted, over
 * fresh stores. A case that needs a second wiki beside the first asks for it by name (`as`).
 */
import { readFileSync } from "node:fs";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { placeMeme, wikiMemeSink } from "../src/place-meme.js";
import {
  makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor, makeTiddlerRenameReactor, makeWikiFilterReactor,
  makeWikiRenderReactor, makeWikiStatusReactor, TIDDLER_CALL_SEATS, tiddlerCallSource, type TiddlerVerbOptions,
} from "../src/tiddler-verbs.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { VerbTable, makeCallReactor, type VerbContext } from "../src/verb-dispatcher.js";
import { MSG_CALL_SEATS, makeMsgReactor } from "../src/msg-verbs.js";
import { CallRefusal } from "../src/modules/call.js";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { bootTestWiki, houseCarrier } from "./test-wiki.js";
import { Repo } from "./wiki-shore-rig.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Answer = Record<string, any>;
export type Cap = VerbContext["cap"];
export type By = Cap | Partial<VerbContext>;

export const DAEMON = bagUri("daemon");
export const CANON = bagUri("lares");
export const PERSONAL = "lar:///ha.ka.ba/wikis/daemon/personal";
export const SEALED = bagUri("sealed");
export const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
export const MEME = "lar:///t/x";
export const SECRET = "$:/temp/lares/secret";

/** The face that writes the working layer and reads everything. */
export const writer: Cap = async (access, bag) => (bag === DAEMON || access === "read" ? { ok: true } : { ok: false, reason: "no-grant" });
export const reader: Cap = async (access) => (access === "read" ? { ok: true } : { ok: false, reason: "read-only-seat" });
export const stranger: Cap = async () => ({ ok: false, reason: "no-grant" });
/** The face that reads and writes the working layer and nothing else. */
export const only: Cap = async (_access, bag) => (bag === DAEMON ? { ok: true } : { ok: false, reason: "no-grant" });
export const everywhere: Cap = async () => ({ ok: true });

export const ctx = (by: By = writer): VerbContext => ({
  daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: writer, ...(typeof by === "function" ? { cap: by } : by),
});

/** A whole carrier at `MEME` holding one slot per name. */
export const memeText = (slots: readonly string[], body = (s: string): string => `body of ${s}`): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${MEME}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\n${body(s)}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** The door's verbs over one wiki's options; a call naming no container reads the worn face's daemon wiki. */
export function doorOver(opts: TiddlerVerbOptions) {
  const verb = (make: typeof makeTiddlerGetReactor) => (args: Record<string, unknown>, by?: By): Promise<Answer> =>
    make(opts)({ ...(args["bag"] === undefined ? { recipe: "default" } : {}), ...args }, ctx(by)) as Promise<Answer>;
  return {
    get: verb(makeTiddlerGetReactor), put: verb(makeTiddlerPutReactor), del: verb(makeTiddlerDeleteReactor), rename: verb(makeTiddlerRenameReactor),
    filter: verb(makeWikiFilterReactor), render: verb(makeWikiRenderReactor), status: verb(makeWikiStatusReactor),
  };
}

const NOTES = Array.from({ length: 12 }, (_, i) => ({
  title: `Note ${String(i + 1).padStart(2, "0")}`, type: "text/vnd.tiddlywiki", tags: "memory", priority: i % 2 ? "low" : "high",
  text: i === 0 ? "the first note" : `see [[Note 01]] and note ${i + 1}`,
}));
const SEEDED = [
  { title: WORKING_POINTER, text: DAEMON }, ...NOTES, { title: "Other", text: "untagged" },
  { title: "Handover", type: "text/vnd.tiddlywiki", text: "Tonight: {{Note 01}}" }, { title: SECRET, text: "device-local" },
];

const booted = new Map<string, { engine: TW5Engine; stood: Map<string, unknown>; own: PropertyDescriptorMap }>();
/** The engine under `as`, holding exactly what it booted with. */
async function engineOf(as: string, relink: boolean): Promise<TW5Engine> {
  const key = `${as} ${relink}`;
  let held = booted.get(key);
  if (!held) {
    const plugin = relink ? [JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8")) as Record<string, unknown>] : [];
    const engine = await bootTestWiki({ extraPlugins: plugin, tiddlers: SEEDED });
    const stood = new Map<string, unknown>(engine.wiki.allTitles().map((title: string) => [title, engine.wiki.getTiddler(title)]));
    booted.set(key, held = { engine, stood, own: Object.getOwnPropertyDescriptors(engine.wiki) });
    return engine;
  }
  const wiki = held.engine.wiki;
  Object.defineProperties(wiki, held.own);
  for (const title of wiki.allTitles() as string[]) if (!held.stood.has(title)) wiki.deleteTiddler(title);
  for (const [title, tiddler] of held.stood) if (wiki.getTiddler(title) !== tiddler) wiki.addTiddler(tiddler as never);
  return held.engine;
}

export type Rig = Awaited<ReturnType<typeof rig>>;
export async function rig(more: { as?: string; relink?: boolean; personal?: boolean } = {}) {
  const engine = await engineOf(more.as ?? "anchor", more.relink ?? false);
  const wiki = engine.wiki;
  const composite = new CompositeStore();
  composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  if (more.personal) composite.addLayer({ bagId: PERSONAL, store: new MemoryTiddlerStore(PERSONAL), writable: true });
  // A store change lands what the composition resolves for its title: the topmost layer holding any record, a tombstone included.
  const landings: Promise<void>[] = [];
  composite.subscribe((change) => {
    landings.push((async () => {
      const top = await composite.resolveLayered(change.title);
      if (top && !top.record.meta?.deleted) wiki.addTiddler({ ...(top.record.tiddler as Record<string, unknown>), "$origin-bag": top.bagId });
      else if (wiki.tiddlerExists(change.title)) wiki.deleteTiddler(change.title);
    })());
  });
  const landed = async (): Promise<void> => { while (landings.length > 0) await landings.shift(); };
  const changes: Answer[] = [];
  const writeFamily = composite.writeFamily.bind(composite);
  composite.writeFamily = async (puts, tombstones, origin, options) => {
    changes.push({ puts: puts.map((p) => p.tiddler.title), tombstones: [...tombstones], retracts: [...(options?.retracts ?? [])], bag: options?.bag });
    await writeFamily(puts, tombstones, origin, options);
    await landed();
  };
  const ORIGIN = { kind: "lares-verb", requestId: "seed" } as const;
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  const door = doorOver(opts);
  return {
    engine, wiki, composite, opts, landed, ORIGIN, ...door,
    /** Every one-change family write the stores took. */
    changes,
    /** Delete, then let the shore land it. */
    del: async (args: Record<string, unknown>, by?: By): Promise<Answer> => { const answer = await door.del(args, by); await landed(); return answer; },
    /** Seat a record in a layer, as a hearth holds it; the shore lands it in the wiki. */
    seat: async (bag: string, ...records: Record<string, unknown>[]): Promise<void> => {
      for (const record of records) await composite.storeForBag(bag)!.put({ tiddler: record as never, meta: {} }, ORIGIN);
      await landed();
    },
    /** Rest records the wiki already holds in a layer. */
    hold: async (bag: string, ...titles: string[]): Promise<void> => {
      for (const title of titles) {
        const { "$origin-bag": _bag, ...fields } = wiki.getTiddler(title)!.getFieldStrings();
        await composite.storeForBag(bag)!.put({ tiddler: { ...fields, title }, meta: {} }, ORIGIN);
      }
      await landed();
    },
    /** Place a family at `MEME` in the wiki, holding one slot per name. */
    family: async (...slots: string[]): Promise<void> => { await placeMeme({ uri: MEME, text: memeText(slots) }, wikiMemeSink(wiki)); },
    text: (title: string): string | undefined => wiki.getTiddlerText(title),
    fields: (title: string): Answer | undefined => wiki.getTiddler(title)?.getFieldStrings(),
    stands: (title: string): boolean => wiki.tiddlerExists(title),
    /** What one layer's store holds: the text, `(kapae)` for a tombstone, null for nothing. */
    layer: async (bag: string, title: string): Promise<string | null> => {
      const held = await composite.storeForBag(bag)!.get(title);
      return held ? held.meta?.deleted ? "(kapae)" : String((held.tiddler as Answer)["text"]) : null;
    },
  };
}

/** One bag over a document that keeps history, no wiki standing: the seat a `bag=` call writes through; `lane` seats it as another face's. */
export function historyRig(more: { lane?: boolean } = {}) {
  const repo = new Repo({ network: [] });
  const store = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), DAEMON);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store, writable: true });
  const opts = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as never, ...(more.lane ? { faceLane: { bag: DAEMON, store } } : {}) } as TiddlerVerbOptions;
  const door = doorOver(opts);
  const at = (verb: typeof door.put) => (args: Record<string, unknown>): Promise<Answer> => verb({ bag: "daemon", because: "sibling-lane", ...args }, everywhere);
  return {
    store, put: at(door.put), del: at(door.del), heads: (): string => store.headsNow()!.join(","),
    held: async (title: string): Promise<{ text: string; deleted: boolean } | null> => {
      const record = await store.get(title);
      return record ? { text: String((record.tiddler as Answer)["text"]), deleted: record.meta?.deleted === true } : null;
    },
  };
}

const CALL_CANON = ["lar:///ha.ka.ba/lares/api/pono/affordance", "lar:///engine.record.reads", "lar:///engine.record.puts", "lar:///engine.record.removes", "lar:///engine.record.renames", "lar:///engine.filter.pages"];
export type CallRig = Awaited<ReturnType<typeof callRig>>;

/**
 * The one call over the rig: the core verbs' canon carriers stand in canon, every verb seats by its address, and a second wiki
 * answers under each label in `wikis`. `plain` leaves those wikis with no carrier of their own.
 */
export async function callRig(more: { relink?: boolean; wikis?: Record<string, Rig>; plain?: boolean; cards?: readonly string[]; source?: Partial<TiddlerVerbOptions> } = {}) {
  const r = await rig({ relink: more.relink ?? false });
  const seatCanon = (at: Pick<Rig, "engine">, bag: string, ...titles: string[]): void => { for (const title of titles) at.engine.ingestCarrier(title, houseCarrier(title), { "$origin-bag": bag }); };
  seatCanon(r, CANON, ...CALL_CANON, ...(more.cards ?? []));
  const wikis = more.wikis ?? {}, asked: Array<{ slug: string; write: boolean }> = [];
  for (const [slug, named] of Object.entries(wikis)) {
    if (!more.plain) seatCanon(named, CANON, ...CALL_CANON);
    r.wiki.addTiddler({ title: islandLabelTitle("worn", slug), owner: "worn", slug, petname: slug, space: slug });
  }
  const opts: TiddlerVerbOptions = { ...r.opts, ...(more.wikis ? { wikis: { of: async (slug: string, need: { write: boolean }) => (asked.push({ slug, ...need }), wikis[slug] ? { tw5: wikis[slug].engine, composite: wikis[slug].composite } : null) } } : {}), ...more.source };
  const table = new VerbTable();
  table.register("tiddler-get", makeTiddlerGetReactor(opts));
  table.register("tiddler-put", makeTiddlerPutReactor(opts));
  table.register("tiddler-delete", makeTiddlerDeleteReactor(opts));
  table.register("tiddler-rename", makeTiddlerRenameReactor(opts));
  table.register("wiki-filter", makeWikiFilterReactor(opts));
  table.register("msg", makeMsgReactor(opts));
  for (const [address, seat] of Object.entries({ ...TIDDLER_CALL_SEATS, ...MSG_CALL_SEATS })) table.answer(address, seat);
  const ask = async (args: Record<string, unknown>, by?: By): Promise<Answer> => {
    const answer = await makeCallReactor(table, tiddlerCallSource(opts, () => null))(args, ctx(by)) as Answer;
    await r.landed();
    for (const named of Object.values(wikis)) await named.landed();
    return answer;
  };
  return {
    ...r, opts, table, seatCanon, ask,
    /** Each ask for a named wiki's engine, and whether it came to write. */
    asked,
    /** A call from one surface: `cli` hands every value over as a word. */
    on: (surface: string, verb: string, params: Record<string, unknown> = {}, by?: By): Promise<Answer> => ask({ verb, params, surface }, by),
    call: (verb: string, params: Record<string, unknown> = {}, by?: By): Promise<Answer> => ask({ verb, params }, by),
    sigil: (text: string, by?: By): Promise<Answer> => ask({ sigil: text }, by),
  };
}

/** The refusal a call answers, by name; its `cure` holds the call to make instead. */
export async function refusalOf(asked: Promise<unknown>): Promise<CallRefusal> {
  const thrown = await asked.then((answer) => { throw new Error(`no refusal: ${JSON.stringify(answer)}`); }, (e: unknown) => e);
  if (!(thrown instanceof CallRefusal)) throw thrown;
  return thrown;
}
