/** One table of cases for the three slots of an address: blank, id, handle, pet name, and what each refuses to guess. */
import { describe, expect, it } from "vitest";
import { readSlot, wordFor, type Named, type SlotBook } from "../src/names-at-the-shore.js";

const book = (things: readonly Named<string>[], ids: Readonly<Record<string, string>>, more: Partial<SlotBook<string>> = {}): SlotBook<string> => ({
  here: things[0]?.thing ?? null, things,
  holds: (id) => ids[id] ?? null,
  idOf: (thing) => Object.keys(ids).find((id) => ids[id] === thing) ?? null,
  ...more,
});
const MARA = "a1b2c3d4e5f6", JO = "0123456789ab";

const slots = {
  realm: book([{ thing: "home", petname: "home" }, { thing: "food", petname: "kitchen", handle: "cooking", wore: ["cooking-club"] }], { "home-1111111111": "home", "food-af8a364899": "food" }),
  who: book([{ thing: "mara", petname: "mum", handle: "mara" }, { thing: "jo", handle: "jo" }], { [MARA]: "mara", [JO]: "jo" }),
  wiki: book([{ thing: "notes", petname: "notes" }, { thing: "camp", petname: "trip", handle: "camp", beside: "jo-camp" }], { "camp-0a1b2c3d4e": "camp", "notes-2222222222": "notes" }),
};
const cases: readonly [keyof typeof slots, string, string, string][] = [
  ["realm", "", "home", "here"], ["realm", "food-af8a364899", "food", "id"], ["realm", "cooking", "food", "handle"], ["realm", "kitchen", "food", "petname"], ["realm", "cooking-club", "food", "earlier"],
  ["who", "", "mara", "here"], ["who", JO, "jo", "id"], ["who", "jo", "jo", "handle"], ["who", "mum", "mara", "petname"],
  ["wiki", "", "notes", "here"], ["wiki", "camp-0a1b2c3d4e", "camp", "id"], ["wiki", "camp", "camp", "handle"], ["wiki", "trip", "camp", "petname"], ["wiki", "jo-camp", "camp", "beside"],
];

describe("one rule reads every slot", () => {
  it.each(cases)("%s: %j names %s by its %s", (slot, word, thing, by) => {
    expect(readSlot(word, slots[slot])).toEqual({ found: "one", thing, by });
  });

  it("a pet name spelled as another person's id opens that person, and as an unknown id opens nobody", () => {
    const sly = book([{ thing: "mara", petname: JO }, { thing: "jo", petname: "jo" }], { [JO]: "jo" });
    expect(readSlot(JO, sly)).toEqual({ found: "one", thing: "jo", by: "id" });
    expect(readSlot(MARA, book([{ thing: "jo", petname: MARA, handle: MARA }], {}))).toEqual({ found: "none" });
  });

  it("a publisher's handle never answers for a shared wiki's id, and a reader's own wiki of that look still opens", () => {
    expect(readSlot("camp-0a1b2c3d4e", book([{ thing: "trap", handle: "camp-0a1b2c3d4e" }], {}))).toEqual({ found: "none" });
    expect(readSlot("mum-5551234567", book([{ thing: "calls", petname: "mum-5551234567" }], {}))).toMatchObject({ found: "one", thing: "calls" });
  });

  it("a capital changes no name, and lends no key's shape to one", () => {
    expect(readSlot("Kitchen", slots.realm)).toMatchObject({ found: "one", thing: "food" });
    expect(readSlot(MARA.toUpperCase(), book([{ thing: "jo", petname: MARA }], {}))).toEqual({ found: "none" });
  });

  it("two things under one word get named, and neither gets picked", () => {
    const two = book([{ thing: "a", handle: "camp" }, { thing: "b", handle: "camp" }], {});
    expect(readSlot("camp", two)).toEqual({ found: "several", things: ["a", "b"], by: "handle" });
    expect(readSlot("old", book([{ thing: "a", wore: ["old"] }, { thing: "b", wore: ["old"] }], {}))).toMatchObject({ found: "several", by: "earlier" });
  });

  it("a word something wears now wins over one worn before", () => {
    expect(readSlot("camp", book([{ thing: "old", petname: "trip", wore: ["camp"] }, { thing: "new", petname: "camp" }], {}))).toMatchObject({ thing: "new", by: "petname" });
  });

  it("unknown and not here yet stay two answers", () => {
    expect(readSlot("ana", slots.who)).toEqual({ found: "none" });
    expect(readSlot("ana", { ...slots.who, arriving: true })).toEqual({ found: "not-yet" });
  });

  it("the word shown reads back to the thing it shows", () => {
    for (const slot of Object.values(slots)) for (const { thing } of slot.things) {
      const shown = wordFor(thing, slot);
      expect(readSlot(shown!.word, slot)).toEqual({ found: "one", thing, by: shown!.by });
    }
    // Another thing's pet name covers this handle, so the id stands in.
    const covered = book([{ thing: "mine", petname: "camp" }, { thing: "theirs", handle: "camp" }], { "camp-0a1b2c3d4e": "theirs" });
    expect(wordFor("theirs", covered)).toEqual({ word: "camp-0a1b2c3d4e", by: "id" });
    expect(wordFor("nobody", covered)).toBeNull();
  });
});
