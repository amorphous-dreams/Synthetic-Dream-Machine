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
/** The two unseen corners that hold the drawing's frame. */
const FRAME = "$:/temp/lares/map/";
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
    WIDGET("properties", `${DOM} put('data-for', this.getAttribute('$for')); put('data-zoom', this.getAttribute('zoom')); put('data-physics', this.getAttribute('physics')); parent.insertBefore(el, next); ${PASS}`),
    WIDGET("node", `${DOM} put('data-node', this.getAttribute('$tiddler', this.getVariable('currentTiddler'))); put('data-label', this.getAttribute('label')); put('data-image', this.getAttribute('image')); put('data-pos', this.getAttribute('$pos')); parent.insertBefore(el, next);`),
    WIDGET("edge", `${DOM} put('data-edge', this.getVariable('currentTiddler') + ' > ' + this.getVariable('toTiddler')); parent.insertBefore(el, next);`),
  ].map((t) => [t.title, t])) }),
};

describe.skipIf(wikiSkip)(`a card's small map${skipNote}`, () => {
  let e: TW5Engine;
  const draw = (of: string): string => {
    e.setTiddler({ title: "$:/temp/test/map", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="${of}"><$transclude $tiddler="${TAB}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/map");
  };
  const nodes = (html: string): string[] => [...html.matchAll(/data-node="([^"]*)"/g)].map((m) => m[1]!).filter((title) => !title.startsWith(FRAME));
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

  const at = (html: string, title: string): number[] => (new RegExp(`<span[^>]*data-node="${title}"[^>]*>`).exec(html)?.[0].match(/data-pos="([^"]*)"/)?.[1] ?? "").split(",").map(Number);

  test("a wheel over the map scrolls the page: the engine's zoom stands off and two buttons zoom in its place", () => {
    const html = draw(CARD);
    expect(html).toMatch(/<span[^>]*data-for="graph"[^>]*data-zoom="no"|<span[^>]*data-zoom="no"[^>]*data-for="graph"/);
    for (const word of ["zoom in", "zoom out"]) expect(html).toContain(`aria-label="${word}"`);
    expect(String(e.wiki.getTiddlerText(TAB))).toContain('$action-sendmessage $message="graph-move-view" scaleBy=');
    const style = String(e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/card-map/style"));
    expect(style).toContain("touch-action: pan-y !important");
  });

  test("the map lays its nodes by relation across the canvas's width, each at its own place", () => {
    const html = draw(CARD);
    expect(html).toContain('data-physics="no"');
    expect(at(html, CARD)).toEqual([0, 0]);
    expect(at(html, LINKED)[0]).toBeGreaterThan(200);
    expect(at(html, CITER)[0]).toBeLessThan(-200);
    expect(at(html, UP)[1]).toBeLessThan(0);
    expect(at(html, UNDER)[1]).toBeGreaterThan(0);
    const places = nodes(html).map((title) => at(html, title).join(","));
    expect(new Set(places).size).toBe(places.length);
  });

  test("one quiet line under the map says what each line and mark means", () => {
    const html = draw(CARD);
    for (const word of ["links to", "linked from", "holds", "tagged", "page", "section", "tag"]) expect(html, word).toContain(`title="${word}"`);
  });

  test("a narrow page reads the drawn neighbours as a list beneath the map, grouped by how each stands", () => {
    const near = /<div class="lar-map-near">[\s\S]*/.exec(draw(CARD))?.[0] ?? "";
    for (const word of ["above", "holds", "beside", "links to", "linked from", "tagged"]) expect(near, word).toContain(`>${word}<`);
    expect(near).toContain("linked");
    expect(String(e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/card-map/style"))).toContain("@media (max-width:");
  });

  test("a press on the count unfolds the neighbours off the map, grouped by how each stands", () => {
    for (let i = 0; i < 60; i++) e.setTiddler({ title: `${CARD}/many-${String(i).padStart(2, "0")}`, text: "" });
    const state = `$:/state/lares/map-rest/${CARD}`;
    const folded = draw(CARD);
    expect(folded).toContain("lar-map-more");
    expect(folded).not.toContain('class="lar-map-off"');
    e.setTiddler({ title: state, text: "yes" });
    const off = /<div class="lar-map-off">[\s\S]*/.exec(draw(CARD))?.[0] ?? "";
    expect(off).toContain(">holds<");
    expect(off).toContain("many-59");
    expect(off).not.toContain("many-00<");
    e.wiki.deleteTiddler(state);
    for (let i = 0; i < 60; i++) e.wiki.deleteTiddler(`${CARD}/many-${String(i).padStart(2, "0")}`);
  });

  test("unseen corners hold room for the outer names, so the engine's first fit cuts none", () => {
    const html = draw(CARD);
    const corners = [...html.matchAll(/data-node="([^"]*)"/g)].map((m) => m[1]!).filter((title) => title.startsWith(FRAME)).map((title) => at(html, title.replace(/\$/g, "\\$")));
    expect(corners).toHaveLength(2);
    const drawn = nodes(html).map((title) => at(html, title));
    for (const axis of [0, 1]) {
      expect(Math.min(...corners.map((c) => c[axis]!))).toBeLessThanOrEqual(Math.min(...drawn.map((c) => c[axis]!)) - (axis === 0 ? 70 : 30));
      expect(Math.max(...corners.map((c) => c[axis]!))).toBeGreaterThanOrEqual(Math.max(...drawn.map((c) => c[axis]!)) + (axis === 0 ? 70 : 40));
    }
  });

  test("what stands beside the card rises off the trail's own line, so it reads as no step of the trail", () => {
    const html = draw(CARD);
    expect(at(html, BESIDE)[1]).toBeLessThan(at(html, UP)[1]! - 50);
  });
});
