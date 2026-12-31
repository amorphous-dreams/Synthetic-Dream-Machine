/** What a message carries out of a wiki: addresses speak the wiki's own word, never the name its writer calls it by. */
import { describe, expect, it } from "vitest";
import { crossingAsk } from "../src/crossing/papalohe.js";
import { islandBookOfRecords, islandLabelTitle } from "../src/island.js";

const CAMP = "camp-0a1b2c3d4e", TITLE = "lar:///shrine.spirit.jo/msg/inbox/1";
const book = islandBookOfRecords([
  { title: islandLabelTitle("by-jo", "camp"), petname: "trip", space: CAMP },
  { title: islandLabelTitle("worn", "default"), petname: "default", space: "default" },
  { title: islandLabelTitle("worn", "cooking"), petname: "cooking", space: "cooking" },
  { title: islandLabelTitle("by-jo", "beach"), petname: "my_beach", space: "beach-0a1b2c3d4e" },
  { title: islandLabelTitle("worn", "herm"), petname: "herm", space: "herm" },
], { realms: [{ owner: "kitchen", slug: "cooking", starts: true }] });
const crosses = (note: string): string => {
  const ask = crossingAsk(TITLE, { "msg-from": "lar://trip/a.b.c", "msg-to": "lar:///shrine.spirit.jo", "caused-by": "h1", place: "trip", note }, book.spaceOf);
  if (ask === null || "unreached" in ask) throw new Error("the message never left");
  expect(ask.args.fields["msg-from"]).toBe(`lar://${CAMP}/a.b.c`);
  expect(JSON.stringify(ask.args)).not.toMatch(/lar:\/\/trip/);
  return ask.args.fields["note"]!;
};

describe("a pet name stays home", () => {
  it.each([
    ["see lar://trip/#Soup, then come", `see lar://${CAMP}/#Soup, then come`],
    ["{{lar://trip/a.b.c}} and [[Soup|kitchen:lar://cooking/#Soup]]", `{{lar://${CAMP}/a.b.c}} and [[Soup|lar://cooking/#Soup]]`],
    ["see lar://Trip/#Soup", `see lar://${CAMP}/#Soup`],
    ["[[Soup|Kitchen:lar://Cooking/#Soup]]", "[[Soup|lar://cooking/#Soup]]"],
    ["RED: see lar://my_beach/#Soup and LAR://My_Beach/a.b.c", "RED: see lar://beach-0a1b2c3d4e/#Soup and lar://beach-0a1b2c3d4e/a.b.c"],
  ])("%s", (typed, left) => { expect(crosses(typed)).toBe(left); });

  it.each([
    "the trip starts Friday, trip/plan holds the list", "lar:///a.b.c", "lar://herm/a.b.c", "herm:lar:///a.b.c", "herm:lar://herm/a.b.c", "lar://cooking/a.b.c", "lar://nowhere/a.b.c", "lar://default/a.b.c",
    "lar://mara:operator@trip-crossroads/a.b.c", "https://trip/lar",
  ])("crosses as typed: %s", (typed) => { expect(crosses(typed)).toBe(typed); });
});
