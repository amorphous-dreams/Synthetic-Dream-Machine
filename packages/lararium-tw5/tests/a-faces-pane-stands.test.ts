/**
 * THE FACES PANE STANDS ON THE PAGE. A Control Panel tab lists each face this browser holds by short form, beside the reader's
 * own name for it where the book holds one, marks which one this tab wears and how each stands, and carries the found, switch
 * and forget presses as widget messages. A quiet mark opens it. A wiki the page lays no reading into draws no mark.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PANE = "lar:///ha.ka.ba/lararium/templates/faces-pane/pane";
const HEAD = "lar:///ha.ka.ba/lararium/templates/faces-pane/head";
const DOOR = "lar:///ha.ka.ba/lararium/templates/hud/panel";
const FACE = "$:/temp/lares/faces/face/";
const READING = "$:/temp/lares/faces/reading";
const KEY = "0123456789ab";

describe.skipIf(wikiSkip)(`the faces pane${skipNote}`, () => {
  let e: TW5Engine;
  const draw = (title: string): string => {
    e.setTiddler({ title: "$:/temp/test/faces", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/faces");
  };
  const words = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const face = (n: number, fields: Record<string, string>): void => e.setTiddler({ title: `${FACE}h${n}`, short: `face h${n}`, ordinal: String(n), here: "no", stands: "dark", key: "", text: "", ...fields });
  const line = (html: string, n: number): string => html.split("data-lar-face=").find((part) => part.startsWith(`"h${n}"`)) ?? "";

  beforeAll(async () => {
    e = await bootTestWiki();
  });

  test("the pane stands as a Control Panel tab", () => {
    expect(e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/ControlPanel]]")).toContain(PANE);
  });

  test("with no reading the pane says so and offers no press", () => {
    const html = draw(PANE);
    expect(words(html)).toMatch(/no reading of faces/i);
    expect(html).not.toContain("data-lar-face=");
    expect(html).not.toContain("<button");
    expect(draw(HEAD)).not.toContain("<button");
  });

  test("each face draws its short form, the book's name, and a mark that says how it stands in words", () => {
    e.setTiddler({ title: READING, known: "yes", drawn: "here", text: "" });
    e.setTiddler({ title: `$:/lares/names/${KEY}`, caption: "gecko" });
    face(0, { here: "yes", stands: "lit", key: KEY });
    face(1, { stands: "lit" });
    face(2, { stands: "dark" });
    const html = draw(PANE);
    expect(line(html, 0)).toContain("face h0");
    expect(line(html, 0)).toContain("gecko");
    expect(line(html, 0)).toMatch(/this tab wears/i);
    expect(line(html, 1)).toMatch(/stands lit/i);
    expect(line(html, 2)).toMatch(/stands dark/i);
    expect(words(html)).not.toMatch(/persona|group/i);
  });

  test("a face with no name the book holds draws its short form alone", () => {
    expect(line(draw(PANE), 1)).not.toContain("gecko");
  });

  test("a sibling draws the pet name its temp line carries, and the reader's book outranks it on a keyed face", () => {
    face(0, { here: "yes", stands: "lit", key: KEY, name: "typed-at-founding" });
    face(1, { stands: "lit", name: "moth" });
    face(2, { stands: "dark", name: "heron" });
    const html = draw(PANE);
    expect(line(html, 0)).toContain("gecko");
    expect(line(html, 0)).not.toContain("typed-at-founding");
    expect(line(html, 1)).toContain("moth");
    expect(line(html, 2)).toContain("heron");
    face(1, { stands: "lit" });
  });

  test("every held face but the tab's own carries a switch press", () => {
    const html = draw(PANE);
    expect(line(html, 0)).not.toContain("Switch this tab");
    for (const n of [1, 2]) expect(line(html, n)).toContain(`aria-label="Switch this tab to face h${n}"`);
    expect(html).not.toContain("lar-faces-owed");
  });

  test("a refused switch says its reason beside the face asked, on the pane and on the HUD", () => {
    e.setTiddler({ title: "$:/temp/lares/faces/refused", ordinal: "2", code: "face-switch-needs-lone-tab" });
    e.setTiddler({ title: "$:/temp/lares/aperture/hud", text: "measure" });
    for (const html of [draw(PANE), draw(DOOR)]) {
      expect(line(html, 2)).toContain('data-lar-refusal="face-switch-needs-lone-tab"');
      expect(line(html, 1)).not.toContain("data-lar-refusal");
    }
    e.wiki.deleteTiddler("$:/temp/lares/faces/refused");
    e.wiki.deleteTiddler("$:/temp/lares/aperture/hud");
    expect(draw(PANE)).not.toContain("data-lar-refusal");
  });

  test("writes that wait for a face say so on its line, by the pane's naming rule, on the pane and on the HUD", () => {
    face(2, { stands: "dark", name: "heron", owed: "2" });
    face(1, { stands: "lit", owed: "1" });
    e.setTiddler({ title: "$:/temp/lares/aperture/hud", text: "measure" });
    for (const html of [draw(PANE), draw(DOOR)]) {
      expect(words(line(html, 2))).toContain("2 unsent writes wait for heron");
      expect(words(line(html, 1))).toContain("1 unsent write waits for face h1");
      expect(line(html, 0)).not.toContain("unsent");
    }
    e.wiki.deleteTiddler("$:/temp/lares/aperture/hud");
    face(2, { stands: "dark" });
    face(1, { stands: "lit" });
    e.setTiddler({ title: READING, known: "yes", drawn: "here", bare: "3", text: "" });
    expect(words(draw(PANE))).toContain("3 unsent writes wait for a page with no face");
    e.setTiddler({ title: READING, known: "yes", drawn: "here", text: "" });
  });

  test("a standing the vessel left unsaid says so", () => {
    face(2, { stands: "unsaid" });
    expect(line(draw(PANE), 2)).toMatch(/has not said how it stands/i);
  });

  test("the name field unfolds from the + press", () => {
    const shut = draw(PANE);
    expect(shut).toContain('aria-label="Found a face"');
    expect(shut).not.toContain("<input");
    e.setTiddler({ title: "$:/temp/lares/faces/naming", text: "yes" });
    expect(draw(PANE)).toContain("<input");
    e.setTiddler({ title: "$:/temp/lares/faces/naming", text: "" });
  });

  test("the presses ride widget messages the root widget hears", () => {
    const source = `${e.wiki.getTiddlerText(PANE)}${e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/faces-pane/lines")}`;
    expect(source).toContain('message="tm-lares-switch-face"');
    expect(source).toContain('message="tm-lares-forget-face"');
    expect(source).toContain('message="tm-lares-found-face"');
  });

  test("the quiet mark draws once the page lays a reading, and the HUD opens the pane's tab", () => {
    expect(e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/SideBarSegment]]")).toContain(HEAD);
    expect(draw(HEAD)).toContain("<button");
    expect(String(e.wiki.getTiddlerText(DOOR))).toContain("$:/state/tab-1749438307");
  });

  test("the one quiet mark takes the seat the config names: the sidebar's head by default, or the trail", () => {
    const SEAT = "$:/config/lares/FaceMarkSeat", NOTE = "lar:///ha.ka.ba/garden/notes/a-seat";
    e.setTiddler({ title: NOTE, text: "words" });
    const trail = (): string => {
      e.setTiddler({ title: "$:/temp/test/faces", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="${NOTE}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/frame/nav-line" $mode="block"/></$tiddler>` });
      return e.wiki.renderTiddler("text/html", "$:/temp/test/faces");
    };
    expect(e.wiki.getTiddlerText(SEAT)).toBe("sidebar");
    expect(draw(HEAD)).toContain('data-lar-hud="glyph"');
    expect(trail()).not.toContain('data-lar-hud="glyph"');
    e.setTiddler({ title: SEAT, text: "trail" });
    expect(draw(HEAD)).not.toContain("<button");
    expect(trail()).toContain('data-lar-hud="glyph"');
    e.setTiddler({ title: SEAT, text: "sidebar" });
  });
});
