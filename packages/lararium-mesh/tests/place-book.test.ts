/**
 * EVERY PLACE HOLDS A BOOK: a thing's id outlives its documents, a word rests on a page of the holder's book, and one walk reads them.
 * Canon: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beginLayer, joinLayer } from "../src/begin-layer.js";
import { layerDocUrl, mintThingId, thingLayerUrl, wikiAddressKey } from "../src/layer-address.js";
import { linksOf, livingLink, nameThing, NAMES_BOOK, readWord, renameThing, settleTwins, spellsId, walk, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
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
const make = async (r: Root, word: string, more: { id?: string; room?: string; names?: ThingKind } = {}) => { const id = more.id ?? mintThingId(); await save(r, nameThing({ id, word, names: more.names ?? "wiki", ...(more.room ? { room: more.room } : {}) })); return id; };
const rename = async (r: Root, id: string, word: string) => save(r, renameThing(bookOf(r.doc()), id, word)!);
const settle = async (r: Root) => { const joins = settleTwins(bookOf(r.doc())); for (const { page } of joins) await save(r, page); return joins.map(({ into, from }) => ({ into, from })); };
/** Fresh ids, in the order they sort. */
const sorted = (n: number) => Array.from({ length: n }, () => mintThingId()).sort();
const ids = (r: Root, word: string) => readWord(links(r), "wiki", word).map((l) => l.id);

describe("a thing outlives its documents", () => {
  test("ids open on a mark, fit every slot, and never repeat", () => {
    const many = sorted(500); for (const id of many) { expect(id).toMatch(WIKI_WORD); expect(id).toMatch(OWNER_PETNAME); expect(spellsId(id)).toBe(true); } expect(new Set(many).size).toBe(500);
    for (const word of ["garden", "id-", "id-card", many[0]!.slice(0, -1), `${many[0]}a`, many[0]!.toUpperCase()]) expect(spellsId(word)).toBe(false);
  });
  test("a page poured into another founding keeps its id and word, holds no address, and leads to a fresh document", async () => {
    const before = await root(), id = await make(before, "garden"), page = links(before)[0]!.fields; expect(JSON.stringify(page)).not.toContain("automerge:");
    const after = await root(); await save(after, page as unknown as PageToSave); expect(ids(after, "garden")).toEqual([id]);
    const at = (fill: number) => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), id), "canon"); expect(at(1)).toBe(at(1)); expect(at(1)).not.toBe(at(2));
  });
});
describe("a thing somebody handed over", () => {
  const key = (fill: number) => new Uint8Array(32).fill(fill), camp = { id: mintThingId(), room: mintThingId() };
  test("both sides reach one layer by the room's key, and the reader's own key opens nothing of it", () => {
    const ben = thingLayerUrl((room) => (room === camp.room ? key(9) : key(1)), camp, "working"), mine = thingLayerUrl((room) => (room === camp.room ? key(9) : key(2)), camp, "working");
    expect(mine).toBe(ben); expect(mine).not.toBe(layerDocUrl(wikiAddressKey(key(2), camp.id), "working"));
  });
  test("its page poured back without its share says not here yet, and opens no empty layer of mine", async () => {
    const r = await root(); await make(r, "camp", camp); const link = links(r)[0]!, mineAlone = (room: string | undefined) => (room === undefined ? key(2) : null);
    expect(thingLayerUrl(mineAlone, link, "working")).toBeNull(); expect(thingLayerUrl(mineAlone, { id: link.id }, "working")).not.toBeNull();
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
    const r = await root(), title = `${NAMES_BOOK}0a1b2c3d4e5f`; await save(r, { title, text: "Ben" });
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
});
describe("two devices make one word apart", () => {
  test("both settle on the id that sorts first, whoever hears first, and the other leads to it", async () => {
    const { phone, laptop, meet } = await two(), a = await make(phone, "camp"), b = await make(laptop, "camp"); await meet();
    expect(ids(phone, "camp")).toHaveLength(2); const joins = await settle(phone); await settle(laptop); await meet();
    const [first, last] = [a, b].sort(); expect(joins).toEqual([{ into: first, from: last }]);
    for (const r of [phone, laptop]) { expect(ids(r, "camp")).toEqual([first]); expect(livingLink(links(r), last!)?.id).toBe(first); expect(await settle(r)).toEqual([]); }
  });
  test("a third making with a smaller id takes both, and every older id still leads there", async () => {
    const r = await root(), [low, mid, high] = sorted(3) as string[];
    await make(r, "camp", { id: mid! }); await make(r, "camp", { id: high! }); await settle(r); await make(r, "camp", { id: low! }); await settle(r);
    expect(ids(r, "camp")).toEqual([low]); for (const id of [mid!, high!]) expect(livingLink(links(r), id)?.id).toBe(low);
  });
  test("a rename after the settling moves the one thing, and the twin follows it", async () => {
    const r = await root(), [low, high] = sorted(2) as string[], a = await make(r, "camp", { id: low! }), b = await make(r, "camp", { id: high! }); await settle(r); await rename(r, a, "beach");
    expect(ids(r, "camp")).toEqual([]); expect(livingLink(links(r), b)?.word).toBe("beach");
  });
  test("a thing renamed onto the word began as something else, so both stand and nothing joins", async () => {
    const { phone, laptop, meet } = await two(); await make(phone, "camp"); const other = await make(laptop, "songs"); await rename(laptop, other, "camp"); await meet();
    expect(await settle(phone)).toEqual([]); expect(ids(phone, "camp")).toHaveLength(2);
  });
  test("a room shared with somebody stands apart from my own bag of the same word", async () => {
    const r = await root(); await make(r, "camp"); await make(r, "camp", { room: "with-ben" }); expect(await settle(r)).toEqual([]); expect(ids(r, "camp")).toHaveLength(2);
  });
});
describe("one walk reads every book", () => {
  /** My book names a realm, the realm's book names a wiki; `held` says which books rest here, by the last id of a route. */
  const world = async () => {
    const mine = await root(), realm = await root(), start = mintThingId(), garden = await make(mine, "garden", { names: "realm" }), kitchen = await make(realm, "kitchen");
    const held = new Map([[start, mine], [garden, realm]]);
    return { mine, realm, start, garden, kitchen, held, go: (realmWord: string, wikiWord: string) => walk((route) => { const r = held.get(route.at(-1)!); return r ? bookOf(r.doc()) : null; }, start, [{ names: "realm", word: realmWord }, { names: "wiki", word: wikiWord }]) };
  };
  test("a word hops from my book to the realm's book, and the route tells whose circle the wiki stands in", async () => {
    const w = await world(); expect(w.go("garden", "kitchen")).toEqual({ route: [w.start, w.garden, w.kitchen] });
  });
  test("a realm and its starting place share a word, and each step finds its own kind", async () => {
    const w = await world(); await make(w.mine, "garden"); const place = await make(w.realm, "garden"); expect(w.go("garden", "garden")).toEqual({ route: [w.start, w.garden, place] });
  });
  test("an id points by itself, and an id that joined another leads there", async () => {
    const w = await world(), [low, high] = sorted(2) as string[]; expect(w.go(w.garden, w.kitchen)).toEqual({ route: [w.start, w.garden, w.kitchen] });
    await make(w.realm, "camp", { id: high! }); await make(w.realm, "camp", { id: low! }); await settle(w.realm); expect(w.go("garden", high!)).toEqual({ route: [w.start, w.garden, low] });
  });
  test("a word my book holds never answers for the place I asked", async () => {
    const w = await world(); await make(w.mine, "cellar"); expect(w.go("garden", "cellar")).toEqual({ stopped: "no-such-name", step: 1, route: [w.start, w.garden], ids: [] });
  });
  test("a book that has not come says so, and names the place to ask for", async () => {
    const w = await world(); w.held.delete(w.garden); expect(w.go("garden", "kitchen")).toEqual({ stopped: "not-here-yet", step: 1, route: [w.start, w.garden], ids: [] });
  });
  test("two things under one word get named, and neither gets picked", async () => {
    const w = await world(), other = await make(w.realm, "kitchen", { room: "with-ben" }); expect(w.go("garden", "kitchen")).toEqual({ stopped: "several", step: 1, route: [w.start, w.garden], ids: [other, w.kitchen].sort() });
  });
});
