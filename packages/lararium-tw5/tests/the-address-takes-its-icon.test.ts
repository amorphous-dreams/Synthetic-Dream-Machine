/**
 * THE ADDRESS TAKES ITS ICON. One mark leads a page's address in both frames: at the head of the view's trail and before a
 * draft's title editor. TiddlyWiki's own icon cascade (`$:/tags/TiddlerIconFilter`) answers first, so a page that names an
 * icon wears it; where the cascade answers nothing the mark falls to the glyph the house names as its soft default
 * (`$:/config/lares/AddressIcon`, the Greek temple of the game-icons shelf), and where this wiki holds no drawing for that
 * glyph it falls to the core's permalink image.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", DRAFT = `Draft of '${PAGE}'`, SOFT = "$:/config/lares/AddressIcon";
const TEMPLE = "lar:///game-icons.delapouite.greek-temple", HELD = "lar:///test-icons.nobody.held", ABSENT = "lar:///test-icons.nobody.absent";
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"/><path fill="#fff" d="M256 26L52 135h408z"/></svg>`;

describe.skipIf(wikiSkip).each(["grammar", "house"] as const)(`the address mark, on the %s plugin${skipNote}`, (skins) => {
  let e: TW5Engine;
  const draws = (title: string, template: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="${template}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const mark = (html: string): string => html.match(/<span[^>]*class="[^"]*lar-address-mark[^"]*"[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? "";
  const view = (): string => mark(draws(PAGE, "$:/core/ui/ViewTemplate")), edit = (): string => mark(draws(DRAFT, "$:/core/ui/EditTemplate"));
  const page = (fields: Record<string, string> = {}): void => {
    e.setTiddler({ title: PAGE, text: "seed words", ...fields });
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, text: "seed words", ...fields });
  };

  beforeAll(async () => {
    e = await bootTestWiki({ skins });
    e.setTiddler({ title: HELD, type: "image/svg+xml", "glyph-name": "held", text: PICTURE });
  });

  test("the house names the Greek temple as its soft default, in a config tiddler a person can change", () => {
    expect(e.wiki.getTiddlerText(SOFT)?.trim()).toBe(TEMPLE);
  });

  test("where this wiki holds no drawing for the soft default, both frames fall to the core's permalink image", () => {
    page(); e.setTiddler({ title: SOFT, text: ABSENT });
    for (const [frame, html] of [["view", view()], ["edit", edit()]] as const) expect(html, frame).toContain("tc-image-permalink-button");
  });

  test("where the soft default's drawing stands, both frames draw it and no permalink", () => {
    page(); e.setTiddler({ title: SOFT, text: HELD });
    for (const [frame, html] of [["view", view()], ["edit", edit()]] as const) {
      expect(html, frame).toContain(`viewBox="0 0 512 512"`);
      expect(html, frame).not.toContain("tc-image-permalink-button");
    }
  });

  test("three crumbs wear a glyph and keep their words on the hover: the home bearing, a section, a wiki that declares one", () => {
    page(); e.setTiddler({ title: `${PAGE}#/entry`, text: "a section" });
    e.setTiddler({ title: "$:/temp/lares/wikis", here: "daemon" });
    const trail = (title: string): string => draws(title, "$:/core/ui/ViewTemplate").split(`<div class="lar-trail`)[1] ?? "";
    expect(trail(PAGE)).toMatch(/<span[^>]*class="lar-trail-glyph lar-trail-home"[^>]*title="ha\.ka\.ba"[^>]*><svg[^>]*tc-image-home-button/);
    expect(trail(PAGE)).not.toContain(">ha.ka.ba<");
    expect(trail(PAGE)).toContain(">daemon<");
    expect(trail(`${PAGE}#/entry`)).toMatch(/<span[^>]*class="lar-trail-section"[^>]*>§<\/span>/);
    e.setTiddler({ title: "$:/config/lares/WikiGlyphs", type: "application/x-tiddler-dictionary", text: "daemon: ✦" });
    expect(trail(PAGE)).toMatch(/<span[^>]*class="lar-trail-glyph lar-trail-wiki"[^>]*title="daemon"[^>]*>[\s\S]*?✦/);
    expect(trail(PAGE)).not.toContain(">daemon<");
  });

  test("a press on a draft's address mark unfolds what rests beside the address", () => {
    page();
    const html = draws(DRAFT, "$:/core/ui/EditTemplate");
    expect(html).toMatch(/<button[^>]*class="[^"]*lar-address-press/);
    expect(html).toMatch(/class="[^"]*lar-place-popup/);
  });

  test("the one-line editors at pulse and beat wear no key before their field: a placeholder and a hover say what each holds", () => {
    for (const grain of ["pulse", "beat"]) {
      const body = e.wiki.getTiddlerText(`lar:///ha.ka.ba/lararium/templates/edit/${grain}`)!;
      expect(body, grain).not.toContain("<label");
      expect(body, grain).toMatch(/placeholder=/);
      expect(body, grain).toMatch(/ title="[^"]+" aria-label="[^"]+"/);
    }
  });

  test("a page that names an icon wears it by TiddlyWiki's own cascade, ahead of the soft default", () => {
    page({ icon: "$:/core/images/star-filled" }); e.setTiddler({ title: SOFT, text: HELD });
    expect(edit()).toContain("tc-image-star-filled");
    expect(edit()).not.toContain(`viewBox="0 0 512 512"`);
    // In view the title wears the page's icon, so the trail draws no second one (tests/the-frame-tightens.test.ts).
    expect(draws(PAGE, "$:/core/ui/ViewTemplate").split(`<div class="lar-trail`)[1]).not.toContain("lar-address-mark");
  });
});
