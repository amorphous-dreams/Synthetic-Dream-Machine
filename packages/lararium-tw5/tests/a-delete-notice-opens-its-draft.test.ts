/**
 * A DELETE THAT LEFT A DRAFT SAYS SO IN PLAIN WORDS, WITH ONE PRESS TO THE DRAFT. Somebody wrote on a page, a person's delete had not
 * met those words, and the house kept them whole as a draft (`left-draft.ts`). The notice names the page, says where the words wait,
 * and carries one button that opens that draft by TiddlyWiki's own navigation. It draws on the house's notices board like every
 * other notice that carries `alert-kind`.
 *
 * Meme: lar:///ha.ka.ba/kina/a-delete-covers-words-in-silence
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { leftDraftAlert, leftDraftAlertTitle } from "../src/left-draft.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BOARD = "lar:///ha.ka.ba/lararium/tw5/ui/notices-board", GLYPH = "lar:///ha.ka.ba/lararium/templates/hud/glyph";
/** One turn of the loop: every microtask and every change event TiddlyWiki queued has run. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe.skipIf(!!wikiSkip)(`a delete's notice opens its draft${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  test("the notice names the page, says the words wait as a draft, and its one button leads to that draft", async () => {
    const page = "Tide Table", draft = "Draft of 'Tide Table' by a-reader";
    e.setTiddler(leftDraftAlert({ page, draft }) as Record<string, string>);
    const tw = e.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$transclude $tiddler="${GLYPH}" $mode="inline"/><$transclude $tiddler="${BOARD}" $mode="block"/>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    tw.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes, host, null));
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const button = (cls: string): any => all(root).find((widget) => widget.parseTreeNode?.type === "button" && String(widget.domNodes?.[0]?.getAttribute?.("class") ?? "").includes(cls));
    await turn();
    const mark = button("lar-notices-mark");
    expect(mark, "the corner's mark").toBeTruthy();
    mark.domNodes[0].getBoundingClientRect ??= () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
    if (mark.actions) mark.invokeActionString(mark.actions, mark, {});
    mark.invokeActions(mark, {});
    await turn();
    const html = host.innerHTML as string;
    expect(html).toContain(`data-lar-alert-kind="delete-left-a-draft"`);
    expect(html).toContain("Someone changed Tide Table just before your delete.");
    expect(html).toContain("Their words wait as a draft. Read them, then keep or delete it.");
    const open = button("lar-open-left-draft");
    expect(open, "one button that opens the draft").toBeTruthy();
    expect([open.to, open.domNodes[0].textContent]).toEqual([draft, "Open the draft"]);
    e.wiki.deleteTiddler(leftDraftAlertTitle(draft));
  });
});
