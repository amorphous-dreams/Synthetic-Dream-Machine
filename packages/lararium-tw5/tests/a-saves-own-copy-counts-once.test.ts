/**
 * A SAVE TO ANOTHER WIKI LAYS ITS OWN COPY AS A DRAFT, titled with a digest at the end, and drops it as the answer lands. While
 * the page's wait stands, the wait mark counts that save, so the three draft views pass the copy by. A person's own draft counts.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const HUD = "lar:///ha.ka.ba/lararium/templates/hud/", PAGE = "lar://lararium/#Log";
const PLAIN = `Draft of '${PAGE}' by ahi`, COPY = `${PLAIN} #1a2b3c4d`, KEPT = `${PLAIN} 2`, WAIT = `$:/temp/lares/far-waits/${PAGE}`;

describe.skipIf(!!wikiSkip)(`a save's own copy counts once${skipNote}`, () => {
  let e: TW5Engine;
  const made: string[] = [];
  const put = (fields: Record<string, string>): void => { made.push(fields["title"]!); e.setTiddler(fields); };
  const draw = (title: string): string => {
    e.setTiddler({ title: "$:/temp/test/views", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/views");
  };
  // The glyph's own button alone: the wait mark beside it carries a count of its own.
  const count = (): string | undefined => /class="lar-hud-count"[^>]*>(\d+)</.exec(/data-lar-hud="glyph".*?<\/button>/s.exec(draw(`${HUD}glyph`))?.[0] ?? "")?.[1];
  const panel = (): string => draw(`${HUD}panel`);
  const lines = (): number => (draw("$:/core/ui/PageTemplate/drafts").match(/class="lar-draft-line"/g) ?? []).length;
  const views = (): { count: string | undefined; listed: boolean; owesNothing: boolean; lines: number } => {
    const html = panel();
    return { count: count(), listed: html.includes("lar-hud-drafts"), owesNothing: html.includes("This page owes the house nothing."), lines: lines() };
  };
  const copy = (): void => put({ title: COPY, "draft.of": PAGE, "draft.title": PAGE, text: "words on their way" });
  const wait = (): void => put({ title: WAIT, wait: "saving Log in lararium", text: "" });
  const person = (): void => put({ title: PLAIN, "draft.of": PAGE, "draft.title": PAGE, text: "a person typing" });

  beforeAll(async () => { e = await bootTestWiki(); });
  beforeEach(() => {
    for (const title of made.splice(0)) e.wiki.deleteTiddler(title);
    put({ title: "$:/temp/lares/faces/reading", known: "yes", drawn: "here", text: "" });
    put({ title: "$:/temp/lares/aperture/hud", text: "arc" });
  });

  test("a copy whose page waits: all three views pass it by", () => {
    copy(); wait();
    expect(views()).toEqual({ count: undefined, listed: false, owesNothing: true, lines: 0 });
  });

  test("the same copy with no wait counts as an ordinary draft", () => {
    copy();
    expect(views()).toEqual({ count: "1", listed: true, owesNothing: false, lines: 1 });
  });

  test("a person's plain-titled draft of a waiting page counts", () => {
    person(); wait();
    expect(views()).toEqual({ count: "1", listed: true, owesNothing: false, lines: 1 });
  });

  test("a person's draft beside a waiting copy of one page counts one", () => {
    person(); copy(); wait();
    expect(views()).toEqual({ count: "1", listed: true, owesNothing: false, lines: 1 });
  });

  test("a kept copy of a waiting page stands in the list and line, and joins no count", () => {
    put({ title: KEPT, "draft.of": PAGE, "draft.title": PAGE, "lar-conflict-words": "yes", text: "the other hand's words" }); wait();
    expect(views()).toEqual({ count: undefined, listed: true, owesNothing: true, lines: 1 });
  });

  test("the drafts this face owns stay whole under the reading the notices use", () => {
    copy(); wait();
    expect(e.wiki.filterTiddlers("[all[tiddlers]has[draft.of]lar.draft.mine[]]")).toEqual([COPY]);
  });
});
