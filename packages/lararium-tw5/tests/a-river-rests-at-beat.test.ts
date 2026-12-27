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

  test("the frame wears its grain as a class, for a document alone", () => {
    expect(frame(page(ROOT))).toContain("lar-at-arc");
    set("$:/temp/lares/aperture/$:/StoryList", "beat");
    expect(frame(page(ROOT))).toContain("lar-at-beat");
    expect(frame(page(ROOT))).not.toContain("lar-folded");
    expect(frame(page(RECORD))).not.toContain("lar-at-");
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
