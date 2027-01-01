/**
 * A MENTAT WINDOW WEARS THE FRAME. The Mentat plugin draws each tab by its title and transcludes the tab's page bare. A house
 * tiddler stands over the plugin's `templates/window-body` and changes three places: a tab reads by its page's name, the move
 * panel names the selected tab the same way, and the selected page draws through the view frame.
 *
 * The house body stays a copy of the shelved one through exactly those edits. This file pins the shelf's digest and the shelved
 * body's own, so a shelf that moves reds here until an eye reads what changed.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BODY = "$:/plugins/S_Wilson/Mentat_Mark_3/templates/window-body", MENTAT = "$:/plugins/S_Wilson/Mentat_Mark_3";
const at = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const pins = JSON.parse(readFileSync(at("packages/lararium-node/scripts/shelf-plugin-pins.json"), "utf8")) as ReadonlyArray<{ id: string; sha256: string }>;
const pin = pins.find((entry) => entry.id === MENTAT)!;
const plugin = JSON.parse(readFileSync(at(`genesis/cas/${pin.sha256}`), "utf8")) as { text: string };
const shelved = (JSON.parse(plugin.text) as { tiddlers: Record<string, { text: string }> }).tiddlers[BODY]!.text;
const file = readFileSync(new URL("../tiddlers-lararium/mentat-window-body.tid", import.meta.url), "utf8");
const house = file.slice(file.indexOf("-->\n") + 4);

/** The three places the house changes, each found exactly once in the shelved body. */
const EDITS: ReadonlyArray<readonly [string, string]> = [
  ["<$text text=<<tabTitle>>/>\n\n</$button>", "<$text text={{{ [<tabTitle>lar.name[]] :map[function[lar.shown],<currentTiddler>] }}}/>\n\n</$button>"],
  ["<strong><$text text=<<selectedTab>>/></strong>", "<strong><$text text={{{ [<selectedTab>lar.name[]] :map[function[lar.shown],<currentTiddler>] }}}/></strong>"],
  ['<$transclude\n  $tiddler=<<contentTitle>>\n  $mode="block"/>', '<$transclude\n  $tiddler="$:/core/ui/ViewTemplate"\n  $mode="block"/>'],
];

describe("the house's window body against the shelf", () => {
  test("the shelf holds the Mentat this body was cut from", () => {
    expect(pin.sha256).toBe("e52629df6e8d522ce5364d49d268a3021b184311c116d2d60735ab48ff3d9d72");
    expect(createHash("sha256").update(shelved).digest("hex")).toBe("c375104988199b30c84664c80e932957f1140f9f96f23902121edc1cf574ee6a");
  });

  test("the house body reads as the shelved body through three edits and no other change", () => {
    let turned = shelved;
    for (const [from, to] of EDITS) {
      expect(turned.split(from), from).toHaveLength(2);
      turned = turned.replace(from, to);
    }
    expect(house.trimEnd()).toBe(turned.trimEnd());
  });
});

describe.skipIf(wikiSkip)(`a Mentat window in a wiki${skipNote}`, () => {
  const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", FROST = "lar:///ha.ka.ba/garden/ledger/first-frost", WINDOW = "Garden window";
  let e: TW5Engine;
  const draws = (): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let mentatWindow="${WINDOW}"><$transclude $tiddler="${BODY}" $mode="block"/></$let>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

  beforeAll(async () => {
    e = await bootTestWiki({ extraPlugins: [plugin as unknown as Record<string, unknown>] });
    e.setTiddler({ title: NOTE, text: "Seed words, a short page.", tags: "garden" });
    e.setTiddler({ title: FROST, "lar-name": "First Frost", "lar-kind": "record", text: "2026-11-03" });
    e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${NOTE} ${FROST}`, "current-tab": NOTE, text: "" });
  });

  test("the house's body stands over the plugin's own", () => {
    expect(e.wiki.getShadowSource(BODY)).toBe("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(e.wiki.getTiddlerText(BODY)!.trimEnd()).toBe(file.slice(file.indexOf("\n\n") + 2).trimEnd());
  });

  test("each tab reads by its page's name and keeps the address on its hover", () => {
    const tabs = [...draws().matchAll(/<button[^>]*class="[^"]*mentat-tab-select[^"]*"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(tabs.map((tab) => plain(tab[1]!))).toEqual(["first-seed", "First Frost"]);
    expect(tabs[0]![0]).toContain(`title="${NOTE} — drag to reorder`);
  });

  test("a tab whose title carries a key reads by the reader's name for it", () => {
    const hand = "123456789abc", draft = `Draft of 'Soup' by ${hand}`;
    e.setTiddler({ title: `$:/lares/names/${hand}`, caption: "Tita" });
    e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${hand} [[${draft}]]`, "current-tab": NOTE, text: "" });
    const tabs = [...draws().matchAll(/<button[^>]*class="[^"]*mentat-tab-select[^"]*"[^>]*>([\s\S]*?)<\/button>/g)];
    e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${NOTE} ${FROST}`, "current-tab": NOTE, text: "" });
    expect(tabs.map((tab) => plain(tab[1]!).replace(/&#39;/g, "'"))).toEqual(["Tita", "Draft of 'Soup' by Tita"]);
  });

  test("the selected page draws through the view frame: name, trail and words", () => {
    const html = draws(), content = html.slice(html.indexOf(`<div class="mentat-window-content">`));
    expect(content).toContain("tc-tiddler-frame");
    expect(plain(content.match(/<h2 class="tc-title"[^>]*>[\s\S]*?<\/h2>/)![0])).toBe("first-seed");
    expect(content).toContain(`<div class="lar-trail"`);
    expect(content).toContain("Seed words, a short page.");
  });

  test("a record in a window draws its fields", () => {
    e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${NOTE} ${FROST}`, "current-tab": FROST, text: "" });
    expect(draws()).toContain(`<table class="tc-view-field-table lar-record">`);
    e.setTiddler({ title: WINDOW, tags: "$:/MentatWindow", list: `${NOTE} ${FROST}`, "current-tab": NOTE, text: "" });
  });
});

describe("a graph node's label", () => {
  const NODE = "$:/plugins/flibbles/graph/macros/node.default", GRAPH = "$:/plugins/flibbles/graph";
  const graphPin = pins.find((entry) => entry.id === GRAPH)!;
  const graph = JSON.parse(readFileSync(at(`genesis/cas/${graphPin.sha256}`), "utf8")) as { text: string };
  const shelvedNode = (JSON.parse(graph.text) as { tiddlers: Record<string, { text: string }> }).tiddlers[NODE]!.text;
  const nodeFile = readFileSync(new URL("../tiddlers-lararium/graph-node-default.tid", import.meta.url), "utf8");

  test("the shelf holds the graph this label was cut from, and the house body reads as the shelved one with the name led in", () => {
    expect(graphPin.sha256).toBe("259b7f6b70214347a6ce031cfda61c3ee7df16dc00d4a4dd26cbd7c7ff2e55b5");
    expect(createHash("sha256").update(shelvedNode).digest("hex")).toBe("8cc6ba40002e9900cb1ef7ce8433211d6269d060d330aab6f42839288b45addb");
    const turned = shelvedNode
      .replace("<$wikify name=label", "<$let named={{{ [{!!title}lar.name[]] }}}>\n<$wikify name=label")
      .replace("<$text text={{!!title}} />", "<$text text=<<named>> />")
      .replace("</$wikify>\n\\end", "</$wikify>\n</$let>\n\\end");
    expect(nodeFile.slice(nodeFile.indexOf("-->\n") + 4).trimEnd()).toBe(turned.trimEnd());
  });

  test.skipIf(wikiSkip)(`a node with no caption reads by its page's name, and a caption still leads${skipNote}`, async () => {
    const e = await bootTestWiki({ extraPlugins: [graph as unknown as Record<string, unknown>] });
    expect(e.wiki.getShadowSource(NODE)).toBe("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed";
    e.setTiddler({ title: NOTE, text: "x" });
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/captioned", caption: "A //kept// caption", text: "x" });
    // A stand-in for the graph's own `$node` draws the label it receives as words.
    const label = (title: string): string => {
      e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\widget $node(label) <$text text=<<label>>/>\n<$tiddler tiddler="${title}"><$node.default/></$tiddler>` });
      return e.wiki.renderTiddler("text/plain", "$:/temp/test/draws").trim();
    };
    expect(label(NOTE)).toBe("first-seed");
    expect(label("lar:///ha.ka.ba/garden/notes/captioned")).toBe("A kept caption");
    expect(label("Room 4")).toBe("Room 4");
  });
});

describe("the window's sheet", () => {
  const whole = readFileSync(new URL("../tiddlers/frame-window-style.tid", import.meta.url), "utf8");
  const css = whole.slice(whole.indexOf("\n\n", whole.indexOf("\\rules")) + 2).replace(/\/\*[\s\S]*?\*\//g, "");

  test("the frame's toolbar stands down inside a window, and the sheet names no colour of its own and runs no clock", () => {
    expect(css).toMatch(/\.mentat-window-content \.tc-tiddler-frame \.tc-tiddler-controls \{[^}]*display:\s*none/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|transition|animation/i);
  });
});
