/** What a message carries out of a wiki: addresses speak the wiki's own word, never the name its writer calls it by. */
import { describe, expect, it } from "vitest";
import { crossingAsk, crossingRead } from "../src/crossing/papalohe.js";
import { runsAt } from "../src/address-fold.js";
import { bookOf, idOf, namesOf } from "./support/names.js";

const CAMP = idOf("trip"), BEACH = idOf("my_beach"), TITLE = "lar:///shrine.spirit.jo/msg/inbox/1";
const leads = runsAt({ names: namesOf(["default", "cooking", "herm"], { mine: bookOf("trip", "my_beach"), realms: [{ owner: "kitchen", slug: "cooking", starts: true }] }) });
const crosses = (note: string): string => {
  const ask = crossingAsk(TITLE, { "msg-from": "lar://trip/a.b.c", "msg-to": "lar:///shrine.spirit.jo", "caused-by": "h1", place: "trip", note }), read = ask === null ? null : crossingRead(ask.args, leads);
  if (read === null) throw new Error("the message never left");
  expect([read.recipe, read.fields["msg-to"]]).toEqual([CAMP, "lar:///shrine.spirit.jo"]);
  expect(read.fields["msg-from"]).toBe(`lar://${CAMP}/a.b.c`);
  expect(JSON.stringify(read)).not.toMatch(/lar:\/\/trip/);
  return read.fields["note"]!;
};

describe("a pet name stays home", () => {
  it.each([
    ["see lar://trip/#Soup, then come", `see lar://${CAMP}/#Soup, then come`],
    ["{{lar://trip/a.b.c}} and [[Soup|kitchen:lar://cooking/#Soup]]", `{{lar://${CAMP}/a.b.c}} and [[Soup|lar://cooking/#Soup]]`],
    ["see lar://Trip/#Soup", `see lar://${CAMP}/#Soup`],
    ["[[Soup|Kitchen:lar://Cooking/#Soup]]", "[[Soup|lar://cooking/#Soup]]"],
    ["RED: see lar://my_beach/#Soup and LAR://My_Beach/a.b.c", `RED: see lar://${BEACH}/#Soup and lar://${BEACH}/a.b.c`],
  ])("%s", (typed, left) => { expect(crosses(typed)).toBe(left); });

  it.each([
    "the trip starts Friday, trip/plan holds the list", "lar:///a.b.c", "lar://herm/a.b.c", "herm:lar:///a.b.c", "herm:lar://herm/a.b.c", "lar://cooking/a.b.c", "lar://nowhere/a.b.c", "lar://default/a.b.c",
    "lar://mara:operator@trip-crossroads/a.b.c", "https://trip/lar",
  ])("crosses as typed: %s", (typed) => { expect(crosses(typed)).toBe(typed); });
});
