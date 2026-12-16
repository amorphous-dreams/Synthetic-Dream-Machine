/**
 * parse-tree-cut — THE TREES A RENDER WALKS, CUT BY APERTURE (lar:///engine.wiki.parses).
 *
 * The wiki's own engine parses a span (`wiki.parseText(type, text).tree`) and builds the widget tree a render walks; this
 * leaf cuts both to the band an `aperture=` names, on the boot seed's own scale:
 *
 *   pulse    the node types the parse tree carries, each with its count
 *   beat     the parse tree's nodes with their attributes (text nodes hold their text; source positions drop)
 *   measure  the widget tree the render built: each widget's type, its computed attributes, its children
 *   arc      the transclusion edges the render followed: from the tiddler in scope to the title it transcluded
 *   theme    the whole: the parse tree, the widget tree, the edges and the rendered text
 *
 * A LEAF: pure over plain objects; the reactor (`tiddler-verbs.ts`, `wiki-parse`) asks the engine for the trees and hands
 * them here. Nothing here reads a store or a clock.
 */

import type { ApertureRank } from "./modules/aperture.js";

/** One node of a TiddlyWiki parse tree, as the engine's parsers build it. */
export interface ParseNode {
  readonly type?: string;
  readonly tag?: string;
  readonly text?: string;
  readonly attributes?: Readonly<Record<string, ParseAttribute>>;
  readonly children?: readonly ParseNode[];
  readonly [key: string]: unknown;
}

/** One attribute on a parse node: a string, an indirect `{{…}}`, a macro call `<<…>>`, a filter `{{{…}}}`, or a substitution. */
export interface ParseAttribute {
  readonly type?: string;
  readonly value?: unknown;
  readonly textReference?: string;
  readonly filter?: string;
  readonly [key: string]: unknown;
}

/** One widget as the engine built it, read by the fields this cut takes. */
export interface WidgetLike {
  readonly parseTreeNode?: { readonly type?: string; readonly tag?: string; readonly text?: string };
  readonly attributes?: Readonly<Record<string, unknown>>;
  readonly children?: readonly WidgetLike[];
  readonly transcludeTitle?: unknown;
}

/** A beat node: the parse tree without source positions. */
export interface BeatNode {
  readonly type: string;
  readonly tag?: string;
  readonly text?: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly BeatNode[];
}

/** A measure node: one widget, its computed attributes, its children. */
export interface WidgetNode {
  readonly type: string;
  readonly tag?: string;
  readonly text?: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly WidgetNode[];
}

/** An arc edge: the tiddler in scope transcluded `to`. `from` reads null where no tiddler stood in scope (a bare span). */
export interface TransclusionEdge { readonly from: string | null; readonly to: string }

/** The cut a rank answers. */
export type TreeCut =
  | { readonly aperture: "pulse"; readonly types: Readonly<Record<string, number>> }
  | { readonly aperture: "beat"; readonly tree: readonly BeatNode[] }
  | { readonly aperture: "measure"; readonly widgets: readonly WidgetNode[] }
  | { readonly aperture: "arc"; readonly edges: readonly TransclusionEdge[] }
  | { readonly aperture: "theme"; readonly tree: readonly BeatNode[]; readonly widgets: readonly WidgetNode[]; readonly edges: readonly TransclusionEdge[]; readonly text: string };

/** The deepest tree any cut walks; past it a node answers its type alone, so a runaway transclusion never floods an answer. */
export const TREE_DEPTH_MAX = 64;

/** How one parse attribute reads as words: its string, or its source spelling where the engine resolves it later. */
export function attributeWords(attribute: ParseAttribute): string {
  switch (attribute.type) {
    case "indirect": return `{{${attribute.textReference ?? ""}}}`;
    case "filtered": return `{{{${attribute.filter ?? ""}}}}`;
    case "macro": {
      const call = attribute.value as { name?: string } | undefined;
      return `<<${call?.name ?? ""}>>`;
    }
    case "substituted": return `\`${String(attribute.rawValue ?? attribute.value ?? "")}\``;
    default: return typeof attribute.value === "string" ? attribute.value : String(attribute.value ?? "");
  }
}

/** PULSE: each node type the parse tree carries, with how many times it stands. */
export function pulseOf(tree: readonly ParseNode[]): Record<string, number> {
  const types: Record<string, number> = {};
  const walk = (nodes: readonly ParseNode[] | undefined, depth: number): void => {
    if (!nodes || depth > TREE_DEPTH_MAX) return;
    for (const node of nodes) {
      const type = node.type ?? "?";
      types[type] = (types[type] ?? 0) + 1;
      walk(node.children, depth + 1);
    }
  };
  walk(tree, 0);
  return Object.fromEntries(Object.entries(types).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** BEAT: the parse tree's nodes with their attributes, source positions dropped. */
export function beatOf(tree: readonly ParseNode[], depth = 0): BeatNode[] {
  return tree.map((node) => {
    const type = node.type ?? "?";
    if (depth >= TREE_DEPTH_MAX) return { type };
    const attributes = node.attributes && Object.keys(node.attributes).length > 0
      ? Object.fromEntries(Object.entries(node.attributes).map(([name, attribute]) => [name, attributeWords(attribute)]))
      : undefined;
    return {
      type,
      ...(node.tag !== undefined ? { tag: node.tag } : {}),
      ...(type === "text" && typeof node.text === "string" ? { text: node.text } : {}),
      ...(attributes ? { attributes } : {}),
      ...(node.children && node.children.length > 0 ? { children: beatOf(node.children, depth + 1) } : {}),
    };
  });
}

const attributeString = (value: unknown): string => (typeof value === "string" ? value : value === undefined || value === null ? "" : JSON.stringify(value) ?? String(value));

/** MEASURE: the widget tree a render built, from the root widget's children down. */
export function widgetsOf(children: readonly WidgetLike[] | undefined, depth = 0): WidgetNode[] {
  return (children ?? []).map((widget) => {
    const node = widget.parseTreeNode ?? {};
    const type = node.type ?? "?";
    if (depth >= TREE_DEPTH_MAX) return { type };
    const held = widget.attributes ?? {};
    const attributes = Object.keys(held).length > 0
      ? Object.fromEntries(Object.entries(held).map(([name, value]) => [name, attributeString(value)]))
      : undefined;
    return {
      type,
      ...(node.tag !== undefined ? { tag: node.tag } : {}),
      ...(type === "text" && typeof node.text === "string" ? { text: node.text } : {}),
      ...(attributes ? { attributes } : {}),
      ...(widget.children && widget.children.length > 0 ? { children: widgetsOf(widget.children, depth + 1) } : {}),
    };
  });
}

/**
 * ARC: each transclusion the render followed, once, in the order the walk first met it. An edge runs from the title the
 * nearest enclosing transclusion reached (the root's own title, or null for a bare span) to the title it transcluded; the
 * `{{…}}` shorthand reseats `currentTiddler` before its transclude, so scope reads off the walk, never off that variable.
 */
export function edgesOf(children: readonly WidgetLike[] | undefined, root: string | null = null): TransclusionEdge[] {
  const edges: TransclusionEdge[] = [];
  const seen = new Set<string>();
  const walk = (widgets: readonly WidgetLike[] | undefined, from: string | null, depth: number): void => {
    if (!widgets || depth > TREE_DEPTH_MAX) return;
    for (const widget of widgets) {
      let scope = from;
      if (typeof widget.transcludeTitle === "string" && widget.transcludeTitle !== "") {
        const key = JSON.stringify([from, widget.transcludeTitle]);
        if (!seen.has(key)) { seen.add(key); edges.push({ from, to: widget.transcludeTitle }); }
        scope = widget.transcludeTitle;
      }
      walk(widget.children, scope, depth + 1);
    }
  };
  walk(children, root, 0);
  return edges;
}

/** The trees one span yields, as the reactor hands them in. */
export interface SpanTrees {
  readonly tree: readonly ParseNode[];
  /** The title the span renders as (a tiddler's own), or null for a bare span: the arc's first edges run from it. */
  readonly title: string | null;
  /** The widget tree, built and rendered only where the cut walks it (measure · arc · theme). */
  readonly widgets: () => { readonly children: readonly WidgetLike[]; readonly text: string };
}

/** CUT THE TREES BY APERTURE: each rank answers its own band, and only measure and above build the widget tree. */
export function cutTrees(trees: SpanTrees, rank: ApertureRank): TreeCut {
  switch (rank) {
    case "pulse": return { aperture: "pulse", types: pulseOf(trees.tree) };
    case "beat": return { aperture: "beat", tree: beatOf(trees.tree) };
    case "measure": return { aperture: "measure", widgets: widgetsOf(trees.widgets().children) };
    case "arc": return { aperture: "arc", edges: edgesOf(trees.widgets().children, trees.title) };
    case "theme": {
      const built = trees.widgets();
      return { aperture: "theme", tree: beatOf(trees.tree), widgets: widgetsOf(built.children), edges: edgesOf(built.children, trees.title), text: built.text };
    }
  }
}
