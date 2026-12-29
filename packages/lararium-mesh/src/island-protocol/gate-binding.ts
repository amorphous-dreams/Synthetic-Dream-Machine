/**
 * island-protocol/gate-binding — peer class, the personal and draft binding resolve, the gate verb and the binding gate's verdict.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-gate-binding
 */
import type { HatLayers } from "../wiki-recipe.js";

/**
 * PeerClass — the class a gate's sorter answers for an admitted socket, before its verdict; the node
 * sharePolicy reads it to route every document.
 *   · "same-operator" — the keyholder worker vouched it: it holds cap=admin on the daemon bag (only this
 *     operator's PersonaGroup does), OR it presented a device-delegation edge chaining to the PINNED persona-KEL
 *     head. The operator's own device fleet → FULL device sync.
 *   · "contracted"    — it presented a quorum-signed admit that reads HELD against a Nexus this vessel carries.
 *     The federatable shelf, plus blind transit of a provably-sealed plane (carry the ciphertext, never the
 *     read-cap).
 *   · "walker"        — it presented THIS hearth's hosting grant, or redeemed a token at this gate.
 *   · "stranger"      — a proven key that is none of the above, admitted only where some carried Nexus reads
 *     OPEN. The federatable shelf alone.
 *
 * FAIL-CLOSED law: a socket with no class reads as a stranger at the sharePolicy. A stranger the gate does not
 * answer never reaches it: under PRIVATE the sorter answers silence.
 */
export type PeerClass = "same-operator" | "contracted" | "walker" | "stranger";

// ---------------------------------------------------------------------------
// personal / draft binding resolution (isomorphic-vessel epic, Stage 1)
// ---------------------------------------------------------------------------
// resolveOrMintBinding mints + delegates via keyhive, which lives in the daemon
// island after Stage 1. The host posts a request with the recipe fingerprint;
// the island mints/reuses against its Repo + keyhive and returns the doc URLs.

/** Vessel → island: resolve (or mint+delegate) the personal/draft binding pair. */
export interface DaemonMsg_ResolveBindingRequest {
  type: "daemon:resolve-binding-request";
  requestId: string;
  fingerprint: string;
  recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] };
  /** The wiki's slug — the draft floor doc keys under `wikis/{slug}/drafts/{did}` when no seat stands. */
  wikiSlug: string;
}

/**
 * ISLAND → VESSEL: THE WORN FACE'S SEAT MOVED under wikis whose bindings this island answered: a share, a seat, a lift or a
 * minted layer changed which documents those wikis lay or where their saves land. The vessel reads their bindings again.
 * An island whose vessel stands the seat (`bindsAtVessel`) names what may have moved: these wikis, or with none named, every one.
 */
export interface DaemonMsg_WikiSeatsMoved {
  type: "daemon:wiki-seats-moved";
  slugs: readonly string[];
  /** The wikis whose shell this vessel retired: their kept specs drop. */
  left?: readonly string[];
  /** The wikis the worn face founded in this act: the vessel's labels name it as their owner. */
  founded?: readonly string[];
}

export const mkDaemonWikiSeatsMoved = (slugs: readonly string[], left: readonly string[] = [], founded: readonly string[] = []): DaemonMsg_WikiSeatsMoved =>
  ({ type: "daemon:wiki-seats-moved", slugs, ...(left.length > 0 ? { left } : {}), ...(founded.length > 0 ? { founded } : {}) });

/**
 * Vessel → island: clear one face record before main runs it as a session's face (K20). The keyholder island meets the
 * record with the clearance a routed verb meets before it delegates (`VerbDispatcher.clearRouted`, as a local ask of the
 * presenter the session door verified), and answers whether it cleared. Nothing is placed or dispatched, so no
 * outcome follows: the record's answer rides the session's socket alone.
 */
export interface DaemonMsg_GateVerbRequest {
  type: "daemon:gate-verb-request";
  requestId: string;
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
}

/** Island → vessel: the face record cleared (no `error`), or the clearance's refusal. */
export interface DaemonMsg_GateVerbResult {
  type: "daemon:gate-verb-result";
  requestId: string;
  error?: string;
}

/** Island → vessel: the resolved binding doc URLs (or an error). */
export interface DaemonMsg_ResolveBindingResult {
  type: "daemon:resolve-binding-result";
  requestId: string;
  personalUrl?: string;
  draftUrl?: string;
  workingUrl?: string;
  /**
   * THE STOOD WORKING DOCUMENT, carried with its name (cabal-realm#/the-working-layer): the bytes of the realm working layer the island
   * stood at its DERIVED address. The island asked the vessel for that address before standing it, and the vessel answered
   * `unavailable`; the vessel lands these bytes at `workingUrl` (`landBindingDocuments`) before the mount reads it, so the
   * name never reaches the vessel ahead of the document it names.
   */
  workingDoc?: Uint8Array;
  /** The face holds no writer's seat in the wiki's working layer: its saves land in its own `personal` slot. */
  writeSlot?: "personal";
  /** The answer to a read's ask: a layer that does not stand goes unnamed. */
  standing?: true;
  /** The answer for an unworn hat's own daemon wiki (`hatWikiId`): its canon, folders and hearth name. */
  hat?: HatLayers;
  error?: string;
}

/**
 * Island → vessel: THE BINDING GATE'S VERDICT, posted by a persona-bound daemon island once its gate ran. `gate:clear`
 * names the edge (by digest) and the persona root the gate verified, so a holder admits a session only for the edge the
 * island itself cleared. `gate:refused` names why the gate held the boot shut.
 */
export interface IslandMsg_GateClear { type: "gate:clear"; edgeDigest: string; personaRoot: string; }
export interface IslandMsg_GateRefused { type: "gate:refused"; cause: string; }

export function mkDaemonResolveBindingRequest(opts: {
  requestId:   string;
  fingerprint: string;
  recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] };
  wikiSlug:    string;
}): DaemonMsg_ResolveBindingRequest {
  return {
    type: "daemon:resolve-binding-request",
    requestId:   opts.requestId,
    fingerprint: opts.fingerprint,
    recipeTrace: opts.recipeTrace,
    wikiSlug:    opts.wikiSlug,
  };
}

export function mkDaemonGateVerbRequest(opts: {
  requestId:   string;
  verb:        string;
  args:        Record<string, unknown>;
  requestedBy: string;
}): DaemonMsg_GateVerbRequest {
  return { type: "daemon:gate-verb-request", requestId: opts.requestId, verb: opts.verb, args: opts.args, requestedBy: opts.requestedBy };
}

export function mkDaemonGateVerbResult(opts: { requestId: string; error?: string }): DaemonMsg_GateVerbResult {
  return { type: "daemon:gate-verb-result", requestId: opts.requestId, ...(opts.error !== undefined ? { error: opts.error } : {}) };
}

export function mkDaemonResolveBindingResult(opts: {
  requestId:    string;
  personalUrl?: string;
  draftUrl?:    string;
  workingUrl?:  string;
  workingDoc?:  Uint8Array;
  writeSlot?:   "personal";
  standing?:    true;
  hat?:         HatLayers;
  error?:       string;
}): DaemonMsg_ResolveBindingResult {
  const msg: DaemonMsg_ResolveBindingResult = {
    type: "daemon:resolve-binding-result",
    requestId: opts.requestId,
  };
  if (opts.personalUrl !== undefined) msg.personalUrl = opts.personalUrl;
  if (opts.draftUrl    !== undefined) msg.draftUrl    = opts.draftUrl;
  if (opts.workingUrl  !== undefined) msg.workingUrl  = opts.workingUrl;
  if (opts.workingDoc  !== undefined) msg.workingDoc  = opts.workingDoc;
  if (opts.writeSlot   !== undefined) msg.writeSlot   = opts.writeSlot;
  if (opts.standing    !== undefined) msg.standing    = opts.standing;
  if (opts.hat         !== undefined) msg.hat         = opts.hat;
  if (opts.error       !== undefined) msg.error       = opts.error;
  return msg;
}
