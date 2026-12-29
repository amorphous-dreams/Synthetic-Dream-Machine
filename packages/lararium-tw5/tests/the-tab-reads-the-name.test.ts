/**
 * THE TAB READS THE NAME, AND NO SAVE BUTTON STANDS. The browser tab's title says the name of the page a person last opened, down
 * the frame's gradient, then the wiki's word (the site's title where the page knows no wiki word). Nothing saves on this page:
 * writes cross to the house by the port, and the saving line says what still travels. So the core's save button, with its
 * dirty mark, leaves the page controls.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", FACE = "lar:///ha.ka.ba/lararium/tw5/layout/face";

describe.skipIf(wikiSkip)(`the tab reads the name${skipNote}`, () => {
  let e: TW5Engine;
  const tab = (): string => e.wiki.renderTiddler("text/plain", "$:/core/wiki/title").replace(/\s+/g, " ").trim();
  const remove = (title: string): void => (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title);

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: NOTE, text: "Seed words." });
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/ledger/first-frost", "lar-name": "First Frost", text: "x" });
  });

  test("with no page opened the tab reads the site's title", () => {
    expect(tab()).toBe("Lararium");
  });

  test("the tab leads with the name of the page last opened", () => {
    e.setTiddler({ title: "$:/HistoryList", "current-tiddler": NOTE, text: "" });
    expect(tab()).toBe("first-seed · Lararium");
    e.setTiddler({ title: "$:/HistoryList", "current-tiddler": "lar:///ha.ka.ba/garden/ledger/first-frost", text: "" });
    expect(tab()).toBe("First Frost · Lararium");
    e.setTiddler({ title: "$:/HistoryList", "current-tiddler": "Room 4", text: "" });
    expect(tab()).toBe("Room 4 · Lararium");
  });

  test("the wiki's word follows the name where the page knows it", () => {
    e.setTiddler({ title: "$:/temp/lares/wikis", here: "daemon" });
    expect(tab()).toBe("Room 4 · daemon");
    remove("$:/temp/lares/wikis");
  });

  test("under the face layout the tab follows the face's own history", () => {
    e.setTiddler({ title: "$:/layout", text: FACE });
    e.setTiddler({ title: "$:/lares/history/face", "current-tiddler": NOTE, text: "" });
    expect(tab()).toBe("first-seed · Lararium");
    remove("$:/layout");
    remove("$:/lares/history/face");
  });

  test("where no house surface stands, the core's save button stands among the page controls", () => {
    const controls = e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/PageControls]]") as string[];
    expect(controls.length).toBeGreaterThan(5);
    expect(controls).toContain("$:/core/ui/Buttons/save-wiki");
  });
});
