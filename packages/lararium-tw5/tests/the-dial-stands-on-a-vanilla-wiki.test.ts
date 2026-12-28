/**
 * THE DIAL STANDS ON A VANILLA WIKI.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * The aperture dial follows from the grammar: its five grains come from the seed, and it reads a page's `description`,
 * `role` and text. A TiddlyWiki that loads the grammar plugin alone, with no house plugin and no `lar:` address anywhere,
 * should gain the dial whole (lar:///ha.ka.ba/course/the-dial-stands-on-a-vanilla-wiki). Every dial test before this one
 * booted both plugins and drew `lar:` pages, so none could say.
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * On a wiki booted with the grammar alone, a page with a plain title draws the dial with five stops; the window's lens
 * turns the frame's grain; pulse draws no body, beat draws what the page says of itself or its first block, arc draws the
 * page whole; a config record draws no dial; and no house tiddler rests in the store.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const SAID = "Room 4", BARE = "A plain note", RECORD = "$:/config/garden/depth";
const STATE = "$:/temp/lares/aperture/$:/StoryList";

describe.skipIf(wikiSkip)(`the dial stands on a vanilla wiki${skipNote}`, () => {
  let e: TW5Engine;
  const page = (title: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let tv-story-list="$:/StoryList" storyTiddler="${title}"><$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler></$let>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const at = (title: string, rank: string | null): string => {
    if (rank !== null) e.setTiddler({ title: STATE, text: rank });
    try { return page(title); } finally { (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(STATE); }
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const stops = (html: string): string[] => [...html.matchAll(/<button[^>]*lar-dial-stop[^>]*data-lar-grain="([a-z]+)"|<button[^>]*data-lar-grain="([a-z]+)"[^>]*lar-dial-stop/g)].map((hit) => hit[1] ?? hit[2]!);
  const frameClass = (html: string): string => html.match(/<div[^>]*class="([^"]*tc-tiddler-frame[^"]*)"/)?.[1] ?? "";

  beforeAll(async () => {
    e = await bootTestWiki({ skins: "grammar" });
    e.setTiddler({ title: SAID, description: "the fourth room, where the compost warms", text: "! Room four\n\nThe heap sits by the east wall.\n\nA second block." });
    e.setTiddler({ title: BARE, text: "Its first block of words.\n\nIts second block." });
    e.setTiddler({ title: RECORD, text: "40" });
  });

  test("the wiki holds the grammar and nothing of the house", () => {
    expect(e.wiki.filterTiddlers("[plugin-type[plugin]]")).not.toContain("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(e.wiki.filterTiddlers("[[lar:///ha.ka.ba/lararium/templates/frame/dial]is[shadow]]").length).toBe(1);
  });

  test("a plain-title page draws the dial with five stops, resting at arc", () => {
    const html = at(SAID, null);
    expect([...new Set(stops(html))]).toEqual(["pulse", "beat", "measure", "arc", "theme"]);
    expect(frameClass(html)).toContain("lar-at-arc");
    expect(plain(html)).toContain("The heap sits by the east wall.");
    expect(plain(html)).toContain("A second block.");
  });

  test("the lens turns the grain: pulse draws no body, beat draws what the page says of itself", () => {
    const pulse = at(SAID, "pulse");
    expect(frameClass(pulse)).toContain("lar-at-pulse");
    expect(plain(pulse)).not.toContain("The heap sits");
    const beat = at(SAID, "beat");
    expect(frameClass(beat)).toContain("lar-at-beat");
    expect(plain(beat)).toContain("the fourth room, where the compost warms");
    expect(plain(beat)).not.toContain("A second block.");
  });

  test("a page that says nothing of itself draws its first block at beat", () => {
    const beat = plain(at(BARE, "beat"));
    expect(beat).toContain("Its first block of words.");
    expect(beat).not.toContain("Its second block.");
  });

  test("a config record draws no dial", () => {
    expect(stops(at(RECORD, null))).toEqual([]);
  });

  // THE REST OF THE FRAME HOLDS TOO. The operator, 2026-12-27: on a vanilla TW5 with our plugins, only the multi-wiki and
  // multi-realm part of the grammar asks the house; "All the rest holds up."
  describe("the rest of the frame", () => {
    const P = "lar:///ha.ka.ba/garden/notes/first-seed";
    const links = (html: string): Record<string, { cls: string; wiki: string | null }> => Object.fromEntries([...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
      .map((m) => [plain(m[2]!), { cls: m[1]!.match(/class="([^"]*)"/)?.[1] ?? "", wiki: m[1]!.match(/data-lar-wiki="([^"]*)"/)?.[1] ?? null }]));
    let html = "";
    beforeAll(() => {
      e.setTiddler({ title: P, text: "[[here|lar:///ha.ka.ba/garden/notes/second]] [[absent|lar:///ha.ka.ba/garden/notes/never]] [[far|lar://elsewhere/ha.ka.ba/far-page]] [[realm|elyncia:lar:///ha.ka.ba/realm-page]]" });
      e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/second", text: "x" });
      html = at(P, null);
    });

    test("an addressed page draws its name and its trail", () => {
      expect(html.match(/<h2[^>]*class="tc-title"[^>]*>([\s\S]*?)<\/h2>/)?.[1]?.replace(/<[^>]*>/g, "").trim()).toBe("first-seed");
      expect(html).toMatch(/class="lar-trail/);
    });

    test("a link here resolves, and an address this wiki lacks reads missing, as the core draws both", () => {
      expect(links(html)["here"]!.cls).toContain("tc-tiddlylink-resolves");
      expect(links(html)["absent"]!.cls).toContain("tc-tiddlylink-missing");
    });

    test("a link to another wiki or another realm says nobody looked, never missing", () => {
      for (const word of ["far", "realm"]) {
        const link = links(html)[word]!;
        expect(link.cls, word).toContain("lar-link-far");
        expect(link.cls, word).toContain("lar-link-unread");
        expect(link.cls, word).not.toContain("tc-tiddlylink-missing");
      }
      expect(links(html)["far"]!.wiki).toBe("elsewhere");
    });
  });
});
