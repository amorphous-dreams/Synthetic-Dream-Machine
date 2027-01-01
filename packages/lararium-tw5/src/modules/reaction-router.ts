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
 * A LOAD RAISES NO CHANGE: the wires bind at the boot scan, and a wire's source fires when it moves. The wiki still owes
 * one firing to each dispatch-marked summon it booted holding, so the engine's host asks for those once the boot stands (`fireStanding`).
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
import { LARES_DISPATCH_FIELD, LARES_VERB_ARG_PREFIX, isVolatileVmUri } from "@lararium/mesh/lar-uris";
import { papaloheMsgTitle, sourceHead } from "@lararium/mesh/crossing/papalohe-wires";
import { handElsewhere, standReader } from "../standing-readers.js";

// ---------------------------------------------------------------------------
// TW5 startup lifecycle
// ---------------------------------------------------------------------------

export const name      = "lararium-reaction-router";
export const after     = ["startup"];
/** The router hears each change before kilo does, so the `wire` pass reads a graph that already holds the change's wires. */
export const before    = ["lararium-kilo"];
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
declare const $tw: { browser?: unknown; wiki?: TW5Wiki; lares?: Record<string, unknown> } | undefined;

/**
 * Extract ReactionBindings from one lar: tiddler's text (papalohe wires).
 *
 * THE SCAN READS ONLY TEXT THAT STANDS. A pointer (a CAS handle naming its body by `textCid`) holds no `text`, so
 * it registers no wire.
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
// The wire's target end moved into kilo's `wire` pass (mesh `crossing/papalohe-wires.ts`): the router keeps the graph, seats it for the pass,
// and stands the witness; it delivers nothing itself. The names re-export here for the readers that knew them here.
// ---------------------------------------------------------------------------

export { PAPALOHE_MSG_SEGMENT, papaloheMsgTitle, sourceHead } from "@lararium/mesh/crossing/papalohe-wires";

/** One fired reaction: a papalohe observation (verb absent) or a verb dispatch (verb +
 *  its lifted `arg-<name>` args). */
interface Reaction {
  verb?: string;
  args?: Record<string, unknown>;
}

/** A summon's head: its own fields, the residency stamp left out, since the same summon gains one as it saves. */
function summonHead(fields: Readonly<Record<string, unknown>>): string {
  const own = { ...fields };
  return sourceHead(own);
}

/** The msg that answers one summon, in the wires' one shape (mesh `crossing/papalohe-wires.ts`): under the summon, `caused-by` the head that fired. */
const answerTitle = (uri: string, listenable: string, verb: string): string =>
  papaloheMsgTitle({ fromUri: uri, toUri: uri, listenable, subscribable: verb });

/**
 * Lay the answer beside each summon that fires, so the next load reads it as spent the way the wire pass reads a delivered wire:
 * by `caused-by`. A volatile summon never stands at a load and keeps none; an engine where nobody hears the verse event (a face's
 * second engine) answered nothing and says so by laying none. Every changed page walks through here, so a page that summons nothing
 * leaves before its words get hashed.
 */
function answerSummon(wiki: TW5Wiki, uri: string, listenables: ReadonlyMap<string, Reaction>): void {
  const summons = [...listenables].flatMap(([listenable, { verb }]) => verb === undefined ? [] : [{ listenable, verb }]);
  if (summons.length === 0) return;
  const fields = wiki.getTiddler(uri)?.fields;
  if (!fields || isVolatileVmUri(uri) || !verseHeard(wiki)) return;
  const head = summonHead(fields);
  for (const { listenable, verb } of summons) {
    const title = answerTitle(uri, listenable, verb);
    if (wiki.getTiddler(title)?.fields["caused-by"] === head) continue;
    wiki.addTiddler({ title, "msg-from": uri, "msg-to": uri, listenable, subscribable: verb, "caused-by": head });
  }
}

const verseHeard = (wiki: TW5Wiki): boolean =>
  ((wiki as unknown as { eventListeners?: Record<string, unknown[]> }).eventListeners?.["tm-verse-event"]?.length ?? 0) > 0;

/**
 * Fire each summon the wiki booted holding that no answer names yet. A title already waiting in TiddlyWiki's change queue fires on
 * its own change, so it stays out here.
 */
function fireStanding(wiki: TW5Wiki, graph: ReactionGraph): void {
  if (!verseHeard(wiki) || handElsewhere($tw?.lares)) return;
  const queued = (wiki as unknown as { changedTiddlers?: Record<string, unknown> }).changedTiddlers ?? {};
  for (const uri of wiki.filterTiddlers(`[prefix[lar:]has[${LARES_DISPATCH_FIELD}]has[verb]]`)) {
    const fields = wiki.getTiddler(uri)?.fields;
    if (!fields || uri in queued) continue;
    const verb = String(fields["verb"]), listenable = String(fields["listenable"] || verb);
    if (wiki.getTiddler(answerTitle(uri, listenable, verb))?.fields["caused-by"] === summonHead(fields)) continue;
    fireReactionsForUri(wiki, graph, uri);
  }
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
    // A summons saved as a page reaches every tab over this wiki; the one that holds the hand fires it. A pressed button's rests here alone.
    if (verb && dispatchMarked && (isVolatileVmUri(uri) || !handElsewhere($tw?.lares))) {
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

  answerSummon(wiki, uri, listenables);

  // A PAGE'S OWN PRESS: only a hand on this page writes a summons that rests here alone, so it reads as the person's. A summons saved as a
  // page, or one a worker's engine wrote with no person before it, reads as content.
  const origin = $tw?.browser && isVolatileVmUri(uri) ? "surface" : "content";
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
  const tw = $tw;
  const wiki = tw?.wiki;
  if (!wiki) return;

  const graph = new ReactionGraph();
  _graph = graph;
  // The seat kilo's `wire` pass reads the graph through (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes `wire`).
  (tw.lares ??= {})["reactionGraph"] = graph;

  // Boot scan — extract papalohe bindings from all lar: tiddlers currently loaded. Canon stands whole at the mount, so a
  // floor carrier's wire binds here; a pointer raises no ask and binds on its landing's `change`.
  const uris = wiki.filterTiddlers("[prefix[lar:]]");
  for (const uri of uris) {
    const bindings = bindingsFromUri(wiki, uri);
    if (bindings.length > 0) graph.updateUri(uri, bindings);
  }

  standReader(tw.lares, () => { fireStanding(wiki, graph); });

  // Nalu hook — fires after TW5 coalesces a batch of addTiddler() calls.
  wiki.addEventListener("change", (changedTiddlers) => {
    for (const uri of Object.keys(changedTiddlers)) {
      if (!uri.startsWith("lar:")) continue;
      // The graph follows the record: a body declaring a wire binds it, one declaring none drops what it bound. Kilo's `wire`
      // pass, granted in every wiki, delivers each one (no wire stands dark).
      const bindings = wiki.getTiddler(uri) ? bindingsFromUri(wiki, uri) : [];
      if (bindings.length > 0) graph.updateUri(uri, bindings);
      else graph.removeUri(uri);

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
