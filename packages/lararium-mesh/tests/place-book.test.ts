/**
 * EVERY PLACE HOLDS A BOOK: a thing goes by its document's own id, a word rests on a page of the holder's book, and one walk reads them.
 * Canon: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beginLayer, joinLayer } from "../src/begin-layer.js";
import { freshDocUrl, layerDocUrl, wikiAddressKey } from "../src/layer-address.js";
import { idOfUrl, linksOf, livingLink, nameThing, NAMES_BOOK, readWord, renameThing, settleTwins, urlOfId, walk } from "../src/place-book.js";
import type { AutomergeUrl } from "@automerge/automerge-repo";
import { WIKI_WORD } from "../src/realm-prefix.js";
import { ownEntry } from "../src/stored-value.js";
import { storedLarRecord, storedValue } from "../src/stored-record.js";

const root = () => beginLayer(openRepo({ backend: new MemoryBackend() }));
/** One root on two devices: each writes apart, then both hear the other. */
const two = async () => { const phone = await root(), laptop = await root(); return { phone, laptop, meet: async () => { await joinLayer(phone, laptop); await joinLayer(laptop, phone); } }; };
type Root = Awaited<ReturnType<typeof root>>;
const make = async (r: Root, word: string, more: { url?: AutomergeUrl; room?: string } = {}) => { const url = more.url ?? freshDocUrl(); await nameThing(r, { word, url, ...(more.room ? { room: more.room } : {}) }); return idOfUrl(url); };
/** Fresh addresses, in the order their ids sort. */
const sorted = (n: number) => Array.from({ length: n }, () => freshDocUrl()).sort((a, b) => (idOfUrl(a) < idOfUrl(b) ? -1 : 1));
const ids = (r: Root, word: string) => readWord(linksOf(r.doc()), word).map((l) => l.id);

describe("a thing goes by its document's own id", () => {
  test("the id spells the document in small letters, reads back to it, and fits a wiki slot", () => {
    for (const url of sorted(300)) { const id = idOfUrl(url); expect(id).toMatch(WIKI_WORD); expect(id).toMatch(/^id-[a-z2-7]{52}$/); expect(urlOfId(id)).toBe(url); }
  });
  test("a word, a cut id and a stray letter name no document", () => {
    const id = idOfUrl(freshDocUrl()); for (const word of ["garden", "id-", id.slice(0, -1), `${id}a`, id.replace(/.$/, "1"), id.toUpperCase()]) expect(urlOfId(word)).toBeNull();
  });
});
describe("a word rests on the holder's page", () => {
  test("a rename moves the word alone: the id and its document stand", async () => {
    const r = await root(), id = await make(r, "garden"), before = urlOfId(id);
    await renameThing(r, id, "yard"); expect(ids(r, "garden")).toEqual([]); expect(ids(r, "yard")).toEqual([id]); expect(urlOfId(linksOf(r.doc())[0]!.id)).toBe(before);
  });
  test("the old word may go to another thing, which opens as itself", async () => {
    const r = await root(), a = await make(r, "garden"); await renameThing(r, a, "yard"); const b = await make(r, "garden");
    expect(ids(r, "garden")).toEqual([b]); expect(ids(r, "yard")).toEqual([a]);
  });
  test("a page that names a person opens nothing, and stands untouched beside the things", async () => {
    const r = await root(), title = `${NAMES_BOOK}0a1b2c3d4e5f`; await r.change((d) => { d.tiddlers[title] = storedLarRecord(title, { text: "Ben" }, "hand"); });
    const id = await make(r, "garden"); expect(linksOf(r.doc()).map((l) => l.id)).toEqual([id]); expect(ownEntry(r.doc()!.tiddlers, title)).toBeDefined();
  });
  test("two devices of one face reach one book from the private name alone, and another face reaches another", async () => {
    const at = (fill: number) => layerDocUrl(wikiAddressKey(new Uint8Array(32).fill(fill), "daemon"), "personal"), open = (fill: number) => beginLayer(openRepo({ backend: new MemoryBackend() }), at(fill));
    const phone = await open(7), laptop = await open(7), id = await make(phone, "garden"); expect(laptop.url).toBe(phone.url); expect((await open(8)).url).not.toBe(phone.url);
    await joinLayer(laptop, phone); expect(ids(laptop, "garden")).toEqual([id]);
  });
  test("a rename on one device and a tier set on another both stand once they meet", async () => {
    const { phone, laptop, meet } = await two(), id = await make(phone, "garden"); await meet();
    await renameThing(phone, id, "yard"); await laptop.change((d) => { (ownEntry(d.tiddlers, NAMES_BOOK + id) as unknown as { tiddler: Record<string, unknown> }).tiddler["face-reach"] = storedValue("vessel-only"); }); await meet();
    for (const r of [phone, laptop]) { expect(ids(r, "yard")).toEqual([id]); expect(linksOf(r.doc())[0]!.fields["face-reach"]).toBe("vessel-only"); }
  });
});
describe("two devices make one word apart", () => {
  test("both settle on the id that sorts first, whoever hears first, and the other leads to it", async () => {
    const { phone, laptop, meet } = await two(), a = await make(phone, "camp"), b = await make(laptop, "camp"); await meet();
    expect(ids(phone, "camp")).toHaveLength(2); const joins = await settleTwins(phone); await settleTwins(laptop); await meet();
    const [first, last] = [a, b].sort(); expect(joins).toEqual([{ into: first, from: last }]);
    for (const r of [phone, laptop]) { expect(ids(r, "camp")).toEqual([first]); expect(livingLink(linksOf(r.doc()), last!)?.id).toBe(first); expect(await settleTwins(r)).toEqual([]); }
  });
  test("a third making with a smaller id takes both, and every older id still leads there", async () => {
    const r = await root(), [low, mid, high] = sorted(3) as [AutomergeUrl, AutomergeUrl, AutomergeUrl];
    await make(r, "camp", { url: mid }); await make(r, "camp", { url: high }); await settleTwins(r); await make(r, "camp", { url: low }); await settleTwins(r);
    expect(ids(r, "camp")).toEqual([idOfUrl(low)]); for (const url of [mid, high]) expect(livingLink(linksOf(r.doc()), idOfUrl(url))?.id).toBe(idOfUrl(low));
  });
  test("a rename after the settling moves the one thing, and the twin follows it", async () => {
    const r = await root(), [low, high] = sorted(2) as [AutomergeUrl, AutomergeUrl], a = await make(r, "camp", { url: low }), b = await make(r, "camp", { url: high }); await settleTwins(r); await renameThing(r, a, "beach");
    expect(ids(r, "camp")).toEqual([]); expect(livingLink(linksOf(r.doc()), b)?.word).toBe("beach");
  });
  test("a thing renamed onto the word began as something else, so both stand and nothing joins", async () => {
    const { phone, laptop, meet } = await two(); await make(phone, "camp"); const other = await make(laptop, "songs"); await renameThing(laptop, other, "camp"); await meet();
    expect(await settleTwins(phone)).toEqual([]); expect(ids(phone, "camp")).toHaveLength(2);
  });
  test("a room shared with somebody stands apart from my own bag of the same word", async () => {
    const r = await root(); await make(r, "camp"); await make(r, "camp", { room: "with-ben" }); expect(await settleTwins(r)).toEqual([]); expect(ids(r, "camp")).toHaveLength(2);
  });
});
describe("one walk reads every book", () => {
  /** My book names a realm, the realm's book names a wiki; `held` says which documents rest here. */
  const world = async () => {
    const mine = await root(), realm = await root(), wiki = await root(), held = new Map([mine, realm, wiki].map((r) => [idOfUrl(r.url), r]));
    await make(mine, "garden", { url: realm.url }); await make(realm, "kitchen", { url: wiki.url });
    return { mine, realm, wiki, held, start: idOfUrl(mine.url), open: (id: string) => held.get(id)?.doc() ?? null };
  };
  test("a word hops from my book to the realm's book and lands on the wiki", async () => {
    const w = await world(); expect(walk(w.open, w.start, ["garden", "kitchen"])).toEqual({ at: idOfUrl(w.wiki.url) }); expect(walk(w.open, w.start, [])).toEqual({ at: w.start });
  });
  test("an id points by itself, whatever any book says", async () => {
    const w = await world(), id = idOfUrl(w.wiki.url); await make(w.mine, "shed", { url: w.realm.url }); expect(walk(w.open, w.start, [id])).toEqual({ at: id });
  });
  test("a word my book holds never answers for the place I asked", async () => {
    const w = await world(); await make(w.mine, "cellar"); expect(walk(w.open, w.start, ["garden", "cellar"])).toEqual({ stopped: "no-such-name", step: 1, ids: [] });
  });
  test("a book that has not come says so, and names the document to ask for", async () => {
    const w = await world(), realm = idOfUrl(w.realm.url); w.held.delete(realm); expect(walk(w.open, w.start, ["garden", "kitchen"])).toEqual({ stopped: "not-here-yet", step: 1, ids: [realm] });
  });
  test("two things under one word get named, and neither gets picked", async () => {
    const w = await world(), other = await make(w.realm, "kitchen", { room: "with-ben" });
    expect(walk(w.open, w.start, ["garden", "kitchen"])).toEqual({ stopped: "several", step: 1, ids: [other, idOfUrl(w.wiki.url)].sort() });
  });
});
