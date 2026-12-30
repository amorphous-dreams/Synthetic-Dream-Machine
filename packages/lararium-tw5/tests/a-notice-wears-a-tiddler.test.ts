/**
 * A NOTICE WEARS A TIDDLER. A module that raises a notice lays facts in fields; the words a person reads live in one dress tiddler a
 * kind, which the notice's text transcludes (`notice-dress.ts`). TiddlyWiki's own alert template draws it, so the same words show on
 * the core's rail and on the house's board, and a person may override a dress like any shadow tiddler.
 *
 * Meme: lar:///ha.ka.ba/course/a-notice-wears-a-tiddler-not-a-string
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { NOTICE_DRESS_PREFIX, dressOf } from "../src/notice-dress.js";
import { leftDraftAlert } from "../src/left-draft.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

describe.skipIf(!!wikiSkip)(`a notice wears a tiddler${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  /** One notice drawn through the core's own alert template. */
  const drawn = (title: string): string => {
    const tw = e.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="""${title}"""><$transclude $tiddler="$:/core/ui/AlertTemplate" $mode="block"/></$tiddler>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    return host.innerHTML as string;
  };

  test("every dress the house ships stands as a shadow tiddler under one tag, named by its kind", () => {
    const dresses = e.wiki.filterTiddlers("[all[shadows]tag[$:/tags/lares/NoticeDress]]");
    expect(dresses.sort()).toEqual(["covered-words", "delete-left-a-draft", "own-copy"].map((kind) => NOTICE_DRESS_PREFIX + kind));
    for (const title of dresses) expect(e.wiki.getTiddler(title)!.fields["notice-kind"]).toBe(title.slice(NOTICE_DRESS_PREFIX.length));
  });

  test("a notice that lays facts alone draws its dress's words through the core's alert template", () => {
    e.setTiddler(leftDraftAlert({ page: "Tide Table", draft: "Draft of 'Tide Table'" }) as Record<string, string>);
    const html = drawn("$:/temp/lares/alert/left-draft/Draft of 'Tide Table'");
    expect(e.wiki.getTiddlerText("$:/temp/lares/alert/left-draft/Draft of 'Tide Table'")).toBe(dressOf("delete-left-a-draft"));
    expect(html).toContain("Someone changed Tide Table just before your delete.");
    expect(html).toContain("Open the draft");
    e.wiki.deleteTiddler("$:/temp/lares/alert/left-draft/Draft of 'Tide Table'");
  });

  test("a person's own copy of a dress changes the words every notice of that kind shows", () => {
    const dress = NOTICE_DRESS_PREFIX + "delete-left-a-draft";
    e.setTiddler(leftDraftAlert({ page: "Tide Table", draft: "D" }) as Record<string, string>);
    e.setTiddler({ title: dress, text: "Kept words of <$text text={{!!page}}/> wait in a draft." });
    expect(drawn("$:/temp/lares/alert/left-draft/D")).toContain("Kept words of Tide Table wait in a draft.");
    e.wiki.deleteTiddler(dress); e.wiki.deleteTiddler("$:/temp/lares/alert/left-draft/D");
    expect(e.wiki.isShadowTiddler(dress)).toBe(true);
  });
});
