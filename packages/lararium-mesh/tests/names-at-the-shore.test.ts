/** One table of cases for the three slots of an address: blank, id, handle, pet name, and what each refuses to guess. */
import { describe, expect, it } from "vitest";
import { onceWore, readSlot, wordFor } from "../src/names-at-the-shore.js";
import { book, cases, JO, MARA, slots } from "./names-at-the-shore.cases.js";

describe("one rule reads every slot", () => {
  it.each(cases)("%s: %j names %s by its %s", (slot, word, thing, by) => {
    expect(readSlot(word, slots[slot])).toEqual({ found: "one", thing, by });
  });

  it("a pet name spelled as another person's id opens that person, and as an unknown id opens nobody", () => {
    const sly = book([{ thing: "mara", petname: JO }, { thing: "jo", petname: "jo" }], { [JO]: "jo" });
    expect(readSlot(JO, sly)).toEqual({ found: "one", thing: "jo", by: "id" });
    expect(readSlot(MARA, book([{ thing: "jo", petname: MARA, handle: MARA }], {}))).toEqual({ found: "none" });
  });

  it("a publisher's handle never answers for a shared wiki's id, and a plain name with ten digits stays a name", () => {
    expect(readSlot("rcampcampcampcampcampcampaa", book([{ thing: "trap", handle: "rcampcampcampcampcampcampaa" }], {}))).toEqual({ found: "none" });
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

  it("a word somebody wore before gets told to whoever gives it anew, and to a page that opens it", () => {
    const reused = book([{ thing: "old", petname: "kitchen", wore: ["cooking"] }, { thing: "new", petname: "cooking" }], {});
    expect(onceWore("cooking", reused)).toEqual(["old"]);
    // THE DOOR ASKS BEFORE THE WORD GETS TAKEN, while it still opens the one that wore it.
    const free = book([{ thing: "old", petname: "kitchen", wore: ["cooking"] }], {});
    expect([onceWore("cooking", free), onceWore("kitchen", free)]).toEqual([["old"], []]);
    expect(onceWore("cooking-club", slots.realm)).toEqual(["food"]);
    expect(onceWore("soup", reused)).toEqual([]);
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
    const covered = book([{ thing: "mine", petname: "camp" }, { thing: "theirs", handle: "camp" }], { "rcampcampcampcampcampcampaa": "theirs" });
    expect(wordFor("theirs", covered)).toEqual({ word: "rcampcampcampcampcampcampaa", by: "id" });
    expect(wordFor("nobody", covered)).toBeNull();
  });
});
