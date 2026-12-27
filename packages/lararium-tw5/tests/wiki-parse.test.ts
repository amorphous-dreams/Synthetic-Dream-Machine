/**
 * wiki-parse — the trees a render walks, cut by aperture (lar:///engine.wiki.parses): the wiki's own engine parses a title or a
 * span, and pulse · beat · measure · arc · theme each answer their own band. A real engine boots here (`bootTestWiki`).
 *
 * Meme: lar:///engine.wiki.parses
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiParseReactor, makeWikiRenderReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { beatOf, cutTrees, edgesOf, pulseOf, TREE_DEPTH_MAX, type ParseNode, type WidgetLike } from "../src/parse-tree-cut.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const ctx = (ok = true): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => (ok ? { ok: true } : { ok: false, reason: "no-grant" }) });
const A = { recipe: "default" } as const;

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [
    { title: WORKING_POINTER, text: DAEMON },
    { title: "Leaf", type: "text/vnd.tiddlywiki", text: "the leaf" },
    { title: "Branch", type: "text/vnd.tiddlywiki", text: "''bold'' {{Leaf}}" },
    { title: "Trunk", type: "text/vnd.tiddlywiki", text: "! Head\n\n{{Branch}}" },
    { title: "$:/temp/lares/secret", text: "device-local" },
  ] });
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  return { engine, parse: makeWikiParseReactor(opts), render: makeWikiRenderReactor(opts) };
}

describe("parse-tree-cut, pure", () => {
  const tree: ParseNode[] = [{ type: "element", tag: "p", start: 0, end: 9, children: [
    { type: "text", text: "hi ", start: 0, end: 3 },
    { type: "transclude", attributes: { $tiddler: { type: "string", value: "Leaf", start: 1, end: 2 }, x: { type: "indirect", textReference: "T!!f" }, f: { type: "filtered", filter: "[all[]]" } } },
  ] }];

  test("pulse counts each node type; beat keeps tags, text and attribute words and drops positions", () => {
    expect(pulseOf(tree)).toEqual({ element: 1, text: 1, transclude: 1 });
    expect(beatOf(tree)).toEqual([{ type: "element", tag: "p", children: [
      { type: "text", text: "hi " },
      { type: "transclude", attributes: { $tiddler: "Leaf", x: "{{T!!f}}", f: "{{{[all[]]}}}" } },
    ] }]);
  });

  test("arc names each transclusion once, from the enclosing transclusion's title; CONTROL: a widget with no transclusion names no edge", () => {
    const leaf: WidgetLike = { parseTreeNode: { type: "transclude" }, transcludeTitle: "Leaf" };
    const branch: WidgetLike = { parseTreeNode: { type: "transclude" }, transcludeTitle: "Branch", children: [leaf, leaf, { parseTreeNode: { type: "text" } }] };
    expect(edgesOf([branch], "Trunk")).toEqual([{ from: "Trunk", to: "Branch" }, { from: "Branch", to: "Leaf" }]);
    expect(edgesOf([{ parseTreeNode: { type: "element" } }])).toEqual([]);
  });

  test("pulse and beat never build the widget tree; a runaway depth answers its type alone", () => {
    let built = 0;
    const trees = { tree, title: null, widgets: () => { built++; return { children: [], text: "" }; } };
    cutTrees(trees, "pulse");
    cutTrees(trees, "beat");
    expect(built).toBe(0);
    cutTrees(trees, "measure");
    expect(built).toBe(1);
    let deep: ParseNode = { type: "text", text: "bottom" };
    for (let i = 0; i < TREE_DEPTH_MAX + 4; i++) deep = { type: "element", tag: "div", children: [deep] };
    expect(JSON.stringify(beatOf([deep]))).not.toContain("bottom");
  });
});

describe.skipIf(wikiSkip)(`wiki-parse in the wiki's own engine${skipNote}`, () => {
  test("pulse reads the node types and beat the nodes with attributes, off the words as written", async () => {
    const { parse } = await rig();
    const pulse = await parse({ ...A, title: "Branch", aperture: "pulse" }, ctx());
    expect(pulse).toMatchObject({ recipe: "default", title: "Branch", aperture: "pulse" });
    expect(pulse["types"]).toMatchObject({ element: expect.any(Number), transclude: 1, text: expect.any(Number) });
    expect(Object.keys(pulse["types"] as object)).not.toContain("importvariables");
    const beat = await parse({ ...A, title: "Branch" }, ctx());
    expect(beat["aperture"]).toBe("beat");
    expect(JSON.stringify(beat["tree"])).toContain('"attributes":{"$tiddler":"Leaf"');
    expect(JSON.stringify(beat["tree"])).not.toContain('"start"');
  });

  test("measure reads the widget tree past the house globals; arc reads the edges the render followed, depth and all", async () => {
    const { parse } = await rig();
    const measure = await parse({ ...A, title: "Trunk", aperture: "measure" }, ctx());
    const widgets = measure["widgets"] as Array<{ type: string }>;
    expect(widgets[0]!.type).not.toBe("importvariables");
    expect(JSON.stringify(widgets)).toContain('"type":"transclude"');
    const arc = await parse({ ...A, title: "Trunk", aperture: "arc" }, ctx());
    expect(arc["edges"]).toEqual([{ from: "Trunk", to: "Branch" }, { from: "Branch", to: "Leaf" }]);
    const span = await parse({ ...A, text: "{{Leaf}}", aperture: "13/arc" }, ctx());
    expect(span).toMatchObject({ title: null, edges: [{ from: null, to: "Leaf" }] });
  });

  test("theme reads the whole, and its text matches wiki-render's; CONTROL: beat on the same title builds no text", async () => {
    const { parse, render } = await rig();
    const theme = await parse({ ...A, title: "Trunk", aperture: "theme" }, ctx());
    expect(theme).toMatchObject({ aperture: "theme", edges: [{ from: "Trunk", to: "Branch" }, { from: "Branch", to: "Leaf" }] });
    expect(String(theme["text"]).trim()).toBe(String((await render({ ...A, title: "Trunk" }, ctx()))["text"]).trim());
    expect(await parse({ ...A, title: "Trunk", aperture: "beat" }, ctx())).not.toHaveProperty("text");
  });

  test("refusals: one of title or text, an absent title, a withheld title, a denied reader, an unknown aperture, the byte cap", async () => {
    const { parse } = await rig();
    await expect(parse({ ...A }, ctx())).rejects.toThrow(/title.*text/);
    await expect(parse({ ...A, title: "Leaf", text: "x" }, ctx())).rejects.toThrow(/title.*text/);
    await expect(parse({ ...A, title: "Nowhere" }, ctx())).rejects.toMatchObject({ reason: "tiddler-absent" });
    await expect(parse({ ...A, title: "$:/temp/lares/secret" }, ctx())).rejects.toMatchObject({ reason: "tiddler-withheld" });
    await expect(parse({ ...A, title: "Leaf" }, ctx(false))).rejects.toThrow(/cap-denied: read/);
    await expect(parse({ ...A, title: "Leaf", aperture: "galaxy" }, ctx())).rejects.toMatchObject({ reason: "aperture-malformed" });
    await expect(parse({ ...A, text: "word ".repeat(200), aperture: "theme", maxBytes: 64 }, ctx())).rejects.toMatchObject({ reason: "parse-byte-budget" });
  });
});

describe.skipIf(wikiSkip)(`a mark left open${skipNote}`, () => {
  test("RED the answer names an open mark and its line, and keeps the prose after it; a closed one and a fenced sample name nothing", async () => {
    const { parse } = await rig();
    const open = await parse({ ...A, text: "First.\n\n<<~ set lares=`aim` from=`lar:///a.b.c`\n\nPlain prose.", aperture: "pulse" }, ctx()) as { unclosed?: unknown };
    expect(open.unclosed).toEqual([{ mark: "set", line: 3 }]);
    const sound = await parse({ ...A, text: "<<~ set lares=`aim` from=`lar:///a.b.c`>>\n\n```\n<<~ set lares=`aim`\n```" }, ctx()) as { unclosed?: unknown };
    expect(sound.unclosed).toBeUndefined();
  });
});
