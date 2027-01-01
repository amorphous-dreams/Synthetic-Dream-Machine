/**
 * A STANDING WAIT STANDS QUIET. While the vessel holds a wait, the page draws a small mark beside the corner glyph and nothing over the
 * river; a person's press opens the board beside the mark, with each wait's words and its end button, and a second press shuts it.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { nameThing } from "@lararium/mesh/place-book";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BOARD = "lar:///ha.ka.ba/lararium/tw5/ui/wait-board", GLYPH = "lar:///ha.ka.ba/lararium/templates/hud/glyph", OPEN = "$:/temp/lares/waits-open";
const KEY = "26960eae95d842301b503f84ec73e94a1ae6ccb9ca406cd3c24625cd78a08b05";

describe.skipIf(!!wikiSkip)(`a standing wait${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  /** The board and the glyph, drawn once and redrawn by the wiki's own changes, with a press on the first button that matches. */
  const surface = () => {
    const tw = e.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$transclude $tiddler="${GLYPH}" $mode="inline"/><$transclude $tiddler="${BOARD}" $mode="block"/>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const redraw = async (): Promise<void> => { await new Promise((done) => setTimeout(done, 5)); root.refresh(tw.wiki.changedTiddlers ?? {}, host, null); };
    tw.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes, host, null));
    return {
      html: () => host.innerHTML as string,
      press: async (cls: string): Promise<void> => {
        const button = all(root).find((widget) => widget.parseTreeNode?.type === "button" && String(widget.domNodes?.[0]?.getAttribute?.("class") ?? "").includes(cls));
        expect(button, `a button of class ${cls}`).toBeTruthy();
        button.domNodes[0].getBoundingClientRect ??= () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
        if (button.actions) button.invokeActionString(button.actions, button, {});
        button.invokeActions(button, {});
        await redraw();
      },
    };
  };
  const stand = (wait: string, words: string): void => { e.setTiddler({ title: `$:/temp/lares/waits/${wait}`, wait, "waits-on": words, blocker: "", ends: "its wait ends by name", console: "lares vessel end " + wait }); };
  const drop = (title: string): void => (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title);

  test("with no wait, no mark and no board", () => {
    const html = surface().html();
    expect([html.includes("lar-waits-mark"), html.includes("lar-wait-board")]).toEqual([false, false]);
  });

  test("a wait draws one mark and no board; a press opens the board beside it, a second shuts it, and the long key reads short", async () => {
    stand("island", `1 face change (${KEY}:bags)`);
    const drawn = surface();
    await new Promise((done) => setTimeout(done, 5));
    expect([drawn.html().includes("lar-waits-mark"), drawn.html().includes("lar-wait-board"), drawn.html().includes("tc-alerts")]).toEqual([true, false, false]);
    expect(drawn.html()).toContain(`aria-label="1 wait stands: 1 face change (26960eae…:bags)"`);
    await drawn.press("lar-waits-mark");
    const html = drawn.html();
    expect(html).toContain('data-lar-wait-end="island"');
    expect(html).toContain("end this wait");
    expect(html).toMatch(/its end: its wait ends by name/);
    expect(html).toContain("or at the console:");
    expect(html).toContain("26960eae…:bags");
    expect(html).toContain(`title="1 face change (${KEY}:bags)"`);
    expect(html.replace(/title="[^"]*"/g, "")).not.toContain(KEY);
    await drawn.press("lar-waits-mark");
    expect(drawn.html()).not.toContain("lar-wait-board");
  });

  test("RED a wiki still opening goes by the reader's own word, and says what holds it", async () => {
    const own = mintFace(), kitchen = mintThing(own.id), work = mintThing(own.id), garden = mintThing(own.id), twins = [mintThing(own.id), mintThing(own.id)], stranger = `id-${"m".repeat(26)}`;
    const realms = [nameThing({ ...kitchen, word: "kitchen", names: "realm" }), nameThing({ ...work, word: "work", names: "realm" })];
    const pages = [nameThing({ ...own, word: "mine", names: "face" }), ...realms, nameThing({ ...garden, word: "garden", names: "wiki" }),
      ...twins.map((twin, at) => ({ ...nameThing({ ...twin, word: "notes", names: "wiki" }), tags: realms[at]!.title }))];
    for (const page of pages) e.setTiddler({ ...page });
    const wait = `wiki/${garden.id}`, held = (one: string) => `no device linked to this one now holds the working layer of ${one}`;
    e.setTiddler({ title: `$:/temp/lares/waits/${wait}`, wait, "waits-on": "its wake", ends: "its wait ends by name", blocker: [garden.id, twins[0]!.id, twins[1]!.id, stranger].map(held).join("; ") });
    const drawn = surface();
    await drawn.press("lar-waits-mark");
    const html = drawn.html(), read = html.replace(/(title|data-lar-wait(-end)?|aria-label)="[^"]*"/g, "");
    expect(read).toContain("wiki/garden");
    expect(read, "a word two wikis share shows each address; an id with no word stays as said").toContain(["garden", "kitchen:lar://notes/", "work:lar://notes/", stranger].map(held).join("; "));
    expect(html, "the button still ends the wait by its own name").toContain(`data-lar-wait-end="${wait}"`);
    const list = (e.$tw as any).wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\n<$transclude $tiddler="lar:///ha.ka.ba/lararium/tw5/ui/page-waits" $mode="block"/>`);
    expect(list).toContain("wiki/garden waits on its wake");
    drop(`$:/temp/lares/waits/${wait}`); for (const page of pages) drop(page.title); drop(OPEN);
  });

  test("a wait that arrives while the board stands open shuts it, so no new thing covers the page unasked", async () => {
    stand("island", "the island's wake");
    const drawn = surface();
    await drawn.press("lar-waits-mark");
    expect(drawn.html()).toContain("lar-wait-board");
    stand("store", "the store another tab holds");
    await new Promise((done) => setTimeout(done, 5));
    expect(drawn.html()).not.toContain("lar-wait-board");
    expect(drawn.html()).toContain("2 waits stand");
    drop("$:/temp/lares/waits/island"); drop("$:/temp/lares/waits/store"); drop(OPEN);
  });
});
