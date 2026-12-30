/**
 * A SECTION EDITS IN PLACE. At arc a page draws its sections whole, each with a small pencil beside its mark. A press makes the
 * section's own draft and changes nothing in the river: the section draws its editor where its words stood, and the rest of the
 * page stays readable. The typo law: pencil, type, done.
 *
 * The section asks for its draft by the `draft.of` field through the store's field index, one question per section, so no draw
 * scans the store. A draft's foot line says where it began, and where its page rests as the house answers.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${PAGE}#/entry`, OTHER = `${PAGE}#/close`, DRAFT = `Draft of '${SECTION}'`;
const SECTION_TEMPLATE = "lar:///ha.ka.ba/lararium/templates/ahu/html";

describe.skipIf(wikiSkip)(`a section and its draft${skipNote}`, () => {
  let e: TW5Engine;
  const draws = (text: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const section = (title: string, around: (body: string) => string = (body) => body): string => draws(around(`<$tiddler tiddler="${title}"><$transclude $tiddler="${SECTION_TEMPLATE}" $mode="block"/></$tiddler>`));
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  const drop = (title: string): void => (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title);

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "root" });
    e.setTiddler({ title: SECTION, text: "The entry's words." });
    e.setTiddler({ title: OTHER, text: "The close's words." });
  });

  test("a section with no draft draws its words and no editor", () => {
    const html = section(SECTION);
    expect(html).toContain("The entry's words.");
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("lar-ahu-edit");
  });

  test("the pencil's press makes the draft and leaves the river alone", () => {
    const marks = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/meme/marks")!;
    const press = marks.slice(marks.indexOf("\\procedure lar-mark-pencil-press()"), marks.indexOf("\\end", marks.indexOf("\\procedure lar-mark-pencil-press()")));
    expect(press).toContain(`$message="tm-edit-tiddler"`);
    expect(press).toContain(`suppressNavigation="yes"`);
    expect(press).not.toContain("action-navigate");
  });

  test("another hand's waiting version opens nothing: the words and the pencil stand, and the pencil makes a draft of its own", () => {
    const theirs = `${DRAFT} by heron`, find = (): string | undefined => (e.wiki as unknown as { findDraft(title: string): string | undefined }).findDraft(SECTION);
    e.setTiddler({ title: theirs, "draft.of": SECTION, "draft.title": SECTION, "lar-conflict-actor": "heron", text: "Heron's words." });
    const html = section(SECTION);
    expect(html).toContain("The entry's words.");
    expect(html).toContain("lar-mark-pencil");
    expect(html).not.toContain("<textarea");
    expect(find()).toBeUndefined();
    e.setTiddler({ title: DRAFT, "draft.of": SECTION, "draft.title": SECTION, text: "Mine." });
    expect(find()).toBe(DRAFT);
    drop(DRAFT); drop(theirs);
  });

  test("a section whose draft waits draws that draft's editor in place of its words, and its neighbour stays readable", () => {
    e.setTiddler({ title: DRAFT, "draft.of": SECTION, "draft.title": SECTION, text: "The entry's words, mended." });
    const html = section(SECTION);
    expect(html).toMatch(/<section class="lar-ahu lar-ahu-filled lar-ahu-editing"/);
    expect(html).toMatch(/<textarea[^>]*>The entry&#39;s words, mended\.<\/textarea>|<textarea[^>]*>The entry's words, mended\.<\/textarea>/);
    expect(html).not.toContain("The entry's words.<");
    // The section keeps its mark above the editor, and draws no second pencil while its draft stands open.
    expect(html).toContain("lar-ahu-slot");
    expect(html).not.toContain("lar-mark-pencil");
    const beside = section(OTHER);
    expect(beside).toContain("The close's words.");
    expect(beside).not.toContain("<textarea");
    drop(DRAFT);
  });

  test("the editor's foot offers done and cancel, each leaving the river alone, and says where the draft began", () => {
    e.setTiddler({ title: DRAFT, "draft.of": SECTION, "draft.title": SECTION, text: "x" });
    const html = section(SECTION), foot = html.match(/<div class="lar-ahu-edit-foot">[\s\S]*?<\/div><\/div>/)?.[0] ?? "";
    expect(foot).toMatch(/<button[^>]*class="[^"]*lar-ahu-done/);
    expect(foot).toMatch(/<button[^>]*class="[^"]*lar-ahu-cancel/);
    expect(plain(foot)).toContain("began from first-seed#/entry");
    const edit = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/ahu/edit")!;
    expect(edit.match(/\$message="tm-save-tiddler"[^/]*suppressNavigation="yes"/g)).toHaveLength(1);
    expect(edit.match(/\$message="tm-cancel-tiddler"[^/]*suppressNavigation="yes"/g)).toHaveLength(1);
    drop(DRAFT);
  });

  test("editing follows the dial: up to arc the box alone, at theme the core's whole edit frame, whose save and cancel leave the river alone", () => {
    e.setTiddler({ title: DRAFT, "draft.of": SECTION, "draft.title": SECTION, text: "x", tags: "garden" });
    const LENS = "$:/temp/lares/aperture/$:/StoryList";
    for (const grain of ["measure", "arc"]) {
      e.setTiddler({ title: LENS, text: grain });
      const html = section(SECTION);
      expect(html, grain).toContain("<textarea");
      expect(html, grain).toContain("lar-ahu-edit-foot");
      expect(html, grain).not.toContain("tc-edit-tags");
      expect(html, grain).not.toContain("tc-tiddler-edit-frame");
    }
    e.setTiddler({ title: LENS, text: "theme" });
    const whole = section(SECTION);
    // The vendored core's own frame, every segment: the toolbar, the title, the tags, the type, the fields, the box.
    expect(whole).toContain("tc-tiddler-edit-frame");
    for (const part of ["tc-tiddler-controls", "tc-edit-tags", "tc-edit-type-selector", "tc-edit-fields", "<textarea"]) expect(whole, part).toContain(part);
    expect(whole).toContain(">garden<");
    // The core's frame carries done and cancel itself, so the section's own foot rests.
    expect(whole).not.toContain("lar-ahu-edit-foot");
    const edit = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/ahu/edit")!;
    expect(edit).toContain("<$messagecatcher $tm-save-tiddler=<<lar-ahu-done>> $tm-cancel-tiddler=<<lar-ahu-cancel>>>");
    expect(edit).not.toContain("$tm-delete-tiddler");
    drop(LENS);
    drop(DRAFT);
  });

  test("a page drawn from another wiki, and a static draw, open no editor", () => {
    e.setTiddler({ title: DRAFT, "draft.of": SECTION, "draft.title": SECTION, text: "x" });
    expect(section(SECTION, (body) => `<$let lar-wiki="herm">${body}</$let>`)).not.toContain("<textarea");
    expect(section(SECTION, (body) => `<$let tv-config-static="yes">${body}</$let>`)).not.toContain("<textarea");
    drop(DRAFT);
  });

  test("COST: the section asks the field index one question and walks no store", () => {
    const text = e.wiki.getTiddlerText(SECTION_TEMPLATE)!;
    expect(text).toContain("{{{ [field:draft.of<currentTiddler>");
    const all = e.wiki.each as unknown as { byField?: (name: string, value: string) => string[] | null };
    if (!all.byField) return;
    const own = all.byField, asked: string[][] = [];
    all.byField = (name, value) => { asked.push([name, value]); return own(name, value); };
    try { section(SECTION); } finally { all.byField = own; }
    expect(asked).toEqual([["draft.of", SECTION]]);
  });
});

describe.skipIf(wikiSkip)(`a draft's foot line${skipNote}`, () => {
  test("the edit frame closes on where the draft began, where it lands when that differs, and where that page rests as the house answers", async () => {
    const e = await bootTestWiki();
    e.setTiddler({ title: PAGE, text: "seed" });
    e.setTiddler({ title: "Draft of 'x'", "draft.of": PAGE, "draft.title": "lar:///ha.ka.ba/garden/notes/moved", text: "seed" });
    const seat = e.wiki as unknown as { bagOf?: (title: string) => string | null };
    seat.bagOf = () => "lar:///ha.ka.ba/wikis/daemon/working";
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="Draft of 'x'"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>` });
    const html = e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
    delete seat.bagOf;
    const foot = html.match(/<div class="lar-draft-foot">[\s\S]*?<\/div>/)?.[0] ?? "";
    expect(foot.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()).toBe("began from first-seed · lands at moved · rests in working");
    expect(foot).toContain(`title="lar:///ha.ka.ba/wikis/daemon/working"`);
    expect(html.indexOf(`<div class="lar-draft-foot">`)).toBeGreaterThan(html.indexOf("tc-edit-fields"));
  });

  test("the foot names no layer in its own text: the house's answer supplies the word", () => {
    const text = readFileSync(new URL("../tiddlers-lararium/drafts/frame-draft-foot.tid", import.meta.url), "utf8");
    expect(text.slice(text.indexOf("-->"))).not.toMatch(/kahua|working|private|personal/);
    expect(text).toContain("lar.bag[]");
  });
});
