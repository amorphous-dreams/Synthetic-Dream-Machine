/**
 * THE CORNER GLYPH AND ITS HUD (lar:///ha.ka.ba/memory/rulings/the-card-the-river-and-the-pages-marks). One glyph sits at the
 * sidebar's head, and beside the core's chevron where the sidebar folds. It carries the count of what the page still owes, in
 * the palette's dirty colour with the reason in words, and the keeper's one quiet mark. A press opens a small HUD that widens
 * by the aperture dial: pulse the glyph alone, beat who this tab wears, measure the faces, arc what the page owes and the
 * keeper's word, theme the door into the Control Panel's Faces tab.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const HUD = "lar:///ha.ka.ba/lararium/templates/hud/";
const LENS = "$:/temp/lares/aperture/hud";
const FACE = "$:/temp/lares/faces/face/";
const SAVING = "$:/temp/lares/saving/";

describe.skipIf(wikiSkip)(`the corner glyph and its HUD${skipNote}`, () => {
  let e: TW5Engine;
  const made: string[] = [];
  const put = (fields: Record<string, string>): void => { made.push(fields["title"]!); e.setTiddler(fields); };
  const draw = (part: string): string => {
    e.setTiddler({ title: "$:/temp/test/hud", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $tiddler="${HUD}${part}" $mode="block"/>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/hud");
  };
  const words = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const at = (rank: string): string => { put({ title: LENS, text: rank }); return draw("panel"); };
  const count = (html: string): string | undefined => /class="lar-hud-count"[^>]*>(\d+)</.exec(html)?.[1];
  const faces = (): void => {
    put({ title: "$:/temp/lares/faces/reading", known: "yes", drawn: "here", text: "" });
    put({ title: `${FACE}h0`, short: "face h0", ordinal: "0", here: "yes", stands: "lit", name: "gecko", key: "", text: "" });
    put({ title: `${FACE}h1`, short: "face h1", ordinal: "1", here: "no", stands: "dark", name: "moth", key: "", text: "" });
  };
  const owing = (): void => {
    put({ title: `${SAVING}one`, "saving-title": "one", act: "save", state: "saving", text: "" });
    put({ title: `${SAVING}two`, "saving-title": "two", act: "save", state: "refused", code: "held-shut", text: "" });
    put({ title: "Draft of 'three'", "draft.of": "three", "draft.title": "three", text: "" });
  };

  beforeAll(async () => { e = await bootTestWiki(); });
  beforeEach(() => { for (const title of made.splice(0)) e.wiki.deleteTiddler(title); });

  test("one glyph stands beside the core's chevron and at the sidebar's head", () => {
    expect(e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/TopRightBar]]")).toContain(`${HUD}corner`);
    faces();
    for (const seat of ["corner", "glyph"]) expect(draw(seat)).toContain('data-lar-hud="glyph"');
  });

  test("a wiki with no reading and nothing owed draws no glyph", () => {
    expect(draw("glyph")).not.toContain("<button");
  });

  test("the glyph counts writes and drafts, and its words give the reason", () => {
    faces();
    expect(count(draw("glyph"))).toBeUndefined();
    owing();
    const html = draw("glyph");
    expect(count(html)).toBe("3");
    expect(html).toMatch(/title="[^"]*2 writes[^"]*1 draft/);
  });

  test("the corner steps aside on a wide page while the sidebar stands open", () => {
    faces();
    expect(draw("corner")).toContain("lar-hud-beside-sidebar");
    put({ title: "$:/state/sidebar", text: "no" });
    expect(draw("corner")).not.toContain("lar-hud-beside-sidebar");
  });

  test("the keeper's mark reads its stub until the vessel ends, and then says so", () => {
    faces();
    expect(draw("glyph")).toContain('data-lar-keeper="unread"');
    put({ title: "$:/config/lares/hud/keeper-stub", text: "holds" });
    expect(draw("glyph")).toContain('data-lar-keeper="holds"');
    put({ title: "$:/temp/lares/vessel/readings", type: "application/json", text: JSON.stringify([{ k: "status", v: "ended (open): gone", tone: "err" }]) });
    expect(draw("glyph")).toContain('data-lar-keeper="ended"');
    expect(draw("glyph")).toMatch(/title="[^"]*vessel ended/);
  });

  test("pulse draws the glyph alone; each wider stop draws its own", () => {
    faces();
    owing();
    expect(draw("panel")).not.toContain("lar-hud");
    expect(at("pulse")).not.toContain("lar-hud");
    const beat = at("beat");
    expect(words(beat)).toContain("gecko");
    expect(words(beat)).not.toContain("moth");
    expect(beat).toContain('aria-label="how much of the house shows"');
    const measure = at("measure");
    expect(words(measure)).toContain("moth");
    expect(measure).not.toContain("lar-saving");
    const arc = at("arc");
    expect(arc).toContain('data-lar-saving="two"');
    expect(arc).toContain("lar-hud-drafts");
    expect(arc).toContain("lar-hud-keeper");
    expect(arc).not.toContain("lar-hud-door");
    expect(at("theme")).toContain("lar-hud-door");
  });

  test("the box opens under its glyph, and under the river's head where the sidebar folds", () => {
    faces();
    expect(at("beat")).not.toContain("lar-hud-folded");
    put({ title: "$:/state/sidebar", text: "no" });
    expect(at("beat")).toContain("lar-hud-folded");
    const css = String(e.wiki.getTiddlerText(`${HUD}style`));
    expect(css).toMatch(/\.lar-hud-corner \.lar-hud-glyph,\s*\.lar-faces-head \.lar-hud-glyph \{\s*anchor-name: --lar-hud;/);
    expect(css).toMatch(/\.lar-hud \{\s*position-anchor: --lar-hud;\s*top: anchor\(bottom/);
    expect(css).toMatch(/\.lar-river-head \{\s*anchor-name: --lar-river;/);
    expect(css).toMatch(/\.lar-hud-folded \{\s*top: max\(anchor\(bottom[^)]*\), anchor\(--lar-river bottom/);
  });

  test("with no face the beat stop says to found one, and never draws an empty box", () => {
    put({ title: "$:/temp/lares/faces/reading", known: "yes", drawn: "here", text: "" });
    expect(words(at("beat"))).toMatch(/found your face/i);
    expect(at("beat")).toContain("lar-hud-found");
    faces();
    expect(at("beat")).not.toContain("lar-hud-found");
  });

  test("an arc with nothing owed says so", () => {
    faces();
    expect(words(at("arc"))).toMatch(/owes the house nothing/);
  });

  test("the page's foot gives up the saving line while the HUD holds it, so one seat draws it and never two", () => {
    faces();
    owing();
    const foot = (): string => {
      e.setTiddler({ title: "$:/temp/test/hud", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $tiddler="lar:///ha.ka.ba/lararium/tw5/ui/glass/saving-line" $mode="block"/>` });
      return e.wiki.renderTiddler("text/html", "$:/temp/test/hud");
    };
    expect(foot()).toContain('data-lar-saving="two"');
    for (const rank of ["pulse", "beat", "measure"]) { put({ title: LENS, text: rank }); expect(foot(), rank).toContain('data-lar-saving="two"'); }
    for (const rank of ["arc", "theme"]) {
      expect(at(rank), rank).toContain('data-lar-saving="two"');
      expect(foot(), rank).not.toContain("lar-saving");
    }
  });

  test("the two house stylesheets restate nothing the core's invisible button already gives, and one glyph wears one dress at both seats", () => {
    const css = ["templates/hud/style", "tw5/styles/faces-pane"].map((name) => String(e.wiki.getTiddlerText(`lar:///ha.ka.ba/lararium/${name}`))).join("\n");
    expect(css).not.toMatch(/cursor: pointer|background: none|border: none;\n\tpadding/);
    expect(css).not.toContain(".lar-faces-head button");
    expect(css).not.toContain(".lar-faces-head svg");
  });
});
