/** One table of cases for the three slots of an address: blank, id, handle, pet name, and what each refuses to guess. */
import { describe, expect, it } from "vitest";
import { onceWore, readSlot, wordFor, spokenName } from "../src/names-at-the-shore.js";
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

  it("a publisher's handle never answers for a shared wiki's id, and a reader's own wiki of that look still opens", () => {
    expect(readSlot("id-cccccccccccccccccccccccccc", book([{ thing: "trap", handle: "id-cccccccccccccccccccccccccc" }], {}))).toEqual({ found: "none" });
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

  it("a word one thing wore before and another publishes names both, and a pet name still settles it", () => {
    const vault = { thing: "mine", petname: "vault", wore: ["bank"] }, theirs = { thing: "theirs", handle: "bank" };
    expect(readSlot("bank", book([vault, theirs], {}))).toEqual({ found: "several", things: ["mine", "theirs"], by: "handle" });
    expect(readSlot("bank", book([vault, { ...theirs, petname: "bank" }], {}))).toEqual({ found: "one", thing: "theirs", by: "petname" });
    expect(readSlot("bank", book([{ thing: "theirs", petname: "till", handle: "bank", wore: ["bank"] }], {})), "one thing that wears and wore it answers").toEqual({ found: "one", thing: "theirs", by: "handle" });
    expect(wordFor("theirs", book([vault, theirs], { "bank-0a1b2c3d4e": "theirs" })), "the word shown skips a word two things claim").toEqual({ word: "bank-0a1b2c3d4e", by: "id" });
  });

  it("while pages still come, a publisher's word waits for the reader's own", () => {
    const waits = book([{ thing: "theirs", handle: "bank", beside: "jo-bank" }, { thing: "mine", petname: "vault" }], { "bank-0a1b2c3d4e": "theirs" }, { arriving: true });
    expect([readSlot("bank", waits), readSlot("jo-bank", waits)]).toEqual([{ found: "not-yet" }, { found: "not-yet" }]);
    expect([readSlot("vault", waits), readSlot("bank-0a1b2c3d4e", waits)]).toMatchObject([{ thing: "mine", by: "petname" }, { thing: "theirs", by: "id" }]);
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

it("RED: a pet name keeps its letters in an address, so two faces never share one spelling for their accents alone", () => {
  expect(["Kīnā", "Kūnō", "Kīnā".normalize("NFD"), "Hoʻoili", "Ana's Hat", "ahi-nalu"].map(spokenName)).toEqual(["kina", "kuno", "kina", "hooili", "ana-s-hat", "ahi-nalu"]);
});
