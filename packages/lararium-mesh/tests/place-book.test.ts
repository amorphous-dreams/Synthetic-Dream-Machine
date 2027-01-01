/**
 * EVERY PLACE HOLDS A BOOK: a thing's id outlives its documents, a word rests on a page of the holder's book, and one walk reads them.
 * Canon: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beginLayer, joinLayer } from "../src/begin-layer.js";
import { layerDocUrl, thingLayer, wikiAddressKey } from "../src/layer-address.js";
import { mintFinder, mintThing, ownFace, thingId, pageShut } from "../src/thing-id.js";
import { comeBook, linksOf, LISTED_BOOK, listThing, livingLink, nameThing, NAMES_BOOK, readWord, renameThing, spellsId, walk, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
import { gatheredThing, settleTwins } from "../src/gather-twins.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { OWNER_PETNAME, WIKI_WORD } from "../src/realm-prefix.js";
import { ownEntry, plainRecordOrNull } from "../src/stored-value.js";

const root = () => beginLayer(openRepo({ backend: new MemoryBackend() }));
/** One root on two devices: each writes apart, then both hear the other. */
const two = async () => { const phone = await root(), laptop = await root(); return { phone, laptop, meet: async () => { await joinLayer(phone, laptop); await joinLayer(laptop, phone); } }; };
type Root = Awaited<ReturnType<typeof root>>;
/** Save a page by the store's own road, as the wiki that holds the book does; `base` names the reading it left. */
const save = async (r: Root, page: PageToSave) => { const store = new AutomergeDocStore(r); await store.put({ tiddler: page as never, meta: { authority: "hand" } } as never, { kind: "local" } as never); };
const bookOf = (doc: LarDoc | undefined): PlaceBook => ({ titles: () => Object.keys((doc ?? emptyLarDoc()).tiddlers), page: (title) => plainRecordOrNull(ownEntry(doc?.tiddlers, title))?.tiddler });
const links = (r: Root) => linksOf(bookOf(r.doc()));
type Thing = ReturnType<typeof mintThing>;
/** This holder's own face, and a realm shared with Ben. */
const home = mintFinder("face").id, bens = mintFinder("realm").id;
const make = async (r: Root, word: string, more: { thing?: Thing; foundBy?: string; names?: ThingKind } = {}) => { const thing = more.thing ?? mintThing(more.foundBy ?? home); await save(r, nameThing({ ...thing, word, names: more.names ?? "wiki" })); return thing.id; };
const rename = async (r: Root, id: string, word: string) => save(r, renameThing(bookOf(r.doc()), id, word)!);
const settle = async (r: Root) => { const got = settleTwins(bookOf(r.doc()), (finder) => finder === home); for (const { pages } of got) for (const page of pages) await save(r, page); return got.map(({ into, from }) => ({ into, from })); };
/** Fresh things, in the order their ids sort. */
const sorted = (n: number) => Array.from({ length: n }, () => mintThing(home)).sort((a, b) => (a.id < b.id ? -1 : 1));
const ids = (r: Root, word: string) => readWord(links(r), "wiki", word).map((l) => l.id);

describe("a thing outlives its documents", () => {
  test("ids open on a mark, fit every slot, and never repeat", () => {
    const many = sorted(500).map((t) => t.id); for (const id of many) { expect(id).toMatch(WIKI_WORD); expect(id).toMatch(OWNER_PETNAME); expect(spellsId(id)).toBe(true); } expect(new Set(many).size).toBe(500);
    for (const word of ["garden", "id-", "id-card", many[0]!.slice(0, -1), `${many[0]}a`, many[0]!.toUpperCase()]) expect(spellsId(word)).toBe(false);
  });
  test("a page poured into another founding keeps its id and word, holds no address, and leads to a fresh document", async () => {
    const before = await root(), id = await make(before, "garden"), page = links(before)[0]!.fields; expect(JSON.stringify(page)).not.toContain("automerge:");
    const after = await root(); await save(after, page as unknown as PageToSave); expect(ids(after, "garden")).toEqual([id]);
    const at = (fill: number) => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), id), "canon"); expect(at(1)).toBe(at(1)); expect(at(1)).not.toBe(at(2));
  });
});
describe("a book that has not come says so", () => {
  test("a device that just joined waits for its book, and hears no miss from a blank one", async () => {
    const { phone, laptop, meet } = await two(), face = mintFinder("face"), garden = mintThing(face.id);
    const asks = (r: Root, word: string) => walk(([, ...on]) => on.length ? null : comeBook(bookOf(r.doc()), ownFace), garden.id, [{ names: "wiki", word }]);
    await save(phone, nameThing({ ...face, word: "mine", names: "face" })); await save(phone, nameThing({ ...garden, word: "garden", names: "wiki" }));
    expect(walk(() => bookOf(laptop.doc()), garden.id, [{ names: "wiki", word: "garden" }]), "CONTROL: read bare, a blank book misses").toMatchObject({ stopped: "no-such-name" });
    expect(asks(laptop, "garden"), "the joined device waits").toMatchObject({ stopped: "not-here-yet" });
    await save(laptop, nameThing({ ...mintThing(bens), word: "camp", names: "wiki" })); await save(laptop, nameThing({ ...mintFinder("realm"), word: "Ben and me", names: "realm" }));
    expect(asks(laptop, "garden"), "a thing and a realm shared here first bring no book of its own").toMatchObject({ stopped: "not-here-yet" });
    await meet();
    expect(asks(laptop, "garden"), "the book came").toMatchObject({ route: [garden.id, garden.id] });
    expect(asks(laptop, "shed"), "and a miss reads as a miss").toMatchObject({ stopped: "no-such-name" });
    expect(comeBook(null, ownFace)).toBeNull();
  });
});
describe("nothing opens unsaid", () => {
  const key = (fill: number) => new Uint8Array(32).fill(fill), caras = mintFinder("realm").id, bensHome = mintFinder("face").id;
  const holds = (keys: Record<string, number>) => (finder: string) => (keys[finder] === undefined ? null : key(keys[finder])), me = holds({ [home]: 1, [bens]: 9, [caras]: 8 }), ben = holds({ [bensHome]: 2, [bens]: 9 });
  const camp = mintThing(bens), mine = mintThing(home), opens = (page: Parameters<typeof thingLayer>[1], reader = me) => thingLayer(reader, page, "working"), later = { shut: "not-here-yet" }, torn = { shut: "page-disagrees" };
  test("both sides reach one layer by their realm's key", () => { expect(opens(camp)).toEqual({ url: layerDocUrl(wikiAddressKey(key(9), camp.id), "working") }); expect(opens(camp, ben)).toEqual(opens(camp)); });
  test("a page of mine says not here yet to Ben, as does a realm whose key has not come and an id no page here names", () => {
    expect(opens(mine)).toHaveProperty("url"); expect(opens(mine, ben)).toEqual(later); expect(opens(camp, holds({ [home]: 1 }))).toEqual(later); expect(opens(null)).toEqual(later);
  });
  test("a turned address secret would move the thing, so a leaving turns the lock on the words and never this", () => {
    expect(opens(camp, holds({ [bens]: 9 }))).toEqual(opens(camp)); expect(opens(camp, holds({ [bens]: 7 }))).not.toEqual(opens(camp));
  });
  test("a page that gives another id back opens nothing: finder gone, finder turned, seed turned, seed gone", () => {
    const { foundBy: _circle, ...bare } = camp; for (const page of [bare, { ...camp, foundBy: caras }, { ...mine, foundBy: caras }, { ...camp, foundBy: home }, { ...camp, seed: mine.seed }, { id: camp.id, foundBy: bens }]) expect(opens(page)).toEqual(torn);
  });
  test("shared books list an id, a kind and a word, so two of them read together match no maker", async () => {
    const household = await root(), club = await root(), private_ = await root(); await make(private_, "my camp", { thing: mine });
    const shed = mintThing(home); await save(household, listThing({ ...mine, names: "wiki", word: "camp" })); await save(club, listThing({ ...shed, names: "wiki", word: "shed" }));
    for (const r of [household, club]) expect(Object.keys(links(r)[0]!.fields).sort()).toEqual(["caption", "names", "title"]);
    for (const told of [home, mine.seed, "my camp"]) expect(JSON.stringify(household.doc())).not.toContain(told);
    const id = ids(household, "camp")[0]!; expect(opens(livingLink(links(private_), id))).toEqual(opens(mine)); expect(opens(links(household)[0]!)).toEqual(later); expect(opens(livingLink(links(await root()), id), ben)).toEqual(later);
  });
  test("what a share brings rests beside a private page's fields, through a rename and on every device", async () => {
    const { phone, laptop, meet } = await two(), store = new AutomergeDocStore(phone), page = nameThing({ ...camp, names: "wiki", word: "camp" }), marks = (r: Root) => plainRecordOrNull(ownEntry(r.doc()!.tiddlers, page.title))?.meta as Record<string, unknown> | undefined;
    await store.put({ tiddler: page as never, meta: { authority: "hand", shareLocks: "one two" } } as never, { kind: "local" } as never); await meet();
    await rename(laptop, camp.id, "beach"); await meet(); for (const r of [phone, laptop]) { expect(marks(r)?.["shareLocks"]).toBe("one two"); expect(links(r)[0]).toMatchObject({ word: "beach" }); expect(links(r)[0]!.fields).not.toHaveProperty("shareLocks"); }
  });
  test("a rename in a shared book adds nothing to its page", async () => {
    const r = await root(); await save(r, listThing({ ...mine, names: "wiki", word: "camp" })); await rename(r, mine.id, "beach"); expect(links(r)[0]!.fields).toEqual({ title: `${LISTED_BOOK}${mine.id}`, names: "wiki", caption: "beach" });
  });
  test("a list others read names no circle and no face, whoever wrote one there; my own book holds both", async () => {
    const r = await root(), id = (n: string) => `id-${n.repeat(26)}`;
    for (const names of ["circle", "face"]) for (const shelf of [LISTED_BOOK, NAMES_BOOK]) await save(r, { title: shelf + id(names === "circle" ? "a" : "b") , names, caption: "close friends" } as never);
    expect(links(r).map((link) => link.title.startsWith(NAMES_BOOK))).toEqual([true, true]);
    const shared = await root(); await save(shared, { title: LISTED_BOOK + id("a"), names: "circle", caption: "close friends" } as never); expect(links(shared)).toEqual([]);
  });
  test("a wiki moved from one realm's book to another keeps its page, its id and its layers", async () => {
    const household = await root(), cabin = await root(), id = await make(household, "kitchen", { foundBy: bens }), [there] = links(household); await save(cabin, there!.fields as unknown as PageToSave);
    const [here] = links(cabin); expect(here!.id).toBe(id); expect(opens(here!)).toHaveProperty("url"); expect(opens(here!)).toEqual(opens(there!));
  });
  test("a finder's page says which sort it began as, and no edit turns a realm into my own face", async () => {
    const r = await root(), own = mintFinder("face"), shared = mintFinder("realm"); await make(r, "mine", { thing: own, names: "face" }); await make(r, "with Ben", { thing: shared, names: "realm" });
    expect(links(r).filter(ownFace).map((l) => l.id)).toEqual([own.id]); expect(ownFace({ ...shared, foundBy: "face" } as Parameters<typeof ownFace>[0])).toBe(false);
  });
  test("a book keeps the seed and the finder through a rename, so the page still vouches for its id", async () => {
    const r = await root(), id = await make(r, "camp", { thing: camp }); await rename(r, id, "beach"); const [link] = links(r); expect(thingId(link!.seed!, link!.foundBy!)).toBe(id); expect(opens(link!)).toEqual(opens(camp));
  });
});
describe("a word rests on the holder's page", () => {
  test("a rename moves the word alone: the id stands", async () => {
    const r = await root(), id = await make(r, "garden"), page = Object.keys(r.doc()!.tiddlers);
    await rename(r, id, "yard"); expect(ids(r, "garden")).toEqual([]); expect(ids(r, "yard")).toEqual([id]); expect(Object.keys(r.doc()!.tiddlers)).toEqual(page);
  });
  test("the old word may go to another thing, which opens as itself", async () => {
    const r = await root(), a = await make(r, "garden"); await rename(r, a, "yard"); const b = await make(r, "garden");
    expect(ids(r, "garden")).toEqual([b]); expect(ids(r, "yard")).toEqual([a]);
  });
  test("a page that names a person opens nothing, and stands untouched beside the things", async () => {
    const r = await root(), title = `${NAMES_BOOK}0a1b2c3d4e5f`; await save(r, { title, caption: "Ben" });
    const id = await make(r, "garden"); expect(links(r).map((l) => l.id)).toEqual([id]); expect(ownEntry(r.doc()!.tiddlers, title)).toBeDefined();
  });
  test("two devices of one face reach one book from the private name alone, and another face reaches another", async () => {
    const at = (fill: number) => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), "daemon"), "personal"), open = (fill: number) => beginLayer(openRepo({ backend: new MemoryBackend() }), at(fill));
    const phone = await open(7), laptop = await open(7), id = await make(phone, "garden"); expect(laptop.url).toBe(phone.url); expect((await open(8)).url).not.toBe(phone.url);
    await joinLayer(laptop, phone); expect(ids(laptop, "garden")).toEqual([id]);
  });
  test("a rename on one device and a tier set on another both stand once they meet", async () => {
    const { phone, laptop, meet } = await two(), id = await make(phone, "garden"); await meet();
    await rename(phone, id, "yard"); await save(laptop, { ...links(laptop)[0]!.fields, "face-reach": "vessel-only" } as unknown as PageToSave); await meet();
    for (const r of [phone, laptop]) { expect(ids(r, "yard")).toEqual([id]); expect(links(r)[0]!.fields["face-reach"]).toBe("vessel-only"); }
  });
  test("two words given one thing apart: every device shows the same whole word, and the store holds the other for a person", async () => {
    for (const list of [nameThing, listThing]) {
      const { phone, laptop, meet } = await two(), thing = mintThing(home); await save(phone, list({ ...thing, word: "camp", names: "wiki" })); await meet();
      await rename(phone, thing.id, "beach"); await rename(laptop, thing.id, "shore"); await meet();
      const [link] = links(phone), other = link!.word === "beach" ? "shore" : "beach"; expect(["beach", "shore"]).toContain(link!.word); expect(links(laptop)[0]!.word).toBe(link!.word);
      for (const r of [phone, laptop]) {
        expect(new AutomergeDocStore(r).parallelDrafts(link!.title).map((draft) => draft.tiddler["caption"]).sort()).toEqual(["beach", "shore"]);
        expect(ids(r, other), "the word that rests beneath answers nobody").toEqual([]); expect(links(r)).toHaveLength(1);
      }
      await rename(phone, thing.id, other); await meet(); for (const r of [phone, laptop]) { expect(ids(r, other)).toEqual([thing.id]); expect(new AutomergeDocStore(r).parallelDrafts(link!.title)).toEqual([]); }
    }
  });
});
describe("two devices make one word apart", () => {
  test("both gather into one third thing whoever hears first, and each first id leads to it", async () => {
    const { phone, laptop, meet } = await two(), a = await make(phone, "camp"), b = await make(laptop, "camp"); await meet();
    expect(ids(phone, "camp")).toHaveLength(2); const got = await settle(phone); expect(await settle(laptop)).toEqual(got); await meet();
    const third = gatheredThing([b, a], home).id; expect(got).toEqual([{ into: third, from: [a, b].sort() }]); expect([a, b]).not.toContain(third);
    for (const r of [phone, laptop]) { expect(ids(r, "camp")).toEqual([third]); for (const id of [a, b]) expect(livingLink(links(r), id)?.id).toBe(third); expect(await settle(r)).toEqual([]); expect(pageShut(links(r).find((l) => l.id === third)!)).toBeNull(); }
  });
  test("a third making joins the gathering, and every older id still leads there", async () => {
    const r = await root(), [low, mid, high] = sorted(3) as [Thing, Thing, Thing];
    await make(r, "camp", { thing: mid }); await make(r, "camp", { thing: high }); await settle(r); await make(r, "camp", { thing: low }); await settle(r);
    const [one] = ids(r, "camp"); expect(ids(r, "camp")).toHaveLength(1); for (const { id } of [low, mid, high]) expect(livingLink(links(r), id)?.id).toBe(one);
  });
  test("a rename after the settling moves the one thing, and both twins follow it", async () => {
    const r = await root(), [low, high] = sorted(2) as [Thing, Thing, Thing], a = await make(r, "camp", { thing: low }), b = await make(r, "camp", { thing: high }), [got] = await settle(r); await rename(r, got!.into, "beach");
    expect(ids(r, "camp")).toEqual([]); for (const id of [a, b]) expect(livingLink(links(r), id)?.word).toBe("beach");
  });
  test("a thing renamed onto the word began as something else, so both stand and nothing joins", async () => {
    const { phone, laptop, meet } = await two(); await make(phone, "camp"); const other = await make(laptop, "songs"); await rename(laptop, other, "camp"); await meet();
    expect(await settle(phone)).toEqual([]); expect(ids(phone, "camp")).toHaveLength(2);
  });
  test("two things that traded one word by hand never join, even once both wear it", async () => {
    const r = await root(), a = await make(r, "camp"); await rename(r, a, "old-camp"); const b = await make(r, "camp"); await rename(r, b, "new-camp"); await rename(r, a, "camp"); await rename(r, b, "camp");
    expect(ids(r, "camp")).toEqual([a, b].sort()); expect(await settle(r)).toEqual([]);
  });
  test("a word answers whatever its capitals, and two makings that differ by one still tell of one wish", async () => {
    const r = await root(); await make(r, "Camp"); await make(r, "camp"); expect(ids(r, "CAMP")).toHaveLength(2); expect(await settle(r)).toHaveLength(1); expect(ids(r, "camp")).toHaveLength(1);
  });
  test("a join leads to any id the book holds; one it lacks, or a ring, hides nothing", async () => {
    const r = await root(), [low, mid, high] = sorted(3) as [Thing, Thing, Thing]; await make(r, "camp", { thing: low }); await make(r, "beach", { thing: high });
    const lead = async (from: Thing, to: Thing) => save(r, { ...links(r).find((l) => l.id === from.id)!.fields, "joined-to": to.id } as unknown as PageToSave);
    await lead(low, mid); expect(ids(r, "camp")).toEqual([low.id]);
    await lead(low, high); expect(ids(r, "camp")).toEqual([]); expect(livingLink(links(r), low.id)?.id).toBe(high.id);
    await lead(high, low); for (const { id } of [low, high]) expect(livingLink(links(r), id)?.id).toBe(low.id); expect(ids(r, "camp")).toEqual([low.id]);
  });
  test("two devices that each began my face's book apart still settle one word made in both", async () => {
    const r = await root(), other = mintFinder("face").id; await make(r, "camp"); await make(r, "camp", { foundBy: other }); expect(await settle(r)).toEqual([]); expect(settleTwins(bookOf(r.doc()), (finder) => finder === home || finder === other)).toHaveLength(1);
  });
  test("a thing shared with somebody stands apart from my own bag of the same word", async () => {
    const r = await root(); await make(r, "camp"); await make(r, "camp", { foundBy: bens }); expect(await settle(r)).toEqual([]); expect(ids(r, "camp")).toHaveLength(2);
  });
});
describe("one word, however a keyboard writes its accents", () => {
  const composed = "k\u012bn\u0101", apart = composed.normalize("NFD");
  test("either writing finds the one wiki, and CONTROL: the bare letters find none", async () => {
    const r = await root(), id = await make(r, composed); expect(composed).not.toBe(apart);
    for (const typed of [composed, apart, ` ${apart.toUpperCase()} `]) expect(ids(r, typed)).toEqual([id]);
    expect(ids(r, "kina")).toEqual([]);
  });
  test("two devices that made it in the two writings gather them as one", async () => {
    const r = await root(); await make(r, composed); await make(r, apart); expect(await settle(r)).toHaveLength(1); expect(ids(r, composed)).toHaveLength(1);
  });
});
describe("one walk reads every book", () => {
  /** My book names a realm, the realm's book names a wiki; `held` says which books rest here, by the last id of a route. */
  const world = async () => {
    const mine = await root(), realm = await root(), start = mintThing(home).id, garden = await make(mine, "garden", { names: "realm" }), kitchen = await make(realm, "kitchen");
    const held = new Map([[start, mine], [garden, realm]]);
    return { mine, realm, start, garden, kitchen, held, go: (realmWord: string, wikiWord: string) => walk((route) => { const r = held.get(route.at(-1)!); return r ? bookOf(r.doc()) : null; }, start, [{ names: "realm", word: realmWord }, { names: "wiki", word: wikiWord }]) };
  };
  test("a word hops from my book to the realm's book, and the route names every book on the way", async () => {
    const w = await world(); expect(w.go("garden", "kitchen")).toEqual({ route: [w.start, w.garden, w.kitchen] });
  });
  test("a realm and its starting place share a word, and each step finds its own kind", async () => {
    const w = await world(); await make(w.mine, "garden"); const place = await make(w.realm, "garden"); expect(w.go("garden", "garden")).toEqual({ route: [w.start, w.garden, place] });
  });
  test("a realm has its home wiki under one id, so one page answers both asks; a wiki that only rests somewhere answers for no realm", async () => {
    const r = await root(), garden = await make(r, "garden", { names: "realm" }), shed = await make(r, "shed"), links = () => linksOf(bookOf(r.doc()));
    const asked = (word: string) => (["realm", "wiki", "bag"] as const).map((kind) => readWord(links(), kind, word).map(({ id }) => id));
    expect([asked("garden"), asked("shed")]).toEqual([[[garden], [garden], []], [[], [shed], []]]);
    await rename(r, garden, "orchard"); expect([asked("orchard"), asked("garden")]).toEqual([[[garden], [garden], []], [[], [], []]]);
  });
  test("an id points by itself, and an id that joined another leads there", async () => {
    const w = await world(), [low, high] = sorted(2) as [Thing, Thing, Thing]; expect(w.go(w.garden, w.kitchen)).toEqual({ route: [w.start, w.garden, w.kitchen] });
    await make(w.realm, "camp", { thing: high }); await make(w.realm, "camp", { thing: low }); const [got] = await settle(w.realm); for (const { id } of [low, high]) expect(w.go("garden", id)).toEqual({ route: [w.start, w.garden, got!.into] });
  });
  test("a word my book holds never answers for the place I asked", async () => {
    const w = await world(); await make(w.mine, "cellar"); expect(w.go("garden", "cellar")).toEqual({ stopped: "no-such-name", step: 1, route: [w.start, w.garden], ids: [] });
  });
  test("a page the book holds and cannot read gets named, so nobody hears that no such name stands", async () => {
    const w = await world(), place = await make(w.realm, "camp"), go = (word: string) => w.go("garden", word);
    for (const torn of [{ names: "wiki" }, { names: "tent", caption: "pond" }, { caption: "pond" }]) {
      const id = mintThing(home).id; await save(w.realm, { title: "$:/lares/names/" + id, ...torn } as never);
      expect(go("pond")).toMatchObject({ stopped: "unread-page", step: 1, ids: [id] });
      await save(w.realm, { title: "$:/lares/names/" + id, names: "wiki", caption: "mended" } as never); expect(go("pond")).toMatchObject({ stopped: "no-such-name" });
      await save(w.realm, { title: "$:/lares/names/" + id, names: "wiki", caption: "old" } as never);
    }
    await save(w.realm, { title: "$:/lares/names/" + mintThing(home).id } as never); expect(go("camp"), "a word the book reads still opens").toMatchObject({ route: [w.start, w.garden, place] });
  });
  test("a book that has not come says so, and names the place to ask for", async () => {
    const w = await world(); w.held.delete(w.garden); expect(w.go("garden", "kitchen")).toEqual({ stopped: "not-here-yet", step: 1, route: [w.start, w.garden], ids: [] });
  });
  test("two things under one word get named, and neither gets picked", async () => {
    const w = await world(), other = await make(w.realm, "kitchen", { foundBy: bens }); expect(w.go("garden", "kitchen")).toEqual({ stopped: "several", step: 1, route: [w.start, w.garden], ids: [other, w.kitchen].sort() });
  });
});
