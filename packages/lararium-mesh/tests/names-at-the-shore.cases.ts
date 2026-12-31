/** The one table for the slots of an address: Node runs it here, and `lararium-tw5` runs it inside a TiddlyWiki. */
import type { Named, SlotBook } from "../src/names-at-the-shore.js";

export const book = (things: readonly Named<string>[], ids: Readonly<Record<string, string>>, more: Partial<SlotBook<string>> = {}): SlotBook<string> => ({
  here: things[0]?.thing ?? null, things,
  holds: (id) => ids[id] ?? null,
  idOf: (thing) => Object.keys(ids).find((id) => ids[id] === thing) ?? null,
  ...more,
});
export const MARA = "a1b2c3d4e5f6", JO = "0123456789ab";

export const slots = {
  realm: book([{ thing: "home", petname: "home" }, { thing: "food", petname: "kitchen", handle: "cooking", wore: ["cooking-club"] }], { "home-1111111111": "home", "food-af8a364899": "food" }),
  who: book([{ thing: "mara", petname: "mum", handle: "mara" }, { thing: "jo", handle: "jo" }], { [MARA]: "mara", [JO]: "jo" }),
  wiki: book([{ thing: "notes", petname: "notes" }, { thing: "camp", petname: "trip", handle: "camp", beside: "jo-camp" }], { "camp-0a1b2c3d4e": "camp", "notes-2222222222": "notes" }),
};
export const cases: readonly [keyof typeof slots, string, string, string][] = [
  ["realm", "", "home", "here"], ["realm", "food-af8a364899", "food", "id"], ["realm", "cooking", "food", "handle"], ["realm", "kitchen", "food", "petname"], ["realm", "cooking-club", "food", "earlier"],
  ["who", "", "mara", "here"], ["who", JO, "jo", "id"], ["who", "jo", "jo", "handle"], ["who", "mum", "mara", "petname"],
  ["wiki", "", "notes", "here"], ["wiki", "camp-0a1b2c3d4e", "camp", "id"], ["wiki", "camp", "camp", "handle"], ["wiki", "trip", "camp", "petname"], ["wiki", "jo-camp", "camp", "beside"],
];
