/**
 * one-ask — ONE ASK VISITS EVERY WIKI (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): `[all[wikis]] :visit[<run>]`
 * lists every wiki the lit faces reach and answers each one's records under their own addresses. Real engines, real recipes, real
 * Automerge documents: two faces (mara asks, engineer stands lit beside her), their daemon wikis, and named wikis over one shelf.
 */
import { reachSent } from "../src/wiki-directory.js";
import { afterEach, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { recipeRecordFields, wikiBagUri, wikiSlotUri, type WikiSlotKind } from "@lararium/mesh/wiki-recipe";
import { bagUri, wikiCardOf, wikiCardTitle } from "@lararium/mesh/lar-uris";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { foldAddressParams } from "@lararium/mesh/address-fold";
import { islandBookOf } from "@lararium/mesh/island";
import { composeWikiEngine, composeWikiEngineSource, type WikiEngine } from "../src/wiki-engine.js";
import { makeFilterWatchReactor, makeTiddlerGetReactor, makeTiddlerPutReactor, visitedOptions, makeWikiFilterReactor, makeWikiVisitedReactor, type TiddlerVerbOptions, type VisitedEngine } from "../src/tiddler-verbs.js";
import { wikiCard, type ReachedWiki, type WikiDirectory } from "../src/wiki-directory.js";
import { addressedAnswer } from "../src/answer-address.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { makeGrantAsker, serveGranted } from "../src/wiki-granted-verbs.js";
import { groundOfRecipe, wikiGrantOf } from "../src/wiki-grant.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const downs: Array<() => Promise<unknown> | void> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

const SHELF = bagUri("shelf");
const ctx = (): VerbContext => ({ daemon: {} as never, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
const boat = (title: string, text = `a boat in ${title}`): Record<string, string> => ({ title, text });
type Layers = Partial<Record<WikiSlotKind | "canon", ReadonlyArray<Record<string, string>>>>;
interface WikiSpec { slug: string; realm: string; faces: string[]; layers: Layers; open?: () => Promise<never> }

const recipeOf = (slug: string) => recipeRecordFields({ wikiSlug: slug, libraryBags: [SHELF] });

async function house(specs: readonly WikiSpec[], more: { locked?: string[]; stands?: (face: string) => boolean; apart?: boolean; shelf?: Record<string, string>[] } = {}) {
  const repo = openRepo({ backend: new MemoryBackend() }); downs.push(() => repo.shutdown());
  const lay = async (records: ReadonlyArray<Record<string, string>>): Promise<DocHandle<LarDoc>> => {
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    handle.change((d) => { for (const f of records) (d.tiddlers as Record<string, unknown>)[f["title"]!] = f["kapae"] ? { tiddler: { title: f["title"] }, meta: { deleted: true } } : { tiddler: f }; });
    return handle;
  };
  const shelf = await lay(more.shelf ?? [boat("Shelf boat")]);
  const opened: string[] = [];
  const engineOf = async (slug: string, layers: Layers): Promise<WikiEngine> => {
    const docs = new Map(await Promise.all(Object.entries(layers).map(async ([kind, records]) => [kind, await lay(records!)] as const)));
    const source = await composeWikiEngineSource({
      boot: () => async (seedFor) => bootTestWiki({ seed: await seedFor([]) }),
      recipeOf: async () => ({ tiddler: { title: slug, ...recipeOf(slug) } }) as unknown as LarTiddlerRecord,
      slotStore: async (_slug, kind, bag) => { const doc = docs.get(kind); return doc ? new AutomergeDocStore(doc, bag) : null; },
      writeSlot: async () => "working",
      reach: async (_key, bag) => { const doc = bag === SHELF ? shelf : bag === wikiBagUri(slug) ? docs.get("canon") : undefined; return doc ? new AutomergeDocStore(doc, bag) : null; },
    }, slug, { mint: false });
    const engine = await composeWikiEngine(source!); downs.push(() => engine.close());
    return engine;
  };
  const home = await engineOf("home", { working: [boat("Mara's boat")] });
  const abroad = await engineOf("home", { working: [boat("Engineer's boat")], personal: [boat("Engineer's own boat")] });
  const engines = new Map<string, Promise<WikiEngine>>();
  const reach = { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: more.locked ?? [] } };
  const base: Extract<VisitedEngine, { readonly ask?: undefined }>["opts"] = { tw5: home.tw5, composite: home.composite };
  const wikis: ReachedWiki<VisitedEngine>[] = [
    { realm: "mara", slug: "daemon", place: "mara:lar:///", faces: ["mara"], open: async () => ({ opts: base, cap: ctx().cap, space: "default" }) },
    { realm: "engineer", slug: "daemon", place: "engineer:lar:///", faces: ["engineer"], open: async () => ({ opts: { tw5: abroad.tw5, composite: abroad.composite }, cap: ctx().cap, space: "default", visited: "engineer" }) },
    ...specs.map((spec): ReachedWiki<VisitedEngine> => ({
      realm: spec.realm, slug: spec.slug, faces: spec.faces, recipe: recipeOf(spec.slug),
      place: spec.faces[0] === "mara" ? `lar://${spec.slug}/` : `${spec.faces[0]}:lar://${spec.slug}/`,
      open: async (face) => {
        opened.push(`${face}@${spec.slug}`);
        if (spec.open) return spec.open();
        const key = `${spec.realm}/${spec.slug}`;
        if (!engines.has(key)) engines.set(key, engineOf(spec.slug, spec.layers));
        const engine = await engines.get(key)!;
        const at = { space: spec.slug, ...(face === "mara" ? {} : { visited: face }) }, own = { tw5: engine.tw5, composite: engine.composite, wiki: { slug: spec.slug, gate: engine.gate } };
        // Apart: the wiki's own island answers, and only what a message carries crosses.
        if (more.apart) return { ask: async (args) => structuredClone(await makeWikiVisitedReactor(own)(structuredClone({ ...args, recipe: spec.slug }), ctx())), ...at };
        return { opts: own, cap: ctx().cap, ...at };
      },
    })),
  ];
  const directory: WikiDirectory<VisitedEngine> = { wikis, asker: "mara", locked: more.locked ?? [], unread: [], reach, stands: more.stands ?? (() => true) };
  // The house labels each wiki the worn face's recipes stand, as the island book does.
  home.tw5.setShadowTiddlers("$:/temp/test-book", specs.filter((s) => s.faces[0] === "mara").map(({ slug }) => ({ title: `lar:///ha.ka.ba/lararium/islands/worn/${slug}`, owner: "worn", slug, petname: slug, space: slug })));
  const opts: TiddlerVerbOptions = { ...base, directory: async () => directory };
  const filter = makeWikiFilterReactor(opts);
  const ask = (text: string, args: Record<string, unknown> = {}) => filter({ recipe: "default", filter: text, ...args }, ctx());
  return { ask, opts, opened, directory, reach };
}

const NOTES: WikiSpec = { slug: "notes", realm: "garden", faces: ["mara", "engineer"], layers: { working: [boat("Notes boat"), boat("lar:///ha.ka.ba/boats/skiff")], canon: [boat("Notes canon boat")] } };
const YARD: WikiSpec = { slug: "yard", realm: "forge", faces: ["engineer"], layers: { working: [boat("Yard boat")] } };

describe("a wiki's card", () => {
  test("two realms' notes wear two titles, the title reads back, and neither it nor a slot beneath it folds into a realm", () => {
    expect(wikiCardTitle("garden", "notes")).toBe("garden:lar:///ha.ka.ba/wikis/notes");
    expect(wikiCardOf("forge:lar:///ha.ka.ba/wikis/notes")).toEqual({ realm: "forge", slug: "notes" });
    expect(wikiCardOf("lar:///ha.ka.ba/wikis/notes")).toEqual({ realm: null, slug: "notes" });
    expect(wikiCardOf("lar:///ha.ka.ba/wikis/notes/working")).toBeNull();
    expect(foldAddressParams({ title: "stranger:lar:///ha.ka.ba/wikis/notes" }, islandBookOf({ labels: {} }))).toEqual({ params: { title: "stranger:lar:///ha.ka.ba/wikis/notes" } });
    const card = wikiCard({ realm: "garden", slug: "notes", place: "lar://notes/", faces: ["mara", "engineer"], recipe: recipeOf("notes") });
    expect(card).toMatchObject({ realm: "garden", wiki: "notes", face: "mara engineer", place: "lar://notes/", "writable-bag": wikiSlotUri("notes", "working") });
  });
});

describe.skipIf(wikiSkip)(`one ask visits every wiki${skipNote}`, () => {
  test("two wikis and two faces each answer under their own address, the shelf they all stack answers once, and the answer counts whom it asked", async () => {
    const h = await house([NOTES, YARD], { locked: ["quiet"] });
    const out = await h.ask("[all[wikis]] :visit[search[boat]sort[title]]");
    expect(out["titles"]).toEqual([
      "engineer:lar:///#Engineer%27s%20boat", "engineer:lar:///#Shelf%20boat",
      "engineer:lar://yard/#Yard%20boat",
      "lar://notes/ha.ka.ba/boats/skiff", "lar://notes/#Notes%20boat", "lar://notes/#Notes%20canon%20boat",
      "mara:lar:///#Mara%27s%20boat",
    ]);
    expect(out["total"]).toBe(7);
    expect(out["visited"]).toEqual({ asked: 4, found: [{ wiki: "engineer:lar:///", total: 2 }, { wiki: "engineer:lar://yard/", total: 1 }, { wiki: "lar://notes/", total: 3 }, { wiki: "mara:lar:///", total: 1 }], failed: [], locked: ["quiet"], unsearched: ["personal", "temp"] });
    expect(h.opened, "the worn face asks where it holds a seat, else the first lit face that does").toEqual(expect.arrayContaining(["mara@notes", "engineer@yard"]));
    // Every address goes back in: the fold hands each to the wiki that answered it.
    const book = islandBookOf({ labels: { notes: "notes", default: "default" } });
    for (const address of out["titles"] as string[]) expect(foldAddressParams({ title: address }, book, h.reach).refusal, address).toBeUndefined();
    expect(addressedAnswer(out, { address: "lar:///engine.filter.pages", params: {} }, { book, ...h.reach }), "no second pass respells them").toEqual(out);
  });

  test("RED: an address a visit only spelled prints as it stands, and once however many wikis spell it", async () => {
    const h = await house([NOTES, YARD]);
    expect((await h.ask("[all[wikis]] :visit[[lar://garden/#Room%204]]"))["titles"]).toEqual(["lar://garden/#Room%204"]);
  });

  test("realm, wiki and face narrow the list, a face named asks from its own seat, and a typed address goes in", async () => {
    const h = await house([NOTES, YARD]);
    expect((await h.ask("[all[wikis]realm[forge]]"))["titles"]).toEqual(["forge:lar:///ha.ka.ba/wikis/yard"]);
    const tagged = await h.ask("[all[shadows]tag[lar:///ha.ka.ba/wikis]]");
    expect([tagged["total"], tagged["titles"]], "the stock tag reads the same cards").toEqual([4, (await h.ask("[all[wikis]]"))["titles"]]);
    expect((await h.ask("[all[wikis]wiki[yard]] :visit[search[boat]sort[title]]"))["titles"]).toEqual(["engineer:lar://yard/#Shelf%20boat", "engineer:lar://yard/#Yard%20boat"]);
    h.opened.length = 0;
    expect((await h.ask("[all[wikis]face[engineer]!wiki[daemon]] :visit[prefix[Notes]]"))["titles"]).toEqual(["engineer:lar://notes/#Notes%20boat", "engineer:lar://notes/#Notes%20canon%20boat"]);
    expect(h.opened).toEqual(["engineer@yard", "engineer@notes"]);
    for (const typed of ["lar://notes/", "garden:lar://notes/", "lar://mara@notes/", "garden:lar:///ha.ka.ba/wikis/notes", "lar:///ha.ka.ba/wikis/notes"]) {
      expect((await h.ask(`[[${typed}]] :visit[prefix[Notes b]]`))["titles"], typed).toEqual(["lar://notes/#Notes%20boat"]);
    }
  });

  test("a record two wikis stack answers under the wiki whose own bag holds it", async () => {
    const h = await house([NOTES, { slug: "shelf", realm: "zoo", faces: ["mara"], layers: {} }]);
    expect((await h.ask("[all[wikis]] :visit[prefix[Shelf]]"))["titles"]).toEqual(["lar://shelf/#Shelf%20boat"]);
  });

  test("personal and temp layers stay unread, and the shared record beneath one answers in its place", async () => {
    const h = await house([{ ...NOTES, layers: {
      working: [boat("Plain"), boat("Covered", "the shared boat"), boat("Hidden", "a shared boat she put away")],
      personal: [boat("Mine alone"), boat("Covered", "my private boat"), { title: "Hidden", kapae: "yes" }, { ...boat("Draft of 'Plain'"), "draft.of": "Plain", "draft.title": "Plain" }],
    } }], { shelf: [] });
    const out = await h.ask("[all[wikis]wiki[notes]] :visit[search[boat]sort[title]]", { fields: ["text"] });
    expect((out["entries"] as { title: string; fields: { text: string } }[]).map((e) => [e.title, e.fields.text])).toEqual([
      ["lar://notes/#Covered", "the shared boat"], ["lar://notes/#Hidden", "a shared boat she put away"], ["lar://notes/#Plain", "a boat in Plain"],
    ]);
    const daemons = await h.ask("[all[wikis]wiki[daemon]] :visit[search[boat]]");
    expect(JSON.stringify(daemons["titles"])).not.toContain("own");
  });

  test("an empty list refuses and names what stands in reach, so a typing slip never reads as nothing found", async () => {
    const h = await house([NOTES], { locked: ["quiet"] });
    for (const slip of ["[all[wikkis]]", "[all[wikis]realm[gardn]]", "[all[wikis]face[quiet]]", ""]) {
      await expect(h.ask(`${slip} :visit[search[boat]]`), slip).rejects.toMatchObject({ reason: "visit-no-wikis" });
    }
    await expect(h.ask("[all[wikis]realm[gardn]] :visit[search[boat]]")).rejects.toThrow(/realms in reach: engineer, garden, mara; wikis: daemon, notes; faces: engineer, mara; locked: quiet/);
    await expect(h.ask("[[lar://nowhere/]] :visit[search[boat]]")).rejects.toMatchObject({ reason: "visit-names-no-wiki" });
    // A list that stands and a search that matches nothing reads as an empty page.
    expect(await h.ask("[all[wikis]] :visit[search[zeppelin]]")).toMatchObject({ titles: [], total: 0, visited: { asked: 3 } });
  });

  test(":visit ends the filter once, takes no flag, and stands in get alone", async () => {
    const h = await house([]);
    for (const bent of ["[all[wikis]] :visit[search[boat]] [[more]]", "[all[wikis]] :visit[search[a]] :visit[search[b]]", "[all[wikis]] :visit:flat[search[boat]]"]) {
      await expect(h.ask(bent), bent).rejects.toMatchObject({ reason: "visit-misplaced" });
    }
    await expect(h.ask("[all[wikis]] :visit[search[boat]")).rejects.toMatchObject({ reason: "filter-malformed" });
    await expect(h.ask("[all[wikis]] :visit[search[boat]] ".trim(), {}), "the plain form stands").resolves.toBeTruthy();
    expect((await h.ask("[all[wikis]] :visit[search:text:literal[:visit[x]]"))["total"], "a :visit inside an operand stays words").toBe(0);
    await expect(makeFilterWatchReactor(h.opts)({ recipe: "default", filter: "[all[wikis]] :visit[search[boat]]" }, { ...ctx(), worn: { presenter: "a" } } as never)).rejects.toMatchObject({ reason: "visit-one-wiki" });
  });

  test("pages across wikis neither skip nor repeat, and a page carries the named fields of each wiki's own record", async () => {
    const many = (n: number, stem: string) => Array.from({ length: n }, (_, i) => boat(`${stem} ${String(i).padStart(2, "0")}`));
    const h = await house([{ ...NOTES, layers: { working: many(9, "note") } }, { ...YARD, layers: { working: many(8, "yard") } }]);
    const whole = await h.ask("[all[wikis]] :visit[search[boat]]");
    const walked: string[] = [];
    let after: string | null = null, pages = 0;
    do {
      const page = await h.ask("[all[wikis]] :visit[search[boat]]", { limit: 5, ...(after ? { after } : {}), fields: ["text"] });
      const entries = page["entries"] as { title: string; fields: { text: string } }[];
      for (const entry of entries) { walked.push(entry.title); expect(entry.fields.text).toBe(`a boat in ${decodeURIComponent(entry.title.split("#")[1]!)}`); }
      after = page["next"] as string | null; pages++;
    } while (after !== null);
    expect(walked).toEqual(whole["titles"]);
    expect([walked.length, new Set(walked).size, pages]).toEqual([20, 20, 4]);
  });

  test("a first wiki that overfills the page still shows how many records the second one holds, shared records counted once", async () => {
    const many = Array.from({ length: 40 }, (_, i) => boat(`note ${String(i).padStart(2, "0")}`));
    const h = await house([{ ...YARD, layers: { working: many } }, { ...NOTES, layers: { working: [boat("Notes boat"), boat("Notes skiff")] } }]);
    const page = await h.ask("[all[wikis]!wiki[daemon]] :visit[search[boat]]", { limit: 5 });
    expect((page["titles"] as string[]).every((title) => title.startsWith("engineer:lar://yard/")), "page one holds the first wiki alone").toBe(true);
    const { found } = page["visited"] as { found: { wiki: string; total: number }[] };
    expect(found).toEqual([{ wiki: "engineer:lar://yard/", total: 41 }, { wiki: "lar://notes/", total: 2 }]);
    expect(found.reduce((sum, one) => sum + one.total, 0)).toBe(page["total"]);
    const none = await h.ask("[all[wikis]!wiki[daemon]] :visit[prefix[Notes]]");
    expect((none["visited"] as { found: unknown }).found, "a wiki that answers nothing stays out").toEqual([{ wiki: "lar://notes/", total: 2 }]);
  });

  test("a wiki answers a search the same from its own island as from this one, under every lens and page", async () => {
    const specs: WikiSpec[] = [{ ...NOTES, layers: { working: [boat("Notes boat"), boat("Notes skiff")], personal: [boat("Notes boat", "my own boat")] } }, YARD];
    const seat = { apart: false }, h = await house(specs, seat);
    const ask = (apart: boolean, args: Record<string, unknown>) => { seat.apart = apart; return h.ask("[all[wikis]] :visit[search[boat]]", args); };
    for (const args of [{}, { fields: ["text"] }, { depth: "card" }, { depth: "whole", match: "boat" }, { collapse: true }, { fields: ["text"], limit: 2 }, { depth: "whole", maxBytes: 200 }]) {
      const said = await ask(true, args);
      expect(said, JSON.stringify(args)).toEqual(await ask(false, args));
      expect((said["titles"] ?? said["entries"]) as unknown[], JSON.stringify(args)).not.toHaveLength(0);
      expect(JSON.stringify(said)).not.toContain("my own boat");
    }
  });

  test("one wiki that fails names itself and the rest answer; a face that locks mid-ask answers nothing", async () => {
    const broken: WikiSpec = { ...YARD, open: async () => { throw new Error("cross-face-wiki-unreached: the map names no document"); } };
    const h = await house([NOTES, broken]);
    const out = await h.ask("[all[wikis]!wiki[daemon]] :visit[prefix[Notes b]]");
    expect(out).toMatchObject({ titles: ["lar://notes/#Notes%20boat"], visited: { asked: 2, failed: [{ wiki: "engineer:lar://yard/", reason: "cross-face-wiki-unreached: the map names no document" }] } });
    const locking = await house([NOTES, YARD], { stands: (face) => face !== "engineer" });
    const left = await locking.ask("[all[wikis]!wiki[daemon]] :visit[search[boat]]");
    expect(JSON.stringify(left["titles"])).not.toContain("yard");
    expect(left["visited"]).toMatchObject({ failed: [{ wiki: "engineer:lar://yard/", reason: expect.stringContaining("face-not-open") }] });
  });

  test("get reads a card, hostless or under its realm, and no hand writes one", async () => {
    const h = await house([NOTES]);
    const get = makeTiddlerGetReactor(h.opts);
    for (const title of ["lar:///ha.ka.ba/wikis/notes", "garden:lar:///ha.ka.ba/wikis/notes"]) {
      expect(await get({ recipe: "default", title }, ctx()), title).toMatchObject({ tiddler: { fields: { title: "garden:lar:///ha.ka.ba/wikis/notes", wiki: "notes", face: "mara engineer" } } });
    }
    await expect(makeTiddlerPutReactor(h.opts)({ recipe: "default", title: "lar:///ha.ka.ba/wikis/notes", text: "mine" }, ctx())).rejects.toMatchObject({ reason: "wiki-card-derived" });
  });
});

/**
 * A VISIT IN THE VISITED WIKI'S OWN ISLAND (`WikiGrantAsked.visit`), and a census that crossed as cards: the island serves both over the
 * one engine that stands for the wiki, under a grant whose every bag says yes, so what stays hidden stays hidden by the visit alone.
 */
describe.skipIf(wikiSkip)(`a visit in the visited wiki's own island${skipNote}`, () => {
  const island = async (h: Awaited<ReturnType<typeof house>>, slug: string) => {
    const road = await h.directory.wikis.find((w) => w.slug === slug && w.realm !== "mara")!.open("engineer") as unknown as Extract<VisitedEngine, { readonly ask?: undefined }>;
    const { tw5, composite } = road.opts;
    return async (verb: string, args: Record<string, unknown>, ask: object, run?: (msg: { verb: string; args: Record<string, unknown> }) => Promise<Record<string, unknown>>): Promise<Record<string, any>> => {
      const grant = await wikiGrantOf({ ground: groundOfRecipe({ wikiSlug: slug, libraryBags: [SHELF] }), place: { key: "place", cap: async () => ({ ok: true }) },
        face: { group: "engineer", under: "reach", locked: false, presenter: "engineer", cap: async () => ({ ok: true }) } });
      return serveGranted({ recipe: { wikiSlug: slug }, wikiUri: slug, tw5, composite } as never, { ...makeGrantAsker(() => {}), standing: async () => "stands", ...(run ? { run: run as never } : {}) },
        verb, args, { ...grant, ask: { act: { action: verb, requestId: "r" }, ...ask } }, { requestId: "r", args } as never);
    };
  };
  const PRIVATE: WikiSpec = { ...NOTES, layers: { ...NOTES.layers, personal: [boat("Notes boat", "a private word"), boat("A secret boat")] } };

  test("RED: another face reads the shared layers alone, one page covered by a private one among them, and writes nothing", async () => {
    const serve = await island(await house([PRIVATE]), "notes"), said = async (title: string, ask: object) => JSON.stringify((await serve("tiddler-get", { recipe: "notes", title }, ask))["tiddler"]);
    expect(await said("Notes boat", {}), "CONTROL: its own face").toContain("a private word");
    expect(await said("Notes boat", { visit: true })).toContain("a boat in Notes boat");
    expect([await said("A secret boat", { visit: true }), await said("A secret boat", {})]).toEqual(["null", expect.stringContaining("A secret boat")]);
    expect((await serve("wiki-filter", { recipe: "notes", filter: "[search[boat]sort[title]]" }, { visit: true }))["titles"]).toEqual(["lar:///ha.ka.ba/boats/skiff", "Notes boat", "Notes canon boat", "Shelf boat"]);
    await expect(serve("tiddler-put", { recipe: "notes", title: "Notes boat", text: "mine" }, { visit: true })).rejects.toMatchObject({ reason: "cross-face-write-refused" });
  });

  test("RED: a visit to a daemon wiki reads, though the layer it saves in goes by a name in the temp layer no visit reads; a write there and its preview refuse alike", async () => {
    const road = await (await house([])).directory.wikis.find((w) => w.realm === "engineer")!.open("engineer") as Extract<VisitedEngine, { readonly ask?: undefined }>;
    const { opts, end } = await visitedOptions(road.opts); downs.push(end);
    const read = async (from: TiddlerVerbOptions, title: string) => JSON.stringify((await makeTiddlerGetReactor(from)({ recipe: "default", title }, ctx()))["tiddler"]);
    const pointer = "lar:///ha.ka.ba/lararium/config/current-wiki-bag", title = "Engineer's boat";
    expect([await read(road.opts, pointer), await read(road.opts, "Engineer's own boat")], "CONTROL: its own face").toEqual([expect.stringContaining("/working"), expect.stringContaining("own boat")]);
    expect([await read(opts, pointer), await read(opts, "Engineer's own boat"), await read(opts, title)]).toEqual(["null", "null", expect.stringContaining("a boat in Engineer's boat")]);
    const put = (more: object) => makeTiddlerPutReactor(opts)({ recipe: "default", title, text: "mine", ...more }, ctx()).then(() => "landed", (cause: Error) => cause.message);
    expect(await put({})).toContain("no default writable layer stands");
    expect(await put({ dry: "summary" })).toBe(await put({}));
  });

  test("RED: cards that crossed answer `:visit`: the island asks back for each wiki by the seat its card names", async () => {
    const h = await house([PRIVATE]), serve = await island(h, "notes"), asked: Record<string, unknown>[] = [];
    const cards = { asker: "engineer", reach: { visits: { self: 1, lit: { mara: 0 }, dark: [] } }, wikis: [
      { realm: "engineer", slug: "daemon", place: "engineer:lar:///", faces: ["engineer"], opens: { engineer: { recipe: "default" } } },
      { realm: "mara", slug: "daemon", place: "mara:lar:///", faces: ["mara"], opens: { mara: { recipe: "default", target: 0 } } },
    ] };
    const out = await serve("wiki-filter", { recipe: "notes", filter: "[all[wikis]] :visit[search[boat]]" }, { cards, call: "c1" }, async ({ verb, args }) => {
      asked.push({ verb, recipe: args["recipe"], target: args["target"] });
      return { withheld: 0, found: [{ title: `Boat ${String(args["target"])}`, stands: true, bag: "b", print: String(args["target"]), built: false }] };
    });
    expect(asked).toEqual([{ verb: "wiki-visited", recipe: "default", target: undefined }, { verb: "wiki-visited", recipe: "default", target: 0 }]);
    expect(out["titles"]).toEqual(["Boat undefined", "mara:lar:///#Boat%200"]);
    expect(out["visited"]).toMatchObject({ asked: 2, failed: [] });
  });

  test("a face named by its id beside a wiki: the names a census hands over cross whole, and the island asks whose id it meets", async () => {
    const h = await house([PRIVATE]), serve = await island(h, "notes"), asked: Record<string, unknown>[] = [], id = "0a1b2c3d4e5f";
    const reach = reachSent({ visits: { self: 1, lit: { mara: 0 }, dark: [], whoOf: () => "mara" } });
    expect(structuredClone(reach)).toEqual({ visits: { self: 1, lit: { mara: 0 }, dark: [] } });
    const cards = { asker: "engineer", reach, wikis: [
      { realm: "yard", slug: "yard", place: "lar://yard/", faces: ["engineer", "mara"], opens: { engineer: { recipe: "yard" }, mara: { recipe: "yard", target: 0 } } },
    ] };
    await serve("wiki-filter", { recipe: "notes", filter: `[[lar://${id}@yard/]] :visit[search[boat]]` }, { cards, call: "c1" }, async ({ verb, args }) => {
      asked.push(verb === "who-signs" ? { verb, id: args["id"], wiki: args["wiki"] } : { verb, target: args["target"] });
      return verb === "who-signs" ? { name: "mara" } : { withheld: 0, found: [] };
    });
    expect(asked).toEqual([{ verb: "who-signs", id, wiki: "yard" }, { verb: "wiki-visited", target: 0 }]);
  });
});
