/**
 * THE BOOK WIRES WHAT STANDS (lar:///ha.ka.ba/lares/api/pono/lar-uri#/islands): each island lays,
 * from the recipe planes it reads and the worn face's PersonaGroup (the group the vessel's identity ring holds), one derived label
 * per recipe and the ring record, into TiddlyWiki's shadow layer (`hasIslandBook`). The VM's book (`islandBookOfWiki`) then keys
 * every label and reaches herm and kahu with no hand authoring their labels; a moved recipe plane lays the book again. A handle's
 * `<who>@<slug>` crosses to the space who names; a session form still rests here.
 */
import { describe, expect, test } from "vitest";
import { islandKeyOf, type IslandGroup } from "@lararium/mesh/island";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { ISLAND_RING_TITLE, islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { handedWikisOf } from "@lararium/mesh/handed-wiki";
import { bootTestWiki } from "./test-wiki.js";
import { addressBookFor } from "../src/tiddler-verbs.js";
import { landingOf } from "../src/navigate-landing.js";
import { ISLAND_BOOK_PLUGIN, hasIslandBook, islandBookShadows, nameWikis, recipeSlugsOf } from "../src/island-book-cap.js";
import { islandBookOfWiki, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { crossingOf } from "@lararium/mesh/crossing/papalohe-wires";
import type { IslandContext } from "../src/island-context.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
/** The id one maker's book gave their wiki, as everyone holds it: opaque, and apart for each maker. */
const heldAs = (maker: string, word: string): string => `${word}-of-${maker.replace(/[^0-9a-z]/g, "").slice(0, 8)}`;

const FLEET: IslandGroup = { kind: "persona-group", id: "a3".repeat(32) };
const shipped = (owner: string, slug: string) => ({ title: islandLabelTitle(owner, slug), owner, slug, petname: slug, space: slug });
const recipe = (plane: "floor" | "catalog", slug: string, deleted = false) =>
  [recipeUri(plane, slug), { tiddler: { title: recipeUri(plane, slug), text: "" }, ...(deleted ? { meta: { deleted: true } } : {}) }] as const;

/** A wiki holding the plugin's shipped labels as shadows, and a shadow layer `setShadowTiddlers` lays one plugin into. */
function shadowWiki() {
  const authored = new Map<string, Record<string, unknown>>();
  const shipped$ = new Map([shipped("worn", "default"), shipped("forge", "forge")].map((r) => [r.title, r as Record<string, unknown>]));
  let laid = new Map<string, Record<string, unknown>>();
  const wiki = {
    filterTiddlers: (filter: string) => {
      const prefix = /prefix\[(.*?)\]/.exec(filter)?.[1] ?? "lar:";
      return [...new Set([...authored.keys(), ...shipped$.keys(), ...laid.keys()])].filter((t) => t.startsWith(prefix)).sort();
    },
    getTiddler: (t: string) => { const f = authored.get(t) ?? laid.get(t) ?? shipped$.get(t); return f ? { fields: f } : undefined; },
    getShadowSource: (t: string) => (laid.has(t) ? ISLAND_BOOK_PLUGIN : shipped$.has(t) ? "$:/plugins/lararium/core" : null),
    tiddlerExists: (t: string) => authored.has(t),
  };
  const engine = {
    ready: true,
    $tw: { wiki },
    setShadowTiddlers: (plugin: string, records: ReadonlyArray<Record<string, string>>) => {
      expect(plugin).toBe(ISLAND_BOOK_PLUGIN);
      laid = new Map(records.map((r) => [r["title"]!, r]));
    },
  };
  return { wiki, engine, authored, laid: () => laid };
}

const tick = () => new Promise((r) => setTimeout(r, 20));

describe("the book wires what stands, in the wiki VM", () => {
  test("a page opens no catalog: the vessel's list names its wikis, whether it arrives before the book lays or after", async () => {
    const { wiki, engine, laid } = shadowWiki();
    const space = (word: string) => islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf(word);
    nameWikis(engine, { slugs: ["garden"], handed: [] });
    const down = await hasIslandBook().onEa!({ tw5: engine, repo: openRepo({ backend: new MemoryBackend() }), recipe: { wikiSlug: "daemon" } } as unknown as IslandContext);
    expect([space("garden"), space("orchard")]).toEqual(["garden", null]);
    nameWikis(engine, { slugs: ["garden", "orchard"], handed: [] });
    expect([space("garden"), space("orchard")]).toEqual(["garden", "orchard"]);
    nameWikis(engine, { slugs: ["orchard"], handed: [] });
    expect([space("garden"), space("orchard")]).toEqual([null, "orchard"]);
    if (typeof down === "function") down();
    expect(laid().size).toBe(0);
    nameWikis(engine, { slugs: ["garden"], handed: [] });
    expect(laid().size, "a closed island lays nothing").toBe(0);
  });
  test("RED WITHOUT: the shipped shadows alone reach default and forge, and carry no key", () => {
    const { wiki } = shadowWiki();
    const book = islandBookOfWiki(wiki as unknown as KiloTw5Wiki);
    expect([book.spaceOf("herm"), book.islandOf("forge")?.key]).toEqual([null, null]);
  });

  test("a recipe plane reads its standing slugs; a tombstoned recipe or a nested title names none", () => {
    const tiddlers = Object.fromEntries([recipe("floor", "lararium"), recipe("floor", "herm"), recipe("floor", "gone", true), [`${recipeUri("floor", "x")}/deeper`, { tiddler: {} }]]);
    expect(recipeSlugsOf(tiddlers, "floor").sort()).toEqual(["crossroads", "herm", "lararium"]);
    expect(recipeSlugsOf(tiddlers, "catalog")).toEqual([]);
  });

  test("the laying: a label per recipe and the ring record; an authored label keeps its word, and the wiki it displaces keeps one under its owner", () => {
    const { wiki, authored } = shadowWiki();
    authored.set(islandLabelTitle("house", "kahu"), { ...shipped("house", "kahu"), space: "kahu-notes" });
    const records = islandBookShadows(wiki, ["herm", "kahu", "forge", "default"], FLEET);
    expect(records.map((r) => r["title"])).toEqual([islandLabelTitle("worn", "herm"), islandLabelTitle("worn", "kahu"), ISLAND_RING_TITLE]);
    expect(records[1], "the displaced wiki names itself and claims no petname").toMatchObject({ owner: "worn", slug: "kahu", space: "kahu" });
    expect(records[1]).not.toHaveProperty("petname");
    expect(islandBookShadows(wiki, ["herm"], null).map((r) => r["title"]), "no ring, no ring record").toEqual([islandLabelTitle("worn", "herm")]);
  });

  test("hasIslandBook lays the book off the recipe planes and the worn face, keys every label, and lays again as a plane moves or a face's catalog joins", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const floor = await repo.create({ tiddlers: Object.fromEntries([recipe("floor", "lararium"), recipe("floor", "herm")]) } as never);
    const catalog = await repo.create({ tiddlers: Object.fromEntries([recipe("catalog", "forge")]) } as never);
    const { wiki, engine, laid } = shadowWiki();
    let joins!: () => Promise<void>;
    const ctx = {
      tw5: engine, repo, catalogUrl: catalog.url, faceCatalogUrl: null, floorUrl: floor.url,
      wornFace: () => ({ group: FLEET.id, grant: () => true }), wornFaceWatch: () => () => {},
      faceCatalogWatch: (fn: () => Promise<void>) => { joins = fn; return () => {}; },
    } as unknown as IslandContext;
    const down = await hasIslandBook().onEa!(ctx);
    expect([...laid().keys()].sort()).toEqual([islandLabelTitle("worn", "catalog"), islandLabelTitle("worn", "crossroads"), islandLabelTitle("worn", "herm"), islandLabelTitle("worn", "lararium"), ISLAND_RING_TITLE].sort());
    expect(islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf("catalog"), "the catalog answers by its word with no recipe of its own").toBe("catalog");
    const book = islandBookOfWiki(wiki as unknown as KiloTw5Wiki);
    expect(book.spaceOf("herm")).toBe("herm");
    expect(book.islandOf("forge")).toEqual({ petname: "forge", space: "forge", group: FLEET, key: islandKeyOf(FLEET, "forge") });
    catalog.change((d: { tiddlers: Record<string, unknown> }) => { const [t, r] = recipe("catalog", "kahu"); d.tiddlers[t] = r; });
    await tick();
    expect(islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf("kahu"), "a recipe written later reads reachable").toBe("kahu");
    // A face lights after the island stood: its own wikis join the book, and the book never stands empty on the way.
    const face = await repo.create({ tiddlers: Object.fromEntries([recipe("catalog", "garden")]) } as never);
    ctx.faceCatalogUrl = face.url;
    const joining = joins();
    expect(islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf("kahu")).toBe("kahu");
    await joining;
    const lit = islandBookOfWiki(wiki as unknown as KiloTw5Wiki);
    expect(["garden", "kahu", "herm"].map((slug) => lit.spaceOf(slug))).toEqual(["garden", "kahu", "herm"]);
    await (down as () => Promise<void> | void)();
    expect(laid().size, "teardown withdraws the book").toBe(0);
  });

  test("a handle's who@ crosses to the space who names; a session form rests here", () => {
    expect(crossingOf("lar://kaimana@kwln/ha.ka.ba/shrine/spirit/iris-sprite-awakens")).toEqual({ place: "kaimana@kwln", local: "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens" });
    expect(crossingOf("kahu:lar://kaimana@kwln/ha.ka.ba/shrine/spirit/x")?.place).toBe("kahu:kaimana@kwln");
    expect(crossingOf("lar://mara:operator@crossroads/operator.weighs.deps")).toBeNull();
  });
});

describe("two wikis of one word in the VM's book", () => {
  const MARA = "1b1b1b1b-0000-4000-8000-000000000001", at = (word: string) => heldAs(MARA, word);
  const handed = (word: string) => [recipeUri("catalog", at(word)), { tiddler: { title: recipeUri("catalog", at(word)), text: "" }, meta: { shareHanded: "sha256:x", shareHandle: word, shareMaker: MARA } }] as const;
  const catalog = Object.fromEntries([recipe("catalog", "notes"), recipe("catalog", "garden"), handed("notes"), handed("garden")]);
  const lay = (here?: string) => {
    const f = shadowWiki(), given = handedWikisOf({ tiddlers: catalog } as never);
    f.engine.setShadowTiddlers(ISLAND_BOOK_PLUGIN, islandBookShadows(f.wiki, recipeSlugsOf(catalog as never, "catalog"), null, given, here));
    return f;
  };

  test("RED: my own word reads my wiki and the maker's word reads theirs; inside the handed wiki the same link reads as its maker wrote it", () => {
    const mine = islandBookOfWiki(lay().wiki as unknown as KiloTw5Wiki), theirs = lay(at("notes")).wiki;
    expect(["notes", "garden", "by-1b1b1b1b-notes"].map((w) => mine.spaceOf(w))).toEqual(["notes", "garden", at("notes")]);
    expect(landingOf(theirs as never, "lar://notes/ha.ka.ba/page", at("notes")), "its own word stays home").toEqual({ to: "lar:///ha.ka.ba/page" });
    expect(landingOf(theirs as never, "lar://garden/ha.ka.ba/page", at("notes")), "a sibling page leaves under the slug that settles it").toEqual({ elsewhere: `lar://${at("garden")}/ha.ka.ba/page` });
    expect(landingOf(lay().wiki as never, "lar://garden/ha.ka.ba/page", "notes"), "CONTROL: my own page leaves as written").toEqual({ elsewhere: "lar://garden/ha.ka.ba/page" });
  });

  test("RED: a lit sibling that asks reads its words over its own catalog, never the worn face's", async () => {
    const opts = { tw5: lay().engine as never };
    expect((await addressBookFor(opts, {} as never)).spaceOf("notes")).toBe("notes");
    const sibling = { ...opts, wikisOf: async () => ({ slugs: [at("notes")], handed: [{ slug: at("notes"), handle: "notes", maker: MARA }] }) };
    const book = await addressBookFor(sibling, {} as never);
    expect([book.spaceOf("notes"), book.spaceOf("garden")]).toEqual([at("notes"), null]);
  });
});

describe("a reader's private words reach an engine's labels and leave by none of its roads", () => {
  const ID = `id-${"a".repeat(26)}`;
  const island = (engine: unknown) => ({ tw5: engine, repo: openRepo({ backend: new MemoryBackend() }), recipe: { wikiSlug: "daemon" } }) as unknown as IslandContext;
  test("the vessel's list draws the word, and a rename said later draws the newer one", async () => {
    const { wiki, engine } = shadowWiki(), space = (word: string) => islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf(word);
    await hasIslandBook().onEa!(island(engine));
    nameWikis(engine, { slugs: [ID], handed: [], words: new Map([[ID, "garden"]]) }); expect(space("garden")).toBe(ID);
    nameWikis(engine, { slugs: [ID], handed: [], words: new Map([[ID, "orchard"]]) }); expect([space("orchard"), space("garden")]).toEqual([ID, null]);
  });
  test("TiddlyWiki's own whole-wiki save carries neither the word nor its label", async () => {
    const engine = await bootTestWiki(), down = await hasIslandBook().onEa!(island(engine)); nameWikis(engine, { slugs: [ID], handed: [], words: new Map([[ID, "my-secret-garden"]]) });
    const wiki = (engine as unknown as { $tw: { wiki: { filterTiddlers(f: string): string[]; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; getTiddlerText(t: string): string } } }).$tw.wiki;
    expect(islandBookOfWiki(wiki as unknown as KiloTw5Wiki).spaceOf("my-secret-garden"), "the label stands while the engine runs").toBe(ID);
    const filter = /saveTiddlerFilter[^\n]*?\n?\s*(\[is\[tiddler\]\][^\n]*)/.exec(wiki.getTiddlerText("$:/core/save/all"))?.[1];
    expect(filter, "the core's own save filter").toContain("[prefix[$:/temp/]]");
    const kept = (by: string) => wiki.filterTiddlers(by.replace(/\$\([^)]*\)\$/g, "")).map((t) => wiki.getTiddler(t)?.fields ?? {}), saved = kept(filter!);
    expect(JSON.stringify(kept(filter!.replace("-[prefix[$:/temp/]]", ""))), "the control: only the volatile slot holds it back").toContain("my-secret-garden");
    expect(saved.length, "the filter keeps something").toBeGreaterThan(0); expect(JSON.stringify(saved)).not.toContain("my-secret-garden");
    if (typeof down === "function") down();
  });
});
