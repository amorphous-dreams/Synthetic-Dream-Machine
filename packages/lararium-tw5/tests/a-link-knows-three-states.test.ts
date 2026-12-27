/**
 * A LINK KNOWS THREE STATES. The core's link reads its target as present or missing in the one store it stands in, so an address
 * that names another wiki always read as missing. The house's reading of the link asks one hook, `th-link-rests`, where its
 * target rests: here, in another wiki (the link wears that wiki's word), or nowhere. A wiki that stands shut, or that this page
 * never opened, answers neither: its link reads as unread, never as missing.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", FROST = "lar://herm/ha.ka.ba/almanac/frost", FIRE = "lar://camp/ha.ka.ba/fire";

describe.skipIf(wikiSkip)(`a link knows three states${skipNote}`, () => {
  let e: TW5Engine;
  type Door = { get(word: string): { status: string; wiki: { tiddlerExists(title: string): boolean; isShadowTiddler(title: string): boolean } } | null };
  const house = (): { lares?: { here?: string; wikis?: Door } } => e.$tw as unknown as { lares?: { here?: string; wikis?: Door } };
  const store = (...titles: string[]) => ({ tiddlerExists: (title: string) => titles.includes(title), isShadowTiddler: () => false });
  const beside: Record<string, { status: string; wiki: ReturnType<typeof store> }> = {};
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  /** The one link a passage draws: its classes, the wiki it names, its words. */
  const link = (html: string): { classes: string[]; wiki: string | null; words: string } => {
    const hit = html.match(/<a\b([^>]*)>([\s\S]*?)<\/a>/)!;
    return { classes: (hit[1]!.match(/ class="([^"]*)"/)?.[1] ?? "").split(" ").filter((name) => name !== "tc-tiddlylink").sort(), wiki: hit[1]!.match(/ data-lar-wiki="([^"]*)"/)?.[1] ?? null, words: hit[2]!.replace(/<[^>]*>/g, "") };
  };
  const to = (address: string): ReturnType<typeof link> => link(draws(`<$link to="${address}"/>`));

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: NOTE, text: "Seed words." });
    beside["herm"] = { status: "open", wiki: store("lar:///ha.ka.ba/almanac/frost", "Room 4") };
    beside["camp"] = { status: "shut", wiki: store() };
    house().lares = { here: "daemon", wikis: { get: (word) => beside[word] ?? null } };
  });

  test("a target in this wiki reads as the core reads it", () => {
    expect(to(NOTE)).toEqual({ classes: ["tc-tiddlylink-resolves"], wiki: null, words: "first-seed" });
    expect(to("lar:///ha.ka.ba/garden/never-made").classes).toEqual(["tc-tiddlylink-missing"]);
    expect(to("$:/core/ui/ViewTemplate").classes).toEqual(["tc-tiddlylink-shadow"]);
  });

  test("a target that rests in another open wiki resolves, and wears that wiki's word", () => {
    expect(to(FROST)).toEqual({ classes: ["lar-link-far", "tc-tiddlylink-resolves"], wiki: "herm", words: "frost" });
    expect(to("lar://herm/#Room%204").classes).toEqual(["lar-link-far", "tc-tiddlylink-resolves"]);
    expect(to("lar://herm/").classes).toEqual(["lar-link-far", "tc-tiddlylink-resolves"]);
  });

  test("a target an open wiki lacks reads as missing there", () => {
    expect(to("lar://herm/ha.ka.ba/almanac/never")).toMatchObject({ classes: ["lar-link-far", "tc-tiddlylink-missing"], wiki: "herm" });
  });

  test("a wiki that stands shut, a wiki this page never opened and another realm's address read as unread, never as missing", () => {
    for (const address of [FIRE, "lar://nowhere/ha.ka.ba/fire", "elyncia:lar://forge/ha.ka.ba/plan"]) {
      expect(to(address).classes, address).toEqual(["lar-link-far", "lar-link-unread"]);
    }
    expect(to(FIRE).wiki).toBe("camp");
  });

  test("an address that names the wiki the link stands in reads as its local title", () => {
    expect(to("lar://daemon/ha.ka.ba/garden/notes/first-seed")).toMatchObject({ classes: ["tc-tiddlylink-resolves"], wiki: null });
    expect(to("lar://daemon/ha.ka.ba/garden/never-made").classes).toEqual(["tc-tiddlylink-missing"]);
  });

  test("a link repaints when its wiki opens", () => {
    e.setTiddler({ title: "$:/temp/test/late", type: "text/vnd.tiddlywiki", text: `<$link to="${FIRE}"/>` });
    const wiki = e.wiki as unknown as { makeWidget(parser: unknown, options?: object): { render(parent: unknown, next: null): void; refresh(changed: Record<string, unknown>): boolean }; parseTiddler(title: string): unknown };
    const document = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): { innerHTML: string } } }).fakeDocument;
    const root = wiki.makeWidget(wiki.parseTiddler("$:/temp/test/late"), { document }), into = document.createElement("div");
    root.render(into, null);
    expect(link(into.innerHTML).classes).toEqual(["lar-link-far", "lar-link-unread"]);
    beside["camp"] = { status: "open", wiki: store("lar:///ha.ka.ba/fire") };
    root.refresh({ "$:/temp/lares/wikis/camp": { modified: true } });
    expect(link(into.innerHTML).classes).toEqual(["lar-link-far", "tc-tiddlylink-resolves"]);
    beside["camp"] = { status: "shut", wiki: store() };
  });

  test("a page with no wikis beside it reads a far address as unread", () => {
    const stood = house().lares;
    delete house().lares;
    try { expect(to(FROST).classes).toEqual(["lar-link-far", "lar-link-unread"]); } finally { house().lares = stood!; }
  });

  test("an author's words and an ordinary title pass untouched", () => {
    expect(link(draws(`[[the frost|${FROST}]]`))).toEqual({ classes: ["lar-link-far", "tc-tiddlylink-resolves"], wiki: "herm", words: "the frost" });
    e.setTiddler({ title: "Room 4", text: "x" });
    expect(to("Room 4")).toEqual({ classes: ["tc-tiddlylink-resolves"], wiki: null, words: "Room 4" });
  });
});
