/** A reader with no book of its own asks whoever holds one, a word at a time, and reads the answer as the holder's own door would. */
import { expect, test } from "vitest";
import { foldAddressParams, reachAsking, type AddressReach } from "../src/address-fold.js";
import { bookReader, ledBy, type BookReader, type LeadAsked, type Led } from "../src/book-reader.js";
import { nameThing, type PageToSave, type PlaceBook, type ThingKind } from "../src/place-book.js";
import { realmTag } from "../src/stands-in.js";
import { mintFace, mintThing } from "../src/thing-id.js";

const shelf = (...pages: PageToSave[]): PlaceBook => { const held = new Map(pages.map((page) => [page.title, page])); return { titles: () => held.keys(), page: (title) => held.get(title) }; };
const me = mintFace(), made = (word: string, names: ThingKind = "wiki", realm?: string) => { const one = mintThing(me.id); return { id: one.id, page: { ...nameThing({ ...one, word, names }), ...(realm ? { tags: realmTag(realm) } : {}) } as PageToSave }; };
const yard = made("yard", "realm"), notes = made("notes", "wiki", yard.id);
const mine = shelf(nameThing({ ...me, word: "engineer", names: "face" }), yard.page, notes.page, made("seeds").page, made("seeds").page, made("secret").page);
const mineHeld = bookReader({ mine, house: ["default", "herm"] });

const visits = { self: 0, lit: {}, dark: [] };
const fold = async (title: string, waits = false, holder: BookReader = mineHeld, facesNamed = true) => {
  const asked: LeadAsked[] = [], heard: Led[] = [];
  const ask = async (one: LeadAsked): Promise<Led> => { asked.push(one); const led = ledBy(waits ? bookReader({ mine: null, house: ["default", "herm"] }) : holder, one, waits); heard.push(led); return led; };
  const reach: AddressReach = { names: { ...bookReader({ mine: null, house: ["default", "herm"] }), ask }, ...(facesNamed ? { visits } : {}) };
  const hearing = await reachAsking(reach, (asking) => foldAddressParams({ title }, asking.names, asking));
  return { read: foldAddressParams({ title }, hearing.names, hearing), asked, heard, door: foldAddressParams({ title }, holder, { visits }) };
};

test("my own word leads where it leads at the terminal's door, and crosses alone", async () => {
  for (const title of ["lar://notes/ha.ka.ba/soup", "yard:lar://notes/ha.ka.ba/soup"]) {
    const { read, asked, heard, door } = await fold(title);
    expect(read, title).toEqual(door); expect(read.params, title).toMatchObject({ recipe: notes.id }); expect(asked, title).toHaveLength(1); expect(JSON.stringify(heard)).not.toContain("secret");
  }
});

test("two that share a word refuse by naming both, as the door does", async () => {
  const { read, door, heard } = await fold("lar://seeds/ha.ka.ba/soup");
  expect(read.refusal).toEqual(door.refusal); expect(read.refusal?.reason).toBe("address-word-shared"); expect(heard[0]?.several).toHaveLength(2);
});

test("a word nobody wears says so, and tells no other word of the book", async () => {
  const { read, heard } = await fold("lar://orchard/ha.ka.ba/soup");
  expect(read.refusal?.reason).toBe("address-out-of-reach"); expect(JSON.stringify([read, heard])).not.toMatch(/secret|notes|seeds/); expect(heard[0]).toEqual({ ids: [] });
});

test("a book still on its way never reads as a word nobody wears", async () => {
  const { read, heard } = await fold("lar://orchard/ha.ka.ba/soup", true);
  expect(heard[0]).toEqual({ ids: [], waits: true }); expect(read.refusal?.reason).toBe("address-not-here-yet");
  expect((await fold("lar://orchard/ha.ka.ba/soup", true, mineHeld, false)).read.refusal?.reason, "where nobody named the faces here either").toBe("address-not-here-yet");
});

test("the house's own wikis and a hostless title ask nothing", async () => {
  for (const title of ["lar://herm/ha.ka.ba/soup", "lar:///ha.ka.ba/soup", "Room 4"]) expect((await fold(title)).asked, title).toEqual([]);
});

test("a word beside its maker leads to what they handed over, and two sharers of one word each say who", async () => {
  const ben = mintFace(), cy = mintFace(), bens = mintThing(ben.id).id, cys = mintThing(cy.id).id;
  const handed = [{ slug: bens, maker: "1b1b1b1b", handle: "garden" }, { slug: cys, maker: "2c2c2c2c", handle: "garden" }];
  const realms = [{ owner: "ben", slug: "garden", space: bens, maker: true as const }, { owner: "cy", slug: "garden", space: cys, maker: true as const }];
  const both = bookReader({ mine, handed, house: ["default", "herm"], realms });
  const { read, door, asked } = await fold("lar://ben@garden/ha.ka.ba/soup", false, both);
  expect(read).toEqual(door); expect(read.params).toMatchObject({ recipe: bens }); expect(asked).toEqual([{ who: "ben", wiki: "garden" }]);
  const shared = await fold("lar://garden/ha.ka.ba/soup", false, both);
  expect(shared.read.refusal).toEqual(shared.door.refusal); expect(shared.read.refusal?.detail).toContain("(from ben)");
});
