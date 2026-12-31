/**
 * THE HOLDER NAMES THE THING: a thing's id holds no word, and each word rests on a page of the holder's own names book.
 * Canon: lar:///ha.ka.ba/lararium/mesh/holder-links
 */
import { describe, expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { beginLayer, joinLayer } from "../src/begin-layer.js";
import { freshDocUrl, layerDocUrl, wikiAddressKey } from "../src/layer-address.js";
import { linksOf, livingLink, mintThingId, nameThing, NAMES_BOOK, readWord, renameThing, settleTwins } from "../src/holder-links.js";
import { WIKI_WORD } from "../src/realm-prefix.js";
import { ownEntry } from "../src/stored-value.js";
import { storedLarRecord, storedValue } from "../src/stored-record.js";

const root = () => beginLayer(openRepo({ backend: new MemoryBackend() }));
/** One root on two devices: each writes apart, then both hear the other. */
const two = async () => { const phone = await root(), laptop = await root(); return { phone, laptop, meet: async () => { await joinLayer(phone, laptop); await joinLayer(laptop, phone); } }; };
type Root = Awaited<ReturnType<typeof root>>;
const make = async (r: Root, word: string, more: { id?: string; room?: string } = {}) => { const id = more.id ?? mintThingId(); await nameThing(r, { id, word, url: freshDocUrl(), ...(more.room ? { room: more.room } : {}) }); return id; };
const ids = (r: Root, word: string) => readWord(linksOf(r.doc()), word).map((l) => l.id);

describe("an id holds no word", () => {
  test("ids read as one word every slot takes, open on a letter, and never repeat", () => {
    const many = Array.from({ length: 500 }, () => mintThingId());
    for (const id of many) { expect(id).toMatch(WIKI_WORD); expect(id).toMatch(/^[a-z][a-z2-7]{25}$/); } expect(new Set(many).size).toBe(500);
  });
});
describe("a word rests on the holder's page", () => {
  test("a rename moves the word alone: the id and its document stand", async () => {
    const r = await root(), id = await make(r, "garden"), before = linksOf(r.doc())[0]!.url;
    await renameThing(r, id, "yard"); expect(ids(r, "garden")).toEqual([]); expect(ids(r, "yard")).toEqual([id]); expect(linksOf(r.doc())[0]!.url).toBe(before);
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
    const r = await root(); await make(r, "camp", { id: "m".repeat(26) }); await make(r, "camp", { id: "p".repeat(26) }); await settleTwins(r); await make(r, "camp", { id: "c".repeat(26) }); await settleTwins(r);
    expect(ids(r, "camp")).toEqual(["c".repeat(26)]); for (const c of "mp") expect(livingLink(linksOf(r.doc()), c.repeat(26))?.id).toBe("c".repeat(26));
  });
  test("a rename after the settling moves the one thing, and the twin follows it", async () => {
    const r = await root(), a = await make(r, "camp", { id: "a".repeat(26) }), b = await make(r, "camp", { id: "b".repeat(26) }); await settleTwins(r); await renameThing(r, a, "beach");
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
