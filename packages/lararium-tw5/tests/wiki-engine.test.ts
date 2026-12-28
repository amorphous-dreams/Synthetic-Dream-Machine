/**
 * wiki-engine — EVERY WIKI ITS ENGINE: a registered wiki the worn face reaches (one it hosts, or one shared to it) answers the
 * tiddler door through its OWN TiddlyWiki engine, the one per-face engine machinery (`face-engine`) laid over that wiki's own
 * recipe as the face sees it: its canon by reference, the shared working layer, and the face's own personal and draft
 * layers. The engine composes on its first ask and closes when cold.
 *
 *   W1  RED: a named wiki's engine reads its canon by reference and the shared working layer, and a put lands in the working
 *       document; every answer names the wiki
 *   W2  RED: a face with no writer's seat in the working layer lands its put in its own personal layer
 *   W3  RED: a wiki no recipe names, and one none of whose layers stands for the face, refuses `wiki-unreached` by name
 *   W4  RED: a write mints the face's write layer where none stood and recomposes; a cold engine closes and the next ask
 *       composes afresh
 *   W5  RED: a rendered record keeps `rendered-derives` on a write through a named wiki's engine
 *   W7  RED: a named wiki leaves the house's canon to the herm: neither the live canon document nor its floor lays in its stack
 *   W8  RED: a put through a named wiki's engine answers once its record stands in the working document, though no receipt
 *       capability stands over that engine's shore: a sitting's close that reads the heads after its puts answered holds them all
 *   the TW5 docs library (`tw5-docs`) answers every face read-only: a card led by its has line, the operator vocabulary by
 *   tag, every write door refusing it by name
 *
 * A real engine boots here (`bootTestWiki`), with the real recipe, adaptor and bridge.
 */
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { FLOOR_BAG, HERM_WIKI_SLUG, wikiBagUri, wikiSlotUri, type WikiSlotKind } from "@lararium/mesh/wiki-recipe";
import { standIslandPort } from "@lararium/mesh/nalu";
import { WAVE } from "../src/kilo.js";
import { islandWaveShore, openWaveChannel } from "../src/wave-shore.js";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { CATALOG_DOC_URI, LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { nameInCatalog } from "@lararium/mesh/catalog-entry";
import { CATALOG_READ_ONLY, CATALOG_SLUG } from "../src/catalog-wiki.js";
import { houseCanonIsHousehold, houseCanonSlugsSeated, seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { composeWikiEngineSource, wikiEngines, type WikiEngineDeps } from "../src/wiki-engine.js";
import { makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor, makeWikiActionReactor, makeWikiFilterReactor, makeWikiRenderOutReactor, makeWikiStatusReactor } from "../src/tiddler-verbs.js";
import { shippedManualBag, TW5_DOCS_BAG, TW5_DOCS_READ_ONLY, TW5_DOCS_SLUG } from "../src/tw5-docs-library.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";


const SLUG = "kahu";
const CANON = wikiBagUri(SLUG);
const WORKING = wikiSlotUri(SLUG, "working");
const PERSONAL = wikiSlotUri(SLUG, "personal");
const downs: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

const turns = async (n = 16): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((resolve) => setImmediate(resolve)); };
const ctx = (): VerbContext => ({ daemon: {} as never, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
const holds = (h: DocHandle<LarDoc>, title: string): boolean => Object.prototype.hasOwnProperty.call(h.doc()!.tiddlers, title);
const landIn = async (h: DocHandle<LarDoc>, title: string): Promise<void> => {
  const deadline = Date.now() + 5_000;
  while (!holds(h, title) && Date.now() < deadline) await turns(8);
};
const seed = (h: DocHandle<LarDoc>, fields: Record<string, string>): void => {
  h.change((d) => { (d.tiddlers as Record<string, unknown>)[fields["title"]!] = { tiddler: fields }; });
};

/** One shared wiki as a face sees it: its recipe record, its canon (reached by reference), the shared working document, and the
 *  face's own slots, which stand only where `standing` names them (a put mints the write slot through `slotStore`). */
async function sharedWiki(opts: { slug?: string; writeSlot?: "working" | "personal" | null; standing?: readonly WikiSlotKind[]; recipe?: boolean; canon?: boolean } = {}) {
  const wikiSlug = opts.slug ?? SLUG;
  const repo = openRepo({ backend: new MemoryBackend() }); downs.push(() => repo.shutdown());
  const canon = await repo.create<LarDoc>(emptyLarDoc());
  seed(canon, { title: "Road", text: "the road, by reference" });
  const slots = new Map<WikiSlotKind, DocHandle<LarDoc>>();
  for (const kind of opts.standing ?? ["working"]) slots.set(kind, await repo.create<LarDoc>(emptyLarDoc()));
  const working = slots.get("working");
  if (working) seed(working, { title: "Shared note", text: "every member reads this" });
  let minted = 0;
  const deps: WikiEngineDeps = {
    boot: () => async (seedFor) => bootTestWiki({ seed: await seedFor([]) }),
    recipeOf: async (slug) => (slug === wikiSlug && opts.recipe !== false ? { tiddler: { title: `lar:///ha.ka.ba/recipes/${wikiSlug}` } } as unknown as LarTiddlerRecord : null),
    slotStore: async (_slug, kind, bag, { mint }) => {
      let handle = slots.get(kind);
      if (!handle && mint) { handle = await repo.create<LarDoc>(emptyLarDoc()); slots.set(kind, handle); minted++; }
      return handle ? new AutomergeDocStore(handle, bag) : null;
    },
    writeSlot: async () => (opts.writeSlot === undefined ? "working" : opts.writeSlot),
    reach: async (_key, bag) => (bag === wikiBagUri(wikiSlug) && opts.canon !== false ? new AutomergeDocStore(canon, bag) : null),
  };
  return { repo, canon, slots, deps, minted: () => minted };
}

describe.skipIf(wikiSkip)(`every wiki its engine${skipNote}`, () => {

  test("the TW5 docs library refuses every write door by name, before any engine composes", async () => {
    const opts = { composite: null as never, tw5: null as never };
    const refusal = { reason: TW5_DOCS_READ_ONLY };
    await expect(makeTiddlerPutReactor(opts)({ recipe: TW5_DOCS_SLUG, title: "No", text: "no" }, ctx())).rejects.toMatchObject(refusal);
    await expect(makeTiddlerDeleteReactor(opts)({ recipe: TW5_DOCS_SLUG, title: "backlinks Operator" }, ctx())).rejects.toMatchObject(refusal);
    await expect(makeWikiActionReactor(opts)({ recipe: TW5_DOCS_SLUG, name: "x", expected: "x", resulting: "x" }, ctx())).rejects.toMatchObject(refusal);
    await expect(makeWikiRenderOutReactor(opts)({ recipe: TW5_DOCS_SLUG, title: "backlinks Operator", output: "workspace" }, ctx())).rejects.toMatchObject(refusal);
  });

  test("the TW5 docs library's bag refuses every --bag write door by name, by its slug and by its bag uri", async () => {
    const opts = { composite: null as never, tw5: null as never };
    const refusal = { reason: TW5_DOCS_READ_ONLY };
    for (const bag of [TW5_DOCS_SLUG, `@${TW5_DOCS_SLUG}`, TW5_DOCS_BAG]) {
      await expect(makeTiddlerPutReactor(opts)({ bag, title: "No", text: "no" }, ctx()), bag).rejects.toMatchObject(refusal);
      await expect(makeTiddlerDeleteReactor(opts)({ bag, title: "backlinks Operator" }, ctx()), bag).rejects.toMatchObject(refusal);
    }
  });

  test("the TW5 docs stand as no wiki: an ask at either old slug composes nothing, as at any slug no recipe names", async () => {
    const w = await sharedWiki({ recipe: false, standing: [], canon: false, writeSlot: null });
    for (const slug of [TW5_DOCS_SLUG, "tw5-dev", "no-such-place"]) expect(await composeWikiEngineSource(w.deps, slug, { mint: false }), slug).toBeNull();
  });

  test("the herm serves the TW5 docs its floor carries to a face holding no cap on them, by title and by filter; a write there refuses, and a private layer of the same stack stays hidden", async () => {
    const w = await sharedWiki({ slug: "herm", standing: ["working", "personal"], canon: false });
    seed(w.slots.get("personal")!, { title: "Another hand's note", text: "private", tags: "[[Filter Operators]]" });
    const manual = await shippedManualBag(TW5_DOCS_BAG);
    const engines = wikiEngines((slug, need) => composeWikiEngineSource({ ...w.deps, floorCanon: (bag) => (bag === TW5_DOCS_BAG ? manual : null) }, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const shared = wikiSlotUri("herm", "working");
    const reader: VerbContext = { ...ctx(), cap: async (_want, bag) => (bag === shared ? { ok: true } : { ok: false, reason: `no read on ${bag}` }) };
    expect(await makeTiddlerGetReactor(opts)({ recipe: "herm", title: "backlinks Operator" }, reader)).toMatchObject({ tiddler: { fields: { caption: "backlinks" }, bag: FLOOR_BAG } });
    const { titles } = await makeWikiFilterReactor(opts)({ recipe: "herm", filter: "[tag[Filter Operators]]" }, reader);
    expect(titles).toEqual(expect.arrayContaining(["backlinks Operator", "addprefix Operator", "count Operator"]));
    expect(titles).not.toContain("Another hand's note");
    await expect(makeTiddlerGetReactor(opts)({ recipe: "herm", title: "Another hand's note" }, reader)).rejects.toThrow(/cap-denied/);
    await expect(makeTiddlerPutReactor(opts)({ bag: TW5_DOCS_BAG, title: "backlinks Operator", text: "no" }, ctx())).rejects.toMatchObject({ reason: TW5_DOCS_READ_ONLY });
  });

  test("C1 RED: the catalog answers at its own address: it lists what stands, hears a wiki made after, withholds every document id, and refuses a save by name", async () => {
    const w = await sharedWiki({ recipe: false, standing: [], canon: false, writeSlot: null });
    const catalog = await w.repo.create<LarDoc>(emptyLarDoc());
    const garden = wikiBagUri("garden"), hidden = wikiBagUri("hidden"), later = wikiBagUri("later");
    await nameInCatalog(catalog, garden, "automerge:garden", { kind: "registry", "cap-tier": "public", "keyhive-doc-id": "abc" }, "test");
    await nameInCatalog(catalog, hidden, "automerge:hidden", { kind: "private-synced" }, "test");
    const deps: WikiEngineDeps = { ...w.deps, catalog: async () => new AutomergeDocStore(catalog, CATALOG_DOC_URI) };
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(deps, slug, need), { seatOf: async () => "working" }); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const got = await makeTiddlerGetReactor(opts)({ recipe: CATALOG_SLUG, title: garden, aperture: "arc" }, ctx());
    expect(got).toMatchObject({ recipe: CATALOG_SLUG, tiddler: { fields: { title: garden, "cap-tier": "public" }, bag: CATALOG_DOC_URI } });
    expect(JSON.stringify(got)).not.toMatch(/automerge:|keyhive-doc-id/);
    const list = async () => (await makeWikiFilterReactor(opts)({ recipe: CATALOG_SLUG, filter: "[field:kind[registry]]" }, ctx())).titles;
    expect(await list()).toEqual([garden]);
    expect((await makeWikiFilterReactor(opts)({ recipe: CATALOG_SLUG, filter: "[title[" + hidden + "]is[tiddler]]" }, ctx())).titles).toEqual([]);
    await nameInCatalog(catalog, later, "automerge:later", { kind: "registry" }, "test");
    for (let i = 0; i < 400 && !((await list()) as string[]).includes(later); i++) await turns(4);
    expect(await list()).toEqual(expect.arrayContaining([garden, later]));
    for (const named of [{ recipe: CATALOG_SLUG }, { bag: CATALOG_DOC_URI }]) {
      await expect(makeTiddlerPutReactor(opts)({ ...named, title: garden, text: "no" }, ctx())).rejects.toMatchObject({ reason: CATALOG_READ_ONLY });
    }
  });

  test("W1 RED: a named wiki's engine reads its canon by reference and the shared working layer, and a put lands in the working document", async () => {
    const w = await sharedWiki();
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const seen = await makeWikiFilterReactor(opts)({ recipe: SLUG, filter: "[[Road]is[tiddler]] [[Shared note]is[tiddler]]" }, ctx());
    expect(seen).toMatchObject({ recipe: SLUG, titles: ["Road", "Shared note"] });
    const got = await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "Road" }, ctx());
    expect((got["tiddler"] as { bag: string }).bag, "the canon answers by reference").toBe(CANON);
    const put = await makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "Member note", text: "from this face" }, ctx());
    expect(put).toMatchObject({ recipe: SLUG, decision: "put", bag: WORKING });
    await landIn(w.slots.get("working")!, "Member note");
    expect(holds(w.slots.get("working")!, "Member note"), "the put lands in the shared working document").toBe(true);
    expect(holds(w.canon, "Member note"), "and never in the canon").toBe(false);
    const status = await makeWikiStatusReactor(opts)({ recipe: SLUG }, ctx());
    expect(status).toMatchObject({ recipe: SLUG, working: WORKING });
    expect((status["layers"] as Array<{ bag: string }>).map((l) => l.bag)).toEqual(expect.arrayContaining([WORKING, CANON]));
  });

  test("W6 RED: the floor snapshot stands beneath the live canon document: an untouched record reads the floor, an edited or born-live one the live document", async () => {
    const w = await sharedWiki();
    const overlay = await w.repo.create<LarDoc>(emptyLarDoc());
    seed(overlay, { title: "Lane", text: "the lane, edited live" });
    const floorTiddlers: Record<string, LarTiddlerRecord> = {
      Road: { tiddler: { title: "Road", text: "the road, as the floor carries it" } },
      Lane: { tiddler: { title: "Lane", text: "the lane, as the floor carries it" } },
    };
    const deps: WikiEngineDeps = {
      ...w.deps,
      reach: async (_key, bag) => (bag === CANON ? new AutomergeDocStore(overlay, bag) : null),
      floorCanon: (bag) => (bag === CANON ? floorBagOfTiddlers("canon", floorTiddlers) : null),
    };
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const seen = await makeWikiFilterReactor(opts)({ recipe: SLUG, filter: "[[Road]is[tiddler]] [[Lane]is[tiddler]]" }, ctx());
    expect(seen.titles, "both read: the floor beneath, the overlay above").toEqual(["Road", "Lane"]);
    const lane = await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "Lane", aperture: "arc" }, ctx());
    expect((lane["tiddler"] as { fields: Record<string, string> }).fields["text"], "the live edit reads over its floor record").toBe("the lane, edited live");
    const road = await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "Road", aperture: "arc" }, ctx());
    expect((road["tiddler"] as { fields: Record<string, string> }).fields["text"], "an untouched record falls through to the floor").toBe("the road, as the floor carries it");
  });

  test("W6 RED: the engine's floor follows the island's live swap: an untouched record reads the new floor on the swap's event, no clock", async () => {
    const w = await sharedWiki();
    const entries = (text: string): Record<string, LarTiddlerRecord> => ({ Path: { tiddler: { title: "Path", text } } });
    let floor = floorBagOfTiddlers("canon", entries("the path, as the floor carries it"));
    const listeners = new Set<() => void>();
    const deps: WikiEngineDeps = {
      ...w.deps,
      floorCanon: (bag) => (bag === CANON ? floor : null),
      floorSwapped: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    };
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const read = async () => ((await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "Path", aperture: "arc" }, ctx()))["tiddler"] as { fields: Record<string, string> }).fields["text"];
    expect(await read()).toBe("the path, as the floor carries it");
    expect(listeners.size, "the composed engine hears the island's swaps").toBe(1);
    floor = floorBagOfTiddlers("canon", entries("the path, pulled"));
    for (const fn of listeners) fn();
    await expect.poll(read, { timeout: 5_000 }).toBe("the path, pulled");
    await engines.dropAll();
    expect(listeners.size, "a closed engine hears no more").toBe(0);
  });

  test("W2 RED: a face with no writer's seat in the working layer lands its put in its own personal layer", async () => {
    const w = await sharedWiki({ writeSlot: "personal", standing: ["working", "personal"] });
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const put = await makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "Reader note", text: "mine alone" }, ctx());
    expect(put).toMatchObject({ recipe: SLUG, decision: "put", bag: PERSONAL });
    await landIn(w.slots.get("personal")!, "Reader note");
    expect(holds(w.slots.get("personal")!, "Reader note")).toBe(true);
    expect(holds(w.slots.get("working")!, "Reader note"), "the shared working layer takes none of it").toBe(false);
  });

  test("W2b RED: with no writer's seat, a put to a page the shared layers hold waits as a draft, and the answer says where the words rest", async () => {
    const w = await sharedWiki({ writeSlot: "personal", standing: ["working", "personal"] });
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines }, DRAFT = wikiSlotUri(SLUG, "draft");
    const put = makeTiddlerPutReactor(opts);
    for (const title of ["Shared note", "Road"]) {
      const answer = await put({ recipe: SLUG, title, text: "my words", fields: { caption: "mine" } }, ctx());
      expect(answer).toMatchObject({ recipe: SLUG, title, decision: "draft", bag: DRAFT, layer: "draft", waitsFor: WORKING, changed: expect.arrayContaining(["text", "caption"]) });
      const draft = String(answer["draft"]), engine = (await engines.of(SLUG, { write: false }))!;
      expect(w.slots.get("draft")!.doc()!.tiddlers[draft], "the answer comes once the draft stands in its document").toBeDefined();
      expect(engine.tw5.$tw.wiki.getTiddler(draft)?.fields).toMatchObject({ text: "my words", caption: "mine", "draft.of": title, "draft.title": title });
      expect(engine.tw5.$tw.wiki.getTiddlerText(title)).not.toBe("my words");
      expect(holds(w.slots.get("personal")!, title)).toBe(false);
      await turns();
      expect(await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: `$:/temp/lares/alert/waiting-draft/${title}` }, ctx())).toMatchObject({ tiddler: { fields: { page: title, draft, "waits-for": WORKING } } });
    }
    const dry = await put({ recipe: SLUG, title: "Shared note", text: "only asking", dry: "summary" }, ctx());
    expect(dry).toMatchObject({ decision: "draft", waitsFor: WORKING, dry: "summary" });
    expect(await put({ recipe: SLUG, title: "Shared note", text: "my words" }, ctx()), "words that wait already move nothing").toMatchObject({ decision: "noop", waitsFor: WORKING });
    const again = await put({ recipe: SLUG, title: "Road", fields: { caption: "mine, newer" } }, ctx());
    expect(again).toMatchObject({ decision: "draft", changed: ["caption"] });
    expect((await engines.of(SLUG, { write: false }))!.tw5.$tw.wiki.getTiddler(String(again["draft"]))?.fields, "a patch adds to the words that wait").toMatchObject({ text: "my words", caption: "mine, newer" });
    expect(await put({ recipe: SLUG, title: "Road", fields: { caption: "mine, newer" } }, ctx()), "the same put again").toMatchObject({ decision: "noop", draft: again["draft"] });
    expect(Object.keys(w.slots.get("draft")!.doc()!.tiddlers), "one draft a page").toHaveLength(2);
  });

  test("W3 RED: a wiki no recipe names, and one none of whose layers stands for the face, refuses wiki-unreached by name; CONTROL: the daemon anchor keeps its door", async () => {
    const none = await sharedWiki({ recipe: false });
    const unknown = wikiEngines((slug, need) => composeWikiEngineSource(none.deps, slug, need)); downs.push(() => unknown.dropAll());
    await expect(makeWikiFilterReactor({ composite: null as never, tw5: null as never, wikis: unknown })({ recipe: SLUG, filter: "[all[]]" }, ctx()))
      .rejects.toMatchObject({ reason: "wiki-unreached" });
    const bare = await sharedWiki({ standing: [], canon: false, writeSlot: null });
    const dark = wikiEngines((slug, need) => composeWikiEngineSource(bare.deps, slug, need)); downs.push(() => dark.dropAll());
    await expect(makeTiddlerGetReactor({ composite: null as never, tw5: null as never, wikis: dark })({ recipe: SLUG, title: "Road" }, ctx()))
      .rejects.toMatchObject({ reason: "wiki-unreached" });
    // No door to named wikis at all: the named wiki refuses by the same name, never a phase note.
    await expect(makeWikiFilterReactor({ composite: null as never, tw5: null as never })({ recipe: SLUG, filter: "[all[]]" }, ctx()))
      .rejects.toMatchObject({ reason: "wiki-unreached" });
  });

  test("W6 RED: a seat change closes the engine composed over the old seat, and the next write lands in the new slot", async () => {
    const w = await sharedWiki({ standing: ["working", "personal"] });
    let seat: "working" | "personal" = "working";
    const deps = { ...w.deps, writeSlot: async () => seat };
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(deps, slug, need), { seatOf: async () => seat });
    downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const first = await makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "Under the old seat", text: "x" }, ctx());
    expect(first).toMatchObject({ decision: "put", bag: WORKING });
    await landIn(w.slots.get("working")!, "Under the old seat");
    seat = "personal";
    const after = await makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "Under the new seat", text: "y" }, ctx());
    expect(after, "the write rides the slot the new seat names").toMatchObject({ decision: "put", bag: PERSONAL });
    await landIn(w.slots.get("personal")!, "Under the new seat");
    expect(holds(w.slots.get("personal")!, "Under the new seat")).toBe(true);
    expect(holds(w.slots.get("working")!, "Under the new seat"), "the old slot takes none of it").toBe(false);
    const stand = await engines.of(SLUG, { write: false });
    expect(await engines.of(SLUG, { write: false }), "a seat that holds keeps its engine").toBe(stand);
  });

  test("W4 RED: a write mints the face's write layer where none stood and recomposes; quiet closes no engine and a drop does", async () => {
    const w = await sharedWiki({ writeSlot: "personal", standing: ["working"] });
    let composed = 0;
    const engines = wikiEngines(async (slug, need) => { composed++; return composeWikiEngineSource(w.deps, slug, need); });
    downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "Road" }, ctx());
    expect(w.minted(), "a read mints nothing").toBe(0);
    const put = await makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "First of mine", text: "x" }, ctx());
    expect(put).toMatchObject({ decision: "put", bag: PERSONAL });
    expect(w.minted(), "the write minted the face's personal layer, and the draft layer where a shared page's words wait").toBe(2);
    await landIn(w.slots.get("personal")!, "First of mine");
    const before = composed;
    const first = await engines.of(SLUG, { write: false });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await engines.of(SLUG, { write: false }), "no span of quiet closes an engine").toBe(first);
    expect(composed).toBe(before);
    await engines.dropAll();
    expect(await engines.of(SLUG, { write: false }), "a dropped engine composes afresh on the next ask").not.toBe(first);
    expect(composed).toBeGreaterThan(before);
  });

  test("the herm's engine answers the wave board at the door, and a landing moves no road of its own thread", async () => {
    const wave = { road: "disk/home", family: "coalesce" as const, depth: 0, reserve: 0, drops: 0, drained: 3 };
    // A road's shore on the real channel: it has already sent its wave, so it answers the engine's ask.
    const road = islandWaveShore(openWaveChannel());
    downs.push(() => road.close());
    road.port.moved(wave.road, () => wave);
    await new Promise((resolve) => setTimeout(resolve, 50));
    // The door's thread stands a port, as the daemon island does.
    const moved: string[] = [];
    downs.push(standIslandPort({ moved: (name) => { moved.push(name); } }));
    const w = await sharedWiki({ slug: HERM_WIKI_SLUG });
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const ask = () => makeWikiFilterReactor(opts)({ recipe: HERM_WIKI_SLUG, filter: `[prefix[${WAVE}]]` }, ctx());
    await ask();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await ask()).toMatchObject({ titles: [`${WAVE}disk/home`] });
    const got = await makeTiddlerGetReactor(opts)({ recipe: HERM_WIKI_SLUG, title: `${WAVE}disk/home`, aperture: "arc" }, ctx());
    expect(got).toMatchObject({ tiddler: { fields: { depth: "0", drained: "3" } } });
    moved.length = 0;
    road.port.moved(wave.road, () => ({ ...wave, drained: 4 }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(moved, "no road moved by the landing").toEqual([]);
  });

  test("a put on the herm lands in the working layer every face reads, a plain page and a herm record alike, as on another wiki", async () => {
    const lands = async (slug: string, title: string) => {
      const w = await sharedWiki({ slug });
      const engines = wikiEngines((of, need) => composeWikiEngineSource(w.deps, of, need)); downs.push(() => engines.dropAll());
      await makeTiddlerPutReactor({ composite: null as never, tw5: null as never, wikis: engines })({ recipe: slug, title, text: "word" }, ctx());
      return (["working", "personal"] as const).filter((kind) => w.slots.get(kind)?.doc()?.tiddlers[title] !== undefined);
    };
    expect(await lands(HERM_WIKI_SLUG, "lar:///notes/kalo")).toEqual(["working"]);
    expect(await lands(HERM_WIKI_SLUG, "lar:///ha.ka.ba/herm/floor/gauge/one")).toEqual(["working"]);
    expect(await lands(SLUG, "lar:///notes/kalo")).toEqual(["working"]);
  });

  test("W5 RED: a rendered record keeps rendered-derives on a write through a named wiki's engine", async () => {
    const w = await sharedWiki();
    seed(w.slots.get("working")!, { title: "Road.rendered", type: "text/plain", text: "noted", "rendered-from": "Road" });
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    await expect(makeTiddlerPutReactor(opts)({ recipe: SLUG, title: "Road.rendered", text: "hand" }, ctx())).rejects.toMatchObject({ reason: "rendered-derives" });
  });
  /** The house's law as the floor carries it: one `lares` record the live documents never touched. */
  const laresFloor = () => floorBagOfTiddlers("lararium", { "lar:///engine.record.reads": { tiddler: { title: "lar:///engine.record.reads", text: "the get door, off the floor" } } });
  const readsLaw = async (deps: WikiEngineDeps) => {
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const got = await makeTiddlerGetReactor(opts)({ recipe: SLUG, title: "lar:///engine.record.reads", aperture: "arc" }, ctx());
    return (got["tiddler"] as { fields: Record<string, string> } | null)?.fields["text"] ?? null;
  };

  test("W7 RED: a wiki leaves the house's canon to the herm, though its island could reach both the live document and the floor", async () => {
    const seated = houseCanonSlugsSeated(), household = houseCanonIsHousehold();
    seatHouseCanon(["lararium", ...seated], { household: true }); downs.push(() => { seatHouseCanon(seated, { household }); });
    const w = await sharedWiki();
    const live = await w.repo.create<LarDoc>(emptyLarDoc());
    seed(live, { title: "lar:///engine.record.reads", text: "the get door, edited live" });
    const deps: WikiEngineDeps = { ...w.deps, held: (slot) => (slot === LARARIUM_DOC_URI ? live : null), floorCanon: (bag) => (bag === LARARIUM_DOC_URI ? laresFloor() : null) };
    expect(await readsLaw(deps)).toBeNull();
  });

  test("W8 RED: a batch of puts through a named wiki's engine answers only once each record stands in the working document", async () => {
    const w = await sharedWiki();
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(w.deps, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const put = makeTiddlerPutReactor(opts);
    const BATCH = 30;
    const working = w.slots.get("working")!;
    // Each put reads the working document the moment it answers: no turn passes between its answer and the read.
    const standing = await Promise.all(Array.from({ length: BATCH }, async (_, i) => {
      const answer = await put({ recipe: SLUG, title: `Sitting Edit ${i}`, text: `sitting one made this, ${i}` }, ctx());
      return { decision: answer["decision"], rested: answer["rested"], holds: holds(working, `Sitting Edit ${i}`) };
    }));
    expect(standing.map((s) => s.decision)).toEqual(Array.from({ length: BATCH }, () => "put"));
    expect(standing.filter((s) => !s.holds).length, "every put answers once its record stands in the working document").toBe(0);
    // No receipt capability stands over a named wiki's engine here, so the answer claims no durable rest; it names why.
    expect(standing.every((s) => s.rested === false)).toBe(true);
  });
});
