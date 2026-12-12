/**
 * island-protocol/verb-relay — the verb delegation round trip and the wiki-scope verb place and result.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-verb-relay
 */

import type { Hand } from "../session-contract.js";

/**
 * Island → vessel: delegate a wiki-scope verb to the vessel handler registry.
 * Emitted when the daemon island's VerbDispatcher encounters a verb not in its local registry.
 * The vessel executes the handler and posts DaemonMsg_VerbResult back.
 */
export interface DaemonMsg_DelegateVerb {
  type: "daemon:delegate-verb";
  requestId: string;
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  targets?: string[];
  batchMode?: string;
}

/** Vessel → island: delegation result or error. Daemon island resolves the in-flight delegation promise. */
export interface DaemonMsg_VerbResult {
  type: "daemon:verb-result";
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  /** A delegated verb that refused by name (`VerbRefusal`) carries its machine-read reason, so the island re-raises the refusal whole. */
  refusal?: string;
  /** What main's run of the delegated verb changed (`call-touches`): the island folds it into the call's tally. */
  touched?: Readonly<Record<string, readonly string[]>>;
}

/**
 * Vessel → island: place a wiki-scope verb invocation into a wiki island's TW5 wiki.
 *
 * Parallel to DaemonMsg_PlaceVerb for the daemon island. Any island running a
 * wiki dispatch behavior handles this by calling placeVerb on its TW5 wiki.
 * The wiki change event fires at next tick; the island's VerbDispatcher dispatches it.
 */
export interface WikiMsg_PlaceVerb {
  type:           "wiki:place-verb";
  verb:           string;
  args:           Record<string, unknown>;
  requestedBy:    string;
  targets?:       string[];
  batchMode?:     string;
  requestId?:     string;
  /** The asker's hand as the vessel's own door read it (`DaemonMsg_PlaceVerb.asker`); never read off args. Absent where no
   *  door read one (a verb the vessel places by itself). */
  asker?:         Hand;
}

/**
 * Island → vessel: wiki-scope verb result.
 *
 * Sent by a wiki island's dispatch behavior after completing a verb whose result
 * the vessel needs (e.g. MOVE — result carries the moved record list).
 * For fire-and-forget verbs (no result needed) the island omits this message.
 */
export interface WikiMsg_VerbResult {
  type:           "wiki:verb-result";
  requestId:      string;
  result?:        Record<string, unknown>;
  error?:         string;
  /** A verb that refused by name (`VerbRefusal`) carries its machine-read reason here, so the vessel re-raises the refusal whole. */
  refusal?:       string;
  /** What the wiki island's verb changed (`call-touches`); present (even empty) wherever the island tracked the call. */
  touched?:       Readonly<Record<string, readonly string[]>>;
}

export function mkDaemonDelegateVerb(opts: {
  requestId: string;
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  targets?: string[];
  batchMode?: string;
}): DaemonMsg_DelegateVerb {
  const msg: DaemonMsg_DelegateVerb = {
    type: "daemon:delegate-verb",
    requestId: opts.requestId,
    verb: opts.verb,
    args: opts.args,
    requestedBy: opts.requestedBy,
  };
  if (opts.targets?.length)  msg.targets   = opts.targets;
  if (opts.batchMode)        msg.batchMode = opts.batchMode;
  return msg;
}

export function mkDaemonVerbResult(opts: {
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  refusal?: string;
  touched?: Readonly<Record<string, readonly string[]>>;
}): DaemonMsg_VerbResult {
  const msg: DaemonMsg_VerbResult = {
    type: "daemon:verb-result",
    requestId: opts.requestId,
  };
  if (opts.result !== undefined) msg.result = opts.result;
  if (opts.error  !== undefined) msg.error  = opts.error;
  if (opts.refusal !== undefined) msg.refusal = opts.refusal;
  if (opts.touched !== undefined) msg.touched = opts.touched;
  return msg;
}

export function mkWikiPlaceVerb(opts: {
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  targets?: string[];
  batchMode?: string;
  requestId?: string;
  asker?: Hand;
}): WikiMsg_PlaceVerb {
  const msg: WikiMsg_PlaceVerb = {
    type: "wiki:place-verb",
    verb: opts.verb,
    args: opts.args,
    requestedBy: opts.requestedBy,
  };
  if (opts.targets?.length)  msg.targets   = opts.targets;
  if (opts.batchMode)        msg.batchMode = opts.batchMode;
  if (opts.requestId)        msg.requestId = opts.requestId;
  if (opts.asker)            msg.asker     = opts.asker;
  return msg;
}

export function mkWikiVerbResult(opts: {
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  refusal?: string;
  touched?: Readonly<Record<string, readonly string[]>>;
}): WikiMsg_VerbResult {
  const msg: WikiMsg_VerbResult = {
    type: "wiki:verb-result",
    requestId: opts.requestId,
  };
  if (opts.result !== undefined) msg.result = opts.result;
  if (opts.error  !== undefined) msg.error  = opts.error;
  if (opts.refusal !== undefined) msg.refusal = opts.refusal;
  if (opts.touched !== undefined) msg.touched = opts.touched;
  return msg;
}
