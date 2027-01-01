/**
 * canon-home — two devices of one face make a wiki, a bag or a fresh canon apart, and reach one document each time; a canon left
 * behind never comes back as a new one.
 */
import { describe, expect, test } from "vitest";
import { automergeLoad, automergeSave, getHeads } from "@lararium/mesh/automerge";
import { openRepo, type AutomergeUrl, type DocHandle, type DocumentId } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { faceCatalogDocUrl, openFaceCatalog } from "@lararium/mesh/catalog-view";
import { canonDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { ownEntry, plainRecordOrNull } from "@lararium/mesh/stored-value";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { carriedFromMaking, recipeFromRecord, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor } from "../src/action-handler.js";
import { earlierCanonUri, joinCanonChains, retiredWikis, standRetiredWiki } from "../src/canon-home.js";
import { makeCatalogAccessor } from "../src/catalog-accessor.js";
import { makeRotateRecipeReactor } from "../src/rotate-recipe.js";
import { makeAddBagReactor, makeRemoveBagReactor } from "../src/wiki-compose-handlers.js";
import { mintCircle } from "@lararium/mesh/thing-id";
import { nameThing, renameThing, type PageToSave } from "@lararium/mesh/place-book";
import { makeThing } from "@lararium/mesh/wiki-by-word";
import { makeInitWikiReactor, makeRetireWikiReactor } from "../src/wiki-mint-handlers.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { tw5 } from "./test-tw5.js";

const SLUG = "garden", GARDEN = wikiBagUri(SLUG), SATCHEL = "lar:///ha.ka.ba/bags/satchel";
const NAME = new Uint8Array(32).fill(0x5c);
const ctx = (): VerbContext => ({ asker: "cli", daemon: new CompositeStore(), cap: async () => ({ ok: true }),
  invocation: { action: "x", args: {}, requestId: "req", requestedBy: "did:key:test" } as unknown as Verb }) as unknown as VerbContext;

/** One device wearing the face: its own store, its own copy of the face's catalog, one private name. */
async function device(name = NAME, faced = true, shelf?: Map<string, PageToSave>) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const floor = await repo.create<LarDoc>(emptyLarDoc());
  const face = await openFaceCatalog(repo, faceCatalogDocUrl(name), name);
  const held = new Set<string>();
  const canonHome = {
    addressOf: (bag: string, followed?: string) => canonDocUrl(wikiAddressKey(name, bag.slice(wikiBagUri("").length)), followed),
    stand: async (url: string, initial: LarDoc): Promise<DocHandle<LarDoc>> => {
      if (held.has(url)) return repo.find<LarDoc>(url as AutomergeUrl);
      held.add(url);
      return repo.import<LarDoc>(automergeSave(pinnedDoc(initial as unknown as Record<string, unknown>)), { docId: documentIdOfUrl(url) as DocumentId });
    },
  };
  const book = shelf && { make: async (word: string, names: "wiki" | "bag" = "wiki") => {
    const made = makeThing({ titles: () => shelf.keys(), page: (title) => shelf.get(title) }, names, word);
    if ("page" in made && made.page) shelf.set(made.page.title, made.page);
    return made;
  } };
  const home = faced ? { canonHome, ...(book ? { book } : {}) } : {};
  const catalog = makeCatalogAccessor(repo, floor.url, face.url);
  const act = (verb: "CREATE" | "DROP") => (bag: string, more: object = {}) => makeActionReactorFor(verb, { tw5, composite: new CompositeStore(), reach: { repo, catalogUrl: floor.url, faceCatalogUrl: face.url, floorUrl: null, ...home } })({ bag, ...more }, ctx());
  const none = { working: 0, draft: 0, personal: 0, effects: 0 };
  return {
    repo, face, held,
    open: (url: string) => (url === face.url ? Promise.resolve(face) : canonHome.stand(url, emptyLarDoc())),
    removeBag: (bagUrl: string) => makeRemoveBagReactor({ catalog, floor: null, post: () => {} } as never)({ slug: SLUG, bagUrl }, ctx()),
    addBag: (bagUrl: string) => makeAddBagReactor({ catalog, floor: null, post: () => {} } as never)({ slug: SLUG, bagUrl }, ctx()),
    init: async (args: Record<string, string> = { slug: SLUG }) => (await makeInitWikiReactor({ repo, catalog, rootDir: "", ...home })(args, ctx()))["wikiDocUrl"] as string,
    rotate: async () => (await makeRotateRecipeReactor({ repo, catalog, post: () => {}, ...home })({ slug: SLUG }, ctx()))["newCanonDocUrl"] as string,
    retire: (slug = SLUG) => makeRetireWikiReactor({ catalog, shell: { shared: async () => ({ seats: [], shares: [] }), contents: async () => none, effects: async () => [], carry: async () => { throw new Error("nothing to carry"); }, carryHome: async () => null, clear: async () => {}, released: async () => {} } })({ slug }, ctx()),
    create: async (bag: string) => (await act("CREATE")(bag))["docUrl"] as string,
    creates: act("CREATE"),
    drop: act("DROP"),
    write: async (url: string, title: string) => { await (await repo.find<LarDoc>(url as AutomergeUrl)).change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: title }, "test"); }); },
    pages: async (url: string) => Object.keys((await repo.find<LarDoc>(url as AutomergeUrl)).doc()?.tiddlers ?? {}).filter((title) => !title.includes("/ledger/")).sort(),
    entry: (title: string) => ownEntry(face.doc()?.tiddlers, title),
  };
}
type Device = Awaited<ReturnType<typeof device>>;
/** The two devices meet: each takes in what the other holds, of the catalog and of every canon either has opened. */
const meet = async (a: Device, b: Device): Promise<void> => {
  const urls = new Set([a.face.url, ...a.held, ...b.held]);
  for (const url of urls) {
    const [atA, atB] = [await a.open(url), await b.open(url)];
    const docId = documentIdOfUrl(url) as DocumentId, [fromA, fromB] = [atA, atB].map((at) => automergeSave(at.doc() as never));
    await a.repo.import<LarDoc>(fromB!, { docId }); await b.repo.import<LarDoc>(fromA!, { docId });
  }
};
/** They meet, and each daemon joins the chains it then holds; what the two write meets again. */
const settle = async (a: Device, b: Device): Promise<void> => {
  await meet(a, b); await joinCanonChains(a.face); await joinCanonChains(b.face); await meet(a, b);
};
/** What both devices hold of one document once they meet: both histories, read as one. */
const met = async (a: Device, b: Device, url: string): Promise<LarDoc> => {
  const saves = await Promise.all([a, b].map(async (d) => automergeSave((await d.repo.find<LarDoc>(url as AutomergeUrl)).doc() as never)));
  return automergeLoad<LarDoc>(new Uint8Array(await new Blob(saves as never).arrayBuffer())) as LarDoc;
};

test("a wiki made from a folder's mark carries what the folder's word brings", async () => {
  const d = await device(), id = mintCircle("own").id;
  await d.init({ slug: id, word: "forge" });
  expect(recipeFromRecord(plainRecordOrNull(d.entry(recipeUri("catalog", id)) as never)!, id).floorPlugins).toEqual(carriedFromMaking("forge").floorPlugins);
});

describe("two devices of one face, apart", () => {
  test("each makes the garden: one entry names one document, and both pages stand in it", async () => {
    const [a, b] = [await device(), await device()];
    const [atA, atB] = [await a.init(), await b.init()];
    await a.write(atA, "from A"); await b.write(atB, "from B");
    const named = tiddlerText(ownEntry((await met(a, b, a.face.url)).tiddlers, GARDEN))!;
    expect([atA, atB]).toEqual([named, named]);
    expect(Object.keys((await met(a, b, named)).tiddlers).sort()).toEqual(["from A", "from B"]);
  });

  test("each rotates the garden: one successor, apart from the canon it follows", async () => {
    const [a, b] = [await device(), await device()];
    const first = await a.init(); await b.init();
    await a.write(first, "old page");
    const [atA, atB] = [await a.rotate(), await b.rotate()];
    expect(atB).toBe(atA);
    expect(atA).not.toBe(first);
    expect([await a.pages(atA), await a.pages(first)]).toEqual([[], ["old page"]]);
    expect(await a.rotate(), "a second rotation follows the first").not.toBe(atA);
  });

  test("each makes one bag, and each makes it again after it retired: one document both times, the second one fresh", async () => {
    const [a, b] = [await device(), await device()];
    const [atA, atB] = [await a.create(SATCHEL), await b.create(SATCHEL)];
    expect(atB).toBe(atA);
    for (const d of [a, b]) { await d.write(atA, "old page"); await d.drop(SATCHEL); }
    const again = [await a.create(SATCHEL), await b.create(SATCHEL)];
    expect(again[1]).toBe(again[0]);
    expect(again[0]).not.toBe(atA);
    expect(await a.pages(again[0]!)).toEqual([]);
  });

  test("one makes the wiki and the other the bag under its canon's title: one document", async () => {
    const [a, b] = [await device(), await device()];
    expect(await b.create(GARDEN)).toBe(await a.init());
  });
});

/** Every page a device reads in the garden once a recipe lays its canons: the standing document, and each earlier one its recipe names. */
const reads = async (d: Device): Promise<string[]> => {
  const stack = bagStackFromRec(plainRecordOrNull(d.entry(recipeUri("catalog", SLUG)))!).filter((bag) => bag === GARDEN || bag.startsWith(`${GARDEN}/canon/`));
  return (await Promise.all(stack.map((bag) => d.pages(tiddlerText(d.entry(bag))!)))).flat().sort();
};
/** Write the device's catalog enough that its side wins every tie there. */
const leads = async (d: Device): Promise<void> => { for (let i = 0; i < 40; i++) await d.face.change((doc) => { doc.tiddlers["tie"] = storedLarRecord("tie", { text: `${i}` }, "test"); }); };
/** Two devices holding one garden and one page of it; `ahead` wins every tie on the catalog. */
const shared = async (ahead: "a" | "b") => {
  const [a, b] = [await device(), await device()];
  const first = await a.init(); await b.init();
  await a.write(first, "first page"); await meet(a, b);
  await leads(ahead === "a" ? a : b);
  return { a, b, first };
};

describe("two devices of one face rotate unevenly, then meet", () => {
  for (const ahead of ["a", "b"] as const) {
    test(`one rotates twice and the other once, ${ahead} ahead: every page of every canon still reads on both`, async () => {
      const { a, b } = await shared(ahead);
      const second = await a.rotate(); await a.write(second, "second page of a");
      await a.write(await a.rotate(), "third page");
      await b.write(await b.rotate(), "second page of b");
      await settle(a, b);
      for (const d of [a, b]) expect(await reads(d)).toEqual(["first page", "second page of a", "second page of b", "third page"]);
    });

    test(`one rotates while the other writes on and adds a bag, ${ahead} ahead: every page still reads on both`, async () => {
      const { a, b, first } = await shared(ahead);
      await a.write(await a.rotate(), "second page");
      await b.write(first, "late first page"); await b.addBag(SATCHEL);
      await settle(a, b);
      for (const d of [a, b]) expect(await reads(d)).toEqual(["first page", "late first page", "second page"]);
    });
  }

  test("a chain that stands whole takes no write, and an earlier canon a person took out stays out through a meeting", async () => {
    const { a, b, first } = await shared("a");
    await a.rotate(); await a.write(await a.rotate(), "third page"); await b.rotate();
    await settle(a, b);
    const heads = getHeads(a.face.doc()!);
    await joinCanonChains(a.face);
    expect(getHeads(a.face.doc()!)).toEqual(heads);
    await b.removeBag(earlierCanonUri(GARDEN, first)); await a.rotate();
    await settle(a, b);
    for (const d of [a, b]) expect(await reads(d)).toEqual(["third page"]);
    await b.addBag(earlierCanonUri(GARDEN, first));
    await settle(a, b);
    for (const d of [a, b]) expect(await reads(d)).toEqual(["first page", "third page"]);
  });
});

/** Every page a person finds under a bag's name at a device: in the bag as it stands, or in a canon the catalog names as left behind. */
const found = async (d: Device, bag: string): Promise<Record<string, "stands" | "left">> => {
  const at: Record<string, "stands" | "left"> = {};
  for (const title of Object.keys(d.face.doc()!.tiddlers).filter((one) => one.startsWith(`${bag}/canon/`)).concat(d.entry(bag) ? bag : [])) {
    const store = new AutomergeDocStore(await d.repo.find<LarDoc>(tiddlerText(d.entry(title))! as AutomergeUrl), title);
    for (const page of await store.listVisible()) if (!page.includes("/ledger/")) at[page] = title === bag ? "stands" : "left";
  }
  return at;
};
const bothFind = async (a: Device, b: Device, bag: string, want: Record<string, "stands" | "left">): Promise<void> => {
  await settle(a, b);
  for (const d of [a, b]) expect(await found(d, bag)).toEqual(want);
};

describe.each(["a", "b"] as const)("one device retires or drops a bag the other goes on with, %s ahead: every page either wrote stays in reach on both", (ahead) => {
  const strangers = async () => { const [a, b] = [await device(), await device()]; await leads(ahead === "a" ? a : b); return { a, b }; };

  test("one retires the garden while the other writes a page: the page rests in the canon left behind", async () => {
    const { a, b, first } = await shared(ahead);
    await a.retire(); await b.write(first, "late page");
    await bothFind(a, b, GARDEN, { "first page": "left", "late page": "left" });
  });

  test("one retires the garden while the other rotates it: the garden stands on the fresh canon, and the earlier pages read beneath", async () => {
    const { a, b, first } = await shared(ahead);
    await a.retire(); await b.write(first, "late page"); await b.write(await b.rotate(), "page of b");
    await bothFind(a, b, GARDEN, { "first page": "left", "late page": "left", "page of b": "stands" });
    for (const d of [a, b]) expect(await reads(d)).toEqual(["first page", "late page", "page of b"]);
    const heads = getHeads(a.face.doc()!);
    await joinCanonChains(a.face);
    expect(getHeads(a.face.doc()!), "a garden that stands again takes no further write").toEqual(heads);
    await a.retire(); await settle(a, b);
    for (const d of [a, b]) expect(d.entry(GARDEN), "a retire that saw the rotation holds").toBeUndefined();
  });

  test("a retired garden stands again with what it carried, by late words or by the other's rotation", async () => {
    const carries = (d: Device) => recipeFromRecord(plainRecordOrNull(d.entry(recipeUri("catalog", SLUG)) as never)!, SLUG).laysShelves;
    const { a, b } = await shared(ahead), title = recipeUri("catalog", SLUG);
    const made = plainRecordOrNull(a.entry(title) as never)!;
    await landRecords(a.face, { [title]: storedLarRecord(title, { ...made.tiddler, "lays-shelves": "yes" } as Record<string, string>, "test") }); await settle(a, b);
    await a.retire(); await b.rotate(); await settle(a, b);
    expect([carries(a), carries(b)], "the rotation stands it").toEqual([true, true]);
    await a.retire(); await settle(a, b);
    for (const wiki of retiredWikis(a.face)) await standRetiredWiki(a.face, wiki);
    expect(carries(a), "late words stand it").toBe(true);
  });

  test("one retires the garden and makes it again, twice, while the other rotates it", async () => {
    const { a, b } = await shared(ahead);
    for (const page of ["second page of a", "third page of a"]) { await a.retire(); await a.write(await a.init(), page); }
    await b.write(await b.rotate(), "page of b");
    await bothFind(a, b, GARDEN, { "first page": "left", "second page of a": "left", "page of b": "left", "third page of a": "stands" });
  });

  test("one drops the garden's canon bag and makes it again, twice, while the other rotates it", async () => {
    const { a, b, first } = await shared(ahead);
    for (const page of ["second page of a", "third page of a"]) { await a.drop(GARDEN); await a.write(await a.create(GARDEN), page); }
    await b.write(first, "late page"); await b.write(await b.rotate(), "page of b");
    await bothFind(a, b, GARDEN, { "late page": "left", "page of b": "left", "third page of a": "stands" });
  });

  test("one makes and drops a satchel while the other makes it and writes", async () => {
    const { a, b } = await strangers();
    await a.create(SATCHEL); await a.drop(SATCHEL); await b.write(await b.create(SATCHEL), "page of b");
    await bothFind(a, b, SATCHEL, { "page of b": "stands" });
  });

  test("one makes, drops and makes again a satchel while the other makes it and writes", async () => {
    const { a, b } = await strangers();
    await a.create(SATCHEL); await a.drop(SATCHEL); await a.write(await a.create(SATCHEL), "page of a");
    await b.write(await b.create(SATCHEL), "page of b");
    await bothFind(a, b, SATCHEL, { "page of b": "left", "page of a": "stands" });
  });

  test("one makes, retires and makes again a garden while the other makes it and writes", async () => {
    const { a, b } = await strangers();
    await a.init(); await a.retire(); await a.write(await a.init(), "page of a");
    await b.write(await b.init(), "page of b");
    await bothFind(a, b, GARDEN, { "page of b": "left", "page of a": "stands" });
  });
});

describe("a canon left behind never comes back as a new one", () => {
  test("a garden retired and made again opens empty; the retired canon keeps its pages and its name", async () => {
    const d = await device(), seen: string[] = [];
    for (let round = 0; round < 3; round++) {
      const url = await d.init();
      expect(seen).not.toContain(url);
      expect(await d.pages(url)).toEqual([]);
      await d.write(url, `page ${round}`);
      await d.retire();
      expect(tiddlerText(d.entry(earlierCanonUri(GARDEN, url)))).toBe(url);
      seen.push(url);
    }
    expect(await d.pages(seen[0]!)).toEqual(["page 0"]);
  });

  test("a garden rotated, retired and made again steps past both canons", async () => {
    const d = await device(), first = await d.init(), second = await d.rotate();
    await d.retire();
    expect([first, second]).not.toContain(await d.init());
  });

  test("a bag made again under a wiki's title, then retired as a wiki and made once more, steps past both documents", async () => {
    const d = await device(), first = await d.init();
    await d.drop(GARDEN);
    const second = await d.create(GARDEN);
    await d.retire();
    expect([first, second]).not.toContain(await d.init());
  });
});

describe("what the computed address leaves alone", () => {
  test("a garden whose entry stands keeps the document that entry names", async () => {
    const d = await device(), old = await d.repo.create<LarDoc>(emptyLarDoc());
    await d.face.change((doc) => { doc.tiddlers[GARDEN] = storedLarRecord(GARDEN, { text: old.url }, "test"); });
    expect(await d.init()).toBe(old.url);
  });

  test("another face reaches another document, and a vessel with no face begins one at random", async () => {
    const [a, other, floorOne, floorTwo] = [await device(), await device(new Uint8Array(32).fill(9)), await device(NAME, false), await device(NAME, false)];
    expect(new Set([await a.init(), await other.init(), await floorOne.init(), await floorTwo.init()]).size).toBe(4);
  });

  test("a wiki the vessel's own floor holds rotates at random, in the place's store", async () => {
    const d = await device(), old = await d.init();
    await d.face.change((doc) => { doc.tiddlers[GARDEN] = storedLarRecord(GARDEN, { text: old, "face-reach": "vessel-only" }, "test"); });
    expect(await d.rotate()).not.toBe(canonDocUrl(wikiAddressKey(NAME, SLUG), old));
  });
});

describe("a face's book gives each wiki it makes an id", () => {
  const canonOf = (id: string) => canonDocUrl(wikiAddressKey(NAME, id));
  const opened = () => { const mine = nameThing({ ...mintCircle("own"), word: "mine", names: "circle" }); return new Map([[mine.title, mine]]); };
  const wikiIn = (shelf: Map<string, PageToSave>) => [...shelf.values()].find((page) => page["names"] === "wiki")!;
  const idOf = (page: PageToSave) => page.title.slice(page.title.lastIndexOf("/") + 1);

  test("a wiki runs under its id from its making, and its word rests in no title of the catalog", async () => {
    const shelf = opened(), one = await device(NAME, true, shelf), url = await one.init(), id = idOf(wikiIn(shelf));
    expect(url).toBe(canonOf(id)); expect(url).not.toBe(canonOf(SLUG));
    expect(Object.keys(one.face.doc()!.tiddlers).filter((title) => title.split("/").includes(SLUG)), "the catalog files it by its id alone").toEqual([]); expect(one.entry(wikiBagUri(id))).toBeDefined(); expect(one.entry(recipeUri("catalog", id))).toBeDefined();
  });
  test("a house founded over from the same book opens the same canon, though its catalog came up bare", async () => {
    const shelf = opened(), first = await (await device(NAME, true, shelf)).init();
    expect(await (await device(NAME, true, shelf)).init()).toBe(first); expect(shelf.size).toBe(2);
  });
  test("a word given up by a rename makes another wiki, and the renamed one keeps its canon", async () => {
    const shelf = opened(), first = await (await device(NAME, true, shelf)).init(), id = idOf(wikiIn(shelf));
    const turned = renameThing({ titles: () => shelf.keys(), page: (title) => shelf.get(title) }, id, "orchard")!; shelf.set(turned.title, turned);
    const second = await (await device(NAME, true, shelf)).init();
    expect(second).not.toBe(first); expect(first).toBe(canonOf(id));
  });
  test("a book that has not come makes nothing: no page, no canon, no entry", async () => {
    const shelf = new Map<string, PageToSave>(), one = await device(NAME, true, shelf);
    await expect(one.init()).rejects.toMatchObject({ reason: "not-here-yet" });
    expect([shelf.size, one.held.size, one.entry(GARDEN)]).toEqual([0, 0, undefined]);
  });
  test("a canon dropped and made again stands past the one it left, on the same id", async () => {
    const shelf = opened(), one = await device(NAME, true, shelf), first = await one.init(); await one.retire(idOf(wikiIn(shelf)));
    const second = await one.init(); expect(second).toBe(canonDocUrl(wikiAddressKey(NAME, idOf(wikiIn(shelf))), first)); expect(shelf.size).toBe(2);
  });
});

test("RED: a bag takes its id at its making, so two people's `tools` stand apart; the same word makes no second, and a preview names nothing", async () => {
  const open = () => { const mine = nameThing({ ...mintCircle("own"), word: "mine", names: "circle" }); return new Map([[mine.title, mine]]); };
  const TOOLS = bagUri("tools"), shelf = open(), mine = await device(NAME, true, shelf), theirs = await device(new Uint8Array(32).fill(0x6d), true, open());
  const made = async (one: Awaited<ReturnType<typeof device>>, more: object = {}) => await one.creates(TOOLS, more) as Record<string, unknown>;
  expect(await made(mine, { "dry-run": true })).toMatchObject({ bag: TOOLS }); expect(shelf.size, "a preview writes no page").toBe(1);
  const [first, other] = [await made(mine), await made(theirs)];
  expect(first).toMatchObject({ bag: expect.stringMatching(/\/bags\/id-[a-z2-7]{26}$/), called: "tools" }); expect(first["bag"]).not.toBe(other["bag"]);
  expect([mine.entry(TOOLS), mine.entry(first["bag"] as string) !== undefined]).toEqual([undefined, true]);
  expect(await made(mine), "the word leads to the bag it made").toMatchObject({ bag: first["bag"], docUrl: first["docUrl"], alreadyStood: true });
});
