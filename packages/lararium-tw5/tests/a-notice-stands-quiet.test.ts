/**
 * THE HOUSE'S NOTICES STAND QUIET. An alert that carries `alert-kind` leaves the core's fixed rail: the corner draws one mark with their
 * count, a person's press lists them beside it with each one's own buttons, and nothing covers the river unasked. Every other alert keeps
 * the core's rail. The shelved core body's digest stays pinned, so a core that changes its alerts says so here.
 */
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { seatStockPage } from "../src/page-stand.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BOARD = "lar:///ha.ka.ba/lararium/tw5/ui/notices-board", GLYPH = "lar:///ha.ka.ba/lararium/templates/hud/glyph";
const RAIL = "$:/core/ui/PageTemplate/alerts";
/** One turn of the loop: every microtask and every change event TiddlyWiki queued has run. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe.skipIf(!!wikiSkip)(`the house's notices${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });

  /** The board and the glyph, drawn once and redrawn by the wiki's own changes, with a press on the first button that matches. */
  const surface = (text = `<$transclude $tiddler="${GLYPH}" $mode="inline"/><$transclude $tiddler="${BOARD}" $mode="block"/>`) => {
    const tw = e.$tw as any;
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${text}`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const redraw = async (): Promise<void> => { await turn(); root.refresh(tw.wiki.changedTiddlers ?? {}, host, null); };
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
  const notice = (kind: string, layer: string): void => { e.setTiddler({ title: `$:/temp/lares/alert/${kind}/${layer}`, tags: "$:/tags/Alert", component: "lararium", "alert-kind": kind,
    text: `words of ${kind} <$button class="probe-act"><$action-setfield $tiddler="$:/temp/probe" text="pressed ${kind}"/>act</$button>` }); };

  test("the core's rail keeps every alert the house does not dress, and passes its notices by", () => {
    notice("own-copy", "a");
    e.setTiddler({ title: "$:/temp/probe/core", tags: "$:/tags/Alert", component: "core", text: "a core line" });
    const rail = surface(`{{${RAIL}}}`).html();
    expect([rail.includes("a core line"), rail.includes("words of own-copy")]).toEqual([true, false]);
    expect(e.wiki.filterTiddlers(`[all[shadows+tiddlers]tag[$:/tags/PageTemplate]]`)).toContain(RAIL);
    e.wiki.deleteTiddler("$:/temp/probe/core"); e.wiki.deleteTiddler("$:/temp/lares/alert/own-copy/a");
  });

  test("a notice draws one mark with its count and no board; a press lists it, and its own button still fires", async () => {
    notice("still-stands", "a"); notice("shipped-stands", "b");
    const drawn = surface();
    await turn();
    expect([drawn.html().includes("lar-notices-mark"), drawn.html().includes("lar-notices-board"), drawn.html().includes("words of")]).toEqual([true, false, false]);
    expect(drawn.html()).toContain(`aria-label="2 notices stand"`);
    await drawn.press("lar-notices-mark");
    expect(drawn.html()).toContain("words of still-stands");
    expect(drawn.html()).toContain(`data-lar-alert-kind="shipped-stands"`);
    await drawn.press("probe-act");
    expect(e.wiki.getTiddlerText("$:/temp/probe")).toMatch(/^pressed /);
    notice("covered-words", "c");
    await turn();
    expect(drawn.html(), "a notice that arrives under an open board shuts it").not.toContain("lar-notices-board");
    expect(drawn.html()).toContain("3 notices stand");
  });

  test("the reload bar and the notices wear the house's sheet, clear of the river's top left", () => {
    const sheet = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/hud/style")!;
    expect(sheet).toMatch(/\.tc-plugin-reload-warning \{[^}]*left: auto;/);
    expect(sheet).toMatch(/\.lar-notices-board[^{]*\{[^}]*right: 0\.6em;/);
  });

  const ALERTS = "[all[tiddlers]tag[$:/tags/Alert]]";
  const clear = (): void => { for (const title of [...e.wiki.filterTiddlers(ALERTS), "$:/temp/lares/notices-open", "$:/temp/lares/canon/standing"]) (e.wiki as unknown as { deleteTiddler(t: string): void }).deleteTiddler(title); };

  test("a refused file's notice names the file, the page it belongs to and the bag, over the reason", async () => {
    clear();
    e.setTiddler({ title: "$:/temp/lares/alert/refused-file//w/a note.tid", tags: "$:/tags/Alert", component: "lararium", "alert-kind": "refused-file", path: "/w/a note.tid", uri: "lar:///ha.ka.ba/notes/one", bag: "lar:///ha.ka.ba/bags/working", text: "the header holds two titles" });
    const drawn = surface();
    await turn();
    await drawn.press("lar-notices-mark");
    const said = drawn.html().replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    expect(said).toContain("The house left this file as you saved it: /w/a note.tid");
    expect(said).toContain("ha.ka.ba/notes/one");
    expect(said).toContain("ha.ka.ba/bags/working");
    expect(said).toContain("the header holds two titles");
    expect(surface(`{{${RAIL}}}`).html()).not.toContain("two titles");
    clear();
  });

  test("a hand act's state leaves the core's top rail for the house's own corner, and a waiting ask hides it", async () => {
    clear();
    e.setTiddler({ title: "$:/temp/lares/hand/vault rekey", tags: "$:/tags/Alert", component: "hand act", act: "vault rekey", state: "asking", text: "vault rekey: asking" });
    const html = surface(`{{${RAIL}}}`).html();
    const [core, hand] = html.split("lar-hand-rail");
    expect([core!.includes("vault rekey: asking"), hand?.includes("vault rekey: asking")]).toEqual([false, true]);
    const sheet = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/hud/style")!;
    expect(sheet).toMatch(/\.tc-alerts\.lar-ask-rail,\s*\.tc-alerts\.lar-hand-rail \{[^}]*top: auto;[^}]*left: auto;[^}]*right: 0\.6em;[^}]*bottom: 0\.6em;/);
    expect(sheet).toMatch(/body:has\(\.lar-ask-rail \.ceremony-ask\) \.lar-hand-rail \{ display: none; \}/);
    clear();
  });

  test("the notices board and the reload bar stand at the foot of the page, clear of the sidebar's title and the corner mark", () => {
    const sheet = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/hud/style")!;
    for (const box of [".lar-notices-board", ".tc-plugin-reload-warning"]) {
      const rule = new RegExp(`\\n\\${box} \\{[^}]*\\}`).exec(sheet)![0];
      expect(rule).toMatch(/top: auto;/);
      expect(rule).toMatch(/bottom: 0\.6em;/);
    }
  });

  test("a far page's own window draws the whole frame with its toolbar and its wiki's question; a page of the face keeps the core's window", () => {
    const WINDOW = "$:/core/templates/single.tiddler.window";
    const source = e.wiki.getTiddlerText(WINDOW)!;
    expect(source).toContain("lar:///ha.ka.ba/lararium/tw5/ui/address-tiddler");
    expect(source).toContain("lar:///ha.ka.ba/lararium/tw5/ui/far-questions");
    expect(source).toContain("$:/core/ui/ViewTemplate/body");
    const shelved = (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: { text: string } } }).getSubTiddler("$:/core", WINDOW).fields.text;
    expect(createHash("sha256").update(shelved).digest("hex")).toBe("4cb81efa4f78e458712a1501c412067a94ba6dfc27121adb6f92828a6184e066");
  });

  test("the reload bar says in the house's words what a reload runs, holds the refresh button and offers no save", () => {
    e.setTiddler({ title: "$:/status/RequireReloadDueToPluginChange", text: "yes" });
    const html = surface(`{{$:/core/ui/PageTemplate/pluginreloadwarning}}`).html();
    expect(html).toContain("The code you approved runs once this page reloads");
    expect(html).toContain(`aria-label="refresh"`);
    expect(html).not.toContain("save-wiki");
    expect(html).not.toContain("save changes");
    expect(html).toContain(`<span class="lar-reload-rested">Everything you wrote already rests in the house.</span>`);
    expect(html).toContain(`<span class="lar-reload-owed">Some words still wait in this page: let them land before you reload.</span>`);
    // The stylesheet shows one of the two by the core's own dirty class on the body.
    const sheet = e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/hud/style")!;
    expect(sheet).toMatch(/\.lar-reload-owed \{ display: none; \}/);
    expect(sheet).toMatch(/body\.tc-dirty \.lar-reload-owed \{ display: inline; \}/);
    expect(sheet).toMatch(/body\.tc-dirty \.lar-reload-rested \{ display: none; \}/);
    (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler("$:/status/RequireReloadDueToPluginChange");
  });

  test("words that wait in a wiki beside keep the core's dirty state, so the body says a reload would lose them", () => {
    const tw = e.$tw as any, held = tw.saverHandler, lares = (tw.lares ??= {});
    let beside: string[] = [];
    const saver = { isDirty: () => false, updateDirtyStatus: () => {} };
    tw.saverHandler = saver; lares.wikis = { unkept: () => beside };
    const seated = seatStockPage({ tw, here: "daemon", unkept: () => [], onRefused: () => () => {}, onRested: () => () => {}, call: async () => ({ status: "answered", answer: {} }) });
    try {
      expect(saver.isDirty()).toBe(false);
      beside = ["lar://camp/#Room%204"];
      expect(saver.isDirty()).toBe(true);
    } finally { seated.close(); tw.saverHandler = held; delete lares.wikis; }
  });

  test("the shelved core's rail holds the body this one was cut from", () => {
    const shelved = (e.wiki as unknown as { getSubTiddler(plugin: string, title: string): { fields: { text: string } } }).getSubTiddler("$:/core", RAIL).fields.text;
    expect(createHash("sha256").update(shelved).digest("hex")).toBe("c22050b05b3b6c9cfcc68aa35dd3d835a1863cb32a94c8f8aa19eaa459c323d7");
  });
});
