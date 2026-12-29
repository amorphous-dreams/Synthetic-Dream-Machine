/**
 * A CARD'S SMALL MAP (lar:///ha.ka.ba/memory/rulings/the-card-the-river-and-the-pages-marks). The info panel carries a Map tab:
 * the pages above, beside and beneath the card by its address, what it links to, what links to it and its tags, each node in the
 * glyph the icon cascade answers, drawn with TW5-Graph's own widgets and capped by count. A node opens its page in the river.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TAB = "lar:///ha.ka.ba/lararium/templates/card-map/tab";
const UP = "lar:///ha.ka.ba/garden/notes";
const CARD = `${UP}/map-card`;
const BESIDE = `${UP}/neighbour`;
const UNDER = `${CARD}/leaf`;
const SECTION = `${CARD}#/entry`;
const LINKED = "lar:///ha.ka.ba/garden/far/linked";
const CITER = "lar:///ha.ka.ba/garden/far/citer";

/** A stand-in plugin under the graph's own title: its four widgets draw what they receive, since no engine draws outside a browser. */
const WIDGET = (name: string, render: string): { title: string; type: string; "module-type": string; text: string } => ({
  title: `$:/plugins/flibbles/graph/standin/${name}.js`,
  type: "application/javascript",
  "module-type": "widget",
  text: `var Widget = require("$:/core/modules/widgets/widget.js").widget;
var W = function(node, options) { this.initialise(node, options); };
W.prototype = new Widget();
W.prototype.render = function(parent, next) { this.parentDomNode = parent; this.computeAttributes(); this.execute(); ${render} };
W.prototype.execute = function() { this.makeChildWidgets(); };
W.prototype.refresh = function() { return false; };
exports["${name}"] = W;`,
});
const DOM = "var el = this.document.createElement('span'); var self = this; var put = function(k, v) { el.setAttribute(k, v || ''); };";
const PASS = "this.renderChildren(parent, next);";
const STANDIN = {
  title: "$:/plugins/flibbles/graph",
  type: "application/json",
  "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: Object.fromEntries([
    WIDGET("graph", PASS),
    WIDGET("properties", PASS),
    WIDGET("node", `${DOM} put('data-node', this.getVariable('currentTiddler')); put('data-label', this.getAttribute('label')); put('data-image', this.getAttribute('image')); parent.insertBefore(el, next);`),
    WIDGET("edge", `${DOM} put('data-edge', this.getVariable('currentTiddler') + ' > ' + this.getVariable('toTiddler')); parent.insertBefore(el, next);`),
  ].map((t) => [t.title, t])) }),
};

describe.skipIf(wikiSkip)(`a card's small map${skipNote}`, () => {
  let e: TW5Engine;
  const draw = (of: string): string => {
    e.setTiddler({ title: "$:/temp/test/map", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="${of}"><$transclude $tiddler="${TAB}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/map");
  };
  const nodes = (html: string): string[] => [...html.matchAll(/data-node="([^"]*)"/g)].map((m) => m[1]!);
  const edges = (html: string): string[] => [...html.matchAll(/data-edge="([^"]*)"/g)].map((m) => m[1]!.replace(/&gt;/g, ">"));

  beforeAll(async () => {
    e = await bootTestWiki({ extraPlugins: [STANDIN] });
    for (const [title, text] of [[UP, ""], [BESIDE, ""], [UNDER, ""], [SECTION, ""], [LINKED, ""]] as const) e.setTiddler({ title, text });
    e.setTiddler({ title: CARD, tags: "garden", text: `see [[${LINKED}]]` });
    e.setTiddler({ title: CITER, text: `cites ${CARD} in passing` });
  });

  test("the Map tab stands in the core's info panel", () => {
    expect(e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/TiddlerInfo]]")).toContain(TAB);
    expect(e.wiki.getTiddler(TAB)!.fields["caption"]).toBe("Map");
  });

  test("the map holds the card, what stands above, beside and beneath it, its links, its backlinks and its tags, each once", () => {
    const drawn = nodes(draw(CARD));
    for (const title of [CARD, UP, BESIDE, UNDER, SECTION, LINKED, CITER, "garden"]) expect(drawn, title).toContain(title);
    expect(new Set(drawn).size).toBe(drawn.length);
  });

  test("an edge says how each neighbour stands to the card", () => {
    const drawn = edges(draw(CARD));
    for (const edge of [`${UP} > ${CARD}`, `${CARD} > ${UNDER}`, `${CARD} > ${SECTION}`, `${UP} > ${BESIDE}`, `${CARD} > ${LINKED}`, `${CITER} > ${CARD}`, `${CARD} > garden`]) expect(drawn, edge).toContain(edge);
  });

  test("every node wears the glyph the icon cascade answers, and a name in place of its whole address", () => {
    e.setTiddler({ title: "$:/temp/test/icon", text: "x" });
    e.setTiddler({ title: BESIDE, icon: "$:/temp/test/icon", text: "" });
    const html = draw(CARD);
    const node = (title: string): string => new RegExp(`<span[^>]*data-node="${title}"[^>]*>`).exec(html)?.[0] ?? "";
    expect(node(BESIDE)).toContain('data-image="$:/temp/test/icon"');
    expect(node(LINKED)).toMatch(/data-image="\$:\/[^"]+"/);
    expect(node(BESIDE)).toContain('data-label="neighbour"');
  });

  test("a bare node wears the core image of its kind, and the card's own section reads by its fragment", () => {
    const html = draw(CARD);
    const node = (title: string): string => new RegExp(`<span[^>]*data-node="${title}"[^>]*>`).exec(html)?.[0] ?? "";
    expect(node(SECTION)).toContain('data-image="$:/core/images/permalink-button"');
    expect(node(SECTION)).toContain('data-label="#/entry"');
    expect(node(UNDER)).toContain('data-image="$:/core/images/file"');
    expect(node("garden")).toContain('data-image="$:/core/images/tag-button"');
  });

  test("a wide neighbourhood stops at its count and says how many stay off the map", () => {
    for (let i = 0; i < 60; i++) e.setTiddler({ title: `${CARD}/many-${String(i).padStart(2, "0")}`, text: "" });
    const html = draw(CARD);
    expect(nodes(html).length).toBeLessThanOrEqual(23);
    expect(html).toMatch(/\d+ more stand off this map/);
    for (let i = 0; i < 60; i++) e.wiki.deleteTiddler(`${CARD}/many-${String(i).padStart(2, "0")}`);
  });

  test("a card with nothing beneath it, amid a full wiki, reaches only its own neighbours", () => {
    const lone = "lar:///ha.ka.ba/garden/far/lone";
    e.setTiddler({ title: lone, text: "" });
    const html = draw(lone);
    expect(nodes(html)).toEqual(expect.arrayContaining([lone, LINKED, CITER]));
    expect(nodes(html)).not.toContain("");
    expect(html).not.toContain("more stand off this map");
    e.wiki.deleteTiddler(lone);
  });

  test("a node opens its page in the river by the engine's own gesture", () => {
    const source = String(e.wiki.getTiddlerText(TAB));
    expect(source).toContain('$for="nodes"');
    expect(source).toContain("$action-navigate $to=<<nodeTiddler>>");
  });

  test("a wiki without the graph plugin reads the neighbours as links", async () => {
    const bare = await bootTestWiki();
    bare.setTiddler({ title: CARD, text: `see [[${LINKED}]]` });
    bare.setTiddler({ title: "$:/temp/test/map", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="${CARD}"><$transclude $tiddler="${TAB}" $mode="block"/></$tiddler>` });
    const html = bare.wiki.renderTiddler("text/html", "$:/temp/test/map");
    expect(html).toContain("lar-map-list");
    expect(html).toContain("linked");
    expect(html).not.toContain("data-node");
  });
});

