/**
 * A SECTION FOLDS THE NATIVE WAY. TiddlyWiki folds a page with one press and keeps the fold under `$:/state/folded/<title>`;
 * a section drawn in place carries that same fold, pressed from a small button beside its mark. Folded, the section draws its
 * mark and its first block of words; unfolded, all of them. The fold's state rests under the core's own title for it, so the
 * core's fold button, on the section opened as a page of its own, moves the same fold.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${PAGE}#/entry`, OTHER = `${PAGE}#/close`;
const FOLD = `$:/state/folded/${SECTION}`, SECTION_TEMPLATE = "lar:///ha.ka.ba/lararium/templates/ahu/html";

describe.skipIf(wikiSkip).each(["grammar", "house"] as const)(`a section's fold, on the %s plugin${skipNote}`, (skins) => {
  let e: TW5Engine;
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const section = (title: string, around: (body: string) => string = (body) => body): string => draws(around(`<$tiddler tiddler="${title}"><$transclude $tiddler="${SECTION_TEMPLATE}" $mode="block"/></$tiddler>`));
  const drop = (title: string): void => (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title);

  beforeAll(async () => {
    e = await bootTestWiki({ skins });
    e.setTiddler({ title: PAGE, text: "root" });
    e.setTiddler({ title: SECTION, text: "!! Entry\n\nThe first block of words.\n\nThe second block." });
    e.setTiddler({ title: OTHER, text: "The close's words." });
  });

  test("an unfolded section draws all its words and a fold button wearing the core's fold image", () => {
    const html = section(SECTION);
    expect(html).toContain("The first block of words.");
    expect(html).toContain("The second block.");
    expect(html).not.toContain("lar-ahu-folded");
    expect(html).toMatch(/<button[^>]*lar-mark-fold"[^>]*><svg class="tc-image-fold /);
  });

  test("the fold rests under the core's own state title, and the press sends the core's own message", () => {
    expect(e.wiki.getTiddlerText("$:/core/ui/ViewTemplate")).toContain("$:/state/folded/$(currentTiddler)$");
    const marks = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/meme/marks")!;
    const press = marks.slice(marks.indexOf("\\procedure lar-mark-fold-press()"), marks.indexOf("\\end", marks.indexOf("\\procedure lar-mark-fold-press()")));
    expect(press).toContain(`$message="tm-fold-tiddler"`);
    expect(press).toContain("foldedState=");
    expect(marks).toContain("[<folds>addprefix[$:/state/folded/]]");
  });

  test("a folded section draws its mark and its first block alone, and its neighbour stays whole", () => {
    e.setTiddler({ title: FOLD, text: "hide" });
    const html = section(SECTION);
    expect(html).toMatch(/<section class="lar-ahu lar-ahu-filled lar-ahu-folded"/);
    expect(html).toContain("lar-ahu-slot");
    expect(html).toContain("The first block of words.");
    expect(html).not.toContain("The second block.");
    expect(html).not.toContain("<h2");
    expect(html).toMatch(/<button[^>]*lar-mark-fold lar-mark-folded"[^>]*><svg class="tc-image-unfold /);
    expect(section(OTHER)).toContain("The close's words.");
    e.setTiddler({ title: FOLD, text: "show" });
    expect(section(SECTION)).toContain("The second block.");
    drop(FOLD);
  });

  test("a section this wiki hid keeps its place with one press to show it, a missing one reads dead, and a static draw says nothing", () => {
    const wiki = e.wiki as unknown as { canonHidden?: (title: string) => string[] }, GONE = `${PAGE}#/gone`;
    wiki.canonHidden = (title) => (title === PAGE ? [`${PAGE}#/hid`] : []);
    const html = section(`${PAGE}#/hid`);
    if (skins === "grammar") { expect(html, "a wiki with no house knows no marks").toContain('data-slot-state="unresolved"'); delete wiki.canonHidden; return; }
    expect(html).toContain('data-slot-state="hidden"');
    expect(html).toMatch(/You hid this section\.[^]*Show it again<\/button>/);
    expect(html, "no pencil and no fold over a hidden section").not.toMatch(/lar-mark-pencil|lar-mark-fold/);
    expect(section(GONE)).toContain('data-slot-state="unresolved"');
    expect(section(GONE)).not.toContain("You hid");
    expect(section(`${PAGE}#/hid`, (body) => `<$let tv-config-static="yes">${body}</$let>`)).not.toContain("You hid");
    delete wiki.canonHidden;
    expect(section(`${PAGE}#/hid`)).toContain('data-slot-state="unresolved"');
  });

  test("a folded section whose draft waits draws its editor, and a static draw folds nothing and offers no fold", () => {
    e.setTiddler({ title: FOLD, text: "hide" });
    e.setTiddler({ title: "Draft of 'entry'", "draft.of": SECTION, "draft.title": SECTION, text: "mended" });
    expect(section(SECTION)).toContain("<textarea");
    drop("Draft of 'entry'");
    const still = section(SECTION, (body) => `<$let tv-config-static="yes">${body}</$let>`);
    expect(still).toContain("The second block.");
    expect(still).not.toContain("lar-mark-fold");
    drop(FOLD);
  });
});
