/**
 * `lares wiki status` names a wiki's temp layer as what it holds: an opt-in layer, off until `projection.temp.<slug>` consents
 * to it (road/referee-walk-frictions #10). An unconsented temp layer at rest reads `temp (opt-in, off)` and carries no fault
 * line; a consented one reads `temp (opt-in, on)` beside its reach. Every other layer reads as before.
 */
import { expect, test } from "vitest";
import { wikiStatusArgs, wikiStatusLines } from "../src/commands/wiki.js";
import { parseArgs } from "../src/parse-args.js";

const OUT = {
  recipe: "elyncia-referee",
  working: "lar:///ha.ka.ba/wikis/elyncia-referee/working",
  layers: [
    { bag: "lar:///ha.ka.ba/bags/elyncia-referee", mounted: "promotion-only", read: true, write: false },
    { bag: "lar:///ha.ka.ba/wikis/elyncia-referee/working", mounted: "writable", read: true, write: true, working: true },
    { bag: "lar:///ha.ka.ba/wikis/elyncia-referee/temp", mounted: "writable", read: true, write: false, why: "cap-denied: no Keyhive document registered for this bag" },
  ],
};

test("RED an unconsented temp layer reads `temp (opt-in, off)` with no fault line", () => {
  const lines = wikiStatusLines(OUT, []);
  const temp = lines.find((l) => l.includes("/temp"))!;
  expect(temp).toMatch(/^\s+temp \(opt-in, off\)\s+lar:\/\/\/ha\.ka\.ba\/wikis\/elyncia-referee\/temp$/);
  expect(temp).not.toMatch(/cap-denied/);
  expect(lines.find((l) => l.startsWith("  ") && l.includes("/working"))).toMatch(/read \+ write\s+lar:\/\/\/ha\.ka\.ba\/wikis\/elyncia-referee\/working {2}<- a write lands here/);
});

test("RED a consented temp layer reads `temp (opt-in, on)` and keeps its reach and its reason", () => {
  expect(wikiStatusLines({ ...OUT, address: "ahi-nalu:lar:///" }, [])[0], "the heading says whose wiki answered").toContain("wiki: ahi-nalu:lar:///  ");
  const temp = wikiStatusLines(OUT, ["elyncia-referee"]).find((l) => l.includes("/temp"))!;
  expect(temp).toMatch(/temp \(opt-in, on\) read-only/);
  expect(temp).toMatch(/cap-denied/);
});

// THE BARE ADDRESS READS AS `title=`: `lares wiki status lar://<face>@/` names the wiki it reads, never the survey.
const statusLine = (...words: string[]) => { const parsed = parseArgs(["wiki", "status", ...words]); return { ...parsed, positional: parsed.positional.slice(1) }; };

test("RED a bare address reads as title=; two names for one wiki refuse by name; CONTROL: a bare status stays the survey", () => {
  expect(wikiStatusArgs(statusLine("lar://ahi-nalu@/")).options).toMatchObject({ title: "lar://ahi-nalu@/" });
  expect(wikiStatusArgs(statusLine("lar://ahi-nalu@/")).positional).toEqual([]);
  expect(wikiStatusArgs(statusLine("lar://ahi-nalu@/", "target=h1")).options).toMatchObject({ title: "lar://ahi-nalu@/", target: "h1" });
  expect(() => wikiStatusArgs(statusLine("lar://ahi-nalu@/", "title=lar:///"))).toThrow(/reads one wiki, and the line names lar:\/\/ahi-nalu@\/ and title=lar:\/\/\//);
  expect(() => wikiStatusArgs(statusLine("lar://ahi-nalu@/", "lar:///"))).toThrow(/reads one wiki/);
  const bare = statusLine();
  expect(wikiStatusArgs(bare)).toBe(bare);
  const titled = statusLine("title=lar://notes/");
  expect(wikiStatusArgs(titled)).toBe(titled);
});
