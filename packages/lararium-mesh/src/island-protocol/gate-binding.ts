/**
 * island-protocol/gate-binding — peer class, the personal and working binding resolve, the gate verb and the binding gate's verdict.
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
// personal / working binding resolution (isomorphic-vessel epic, Stage 1)
// ---------------------------------------------------------------------------
// resolveOrMintBinding mints + delegates via keyhive, which lives in the daemon
// island after Stage 1. The host posts a request with the recipe fingerprint;
// the island mints/reuses against its Repo + keyhive and returns the doc URLs.

/** Vessel → island: resolve (or mint+delegate) the personal/working binding pair. */
export interface DaemonMsg_ResolveBindingRequest {
  type: "daemon:resolve-binding-request";
  requestId: string;
  fingerprint: string;
  recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] };
  /** The wiki's slug: each layer's address and each floor name derives from it. */
  wikiSlug: string;
}

/**
 * ISLAND → VESSEL: THE WORN FACE'S SEAT MOVED under wikis whose bindings this island answered: a share, a seat, a lift or a
 * minted layer changed which documents those wikis lay or where their saves land. The vessel reads their bindings again.
 */
export interface DaemonMsg_WikiSeatsMoved {
  type: "daemon:wiki-seats-moved";
  slugs: readonly string[];
  /** The wikis whose shell this vessel retired: their kept specs drop. */
  left?: readonly string[];
  /** The wikis the worn face founded in this act: the vessel's labels name it as their owner. */
  founded?: readonly string[];
  /** What its maker calls each founded wiki that runs under an id, by the name `founded` gives it: a vessel with a disk names the folder so. */
  words?: Readonly<Record<string, string>>;
  /** What its holder calls the realm each wiki stands in, founded in this act or moved by an edit of its names page: a vessel with a disk lays its folder there. */
  realms?: Readonly<Record<string, string>>;
  /** Which of those go by their realm's own id: where such a one reads another word, its whole realm took that word. */
  homes?: readonly string[];
}

export const mkDaemonWikiSeatsMoved = (slugs: readonly string[], left: readonly string[] = [], founded: readonly string[] = [], words: Readonly<Record<string, string>> = {}, realms: Readonly<Record<string, string>> = {}, homes: readonly string[] = []): DaemonMsg_WikiSeatsMoved =>
  ({ type: "daemon:wiki-seats-moved", slugs, ...(left.length > 0 ? { left } : {}), ...(founded.length > 0 ? { founded } : {}), ...(Object.keys(words).length > 0 ? { words } : {}), ...(Object.keys(realms).length > 0 ? { realms } : {}), ...(homes.length > 0 ? { homes } : {}) });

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
  workingUrl?: string;
  /** The face holds no writer's seat in the wiki's working layer: its saves land in its own `personal` slot. */
  writeSlot?: "personal";
  /** Whom the seated face signs as in this wiki (`userIdOf`). Absent: it signs nobody. */
  userId?: string;
  /** The answer to a read's ask: a layer that does not stand goes unnamed. */
  standing?: true;
  /** The answer for an unworn hat's own daemon wiki (`hatWikiId`): its canon, folders and hearth name. */
  hat?: HatLayers;
  error?: string;
  /** The refusal's own name beside its sentence, where it has one (`reasonOf`). */
  reason?: string;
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
  workingUrl?:  string;
  writeSlot?:   "personal";
  userId?:      string;
  standing?:    true;
  hat?:         HatLayers;
  error?:       string;
  reason?:      string;
}): DaemonMsg_ResolveBindingResult {
  const msg: DaemonMsg_ResolveBindingResult = {
    type: "daemon:resolve-binding-result",
    requestId: opts.requestId,
  };
  if (opts.personalUrl !== undefined) msg.personalUrl = opts.personalUrl;
  if (opts.workingUrl  !== undefined) msg.workingUrl  = opts.workingUrl;
  if (opts.writeSlot   !== undefined) msg.writeSlot   = opts.writeSlot;
  if (opts.userId      !== undefined) msg.userId      = opts.userId;
  if (opts.standing    !== undefined) msg.standing    = opts.standing;
  if (opts.hat         !== undefined) msg.hat         = opts.hat;
  if (opts.error       !== undefined) msg.error       = opts.error;
  if (opts.reason      !== undefined) msg.reason      = opts.reason;
  return msg;
}
