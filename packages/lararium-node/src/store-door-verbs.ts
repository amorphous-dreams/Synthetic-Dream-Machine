/**
 * store-door-verbs — the store's one door table: every command that touches the vessel's store, as one entry.
 *
 * ONE STORE, ONE HOLDER. While a vessel stands, its process holds the store: the Repo its peers sync, the walk
 * records its walk client writes, the hosting state its sorter reads. A command that opened a second Repo beside
 * it changed bytes the running replica never saw — a ban sat on disk while the gate kept answering the banned
 * nym, a roll's act sat on disk while the walkers' next dial read the replica without it. So each command routes
 * its verb here over the local socket whenever the vessel stands, and its entry runs against the live holder; with
 * no vessel standing, the command runs the same entry itself through `storeDoorDirect`, which holds the store for
 * the moment of the act (`ownedStore`). One table, two holders, never both at once.
 *
 *   nexus-kapae · nexus-kapae-list               the antigen board (`commands/nexus-kapae`)
 *   nexus-contract · nexus-roll-anchor · nexus-members-list
 *                                                the carriage board's writer, its roll anchor and its reader
 *                                                (`commands/nexus-contract`)
 *   nexus-cabal-act · nexus-cabal-cosign · nexus-cabal-standing
 *                                                the seat quorum's admission into the Kahu cabal, on the
 *                                                carriage board under its own prefix (`commands/nexus-cabal`)
 *   nexus-release                                the steward's seal of a floor release, with the cabal's approval of the
 *                                                manifest's exact bytes, landed on the publication board (`commands/nexus-release`)
 *   floor-cut                                    the floor the next release names, cut from the house's checkout (`commands/floor-cut`)
 *   nexus-posture                                the per-Nexus federation posture joint (`nexus-doc`)
 *   nexus-admit-take                             a carried admit bundle's offline take + live re-present
 *                                                (`admit-bundle`)
 *   nexus-carry-take                             a carried carry bundle onto this place's own board replica
 *                                                (`carry-bundle`: a herm's explicit join)
 *   edge-kapae                                   the edge shadow board (`commands/edge-kapae-cmd`)
 *   edge-seat-facts · edge-seat-marks            the key side's facts and marks (`commands/edge-seats`)
 *   edge-partial · edge-cosign                   a quorum edge act between seats on separate vessels (`commands/edge-cosign`)
 *   cabal-vouch · cabal-join                     the vouch board (`commands/cabal-vouch`, `commands/cabal-join`)
 *   cabal-face                                   the acting face's key in one realm (`commands/cabal-face`)
 *   fleet-join-offer · fleet-join-answer         the root holder's half of the fleet-join door (`commands/fleet-join`)
 *   fleet-join-request · -land · -abandon        the joinee's half, as the place: its keys mint inside its own vessel
 *   handle-publish · handle-burn · handle-rotate · handle-attest
 *                                                the WHO board (`commands/handle`)
 *   persona-new                                  a face onto a standing place (`commands/init`)
 *   persona-lease                                a signed lease advance for a face (`commands/persona-lease`)
 *   persona-kel-head                             a persona-KEL head off the local board (`local-persona-kel`)
 *   nexus-publish                                an offering onto the publication board (`commands/nexus-publish`); `terms` reads
 *                                                the descriptor a pūlama's hand signs, `signed` lands the offering it signed
 *   nexus-offering-inspect                       one carried offering, read off the publication board
 *                                                (`commands/nexus-offering-inspect`)
 *   raise-sign                                   a raise grant off the carriage board (`commands/raise-sign`)
 *   kahua-propose · kahua-lift · kahua-withdraw · kahua-carry · kahua-read
 *                                                a face's kahua stage: a proposal, the operator's lift of an entry put
 *                                                into the face's local canon (unsigned), a withdraw
 *                                                (cap read off the island, grant out of custody), reads (`commands/kahua`)
 *
 * A REFUSAL is an answer, never a fault: it comes back as `{ refused, refusal }` (the door's words, and the name
 * the entry refuses under), so the CLI names it exactly as the direct path does. An entry hands back what its command prints; the command's own process prints it, so an entry that ran
 * inside the standing vessel never speaks into the vessel's log, and no secret rides an entry's answer.
 *
 * ONE AFTER-WRITE HOOK, not a refresh VERB. `onRolled` is this door's one hook for "something just landed on a
 * board a running vessel's live readings depend on". Every entry that writes a board or a practice joint — a host
 * roll, a kapae, a carriage admit/revoke/carry/uncarry, a posture flip, a taken admit bundle — calls it after its
 * write counts. The standing vessel supplies the one closure that re-folds its live holders, re-verdicts its
 * Repo and re-presents its dial (`open-node-vessel.ts`); `storeDoorDirect` supplies none, because no live reading
 * stands to refold — the next boot's own cold read picks up what a direct act wrote.
 *
 * THE HOOK MAY RUN LONG, SO EVERY ENTRY AWAITS IT UNDER A BUDGET. `onRolled` now answers synchronously OR through
 * a promise — the refold itself still runs exactly once (`open-node-vessel.ts` serializes it), but an entry that
 * fires it waits for the hook's own settle (no clock answers for it; the caller's socket wait bounds a wedged refold). An entry that reads a boolean off this return, never off whether the hook merely EXISTS,
 * can never claim a live re-presentation it has no evidence for.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-invite
 */

import { routingString } from "./routing-arg.js";
import { takeWardTicket, type WardCredential } from "./ward-credential.js";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { CanonOfferRefused } from "@lararium/mesh/canon-offer";
import { type FloorMountMove, type FloorSettle } from "@lararium/mesh/floor-pin";
import type { FloorKeyRefusal } from "@lararium/mesh/floor-registry";

/** The route an entry's own ticket resolved to, carried beside its arguments under a key no wire spells (seat-harness#/the-ward). */
const WARD_ARG: unique symbol = Symbol("ward");
const wardOf = (args: Readonly<Record<string, unknown>>): WardCredential | undefined => (args as { [WARD_ARG]?: WardCredential })[WARD_ARG];

/**
 * Resolve an entry's `wardRef` once, for the act it names: the ticket the CLI parked over the custody frame, bound to this verb and
 * these arguments. A ref spent on another act refuses `ward-ticket-mismatch` by name, and the ticket burns.
 */
function withWard(verb: string, entry: Entry): Entry {
  return async (args, context) => {
    let ward: WardCredential | undefined;
    try { ward = takeWardTicket(args["wardRef"], { verb, args }); }
    catch (e) { if (e instanceof WardRefused) return { verb, refused: e.message, refusal: e.reading }; throw e; }
    return entry(ward ? Object.assign({ ...args }, { [WARD_ARG]: ward }) : args, context);
  };
}
import { unlockedFaceOrdinals } from "./custody-seat.js";
import { runPromoteVerb } from "./commands/promote.js";
import { runSwarmVerb } from "./commands/swarm.js";
import { runRiteVerb, type RiteAction } from "./commands/rite.js";
import { PromoteRefused } from "@lararium/mesh/promote";
import { KapaeRefused } from "@lararium/mesh/promote-kapae";
import { SwarmRefused, type SwarmWikiPort } from "@lararium/mesh/swarm-tiddlers";
import { SWARM_VERB_HAND_CODES } from "@lararium/mesh/swarm-door";
import { SENSE_HAND_CODES } from "@lararium/mesh/sensorium-lifecycle";
import { type PromoteCommandRequest } from "@lararium/mesh/promote-command";
import { handCodesOf } from "@lararium/mesh/hand-refusal";
import { faceRouteBindDigest, FaceRouteAbsent, FaceRouteRefused, withFaceRoute } from "./face-route.js";
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { randomBytes } from "node:crypto";
import { hasLine, pagePlaneEntries, param, type VerbReactor } from "@lararium/tw5";
import type { HandleClaim } from "@lararium/mesh/handle-kel";
import { federationPostureFromDoc } from "@lararium/mesh/nexus-seal-seed";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { readNexusActPartial } from "@lararium/mesh/nexus-partial";
import { type FederationPosture } from "@lararium/mesh/federation-gate";
import { type CarriageAction } from "@lararium/mesh/carriage-registry";
import { type KahuQuorumSeats } from "@lararium/mesh/kapae-antigen";
import { type SealEpoch } from "@lararium/mesh/wax-stamp";
import { runCabalAct, runCabalCosign, runCabalStanding, NexusCabalError } from "./commands/nexus-cabal.js";
import { runFloorRelease } from "./commands/nexus-release.js";
import { runPromoteOpen, runPromoteSign, runPromoteCheck, PromoteError } from "./commands/nexus-promote.js";
import { runFloorCut } from "./commands/floor-cut.js";
import { runFloorAccept, runFloorAdopt, runFloorSettle, runFloorStatus, FloorRefused, type CanonAsk } from "./commands/floor.js";
import { casDirForStorage } from "./node-cas.js";
import { runNexusKapae, runNexusKapaeList, runNexusKapaeOpen, runNexusKapaePartial, NexusKapaeError } from "./commands/nexus-kapae.js";
import { runNexusContract, runNexusContractOpen, runNexusContractPartial, runNexusRollAnchor, runNexusRollAnchorOpen, runNexusRollAnchorPartial, runEdgeRollAnchorOpen, runEdgeRollAnchorPartial, runEdgeRollAnchorStanding, runNexusRollPriorAnchorCheck, runNexusMembersList, NexusContractError } from "./commands/nexus-contract.js";
import { runEdgeKapae, EdgeKapaeError } from "./commands/edge-kapae-cmd.js";
import { runPersonaLease, PersonaLeaseError } from "./commands/persona-lease.js";
import { runIntentCommand, runKeeperCosign, IntentRefused, type IntentCommandOptions } from "./commands/intent.js";
import { runIntentRelayCommand } from "./commands/intent-relay.js";
import { runKahuaCommand, KahuaRefused, type KahuaAction } from "./commands/kahua.js";
import { FaceNotNamed, faceVerbArgs } from "./face-selector.js";
import { runEdgeRollAnchors, rollAnchorFace, EdgeRollAnchorError } from "./commands/edge-roll-anchor.js";
import { runEdgeSeatFacts, runEdgeSeatMarks, EdgeSeatError, type WornFleet } from "./commands/edge-seats.js";
import { runEdgePartial, runEdgeCosign, EdgeCosignError } from "./commands/edge-cosign.js";
import { runCabalVouch, CabalVouchError } from "./commands/cabal-vouch.js";
import { runCabalFace, runCabalFeed, CabalFaceError, type AskIslandAsFace } from "./commands/cabal-face.js";
import { runCabalJoin, CabalJoinError } from "./commands/cabal-join.js";
import { runFleetJoinAnswer, runFleetJoinOffer, runFleetJoinRequest, runFleetJoinLand, runFleetJoinAbandon, FleetJoinRefused } from "./commands/fleet-join.js";
import { runHandlePublish, runHandleBurn, runHandleRotate, runHandleAttest } from "./commands/handle.js";
import { runFoundTheFace } from "./commands/init.js";
import { runNexusPublishPlugins, runNexusPublishTerms, NexusPublishError } from "./commands/nexus-publish.js";
import { runNexusInspectOffering, NexusOfferingInspectError } from "./commands/nexus-offering-inspect.js";
import { runRaiseSign, RaiseSignError } from "./commands/raise-sign.js";
import { makeLocalPersonaKelHeadAndSeqResolver } from "./local-persona-kel.js";
import { ownedStore } from "./owned-store.js";
import { larDataDir, readCatalogPointer } from "./vessel-paths.js";
import { readNexusDoc, writeNexusPractice } from "./nexus-doc.js";
import { takeAdmitBundle, AdmitBundleError } from "./admit-bundle.js";
import { takeCarryBundle, CarryBundleError } from "./carry-bundle.js";
import { listPersonaRoots, loadVesselVerifyingKey } from "./node-vessel-identity.js";
import { listAnchoredPersonas } from "./identity-anchors.js";

/** A place that lit no face stands as a herm: it holds no persona root and anchors no face (a joinee anchors one). */
async function standsAsHerm(): Promise<boolean> {
  return (await listPersonaRoots()).length === 0 && (await listAnchoredPersonas()).length === 0;
}

/** What the entries read off their holder. */
export interface StoreDoorDeps {
  readonly storageDir: string;
  readonly casDir?: string;
  readonly restartWiki?: (wiki: string) => Promise<void>;
  readonly sealHome:   string;
  /** The store's one holder — the running vessel's own Repo, or the direct holder's (`ownedStore`). */
  readonly repo:       Repo;
  /** The catalog named by the held store; absent when the store names none. */
  readonly catalogUrl?: string | undefined;
  /**
   * A write just counted. `nexusAid` names the Nexus whose reading an entry moved (a carried charter's take); every other caller
   * passes nothing. Absent on `storeDoorDirect` — a direct act has no live reading to refold.
   *
   * A caller MAY resolve `true` to claim it re-presented this write live, synchronously or through a promise.
   * Any other settlement (`false`, plain `void`, or a promise that resolves either) claims NOTHING about the
   * outcome. Every entry that fires this awaits it through `awaitOnRolled` (below), which waits for the hook's own settle and never lets a slow or rejected refold throw through the entry that triggered it.
   */
  /** `ward`: the route of the act that rolled (a take's), carried to the re-present it asks for, as an argument (seat-harness#/the-ward). */
  readonly onRolled?:  (nexusAid?: string, ward?: WardCredential) => boolean | void | Promise<boolean | void>;
  /**
   * Ask the daemon island's `seat-duties` verb as the vessel, with the facts handed in: the standing vessel's main
   * thread signs the ask (`askSeatDuties`). Absent where no sovereign vessel stands: a direct act holds no
   * island, and a floor's island holds no veil.
   */
  readonly seatDuties?: (facts: { readonly fleetRoot: string; readonly acts: readonly unknown[]; readonly rolled: readonly string[] }) => Promise<Record<string, unknown>>;
  /** Ask the daemon island one verb as a face from the main thread (a feed's `realm-feed`); absent where no island stands. */
  readonly askIsland?: AskIslandAsFace;
  /** The daemon island's canon read (`canon-layer`) for the floor cut; absent where no island stands. */
  readonly canon?: CanonAsk;
  /** The fleet the standing vessel WEARS (its device edge's root, its own atom), lent by the composer so the operator's
   *  road settles a joinee's own fleet as the fold does (road `T34`). Absent on a direct act and at the floor. */
  readonly wornFleet?: () => WornFleet | undefined;
  /** The daemon wiki the swarm's controls rest in, where a daemon stands; absent on a direct act, which refuses every swarm entry by name. */
  readonly swarmWiki?: SwarmWikiPort;
  /**
   * The face the standing composition MOUNTS in its daemon island (lit and proved), by handle index; null where none stands
   * lit. A face's stage read (`kahua-read`) answers `mount` and `mounted` off it, so the seed and the import lay a face's private mirrors only into the one face whose
   * daemon working document the composition holds. Absent on a direct act, whose answers carry no `worn`.
   */
  readonly mountFace?: () => number | null;
  /**
   * The relation this composition PROVED a lit face under, by handle index (the worn face's and every lit sibling's), else null.
   * A face's stage read names it beside the stage, so a lit face the stage cannot read (a non-worn face whose fold will not load)
   * still names the relation its root carries, and its stage reads `unread` with the cause. Absent on a direct act.
   */
  readonly composedRelation?: (face: number) => string | null;
  /**
   * Rewrite each recipe's floor entry in the floor document after a floor accept or adopt (`@lararium/mesh`
   * `publishFloorMounts`), so the daemon island and every live wiki swap on its change; answers each entry it moved. Absent on
   * a direct act, which holds no live island: the accepted floor mounts at the next boot.
   */
  readonly floorSwap?: (manifest: string) => Promise<readonly FloorMountMove[]>;
  /**
   * THE SETTLE DOOR (step-5b §N): hold on the floor document's change event until `recipe`'s floor entry names a floor whose record
   * index carries `title` at envelope CID `cid` (`@lararium/mesh` `holdFloorSettle`). Absent on a direct act, which holds no floor
   * document to follow: the entry refuses `floor-settle-unheld`.
   */
  readonly floorSettle?: (ask: { readonly recipe: string; readonly title: string; readonly cid: string }, signal?: AbortSignal) => Promise<FloorSettle>;
  /** The standing composition's floor key answer (null where it stands), which gates every floor accept write; absent on a
   *  direct act, whose Repo's rest answers. */
  readonly floorKey?: () => FloorKeyRefusal | null;
  /**
   * A face's local canon `bags/daemon-<F>` by relation, as the standing vessel opens it (`faceCanonThroughState`): a kahua
   * lift reads its staged entry there, where the wiki's put writes one. Absent on a direct act, whose lift refuses
   * `kahua-lift-unstaged`.
   */
  readonly faceCanon?: (relation: string) => Promise<DocHandle<LarDoc> | null>;
  /**
   * Light a face beside the worn one in the standing composition (the lit set): its provider stands, so its stage reads and
   * a wave may name it. A face `persona-new` founds on a standing vessel lights at its birth, its custody already open.
   * Absent on a direct act and at the floor, where no composition stands to light it in.
   */
  readonly lightFace?: (handleIndex: number) => Promise<void>;
}

/**
 * Await `onRolled`'s return to its OWN settle. A sync return (or no hook at all) settles at once; a promise that
 * resolves `true` reads `true`; anything else (a resolve of any other value, or a throw) reads `false`. No timer answers
 * for the hook: the refold ends on its serialized queue's settle, and a refold wedged alive leaves the caller's own
 * socket wait to bound the verb. A late rejection never surfaces here.
 */
export async function awaitOnRolled(call: boolean | void | Promise<boolean | void>): Promise<boolean> {
  if (!(call instanceof Promise)) return call === true;
  return call.then((v) => v === true).catch(() => false);
}

/** The door's entries, by name — each command's routed call names exactly one of these. */
export const STORE_DOOR_VERBS = [
  "nexus-kapae", "nexus-kapae-list", "nexus-kapae-open", "nexus-kapae-partial", "nexus-contract", "nexus-contract-open", "nexus-contract-partial", "nexus-roll-anchor", "nexus-roll-anchor-open", "nexus-roll-anchor-partial", "nexus-roll-prior-anchor", "nexus-members-list",
  "nexus-cabal-act", "nexus-cabal-cosign", "nexus-cabal-standing", "nexus-approve-open", "nexus-approve-sign", "nexus-approve-check", "nexus-release", "floor-cut", "floor-status", "floor-settle", "floor-accept", "floor-adopt", "floor-adopt-apply",
  "nexus-posture", "nexus-admit-take", "nexus-carry-take", "seal-home-refold",
  "edge-kapae", "edge-seat-facts", "edge-seat-duties", "edge-seat-marks", "edge-partial", "edge-cosign", "cabal-vouch", "cabal-join", "cabal-face", "cabal-feed",
  "fleet-join-offer", "fleet-join-answer", "fleet-join-request", "fleet-join-land", "fleet-join-abandon",
  "nexus-roll-anchor-edge", "nexus-roll-anchor-edge-open", "nexus-roll-anchor-edge-partial", "nexus-roll-anchor-edge-standing",
  "handle-publish", "handle-burn", "handle-rotate", "handle-attest", "persona-new", "persona-lease", "persona-kel-head",
  "nexus-publish", "nexus-offering-inspect", "raise-sign",
  "intent-issue", "intent-show", "intent-ask", "intent-answer", "intent-steer", "intent-root",
  "intent-relay-enable", "intent-relay-disable", "intent-relay-status", "intent-relay-rotate",
  "kahua-propose", "kahua-lift", "kahua-withdraw", "kahua-carry", "kahua-read",
  "promote-prepare", "promote-commit", "promote-drop", "promote-orphan", "promote-list", "kapae-raise", "kapae-lower", "kapae-flag",
  "swarm-show", "swarm-lei-kui", "swarm-lei-unstring", "swarm-lei-restring",
  "rite-begin", "rite-land", "rite-abandon", "rite-receipts", "rite-offer",
] as const;
export type StoreDoorVerb = (typeof STORE_DOOR_VERBS)[number];

/**
 * THE ENTRIES THAT ACT AS A FACE: each signs, opens or writes under one face's key (its atom, its root, its handle or its
 * key in a realm), so on a running vessel each rides a session of that face (session-contract#/the-hands) and never
 * the maintenance frame. An entry names its face by `face`, or by `handleIndex` on the handle and persona entries; naming
 * none, the command resolves the one face standing open. An entry that reads a face acts as that face, wherever it sits
 * (the relay entries that enable, disable or read one face's relay). Every other entry acts as the place: the Nexus
 * steward's seat acts, the place's key-side duties, a face's founding, the relay key's rotation, the refold, and reads
 * of what the place holds, and a rite's receipt, which the place signs over a tree.
 */
export const STORE_DOOR_FACE_VERBS: ReadonlySet<StoreDoorVerb> = new Set<StoreDoorVerb>([
  "edge-kapae", "edge-partial", "edge-cosign", "cabal-vouch", "cabal-join", "cabal-face", "cabal-feed",
  "fleet-join-offer", "fleet-join-answer", "nexus-roll-anchor-edge", "nexus-roll-anchor-edge-open", "nexus-roll-anchor-edge-partial", "nexus-roll-anchor-edge-standing",
  "handle-publish", "handle-burn", "handle-rotate", "handle-attest", "persona-lease", "nexus-publish", "raise-sign",
  "intent-issue", "intent-show", "intent-ask", "intent-answer", "intent-steer", "intent-root",
  "intent-relay-enable", "intent-relay-disable", "intent-relay-status",
  "kahua-propose", "kahua-lift", "kahua-withdraw", "kahua-carry", "kahua-read",
  "promote-prepare", "promote-commit", "promote-drop", "promote-orphan", "promote-list", "kapae-raise", "kapae-lower", "kapae-flag",
  "swarm-show", "swarm-lei-kui", "swarm-lei-unstring", "swarm-lei-restring",
  "rite-begin", "rite-land", "rite-abandon", "rite-receipts", "rite-offer",
]);

/**
 * The kahua entries a person's hand alone runs: a lift, a withdraw and a carry. A session the `seat` hand opened (a
 * spirit) refuses each one at the socket (`handOnlyActs`), so an AI seat proposes and reads and never lifts.
 */
export const KAHUA_OPERATOR_VERBS: ReadonlySet<StoreDoorVerb> = new Set<StoreDoorVerb>(["kahua-lift", "kahua-withdraw", "kahua-carry"]);

/**
 * THE WINGS' VIEWS OF THE ONE HAND TABLE (`HAND_ADMITS`, `custody.hand.admits`, `@lararium/mesh/hand-refusal`): each names the
 * entries one door family answers, read off that table, so no wing keys a code of its own. A seat session refuses each before
 * custody reads; the socket reads the asker off the peer (`peerKindOf`), and the island's own reactor reads it again.
 */
const storeEntries = (map: ReadonlyMap<string, string>): ReadonlyMap<string, string> =>
  new Map([...map].filter(([verb]) => (STORE_DOOR_VERBS as readonly string[]).includes(verb)));

/** The promote and kapae store entries a hand alone settles (a stage's commit, drop or orphan; a kapae's raise or lower). */
export const PROMOTE_HAND_CODES: ReadonlyMap<string, string> = storeEntries(handCodesOf("promote", "kapae"));

/** The swarm entries only a hand runs (a lei); `swarm-show` stays open to a seat. */
export const SWARM_HAND_CODES: ReadonlyMap<string, string> = new Map(Object.entries(SWARM_VERB_HAND_CODES));

/** The floor's accept moves the vessel's floor: a person's act alone (w26-floor-lane#/the-vessel-pin); a seat reads the status. */
export const FLOOR_HAND_CODES: ReadonlyMap<string, string> = handCodesOf("floor");

/**
 * The daemon island's wiki verbs a person's hand alone runs: `retire-wiki` unmints a face's wiki shell. It rides a session's
 * `session:call` (an island verb, never a face entry), so the socket refuses a seat's call by this code, and the island's own
 * reactor refuses any asker but a terminal's (`retire-needs-hand`). THE SHARE ENTRIES ARE A PERSON'S ACT (sealed-store#/the-share-config):
 * `share-set` writes who reads and writes a bag, and `share-apply` seats faces and hands each a lockbox under the owner's session,
 * so no agent surface reaches either.
 */
export const WIKI_HAND_CODES: ReadonlyMap<string, string> = handCodesOf("retire", "share");

/**
 * The sense lifecycle's hand verbs (`promote`, `retire`, `un-retire`, `purge`): island verbs a session's `session:call` carries,
 * so the socket refuses a seat's call by this code, and the island's own reactor refuses any asker but a terminal's
 * (`sense-needs-hand`, hitl-reads-a-hand).
 */
export const SENSE_HAND_DOOR_CODES: ReadonlyMap<string, string> = new Map(Object.entries(SENSE_HAND_CODES));

/**
 * The vessel verbs that write the operator's disk a person's hand alone runs: `wiki-render-out` lands derived bytes in a bound
 * working layer (a disk write grant), so the socket refuses a seat's ask by this code, on a session and on a one-shot line alike.
 */
export const DISK_WRITE_HAND_CODES: ReadonlyMap<string, string> = handCodesOf("render-output");

/**
 * The rite entry a person's hand alone runs: `rite-abandon` sets a begun half down (a kāpae over it), so the socket refuses a seat's
 * ask `hand-act-only`, the code every hand act answers an AI seat with (`hand-refusal`). The spending entries stay open to a seat.
 */
export const RITE_HAND_CODES: ReadonlyMap<string, string> = new Map([["rite-abandon", "hand-act-only"]]);

/** The socket's one hand-only table: every code a seat session refuses, promote, swarm, floor, wiki, sense, disk writes and the rite's abandon together. */
export const STORE_DOOR_HAND_CODES: ReadonlyMap<string, string> = new Map([...PROMOTE_HAND_CODES, ...SWARM_HAND_CODES, ...FLOOR_HAND_CODES, ...WIKI_HAND_CODES, ...SENSE_HAND_DOOR_CODES, ...DISK_WRITE_HAND_CODES, ...RITE_HAND_CODES]);
/** The acts a seat session refuses at the socket: the kahua operator entries (`beyond-profile`) and every entry of the code table. */
export const STORE_DOOR_HAND_ONLY_ACTS: ReadonlySet<string> = new Set([...KAHUA_OPERATOR_VERBS, ...STORE_DOOR_HAND_CODES.keys()]);

/**
 * The face a face entry names: `face`, else `handleIndex`; undefined where it names none. The two naming different faces
 * refuse `face-record-other-face` (`FaceNotNamed`): one choice, never split between two spellings.
 */
export function storeVerbFace(args: Readonly<Record<string, unknown>>): number | undefined {
  const named = (["face", "handleIndex"] as const).map((key) => args[key])
    .filter((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0);
  if (named.some((v) => v !== named[0])) {
    throw new FaceNotNamed(`face-record-other-face: the entry names face h${named[0]} and h${named[1]}; name one face`);
  }
  return named[0];
}

/** An entry: its args, and the ask's context where one rode in (`signal` aborts as the caller leaves; a direct act carries none). */
type Entry = (args: Readonly<Record<string, unknown>>, context?: { readonly signal?: AbortSignal }) => Promise<Record<string, unknown>>;

/** A face entry that wore no session, or named a face its session did not wear. */
export class FaceVerbRefused extends Error {}

/** The refusals an entry answers as `{ refused }` — every class a command names as a clean refusal. */
const REFUSALS = [
  NexusKapaeError, NexusContractError, EdgeKapaeError, PersonaLeaseError, FaceNotNamed, EdgeRollAnchorError, EdgeSeatError, EdgeCosignError, CabalVouchError, CabalJoinError, CabalFaceError,
  NexusPublishError, NexusOfferingInspectError, RaiseSignError, AdmitBundleError, FleetJoinRefused, NexusCabalError,
  CarryBundleError, PromoteError,
  IntentRefused,
  KahuaRefused, PromoteRefused, KapaeRefused, SwarmRefused,
  FaceVerbRefused, FloorRefused, CanonOfferRefused,
] as const;

const str = (v: unknown): string | undefined => (typeof v === "string" && v.length > 0 ? v : undefined);
const int = (v: unknown): number | undefined => (typeof v === "number" && Number.isInteger(v) ? v : undefined);
const strs = (v: unknown): readonly string[] | undefined =>
  (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : undefined);
const opt = <K extends string, V>(key: K, v: V | undefined): { [P in K]?: V } =>
  (v === undefined ? {} : { [key]: v }) as { [P in K]?: V };

/** The face a fleet-join entry names: absent, or a whole number; anything else refuses `face-malformed`. */
function joinFace(args: Readonly<Record<string, unknown>>): { face?: number } {
  if (args["face"] === undefined) return {};
  const face = int(args["face"]);
  if (face === undefined || face < 0) throw new FleetJoinRefused("face-malformed", `the entry's face names no persona index: ${JSON.stringify(args["face"])}.`);
  return { face };
}

function relayFace(args: Readonly<Record<string, unknown>>): { face?: number } {
  if (args["face"] === undefined) return {};
  const face = int(args["face"]);
  if (face === undefined || face < 0 || !Number.isSafeInteger(face)) throw new IntentRefused("face-malformed: name a whole persona index");
  return { face };
}

/** The name an entry's refusal answers under: the entry's own verb, so no two doors share one word for "refused". */
export const storeRefusalName = (verb: string): string => `${verb}-refused`;

/**
 * The name an entry's swarm refusal answers under: a rite entry carries the refusal's own code (`rite-begun-stands`,
 * `rite-tree-unreadable`), so the CLI's JSON names what refused; a store with no daemon, and every other entry,
 * answers under the entry's own name.
 */
export const entryRefusalName = (verb: string, err: SwarmRefused): string =>
  verb.startsWith("rite-") && err.code !== "swarm-no-daemon" ? err.code : storeRefusalName(verb);

/** Run an entry, answering a refusal as `{ refused, refusal }`: the door's words, and the name it refuses under. */
async function answer(verb: string, run: () => Promise<Record<string, unknown>>): Promise<Record<string, unknown>> {
  try { return { verb, ...(await run()) }; }
  catch (err) {
    if (err instanceof FaceRouteRefused) return { verb, refused: err.message, refusal: "face-route-refused" };
    // A floor door's refusal carries its own name (`floor-no-charter`, `floor-engine-unoffered`): the entry answers under it, never the verb's.
    if (err instanceof FloorRefused) return { verb, refused: err.message, refusal: err.refusal };
    if (err instanceof SwarmRefused) return { verb, refused: err.message, refusal: entryRefusalName(verb, err) };
    if (REFUSALS.some((R) => err instanceof R)) return { verb, refused: (err as Error).message, refusal: storeRefusalName(verb) };
    throw err;
  }
}

/** An entry's required string argument, refused by name when absent. */
function need(verb: string, args: Readonly<Record<string, unknown>>, key: string): string {
  const v = str(args[key]);
  if (v === undefined) throw new Error(`${verb}: the entry needs "${key}"`);
  return v;
}

/** The entries over one holder, by verb. */
function storeDoorVerbs(deps: StoreDoorDeps): Record<StoreDoorVerb, Entry> {
  const entries = storeDoorVerbsBare(deps);
  return Object.fromEntries(Object.entries(entries).map(([verb, entry]) => [verb, withWard(verb, entry)])) as Record<StoreDoorVerb, Entry>;
}

function storeDoorVerbsBare(deps: StoreDoorDeps): Record<StoreDoorVerb, Entry> {
  const { storageDir, sealHome, repo } = deps;
  /** The worn fleet the composer lent, as the edge-seat entries spread it; none on a direct act. */
  const wornOf = (): { worn?: WornFleet } => { const worn = deps.wornFleet?.(); return worn ? { worn } : {}; };
  const intent = (action: IntentCommandOptions["action"], args: Readonly<Record<string, unknown>>) =>
    runIntentCommand({ repo, ...opt("catalogUrl", deps.catalogUrl), action, ...opt("ward", wardOf(args)),
      ...opt("face", int(args["face"])), ...opt("target", str(args["target"])),
      ...opt("verb", str(args["intentVerb"])), ...opt("args", args["args"]),
      ...opt("nonce", str(args["nonce"])), ...opt("to", str(args["to"])),
      ...opt("prefer", str(args["prefer"])), ...opt("class", str(args["class"])),
      ...opt("every", args["every"] === true ? true : undefined),
      ...opt("voidAt", str(args["voidAt"])), ...opt("through", str(args["through"])),
      ...opt("executor", str(args["executor"])), ...opt("detail", str(args["detail"])), ...opt("deny", args["deny"] === true ? true : undefined),
      ...opt("agent", str(args["agent"])), ...opt("prefix", str(args["prefix"])), ...opt("policy", args["policy"]),
      ...opt("asOf", str(args["asOf"])), ...opt("until", str(args["until"])),
    });
  /** The lōkahi cap as the standing vessel's island reads it; a direct act stands no island and passes none. The door asks it
   *  from its write entries alone (lift, withdraw, carry), so the ask carries `ensure`: a missing grant mints there, never on a read. */
  const kahuaCap = deps.askIsland
    ? async (presenter: string) => {
      const out = await deps.askIsland!("kahua-cap", { ensure: true }, presenter, `kahua-cap:${randomBytes(12).toString("hex")}`);
      return { held: out["held"] === true, ...(typeof out["reason"] === "string" ? { reason: out["reason"] } : {}) };
    }
    : undefined;
  const kahua = (action: KahuaAction, args: Readonly<Record<string, unknown>>) => {
    const list = (v: unknown): string[] | undefined => (Array.isArray(v) && v.every((x) => typeof x === "string") ? v as string[] : undefined);
    const parent = args["parent"] === null || args["parent"] === "none" ? null : str(args["parent"]);
    return runKahuaCommand({ repo, ...opt("catalogUrl", deps.catalogUrl), action, ...opt("ward", wardOf(args)),
      // THE HAND AT THE PŪLAMA: `terms` reads the one body the pūlama's root signs; `signed` lands the record it signed.
      ...opt("terms", args["terms"] === true ? true : undefined), ...(args["signed"] !== undefined ? { signed: args["signed"] } : {}),
      ...opt("face", int(args["face"])), ...opt("title", str(args["title"])),
      ...opt("digest", str(args["digest"])),
      ...opt("taint", list(args["taint"])),
      ...opt("sources", Array.isArray(args["sources"]) ? args["sources"] as { title: string; revision: string }[] : undefined),
      ...(parent !== undefined ? { parent } : {}),
      ...opt("proposal", str(args["proposal"])), ...opt("target", str(args["target"])),
      ...opt("proposals", args["proposals"]), ...opt("session", str(args["session"])),
      ...opt("history", args["history"] === true ? true : undefined),
      ...opt("cids", list(args["cids"])), ...opt("all", args["all"] === true ? true : undefined),
      ...opt("cap", kahuaCap), ...opt("faceCanon", deps.faceCanon), ...opt("mount", deps.mountFace),
      ...opt("lit", deps.mountFace ? async () => unlockedFaceOrdinals().catch(() => null) : undefined),
    });
  };
  const promoteVerb = (action: PromoteCommandRequest["action"], args: Readonly<Record<string, unknown>>) =>
    runPromoteVerb({ repo, ...opt("catalogUrl", deps.catalogUrl), ...opt("face", int(args["face"])), action, args, casDir: deps.casDir ?? casDirForStorage(storageDir), ...opt("restartWiki", deps.restartWiki), ...opt("ward", wardOf(args)) });
  const swarmVerb = (action: "show" | "lei-kui" | "lei-unstring" | "lei-restring", args: Readonly<Record<string, unknown>>) =>
    runSwarmVerb({ repo, ...opt("catalogUrl", deps.catalogUrl), ...opt("face", int(args["face"])), action, args, ...opt("wiki", deps.swarmWiki), ...opt("ward", wardOf(args)) });
  const riteVerb = (action: RiteAction, args: Readonly<Record<string, unknown>>) =>
    runRiteVerb({ repo, ...opt("catalogUrl", deps.catalogUrl), ...opt("face", int(args["face"])), action, args, ...opt("wiki", deps.swarmWiki) });
  return {
    "rite-begin": (args) => answer("rite-begin", () => riteVerb("begin", args)),
    "rite-land": (args) => answer("rite-land", () => riteVerb("land", args)),
    "rite-abandon": (args) => answer("rite-abandon", () => riteVerb("abandon", args)),
    "rite-receipts": (args) => answer("rite-receipts", () => riteVerb("receipts", args)),
    "rite-offer": (args) => answer("rite-offer", () => riteVerb("offer", args)),
    "swarm-show": (args) => answer("swarm-show", () => swarmVerb("show", args)),
    "swarm-lei-kui": (args) => answer("swarm-lei-kui", () => swarmVerb("lei-kui", args)),
    "swarm-lei-unstring": (args) => answer("swarm-lei-unstring", () => swarmVerb("lei-unstring", args)),
    "swarm-lei-restring": (args) => answer("swarm-lei-restring", () => swarmVerb("lei-restring", args)),
    "promote-prepare": (args) => answer("promote-prepare", () => promoteVerb("prepare", args)),
    "promote-commit": (args) => answer("promote-commit", () => promoteVerb("commit", args)),
    "promote-drop": (args) => answer("promote-drop", () => promoteVerb("drop", args)),
    "promote-orphan": (args) => answer("promote-orphan", () => promoteVerb("orphan", args)),
    "promote-list": (args) => answer("promote-list", () => promoteVerb("list", args)),
    "kapae-raise": (args) => answer("kapae-raise", () => promoteVerb("raise", args)),
    "kapae-lower": (args) => answer("kapae-lower", () => promoteVerb("lower", args)),
    "kapae-flag": (args) => answer("kapae-flag", () => promoteVerb("flag", args)),
    "intent-relay-enable": (args) => answer("intent-relay-enable", async () => { const result = await runIntentRelayCommand({ action: "enable", ...relayFace(args) }); if (deps.onRolled) await awaitOnRolled(deps.onRolled()); return result; }),
    "intent-relay-disable": (args) => answer("intent-relay-disable", async () => { const result = await runIntentRelayCommand({ action: "disable", ...relayFace(args) }); if (deps.onRolled) await awaitOnRolled(deps.onRolled()); return result; }),
    "intent-relay-status": (args) => answer("intent-relay-status", () => runIntentRelayCommand({ action: "status", ...relayFace(args) })),
    "intent-relay-rotate": () => answer("intent-relay-rotate", async () => { const result = await runIntentRelayCommand({ action: "rotate" }); if (deps.onRolled) await awaitOnRolled(deps.onRolled()); return result; }),
    "kahua-propose": (args) => answer("kahua-propose", () => kahua("propose", args)),
    "kahua-lift": (args) => answer("kahua-lift", () => kahua("lift", args)),
    "kahua-withdraw": (args) => answer("kahua-withdraw", () => kahua("withdraw", args)),
    "kahua-carry": (args) => answer("kahua-carry", () => kahua("carry", args)),
    "kahua-read": (args) => answer("kahua-read", async () => {
      const action = args["action"] === "get" ? "get" : args["action"] === "staged" ? "staged" : "list";
      const face = int(args["face"]);
      // A LIT FACE NAMES ITS RELATION: the composition proved it lit under that relation, so a list the stage cannot answer (a
      // non-worn face whose fold will not load here) still names it, and marks the stage `unread` with the cause; a reader
      // that maps faces to roots (the keep's bundle) claims the root and leaves the stage behind by name, never the root.
      const proved = action === "list" && face !== undefined ? deps.composedRelation?.(face) ?? null : null;
      let read: Record<string, unknown>;
      try {
        read = await kahua(action, args);
        if (proved !== null && read["relation"] == null) read = { ...read, relation: proved };
      } catch (e) {
        if (proved === null || !REFUSALS.some((R) => e instanceof R)) throw e;
        read = { items: [], relation: proved, stage: "unread", unread: (e as Error).message };
      }
      // THE DAEMON MOUNT, named as such: the read answers the face it names, and beside it the one face the daemon island
      // mounts (`mount`) and whether this face stands as it (`mounted`); the daemon's working layer holds the mount's document.
      const mount = deps.mountFace?.() ?? null;
      const sight = deps.mountFace && face !== undefined ? { ...read, mount, mounted: mount === face } : read;
      if (args["action"] === "staged") return sight;
      if (args["action"] === "get") {
        const title = routingString(args, "title", "kahua-read");
        return { has: hasLine(title, [param("source", "kahua-stage"), param("grain", "item"), param("verified", true)]), ...sight,
          source: "kahua-stage", grain: "item",
          ...(sight["item"] !== null && sight["item"] !== undefined ? { nextOperation: `lares kahua get ${JSON.stringify(title)} history=true` } : {}) };
      }
      const items = Array.isArray(read["items"]) ? read["items"] : [];
      const page = pagePlaneEntries(items, str(args["after"]), int(args["limit"]));
      return { has: hasLine("kahua", [param("source", "kahua-stage"), param("grain", "list"), param("count", page.count)]), ...sight,
        items: page.entries, source: "kahua-stage", grain: "list", count: page.count, next: page.next };
    }),
    "intent-issue": (args) => answer("intent-issue", () => intent("issue", args)),
    "intent-show": (args) => answer("intent-show", () => intent(args["action"] === "delegations" ? "delegations" : "show", args)),
    // THE KEEPER VEST'S CO-SIGN rides the ask door: it issues (or reads back) one ward ask over a successor.
    "intent-ask": (args) => answer("intent-ask", () => args["action"] === "keeper-cosign"
      ? runKeeperCosign({ repo, ...opt("catalogUrl", deps.catalogUrl), ...opt("face", int(args["face"])), next: String(args["next"] ?? ""),
        prev: args["prev"] === "none" ? null : String(args["prev"] ?? ""), nonce: String(args["nonce"] ?? "") })
      : intent("ask", args)),
    "intent-answer": (args) => answer("intent-answer", () => intent("answer", args)),
    "intent-steer": (args) => answer("intent-steer", () => {
      const action = args["action"];
      if (action !== "claim" && action !== "takeover" && action !== "release") throw new IntentRefused("steer-action-malformed");
      return intent(action, args);
    }),
    "intent-root": (args) => answer("intent-root", () => {
      const action = args["action"];
      if (action !== "cancel" && action !== "supersede" && action !== "release-root" && action !== "delegate" && action !== "delegate-revoke") throw new IntentRefused("root-action-malformed");
      return intent(action, args);
    }),
    "nexus-kapae": (args) => answer("nexus-kapae", async () => {
      const action = args["action"] === "un_kapae" ? "un_kapae" : "kapae";
      const r = await runNexusKapae({ action, nym: need("nexus-kapae", args, "nym"), sealHome, repo, ...opt("reason", str(args["reason"])), ...opt("aid", str(args["aid"])) });
      await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),
    "nexus-kapae-list": (args) => answer("nexus-kapae-list", async () => ({ ...(await runNexusKapaeList({ sealHome, repo, ...opt("aid", str(args["aid"])) })) })),
    // THE TWO-VAULT KAPAE DOOR (kapae#/edge-hands): an open signs with the seats this vessel holds and lands nothing;
    // a partial step judges before any signature and lands only an act that still reads complete at the write.
    "nexus-kapae-open": (args) => answer("nexus-kapae-open", async () => ({
      ...(await runNexusKapaeOpen({
        action: args["action"] === "un_kapae" ? "un_kapae" : "kapae", nym: need("nexus-kapae-open", args, "nym"), sealHome, repo,
        ...opt("aid", str(args["aid"])),
      })),
    })),
    "nexus-kapae-partial": (args) => answer("nexus-kapae-partial", async () => {
      const action = args["action"] === "kapae" ? "kapae" as const : args["action"] === "un_kapae" ? "un_kapae" as const : undefined;
      const r = await runNexusKapaePartial({ partial: args["partial"], sealHome, repo, ...opt("action", action) });
      if (r.landed) await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),

    "nexus-contract": (args) => answer("nexus-contract", async () => {
      const action = args["action"] as CarriageAction;
      const r = await runNexusContract({
        action, nym: need("nexus-contract", args, "nym"), sealHome, repo, catalogUrl: deps.catalogUrl,
        ...opt("contractSig", str(args["contractSig"])), ...opt("carrierSig", str(args["carrierSig"])), ...opt("aid", str(args["aid"])),
        ...opt("syncUrl", str(args["syncUrl"])), ...opt("floorPin", str(args["floorPin"])),
      });
      await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),
    // THE TWO-VAULT DOOR (kapae#/edge-hands). An open signs with the seats this vessel holds and lands nothing; a
    // partial step judges before any signature and lands only an act that reads complete here.
    "nexus-contract-open": (args) => answer("nexus-contract-open", async () => ({
      ...(await runNexusContractOpen({
        action: args["action"] as CarriageAction, nym: need("nexus-contract-open", args, "nym"), sealHome, repo,
        ...opt("contractSig", str(args["contractSig"])), ...opt("carrierSig", str(args["carrierSig"])), ...opt("aid", str(args["aid"])),
        ...opt("floorPin", str(args["floorPin"])),
      })),
    })),
    "nexus-contract-partial": (args) => answer("nexus-contract-partial", async () => {
      const r = await runNexusContractPartial({ partial: args["partial"], sealHome, repo });
      if (r.landed) await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),
    // A ROLL ANCHORS BY AUTHORITY. The carriage anchor is the place's act: the new quorum's seats sign it, and it rides the
    // maintenance frame as a place entry. Each realm edge anchor of the same roll is a face act, written in one face's
    // ledger, so it rides a session of that face (`nexus-roll-anchor-edge`).
    "nexus-roll-anchor": (args) => answer("nexus-roll-anchor", async () => {
      const closing = args["closing"] as KahuQuorumSeats, opened = args["opened"] as KahuQuorumSeats;
      const r = await runNexusRollAnchor({ sealHome, repo, closing, opened });
      await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),
    // The roll's realm edge anchors, as the face named, else the one standing open. With no face open the step answers
    // `no-face-open` by name and writes nothing; several open with none named refuse FaceNotNamed before any write.
    "nexus-roll-anchor-edge": (args) => answer("nexus-roll-anchor-edge", async () => {
      const closing = args["closing"] as KahuQuorumSeats, opened = args["opened"] as KahuQuorumSeats;
      const face = await rollAnchorFace(int(args["face"]));
      if (face === undefined) return { outcome: "no-face-open", edgeAnchors: [] };
      // The roll anchors every realm edge board the acting face's ledger keeps quorum acts for (kapae#/rolls).
      const edgeAnchors = await runEdgeRollAnchors({ sealHome, repo, closing, opened, openedEpoch: args["epoch"] as SealEpoch, face });
      return { outcome: "anchored", face, edgeAnchors };
    }),
    // THE TWO-VAULT ROLL ANCHOR (kapae#/rolls): both vaults hold the rolled head; the anchor's partial crosses after it.
    "nexus-roll-anchor-open": (args) => answer("nexus-roll-anchor-open", async () => ({
      ...(await runNexusRollAnchorOpen({ sealHome, repo, ...opt("aid", str(args["aid"])) })),
    })),
    // THE REALM EDGE ANCHORS OF THE SAME ROLL: one partial for each realm board this vessel keeps a quorum act for.
    "nexus-roll-anchor-edge-open": (args) => answer("nexus-roll-anchor-edge-open", async () => ({
      partials: await runEdgeRollAnchorOpen({ sealHome, repo, ...opt("aid", str(args["aid"])), ...opt("face", int(args["face"])) }),
    })),
    // Each family of the roll's partials takes its own entry: the carriage family acts as the place, the edge family as a face.
    "nexus-roll-anchor-partial": (args) => answer("nexus-roll-anchor-partial", async () => {
      if (readNexusActPartial(args["partial"])?.act.family === "edge-roll-anchor") {
        throw new NexusContractError("this partial carries a realm edge anchor, a face's act: take it with the edge entry (`nexus-roll-anchor-edge-partial`)");
      }
      const r = await runNexusRollAnchorPartial({ partial: args["partial"], sealHome, repo });
      if (r.landed) await awaitOnRolled(deps.onRolled?.());
      return { ...r };
    }),
    "nexus-roll-anchor-edge-partial": (args) => answer("nexus-roll-anchor-edge-partial", async () => {
      const read = readNexusActPartial(args["partial"]);
      if (read?.act.family !== "edge-roll-anchor") {
        throw new NexusContractError("this partial carries no realm edge anchor: take it with the place's entry (`nexus-roll-anchor-partial`)");
      }
      const face = opt("face", int(args["face"]));
      const r = await runEdgeRollAnchorPartial({ partial: args["partial"], sealHome, repo, ...face });
      if (r.landed) await awaitOnRolled(deps.onRolled?.());
      return { ...r, edgeAnchors: await runEdgeRollAnchorStanding({ sealHome, repo, aid: read.aid, ...face }) };
    }),
    // Where each realm's edge anchor of the standing roll stands in one face's ledger: a read as that face.
    "nexus-roll-anchor-edge-standing": (args) => answer("nexus-roll-anchor-edge-standing", async () => ({
      edgeAnchors: await runEdgeRollAnchorStanding({ sealHome, repo, ...opt("aid", str(args["aid"])), ...opt("face", int(args["face"])) }),
    })),
    // A ROLL WAITS ON ITS PRIOR ANCHOR (operator ruling 2026-10-15): the roll's open asks here before any card reads.
    "nexus-roll-prior-anchor": (args) => answer("nexus-roll-prior-anchor", async () => ({
      ...(await runNexusRollPriorAnchorCheck({ sealHome, repo, ...opt("aid", str(args["aid"])) })),
    })),
    "nexus-members-list": (args) => answer("nexus-members-list", async () => ({
      ...(await runNexusMembersList({ sealHome, repo, ...opt("aid", str(args["aid"])) })),
    })),
    // THE KAHU CABAL (kahu#/seed-and-nexus, ADMISSION TAKES THE SEAT QUORUM). An act signs with the seats held here
    // and lands once it counts; short of the threshold it answers a partial a person carries to the next vault.
    "nexus-cabal-act": (args) => answer("nexus-cabal-act", async () => ({
      ...(await runCabalAct({
        repo, sealHome, group: need("nexus-cabal-act", args, "group"),
        action: args["action"] === "remove" ? "remove" : "admit", ...opt("aid", str(args["aid"])),
      })),
    })),
    "nexus-cabal-cosign": (args) => answer("nexus-cabal-cosign", async () => ({
      ...(await runCabalCosign({
        repo, sealHome, partial: args["partial"], confirmActCid: need("nexus-cabal-cosign", args, "confirmActCid"), ...opt("aid", str(args["aid"])),
      })),
    })),
    "nexus-cabal-standing": (args) => answer("nexus-cabal-standing", async () => ({
      ...(await runCabalStanding({ repo, sealHome, group: need("nexus-cabal-standing", args, "group"), ...opt("aid", str(args["aid"])) })),
    })),

    // THE SEATS' APPROVAL of one promotion's exact bytes (kahu#/chartered-classes): the seat lines rest sealed in this vessel, so the
    // standing vessel's key session signs here, the way the cabal's act and co-sign sign. An open or a confirmed sign rides a person's
    // hand (`HAND_ADMITS`); a check reads the verdict alone.
    "nexus-approve-open": (args) => answer("nexus-approve-open", async () => {
      const actClass = str(args["actClass"]) ?? "high-impact";
      if (actClass !== "ordinary" && actClass !== "high-impact") throw new PromoteError("REFUSED: class takes ordinary or high-impact.");
      return { ...(await runPromoteOpen({
        sealHome, file: need("nexus-approve-open", args, "file"), purpose: need("nexus-approve-open", args, "purpose"),
        surface: need("nexus-approve-open", args, "surface"), actClass, ...opt("aid", str(args["aid"])),
      })) };
    }),
    "nexus-approve-sign": (args) => answer("nexus-approve-sign", async () => ({
      ...(await runPromoteSign({
        sealHome, approval: args["approval"], ...opt("aid", str(args["aid"])),
        ...opt("confirmStatement", str(args["confirmStatement"])), ...opt("confirmHash", str(args["confirmHash"])),
      })),
    })),
    "nexus-approve-check": (args) => answer("nexus-approve-check", async () => ({
      verdict: await runPromoteCheck({ sealHome, approval: args["approval"], file: need("nexus-approve-check", args, "file"), ...opt("aid", str(args["aid"])) }),
    })),

    // THE FLOOR RELEASE (w26-floor-lane#/the-slices): one porch body per Nexus, sealed by a seat held here, the approval attached.
    "nexus-release": (args) => answer("nexus-release", async () => ({
      ...(await runFloorRelease({
        repo, sealHome, manifestFile: need("nexus-release", args, "manifestFile"), approval: args["approval"], casDir: casDirForStorage(storageDir), ...opt("aid", str(args["aid"])),
      })),
    })),

    // THE RELEASE WIRING: cut the floor the next release names from house canon. It stages the floor in this hearth's CAS and
    // writes the manifest file; it lands nothing.
    "floor-cut": (args) => answer("floor-cut", async () => ({
      ...(await runFloorCut({ repo, sealHome, casDir: deps.casDir ?? casDirForStorage(storageDir), out: need("floor-cut", args, "out"), ...opt("aid", str(args["aid"])) })),
    })),

    // THE PLACE'S FLOOR ACCEPT (w26-floor-lane#/the-vessel-pin): one accept per (place, Nexus) in the place's daemon document, moved only by
    // a person's accept, which walks `prior`; the floor key gates the write. Both entries answer the mesh's own decision; a refusal rides as data.
    "floor-status": (args) => answer("floor-status", async () => ({
      ...(await runFloorStatus({ repo, sealHome, casDir: deps.casDir ?? casDirForStorage(storageDir), storageDir, ...opt("aid", str(args["aid"])), ...opt("porch", str(args["porch"])) })),
    })),
    // THE SETTLE DOOR: has the house's canon source followed a checkout write? The entry holds on the floor entry's change event
    // until a floor carries the named record (title, envelope CID), and answers that floor; the caller's leaving ends it.
    "floor-settle": (args, context) => answer("floor-settle", async () => {
      if (!deps.floorSettle) throw new FloorRefused("floor-settle-unheld", "floor-settle-unheld: no standing vessel holds a floor document to follow; raise the vessel, then ask again");
      const cid = need("floor-settle", args, "cid");
      if (!/^[0-9a-f]{64}$/.test(cid)) throw new FloorRefused("floor-settle-malformed", `floor-settle-malformed: cid names no envelope CID (sha256 hex): ${cid}`);
      const held = await deps.floorSettle({ recipe: str(args["recipe"]) ?? "daemon", title: need("floor-settle", args, "title"), cid }, context?.signal);
      return { ...held };
    }),
    "floor-accept": (args) => answer("floor-accept", async () => ({
      ...(await runFloorAccept({
        repo, sealHome, ...opt("floorKey", deps.floorKey), casDir: deps.casDir ?? casDirForStorage(storageDir), ...opt("aid", str(args["aid"])), ...opt("porch", str(args["porch"])),
        ...opt("target", str(args["release"])), ...opt("floorSwap", deps.floorSwap),
      })),
    })),

    // THE LOCAL FLOOR (3d, follow-lei S2): `floor-adopt` previews the seed's plugins over the pin's base and writes nothing;
    // `floor-adopt-apply` (the hand's) applies it, or confirms or reverts a staged local floor (`act`).
    "floor-adopt": (args) => answer("floor-adopt", async () => ({
      ...(await runFloorAdopt({
        repo, sealHome, casDir: deps.casDir ?? casDirForStorage(storageDir), ...opt("aid", str(args["aid"])),
        seedCid: need("floor-adopt", args, "seedCid"), seedFloor: need("floor-adopt", args, "seedFloor"), apply: false,
      })),
    })),
    "floor-adopt-apply": (args) => answer("floor-adopt-apply", async () => {
      const common = { repo, sealHome, casDir: deps.casDir ?? casDirForStorage(storageDir), ...opt("aid", str(args["aid"])), ...opt("floorKey", deps.floorKey) };
      const act = str(args["act"]) ?? "apply";
      if (act === "confirm" || act === "revert") return { ...(await runFloorSettle({ ...common, act })) };
      if (act !== "apply") throw new Error(`floor-adopt-apply REFUSED: act names apply, confirm or revert (got "${act}")`);
      return { ...(await runFloorAdopt({ ...common, ...opt("floorSwap", deps.floorSwap),
        seedCid: need("floor-adopt-apply", args, "seedCid"), seedFloor: need("floor-adopt-apply", args, "seedFloor"), apply: true })) };
    }),

    "nexus-posture": (args) => answer("nexus-posture", async () => {
      const doc = readNexusDoc(sealHome);
      const want = args["want"];
      // A HERM ANSWERS THE KNOCK (operator ruling): OPEN by class at every gate it stands, so the charter's posture joint
      // governs nothing on a place that lit no face. A read says so; a flip refuses by name and writes nothing.
      if (await standsAsHerm()) {
        if (want !== "private" && want !== "open") return { posture: "open", present: doc !== null, wrote: false, herm: true };
        throw new Error("nexus-posture REFUSED: this place lit no face, so it stands as a herm, and a herm answers the knock by class (operator ruling) — a posture is a hearth's charter joint. Nothing was written.");
      }
      if (want !== "private" && want !== "open") {
        return { posture: federationPostureFromDoc(doc), present: doc !== null, wrote: false, herm: false };
      }
      if (!doc) {
        throw new Error("nexus-posture REFUSED: no charter doc — run `lares nexus seal seat` before setting a posture.");
      }
      const posture: FederationPosture = want;
      const path = writeNexusPractice(sealHome, { federationPosture: posture }, doc);
      // The posture joint feeds every carried reading's primary-posture closure — a flip counts at the very
      // next socket once the live gate re-reads it, so it rides the same hook a board write rides.
      await awaitOnRolled(deps.onRolled?.());
      return { posture, path, wrote: true };
    }),

    // A TAKE STANDS A LATE DIAL at a Nexus this face may present at for the first time: the founder's certificate there is a ward
    // act, so the take hands its ticket's route to the re-present it asks for, as an argument, and to nothing else.
    "nexus-admit-take": (args) => answer("nexus-admit-take", async () => { const ward = wardOf(args);
      const raw = need("nexus-admit-take", args, "raw");
      const r = await takeAdmitBundle({ sealHome, raw });
      // RE-PRESENT through the live hook when a vessel stands over this entry; `storeDoorDirect` supplies none,
      // so a bundle taken with no vessel standing simply waits for the next boot's dial to present it.
      // `represented` reads `awaitOnRolled`'s OWN claim, never merely whether a vessel stands to call
      // it: a vessel standing proves this entry COULD try to re-present, not that it DID.
      // A ROUTE THE WARD REFUSED answers by name (`reason`, e.g. `ward-dial-in-flight`), still failing closed: the bundle
      // stays kept, `represented` reads false, and the take never rides a wardless dial.
      let reason: string | undefined;
      const rolled = deps.onRolled?.(r.aid, ward);
      const named = rolled instanceof Promise ? rolled.catch((e: unknown) => { if (e instanceof WardRefused) reason = e.reading; throw e; }) : rolled;
      const represented = deps.onRolled === undefined ? false : await awaitOnRolled(named);
      return { aid: r.aid, nym: r.nym, admitCid: r.admitCid, gatePubKey: r.gatePubKey, lineage: r.lineage, path: r.path, represented, ...(reason !== undefined ? { reason } : {}) };
    }),

    // A HERM'S EXPLICIT JOIN (lar:///ha.ka.ba/lararium/node/carry-bundle): the quorum's counted carry over this vessel's own key, taken by
    // hand onto its own replica of that Nexus's carriage board; the refold the take fires stands its floor gate there at once.
    "nexus-carry-take": (args) => answer("nexus-carry-take", async () => {
      const raw = need("nexus-carry-take", args, "raw");
      const r = await takeCarryBundle({ sealHome, repo, raw, ownVesselKey: await loadVesselVerifyingKey() });
      const refolded = deps.onRolled === undefined ? false : await awaitOnRolled(deps.onRolled(r.aid));
      return { ...r, refolded };
    }),

    // A WRITE LANDED BESIDE THE SEAL HOME, NOT ON THE REPO. `accept-carriage`, `carry-for` and a carried
    // `seal import` sign or keep bytes under `sealHome` directly (a consent, a carrier seal, a grown carried
    // set) — none of them touch this vessel's Repo, so none of them belong on this table as a WRITE entry of
    // their own. But a standing vessel's live readings (`readCarried`, the antigen/board folds its dial
    // presents against) refold only on this same hook, so a caller that just changed one of those files pokes
    // it here: no Repo read, no write of its own, just the SAME refold every other entry already triggers.
    "seal-home-refold": () => answer("seal-home-refold", async () => {
      const attempted = deps.onRolled !== undefined;
      const refolded = deps.onRolled === undefined ? false : await awaitOnRolled(deps.onRolled());
      return { attempted, refolded };
    }),

    "edge-kapae": (args) => answer("edge-kapae", async () => ({
      ...(await runEdgeKapae({ ...opt("ward", wardOf(args)),
        raised: args["raised"] !== false, sealHome, repo,
        ...opt("edgeId", str(args["edgeId"])), ...opt("member", str(args["member"])), ...opt("device", str(args["device"])),
        ...(args["hand"] === "quorum" ? { hand: "quorum" as const } : {}), ...opt("realm", str(args["realm"])),
        ...opt("handleIndex", int(args["handleIndex"])), ...opt("face", int(args["face"])), ...opt("nexusAid", str(args["nexusAid"])), ...opt("parents", strs(args["parents"])),
      })),
    })),
    // THE KEY SIDE OF A REMOVAL, the vessel's two short acts around the island's `seat-duties` verb (kapae#/keys).
    "edge-seat-facts": (args) => answer("edge-seat-facts", async () => ({
      ...(await runEdgeSeatFacts({ repo, ...opt("fleetRoot", str(args["fleetRoot"])), ...wornOf() })),
    })),
    // THE OPERATOR'S ROAD TO `seat-duties`. The island's verb answers the vessel's main thread alone, so
    // `lares edge settle` asks through this entry. THE ENTRY TAKES NO FACTS FROM ITS CALLER: it names one fleet, and
    // the entry reads that fleet's facts off this vessel's own ledger and board before the main thread signs the
    // ask. So whoever reaches this entry, the vessel signs only what the vessel itself read, which the fold's own
    // settle would ask in the same words.
    "edge-seat-duties": (args) => answer("edge-seat-duties", async () => {
      const fleetRoot = str(args["fleetRoot"]);
      if (!fleetRoot || Object.keys(args).some((k) => k !== "fleetRoot")) throw new EdgeSeatError("edge-seat-duties names one fleet and nothing else: { fleetRoot }");
      if (!deps.seatDuties) throw new EdgeSeatError("no unlocked vessel stands here to answer on the key side: stand the vessel, unlock it, then settle");
      const facts = (await runEdgeSeatFacts({ repo, fleetRoot, ...wornOf() })).fleets[0];
      if (!facts) throw new EdgeSeatError("this vessel reads no facts for that fleet");
      return { ...(await deps.seatDuties({ fleetRoot: facts.fleetRoot, acts: facts.acts, rolled: facts.rolled })) };
    }),
    "edge-seat-marks": (args) => answer("edge-seat-marks", async () => ({
      ...(await runEdgeSeatMarks({ repo, fleetRoot: str(args["fleetRoot"]) ?? "", rolls: Array.isArray(args["rolls"]) ? args["rolls"] : [], ...wornOf() })),
    })),
    // THE COSIGN DOOR: a quorum edge act between seats on separate vessels (`commands/edge-cosign`).
    "edge-partial": (args) => answer("edge-partial", async () => ({
      ...(await runEdgePartial({
        realm: str(args["realm"]) ?? "", raised: args["raised"] !== false, sealHome, repo,
        ...opt("member", str(args["member"])), ...opt("voucher", str(args["voucher"])), ...opt("joiner", str(args["joiner"])),
        ...opt("nexusAid", str(args["nexusAid"])), ...opt("face", int(args["face"])),
      })),
    })),
    "edge-cosign": (args) => answer("edge-cosign", async () => ({
      ...(await runEdgeCosign({ partial: args["partial"], sealHome, repo, ...opt("confirmActCid", str(args["confirmActCid"])), ...opt("face", int(args["face"])) })),
    })),
    "cabal-vouch": (args) => answer("cabal-vouch", async () => ({
      ...(await runCabalVouch({
        joiner: str(args["joiner"]) ?? "", realm: str(args["realm"]) ?? "", sealHome, repo,
        ...opt("nexusAid", str(args["nexusAid"])), ...opt("face", int(args["face"])),
      })),
    })),
    // THE ACTING FACE'S KEY IN A REALM: `present` stands the face there (mints its key, notes the realm under its
    // Nexus); a read mints nothing (`commands/cabal-face`).
    "cabal-face": (args) => answer("cabal-face", async () => ({
      ...(await runCabalFace({
        realm: str(args["realm"]) ?? "", present: args["present"] === true, sealHome, repo,
        ...opt("nexusAid", str(args["nexusAid"])), ...opt("face", int(args["face"])),
      })),
    })),
    // THE FEED, run here as the session's face: the bond and the ask are signed on this thread and ride only its own
    // placement to the island, never an answer (`commands/cabal-face` runCabalFeed). No vessel standing, no island to feed.
    "cabal-feed": (args) => answer("cabal-feed", async () => {
      const face = int(args["face"]);
      if (!deps.askIsland || face === undefined) throw new CabalFaceError("a feed rides a standing vessel's island, on a session of the face that feeds");
      return { ...(await runCabalFeed({ realm: str(args["realm"]) ?? "", face, sealHome, repo, askIsland: deps.askIsland, ...opt("nexusAid", str(args["nexusAid"])) })) };
    }),
    "cabal-join": (args) => answer("cabal-join", async () => ({
      ...(await runCabalJoin({
        realm: str(args["realm"]) ?? "", applicant: str(args["applicant"]) ?? "", sealHome, repo, ...opt("face", int(args["face"])),
        ...opt("maxVouchesPerVoucher", int(args["maxVouchesPerVoucher"])),
        ...(args["bundle"] === undefined ? {} : { bundle: args["bundle"] }),
      })),
    })),
    // The fleet-join door's root half: an offer, and the answer to one carried request. The answer carries the face's
    // address secret SEALED to the request's own key; no secret rides it in the clear.
    // `face` names the persona index the join serves; absent, the founding face. A face that reads as no index
    // refuses by name: an act that signs authority never falls back to the founding face.
    "fleet-join-offer": (args) => answer("fleet-join-offer", async () => ({ offer: await runFleetJoinOffer({ sealHome, ...joinFace(args) }) })),
    // The answer notes the certificates it issued beside the joining device; the refold it sets off resweeps a standing
    // vessel's gates, and each sweep reads that issued book again, so the gate binds the device's face-scoped key.
    "fleet-join-answer": (args) => answer("fleet-join-answer", async () => {
      const issued = await runFleetJoinAnswer({ repo, sealHome, catalogUrl: deps.catalogUrl, request: args["request"], ...opt("syncUrl", str(args["syncUrl"])), ...opt("docUrl", str(args["docUrl"])), ...joinFace(args), ...opt("ward", wardOf(args)) });
      await awaitOnRolled(deps.onRolled?.());
      return { answer: issued };
    }),
    // The fleet-join door's joinee half, run where the vessel key stands open (no command opens it): the request mints the face's
    // custody under the route the CLI parked for this offer, and asks none when that custody already stands (`face-route-absent`
    // names the want, and the CLI parks one and runs once more); the landing founds the face on the vessel's own Repo.
    "fleet-join-request": (args) => answer("fleet-join-request", async () => {
      try {
        return { request: await withFaceRoute(str(args["faceRouteRef"]), "fleet-join-request", faceRouteBindDigest("fleet-join-request", args), () => runFleetJoinRequest({ offer: args["offer"], ...opt("ward", wardOf(args)) })) };
      } catch (e) {
        if (e instanceof FaceRouteAbsent) throw new FleetJoinRefused("face-route-absent", e.message);
        throw e;
      }
    }),
    "fleet-join-land": (args) => answer("fleet-join-land", async () => {
      await runFleetJoinLand({ repo, answer: args["answer"] });
      await awaitOnRolled(deps.onRolled?.());
      return { landed: true };
    }),
    "fleet-join-abandon": () => answer("fleet-join-abandon", async () => ({ stood: await runFleetJoinAbandon() })),
    "handle-publish": (args) => answer("handle-publish", async () => ({
      card: await runHandlePublish({ glamour: need("handle-publish", args, "glamour"), repo, ...opt("handleIndex", int(args["handleIndex"])), ...opt("ward", wardOf(args)) }),
    })),
    "handle-burn": (args) => answer("handle-burn", async () => ({
      card: await runHandleBurn({ repo, ...opt("handleIndex", int(args["handleIndex"])), ...(args["fromPersona"] === true ? { fromPersona: true } : {}), ...opt("ward", wardOf(args)) }),
    })),
    "handle-rotate": (args) => answer("handle-rotate", async () => ({
      card: await runHandleRotate({ repo, ...opt("handleIndex", int(args["handleIndex"])), ...opt("ward", wardOf(args)) }),
    })),
    "handle-attest": (args) => answer("handle-attest", async () => ({
      statement: await runHandleAttest({ claim: args["claim"] as HandleClaim, repo, ...opt("handleIndex", int(args["handleIndex"])), ...opt("ward", wardOf(args)) }),
    })),
    // A SIGNED LEASE ADVANCE for a face (`lares persona lease`): the root signs effective + 1 into its own slot and the
    // sealed anchor's frontier rises to what verified.
    "persona-lease": (args) => answer("persona-lease", async () => ({
      ...(await runPersonaLease({ repo, ...opt("handleIndex", int(args["handleIndex"])), ...opt("ward", wardOf(args)) })),
    })),
    // A FACE BORN ON A STANDING VESSEL LIGHTS AT ITS BIRTH: its founding opens its custody, and the composition lights it beside
    // the daemon mount, so its stage reads and a carry reads it with no second unlock. The daemon mount itself needs no light. The
    // founding stands whatever the light answers: a light that refuses rides the answer by name (`lightRefused`), never as a
    // founding that failed, so the face still takes its pet-name.
    "persona-new": (args) => answer("persona-new", async () => {
      const handleIndex = int(args["handleIndex"]);
      const founded = await withFaceRoute(str(args["faceRouteRef"]), "persona-new", faceRouteBindDigest("persona-new", args), async () => ({ ...(await runFoundTheFace({ repo, ...opt("handleIndex", handleIndex), ...opt("ward", wardOf(args)) })) }));
      const worn = deps.mountFace?.() ?? null;
      const born = handleIndex ?? 0;
      if (deps.lightFace === undefined || worn === null || born === worn) return founded;
      try { await deps.lightFace(born); }
      catch (e) { return { ...founded, lit: false, lightRefused: e instanceof Error ? e.message : String(e) }; }
      return { ...founded, lit: true };
    }),
    // M12′/L11: the SAME board resolves BOTH the head op-key and that head's KEL seq, off ONE materialize
    // (`makeLocalPersonaKelHeadAndSeqResolver`), so head and seq never straddle a sync landing between two
    // reads. `seq` reads ADVISORY-ONLY end to end: omitted when the resolver found none, a hint and never a verdict.
    "persona-kel-head": (args) => answer("persona-kel-head", async () => {
      const prefix = need("persona-kel-head", args, "prefix");
      const { head, seq } = await (await makeLocalPersonaKelHeadAndSeqResolver(repo))(prefix);
      return { head, ...(seq !== null ? { seq } : {}) };
    }),
    // `terms: true` reads the face and the closed descriptor the pūlama's hand door signs; `signed` lands the offering it signed.
    "nexus-publish": (args) => answer("nexus-publish", async () => (args["terms"] === true
      ? { ...(await runNexusPublishTerms({ storageDir, source: need("nexus-publish", args, "source"), ...opt("handleIndex", int(args["handleIndex"])) })) }
      : { ...(await runNexusPublishPlugins({ repo, storageDir, source: need("nexus-publish", args, "source"), ...opt("handleIndex", int(args["handleIndex"])), ...opt("ward", wardOf(args)), ...(args["signed"] !== undefined ? { signed: args["signed"] } : {}) })) })),
    "nexus-offering-inspect": (args) => answer("nexus-offering-inspect", async () => ({
      ...(await runNexusInspectOffering({ offeringCid: need("nexus-offering-inspect", args, "offeringCid"), storageDir, repo })),
    })),
    "raise-sign": (args) => answer("raise-sign", async () => ({
      ...(await runRaiseSign({ challengeText: str(args["challengeText"]) ?? "", handleIndex: int(args["handleIndex"]) ?? 0, sealHome, repo })),
    })),
  };
}

/**
 * The door's reactors over a running vessel, by verb. EACH FACE ENTRY ACTS AS THE FACE ITS SESSION WORE: a face entry rides
 * `session:act`, and the vessel's main thread hands it that face (its ordinal, beside the presenter the session door
 * verified; `DaemonVmCore.runAsFace`), which the entry reads from `worn` alone. Its answer returns on that session's socket. An entry naming another face (by `face` or `handleIndex`) refuses `face-record-other-face`;
 * a face entry that rode no session (a surface act, host code, a synced summons) refuses `face-record-rides-a-session`.
 * Every entry naming none acts as the daemon mount, so no entry falls back to the one face open or to face 0.
 */
export function storeDoorReactors(deps: StoreDoorDeps): Record<StoreDoorVerb, VerbReactor> {
  const entries = storeDoorVerbs(deps);
  const bound = { ...entries } as Record<StoreDoorVerb, VerbReactor>;
  for (const verb of STORE_DOOR_FACE_VERBS) {
    const entry = entries[verb];
    bound[verb] = (args, context) => answer(verb, async () => {
      const worn = context.worn;
      if (!worn) throw new FaceVerbRefused(`face-record-rides-a-session: "${verb}" acts as a face, and rides a session of that face`);
      const named = faceVerbArgs(args, worn.ordinal);
      if (named === null) throw new FaceVerbRefused(`face-record-other-face: this session wears face h${worn.ordinal}; "${verb}" names another`);
      const { verb: _echo, ...output } = await entry(named);
      return output;
    });
  }
  return bound;
}

/**
 * THE REALM VERBS THAT NAME A FACE'S KEY at a realm's Nexus: `realm-bag` signs as the acting face and answers its key
 * (`signedBy`, `keptBy`), `realm-bags` lists stewards and `realm-clock` maintainers. On a session each answers on its
 * socket alone, never in an outcome beside the session's face (K20): `realm-bag` and `realm-bags` run on main as
 * session acts wearing the session's face (`REALM_SESSION_ACTS`), and `realm-clock`, an island read, rides the
 * maintenance frame, which names no face.
 */
export const REALM_KEY_VERBS: ReadonlySet<string> = new Set(["realm-bag", "realm-bags", "realm-clock"]);
export const REALM_SESSION_ACTS: ReadonlySet<string> = new Set(["realm-bag", "realm-bags"]);

/**
 * A face entry's answer on a session's socket (`session:act`): `{ status: "done", output }` with the entry's own output (a
 * entry's refusal rides in it as `refused`), or `{ status: "error", errorMessage, reason? }` for the fault that stopped it
 * (a clearance the keyholder island refused, an entry that threw), its `reason` the refusal's own name where it carries one
 * (`VerbRefusal`), and the fault named to `log`. The answer leaves this vessel on that socket alone.
 */
export async function faceEntryAnswer(run: () => Promise<Record<string, unknown>>, log?: (line: string) => void): Promise<Record<string, unknown>> {
  try { return { status: "done", output: await run() }; }
  catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log?.(`face entry faulted: ${errorMessage}`);
    return { status: "error", errorMessage, ...(isVerbRefusal(error) ? { reason: error.reason } : {}) };
  }
}

/**
 * Run one entry with no vessel standing: hold the store for the moment of the act (`ownedStore`) and run the entry
 * against that holder. A standing vessel, or another command mid-act, refuses before anything opens.
 */
export async function storeDoorDirect(
  verb: StoreDoorVerb,
  args: Readonly<Record<string, unknown>>,
  opts: { readonly sealHome: string; readonly storageDir?: string },
): Promise<Record<string, unknown>> {
  const storageDir = opts.storageDir ?? larDataDir();
  return await ownedStore(storageDir, (repo) => {
    // The direct holder reads the catalog named beside the store it owns (`readCatalogPointer`). An unnamed store carries no canon.
    return storeDoorVerbs({ storageDir, sealHome: opts.sealHome, repo, catalogUrl: readCatalogPointer(storageDir) ?? undefined })[verb](args);
  });
}
