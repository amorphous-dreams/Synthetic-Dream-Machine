/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/reaction-router
type: application/javascript
module-type: startup
\*/
/**
 * reaction-router — TW5 startup module: nalu-driven reaction dispatch.
 *
 * Drives reaction dispatch off nalu — wiki.addEventListener("change")
 * feeds ReactionEngine.onChangeset() for lar-wiki-island.
 *
 * Pipeline (yin-collapse law):
 *   wiki.addTiddler() × N        ← changeset writes accumulate
 *   wiki.nextTick()              ← TW5 batch coalesces
 *   wiki.addEventListener("change") fires  ← nalu arrives on shore
 *   → update ReactionGraph bindings for changed lar: URIs
 *   → for each papalohe wire whose source changed: write ONE msg record under the
 *      TARGET instance (`<toUri>/msg/<subscribable>/<wire-slug>`), never call a handler
 *   → wiki.dispatchEvent("tm-verse-event", {uri, listenable})  (wiki scope, outside the
 *      widget tree; no messaging widget stands)
 *   → onVerseEvent consumer forwards to vessel (Worker), or a wiki-level hand acts (browser)
 *
 * Branch to branch rides record + nalu: the msg write raises its own change, so the target
 * kau's branch redraws through TW5's refresh(changedTiddlers) one wave later, and the widget
 * tree keeps TW5's upward bubbling only (ruling lar:///ha.ka.ba/memory/rulings/2026-12-15-papalohe-wire-lands).
 *
 * Runs on both platforms so the island's TW5 instance and the browser's
 * TW5 instance both carry nalu-driven reaction routing.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/modules/reaction-router
 */

import type { TW5Wiki } from "../types/tiddlywiki.js";
import { parseMemeEdges } from "../meme-ast/index.js";
import {
  extractReactionBindings,
  ReactionGraph,
} from "@lararium/mesh/reaction-graph";
import type { ReactionBinding } from "@lararium/mesh/reaction-graph";
// Leaf subpath (NOT the barrel) — this file bundles into the CJS plugin-tiddler, and the
// full @lararium/mesh barrel drags automerge WASM (top-level await) into that CJS output.
import { LARES_DISPATCH_FIELD, LARES_VERB_ARG_PREFIX } from "@lararium/mesh/lar-uris";

// ---------------------------------------------------------------------------
// TW5 startup lifecycle
// ---------------------------------------------------------------------------

export const name      = "lararium-reaction-router";
export const after     = ["startup"];
export const synchronous = true;

// ---------------------------------------------------------------------------
// Module-level state (one per TW5 instance — singleton within boot context)
// ---------------------------------------------------------------------------

let _graph: ReactionGraph | null = null;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// TW5's evalGlobal injects $tw as a direct function parameter into module code.
// In the Node VM sandbox (vm.runInContext), globalThis is the empty VM context —
// $tw must be accessed as the injected variable, not via globalThis.$tw.
declare const $tw: { wiki?: TW5Wiki } | undefined;

/**
 * Extract ReactionBindings from one lar: tiddler's text (papalohe wires).
 *
 * THE SCAN READS ONLY TEXT THAT STANDS. A skinny record (a floor header, a CAS handle) holds no `text`, and asking
 * `getTiddlerText` for it fires TW5's `lazyLoad`: the boot scan over every `lar:` title then hydrated the whole floor corpus at
 * once (~7800 envelope reads in flight per island) and read nothing back, since the lazy answer arrives later. Its wires register
 * when its body lands, on that landing's `change`.
 */
/**
 * A wire end's address: the kau INSTANCE where the end names one. The edge parser splits a `carrier#frag` end into its uri
 * (the carrier) and its socket (`carrier#frag`, the address kau hands that instance); a wire between two kau on one carrier
 * read by uri alone joins the carrier to itself. A socket under its own uri's fragment names the instance; any other end
 * reads as its uri.
 */
function instanceEnd(uri: string, socket: string | undefined): string {
  return socket && socket.startsWith(`${uri}#`) ? socket : uri;
}

function bindingsFromUri(wiki: TW5Wiki, uri: string): ReactionBinding[] {
  if (typeof wiki.getTiddler(uri)?.fields?.["text"] !== "string") return [];
  const text = wiki.getTiddlerText(uri);
  if (!text) return [];
  try {
    return extractReactionBindings(
      parseMemeEdges(uri, text).map((e) => ({
        fromUri: instanceEnd(e.fromUri, e.fromSocket),
        toUri:   instanceEnd(e.toUri, e.toSocket),
        family:  e.family,
        role:    e.role,
        payload: e.payload,
      })),
    );
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// The wire's target end: one msg record per wire, under the target's address
// ---------------------------------------------------------------------------

/** The segment that seats a wire's msgs under its target instance's address. */
export const PAPALOHE_MSG_SEGMENT = "/msg/";

/** cyrb53: a small synchronous 53-bit string hash, the same on every island, so peers name the same head the same way. */
function hash53(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/**
 * The msg title one wire writes: under the target instance, keyed by the target's INPUT pin and a slug of the source end, so
 * two sources wired into one pin keep two msgs and one wire keeps exactly one (its next head overwrites the read one).
 */
export function papaloheMsgTitle(b: Pick<ReactionBinding, "fromUri" | "toUri" | "listenable" | "subscribable">): string {
  return `${b.toUri}${PAPALOHE_MSG_SEGMENT}${b.subscribable}/${hash53(`${b.fromUri}\0${b.listenable}`)}`;
}

/**
 * A source record's head: a hash over its fields as they stand (sorted, `modified` and `created` left out, since a clock
 * stamp names no new content). The same content gives the same head on every peer; a rewrite of identical content
 * gives no new head, so it delivers nothing.
 */
export function sourceHead(fields: Readonly<Record<string, unknown>>): string {
  const keys = Object.keys(fields).filter((k) => k !== "modified" && k !== "created").sort();
  const flat = keys.map((k) => {
    const v = fields[k];
    return `${k}\0${Array.isArray(v) ? v.join("\u0001") : v instanceof Date ? v.toISOString() : String(v)}`;
  });
  return hash53(flat.join("\0\0"));
}

/**
 * Deliver each wire whose source end changed: ONE msg record under the target instance, written only where it lacks (a msg
 * already carrying this source head stands; nothing rewrites it). The msg carries no `verb` and no dispatch marker, so the
 * router reads it inert (no loop), and no text, so it declares no wire. Returns the titles it wrote.
 */
export function deliverWires(wiki: TW5Wiki, graph: ReactionGraph, uri: string): string[] {
  const source = wiki.getTiddler(uri);
  if (!source) return [];
  const head = sourceHead(source.fields as Record<string, unknown>);
  const written: string[] = [];
  for (const b of graph.bindingsFrom(uri)) {
    if (b.toUri === uri) continue;
    const title = papaloheMsgTitle(b);
    if (title === uri) continue;
    if (wiki.getTiddler(title)?.fields["caused-by"] === head) continue;
    wiki.addTiddler({
      title,
      "msg-from":     b.fromUri,
      "msg-to":       b.toUri,
      listenable:     b.listenable,
      subscribable:   b.subscribable,
      "caused-by":    head,
    });
    written.push(title);
  }
  return written;
}

/** One fired reaction: a papalohe observation (verb absent) or a verb dispatch (verb +
 *  its lifted `arg-<name>` args). */
interface Reaction {
  verb?: string;
  args?: Record<string, unknown>;
}

/**
 * Fire tm-verse-event for every unique listenable on uri.
 *
 * Collects listenables from two sources:
 *   1. ReactionGraph bindings (papalohe wires) where fromUri === uri, read off the source index (`bindingsFrom`): the cost
 *      grows with the wires on the changed uri, never with every wire the wiki holds
 *   2. Tiddler `verb` field — fires verb dispatch ONLY when the tiddler ALSO carries a
 *      truthy `lares-dispatch` marker (a genuine DOM summon). The verb machinery's own
 *      lar:-titled writes (invocations `…/verbs/<id>`, outcomes `vessel/answers/outcomes/<id>`, held in memory)
 *      carry a `verb` field but NEVER the marker, so they stay router-inert and no
 *      dispatch loop forms (#48). `listenable` field names the Verse event; defaults to
 *      the verb name. The summon's per-invocation args ride `arg-<name>` fields; they are
 *      lifted here into the structured `args` payload the event carries.
 *
 * Verb-carrying events: { uri, listenable, verb, fromUri, args }.
 * Listenable-only events (no verb): { uri, listenable } — observation only.
 */
function fireReactionsForUri(wiki: TW5Wiki, graph: ReactionGraph, uri: string): void {
  const listenables = new Map<string, Reaction>();

  for (const b of graph.bindingsFrom(uri)) listenables.set(b.listenable, {});

  // Verb dispatch: read verb + listenable directly from tiddler fields — gated on the
  // dispatch-intent marker so only genuine summons fire (the loop-break, #48).
  const tiddler = wiki.getTiddler(uri);
  if (tiddler) {
    const verb = typeof tiddler.fields["verb"] === "string" && tiddler.fields["verb"]
      ? (tiddler.fields["verb"] as string) : undefined;
    const dispatchMarked = Boolean(tiddler.fields[LARES_DISPATCH_FIELD]);
    if (verb && dispatchMarked) {
      const listenable = typeof tiddler.fields["listenable"] === "string" && tiddler.fields["listenable"]
        ? (tiddler.fields["listenable"] as string) : verb;
      // Lift every `arg-<name>` field into the structured args payload.
      const args: Record<string, unknown> = {};
      for (const [field, value] of Object.entries(tiddler.fields)) {
        if (field.startsWith(LARES_VERB_ARG_PREFIX)) {
          args[field.slice(LARES_VERB_ARG_PREFIX.length)] = value;
        }
      }
      listenables.set(listenable, { verb, args });
    }
  }

  const stamps = (wiki as unknown as { __larSurfaceWrites?: Map<string, unknown> }).__larSurfaceWrites;
  const origin = stamps?.get(uri) === tiddler && tiddler ? "surface" : "content";
  stamps?.delete(uri);
  for (const [listenable, reaction] of listenables) {
    wiki.dispatchEvent("tm-verse-event", {
      uri,
      listenable,
      origin,
      ...(reaction.verb !== undefined && { verb: reaction.verb, fromUri: uri, args: reaction.args ?? {} }),
    });
  }
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

export function startup(): void {
  const wiki = $tw?.wiki;
  if (!wiki) return;

  const graph = new ReactionGraph();
  _graph = graph;

  // Boot scan — extract papalohe bindings from all lar: tiddlers currently loaded. A floor carrier that declares a wire stands
  // whole already (the cut marks it `boot`, the mount opens it); a skinny title raises no ask and binds on its landing's `change`.
  const uris = wiki.filterTiddlers("[prefix[lar:]]");
  for (const uri of uris) {
    const bindings = bindingsFromUri(wiki, uri);
    if (bindings.length > 0) graph.updateUri(uri, bindings);
  }

  // Nalu hook — fires after TW5 coalesces a batch of addTiddler() calls.
  wiki.addEventListener("change", (changedTiddlers) => {
    for (const uri of Object.keys(changedTiddlers)) {
      if (!uri.startsWith("lar:")) continue;

      if (!wiki.getTiddler(uri)) {
        graph.removeUri(uri);
      } else {
        const bindings = bindingsFromUri(wiki, uri);
        if (bindings.length > 0) graph.updateUri(uri, bindings);
        else graph.removeUri(uri);
      }

      deliverWires(wiki, graph, uri);
      fireReactionsForUri(wiki, graph, uri);
    }
  });
}

// ---------------------------------------------------------------------------
// Graph accessor — for tests and island bridge integration
// ---------------------------------------------------------------------------

/** Returns the active ReactionGraph after startup(), or null before boot. */
export function getReactionGraph(): ReactionGraph | null {
  return _graph;
}
