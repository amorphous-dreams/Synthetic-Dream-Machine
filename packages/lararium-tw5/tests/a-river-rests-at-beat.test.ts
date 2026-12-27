/**
 * A RIVER RESTS AT BEAT. One operator, `lar.lens`, answers the grain a window draws a page at; the frame wears that grain as a
 * class, so a card dresses as a card. Where a river rests, the page under reading (the window's history list names it) stands
 * whole and every other page folds to a card whose press opens it. "Fold others" rests the river; the same press lets it run.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import type { TW5Engine } from "../src/tw5-vm.js";
import { deserializeCarrier } from "../src/deserializer.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ROOT = "lar:///ha.ka.ba/garden/notes/first-seed", PLAIN = "lar:///ha.ka.ba/garden/notes/second", RECORD = "$:/config/garden/depth";
const FOLD = "$:/core/ui/Buttons/fold-others";
const body = ["```toml meta", `title = "${ROOT}"`, 'type = "text/memetic-wikitext+tiddlywiki"', "```", "", "! First seed", "", "<<~ ahu slot=`#/entry`>>", "", "Seed words open the page.", "", "<<~/ahu>>"].join("\n");

describe.skipIf(wikiSkip)(`a river rests at beat${skipNote}`, () => {
  let e: TW5Engine;
  const set = (title: string, text: string | null, more: Record<string, string> = {}): void => {
    if (text === null) (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(title); else e.setTiddler({ title, text, ...more });
  };
  const draw = (inner: string, story = "$:/StoryList", history = "$:/HistoryList"): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let tv-story-list="${story}" tv-history-list="${history}">${inner}</$let>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const page = (title: string, story?: string, history?: string): string => draw(`<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>`, story, history);
  const ask = (title: string, part = ""): string => draw(`<$text text={{{ [[${title}]lar.lens[${part}]] +[join[ ]] }}}/>`).replace(/<[^>]*>/g, "").trim();
  const frame = (html: string): string => html.match(/<div[^>]*class="([^"]*tc-tiddler-frame[^"]*)"/)![1]!;
  const rest = (reading: string | null): void => { set("$:/temp/lares/river/$:/StoryList", reading === null ? null : "rests"); set("$:/HistoryList", reading === null ? null : "", reading === null ? {} : { "current-tiddler": reading }); };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

  beforeAll(async () => {
    e = await bootTestWiki();
    for (const record of deserializeCarrier(frameCarrier({ head: { uri: ROOT, namespace: "⊙" }, body }), { title: ROOT }).records) e.setTiddler(record as Record<string, string>);
    e.setTiddler({ title: PLAIN, text: "The second note's first block.\n\nIts second block.", tags: "garden" });
    e.setTiddler({ title: RECORD, text: "3" });
  });

  test("`lar.lens` answers arc where nothing speaks, the face's default, then the window's own stop", () => {
    expect(ask(ROOT)).toBe("arc");
    set("$:/config/lares/aperture", "measure");
    expect(ask(ROOT)).toBe("measure");
    set("$:/temp/lares/aperture/$:/StoryList", "pulse");
    expect(ask(ROOT)).toBe("pulse");
    set("$:/temp/lares/aperture/$:/StoryList", "whole");
    expect(ask(ROOT)).toBe("measure");
    set("$:/temp/lares/aperture/$:/StoryList", null); set("$:/config/lares/aperture", null);
    expect(() => ask(ROOT, "open")).toThrow(/no such part/);
  });

  test("the frame wears the grain its kind draws at as a class", () => {
    expect(frame(page(ROOT))).toContain("lar-at-arc");
    set("$:/temp/lares/aperture/$:/StoryList", "beat");
    expect(frame(page(ROOT))).toContain("lar-at-beat");
    expect(frame(page(ROOT))).not.toContain("lar-folded");
    expect(frame(page(RECORD))).toContain("lar-at-beat");
    set("$:/temp/lares/aperture/$:/StoryList", "measure");
    expect(frame(page(RECORD))).toContain("lar-at-arc");
    expect(ask(RECORD, "drawn")).toBe("arc");
    expect(ask(RECORD)).toBe("measure");
    set("$:/temp/lares/aperture/$:/StoryList", null);
  });

  test("in a resting river the page under reading stands whole and every other folds to a card with one press that opens it", () => {
    rest(ROOT);
    try {
      expect(ask(ROOT)).toBe("arc");
      expect(ask(PLAIN)).toBe("beat");
      expect(ask(PLAIN, "folded")).toBe(PLAIN);
      expect(ask(ROOT, "folded")).toBe("");
      const whole = page(ROOT), card = page(PLAIN);
      expect(frame(whole)).toContain("lar-at-arc");
      expect(plain(whole)).toContain("Seed words open the page.");
      expect(whole).not.toContain("lar-beat-open");
      expect(frame(card)).toMatch(/lar-at-beat.*lar-folded|lar-folded.*lar-at-beat/);
      expect(plain(card)).toContain("first block.");
      expect(plain(card)).not.toContain("Its second block.");
      expect(card).toMatch(/<button[^>]*class="[^"]*lar-beat-open[^"]*"/);
      const record = page(RECORD);
      expect(frame(record)).toMatch(/lar-at-beat.*lar-folded|lar-folded.*lar-at-beat/);
      expect(record).toMatch(/<button[^>]*class="[^"]*lar-beat-open[^"]*"/);
    } finally { rest(null); }
  });

  test("another window's river runs on, and a lens at pulse folds to pulse", () => {
    rest(ROOT);
    try {
      expect(frame(page(PLAIN, "$:/other/story", "$:/other/history"))).toContain("lar-at-arc");
      set("$:/temp/lares/aperture/$:/StoryList", "pulse");
      expect(ask(PLAIN)).toBe("pulse");
      set("$:/temp/lares/aperture/$:/StoryList", "theme");
      expect(ask(PLAIN)).toBe("beat");
      expect(ask(ROOT)).toBe("theme");
    } finally { rest(null); set("$:/temp/lares/aperture/$:/StoryList", null); }
  });

  test("two keys turn the main window's dial one stop, and rest at the ends", () => {
    const wiki = e.wiki as unknown as { makeWidget(parser: unknown, options?: object): { render(parent: unknown, next: null): void; invokeActionString(actions: string, trigger: unknown, event: unknown, variables: object): void }; parseTiddler(title: string): unknown; getTiddler(title: string): { fields: Record<string, string> } | undefined; getTiddlerText(title: string): string | undefined };
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
    const press = (way: string): string | undefined => {
      const title = `lar:///ha.ka.ba/lararium/templates/frame/dial/${way}`;
      expect(wiki.getTiddler(title)!.fields["key"]).toBe(`((lar-dial-${way}))`);
      const root = wiki.makeWidget(wiki.parseTiddler("$:/temp/test/draws"), { document: fake });
      root.render(fake.createElement("div"), null);
      root.invokeActionString(wiki.getTiddlerText(title)!, root, null, {});
      return wiki.getTiddlerText("$:/temp/lares/aperture/$:/StoryList");
    };
    expect(press("wider")).toBe("theme");
    expect(press("wider")).toBe("theme");
    expect(press("narrower")).toBe("arc");
    set("$:/temp/lares/aperture/$:/StoryList", "beat");
    rest(ROOT);
    try { expect(press("narrower")).toBe("pulse"); expect(press("narrower")).toBe("pulse"); expect(press("wider")).toBe("beat"); } finally { rest(null); }
    set("$:/temp/lares/aperture/$:/StoryList", null);
    // The core's key parser reads the text whole: a trailing line break names no key.
    expect(wiki.getTiddlerText("$:/config/shortcuts/lar-dial-wider")).toBe("alt-closebracket");
    expect(wiki.getTiddlerText("$:/config/shortcuts/lar-dial-narrower")).toBe("alt-openbracket");
  });

  test("the dial draws twice on a document, in the toolbar and as a strip under the trail, and the face's default rests in the house settings", () => {
    const html = page(ROOT);
    expect(html.match(/class="lar-dial"/g)!.length).toBe(2);
    expect(html.indexOf(`class="lar-trail`)).toBeLessThan(html.indexOf(`class="lar-dial-strip"`));
    expect(html.indexOf(`class="lar-dial-strip"`)).toBeLessThan(html.indexOf("tc-tiddler-body"));
    expect(page(RECORD)).not.toContain(`class="lar-dial"`);
    const settings = (e.wiki as unknown as { getTiddlerText(title: string): string }).getTiddlerText("lar:///ha.ka.ba/lararium/tw5/ui/glass/layout-settings");
    expect(settings).toContain(`<$select tiddler="$:/config/lares/aperture" default="arc">`);
  });

  test("editing follows the dial: a draft at pulse edits the name, at beat the one line, and from measure up the words", () => {
    const DRAFT = "Draft of 'first-seed'";
    e.setTiddler({ title: DRAFT, "draft.of": ROOT, "draft.title": ROOT, text: "Seed words open the page." });
    const edit = (rank: string | null): string => { set("$:/temp/lares/aperture/$:/StoryList", rank); try { return draw(`<$tiddler tiddler="${DRAFT}"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>`); } finally { set("$:/temp/lares/aperture/$:/StoryList", null); } };
    const pulse = edit("pulse"), beat = edit("beat"), arc = edit(null);
    expect(pulse).toMatch(/<div class="lar-edit-grain lar-edit-pulse">/);
    expect(pulse).toMatch(/<input[^>]*placeholder="first-seed"/);
    expect(pulse).not.toContain("<textarea");
    expect(pulse).toContain("lar-rests-at");
    expect(frame(pulse)).toContain("lar-at-pulse");
    expect(beat).toMatch(/<div class="lar-edit-grain lar-edit-beat">/);
    expect(beat).not.toContain("<textarea");
    expect(arc).not.toContain("lar-edit-grain");
    expect(edit("measure")).not.toContain("lar-edit-grain");
    rest(ROOT);
    try { expect(ask(DRAFT, "folded")).toBe(""); expect(ask(DRAFT)).toBe("arc"); } finally { rest(null); }
    rest(PLAIN);
    try { expect(ask(DRAFT)).toBe("beat"); } finally { rest(null); }
    set(DRAFT, null);
  });

  test("a card outside a resting river carries no press", () => {
    set("$:/temp/lares/aperture/$:/StoryList", "beat");
    expect(page(PLAIN)).not.toContain("lar-beat-open");
    set("$:/temp/lares/aperture/$:/StoryList", null);
  });

  test("\"fold others\" rests the river on its page, and says \"unfold\" once the river rests", () => {
    const button = (): string => draw(`<$tiddler tiddler="${ROOT}"><$let tv-config-toolbar-icons="no" tv-config-toolbar-text="yes" tv-config-toolbar-class=""><$transclude $tiddler="${FOLD}" $mode="inline"/></$let></$tiddler>`);
    expect(plain(button())).toBe("fold others");
    rest(ROOT);
    try { expect(plain(button())).toBe("unfold others"); } finally { rest(null); }
    const text = (e.wiki as unknown as { getTiddlerText(title: string): string }).getTiddlerText(FOLD);
    expect(text).toContain("$:/temp/lares/river/");
    expect(text).toContain("<$action-navigate $to=<<currentTiddler>>/>");
    expect(text).not.toContain("tm-fold-other-tiddlers");
  });
});
