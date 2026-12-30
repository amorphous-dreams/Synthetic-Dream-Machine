/**
 * The rig the tiddler-door suites share: a real wiki, a store per layer beneath it, a small shore that lands each store change in
 * the wiki, and the door's verbs bound to both. An engine boots once per suite file; each `rig()` hands it back as it booted, over
 * fresh stores. A case that needs a second wiki beside the first asks for it by name (`as`).
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { userIdOf } from "@lararium/mesh/user-id";
import { readFileSync } from "node:fs";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { REALM_BAG_DOMAIN } from "@lararium/mesh/domains";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { REALM_ID_TIDDLER, realmDocPointer, realmDocUrl, realmPacePointer, realmStewardPointer, writeRealmStanding } from "@lararium/mesh/realm-bag";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { FLOOR_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { bagOfLayers, seatLayerAnswers } from "../src/bag-of.js";
import { canonOfLayers } from "../src/canon-standing.js";
import { IslandAdaptor } from "../src/island-adaptor.js";
import { seatShore } from "../src/island-recipe.js";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { storeMemeSink } from "../src/meme-sinks.js";
import { makeMemeListReactor, makeMemeProjectReactor, memeVerbOptions } from "../src/meme-verbs.js";
import { placeMeme, wikiMemeSink } from "../src/place-meme.js";
import {
  canonFromTheHerm, makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor, makeTiddlerRenameReactor, makeWikiFilterReactor,
  makeWikiRenderReactor, makeWikiStatusReactor, TIDDLER_CALL_SEATS, tiddlerCallSource, type TiddlerVerbOptions,
} from "../src/tiddler-verbs.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { VerbTable, makeCallReactor, type VerbContext } from "../src/verb-dispatcher.js";
import { MSG_CALL_SEATS, makeMsgReactor } from "../src/msg-verbs.js";
import { CallRefusal } from "../src/modules/call.js";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { bootTestWiki, houseCarrier } from "./test-wiki.js";
import { turns } from "./wiki-shore-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Answer = Record<string, any>;
export type Cap = VerbContext["cap"];
export type By = Cap | Partial<VerbContext>;
/** Whom the face called `name` signs as in a wiki, by the house's own rule over a private name grown from that word. */
export const idOf = (name: string, slug = "daemon"): string => userIdOf(sha256HexSync(name), slug)!;
/** A call that speaks as the face called `name`. */
export const speaks = (name: string): Pick<VerbContext, "signsAs"> => ({ signsAs: async (slug) => userIdOf(sha256HexSync(name), slug) });

export const DAEMON = bagUri("daemon");
export const CANON = bagUri("lararium");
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

/** A whole carrier at `uri` holding one slot per name. */
export const memeText = (slots: readonly string[], body = (s: string): string => `body of ${s}`, uri = MEME): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${uri.slice("lar:///".length)}"\n\`\`\`\n\n` +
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
    // The widget every drawn answer writes its lines with, as the floor ships it.
    const [head, ...body] = readFileSync(new URL("../tiddlers-lararium/answer-line.tid", import.meta.url), "utf8").split("\n\n");
    const line = { ...Object.fromEntries(head!.split("\n").map((field) => field.split(": ") as [string, string])), text: body.join("\n\n") } as { title: string; text: string };
    const engine = await bootTestWiki({ extraPlugins: plugin, tiddlers: [...SEEDED, line] });
    // The boot's own change word goes out first: a seed kept while one still waits would hold the wiki's word back ever after.
    await turns();
    const stood = new Map<string, unknown>(engine.wiki.allTitles().map((title: string) => [title, engine.wiki.getTiddler(title)]));
    booted.set(key, held = { engine, stood, own: Object.getOwnPropertyDescriptors(engine.wiki) });
    return engine;
  }
  await unseat.get(held.engine)?.();
  const wiki = held.engine.wiki;
  Object.defineProperties(wiki, held.own);
  for (const title of wiki.allTitles() as string[]) if (!held.stood.has(title)) wiki.deleteTiddler(title);
  for (const [title, tiddler] of held.stood) if (wiki.getTiddler(title) !== tiddler) wiki.addTiddler(tiddler as never);
  // The wiki tells its own changes a turn later: the next shore starts after that word, and never hears this sweep as a hand.
  await turns();
  return held.engine;
}

/** The shore each engine wears now: the engine outlives a rig, so the last shore leaves before the wiki returns to its seed. */
const unseat = new WeakMap<object, () => Promise<void>>();
/** A store change lands what the composition resolves for its title: the topmost layer holding any record, a tombstone included. */
function smallShore(wiki: Awaited<ReturnType<typeof engineOf>>["wiki"], composite: CompositeStore): () => Promise<void> {
  const landings: Promise<void>[] = [];
  composite.subscribe((change) => {
    landings.push((async () => {
      const top = await composite.resolveLayered(change.title);
      if (top && !top.record.meta?.deleted) wiki.addTiddler({ ...(top.record.tiddler as Record<string, unknown>) });
      else if (wiki.tiddlerExists(change.title)) wiki.deleteTiddler(change.title);
    })());
  });
  return async () => { while (landings.length > 0) await landings.shift(); };
}

/** The shore the house mounts, over this rig's wiki and layers. Answers the wait for every hand to leave and every store change to land. */
async function houseShore(engine: Awaited<ReturnType<typeof engineOf>>, composite: CompositeStore, personal: boolean): Promise<() => Promise<void>> {
  for (const [name, bag] of [["bag", DAEMON], ["personal", personal ? PERSONAL : DAEMON], ["draft", DAEMON]] as const) {
    engine.wiki.addTiddler({ title: `lar:///ha.ka.ba/lararium/config/current-wiki-${name}`, text: bag });
  }
  const adaptor = new IslandAdaptor(engine as never, composite, "door-rig");
  adaptor.installLandingQueue();
  adaptor.start();
  const unbridge = bridgeWikiToAdaptor(engine as never, adaptor);
  seatShore(engine as never, adaptor);
  unseat.set(engine, async () => { unbridge(); await adaptor.stop().catch(() => {}); });
  return async () => { await adaptor.landingIdle(); await adaptor.handsRested(); await adaptor.landingIdle(); };
}

/** Rest pages in a layer and show them in the wiki; a layer nobody mounted yet joins on top. */
export async function restIn(at: { wiki: { addTiddler(fields: never): void }; composite: CompositeStore }, bag: string, ...pages: Record<string, unknown>[]): Promise<void> {
  if (at.composite.storeForBag(bag) === null) at.composite.addLayer({ bagId: bag, store: new MemoryTiddlerStore(bag), writable: false });
  for (const page of pages) {
    await at.composite.storeForBag(bag)!.put({ tiddler: page as never, meta: {} }, { kind: "lares-verb", requestId: "seed" });
    at.wiki.addTiddler(page as never);
  }
}

/** Rest a carrier's whole family in a layer, read through the engine's own ingest. */
export async function restCarrier(at: Pick<Rig, "engine" | "wiki" | "composite">, bag: string, uri: string, text: string): Promise<void> {
  at.engine.ingestCarrier(uri, text, {});
  const own = (at.wiki.allTitles() as string[]).filter((title) => title === uri || title.startsWith(`${uri}#`));
  await restIn(at, bag, ...own.map((title) => at.wiki.getTiddler(title)!.getFieldStrings() as Record<string, unknown>));
}

export type Rig = Awaited<ReturnType<typeof rig>>;
export async function rig(more: { as?: string; relink?: boolean; personal?: boolean; /** The house's own shore, in place of the small one. */ shore?: boolean } = {}) {
  const engine = await engineOf(more.as ?? "anchor", more.relink ?? false);
  const wiki = engine.wiki;
  const composite = new CompositeStore();
  composite.addLayer({ bagId: FLOOR_BAG, store: new MemoryTiddlerStore(FLOOR_BAG), writable: false });
  composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  if (more.personal) composite.addLayer({ bagId: PERSONAL, store: new MemoryTiddlerStore(PERSONAL), writable: true, defaultWritable: false });
  if (!more.shore) seatLayerAnswers(wiki, { bagOf: bagOfLayers(composite), canonOf: canonOfLayers(composite, "daemon") });
  const landed = more.shore ? await houseShore(engine, composite, more.personal === true) : smallShore(wiki, composite);
  const changes: Answer[] = [];
  const writeFamily = composite.writeFamily.bind(composite);
  composite.writeFamily = async (puts, tombstones, origin, options) => {
    changes.push({ puts: puts.map((p) => p.tiddler.title), tombstones: [...tombstones], retracts: [...(options?.retracts ?? [])], bag: options?.bag });
    await writeFamily(puts, tombstones, origin, options);
    if (!more.shore) await landed();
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
        const fields = wiki.getTiddler(title)!.getFieldStrings();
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
export async function historyRig(more: { lane?: boolean; engine?: TW5Engine; bag?: string } = {}) {
  const bag = more.bag ?? DAEMON;
  const repo = openRepo({ backend: new MemoryBackend() });
  const store = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), bag);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: bag, store, writable: true });
  const opts = { composite, tw5: more.engine ?? { $tw: { wiki: { getTiddlerText: () => "" } } } as never, ...(more.lane ? { faceLane: { bag, store } } : {}) } as TiddlerVerbOptions;
  const door = doorOver(opts);
  const at = (verb: typeof door.put) => (args: Record<string, unknown>): Promise<Answer> => verb({ bag: more.bag ?? "daemon", because: "sibling-lane", ...args }, everywhere);
  return {
    store, get: at(door.get), put: at(door.put), del: at(door.del), heads: (): string => store.headsNow()!.join(","),
    held: async (title: string): Promise<{ text: string; deleted: boolean } | null> => {
      const record = await store.get(title);
      return record ? { text: String((record.tiddler as Answer)["text"]), deleted: record.meta?.deleted === true } : null;
    },
  };
}

/** The realm this vessel stands in. */
export const OWN_REALM = "charter-own";
export interface Pin { readonly realm?: string; readonly bag: string; readonly doc?: string; readonly steward?: string; readonly keptBy?: string; readonly expiry?: number; readonly pace?: number; readonly pin?: string | null }

/**
 * A whole house beside the worn wiki, over real documents: a catalog that registers bags, stacks wikis and pins realms' books, and
 * a document per layer of each wiki. The doors reach them by the vessel's own registry (`memeVerbOptions`).
 */
export async function houseRig(more: { stacks?: Record<string, readonly string[]>; floorStacks?: Record<string, readonly string[]>; registers?: readonly string[]; pins?: readonly Pin[] } = {}) {
  const r = await rig();
  const repo = openRepo({ backend: new MemoryBackend() });
  const doc = async () => await repo.create<LarDoc>(emptyLarDoc());
  const catalog = await doc(), floor = await doc(), registered = new Map(await Promise.all((more.registers ?? []).map(async (bag) => [bag, await doc()] as const))), slots = new Map<string, Awaited<ReturnType<typeof doc>>>();
  const pins = (more.pins ?? []).map((pin) => ({ realm: OWN_REALM, ...pin, doc: deterministicDocUrl(pin.doc ?? "a-book") }));
  for (const pin of pins) await materializeSharedLarDoc(repo as never, pin.doc as never, "book");
  const stackOf = (d: LarDoc, plane: "catalog" | "floor", stacks: Record<string, readonly string[]> = {}): void => {
    for (const [slug, bags] of Object.entries(stacks)) d.tiddlers[recipeUri(plane, slug)] = storedLarRecord(recipeUri(plane, slug), { "bag-stack": bags.join(" "), ...(slug === "daemon" ? {} : { "writable-bag": wikiSlotUri(slug, "working") }) }, "vessel-boot");
  };
  floor.change((d: LarDoc) => stackOf(d, "floor", more.floorStacks));
  catalog.change((d: LarDoc) => {
    const say = (title: string, text: string): void => { d.tiddlers[title] = storedLarRecord(title, { text }, "vessel-boot"); };
    say(REALM_ID_TIDDLER, OWN_REALM);
    stackOf(d, "catalog", more.stacks);
    for (const [bag, held] of registered) say(bag, held.url);
    for (const { realm, bag, doc: docUrl, steward, keptBy, expiry, pace, pin } of pins) {
      if (pin !== null) say(realmDocPointer(realm), pin ?? realmDocUrl(realm));
      if (steward) say(realmStewardPointer(realm), steward);
      writeRealmStanding(d, realm, new Map([[bag, { kind: REALM_BAG_DOMAIN, realmId: realm, bagUri: bag, docUrl, keptBy: [keptBy ?? steward ?? "nobody"], readTier: "contract", signatures: [], ...(expiry === undefined ? {} : { expiry }) }]]));
      if (pace !== undefined) say(realmPacePointer(realm), String(pace));
    }
  });
  const slotDoc = async (slug: string, kind: string, { mint }: { mint: boolean }): Promise<string | null> => {
    const bag = wikiSlotUri(slug, kind as "working");
    if (mint && !slots.has(bag)) slots.set(bag, await doc());
    return slots.get(bag)?.url ?? null;
  };
  const reached = memeVerbOptions({ composite: r.composite, tw5: r.engine, repo: repo as never, catalogUrl: catalog.url, floorUrl: floor.url }, slotDoc);
  const opts: TiddlerVerbOptions = { ...reached, wikis: { of: async (slug) => ((await reached.recipeOf!(slug)) ? { tw5: r.engine, composite: new CompositeStore() } : null) } };
  const door = doorOver(opts);
  const meme = (make: typeof makeMemeListReactor) => (args: Record<string, unknown>, by?: By): Promise<Answer> => make(opts)(args, ctx(by)) as Promise<Answer>;
  /** The document a bag rests in: a registered bag's, or a wiki's own layer, minted on first ask. */
  const store = async (bag: string): Promise<AutomergeDocStore> => {
    const slot = /\/wikis\/([^/]+)\/([^/]+)$/.exec(bag);
    if (slot) await slotDoc(slot[1]!, slot[2]!, { mint: true });
    return new AutomergeDocStore((registered.get(bag) ?? slots.get(bag))!, bag);
  };
  return {
    ...r, opts, ...door, store, list: meme(makeMemeListReactor), project: meme(makeMemeProjectReactor),
    /** The text a realm's book holds under a title, read from the book itself. */
    inBook: async (title: string, name = "a-book"): Promise<string | null> => String((await new AutomergeDocStore(await repo.find(deterministicDocUrl(name) as never), "book").get(title))?.tiddler["text"] ?? "") || null,
    /** Lay a family in one layer, one slot per name. */
    lay: async (bag: string, slotNames: readonly string[], uri = MEME): Promise<void> => { await placeMeme({ uri, text: memeText(slotNames, undefined, uri) }, storeMemeSink(await store(bag), bag, r.ORIGIN)); },
  };
}

export const CALL_CANON = ["lar:///ha.ka.ba/lares/api/pono/affordance", "lar:///engine.record.reads", "lar:///engine.record.puts", "lar:///engine.record.removes", "lar:///engine.record.renames", "lar:///engine.filter.pages"];
export type CallRig = Awaited<ReturnType<typeof callRig>>;

/**
 * The one call over the rig: the core verbs' canon carriers stand in canon, every verb seats by its address, and a second wiki
 * answers under each label in `wikis`. `plain` leaves those wikis with no carrier of their own.
 */
export async function callRig(more: { relink?: boolean; wikis?: Record<string, Rig>; plain?: boolean; cards?: readonly string[]; source?: Partial<TiddlerVerbOptions> } = {}) {
  const r = await rig({ relink: more.relink ?? false });
  const seatCanon = async (at: Pick<Rig, "engine" | "wiki" | "composite">, ...titles: string[]): Promise<void> => { for (const title of titles) await restCarrier(at, CANON, title, houseCarrier(title)); };
  await seatCanon(r, ...CALL_CANON, ...(more.cards ?? []));
  const wikis = more.wikis ?? {}, asked: Array<{ slug: string; write: boolean }> = [];
  for (const [slug, named] of Object.entries(wikis)) {
    if (!more.plain) await seatCanon(named, ...CALL_CANON);
    const owner = slug === "herm" ? "herm" : "worn"; // the herm stands in a realm of its own
    r.wiki.addTiddler({ title: islandLabelTitle(owner, slug), owner, slug, petname: slug, space: slug });
  }
  const opts: TiddlerVerbOptions = { ...r.opts, ...(more.wikis ? { wikis: { of: async (slug: string, need: { write: boolean }) => (asked.push({ slug, ...need }), wikis[slug] ? { tw5: wikis[slug].engine, composite: wikis[slug].composite } : null) } } : {}), ...more.source };
  const table = new VerbTable();
  table.register("tiddler-get", canonFromTheHerm(makeTiddlerGetReactor(opts)));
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
