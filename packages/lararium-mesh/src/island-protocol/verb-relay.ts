/**
 * island-protocol/verb-relay — the verb delegation round trip and the wiki-scope verb place and result.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-verb-relay
 */

import type { AddressFoldContext, FaceVisits } from "../address-fold.js";
import type { Hand } from "../session-contract.js";
import type { CapabilityVerifyResult } from "../capability.js";
import type { KahuReachFacts } from "../kahu-canon-reach.js";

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
  /** The asker's hand, as the island booked it with the act (`DaemonMsg_PlaceVerb.asker`). Absent where no door read one. */
  asker?: Hand;
  /** What the asker may do in the one wiki this verb runs in; the wiki's own island serves under it. */
  grant?: WikiGrant;
  /** The presenter whose standing ask this verb serves, where a card asks the house under another name than the session asked by. */
  servesFor?: string;
}

/** Vessel → island: delegation result or error. Daemon island resolves the in-flight delegation promise. */
export interface DaemonMsg_VerbResult {
  type: "daemon:verb-result";
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  /** A delegated verb that refused by name (`VerbRefusal`) carries its machine-read reason, so the island re-raises the refusal whole. */
  refusal?: string;
}

/** One bag's answer in a grant. `fault` marks an ask that broke before it answered: it reads as no verdict, and the verb refuses by its words. */
export type WikiGrantVerdict = CapabilityVerifyResult & { readonly fault?: true };

/** What one layer of a grant answers for each bag of the wiki's stack, for a read and for a write. */
export type WikiGrantBags = Readonly<Record<string, { readonly read: WikiGrantVerdict; readonly edit: WikiGrantVerdict }>>;

/** THE REACH A WORN FACE LAYS OVER THE PLACE'S OWN. */
export interface WikiGrantFace {
  readonly group: string;
  /** The mark this face's reach was read under (`repoReach`). A rotation, or this face leaving, turns the mark, and a verb asked under this face serves no more. */
  readonly under: string;
  readonly bags: WikiGrantBags;
  /** The facts the house canon predicate reads for this hand (`requireKahuReach`); null reads as a stranger, `fault` as facts nobody could read. */
  readonly kahu: (Omit<KahuReachFacts, "acts"> & { readonly acts: readonly unknown[] }) | { readonly fault: string } | null;
  /** The face the asking session wears; its `group` names the actor a write lands under. Absent where no session asked. */
  readonly worn?: { readonly ordinal: number; readonly presenter: string; readonly group?: string };
}

/**
 * WHAT ONE ASKER MAY DO IN ONE WIKI, as the daemon wiki read it for one verb. That wiki alone holds the hive, the seats and the
 * catalog, so it decides who; the wiki's own island runs the act under these words and asks no cap of its own.
 *
 * EVERY GRANT STARTS FROM THE PLACE. Each install stands its herm beneath the floor, so the place's own reach always lies at the
 * bottom, and a worn face adds its layer above. With no face the place's reach stands alone, and a face that leaves takes its own
 * layer and nothing beneath. Every wiki takes this one shape. Every member crosses as plain data, and a bag no layer names reads denied.
 */
export interface WikiGrant {
  /** The wiki this grant opens, by slug. The island of any other wiki refuses it. */
  readonly wiki: string;
  /** The unworn hat whose OWN daemon wiki this grant opens, by the key-id its island leads with. Absent, the grant opens the wiki the worn face stands under. */
  readonly hat?: string;
  /** The wiki's canon bag: what a read gates on where no write layer stands. */
  readonly gate: string;
  /** The place, by its own key, and what it reaches on its own ground. */
  readonly place: { readonly key: string; readonly bags: WikiGrantBags };
  /** What the worn face adds. Absent where no face stands: never a fault, and never a wider reach. */
  readonly face?: WikiGrantFace;
  /** Who the verb presents as. */
  readonly presenter: string;
  /** The asker's hand, as the vessel's door read it. */
  readonly asker?: Hand;
  /** The realm names an address folds over: each face's daemon wiki, and each wiki the house labels. */
  readonly faceRealms?: Readonly<Record<string, string>>;
  readonly realmLabels?: ReadonlyArray<import("../island.js").RealmWord>;
  /** What the door read of this one ask. Absent where no door placed it. */
  readonly ask?: WikiGrantAsked;
}

/** WHAT ONE ASK CARRIES FROM THE DOOR: the island answers as the door would, and these facts live at the door alone. */
export interface WikiGrantAsked {
  /** The act the caller placed: a receipt names it, whatever island writes the record. The door folded its address already. */
  readonly act: { readonly action: string; readonly requestId: string };
  /** The wiki's whole address, where a reader elsewhere takes the render. */
  readonly linksAt?: string;
  /** Whom the face that speaks signs as in this wiki (`userIdOf`), or at home where a place holds this wiki. Absent: nobody. */
  readonly signsAs?: string;
  /** The wikis whose recipes stack the bag this ask names, for a refusal to name. */
  readonly stacking?: readonly string[];
  /** Every wiki the asker reaches, one card each, where the ask looks at cards or visits every wiki. */
  readonly cards?: WikiGrantCards;
  /** Another face asked, and this wiki's own face reads for it: the shared layers alone answer, and nothing lands. */
  readonly visit?: true;
  /** The titles a watch had answered before its wiki moved under it. */
  readonly answered?: readonly string[];
  /** The name the vessel gave a whole call while it runs: under it alone the island asks for a verb it does not hold (`wiki:call-ask`). */
  readonly call?: string;
  /** The faces beside the asker, as an address names them. */
  readonly visits?: Pick<FaceVisits, "self" | "lit" | "dark">;
}
/** One wiki as its card tells it (`wiki-directory`). */
export interface WikiGrantCard {
  readonly realm: string; readonly slug: string; readonly place: string; readonly faces: readonly string[]; readonly runs?: string;
  readonly recipe?: Readonly<Record<string, unknown>>;
  /** How a visit asks for this wiki from each face's seat: the slug that face runs it under, and the face, where another holds the seat. */
  readonly opens?: Readonly<Record<string, { readonly recipe: string; readonly target?: number }>>;
}
/** The census one ask took: the wikis, the faces that stand locked, the seats that could not be read, and how the asker names faces. */
export interface WikiGrantCards {
  readonly asker: string; readonly wikis: readonly WikiGrantCard[]; readonly locked?: readonly string[];
  readonly unread?: readonly { readonly wiki: string; readonly reason: string }[];
  /** What this census folds a name over. It crosses to a wiki's own thread, and no function crosses, so an id gets asked for there (`askWho`). */
  readonly reach?: Omit<AddressFoldContext, "visits"> & { readonly visits?: (Pick<FaceVisits, "self" | "lit" | "dark"> & { readonly whoOf?: never; readonly askWho?: never }) | undefined };
}

/**
 * Daemon island → vessel: the reach this daemon wiki's life gives, by its mark, seated on the vessel's main Repo. `left` names the one
 * face (its atom key) that leaves within that life: its own mark turns, and every other face's stands. A new life turns them all.
 */
export interface DaemonMsg_ReachStands { type: "daemon:reach-stands"; mark: string; left?: string }

/** Wiki island → vessel, before it serves a verb asked under a face: does the reach that face gave still stand? */
export interface WikiMsg_GrantAsk { type: "wiki:grant-ask"; requestId: string; under: string }

/** What the vessel reads of the reach a grant names: it stands, another took its place, or no daemon-face wiki stands to say. */
export type WikiGrantStanding = "stands" | "stale" | "unavailable";

/** Vessel → wiki island: the answer. The last ask that read `stands` draws a second one, unasked, when that reach turns. */
export interface WikiMsg_GrantAnswer { type: "wiki:grant-answer"; requestId: string; under: string; standing: WikiGrantStanding }

/**
 * Wiki island → vessel: FOR THE RUNNING CALL `call`, RUN THIS VERB. The vessel placed that call and takes who asks from its own record of it,
 * so the island names nobody. The call's name dies as the call ends.
 */
export interface WikiMsg_CallAsk { type: "wiki:call-ask"; requestId: string; call: string; verb: string; args: Record<string, unknown>; /** The whole address of the wiki a page render names, for its links. */ linksAt?: string }

/** Vessel → wiki island: that verb's answer, or the refusal by its own name. */
export interface WikiMsg_CallAnswer { type: "wiki:call-answer"; requestId: string; result?: Record<string, unknown>; error?: string; refusal?: string }

/**
 * Vessel → wiki island: a standing wiki takes the slot layers it gained, the catalog of a face that lit since, and the word that face signs by, each as granted. The vessel's own act, and no
 * verb, so no door names it. The island answers `wiki:verb-result` under the same id.
 */
export interface WikiMsg_StandAgain { type: "wiki:stand-again"; requestId: string; gained: { readonly workingUrl?: string; readonly personalUrl?: string; readonly faceCatalogUrl?: string; readonly userId?: string } }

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
  /** What this asker may do here. It rides beside the verb and never inside `args`, so no caller speaks one. */
  grant?:         WikiGrant;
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
}

export function mkDaemonDelegateVerb(opts: {
  requestId: string;
  verb: string;
  args: Record<string, unknown>;
  requestedBy: string;
  targets?: string[];
  batchMode?: string;
  asker?: Hand;
  grant?: WikiGrant;
  servesFor?: string;
}): DaemonMsg_DelegateVerb {
  const msg: DaemonMsg_DelegateVerb = {
    type: "daemon:delegate-verb",
    requestId: opts.requestId,
    verb: opts.verb,
    args: opts.args,
    requestedBy: opts.requestedBy,
  };
  if (opts.servesFor)        msg.servesFor = opts.servesFor;
  if (opts.targets?.length)  msg.targets   = opts.targets;
  if (opts.batchMode)        msg.batchMode = opts.batchMode;
  if (opts.asker)            msg.asker     = opts.asker;
  if (opts.grant)            msg.grant     = opts.grant;
  return msg;
}

export function mkDaemonVerbResult(opts: {
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  refusal?: string;
}): DaemonMsg_VerbResult {
  const msg: DaemonMsg_VerbResult = {
    type: "daemon:verb-result",
    requestId: opts.requestId,
  };
  if (opts.result !== undefined) msg.result = opts.result;
  if (opts.error  !== undefined) msg.error  = opts.error;
  if (opts.refusal !== undefined) msg.refusal = opts.refusal;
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
  grant?: WikiGrant;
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
  if (opts.grant)            msg.grant     = opts.grant;
  return msg;
}

export function mkWikiVerbResult(opts: {
  requestId: string;
  result?: Record<string, unknown>;
  error?: string;
  refusal?: string;
}): WikiMsg_VerbResult {
  const msg: WikiMsg_VerbResult = {
    type: "wiki:verb-result",
    requestId: opts.requestId,
  };
  if (opts.result !== undefined) msg.result = opts.result;
  if (opts.error  !== undefined) msg.error  = opts.error;
  if (opts.refusal !== undefined) msg.refusal = opts.refusal;
  return msg;
}
