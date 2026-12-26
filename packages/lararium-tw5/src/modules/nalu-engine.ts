/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/nalu-engine
type: application/javascript
module-type: startup
\*/
/**
 * nalu-engine — the applier. It lands ONE inbound change in the wiki, synchronously.
 *
 * The wiki shore (`island-adaptor.ts`, `wave-landing.ts`) owns everything about WHEN a change lands:
 * the ordered queue, the slices and their host-task pacing, the seed checkpoint, and the meeting of a
 * wave with an unsent hand. This module owns HOW one lands, and nothing else:
 *
 *   applyNalu(change)   a tombstone or an absent record deletes the title; anything else adds the
 *                       tiddler the NALU FORM builds from the envelope (`naluFieldsOf`, `../nalu-form.ts`).
 *                       No queue, no timer, no frame.
 *   applyNaluCrest(run) THE CREST DOOR: one synchronous run of applies (the shore's slice) lands as ONE crest, so the wiki
 *                       gathers every title it touches into one `change` dispatch. The engine names the law; the shore keeps
 *                       its per-change ledger and hand bookkeeping inside `run`. Synchronous only: an async run refuses
 *                       before it mutates, and a crest's generation refuses its `land` hand once the crest closes.
 *   isApplyingNalu()    true while an `applyNalu` call or a crest runs, restored in a `finally`.
 *
 * The shore installs its own queue door at `$tw.lares.enqueueNalu` and removes it at teardown; this
 * module never holds one.
 *
 * Position in the stack:
 *
 *   TS shore (Automerge, network, crypto, storage)
 *     AutomergeDocStore → MemeProvider → projection bus → IslandAdaptor.onUriChanged
 *     WaveLanding queue → IslandAdaptor._prepareLanding / _applyLanding → $tw.lares.applyNalu(change)
 *   ───────────────────────────────────────────────────────────────────────
 *   TW5 startup module (this file)
 *     applyNalu(change) → wiki.addTiddler / wiki.deleteTiddler
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/modules/nalu-engine
 */

import type { TW5Instance, TW5Wiki } from "../types/tiddlywiki.js";
// A PACKED MODULE REACHES BY SUBPATH, NEVER THE BARREL. This bundles to CJS, and the barrel's graph
// carries automerge's wasm shim — whose top-level await no CJS output can express, so a bare
// `@lararium/mesh` here fails the whole plugin build even for a type-only import: the specifier still
// enters the bundler's graph. `carrier-filetype` already keeps this law; so does the cold-boot mirror,
// by inlining. Reach for the module that holds what you need.
import type { LarTiddlerChange, TW5TiddlerInputFieldsWithTitle } from "@lararium/mesh/tiddler-store";
import type { LaresTw5Extension } from "../types/lares-globals.js";
// THE NALU FORM, ONE FORM ABOVE AND BELOW: wave zero preloads the seed through it before TiddlyWiki starts, and every later
// wave lands through it here. A leaf module, bundled in by its relative path.
import { naluFieldsOf, naluLands } from "../nalu-form.js";

// ---------------------------------------------------------------------------
// TW5 startup lifecycle
// ---------------------------------------------------------------------------

export const name        = "lararium-nalu-engine";
export const after       = ["startup"];
export const synchronous = true;

// TW5's evalGlobal injects $tw as a direct function parameter.
declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

// ---------------------------------------------------------------------------
// Module-level state (one applier per wiki — singleton)
// ---------------------------------------------------------------------------

let _applying                  = false;
let _wiki:      TW5Wiki | null = null;

/** The applier ran with no wiki under it: boot the TW5 wiki with this module before landing a change. */
export class NaluWikiUnavailableError extends Error {
  override readonly name = "NaluWikiUnavailableError";
  constructor(title: string) { super(`nalu-engine: no wiki stands to apply "${title}" to — boot the TW5 wiki with this module before landing a change`); }
}

/**
 * The wiki fields an inbound change lands as: the nalu form (`naluFieldsOf`), the one builder wave zero's preloads share.
 * The title comes back from `change.title`, and the draft-base fields stay on the store record. The bag stays on
 * the envelope, where the shore's landing book reads it; `bag` stays user space and rides through untouched.
 */
export function toWikiFields(change: LarTiddlerChange): TW5TiddlerInputFieldsWithTitle {
  return naluFieldsOf(change) as TW5TiddlerInputFieldsWithTitle;
}

// ---------------------------------------------------------------------------
// Public API — exposed at $tw.lares.*
// ---------------------------------------------------------------------------

/** Apply ONE inbound change to the wiki, synchronously. */
export function applyNalu(change: LarTiddlerChange): void {
  const Tiddler = $tw?.Tiddler;
  if (!_wiki || !Tiddler) throw new NaluWikiUnavailableError(change.title);
  // An apply that begins inside another (a listener that lands a change of its own) restores the flag it
  // found, so the outer apply still reads raised until it ends.
  const outer = _applying;
  _applying = true;
  try {
    if (!naluLands(change)) _wiki.deleteTiddler(change.title);
    else _wiki.addTiddler(new Tiddler(toWikiFields(change)));
  } finally {
    _applying = outer;
  }
}

/** A crest's run awaited: an async run, or a run that answered a thenable. The crest lands synchronous applies only. */
export class NaluCrestAwaitedError extends Error {
  override readonly name = "NaluCrestAwaitedError";
  constructor(why: string) { super(`nalu-engine: a crest's run ${why} — a crest lands synchronous applies only, so land each await's outcome in a crest of its own`); }
}

/** A land handle wrote after its crest closed: a late continuation of a run that awaited. */
export class NaluCrestClosedError extends Error {
  override readonly name = "NaluCrestClosedError";
  constructor(readonly generation: number, title: string) { super(`nalu-engine: crest ${generation} closed before "${title}" reached it — a continuation after the crest's run ended lands nothing`); }
}

/** The crest's own landing hand: `applyNalu` bound to ONE crest generation, refusing once that crest closes. */
export type NaluCrestLand = (change: LarTiddlerChange) => void;

/** The crest generations opened since the module stood; the open crest's generation, 0 while none stands. */
let _crestGeneration = 0;
let _openCrest       = 0;

/** A value that awaits like a promise. Inlined, never imported: this module bundles to CJS and reaches no mesh barrel. */
function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (typeof value === "object" || typeof value === "function") && value !== null && typeof (value as { then?: unknown }).then === "function";
}

/** A native async function: the crest can name it before it runs, so it refuses with nothing mutated. */
function isAsyncFunction(run: unknown): boolean {
  const tag = Object.prototype.toString.call(run);
  return tag === "[object AsyncFunction]" || tag === "[object AsyncGeneratorFunction]";
}

/**
 * Land one crest: `run` applies its changes (each through `applyNalu`, or through the `land` hand the crest gives it) in one
 * synchronous stretch, and the apply flag stays raised across the whole crest. TiddlyWiki gathers every title the crest touches
 * until its own `nextTick`, so the crest reaches the wiki's observers as ONE dispatch: the nalu delivers a batch, never a tiddler
 * at a time.
 *
 * THE DOOR TAKES SYNCHRONOUS APPLIES ONLY. A native async run refuses before it runs, so nothing mutates. A run that answers a
 * thenable closes its generation and refuses (`NaluCrestAwaitedError`); its synchronous prefix stays landed (no rollback reaches
 * it), and every later write through its `land` hand refuses (`NaluCrestClosedError`), so a continuation lands nothing.
 */
export function applyNaluCrest<T>(run: (land: NaluCrestLand) => T): T {
  if (!_wiki) throw new NaluWikiUnavailableError("(a crest)");
  if (isAsyncFunction(run)) throw new NaluCrestAwaitedError("names an async function");
  const generation = ++_crestGeneration;
  const outerCrest = _openCrest;
  const land: NaluCrestLand = (change) => {
    if (_openCrest !== generation) throw new NaluCrestClosedError(generation, change.title);
    applyNalu(change);
  };
  const outer = _applying;
  _applying = true;
  _openCrest = generation;
  let answer: T;
  try {
    answer = run(land);
  } finally {
    _applying = outer;
    _openCrest = outerCrest;
  }
  if (isThenable(answer)) {
    // The run's own rejection stays its own: a refused crest never leaves an unhandled rejection behind.
    Promise.resolve(answer).catch(() => {});
    throw new NaluCrestAwaitedError("answered a thenable");
  }
  return answer;
}

/** True while an `applyNalu` call or a crest runs. */
export function isApplyingNalu(): boolean {
  return _applying;
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

export function startup(): void {
  const wiki = $tw?.wiki;
  if (!wiki) return;
  _wiki = wiki;

  const lares = ($tw!.lares ?? {}) as Record<string, unknown>;
  lares["applyNalu"]      = applyNalu;
  lares["applyNaluCrest"] = applyNaluCrest;
  lares["isApplyingNalu"] = isApplyingNalu;
  ($tw as { lares?: Record<string, unknown> }).lares = lares;
}
