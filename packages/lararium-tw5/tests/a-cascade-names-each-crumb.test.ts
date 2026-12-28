/**
 * A CASCADE NAMES EACH CRUMB. The operator, 2026-12-28: the temple names the wiki, the house names the `ha.ka.ba` triplet, and
 * another root takes another glyph "by cascade affordances". So a crumb asks one cascade in TiddlyWiki's own shape (filter
 * tiddlers under `$:/tags/lares/TrailGlyphFilter`, the first answer wins) and draws what it answers: a wiki's declared glyph,
 * else the house's soft default for a wiki (`$:/config/lares/WikiIcon`, the Greek temple) where its drawing stands, the core's
 * home image for the home bearing, and whatever a person's own rule names for any other crumb. A crumb the cascade leaves
 * unanswered keeps its word. The address mark leaves the view's trail; a draft's address line keeps it, on TiddlyWiki's icon
 * cascade and then the core's permalink image.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", DRAFT = `Draft of '${PAGE}'`, WATCH = "lar:///breach.watch.fires/east/wall";
const SOFT = "$:/config/lares/WikiIcon", GLYPHS = "$:/config/lares/WikiGlyphs", RULES = "$:/tags/lares/TrailGlyphFilter";
const TEMPLE = "lar:///game-icons.delapouite.greek-temple", HELD = "lar:///test-icons.nobody.held", ABSENT = "lar:///test-icons.nobody.absent";
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"/><path fill="#fff" d="M256 26L52 135h408z"/></svg>`;

describe.skipIf(wikiSkip).each(["grammar", "house"] as const)(`the trail's glyphs, on the %s plugin${skipNote}`, (skins) => {
  let e: TW5Engine;
  const draws = (title: string, template: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="${template}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const trail = (title: string): string => draws(title, "$:/core/ui/ViewTemplate").split(`<div class="lar-trail`)[1] ?? "";
  const wikiCrumb = (html: string): string => html.match(/<span[^>]*class="lar-trail-glyph lar-trail-wiki"[^>]*>[\s\S]*?<\/span>/)?.[0] ?? "";

  beforeAll(async () => {
    e = await bootTestWiki({ skins });
    e.setTiddler({ title: HELD, type: "image/svg+xml", "glyph-name": "held", text: PICTURE });
    for (const title of [PAGE, WATCH]) e.setTiddler({ title, text: "seed words" });
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, text: "seed words" });
  });
  beforeEach(() => {
    e.setTiddler({ title: "$:/temp/lares/wikis", here: "daemon" });
    e.setTiddler({ title: SOFT, text: HELD });
    e.setTiddler({ title: GLYPHS, type: "application/x-tiddler-dictionary", text: "herm: ☿" });
    e.wiki.deleteTiddler("$:/temp/test/rule");
  });

  test("the house names the Greek temple as a wiki's soft default, in a config tiddler a person can change", () => {
    e.wiki.deleteTiddler(SOFT);
    expect(e.wiki.getTiddlerText(SOFT)?.trim()).toBe(TEMPLE);
  });

  test("a wiki that declares no glyph wears the soft default where its drawing stands, with its word on the hover", () => {
    expect(wikiCrumb(trail(PAGE))).toContain(`title="daemon"`);
    expect(wikiCrumb(trail(PAGE))).toContain(`viewBox="0 0 512 512"`);
    expect(trail(PAGE)).not.toContain(">daemon<");
  });

  test("where this wiki holds no drawing for the soft default, the wiki's crumb keeps its word", () => {
    e.setTiddler({ title: SOFT, text: ABSENT });
    expect(wikiCrumb(trail(PAGE))).toBe("");
    expect(trail(PAGE)).toContain(">daemon<");
  });

  test("a wiki's declared glyph answers ahead of the soft default", () => {
    e.setTiddler({ title: GLYPHS, type: "application/x-tiddler-dictionary", text: "daemon: ✦" });
    expect(wikiCrumb(trail(PAGE))).toContain("✦");
    expect(wikiCrumb(trail(PAGE))).not.toContain(`viewBox="0 0 512 512"`);
  });

  test("a page here, on a wiki with no word, leads with the wiki's glyph where it stands and with no crumb where it does not", () => {
    e.setTiddler({ title: "$:/temp/lares/wikis" });
    expect(wikiCrumb(trail(PAGE))).toContain(`title="here"`);
    e.setTiddler({ title: SOFT, text: ABSENT });
    expect(trail(PAGE)).not.toContain("lar-trail-wiki");
    expect(trail(PAGE)).not.toContain(">here<");
  });

  test("the home bearing draws the core's home image, and another root keeps its word until a rule names it a glyph", () => {
    expect(trail(PAGE)).toMatch(/<span[^>]*class="lar-trail-glyph lar-trail-home"[^>]*title="ha\.ka\.ba"[^>]*><svg[^>]*tc-image-home-button/);
    expect(trail(PAGE)).not.toContain(">ha.ka.ba<");
    expect(trail(WATCH)).not.toContain("tc-image-home-button");
    expect(trail(WATCH)).not.toContain("lar-trail-bearing");
    expect(trail(WATCH)).toContain(">breach.watch.fires<");
  });

  test("a person's own rule under the cascade's tag hands a root its glyph, and the root keeps its word beside it", () => {
    e.setTiddler({ title: "$:/temp/test/rule", tags: RULES, text: "[suffix[/breach.watch.fires]then[✺]]" });
    expect(trail(WATCH)).toMatch(/<span[^>]*class="lar-trail-glyph lar-trail-bearing"[^>]*title="breach\.watch\.fires"[^>]*>[\s\S]*?✺/);
    expect(trail(WATCH)).toContain("breach.watch.fires</button>");
    expect(trail(PAGE)).not.toContain("✺");
  });

  test("a crumb whose own page names an icon wears it by TiddlyWiki's icon cascade, ahead of every trail rule, and keeps its word", () => {
    e.setTiddler({ title: "lar:///ha.ka.ba/garden", icon: "$:/core/images/star-filled", text: "the garden's own page" });
    const garden = trail(PAGE).match(/<span[^>]*class="lar-trail-glyph lar-trail-bearing"[^>]*title="garden"[^>]*>[\s\S]*?<\/span>/)?.[0] ?? "";
    expect(garden).toContain("tc-image-star-filled");
    expect(trail(PAGE)).toContain("garden</button>");
    expect(trail(PAGE)).toMatch(/lar-trail-home[^>]*title="ha\.ka\.ba"[^>]*><svg[^>]*tc-image-home-button/);
    e.wiki.deleteTiddler("lar:///ha.ka.ba/garden");
    expect(trail(PAGE)).not.toContain("tc-image-star-filled");
  });

  test("a wiki names its glyph by giving its home page an icon", () => {
    e.setTiddler({ title: "lar:///ha.ka.ba", icon: "$:/core/images/star-filled", text: "the home page" });
    expect(trail(PAGE)).toMatch(/lar-trail-home[^>]*title="ha\.ka\.ba"[^>]*>[\s\S]*?tc-image-star-filled/);
    expect(trail(PAGE)).not.toContain("tc-image-home-button");
    expect(trail(PAGE)).not.toContain(">ha.ka.ba<");
    e.wiki.deleteTiddler("lar:///ha.ka.ba");
  });

  test("a section's crumb leads with § in place of its #/", () => {
    e.setTiddler({ title: `${PAGE}#/entry`, text: "a section" });
    expect(trail(`${PAGE}#/entry`)).toMatch(/<span[^>]*class="lar-trail-section"[^>]*>§<\/span>/);
  });

  test("the view's trail carries no address mark; a draft's address line keeps it, on the page's icon and then the permalink image", () => {
    expect(trail(PAGE)).not.toContain("lar-address-mark");
    const mark = (): string => draws(DRAFT, "$:/core/ui/EditTemplate").match(/<span[^>]*class="[^"]*lar-address-mark[^"]*"[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? "";
    expect(mark()).toContain("tc-image-permalink-button");
    expect(mark()).not.toContain(`viewBox="0 0 512 512"`);
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, icon: "$:/core/images/star-filled", text: "seed words" });
    expect(mark()).toContain("tc-image-star-filled");
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, text: "seed words" });
  });

  test("a press on a draft's address mark unfolds what rests beside the address", () => {
    const html = draws(DRAFT, "$:/core/ui/EditTemplate");
    expect(html).toMatch(/<button[^>]*class="[^"]*lar-address-press/);
    expect(html).toMatch(/class="[^"]*lar-place-popup/);
  });

  test("the one-line editors at pulse and beat wear no key before their field", () => {
    for (const grain of ["pulse", "beat"]) {
      const body = e.wiki.getTiddlerText(`lar:///ha.ka.ba/lararium/templates/edit/${grain}`)!;
      expect(body, grain).not.toContain("<label");
      expect(body, grain).toMatch(/placeholder=/);
    }
  });
});
