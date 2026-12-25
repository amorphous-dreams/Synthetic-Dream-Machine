/**
 * operator-daemon-behavior — the keyhive-wired daemon island behavior, shared.
 *
 * The node and browser daemon entry points were byte-identical except for which
 * platform run-function they called. The keyhive wiring — boot keyhive in-worker
 * from `manifest.daemonAuth`, then supply makeDaemonBehavior's callbacks
 * (verifierFactory, resolveBinding) — lives here ONCE. Each entry
 * picks its platform kernel and passes this factory.
 *
 * Home: keyhive (it owns the keyhive wiring) composes tw5's keyhive-free
 * makeDaemonBehavior. tw5 stays keyhive-free; keyhive → tw5 is acyclic.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/operator-daemon-behavior
 */

import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { repoReach, wearOf } from "@lararium/mesh/repo-wear";
import { seatGrantsReader } from "./carried-seat.js";   // leaf-fleet
import {
  makeDaemonBehavior, makeWhereReactor, makeResolveReactor, makeListWikisReactor,
  registerActionReactors, makeFresherCanonReactor, makeOverrideBasesReactor, makeTw5Deserializer,
  makeCatalogAccessor, findOrThrow,
  makeInitWikiReactor, makeRetireWikiReactor, makeDraftReactor, makePruneStaleReactor,
  makeMemeListReactor, makeMemeProjectReactor, memeVerbOptions, VERB_SURFACE,
  makeWikiFilterReactor, canonFromTheHerm, drawnInTheHerm, makeTiddlerGetReactor, makeWikiRenderReactor, makeWikiParseReactor, makeWikiRenderOutReactor, makeTiddlerPutReactor, makeTiddlerDeleteReactor, makeTiddlerRenameReactor, makeCourseLeaveReactor, makeWikiStatusReactor, makeWikiActionReactor, makeCarrierActReactor, makeEwerPourReactor, makeFilterWatchReactor,
  makeOracleCastReactor, ORACLE_CALL_SEATS, makeCallReactor, TIDDLER_CALL_SEATS, tiddlerCallSource, foldedDoorArgs, statusByAddress, renderByAddress, makeMsgReactor, MSG_CALL_SEATS, coveredMsgOf,
  ddateVerb, makeForgeAshListReactor, FORGE_CALL_SEATS,
  makeWardAlertReactor, fileWardRefusal, makeIngestAlertRail,
  makeAddBagReactor, makeRemoveBagReactor, makeCompactBagReactor, makeRotateRecipeReactor, makeRestampBagTierReactor,
  makeBagCensusReactor,
  makeSwitcherStateReactor, makePromoteStateReactor,
  makePersonaStateReactor,
  makeHandStateReactor,
  makeCircleReactors,
  makeCabalRealmReactors,
  makeIntentViewReactor, runLocalVerb, INTENT_VIEW_CAP, vesselStateOf, MemoryTiddlerStore,
  makeShareSetReactor, makeShareListReactor, readShareEntries,
  registerCanonOfferVerbs, CANON_OFFER_VERBS, makeCanonLayerReactor,
  composeCrossFaceView, enginePool, type EnginePool, type FaceEngine,
  composeWikiEngineSource, wikiEngines, type WikiEngines, type MemeVerbOptions, type TiddlerVerbOptions,
  RECIPE_PLANES, effectiveRecipeOf, makeCapVerify, groundOfRecipe, pageBagsOf, pageWritesOf, recipeSlugsOf, wikiGrantOf, type PortShown, type WikiGround, type WikiGrantAsk, type VerbContext, type VisitedEngine, type WikiDirectory,
  bindShoreCustody, wikiWearsFace, startKairosBridge,
  askedAtDoor, grantedWake, asksAVisit, bagUriOf, readContainer, CATALOG_SLUG, keepPacks, type CallPack, type CallReader,
} from "@lararium/tw5";
import { watchWikiSeats, type WikiSeatWatch } from "./wiki-seat-watch.js";
import { applyShares, liftCarriedShares } from "./share-apply.js";
import { grantShare } from "./share-grant.js";
import { adoptWorkingLayer, faceWorkingLayerRealm, handOverCure, landWorkingLayer, sealedAdmitRefusal, seatedWorkingLayers, landsUnderAHand, workingLayerFoundsOnWrite, workingLayerWriterSeat, type LedgerDoc } from "./working-layer-realm.js";
import { daemonRetiredHome, faceOwnSlot, wikiShellPorts } from "./wiki-shell-ports.js";
import { workingLayerKeyDocs, ledgerWorkingLayerRealms, ledgerWorkingLayers, privateCabalRealmId } from "@lararium/mesh/working-layer";
import { isWorkingLayerBag } from "@lararium/mesh/override-base";
import { bagUri as meshBagUri, DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX } from "@lararium/mesh/lar-uris";
import { householdShareEntries, shareCarryTitle, shareCarryOf } from "@lararium/mesh/share-config";
import { tiddlerText } from "@lararium/mesh/base-doc";
import type { RecipePlugins } from "@lararium/mesh/capability-record";
import { DAEMON_WIKI_SLUG, HERM_WIKI_SLUG, daemonFaceCanonBag, hatOfWikiId, hatWikiId, isHermWiki, isPlaceWiki, recipeFromRecord, wikiBagUri, recipeLayerIndex, wikiSlotKindOf, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { DAEMON_SLOT_PREFIX, daemonSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { mintVesselDocumentId } from "@lararium/mesh/secret-home";
import { stoodDocumentBytes } from "@lararium/mesh/stood-document";
import { ACTION_VERBS } from "@lararium/mesh/residency-actions";
import { sha256HexBytesSync, canonicalJsonBytes } from "@lararium/mesh/crypto";
import { bootWait } from "@lararium/mesh/boot-wait";
import { VerbRefusal, isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { CATALOG_DOC_URI, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { deviceEdgeDigest } from "@lararium/mesh/device-delegation";
import { edgeLedgerDocUrl, fleetEdgeBoardDocUrl, materializeSharedLarDoc, canonOfferDocUrl } from "@lararium/mesh/deterministic-doc";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { reachedWikis } from "./reached-wikis.js";
import { openVisitedWorkingLayer, ownCabalMapped as ownCabalMappedAt, unreached as unreachedRefusal } from "./visited-wiki.js";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { faceRecordsOf } from "@lararium/mesh/face-reading";
import { faceWho } from "@lararium/mesh/face-who";
import { isVesselGround } from "@lararium/mesh/register-bags";
import { VesselUnavailable } from "@lararium/mesh/answer-home";
import { type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import type { FaceVisits } from "@lararium/mesh/address-fold";
import type { LeaveAnswer, LeaveInput, CompactSlotPort, SlotBindings, ComposedIslandContext, IslandBehavior, IslandContext, DaemonBehaviorOptions, VerbReactor, VerbTable } from "@lararium/tw5";
import type { IslandMsg_Manifest, JoinedFaceAuth, WikiGrant } from "@lararium/mesh/island-protocol";
import type { Hand } from "@lararium/mesh/session-contract";
import { intentDoorStandings } from "./board-dyad-reader.js";
import type { DocHandle, AutomergeUrl } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { CapabilityVerifier } from "@lararium/mesh/capability";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";

/** Vessel-injected daemon shore the platform entry supplies (node folds the telemetry capture SINK here; a
 *  browser/node entry folds the projection `onBoot` mount so the daemon inherits the wiki render cap).
 *  Forwarded straight to makeDaemonBehavior — the daemon always carries the caps; this makes them live.
 *  Absent → the cap stays inert (sink not wired / no projection mount).
 *
 *  THE VEIL ARCHIVE RESTS HERE, never on the vessel (custody follows the keys): each face's Archive rests at this island's own
 *  rest grant (`sealedStore.rest`), sealed under the key that face's atom seed derives inside the island (`@lararium/mesh/veil-rest`),
 *  the mounted face's and each lit sibling's alike, by its PersonaGroup. No manifest field carries it and no port moves it. */
/** A lit face as the island knows it: its ordinal and relation. */
export interface FaceOrdinal { readonly handleIndex: number; readonly relation: string | null; readonly keyId?: string }
/** The wikis that answer in the daemon's island, each by its own road. */
const AWAY_FROM_HOME: ReadonlySet<string> = new Set([DAEMON_WIKI_SLUG, CATALOG_SLUG]);

type DaemonExtra = Pick<DaemonBehaviorOptions, "makeCaptureEngine" | "onBoot" | "runnableHulls"> & {
  /** Whether this island rests this face's Archive at all (a browser island's rest stands per worn atom, so it routes the worn
   *  face's alone). Absent: every face with an atom routes. A face it routes not exports nothing, so no card mints for it. */
  routesVeilArchive?: (face: string) => boolean;
  /** `shore` — a person's answers at THIS island's disk shore (`lares shore`): the node entry injects the
   *  door that answers from the projector this island mounts (`@lararium/node` `shore-verb.ts`). keyhive
   *  stays fs-blind. Absent (a browser vessel) → the verb never registers. The asker the vessel's door read rides along, so
   *  the acts that settle a shore entry answer a person's hand alone. */
  shore?: (args: Record<string, unknown>, asker?: Hand) => Promise<Record<string, unknown>>;
  /** `events` — the vessel journal read door (`lares events`). Absent → no journal verb stands. */
  events?: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<Record<string, unknown>>;
  /** `journalAppend` — daemon-owned vessel journal writes from non-daemon islands; the invocation names who placed it. */
  journalAppend?: (args: Record<string, unknown>, invocation: { readonly requestedBy?: string; readonly listenable?: string }) => Promise<Record<string, unknown>>;
  /** `askReceipt` — the receipt capability's island half. This island's Repo may keep no store for a slot document it mints; the
   *  host injects the ask that resolves once the vessel's own store holds the named documents durably. Present →
   *  every slot mint waits on it before its binding lands. Absent → the island's own Repo flush stands alone. */
  askReceipt?: (documentIds: readonly string[], gateClear?: Promise<void>, heads?: Record<string, string[]>) => Promise<void>;
  /** `restsAtVessel` — does the vessel's own map name this document (`vesselRestAsker`, answered by `SealedDocumentStore.namesDocument`, sealed or clear)?
   *  A visit to a lit face's named wiki asks it BEFORE it opens that wiki's working layer, so a document the map leaves out refuses
   *  `cross-face-wiki-unreached` and nothing waits on a find the vessel cannot answer. Absent: the visit reaches no named wiki. */
  restsAtVessel?: (documentId: string) => Promise<boolean>;
  /** `recipePlugins` — the vessel's plugin resolver, asked across the port (`islandPluginsAsker`): a named wiki's engine loads the set
   *  the vessel's mount of that wiki loads. Absent → no named wiki's engine boots. */
  recipePlugins?: RecipePlugins;
  /** `bagTier` — the SAME inversion for the crossing gate's tier reader: keyhive stays fs-blind, so
   *  NODE injects the reader over its hearth bag manifests. Threaded into the ACTION verb handlers,
   *  where `crossingDirection` prices a transfer by direction. Absent (a browser vessel, tests) →
   *  the gate fail-closes every bag to VEIL and prices every transfer lateral, as before. */
  bagTier?: (bagUrl: string) => import("@lararium/mesh/cap-tier").CapTier | null;
  /** `dyadReading` — the vessel's dyad reader (kapae#/reach), on node and in the browser alike: the island asks its vessel
   *  across the port (`dyad:ask`), and the vessel answers off the fleet board it folds into the edge ledger its own Repo keeps.
   *  A reader answers `aside` when its board cannot be read. Absent → the Binding Gate refuses a persona-bound boot
   *  and the join gate refuses a summons, each by name (`requireDyadReader`): a gate that could ask nobody
   *  binds and seats nobody. A faceless island asks nothing and stands without one. */
  dyadReading?: DyadReader;
  /** `sealedStore` — the SAME inversion for the sealed store (lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store):
   *  keyhive stays fs-blind, so the shore injects the rest for lockboxes, records and index entries, the sealed
   *  values' own rest, and the cleartext-local tier a staged body reads from and an opened one lands in. Present →
   *  the content-key holder stands beside this island's Keyhive identities and its roll subscribes to this
   *  island's seat rolls. Absent → no holder stands, and the `sealed-*` verbs refuse by name. */
  sealedStore?: SealedStoreShore;
  /** `sessionProof` — the vessel's answer for the session that placed one ask: its signer (which signs on the
   *  vessel's main thread alone), its proof subject and the vessel's own verified face chain, from which this island
   *  reads who may write a bag (`island-session-proof.ts`). Absent → no session reaches this island: every sealed
   *  verb a session places refuses `signer-unavailable`, and the holder counts no record. No vessel key and no daemon
   *  key signs in its place. */
  sessionProof?: IslandSessionProof;
  /** `docStoreDoor` — the port the vessel's document store asks across (sealed-store#/owed): the vessel's Repo hands
   *  this island a body to seal under the ask its session sign book booked for the session that wrote the change, and
   *  a reference to open; the island answers addresses and bodies, never a key, on this port alone. Absent → the
   *  vessel's sealed rest reaches no holder, and every seal it asks refuses at once by name (`holder-locked`). */
  docStoreDoor?: { post(msg: unknown): void; listen(cb: (msg: unknown) => void): () => void };
  /** `freshBase` — the document store's cut of a from-now admission's fresh base (`@lararium/mesh` `freshBasePort`),
   *  over the bag's live document as the vessel's Repo holds it. Absent → every from-now admission refuses
   *  `fresh-base-unavailable`. */
  freshBase?: import("@lararium/mesh/content-key-holder").ContentKeyHolderPorts["freshBase"];
  /** `countedRaises` — the raises the vessel's own ledger counts on one fleet's board, asked of the vessel's own
   *  fold. Absent → a raise counts where this island's own count answered it (each roll its seat took, each
   *  kept roll handed back under the vessel's receipt). */
  countedRaises?: (fleetRootDid: string) => ReadonlySet<string> | Promise<ReadonlySet<string>>;
  /** `kahuCabal` — the shore's reader of the Kahu cabal board: the charter's Nexus and seated roster, and the
   *  admission acts its carriage board carries. This island adds the sentinel read and the group, and hands every
   *  write door the composed source. Absent → every door reads a stranger and refuses a house canon bag (fail closed). */
  kahuCabal?: (ctx: IslandContext) => import("@lararium/mesh/kahu-canon-reach").KahuCabalBoardReader;
  /** `faceRealms` — THE FACES' REALMS (a-realm-always-holds-its-own-wiki; lit-faces): the call verb's address fold asks it at each call,
   *  handed the face whose session placed the call (`caller`, null where this island cannot tell which face calls) and the other
   *  lit faces. It answers the caller's own pet name bound to its daemon wiki (`own`), the caller's ordinal (`self`), each other lit
   *  face's pet name bound to its ordinal (`lit`: its realm folds to a visit, the standing cross-face reactor), and the pet names of
   *  faces the house holds that stand shut (`dark`: their realms refuse `face-not-open`). keyhive stays fs-blind: each entry reads
   *  its label shelf (the node's disk, the browser's OPFS) through `faceRealmsOfLabels`. Absent → no face names a realm, and only a
   *  labelled realm folds. */
  faceRealms?: (faces: { readonly caller: FaceOrdinal | null; readonly others: readonly FaceOrdinal[] }) => { readonly own: Readonly<Record<string, string>> } & FaceVisits;
  /** `realmLabels` — THE REALMS THE HOUSE LABELS (`config/realm-labels`): each (realm pet name, wiki slug) a label names, read at each
   *  call so a label added or renamed while this island stands reads true at once. A label names a wiki and seats no one; keyhive stays
   *  fs-blind, so the node entry reads the shelf. Absent (a browser vessel) → no label names a realm. */
  realmLabels?: () => ReadonlyArray<{ readonly owner: string; readonly slug: string }>;
};

/** What a shore injects so the content-key holder can stand in the daemon island. */

/** A bag a face's PersonaGroup may hold: never the vessel's ground, and never a layer the PLACE holds, which every face shares and none owns. */
export const facesOwnBag = (bag: string): boolean => !isVesselGround(bag) && !PLACE_HELD_WORKING.has(bag);

/** THE PERSONA PLANE'S ROAD: it rests as a private-synced home, which the catalog's store road passes by; its own readers and
 *  writers (the face-join grant and its operation record, the face seat's grants, the face-bag ledger) take the home road. */
const homeStoreOf = (catalog: { storeOf(bag: string): Promise<LarTiddlerStore | null>; homeStoreOf?(bag: string): Promise<LarTiddlerStore | null> }, bag: string): Promise<LarTiddlerStore | null> =>
  catalog.homeStoreOf ? catalog.homeStoreOf(bag) : catalog.storeOf(bag);

export interface SealedStoreShore {
  /** Durable rest for lockboxes, signed records and index entries. It holds no secret. */
  readonly rest:   SealedStoreRest;
  /** The sealed values' own rest: bytes by address (the `cad/` tier). */
  readonly values: ContentKeyHolderPorts["values"];
  /** The cleartext-local tier: a staged body by its plaintext address, and the landing of a body this vessel
   *  opened. It answers the plaintext's own address. */
  readonly staged: { read(cid: string): Uint8Array | null | Promise<Uint8Array | null>; write(plaintext: Uint8Array): string | Promise<string> };
  /** Durable rest for the Keyhive chunks each identity tracks per bag: ciphertext under opaque shelf names. */
  readonly chunks?: ProviderChunkRest;
  /** Every sealed value's address this rest holds (names alone, no byte opened): the held set the vessel's re-share names. */
  readonly held?: () => readonly string[] | Promise<readonly string[]>;
}

/** No holder stands in this island: the shore injected no sealed store, or no Keyhive stands yet. */
export class SealedStoreUnavailable extends Error {
  override readonly name = "SealedStoreUnavailable";
  constructor(verb: string) {
    super(`[daemon] ${verb}: no content-key holder stands in this island — the shore injected no sealed store, or this vessel rests at the floor; unlock it with \`lares wear\` (nothing sealed, nothing opened).`);
  }
}

/** The island's ask for one device's standing in one fleet, answered by the vessel's own fold of that fleet's board. */
export type DyadReader = (fleetRootDid: string, deviceVerifyingKey: string) => import("@lararium/mesh/edge-kapae").EdgeStanding | Promise<import("@lararium/mesh/edge-kapae").EdgeStanding>;

/**
 * The dyad's reader a gate asks through, or a refusal by name. A gate that binds or seats a device reads that
 * device's standing first; with no reader composed it cannot read one, and it never reads the absence as `clear`.
 */
export function requireDyadReader(reader: DyadReader | undefined, gate: "the Binding Gate" | "the join gate" | "the grant founder" | "the content-key seat" | "the seat summons"): DyadReader {
  if (!reader) {
    throw new Error(
      `[daemon] DyadReaderAbsent: ${gate} reads a device's standing off the vessel's own fold of its fleet board, and this island ` +
      "holds no door to ask through — it binds and seats nobody.",
    );
  }
  return reader;
}
import { bootDaemonKeyhive, FaceHoldsNoPrekeySecret, FaceRecardRefused, landRecard, recardCommand, recardFloorThrew, type BootDaemonKeyhiveRecard } from "./boot-daemon-keyhive.js";
import { daemonBagDocLedger, planeBagDocLedger, registerBagsDurably, type BagDocLedger, type DurableRegistration } from "./bag-doc-ledger.js";
import { persistArchiveFloor } from "./archive-floor-write.js";
import { requireArchiveOf } from "./archive-is-of.js";
import { readVeilRest, restVeilArchive } from "@lararium/mesh/veil-rest";
import { replicaHeads } from "@lararium/mesh/island-repo-door";
import { hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { nexusOfferSigner } from "@lararium/mesh/canon-offer";
import { editsCanon, holdsKahuReach, isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import { CROSS_FACE_READ_VERBS, CROSS_FACE_TARGET_VERBS } from "@lararium/mesh/cross-face-reach";
import { DaemonEventStore, absorbCapEvents } from "./daemon-event-store.js";
import { readLeaseUnderFace, stateLayerOf, type LeaseFrontier } from "./lease-frontier.js";
import { readFace } from "@lararium/mesh/face-reading";
import { answerDocStoreAsks, announceSlotDoc, announceLiftedDoc } from "@lararium/mesh/sealed-rest";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { floorRegistryOf, FloorUnavailable, type FloorRegistry } from "@lararium/mesh/floor-registry";
import { makeSlotDocResolver, type SlotDocResolver } from "./slot-doc-resolver.js";
import { lateWords, type LiftRepo } from "./anon-lift.js";
import { slotAnnouncer } from "./slot-announcer.js";
import { hatLayersOf, makeLitFaceDocs, makeLitFaceTarget, namedWorkingOver, type LitFace } from "./lit-face-target.js";
import { bootForRecipe, composeCrossFaceViewSource, crossFacePrivateDocs } from "./face-engine-source.js";
import { type FaceJoinSummons } from "./face-join.js";
import { answerFleetSeatDuties, type FleetSeatFacts } from "./fleet-seat-duties.js";
import { announceSeatRoll } from "./seat-duty-executor.js";
import { verifyFaceGrantRecord } from "./face-grant-record.js";
import { makeFaceSeat, makeGroupDocListener, watchFaceSeatFleet, type GroupDocHandle } from "./face-seat.js";
import { runFaceJoinOperation } from "./face-join-operation.js";
import { crossLeave, doorArgsOfVotum, faceLeaveEffect, leaveAct, restLeave, type CrossAnswer, type PlaneRests } from "./face-leave.js";
import { admitShoreVotum, faceShoreVow, makeFaceIntentDoor, VotumWaits, type FaceVowSeat, type FaceIntentDoorPorts, type VotumOutcome } from "./face-intent-door.js";
import { kairosActEffect } from "./kairos-act.js";
import { SHORE_VOTUM_VERBS, type ShoreVotumVerb } from "@lararium/mesh/shore-votum";
import { faceDoors } from "./face-doors.js";
import { readSiblingFacePlanes, recheckSiblingPlanes } from "@lararium/mesh/sibling-plane-mount";
import { intentPlaneSelf, landIntent } from "@lararium/mesh/intent-entry";
import { buildIntent } from "@lararium/mesh/intent-issue";
import { mkDaemonFaceSettled, mkDaemonWikiSeatsMoved } from "@lararium/mesh/island-protocol";
import { type FaceAnchor } from "@lararium/mesh/face-anchor";
import { makeSeatSummons, standingOfReading } from "./face-seat-summons.js";
import { base64ToBytes, bytesToBase64 } from "./bytes-base64.js";
import {
  MEMORY_CUT_SHADOW_READ,
  memoryAskRefusal,
  mintMemoryKeypair,
  openMemorySecret,
  type MemoryAct,
  type MemoryKeypair,
} from "@lararium/mesh/memory-section";
import { seatDutiesAskRefusal } from "@lararium/mesh/seat-duties";
import { hex as memoryHex } from "@lararium/mesh/crypto";
import { KeyhiveProvider, PrekeySecretAbsent } from "./keyhive-provider.js";
import { makeFaceBagDoor, faceOwnerVerifier, placeHeldVerifier, PLACE_HELD_WORKING } from "./face-bag-door.js";
import { answerKahuaCap } from "./kahua-cap.js";
import { proposeDraftsToKahua, pageTitleList } from "./kahua-page-propose.js";
import type { ProviderChunkRest } from "./capability-provider.js";
import { seatContentKeys, type ContentKeySeat } from "./content-key-seat.js";
import { faceSeatTable, standSiblingEntry, type FaceSeat } from "./face-seat-table.js";
import { crossFaceReactor, faceEngineReactor, faceLaneReactor, FACE_LANE_VERBS, type CrossFacePorts, type FaceEnginePorts, type FaceLanePorts } from "./face-lane.js";
/** The verbs a lit sibling reaches on its own lane (`face-lane`). */
export { FACE_LANE_VERBS } from "./face-lane.js";
import { faceStanding, type IslandSessionProof } from "./island-session-proof.js";
import { RealmWriterBook, realmRestPort, type RealmFace } from "./realm-rest.js";
// The island side of the session sign door, for an island entry that composes this behaviour.
export { islandSessionDoor } from "./island-session-proof.js";
import type { RecordSigner } from "@lararium/mesh/sealed-records";
import { SealedStore, readOutboxKey, readCarriedRecord, type SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { readKeyParcel, encodeKeyParcel, type KeyParcel } from "@lararium/mesh/lockbox-wrap";
import { readKeyVersionId, readSealedAddress } from "@lararium/mesh/sealed-chunk-door";
import { utf8Bytes } from "@lararium/mesh/crypto";
import { type ContentKeyHolderPorts } from "@lararium/mesh/content-key-holder";
import { type SealedRecord } from "@lararium/mesh/sealed-records";
import { unboundMints, restingMinter } from "./resolve-binding.js";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { kahuReachSourceOf, withKahuReach } from "./kahu-reach-source.js";

/** A daemon boot cannot stand without the daemon wiki's working layer. */
/** The word a line speaks for a joined face; one that carries no handle reads as such. */
const litWho = (face: { readonly handleIndex?: number }): string => (typeof face.handleIndex === "number" ? faceWho(face.handleIndex) : "a face with no handle");

/** The heads this island's Repo holds of each named document: the rest ask names them, so the vessel's copy must come to hold every one before it answers. */
function islandHeadsOf(repo: { readonly handles: Readonly<Record<string, { doc(): unknown } | undefined>> }, ids: readonly string[]): Record<string, string[]> {
  const heads: Record<string, string[]> = {};
  for (const id of ids) {
    const handle = repo.handles[id];
    if (handle) heads[id] = replicaHeads(handle);
  }
  return heads;
}

export class WorkingLayerAttachRefusal extends Error {
  constructor(slot: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`[daemon] WorkingLayerAttachRefusal: working layer "${slot}" could not attach (${detail}); start the vessel again from a fresh store (delete its store directory by hand), which re-seeds every document from the bags.`);
    this.name = "WorkingLayerAttachRefusal";
  }
}

/**
 * Build the operator's daemon-island behavior from a manifest. Daemon boot
 * requires Keyhive material for its working-layer binding; a peer's admission is
 * the sealed gate's (`face-gate`), never this behavior's. Product manifests carry daemonAuth.
 */
/**
 * The note a live admission verdict carries when the persona-KEL walk set events aside or met a fork: events that
 * do not verify move nothing, and the verdict's provenance says so rather than drop them in silence. Empty when the
 * walk read every event it met.
 */
export function kelWalkNote(walk: { readonly unreadable?: string; readonly fork?: string }): string {
  return walk.unreadable ? ` — the persona-KEL walk set aside: ${walk.unreadable}` : "";
}

// A FACELESS FLOOR NAMES THE LIFT — the one refusal every face-scoped verb hands back.
//
// The floor is a state a vessel LIFTS out of, so a refusal there carries the act that lifts it
// (the law `holdings-witness` keeps for its own corrections: a refusal says what would change the
// answer). The closure reaches for no face, so standing it costs the boot nothing.
// The refusal is the house's named `VerbRefusal` (reason `waking-floor`), so a caller routes on the
// reason and never on the prose.
const lightAFace = (verb: string): VerbReactor => async () => {
  throw new VerbRefusal("waking-floor",
    `[daemon] ${verb}: this vessel stands at the WAKING FLOOR and holds no face — ` +
    "stop the vessel and lift the place with `lares found hearth=true name='<label>'`, then stand the vessel again.",
  );
};

export function operatorDaemonOptions(manifest: IslandMsg_Manifest, extra: DaemonExtra = {}): DaemonBehaviorOptions & { readonly facesSettled: () => Promise<void> } {
  const secretEvents = (ctx: IslandContext, face: string): DaemonEventStore => {
    return new DaemonEventStore({ ...(ctx.secretStore ? { secretStore: ctx.secretStore } : {}), ...(ctx.secretRest ? { secretRest: ctx.secretRest } : {}), face });
  };
  const {
    routesVeilArchive, shore, events, journalAppend, faceRealms, realmLabels,
    bagTier, askReceipt, recipePlugins, restsAtVessel, dyadReading, sealedStore, sessionProof, docStoreDoor, freshBase, countedRaises, kahuCabal, ...daemonExtra
  } = extra;
  const daemonAuth = manifest.daemonAuth;
  // ── THE VEIL REST: each face's Archive in this island's own custody ─────────────────────────────────
  // The island holds each face's atom seed for its light, and that seed derives the key its Archive seals under at this
  // island's rest grant. The vessel neither hands the Archive in nor takes it back: a light reads it here, and each card's
  // Archive writes it here, beside the card it presents (public bytes, which a vessel's gate presentation reads).
  /** Each face this island holds an atom for, by PersonaGroup: its seed, hex. */
  const veilSeeds = new Map<string, string>();
  if (daemonAuth?.atom && daemonAuth.personaGroupId) veilSeeds.set(daemonAuth.personaGroupId, daemonAuth.atom.seed);
  /** The card each face's stand presents, by PersonaGroup, taken right after the export that minted it. */
  const veilCards = new Map<string, Uint8Array>();
  /** Each face's write in flight: the next write of that face waits on it, so two saves never cross. */
  const veilWrites = new Map<string, Promise<void>>();
  const sealVeilAtRest = async (bytes: Uint8Array, face: string): Promise<void> => {
    if (!sealedStore) throw new Error("veil-rest-absent: this island stands no rest grant, so no Archive rests");
    if (routesVeilArchive && !routesVeilArchive(face)) throw new Error("face-archive-unrouted: this island rests no Archive for this face");
    const seedHex = veilSeeds.get(face);
    if (!seedHex) throw new Error(`archive-unproven: face ${face.slice(0, 8)}… holds no atom on this island, so no Archive proves itself its own and none rests`);
    const seed = meshHexToBytes(seedHex);
    try {
      // THE SEAL PROVES THE BYTES ARE THE FACE'S OWN: an Archive restoring another identity refuses before anything moves.
      await requireArchiveOf(seed, bytes);
      await restVeilArchive(sealedStore.rest, seed, face, bytes, veilCards.get(face) ?? null);
    } finally { seed.fill(0); }
  };
  const persistVeilArchive = sealedStore ? (bytes: Uint8Array, face: string): Promise<void> => {
    const run = (veilWrites.get(face) ?? Promise.resolve()).catch(() => undefined).then(() => sealVeilAtRest(bytes, face));
    veilWrites.set(face, run);
    void run.finally(() => { if (veilWrites.get(face) === run) veilWrites.delete(face); }).catch(() => undefined);
    return run;
  } : undefined;
  /** One face's Archive as this island's rest holds it, or undefined: the face then stands from its seed. */
  const readVeilAtRest = async (seedHex: string, face: string, handle: string): Promise<Uint8Array | undefined> => {
    if (!sealedStore) return undefined;
    await veilWrites.get(face)?.catch(() => undefined);
    const seed = meshHexToBytes(seedHex);
    try {
      const reading = await readVeilRest(sealedStore.rest, seed, face);
      if (reading.state === "opens") return reading.archive;
      console.warn(reading.state === "shut"
        ? `[daemon] face ${handle}: the veil archive at this island's rest does not open under the face's atom; the face stands from its seed and its next card re-mints its veil`
        : `[daemon] face ${handle}: no veil archive rests at this island's rest; the face stands from its seed, and where its bags name an earlier card it refuses until \`${recardCommand()}\` re-mints its veil`);
      return undefined;
    } finally { seed.fill(0); }
  };
  /** A stand's Archive after its card, with that card kept for the write that rests it. */
  const exportVeil = async (keyhive: KeyhiveProvider, face: string | null): Promise<Uint8Array> => {
    const archive = await keyhive.exportArchiveAfterTheCard();
    if (face) veilCards.set(face, await keyhive.contactCard());
    return archive;
  };
  /** The archive floor's writers, the mounted face's and each lit sibling's alike: the write and the face it routes. */
  const archiveWriters = { ...(persistVeilArchive ? { persistVeilArchive } : {}), ...(routesVeilArchive ? { routesVeilArchive } : {}) };
  /**
   * THE ONE DOOR EVERY ARCHIVE FLOOR'S REFUSALS SURFACE THROUGH, the mounted face's and each lit sibling's alike: stdout for a
   * person at a terminal, and the face-wiki alert (Rail A), naming the face where a sibling's floor refused. One
   * call site, so none of them can go dead unnoticed (the seal-refusal weld counts it).
   */
  const surfaceFloorRefusals = async (ctx: IslandContext, floor: Awaited<ReturnType<typeof persistArchiveFloor>>, face: string | null): Promise<void> => {
    const who = face ? `face ${face.slice(0, 12)}… ` : "";
    for (const r of floor.refusals) {
      console.warn(`[daemon] ${who}${r.carrier} archive export REFUSED: ${r.message}`);
      try {
        await fileWardRefusal(ctx.composite, ctx.post, {
          bagId:    DAEMON_BAG_ID,
          uri:      `lar:///ha.ka.ba/identity/${r.carrier}-archive`,
          reason:   face ? `${who}${r.message}` : r.message,
          wardKind: "archive-seal",
        });
      } catch (err) {
        // The surfacing itself must never take the boot down — the refusal is already on stdout.
        console.warn(`[daemon] archive-seal refusal could not be filed durably: ${(err as Error)?.message ?? err}`);
      }
    }
  };
  let clearGate!: () => void;
  let refuseGate!: (reason: Error) => void;
  let gateCleared = false;
  const gateClear = new Promise<void>((resolve, reject) => { clearGate = resolve; refuseGate = reject; });
  // A faceless island has no binding verdict to wait for.
  if (!daemonAuth?.deviceEdge || !daemonAuth.personaGroupId) { gateCleared = true; clearGate(); }
  void gateClear.catch(() => undefined);
  if (!daemonAuth) {
    return {
      ...daemonExtra,
      verifierFactory: async () => { throw new WorkingLayerAttachRefusal(wikiSlotUri("daemon", "working"), "daemonAuth absent"); },
      facesSettled: async () => {},
    };
  }

  let kh: KeyhiveProvider | null = null;
  const providers = new Map<string, { provider: KeyhiveProvider; group: string }>();
  // What still holds each face's provider (a verify, or a verb past its verify): a drop disposes only once these settle.
  const inFlight = new Map<KeyhiveProvider, Set<Promise<unknown>>>();
  const holding = async <T>(provider: KeyhiveProvider, pending: Promise<T>): Promise<T> => {
    const active = inFlight.get(provider) ?? new Set<Promise<unknown>>();
    active.add(pending); inFlight.set(provider, active);
    try { return await pending; } finally { active.delete(pending); if (!active.size) inFlight.delete(provider); }
  };
  /** ONE QUEUE PER FACE, never one across faces: each face's light, bag registration and drop take their turns in order, and a
   *  face whose drop never settles holds only its own queue, so another face lights meanwhile (the vessel's face actor). */
  const faceChanges = new Map<string, Promise<void>>();
  /** One task on a face's own queue, in turn behind its light, bag registration and drop. */
  const onFaceQueue = (face: string, task: () => Promise<void>): Promise<void> => {
    const change = (faceChanges.get(face) ?? Promise.resolve()).then(task);
    const tail = change.catch(() => {});
    faceChanges.set(face, tail);
    void tail.then(() => { if (faceChanges.get(face) === tail) faceChanges.delete(face); });
    return change;
  };
  // What each lit face booted from, by its bare atom key: a later lit message for that key matches it or refuses by name.
  const litInputs = new Map<string, string>();
  /** THE LIT SET: every sibling face lit beside the mounted one, by bare atom key (each under its own hive, `providers`). */
  const litSiblings = new Map<string, JoinedFaceAuth>();
  /**
   * THE FACES STILL LIGHTING: each face the composition carried lights after the island's ea, on its own queue, and stands here
   * until that light ends (lit or refused). An ask that names such a face waits on its entry; it never reads the face as shut.
   */
  const lighting = new Map<string, Promise<void>>();
  /** Why a composed face's light refused, by face key, until its next light. */
  const lightRefused = new Map<string, string>();
  /**
   * THE LIGHTING SIBLINGS THE WORN HIVE NEVER MET: it holds no agent for them, so a seat such a sibling granted reads only once
   * its light hands over its card and its events. The worn face's "no" waits on these lights alone.
   */
  const unmet = new Set<string>();
  /** The lighting siblings whose rested events never crossed (the store refused the read): every worn answer waits on their lights. */
  const unheard = new Set<string>();
  /**
   * THE CROSSING: each sibling's rested cap events land in the worn hive, begun as the island answers and ended before any
   * light begins. Every worn answer waits on it, so the worn hive answers only once it holds every revocation a sibling rested.
   */
  let crossing: Promise<void> = Promise.resolve();
  /** The worn hive has heard every sibling: the crossing ended, and a sibling whose crossing refused has lit. */
  const wornHeard = async (): Promise<void> => { await crossing; await Promise.all(lightsOf(unheard)); };
  const lightsOf = (keys: ReadonlySet<string>): Promise<void>[] => [...keys].flatMap((key) => { const lit = lighting.get(key); return lit ? [lit] : []; });
  /** Every composed face's light has ended, lit or refused. */
  const facesSettled = async (): Promise<void> => { while (lighting.size > 0) await Promise.all([...lighting.values()]); };
  /** The light a composed face still runs, named by its handle index; undefined once it ended or where the composition names none. */
  const wakingByHandle = (handleIndex: number): Promise<void> | undefined => {
    const face = (daemonAuth.joinedFaces ?? []).find((f) => f.handleIndex === handleIndex);
    return face ? lighting.get(bareKey(face.atom.key)) : undefined;
  };
  /** The same light, named by a hat's key-id (`hatOfWikiId`). */
  const wakingByKeyId = (keyId: string): Promise<void> | undefined => {
    const face = (daemonAuth.joinedFaces ?? []).find((f) => hearthName(bareKey(f.atom.key)) === keyId);
    return face ? lighting.get(bareKey(face.atom.key)) : undefined;
  };
  /** Wait while `presenter`'s face still lights. */
  const litOrRefused = async (presenter: string | undefined): Promise<void> => { if (presenter !== undefined) await lighting.get(bareKey(presenter)); };
  /** The lit sibling a hat's key-id names (`hatOfWikiId`), or null where none stands lit. */
  const litByKeyId = (keyId: string): JoinedFaceAuth | null => [...litSiblings].find(([key]) => hearthName(key) === keyId)?.[1] ?? null;
  /** A lit face's bag ledger, on the persona plane its own signed log names; null, said aloud, where no plane opens. */
  const siblingLedger = async (face: JoinedFaceAuth, ctx: IslandContext, part: string): Promise<BagDocLedger | null> => {
    const read = readSiblingFacePlanes(face.facePlanes);
    try {
      if (!read.ok) throw new Error(read.detail);
      const handle = await bootWait(`${part}-plane`, "the joined face's own plane, which holds its bag ledger", findOrThrow(ctx.repo, read.planes.persona, "the joined face's persona plane"));
      return planeBagDocLedger(new AutomergeDocStore(handle as never, personaBagIdFor(face.personaGroupId), wearOf(ctx.repo)));
    } catch (cause) {
      console.warn(`[daemon] ${litWho(face)}: its bag document plane reads unavailable (${cause instanceof Error ? cause.message : String(cause)}); its own bags take fresh Documents this stand`);
      return null;
    }
  };
  const lightJoinedFace = async (face: JoinedFaceAuth, ctx: IslandContext): Promise<void> => {
    const key = bareKey(face.atom.key);
    if (providers.has(key)) {
      if (litInputs.get(key) === faceInputsDigest(face)) return;
      throw new Error(`face-lit-changed: face ${key} stands lit from other inputs (anchor, KEL, edge, bags or veil); drop it before it lights again`);
    }
    const handle = typeof face.handleIndex === "number" ? `h${face.handleIndex}` : `${key.slice(0, 12)}…`;
    // A RECARD KEEPS NOTHING UNLESS ITS ARCHIVE RESTS: its card mints a prekey whose secret only the Archive after it holds, so
    // a face this shore rests no Archive for refuses before anything mints.
    veilSeeds.set(face.personaGroupId, face.atom.seed);
    if (face.recard && (daemonAuth.archiveOpens !== true || !persistVeilArchive || routesVeilArchive?.(face.personaGroupId) === false)) {
      throw new FaceRecardRefused("archive-unrouted", `this vessel rests no Archive for face ${handle} here, so its card would burn a prekey no kept Archive holds; nothing minted. Unlock the vessel's custody (\`lares wear\`), then \`${recardCommand(face.handleIndex)}\` again`);
    }
    const lease = await readLeaseUnderFace(ctx.vesselState, face.personaGroupId, readFace(face.personaKel.chain, face.faceAnchor));
    // Each part of the light names its own span, so a slow start says which one it waited on.
    const part = `island-face-${handle.replace("…", "")}`;
    const joined = await bootWait(`${part}-keyhive`, "the joined face's keyhive boot: its archive restore, its cap event replay and the Binding Gate", async () => bootDaemonKeyhive({
      atomSeed: meshHexToBytes(face.atom.seed), faceVerifyingKey: face.atom.key,
      eventStore: secretEvents(ctx, face.personaGroupId),
      personaGroupId: face.personaGroupId,
      faceAnchor: face.faceAnchor, personaKel: face.personaKel, deviceEdge: face.deviceEdge,
      signerDid: face.signerDid, ...(face.meshCabalDocIdHex ? { meshCabalDocIdHex: face.meshCabalDocIdHex } : {}),
      registerBags: face.registerBags.filter(isVesselGround), ledger: daemonBagDocLedger(ctx.composite, face.personaGroupId),
      ...(lease.kind === "epoch" ? { expectedEpoch: lease.n } : {}),
      dyad: await requireDyadReader(dyadReading, "the Binding Gate")(face.deviceEdge.personaRootDid, face.deviceEdge.deviceVerifyingKey),
      ...await (async () => { const archive = await readVeilAtRest(face.atom.seed, face.personaGroupId, handle); return archive ? { veilArchiveBytes: archive } : {}; })(),
      ...(sealedStore?.chunks ? { chunkRest: sealedStore.chunks } : {}),
      ...(typeof face.handleIndex === "number" ? { handle: face.handleIndex } : {}),
      ...(face.recard ? { recard: true as const } : {}),
    }));
    try {
      providers.set(key, { provider: joined.keyhive, group: face.personaGroupId });
      litInputs.set(key, faceInputsDigest(face));
      // THE LIT SET: the sibling joins the faces a face-named wave may name, under its own handle index and relation.
      litSiblings.set(key, face);
      // EACH HAT ITS OWN HOLDER: the sibling seats its own content-key holder beside its own identity, once the mounted
      // holder stood (a sibling lit earlier seats at that standing).
      if (holderCtx !== null) standSiblingSeat(holderCtx, key, face, joined.keyhive);
      // ONE BAG, ONE DOCUMENT, HOWEVER THE FACE STANDS: a lit face reads the ledger its worn stand writes, on its own plane, which rests
      // sealed and opens through the holder just seated. A recard holds its entries back until its Archive rests, as the ground's.
      const ownBags = face.registerBags.filter(facesOwnBag);
      const ledger = await siblingLedger(face, ctx, part);
      let own: DurableRegistration | null = null;
      const registerOwn = async (): Promise<void> => {
        if (ledger) own = await registerBagsDurably({ provider: joined.keyhive, bags: ownBags, ledger, group: face.personaGroupId, hold: face.recard === true });
        else for (const bag of ownBags) await joined.keyhive.registerBag(bag);
      };
      let recard = joined.recard;
      try { await bootWait(`${part}-bags`, "the joined face's own bags registering on its keyhive", namingThePrekey(face.atom.key, registerOwn, face.handleIndex)); }
      catch (error) {
        if (!face.recard || !(error instanceof FaceHoldsNoPrekeySecret)) throw error;
        // THE RECARD MEETS THE FAULT AT THE FACE'S OWN BAGS: the ground registered under a prekey this stand still held, and
        // a later mint met one it did not. The card mints now, before the rest, and they register again. The ground entries
        // the first pass held wait with the rest: the stale recard commits them through `landRecard`, past its archive check.
        await joined.keyhive.contactCard();
        try { await registerOwn(); }
        catch (again) {
          if (again instanceof PrekeySecretAbsent) throw new FaceRecardRefused("still-refuses", `face ${handle} held no prekey secret even after its card; read \`lares vault status verbose=true\` and keep the face dark`);
          throw again;
        }
        recard = { stale: true, reminted: recard?.reminted ?? [], ...(recard?.held ? { held: recard.held } : {}), commit: recard?.commit ?? (async () => {}) };
      }
      // THE SIBLING'S ARCHIVE FLOOR, as the mounted face's: its one card mints, then its Archive rests in its own entry. Every
      // later ask of this stand (a grant, a working layer seat, a revoke) presents that same card, so the Archive the next light
      // restores holds the secret behind every prekey this stand presented. Without it the face's log runs ahead of its
      // Archive, one card per light, until no prekey it holds stays live and its next light mints no Document.
      const floor = await bootWait(`${part}-archive`, "the joined face's archive export and its rest", persistArchiveFloor({
        archiveOpens: daemonAuth.archiveOpens,
        writers: archiveWriters,
        face: face.personaGroupId,
        exportVeilArchive: () => exportVeil(joined.keyhive, face.personaGroupId),
      })).catch((cause: unknown) => { throw recard ? recardFloorThrew(recard, handle, cause, face.handleIndex) : cause; });
      await surfaceFloorRefusals(ctx, floor, key);
      if (recard) {
        // THE RECARD LANDS ONLY WITH ITS ARCHIVE (landRecard): a stale stand whose Archive rested nothing refuses
        // `archive-unrested` and commits no ledger entry; past the check, the entries its stale pass held rest.
        await landRecard(recard, floor, handle, face.handleIndex);
        console.warn(recardLine(handle, recard));
      }
      await (own as DurableRegistration | null)?.commit();
      // A LIT SIBLING HANDS THE WORN FACE WHAT IT DELEGATED TO IT (sealed-store#/the-share-config): a share the sibling
      // landed while IT stood worn seated this face on a bag and on a wiki's realm, and those cap events rest in the
      // sibling's hive. The worn hive ingests them at the sibling's light, so its seat reads on its own replica.
      const worn = daemonAuth.atom ? providers.get(bareKey(daemonAuth.atom.key))?.provider : undefined;
      if (worn && worn !== joined.keyhive) {
        try {
          await bootWait(`${part}-handover`, "the cap events the joined face hands the worn one", async () => {
            const { id } = await joined.keyhive.receiveContactCard(await worn.contactCard());
            await worn.ingestPeerEvents(await joined.keyhive.eventsForPeer(id));
          });
        } catch (error) { console.warn(`[daemon] face ${key.slice(0, 12)}… handed the worn face no cap events: ${error instanceof Error ? error.message : String(error)}`); }
      }
    } catch (error) {
      // A LIGHT THAT THROWS LEAVES NO ENTRY: a fault past the provider's seating clears the lit set, so the face reads dark
      // here as it reads to the vessel, and its next light meets no stale `face-lit-changed`.
      if (providers.get(key)?.provider === joined.keyhive) { providers.delete(key); litInputs.delete(key); litSiblings.delete(key); }
      await joined.keyhive.dispose();
      throw error;
    }
  };
  // THE LIFT'S RE-REGISTRATION (sealed-store#/owed, U1 · T2): the face's own catalog opens only after this island's
  // holder stands, so the bags it names reach the register set late. Each registers on the mounted face's hive, durably
  // through the face plane's ledger as the boot's own did, and joins the set the content-key seat and the chain standing
  // read. Only the mounted face's own atom asks; a bag the set holds already registers once.
  const registerLateFaceBags = async (atomKey: string, bags: readonly string[], ctx: IslandContext): Promise<void> => {
    if (!daemonAuth?.atom || bareKey(atomKey) !== bareKey(daemonAuth.atom.key)) throw new Error(`face-bags-foreign: face ${bareKey(atomKey).slice(0, 12)}… stands not mounted here`);
    const { keyhive } = await standWorking(ctx);
    const known = new Set(daemonAuth.registerBags);
    const fresh = [...new Set(bags)].filter((bag) => typeof bag === "string" && bag.length > 0 && !known.has(bag));
    if (fresh.length === 0) return;
    const faceBags = fresh.filter(facesOwnBag);
    if (faceLedger) await registerBagsDurably({ provider: keyhive, bags: faceBags, ledger: faceLedger, ...faceGroupOf() });
    else for (const bag of faceBags) await keyhive.registerBag(bag);
    (daemonAuth as { registerBags: readonly string[] }).registerBags = [...daemonAuth.registerBags, ...fresh];
  };
  // THE FACELESS FLOOR'S VERIFIER. No Keyhive stands, so no capability delegates to anybody: the place acts on its own
  // ground. A verb the vessel's own presence channel took (`channel: "local"`) clears on a bag this vessel registered at the
  // floor, and on a working layer the place holds; every other ask, a peer's or one that names a face's bag, answers the waking-floor refusal.
  const floorBags = new Set<string>(daemonAuth?.registerBags ?? []);
  const floorVerifier: CapabilityVerifier = {
    verify: async ({ bagUrl, channel }) => channel === "local" && (floorBags.has(bagUrl) || isVesselGround(bagUrl) || PLACE_HELD_WORKING.has(bagUrl))
      ? { ok: true } : { ok: false, reason: "waking-floor: lightAFace" },
  };
  let faceLedger: BagDocLedger | null = null;
  const faceGroupOf = (): { group?: string } => daemonAuth?.personaGroupId ? { group: daemonAuth.personaGroupId } : {};
  // THE CONTENT-KEY HOLDER, seated beside the face identity (sealed-store#/the-store). Bare
  // content keys live in it, in this island's memory alone: no verb answers one, and none crosses the port.
  // THE FACE SEATS (face-seat-table): each face's content-key seat and the vessel's reading of that face, one entry per face.
  const faces = faceSeatTable({ proof: () => sessionProof });
  const mountedFace = faces.mounted;
  /** The document store's door, answered while this island stands (one subscription; a re-wire replaces it). */
  let stopDocStoreDoor: (() => void) | null = null;
  const faceDoor = () => kh && daemonAuth.personaGroupId
    ? makeFaceBagDoor({ face: kh, groupId: daemonAuth.personaGroupId, ...(faceLedger ? { ledger: faceLedger } : {}) }) : null;
  const faceAtom = () => {
    if (!daemonAuth.atom || !daemonAuth.personaGroupId || !daemonAuth.deviceEdge) throw new Error("[daemon] face atom absent");
    const atom = faceAtomKeyFromSeed(meshHexToBytes(daemonAuth.atom.seed), daemonAuth.personaGroupId);
    if (atom.key !== daemonAuth.atom.key) throw new Error("[daemon] face atom key differs from its seed");
    if (atom.key !== daemonAuth.deviceEdge.deviceVerifyingKey) throw new Error("[daemon] face atom differs from the device edge");
    return atom;
  };
  // A faceless floor labels the documents it binds with the PUBLIC place key; a lit face labels its own.
  let mintedByHex = daemonAuth.placeVerifyingKey;
  if (daemonAuth.atom) mintedByHex = daemonAuth.atom.key;
  // THE KAHU PREDICATE'S SOURCE: the shore's board plus this island's sentinel read, asked at access.
  const kahuReachOf = (ctx: IslandContext) => kahuReachSourceOf({
    board: kahuCabal?.(ctx), personaGroupId: daemonAuth.personaGroupId, meshCabalDocIdHex: daemonAuth.meshCabalDocIdHex,
    sentinelProvider: () => kh,
    // THE HOUSEHOLD EDIT CAP (work/edit-not-publish): the mounted face stands lit from this vessel's own hearth, so it edits canon.
    householdFace: () => daemonAuth.atom !== undefined && providers.has(bareKey(daemonAuth.atom.key)),
  });

  // A house canon bag's live document, named by the Kahu realm's bag entry in this vessel's catalog. Naming it asks
  // nothing (a copy OUT of canon reads it); every write clears the Kahu predicate before access resolves.
  const realmCanonUrlOf = (ctx: IslandContext) => async (bagUri: string): Promise<string | null> =>
    ctx.catalogUrl ? realmStandingDocUrl((await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, null).handle()).doc(), bagUri) : null;

  // THE ONE SLOT-DOC RESOLVER — every site that names a wiki's draft/working/personal doc reads
  // through it (the island's slot grants, the host mount by proxy, wiki init, prune-stale,
  // `lares put bag=<a wiki slot>`, the daemon's own working layer). Built once the keyhive stands, over the
  // live context; the face-seat read rides the veil's own registry (a pin is standing, a seat is
  // capability), so a binding never delegates to an agent the veil cannot name.
  let slotDocs: SlotDocResolver | null = null;
  let faceSeat: ReturnType<typeof makeFaceSeat> | null = null;
  /** The face-join effect the intent door runs for a pinned `face-join` intent; the daemon-doc summons route carries no such verb. */
  let faceJoinEffect: ((args: Record<string, unknown>, at: { readonly intentId: string; readonly pinnedAtom: string }) => Promise<Record<string, unknown>>) | null = null;
  /** The grant for one ask in one wiki, over the door's own recipe and address reads. */
  let grantOf: ((slug: string, ask: WikiGrantAsk, hat?: string) => Promise<WikiGrant>) | null = null;
  let shownTo: (() => Promise<PortShown>) | null = null;
  let intentRegistry: VerbTable | null = null;
  let intentVerifier: CapabilityVerifier | null = null;
  let registerIntentView: (() => void) | null = null;
  let heedIntentDoor: (() => void) | null = null;
  /**
   * EACH LIT FACE ANSWERS ITS OWN VOTA ON ITS OWN TURN (`face-doors`): one door per face, by bare atom key. A face's light
   * reaching this island (the vessel's face actor lights it, and its `daemon:face-lit` lands on that face's own queue) heeds
   * that face's door; its door answers only while it stands; its close waits out the votum in flight and detaches it. The
   * mounted face stands its door over its catalog's entries; a lit sibling stands its own over the plane pair its own signed log
   * names, re-checked here (`sibling-plane-mount`), and never turns the worn slot.
   */
  const intentDoors = faceDoors((line) => console.log(`[daemon] ${line}`));
  /**
   * CUSTODY FACE AGAINST FACE AT THE SHORE (comms-ux-enacts landing 13): each lit face's intent plane and its atom on this vessel,
   * by PersonaGroup, kept while its door stands. The daemon engine's shore reads them: a write that routes into a layer another
   * lit face holds rides as a votum onto THAT face's plane, signed by the vower's own atom, and the holder's door drains it.
   */
  const vowSeats = new Map<string, FaceVowSeat>();
  /** Each lit face's own door by PersonaGroup, kept while that door stands: a vower reads the outcome of a votum it left off the receiving face's own drain. */
  const leaveDoors = new Map<string, { readonly outcomeOf: (id: string) => Promise<VotumOutcome>; readonly outcomeNow: (id: string) => Promise<VotumOutcome>; readonly onSettled: (id: string, wake: () => void) => void; readonly heed: () => Promise<void> }>();
  /** The groups of faces this island has seated: a vower whose face stands among them yet locked now WAITS at the drain, never refuses (its atom reads again when it lights). */
  const seenGroups = new Set<string>();
  const seatShoreCustody = (ctx: IslandContext, worn: string): void => {
    wikiWearsFace(ctx.tw5, worn);
    bindShoreCustody(ctx.tw5, {
      // WHAT THE HOUSE KNOWS TODAY: a bag the worn face's own composition mounts writable is its own write; a bag the lit set
      // resolves as another lit face's own lane (its vessel state naming that face the owner) belongs to that face. A shared
      // wiki's working layer steward is named by no record this island reads, so such a bag answers no holder here (the write stands
      // as the face's own, and its cap decides at the store).
      holderOf: async (bag, face) => {
        if (ctx.composite.writableStoreForBag(bag)) return null;
        for (const sibling of litSiblings.values()) {
          if (sibling.personaGroupId === face || typeof sibling.handleIndex !== "number") continue;
          const lane = await litFaceTargetOf(ctx)(sibling.handleIndex, bag).catch(() => null);
          if (lane && lane.owner === sibling.handleIndex) return sibling.personaGroupId;
        }
        return null;
      },
      vow: faceShoreVow({ seatOf: (holder) => vowSeats.get(holder) ?? null, vowerOf: (vower) => (vower === null ? null : vowSeats.get(vower)?.atom ?? null), verbs: faceIntentVerbs() }),
    });
  };
  /**
   * A FACE LEAVES A THING FOR ANOTHER AT ONCE (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once): a put naming
   * another face's realm becomes a votum the caller's own face vows (`faceShoreVow`: its atom signs holder, verb and arguments) onto the
   * receiving face's intent plane, and that face's own door pays it into its own working layer. Where the face stands lit the call
   * waits for the drain (`outcomeOf`: landed, refused with the drain's words, or owed where a whole pass left it open); where the face
   * stands locked the put rests signed on the sender's own plane (`face-leave`, `restLeave`) and answers owed with its id, and the sender's own door crosses it once both stand lit. No clock decides either.
   */
  const vowLeave = async (entry: { readonly vowerGroup: string; readonly bag: string; readonly args: Readonly<Record<string, unknown>>; readonly act: string; readonly verb?: ShoreVotumVerb }, holderGroup: string): Promise<LeaveAnswer> => {
    const vow = faceShoreVow({ seatOf: (holder) => vowSeats.get(holder) ?? null, vowerOf: (vower) => (vower === null ? null : vowSeats.get(vower)?.atom ?? null), verbs: faceIntentVerbs() });
    let crossed: CrossAnswer;
    try { crossed = await crossLeave({ vow, outcomeOf: async (holder, id) => leaveDoors.get(holder)?.outcomeOf(id) ?? { status: "owed" } }, holderGroup, entry); }
    catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      return { status: "refused", reason: /^([a-z][a-z0-9-]*):/.exec(detail)?.[1] ?? "votum-refused", detail };
    }
    if (crossed.status === "refused") return { status: "refused", reason: /^([a-z][a-z0-9-]*):/.exec(crossed.detail)?.[1] ?? "votum-refused", detail: crossed.detail };
    return crossed.status === "landed" ? { status: "landed", id: crossed.id, outcome: crossed.outcome, ...(crossed.covered === undefined ? {} : { covered: crossed.covered }) } : { status: "owed", id: crossed.id, ...(crossed.waits === undefined ? {} : { waits: crossed.waits }) };
  };
  const petOfLit = (face: FaceOrdinal): string | null => {
    const own = faceRealms?.({ caller: face, others: [] }).own ?? {};
    return Object.keys(own)[0] ?? null;
  };
  const groupOfLit = (handleIndex: number): string | null =>
    (daemonAuth.handleIndex === handleIndex ? daemonAuth.personaGroupId : [...litSiblings.values()].find((f) => f.handleIndex === handleIndex)?.personaGroupId) ?? null;
  /** A face lit: every door heeds again, so a put resting on a sender's plane for a face that stood locked crosses now that both stand lit. */
  const flushOwedLeaves = async (): Promise<void> => { await Promise.all([...leaveDoors.values()].map((door) => door.heed().catch(() => {}))); };
  const litFaces = (): FaceOrdinal[] => [
    ...(typeof daemonAuth.handleIndex === "number" ? [{ handleIndex: daemonAuth.handleIndex, relation: daemonAuth.faceRelation ?? null, ...(daemonAuth.atom ? { keyId: hearthName(daemonAuth.atom.key) } : {}) }] : []),
    ...[...litSiblings].flatMap(([key, f]) => typeof f.handleIndex === "number" ? [{ handleIndex: f.handleIndex, relation: f.faceRelation ?? null, keyId: hearthName(key) }] : []),
  ];
  /** The pet name of the lit face a persona group stands for (null where no lit face holds it). */
  const petOfGroup = (group: string): string | null => {
    const face = litFaces().find((f) => groupOfLit(f.handleIndex) === group);
    return face === undefined ? null : petOfLit(face);
  };
  const holderOfPet = (pet: string): string | null => {
    const lit = litFaces();
    const face = lit.find((f) => petOfLit(f) === pet);
    const group = face === undefined ? null : groupOfLit(face.handleIndex);
    return group !== null && vowSeats.has(group) && leaveDoors.has(group) ? group : null;
  };
  /**
   * THE FACE WHOSE SESSION PLACED A CALL, read off the session's presenter as the face lanes read it: no presenter or the mount's key is
   * the worn face, a lit sibling's key is that sibling, and any other key names no face this island can tell (null).
   */
  const callingFace = (at: { readonly presenter?: string }): { readonly handleIndex?: number | null; readonly personaGroupId?: string | null } | null => {
    const bare = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
    const presenter = at.presenter === undefined ? null : bare(at.presenter);
    if (presenter === null || (daemonAuth.atom?.key !== undefined && presenter === bare(daemonAuth.atom.key))) return daemonAuth;
    return [...litSiblings.entries()].find(([key]) => bare(key) === presenter)?.[1] ?? null;
  };
  /** A face's plane at rest: the vessel's store holds every head this island's copy holds (the island's own flush where no vessel answers receipts). */
  const planeRestsOf = (ctx: IslandContext): PlaneRests => async (plane) => {
    const ids = [plane.documentId];
    if (askReceipt) await askReceipt(ids, gateCleared ? undefined : gateClear, islandHeadsOf(ctx.repo, ids));
    else await ctx.repo.flush(ids);
  };
  const leaveOver = (ctx: IslandContext) => async (input: LeaveInput): Promise<LeaveAnswer> => {
    const vowerGroup = callingFace(input.ctx as { presenter?: string })?.personaGroupId;
    if (vowerGroup === undefined || vowerGroup === null || !vowSeats.has(vowerGroup)) {
      return { status: "refused", reason: "votum-vower-unseated", detail: "votum-vower-unseated: this call wears no face of this house that holds an atom to sign the leave, so nothing left; `lares wear` names the face to leave it as" };
    }
    // A RENAME RUNS IN THE RECEIVING FACE'S OWN ENGINE, which composes its daemon wiki alone: any other wiki refuses by name, before anything leaves.
    if (input.verb === "tiddler-rename" && input.wiki !== null && input.wiki !== DAEMON_WIKI_SLUG) {
      return { status: "refused", reason: "cross-face-write-refused", detail: `cross-face-write-refused: ${input.address} stands in the wiki ${input.wiki} of the face ${input.face}; a rename left for another face runs in that face's own daemon wiki, so nothing left. \`lares wear\` that face, then rename it there` };
    }
    // The record names who left it: the house's writer field, `modifier`, carries the vower's pet name (`leftBy`).
    const base: Record<string, unknown> = { ...input.args, because: "sibling-lane", ...(input.vower !== null ? { leftBy: input.vower } : {}) };
    const bag = wikiSlotUri(input.wiki ?? DAEMON_WIKI_SLUG, "working");
    // ONE CALL NAMES ONE LEAVE: the act carries the call's own request id, so the same words left on another day are another votum.
    const act = leaveAct(input.face, input.ctx);
    const entry = { vowerGroup, bag, args: base, act, verb: input.verb };
    const holderGroup = input.dark || input.ordinal === null ? null : groupOfLit(input.ordinal);
    if (holderGroup === null || !vowSeats.has(holderGroup)) {
      // THE RECEIVING FACE STANDS LOCKED: the put rests, signed, on the sender's own plane and crosses when both stand lit.
      // `owed` answers only once the vessel's store holds the leave; a store that does not take it refuses, and nothing got left.
      try { return { status: "owed", id: await restLeave(vowSeats.get(vowerGroup)!, { face: input.face, bag, args: base, act, verb: input.verb }, faceIntentVerbs(), planeRestsOf(ctx)) }; }
      catch (cause) {
        if (!isVerbRefusal(cause)) throw cause;
        return { status: "refused", reason: cause.reason, detail: cause.message };
      }
    }
    const answer = await vowLeave(entry, holderGroup);
    if (answer.status !== "owed") return answer;
    // The receiving door left the vow open, so it waits on that face's plane: it rests there before the call answers.
    try { await planeRestsOf(ctx)(vowSeats.get(holderGroup)!.plane); return answer; }
    catch (cause) {
      return { status: "refused", reason: "leave-unrested", detail: `leave-unrested: the house's store has not confirmed the words for ${input.face}; they may still land, so read ${input.address} before you leave them again (${cause instanceof Error ? cause.message : String(cause)})` };
    }
  };
  /**
   * ONE DOOR SHAPE FOR EVERY FACE: the door reads live authority (the face's lineage off this island's own replica of the
   * persona-KEL board, and each device's standing off the board fold over the island's OWN replicas of the face's fleet edge
   * board and edge ledger, under a witness over those documents and the KEL board), answers on the face's own turn, and pays a
   * declared votum as that face: the verb presents as the face's own atom, so a lit sibling's cast lands in its own engine.
   */
  const faceIntentDoorOver = async (ctx: IslandContext, face: {
    readonly group: string; readonly atom: { readonly key: string; readonly sign: (bytes: Uint8Array) => Promise<string> };
    readonly ownKey: string; readonly plane: DocHandle<LarDoc>; readonly personaPlane: DocHandle<LarDoc>; readonly kelBoard: DocHandle<LarDoc>;
    readonly kelPrefix: string; readonly anchor: FaceAnchor | null; readonly fleetRoot: string; readonly ledger: DocHandle<LarDoc>;
    readonly acting: number | null;
    readonly effects?: ReadonlyMap<string, (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }) => Promise<unknown>>;
    readonly hold?: <T>(pending: Promise<T>) => Promise<T>;
  }) => {
    const chainNow = () => personaKelChainForPrefix(face.kelBoard.doc(), face.kelPrefix);
    const fleetBoard = await materializeSharedLarDoc(ctx.repo, fleetEdgeBoardDocUrl(face.fleetRoot), "board:edge-kapae");
    const standings = intentDoorStandings({ repo: ctx.repo, fleetRoot: face.fleetRoot, ownKey: face.ownKey, board: fleetBoard, ledger: face.ledger,
      lineage: () => readFace(chainNow() ?? undefined)?.lineage ?? null, lineageDocs: [face.kelBoard] });
    const key = bareKey(face.atom.key);
    const runAsFace = async (verb: string, args: Record<string, unknown>, id: string): Promise<unknown> => {
      const table = intentRegistry, verifier = intentVerifier;
      if (!table?.get(verb) || !verifier) throw new VotumWaits(`${verb} has no handler or verifier on this island yet`);
      const invocation: Verb = { requestId: id, title: `lar:///lararium.local.vm/verbs/intent-${id}`, action: verb, args,
        targets: [], batchMode: "atomic", status: "pending", requestedBy: face.atom.key, requestedAt: "" };
      const run = runLocalVerb(invocation, { daemon: ctx.composite, registry: table, verifier, presenterOf: () => face.atom.key, localOf: () => true });
      return face.hold ? face.hold(run) : run;
    };
    const effects = new Map<string, NonNullable<FaceIntentDoorPorts["effects"]> extends ReadonlyMap<string, infer F> ? F : never>(face.effects ?? []);
    effects.set("kairos-act", kairosActEffect(runAsFace));
    effects.set("face-leave", faceLeaveEffect({ vowerGroup: face.group, holderOf: holderOfPet,
      vow: faceShoreVow({ seatOf: (holder) => vowSeats.get(holder) ?? null, vowerOf: (vower) => (vower === null ? null : vowSeats.get(vower)?.atom ?? null), verbs: faceIntentVerbs() }),
      outcomeNow: (holder, id) => leaveDoors.get(holder)?.outcomeNow(id) ?? Promise.resolve<VotumOutcome>({ status: "owed" }),
      onSettled: (holder, id, wake) => { leaveDoors.get(holder)?.onSettled(id, wake); },
      wake: () => { void leaveDoors.get(face.group)?.heed(); } }));
    return makeFaceIntentDoor({
      group: face.group, atom: face.atom, plane: face.plane, personaRecords: () => faceRecordsOf([face.personaPlane.doc()], face.group),
      kelChain: () => chainNow(), anchor: face.anchor,
      standing: standings.standing, acquisition: standings.acquisition,
      verbs: faceIntentVerbs(), effects,
      // The face gate stands while its door does and its hive stands here; its close or the island's stop ends it.
      admitTurn: () => (intentDoors.open(key) && providers.has(key) ? { done: () => {} } : null),
      acting: () => face.acting,
      runDeclaredEffect: async (verb, args, at) => {
        const table = intentRegistry, verifier = intentVerifier;
        if (!table?.get(verb) || !verifier) throw new VotumWaits(`${verb} has no handler or verifier on this island yet`);
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error(`intent effect ${verb}: arguments must be a record`);
        // A SHORE VOTUM PAYS ONLY ON THE VOWER'S WORD (landing 13): its proof verifies, no agent relayed it, and the VOWER holds
        // the write on the bag it names; the holder's door then lands it in the holder's own layer, the proof left out.
        const paid = SHORE_VOTUM_VERBS.has(verb)
          ? await admitShoreVotum(face.group, verb, args as Record<string, unknown>, at.agent,
            (vowerKey, bag) => verifier.verify({ presenter: vowerKey, bagUrl: bag, access: "admin", channel: "local" }),
            // THIS PLANE'S FACE MUST HOLD THE BAG: the mounted face's own writable layers, or a lit sibling's own lane by the lit set's owner.
            async (bag) => {
              if (face.group === daemonAuth.personaGroupId) return ctx.composite.writableStoreForBag(bag) !== null;
              if (face.acting === null) return false;
              // A REFUSAL THE RESOLVER NAMES (a shut face, no seat, a reader's seat, an unreadable roster) passes whole; anything else reads as unheld.
              const lane = await litFaceTargetOf(ctx)(face.acting, bag).catch((cause) => { if (cause instanceof VerbRefusal) throw cause; return null; });
              return lane !== null && lane.owner === face.acting;
            },
            // THIS HOUSE'S ROSTER NAMES THE SIBLINGS: a vower whose atom a face of this vessel holds (never a claim the votum carries).
            { siblingOf: (vowerKey, vowerFace) => {
              if (vowerFace === null) return false;
              const seat = vowSeats.get(vowerFace);
              if (seat !== undefined) return bareKey(seat.atom.key) === bareKey(vowerKey);
              return seenGroups.has(vowerFace) ? "waits" : false;
            } })
          : args as Record<string, unknown>;
        const leftArgs = doorArgsOfVotum(verb, paid, at.intentId);
        const invocation: Verb = {
          requestId: at.intentId, title: `lar:///lararium.local.vm/verbs/intent-${at.intentId}`,
          action: verb, args: leftArgs, targets: [], batchMode: "atomic", status: "pending",
          requestedBy: face.atom.key, requestedAt: "",
          // A SIBLING'S PAID VOTUM RUNS ON ITS OWN LANE: the verb names the face it runs as, so the content fence passes it to the face lane
          // (the mount needs no name; a lane verb with no face named meets the fence as a stranger and refuses).
        };
        // Every verb this votum runs rides the face's own lane, held under its hive.
        const runAs = (verbInvocation: Verb): Promise<Record<string, unknown>> => {
          if (face.acting !== null && face.group !== daemonAuth.personaGroupId) (verbInvocation as unknown as { face?: number }).face = face.acting;
          const run = runLocalVerb(verbInvocation, { daemon: ctx.composite, registry: table, verifier, presenterOf: () => face.atom.key, localOf: () => true });
          return face.hold ? face.hold(run) : run;
        };
        const done = await runAs(invocation);
        // A DELETE OR A SAVE LEFT OVER THIS FACE'S NEWER WORDS TELLS THIS FACE: the covering lands one msg from the vower at this face's stream (the
        // papalohe road: the entry lands here, kilo's `wire` pass lands the msg at the shrine), naming the title and the heads that hold the words.
        const covered = (done as { covered?: Parameters<typeof coveredMsgOf>[3] } | null)?.covered;
        const by = leftArgs["leftBy"], pet = petOfGroup(face.group);
        const told = covered !== undefined && typeof by === "string" && pet !== null ? coveredMsgOf(by, pet, String(leftArgs["title"]), covered) : null;
        if (told !== null) {
          await runAs({ requestId: `${at.intentId}-covered`, title: `lar:///lararium.local.vm/verbs/intent-${at.intentId}-covered`, action: "msg",
            args: told, targets: [], batchMode: "atomic", status: "pending", requestedBy: face.atom.key, requestedAt: "" })
            .catch((cause) => console.log(`[daemon] the covered face ${pet} heard no msg: ${String(cause)}`));
        }
        return done;
      },
      log: (message) => console.log(`[daemon] ${message}`),
    });
  };
  /**
   * A LIT SIBLING'S OWN DOOR, stood at its light: the pair its own signed log named when the vessel proved it (`facePlanes`)
   * re-reads here against that log and the verified KEL before either plane is read for a votum; the plane must name itself
   * for this face; the door signs with the face's own atom and pays under its own hive. A pair that does not prove, or names
   * any other slot kind, mounts nothing, and the face stands no door.
   */
  const standSiblingDoor = async (face: JoinedFaceAuth, ctx: IslandContext): Promise<void> => {
    const key = bareKey(face.atom.key), group = face.personaGroupId;
    if (face.facePlanes === undefined) return;
    // WHAT THIS STAND OPENS LEAVES WITH IT: the sibling's two planes, never the shared KEL board. A refusal after opening evicts
    // them (except what the face's standing door still holds), and the door it stands evicts them at its drop.
    const openedIds: string[] = [];
    const evict = (ids: readonly string[]): void => { for (const id of ids) void ctx.repo.removeFromCache(id as never).catch(() => {}); };
    const refuse = (why: string): void => {
      intentDoors.evictUnheld(key, openedIds, evict);
      console.log(`[daemon] face ${key.slice(0, 12)}… stands no intent door: ${why}`);
    };
    const read = readSiblingFacePlanes(face.facePlanes);
    if (!read.ok) return refuse(`${read.refusal}: ${read.detail}`);
    const board = daemonAuth.personaKel?.board;
    if (!board) return refuse("the manifest names no persona-KEL board to read its lineage from");
    const find = (url: string, what: string) => findOrThrow(ctx.repo, url, `${what} (${litWho(face)})`) as unknown as Promise<DocHandle<LarDoc>>;
    const own = async (url: string, what: string): Promise<DocHandle<LarDoc>> => { const handle = await find(url, what); openedIds.push(handle.documentId); return handle; };
    try {
      const [personaPlane, kelBoard] = await Promise.all([own(read.planes.persona, "the sibling's persona plane"), find(board, "the persona-KEL board")]);
      const recheck = recheckSiblingPlanes({ planes: read.planes, records: faceRecordsOf([personaPlane.doc()], group),
        chain: personaKelChainForPrefix(kelBoard.doc(), face.personaKel.prefix), anchor: face.faceAnchor, group });
      if (!recheck.ok) return refuse(`${recheck.refusal}: ${recheck.detail}`);
      const plane = await own(read.planes.intents, "the sibling's intents plane");
      const self = intentPlaneSelf(plane.doc()), ownBag = personaSiblingBagIds(personaBagIdFor(group))?.intents ?? null;
      if (self !== null && self !== ownBag) return refuse(`intent-plane-misfiled: the plane names itself ${self}`);
      const atom = faceAtomKeyFromSeed(meshHexToBytes(face.atom.seed), group);
      if (atom.key !== face.atom.key) return refuse("its atom differs from its seed");
      const provider = providers.get(key)?.provider;
      if (!provider) return refuse("its hive no longer stands here");
      const ledger = await materializeSharedLarDoc(ctx.repo, edgeLedgerDocUrl(atom.key), "ledger:edge");
      const door = await faceIntentDoorOver(ctx, { group, atom: { key: atom.key, sign: atom.sign }, ownKey: atom.key, plane, personaPlane, kelBoard,
        kelPrefix: face.personaKel.prefix, anchor: face.faceAnchor, fleetRoot: face.deviceEdge.personaRootDid, ledger,
        acting: typeof face.handleIndex === "number" ? face.handleIndex : null, hold: (pending) => holding(provider, pending) });
      if (!litSiblings.has(key)) return refuse("it closed while its door stood");
      // Its plane and atom seat its vows (a write the worn face makes into its lane rides here), until its drop.
      vowSeats.set(group, { group, plane, atom: { key: atom.key, sign: atom.sign } });
      leaveDoors.set(group, door);
      seenGroups.add(group);
      void flushOwedLeaves();
      // THE LIT LIFE BOUNDS WHAT THE DOOR OPENED: at the face's drop both planes leave this island's Repo cache, so nothing of
      // the sibling's plane pair stays decrypted here or keeps replicating while the face stands dark; a repeat light keeps
      // what the new door holds.
      await intentDoors.stand(key, () => ({ heed: () => door.heed(), attach: () => {
        const wake = (): void => { void door.heed(); };
        personaPlane.on("change", wake);
        const detach = door.attach();
        return () => { detach(); personaPlane.off("change", wake); };
      } }), { opened: [...openedIds], evict });
    } catch (error) {
      intentDoors.evictUnheld(key, openedIds, evict);
      throw error;
    }
  };
  // V3: every slot document the resolver answers reaches the vessel's bag map before any write lands in it
  // (`announceSlotDoc`): the face's derived working address and a draft binding stand under no catalog entry.
  // A FACE'S OWN LAYER OF A WIKI (its `personal` layer, its `draft` binding) registers on the mounted face's hive before the
  // vessel hears its name (`registerLateFaceBags`), so the vessel seals it under that face from its first byte. The floor
  // wears no face: its layers file as the vessel's own (`announceFloor`) and register nothing here.
  let announceCtx: IslandContext | null = null;
  const wornSlots = slotAnnouncer(docStoreDoor, "worn", {
    registers: async (bagId) => {
      if (!daemonAuth?.atom || announceCtx === null) return;
      await registerLateFaceBags(daemonAuth.atom.key, [bagId], announceCtx);
    },
  });
  const announced = wornSlots.announced;
  const announcing = wornSlots.announcing;
  /** The face-named wave's target over the lit set (`lit-face-target`): a sibling's daemon slot opens at its own wear alone. */
  const asLit = (f: { readonly handleIndex?: number; readonly personaGroupId?: string; readonly faceRelation?: string }): LitFace | null =>
    typeof f.handleIndex === "number" && f.personaGroupId ? { handleIndex: f.handleIndex, group: f.personaGroupId, relation: f.faceRelation ?? null } : null;
  const litSiblingFaces = (): LitFace[] => [...litSiblings.values()].map(asLit).filter((f): f is LitFace => f !== null);
  /**
   * A LIT FACE RECEIVES VISITS: each lit face's CROSS-FACE VIEW (`composeCrossFaceView`), composed on the first visit over that
   * face's daemon canon and working layer and the shared slots (never its personal layer, never a draft), laid read-only, and
   * closed when the face drops or no visit touched it for the cold span. The worn face's view reads the documents its island
   * mounted; a sibling's the documents its own wear named.
   */
  let crossFaceViews: EnginePool<number, FaceEngine> | null = null;
  const crossFaceViewsOf = (ctx: IslandContext): EnginePool<number, FaceEngine> => (crossFaceViews ??= enginePool<number, FaceEngine>(async (handleIndex) => {
    const worn = asLit(daemonAuth);
    const face = worn !== null && worn.handleIndex === handleIndex ? worn : litSiblingFaces().find((f) => f.handleIndex === handleIndex) ?? null;
    if (face === null) return null;
    // PRIVATE BY DOCUMENT: every document a lit face's private slot names here, which the view refuses whatever label binds it;
    // a deny set that could not read whole refuses the view (fail closed).
    const guard = await crossFacePrivateDocs({
      faces: [...(worn ? [worn] : []), ...litSiblingFaces()],
      mounted: (slot) => ctx.handles.get(slot) ?? null,
      state: ctx.vesselState ?? null,
      daemon: ctx.composite.hasBag(DAEMON_BAG_ID) ? ctx.composite.storeForBag(DAEMON_BAG_ID) : null,
    });
    return composeCrossFaceView(await composeCrossFaceViewSource({
      face, recipe: ctx.recipe, bootSet: ctx.bootSet, resolveByCid: ctx.resolveByCid,
      docs: makeLitFaceDocs({ worn: () => asLit(daemonAuth), siblings: litSiblingFaces, state: () => ctx.vesselState ?? null }),
      shared: (slot) => ctx.handles.get(slot) ?? null,
      open: async (url, bag) => await findOrThrow(ctx.repo, url, `${bag} (${faceWho(handleIndex)}, its own layer, visited)`) as never,
      // Only the worn face's own view reads the documents this island mounted: a sibling's never borrows the mount's.
      worn: face === worn ? (slot) => ctx.handles.get(slot) ?? null : null,
      ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
    }), { privateDocs: guard.docs, unread: guard.unread });
  }));
  /**
   * A WIKI THAT ANSWERS IN THIS ISLAND STANDS IN ITS OWN ENGINE (`wiki-engine`): the herm, the forge, the TW5 docs, a visited wiki, and
   * every wiki where the vessel wakes no island for a door (`atHome` names the rest). Each engine stands
   * composed on its first ask over that wiki's recipe as the worn face sees it (canon by reference, the shared working layer,
   * its own personal and draft layers) through the meme door's own reaches, booted from the island's own boot set, and closed
   * when cold. The mount never changes on this island, so the engines answer its face alone; each engine's floor follows the
   * island's live floor swap.
   */
  let namedWikiEngines: WikiEngines | null = null;
  const namedWikiEnginesOf = (ctx: IslandContext, reaches: Pick<MemeVerbOptions, "recipeOf" | "slotStore" | "writeSlot" | "reach">): WikiEngines =>
    (namedWikiEngines ??= wikiEngines((slug, need) => {
      const wear = wearOf(ctx.repo).wear;
      return composeWikiEngineSource({
        recipeOf: reaches.recipeOf ?? (async () => null),
        slotStore: reaches.slotStore ?? (async () => null),
        ...(reaches.writeSlot ? { writeSlot: reaches.writeSlot } : {}),
        ...(reaches.reach ? { reach: (key: string, bag: string) => reaches.reach!(key, bag) } : {}),
        // The floor's own entries for each house canon bag: the engine lays them beneath the live canon document, and follows
        // each live swap of this island's floor.
        ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
        ...(ctx.floorSwapped ? { floorSwapped: ctx.floorSwapped } : {}),
        catalog: async () => (ctx.catalogUrl ? (await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl).homeStoreOf?.(CATALOG_DOC_URI)) ?? null : null),
        held: (slot) => ctx.handles.get(slot) ?? null,
        boot: (recipe) => bootForRecipe(ctx, recipePlugins, recipe),
        ...(wear ? { wear } : {}),
        ...(ctx.hearth ? { hearth: ctx.hearth } : {}),
        // A NAMED WIKI'S PUT RESTS (talos.crest.rests-then-burns): its documents ride this island's Repo, so the island's own
        // receipt asker answers for them, naming the heads this Repo holds; a run fact then outlives a vessel restart.
        ...(askReceipt ? { askReceipt: (ids: readonly string[]) => askReceipt(ids, gateCleared ? undefined : gateClear, islandHeadsOf(ctx.repo, ids)) } : {}),
      }, slug, need);
    }, reaches.writeSlot ? { seatOf: reaches.writeSlot } : {}));
  /**
   * A LIT FACE'S NAMED WIKI RECEIVES A VISIT (`B@notes/x`, the prefix naming no asker): the wiki composes under THAT face's own
   * catalog half (its recipe and canon reaches) and its own seat, never the worn face's. The face's working layer of the wiki
   * lays only where its own hive holds a seat in that layer's realm (`cross-face-wiki-unseated` where it holds none, a fact about
   * the face), and its personal and draft layers never lay (`cross-face-private`). Where this house cannot open the face's catalog
   * half or compose the wiki, `cross-face-wiki-unreached` names that gap, which says nothing of what the face holds a seat in.
   * The engine lays read-only, opens the catalog half for reading alone (nothing writes it), and closes with the face.
   */
  const visitedWikis = new Map<string, { readonly face: number; readonly slug: string; readonly engine: Promise<FaceEngine | null> }>();
  const dropVisitedWikis = async (leaves: (held: { readonly face: number; readonly slug: string }) => boolean): Promise<void> => {
    for (const [key, held] of [...visitedWikis]) {
      if (!leaves(held)) continue;
      visitedWikis.delete(key);
      await (await held.engine.catch(() => null))?.close().catch(() => {});
    }
  };
  const ownCabalMapped = (handleIndex: number, group: string, slug: string): Promise<string | null> => ownCabalMappedAt(restsAtVessel, handleIndex, group, slug);
  /** The lit face a visit names: its group, key, hive and catalog half. A shut face refuses `face-not-open`. */
  const litFaceOf = (ctx: IslandContext, handleIndex: number) => {
    const wornFace = typeof daemonAuth.handleIndex === "number" && daemonAuth.handleIndex === handleIndex;
    let lit: { readonly group: string; readonly key: string; readonly hive: KeyhiveProvider | null; readonly catalogUrl: string | null } | null = null;
    if (wornFace && daemonAuth.personaGroupId && daemonAuth.atom) lit = { group: daemonAuth.personaGroupId, key: daemonAuth.atom.key, hive: kh ?? null, catalogUrl: ctx.faceCatalogUrl ?? null };
    else for (const [key, entry] of litSiblings) {
      if (entry.handleIndex !== handleIndex) continue;
      let catalogUrl: string | null = null;
      if (entry.faceAddressSecret) {
        // Isomorphic bytes: a browser island holds no `Buffer`.
        const secret = meshHexToBytes(entry.faceAddressSecret);
        try { catalogUrl = faceCatalogDocUrl(secret); } finally { secret.fill(0); }
      }
      lit = { group: entry.personaGroupId, key, hive: providers.get(key)?.provider ?? null, catalogUrl };
    }
    if (lit === null) throw new VerbRefusal("face-not-open", `face-not-open: ${faceWho(handleIndex)} stands shut on this island; a visit reads a lit face alone, and nothing ran.`);
    return { lit, wornFace };
  };
  /**
   * A LIT FACE'S SEAT IN A NAMED WIKI, read at each ask from the face's own standing (the one read the visit and the leave share): the face
   * (its group, key, hive and catalog) and the realm whose own key Document seats its hive in that wiki's working layer. A shut face refuses
   * `face-not-open`; a face that holds no seat refuses `cross-face-wiki-unseated`.
   */
  const visitedSeatOf = (ctx: IslandContext) => async (handleIndex: number, slug: string) => {
    const unreached = (why: string): VerbRefusal => unreachedRefusal(handleIndex, slug, why);
    // A visit to a face still lighting waits on that light, then reads who stands.
    await wakingByHandle(handleIndex);
    const { lit, wornFace } = litFaceOf(ctx, handleIndex);
    // A working layer the place holds belongs to no face, so no face holds a seat to leave words in.
    if (isPlaceWiki(slug)) throw new VerbRefusal("cross-face-wiki-unseated", `cross-face-wiki-unseated: the working layer of ${slug} belongs to the place, never to ${faceWho(handleIndex)}; leave the words in that face's daemon wiki. Nothing ran.`);
    const hive = lit.hive;
    if (hive === null) throw unreached("its keyhive stands not on this island");
    // THE SEAT, READ FROM THE FACE'S OWN STANDING at each ask (a seat may move): the realm whose own key Document seats this face's hive.
    let realmId: string | null;
    try {
      realmId = await faceWorkingLayer(ctx, () => hive, lit.group)(slug, false);
      // A SIBLING'S OWN CABAL OF ONE: this island lights the sibling's hive from its seed (a browser rests the worn face's Archive alone), so the
      // hive holds no reading of the key Document the sibling founded. The cabal's address derives from the sibling's group and the slug, and the
      // vessel's map naming that working layer's document proves the sibling founded and seated itself there.
      if (realmId === null && !wornFace) realmId = await ownCabalMapped(handleIndex, lit.group, slug);
    }
    catch (cause) { throw unreached(`the realm roster could not be read (${cause instanceof Error ? cause.message : String(cause)})`); }
    if (realmId === null) {
      throw new VerbRefusal("cross-face-wiki-unseated", `cross-face-wiki-unseated: ${faceWho(handleIndex)} holds no seat in the wiki ${slug}: no realm's key Document seats its hive in that wiki's working layer, so its words there reach no other face, and nothing ran.`);
    }
    return { lit, hive, realmId: realmId!, unreached };
  };
  const visitedWikiOf = (ctx: IslandContext) => async (handleIndex: number, slug: string): Promise<Pick<FaceEngine, "tw5" | "composite">> => {
    const unreached = (why: string): VerbRefusal => unreachedRefusal(handleIndex, slug, why);
    await wakingByHandle(handleIndex);
    const { lit, realmId } = await visitedSeatOf(ctx)(handleIndex, slug);
    const key = `${handleIndex}\u0000${slug}`;
    const standing = visitedWikis.get(key);
    if (standing) {
      const engine = await standing.engine;
      if (engine !== null) return engine;
    }
    if (lit.catalogUrl === null) throw unreached("this island holds no address secret of that face, so its catalog half cannot be named");
    const catalogUrl = lit.catalogUrl;
    const composing = (async (): Promise<FaceEngine | null> => {
      const reaches = memeVerbOptions({ composite: ctx.composite, tw5: ctx.tw5, repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: catalogUrl, floorUrl: ctx.floorUrl, ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}) }, async () => null, realmCanonUrlOf(ctx));
      const wear = wearOf(ctx.repo).wear;
      const source = await composeWikiEngineSource({
        recipeOf: reaches.recipeOf ?? (async () => null),
        // Only the shared working layer lays, from the realm this face's seat names; the personal and draft layers answer none.
        slotStore: async (_slug, kind, bag) => {
          if (kind !== "working") return null;
          const handle = await openVisitedWorkingLayer({
            handleIndex, slug, realmId, announce: (w, url) => announced(w, "working", url), restsAtVessel,
            open: (url) => findOrThrow(ctx.repo, url, `${bag} (the working layer ${faceWho(handleIndex)} holds of ${slug}, visited)`),
          });
          return new AutomergeDocStore(handle as never, bag, wearOf(ctx.repo));
        },
        ...(reaches.reach ? { reach: (k: string, bag: string) => reaches.reach!(k, bag) } : {}),
        ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
        ...(ctx.floorSwapped ? { floorSwapped: ctx.floorSwapped } : {}),
        held: (slot) => ctx.handles.get(slot) ?? null,
        boot: (recipe) => bootForRecipe(ctx, recipePlugins, recipe),
        ...(wear ? { wear } : {}),
      }, slug, { mint: false });
      if (source === null) return null;
      // PRIVATE BY DOCUMENT, as the daemon wiki's view: no binding stands on a document a lit face's personal or draft layer names.
      const guard = await crossFacePrivateDocs({
        faces: [...(asLit(daemonAuth) ? [asLit(daemonAuth)!] : []), ...litSiblingFaces()],
        mounted: (slot) => ctx.handles.get(slot) ?? null,
        state: ctx.vesselState ?? null,
        daemon: ctx.composite.hasBag(DAEMON_BAG_ID) ? ctx.composite.storeForBag(DAEMON_BAG_ID) : null,
      });
      // The view lays every layer read-only, with no actor door and no write slot (`composeCrossFaceView`).
      return composeCrossFaceView({ boot: source.boot, recipe: source.recipe, ready: source.ready, ...(source.floorBags ? { floorBags: source.floorBags } : {}) }, { privateDocs: guard.docs, unread: guard.unread });
    })();
    visitedWikis.set(key, { face: handleIndex, slug, engine: composing });
    try {
      const engine = await composing;
      if (engine === null) { visitedWikis.delete(key); throw unreached(`${slug} stands in no recipe this face's catalog names, or none of its layers stand for this face`); }
      return engine;
    } catch (cause) {
      visitedWikis.delete(key);
      if (cause instanceof VerbRefusal) throw cause;
      throw unreached(cause instanceof Error ? cause.message : String(cause));
    }
  };
  const litFaceTargetOf = (ctx: IslandContext) => {
    return makeLitFaceTarget({
      worn: () => asLit(daemonAuth),
      siblings: litSiblingFaces,
      state: () => ctx.vesselState ?? null,
      wornStore: (bag) => ctx.composite.hasBag(bag) ? ctx.composite.storeForBag(bag) : null,
      storeOf: async (url, bag) => new AutomergeDocStore(await findOrThrow(ctx.repo, url, `${bag} (a lit face's own layer)`) as never, bag, wearOf(ctx.repo)),
      // THE VISIT'S OWN LAYER: the engine the visit composes for that face and wiki carries the working layer its seat opens; no seat refuses there.
      namedWorking: namedWorkingOver({
        seat: (face, slug) => visitedSeatOf(ctx)(face, slug),
        writes: (_face, slug, seated) => faceWrites(ctx, () => seated.hive)(slug),
        open: async (face, slug, bag, realmId) => new AutomergeDocStore(await openVisitedWorkingLayer({
          handleIndex: face, slug, realmId, announce: (w, url) => announced(w, "working", url), restsAtVessel,
          open: (url) => findOrThrow(ctx.repo, url, `${bag} (the working layer ${faceWho(face)} holds of ${slug}, left in)`),
        }) as never, bag, wearOf(ctx.repo)),
      }),
    });
  };
  // THE WORKING LAYER LEDGER (cabal-realm#/the-working-layer): the vessel's own ledger under its place key, where each wiki's realm is
  // noted on its first stand under a face. Every face of the vessel reads the one ledger, and it binds a slug to ONE realm;
  // the seat in that realm's own key Document decides whether a face mounts the working layer.
  let workingLayerLedger: Promise<DocHandle<LarDoc>> | null = null;
  // EVERY SEAT READ PASSES THIS LEDGER, AND THE LEDGER WAITS ON THE CROSSING: a hive answers who sits in a realm straight off
  // its own replica, so no seat reads before the worn hive holds what each sibling rested.
  const workingLayerLedgerOf = async (ctx: IslandContext): Promise<DocHandle<LarDoc>> => {
    await crossing;
    return (workingLayerLedger ??= materializeSharedLarDoc(ctx.repo, edgeLedgerDocUrl(daemonAuth.placeVerifyingKey), "ledger:working-layer")
      .then((ledger) => { ledger.on("change", () => seatWatch?.moved()); return ledger; }));
  };
  const asLedgerDoc = (h: DocHandle<LarDoc>): LedgerDoc => ({ doc: () => h.doc(), change: (fn) => h.change(fn) });
  /**
   * THE WORKING LAYER PORT UNDER ONE FACE (`faceWorkingLayerRealm`): the realm whose own key Document seats that face's hive (one
   * vessel holds every face's documents, so the seat gates the mount here as the guard gates the wire). With `mint`, a face
   * no realm seats founds its own private cabal of one for a slug no other face of the vessel stands, and none for a slug
   * the ledger already binds; a face seated in two realms for one slug refuses `working-layer-two-realms` by name.
   */
  const faceWorkingLayer = (ctx: IslandContext, provider: () => KeyhiveProvider | null | undefined, face: string) => async (slug: string, mint: boolean): Promise<string | null> => {
    const hive = provider();
    if (!hive) return null;
    const realmId = await faceWorkingLayerRealm(hive, asLedgerDoc(await workingLayerLedgerOf(ctx)), slug, face, mint);
    // The mount reads the roster, so the realm's writer book follows it. THE REST SEALS FOR THE ROSTER (cabal-realm#/the-working-layer):
    // a face seated in another face's realm mounts the working layer here too, and its holder opens the realm's lockbox.
    if (realmId !== null) await readRealmBook(ctx, slug);
    return realmId;
  };
  /** Whether one face's hive holds a writer's seat in a wiki's working layer (`workingLayerWriterSeat`): a face that holds none writes `personal`. */
  const faceWrites = (ctx: IslandContext, provider: () => KeyhiveProvider | null | undefined) => async (slug: string): Promise<boolean> => {
    const hive = provider();
    return hive ? workingLayerWriterSeat(hive, (await workingLayerLedgerOf(ctx)).doc(), slug) : false;
  };
  /** Whether one face's write founds a wiki's working layer (`workingLayerFoundsOnWrite`): the first face to stand a wiki writes the working layer it founds. */
  const faceFounds = (ctx: IslandContext, provider: () => KeyhiveProvider | null | undefined, face: string) => async (slug: string): Promise<boolean> => {
    const hive = provider();
    return hive ? workingLayerFoundsOnWrite(hive, (await workingLayerLedgerOf(ctx)).doc(), slug, face) : false;
  };
  // THE FLOOR'S REGISTRY (`floor-registry`): the daemon document's floor entries, gated on the floor's rest key as the vessel
  // granted it for this composition. A grant that names none reads as a place that derives no floor key.
  let floorRegistry: FloorRegistry | null = null;
  /** The place's own daemon document, opened on the first ask, where the worn face mounts another. */
  const placeDaemonOf = (ctx: IslandContext, url: string): (() => Promise<CompositeStore>) => {
    let opened: Promise<CompositeStore> | null = null;
    return () => opened ??= findOrThrow(ctx.repo, url, "the place's daemon document").then((handle) => {
      const place = new CompositeStore();
      place.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(handle as never, DAEMON_BAG_ID, wearOf(ctx.repo)), writable: true });
      return place;
    }).catch((error: unknown) => { opened = null; throw error; });
  };
  const floorOf = (ctx: IslandContext): FloorRegistry =>
    (floorRegistry ??= floorRegistryOf(ctx.placeDaemonUrl ? placeDaemonOf(ctx, ctx.placeDaemonUrl) : ctx.composite, () => ctx.floorKey === "stands" ? null : ctx.floorKey ?? "floor-unkeyed"));
  // THE KEPT SPECS FOLLOW THE SEAT (`wiki-seat-watch`): the wikis whose bindings this island answered, read again on each event
  // that may move the worn face's seat, and named to the vessel where they read otherwise.
  let seatWatch: WikiSeatWatch | null = null;
  const seatWatchOf = (ctx: ComposedIslandContext): WikiSeatWatch => (seatWatch ??= watchWikiSeats({
    read: async (slug) => {
      const slots = slotDocsOf(ctx as IslandContext), trace = boundTraces.get(slug)!;
      return slots.bindings(trace.fingerprint, trace.recipeTrace, slug, { mint: false });
    },
    post: (slugs, left) => ctx.post(mkDaemonWikiSeatsMoved(slugs, left)),
  }));
  /** The recipe trace each answered wiki bound on. */
  const boundTraces = new Map<string, { readonly fingerprint: string; readonly recipeTrace: { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] } }>();
  /** A resolver whose mints reach the watch: a layer another door minted belongs in the wiki's own island too. */
  const mintsHeard = (resolver: SlotDocResolver): SlotDocResolver => ({
    ...resolver,
    slotDoc: async (...call) => { const out = await resolver.slotDoc(...call); if (call[2]?.mint !== false) seatWatch?.moved(call[0]); return out; },
    draft: async (slug) => { const out = await resolver.draft(slug); seatWatch?.moved(slug); return out; },
  });
  const slotDocsOf = (ctx: IslandContext): SlotDocResolver => {
    announceCtx = ctx;
    if (slotDocs) return slotDocs;
    slotDocs = mintsHeard(announcing(makeSlotDocResolver({
      repo: askReceipt ? restingMinter(ctx.repo, (ids) => askReceipt(ids,
        gateCleared ? undefined : gateClear, islandHeadsOf(ctx.repo, ids))) : ctx.repo,
      deviceScoped: (slug) => slug === DAEMON_WIKI_SLUG, ...(ctx.vesselState ? { state: ctx.vesselState } : {}), floor: floorOf(ctx),
      // The hearth's daemon working document, where the vessel granted one (a leaf at its own hearth, road entry `L4f`).
      hearthWorking: () => ctx.hearthWorkingUrl ?? null,
      ...(docStoreDoor ? { announceDevice: wornSlots.device } : {}),
      // THE VEIL FLOOR'S WIKI SLOT names itself to the vessel as the vessel's own, before its first byte (it seals under the floor's rest key).
      ...(docStoreDoor ? { announceFloor: (slug: string, kind: "working" | "draft" | "personal", documentId: string) => announceSlotDoc(docStoreDoor, wikiSlotUri(slug, kind), documentId, true) } : {}),
      ...(docStoreDoor ? { announceLifted: (slug: string, documentId: string) => announceLiftedDoc(docStoreDoor, wikiBagUri(slug), documentId) } : {}),
      // THE WORKING LAYER names itself before it materializes (`workingDoc`), so its first save finds its bag mapped.
      announceWorking: (slug: string, url: string) => announced(slug, "working", url),
      daemonStore: ctx.composite, ...(kh ? { keyhive: kh } : {}),
      catalog: ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null,
      vesselDid: () => didFromVerifyingKey(mintedByHex),
      mintedByHex: () => mintedByHex,
      ...(daemonAuth.stand ? { stand: daemonAuth.stand } : {}),
      floorMinter: () => ({ mintedByHex: daemonAuth.placeVerifyingKey, vesselDid: didFromVerifyingKey(daemonAuth.placeVerifyingKey) }),
      ...(daemonAuth.personaGroupId ? { personaGroupId: daemonAuth.personaGroupId } : {}),
      ...(faceDoor() ? { faceDoor: faceDoor()! } : {}),
      faceSeated: async () => faceSeat ? faceSeat.seated() : !!(kh && daemonAuth.personaGroupId && await kh.knowsAgent(daemonAuth.personaGroupId)),
      seatSettled: async () => { await faceSeat?.settled(); },
      // THE WORKING SLOT'S PORTS: the wiki's realm working layer under the worn face, and its document at the fixed address.
      ...(daemonAuth.personaGroupId ? { workingLayerRealm: faceWorkingLayer(ctx, () => kh, daemonAuth.personaGroupId), workingLayerWrites: faceWrites(ctx, () => kh), workingLayerFounds: faceFounds(ctx, () => kh, daemonAuth.personaGroupId) } : {}),
      workingLayerDoc: (url) => materializeSharedLarDoc(ctx.repo, url as AutomergeUrl, "board:working-layer"),
    })));
    return slotDocs;
  };

  /**
   * THE DAEMON WIKI'S EDIT SLOTS: its draft and personal layers, device documents the vessel state names beside its
   * working slot (`deviceSlot`). A projected daemon surface edits: TW5 writes each `Draft of …` to the draft slot and its
   * story list to the personal slot through the recipe's own routing (`current-wiki-draft`, `current-wiki-personal`). With
   * neither mounted, every such write refused `unrouted-save`, and a control event that wrote one never settled, so the
   * frame's save click after it fell as `control-event-pending` (e2e stage-walk S6). (The story list here means the FACE layout's
   * `$:/lares/story/face`; TW5's own `$:/StoryList` rests in the island's temp layer, `@lararium/mesh/face-story`.) A floor whose rest key does not stand
   * holds each in this island's memory alone, as it holds its working layer.
   */
  const attachDaemonEditSlots = async (ctx: IslandContext): Promise<void> => {
    const slug = ctx.recipe.wikiSlug;
    for (const kind of ["personal", "draft"] as const) {
      const bag = wikiSlotUri(slug, kind);
      if (ctx.composite.hasBag(bag)) continue;
      // Each lays just above the layer beneath it in the recipe's order (temp · draft · personal · working).
      // Each seat reads at its own addLayer: the face canon may mount across the awaits between.
      if (!ctx.composite.hasBag(wikiSlotUri(slug, "working"))) return;
      let resolved: Awaited<ReturnType<SlotDocResolver["slotDoc"]>>;
      try { resolved = await slotDocsOf(ctx).slotDoc(slug, kind); }
      catch (cause) {
        if (!(cause instanceof VesselUnavailable || cause instanceof FloorUnavailable)) { console.warn(`[daemon] the ${kind} slot stands not: ${cause instanceof Error ? cause.message : String(cause)}`); continue; }
        ctx.composite.addLayer({ bagId: bag, store: new MemoryTiddlerStore(bag), writable: true, defaultWritable: false }, recipeLayerIndex(ctx.composite, ctx.recipe, bag));
        floorBags.add(bag);
        continue;
      }
      if (!resolved) continue;
      const handle = await findOrThrow(ctx.repo, resolved.url, `${bag} (the daemon's ${kind} layer)`);
      const store = new AutomergeDocStore(handle, bag, wearOf(ctx.repo));
      // The slot's visible delta lands as one wave: a title a higher layer covers moves nothing.
      const joined = ctx.composite.addLayer({ bagId: bag, store, writable: true, defaultWritable: false }, recipeLayerIndex(ctx.composite, ctx.recipe, bag));
      ctx.handles.set(bag, handle);
      await joined;
      store.markSyncComplete();
      if (faceDoor() && await kh!.knowsAgent(daemonAuth.personaGroupId!)) await faceDoor()!.mint(bag, "admin");
      else if (kh) await registerBagsDurably({ provider: kh, bags: [bag], ledger: daemonBagDocLedger(ctx.composite, daemonAuth.personaGroupId) });
      else floorBags.add(bag);
    }
  };

  // Every write made by the daemon wiki, including its receipts and audit records, lands in its working
  // layer. The daemon bag beneath holds only records the daemon wiki names explicitly.
  const attachDaemonWorking = async (ctx: IslandContext): Promise<void> => {
    const slug = ctx.recipe.wikiSlug;
    const working = wikiSlotUri(slug, "working");
    try {
      if (ctx.composite.hasBag(working)) {
        if (ctx.composite.defaultWritableBagId() !== working) throw new Error("the working layer is not the default writable");
        return;
      }
      const daemonUrl = ctx.handles.get(wikiBagUri(slug))?.url;
      if (!daemonUrl) throw new Error(`daemon bag ${wikiBagUri(slug)} is unavailable`);
      let resolved: Awaited<ReturnType<SlotDocResolver["slotDoc"]>>;
      try { resolved = await slotDocsOf(ctx).slotDoc(slug, "working"); }
      catch (cause) {
        // A FLOOR THAT CANNOT SEAL FAILS CLOSED: the daemon wiki's floor working slot is a device document the floor registry
        // names, and a floor whose rest key does not stand (a locked hearth, a herm) names none and mints none; a face's
        // slot waits the same way on a vessel state the vessel cannot read. The daemon wiki then writes its engine
        // state into a layer held in this island's memory alone: no document, no rest, no sync, gone at the next
        // composition. Every keyed act still refuses by name; nothing here waits for a key.
        if (!(cause instanceof VesselUnavailable || cause instanceof FloorUnavailable)) throw cause;
        const scratch = new MemoryTiddlerStore(working);
        ctx.composite.addLayer({ bagId: working, store: scratch, writable: true, defaultWritable: true }, recipeLayerIndex(ctx.composite, ctx.recipe, working));
        floorBags.add(working);
        const temp = wikiSlotUri(slug, "temp");
        if (ctx.composite.hasWritableBag(temp)) {
          await ctx.composite.put(mutableLarRecord("lar:///ha.ka.ba/lararium/config/current-wiki-bag", { text: working }, "daemon-working-attach"), { kind: "canon-hydrate", receipt: "daemon-working-attach" }, { bag: temp });
        }
        console.log(`[daemon] working layer held in memory at the floor (${cause.refusal}): nothing it holds rests`);
        return;
      }
      if (!resolved) throw new Error("working slot did not resolve");
      const workingUrl = resolved.url;
      const handle = await bootWait("island-working-doc", "the daemon working layer's document, hydrating from the store", findOrThrow(ctx.repo, workingUrl, `${working} (the daemon's working layer)`),
        (opened) => `${Object.keys((opened.doc() as LarDoc | undefined)?.tiddlers ?? {}).length} record(s)`);
      const store = new AutomergeDocStore(handle, working, wearOf(ctx.repo));
      // The face canon mounts after ea, so the working layer reads its seat off the recipe, never off the canon alone: an
      // absent canon read as index -1 seated working beneath the kahua stage, which then shadowed every working edit.
      const joined = ctx.composite.addLayer({ bagId: working, store, writable: true, defaultWritable: true }, recipeLayerIndex(ctx.composite, ctx.recipe, working));
      ctx.handles.set(working, handle);
      await joined;
      store.markSyncComplete();
      // Keyhive gates this slot by its lar: URI; register the working doc and grant the seated face its reach.
      if (faceDoor() && await kh!.knowsAgent(daemonAuth.personaGroupId!)) await faceDoor()!.mint(working, "admin");
      else if (kh) await registerBagsDurably({ provider: kh, bags: [working], ledger: daemonBagDocLedger(ctx.composite, daemonAuth.personaGroupId) });
      else floorBags.add(working);
      const temp = wikiSlotUri(slug, "temp");
      if (ctx.composite.hasWritableBag(temp)) {
        const origin: ChangeOrigin = { kind: "canon-hydrate", receipt: "daemon-working-attach" };
        await ctx.composite.put(mutableLarRecord("lar:///ha.ka.ba/lararium/config/current-wiki-bag", { text: working }, "daemon-working-attach"), origin, { bag: temp });
      }
      console.log(`[daemon] working layer attached: ${working}`);
    } catch (cause) {
      if (cause instanceof WorkingLayerAttachRefusal) throw cause;
      throw new WorkingLayerAttachRefusal(working, cause);
    }
  };

  // ── PERSONA-SCOPED ACTS NEED A FACE, AND SAY SO ────────────────────────────────────────────────
  // A vessel at the WAKING FLOOR carries and serves; it holds no persona plane, no bindings, nobody to
  // delegate a bag TO. Reaching for the face here refuses LOUDLY rather than resolving `undefined` into
  // a cap check — an audience that reads undefined would delegate to nobody and look like it worked.
  // ONE VALUE NAMES THE FACE'S GROUP: a Keyhive group's id serves as the membership target, the audience every
  // bag delegates to, and the stem of the face's plane names.
  const faceGroup = (): string => {
    const id = daemonAuth.personaGroupId;
    if (!id) throw new Error("[daemon] this vessel stands at the waking floor and holds no face — stop the vessel and lift the place with `lares found hearth=true name='<label>'` before any persona-scoped act.");
    return id;
  };

  // THE LEASE READ every device-delegation admission door shares — off the island's OWN daemon layer (its
  // composite holds the daemon doc on every platform, so the read never walks the registry over `ctx.repo`), the SAME per-writer slots `gateFaceJoin` folds by max. A device
  // edge's `boundEpoch` checks against the epoch a FRESH join would license against — read fresh on every call,
  // never cached, so a roll after boot bites at the very next admission attempt, not just the next reboot.
  // TWO VERDICTS (`lease-frontier.ts`): an empty, readable slot set reads 0, the founding epoch; no group pinned,
  // no daemon layer, or a read fault reads UNAVAILABLE — and a mutation gate names that frontier rather than
  // silently licensing from the signature and wall-clock window alone.
  const readLeaseEpoch = (state: IslandContext["vesselState"] | null | undefined): Promise<LeaseFrontier> =>
    // THE ONE DOOR: the current roster's signed advances, floored under the sealed anchor this daemon stands on.
    readLeaseUnderFace(state, daemonAuth.personaGroupId, readFace(daemonAuth.personaKel?.chain, daemonAuth.faceAnchor));

  // CUSTODY STANDS OVER THE COMPOSITION (keyhive-stands-first): the keyhive, its holder, the face's bags and the archive floor read
  // the composite, the Repo, the catalog, the secret home and the vessel state, and no engine, so they start once the composition
  // lays (`onComposed`), before the daemon's TW5 boot. The writable marker then attaches the working layer over the custody that
  // stood, and ea reads both. Each memory keys the island's own context: the kernel fills the composed context in at the marker (one
  // object), so one island asks thrice and reads one stand; a second context is a second island and stands afresh.
  type WorkingStand = { keyhive: KeyhiveProvider; floor: Awaited<ReturnType<typeof persistArchiveFloor>> };
  const custodies = new WeakMap<object, Promise<WorkingStand>>();
  const standCustody = (ctx: IslandContext): Promise<WorkingStand> => {
    const standing = custodies.get(ctx);
    if (standing) return standing;
    const fresh = standCustodyOnce(ctx);
    custodies.set(ctx, fresh);
    return fresh;
  };
  /** The working layer's attach, once per island: each wait on it ends on the attach itself (the face lift waits here). */
  const attaches = new WeakMap<object, { readonly stood: Promise<void>; readonly settle: () => void }>();
  const attachOf = (ctx: IslandContext): { readonly stood: Promise<void>; readonly settle: () => void } => {
    let one = attaches.get(ctx);
    if (!one) {
      let settle!: () => void;
      const stood = new Promise<void>((resolve) => { settle = resolve; });
      one = { stood, settle };
      attaches.set(ctx, one);
    }
    return one;
  };
  const writableStands = new WeakMap<object, Promise<WorkingStand>>();
  const standWorking = (ctx: IslandContext): Promise<WorkingStand> => {
    const standing = writableStands.get(ctx);
    if (standing) return standing;
    const fresh = (async () => {
      const custody = await standCustody(ctx);
      await bootWait("island-working", "the daemon working layer's attach (its slot's address, its document, its registration)", attachDaemonWorking(ctx));
      // The edit slots stand beside the working layer; one that stands not names itself and holds no boot.
      await bootWait("island-edit-slots", "the daemon wiki's draft and personal layers, beside its working layer", attachDaemonEditSlots(ctx)).catch((cause: unknown) => console.warn(`[daemon] the daemon wiki's edit slots stand not: ${cause instanceof Error ? cause.message : String(cause)}`));
      attachOf(ctx).settle();
      return custody;
    })();
    writableStands.set(ctx, fresh);
    return fresh;
  };
  // THE SESSION THAT PLACED THE ASK (island-session-proof.ts). Only an ask the vessel's own channel placed names
  // one; the vessel answers from that session alone, at whichever anchor it met its face (a Nexus, or the vessel's
  // own place). The session must wear this island's own face, the subject of the vessel's own chain at that anchor,
  // or nothing seals and nothing opens (`session-face-foreign`). The chain the reading carries is what the seat's standing reads.
  const sessionOf = async (verb: string, context: { readonly invocation?: { readonly requestId?: string }; readonly local?: boolean }): Promise<RecordSigner> => {
    const requestId = context.invocation?.requestId;
    const ask = context.local === true && typeof requestId === "string" && requestId.length > 0 ? { requestId, verb } : null;
    return (await faces.session(verb, ask)).signer;
  };
  /** The vessel's own chain and fold for an act no session asked (the memory section's cut and import). */
  const ownReading = (verb: string): Promise<void> => faces.own(verb);
  // THE CONTENT-KEY SEAT OF ONE FACE (each hat its own holder): its own Keyhive identity, its own key group and fleet scope,
  // the bags it registers, its own dyad reading, the vessel's chain and fold of THAT face (its entry), and its Archive rested
  // in its own entry. The mounted face and every lit sibling stand one each; none borrows another's.
  /** The context the mounted holder stood in; a sibling lit after it seats its own holder in the same. */
  let holderCtx: IslandContext | null = null;
  // THE REALM'S WRITER BOOK (realm-rest): for each realm working layer bag, the faces of this vessel its roster seats as writers,
  // read ahead at each mount and each landing; every face's writer standing reads it at the ask, with each face's chain.
  const realmBook = new RealmWriterBook();
  const readRealmBook = async (ctx: IslandContext, slug: string): Promise<void> => {
    const hives: KeyhiveProvider[] = [];
    const lit: RealmFace[] = [];
    for (const [key, { provider, group }] of providers) {
      const mounted = provider === kh;
      hives.push(provider);
      // EACH FACE NAMES ITS GROUP: the realm's owner reads as the lit face whose group derives the realm.
      lit.push({ agent: await provider.vesselIdentifierHex(), group, chain: () => (mounted ? mountedFace.chain : faces.lit(key)?.chain ?? null) });
    }
    await realmBook.read(wikiSlotUri(slug, "working"), hives, (await workingLayerLedgerOf(ctx)).doc(), lit);
  };
  /** A wrap one face's holder made for a realm's roster: each reader that stands lit on this vessel ingests its operations. */
  const handRealmOpsOn = async (wrapperHive: KeyhiveProvider, served: readonly string[], wrapper: { eventsForPeer(id: string): Promise<Uint8Array[]> }): Promise<void> => {
    const named = new Set(served.map((id) => id.trim().toLowerCase().replace(/^0x/, "")));
    for (const { provider } of providers.values()) {
      if (provider === wrapperHive) continue;
      const id = (await provider.vesselIdentifierHex()).trim().toLowerCase().replace(/^0x/, "");
      if (named.has(id)) await provider.ingestPeerEvents(await wrapper.eventsForPeer(`0x${id}`));
    }
  };
  const seatOfFace = (ctx: IslandContext, keyhive: KeyhiveProvider, entry: FaceSeat, face: {
    readonly groupId: string | null; readonly fleetRoot: string | null; readonly atomKey: () => string;
    readonly bags: () => readonly string[]; readonly dyad: () => DyadReader | undefined;
    /** The face's PersonaGroup, whose own entry its Archive rests in: the mounted face's and each lit sibling's alike. */
    readonly archiveFace: string | null;
  }): ContentKeySeat => {
    const bareId = (id: string): string => id.trim().toLowerCase().replace(/^0x/, "");
    const fleetRoot = face.fleetRoot;
    return seatContentKeys({
      providers: [keyhive],
      rest: sealedStore!.rest,
      values: sealedStore!.values,
      // One subscription: its roll takes this island's seat rolls (kapae#/keys). A wrap rests the wrapping identity's
      // Archive through the SAME door as the floor, in the face's own entry, and only where the archive opens: a locked
      // vessel rests nothing, so it wraps nothing.
      restArchive: async (_provider) => {
        if (daemonAuth.archiveOpens !== true) throw new Error("the archive holds shut: a locked vessel rests no Archive, so no lockbox wraps");
        const write = persistVeilArchive;
        if (!write) throw new Error("no Archive writer stands on this shore, so a wrap could not open again");
        // EACH ARCHIVE NAMES ITS FACE: the hive that exports names the entry its bytes rest in, never an entry the vessel holds
        // as its current one. A seat whose face names no PersonaGroup rests nothing, so its wrap seals nothing.
        if (!face.archiveFace) throw new Error("face-not-named: this seat's face names no PersonaGroup, so its Archive rests nowhere");
        // A FACE THE WRITER ROUTES NOT EXPORTS NOTHING: the export mints the stand's card, which no entry would keep.
        if (routesVeilArchive && !routesVeilArchive(face.archiveFace)) throw new Error("face-archive-unrouted: this shore rests no Archive for this face, so a wrap could not open again");
        const archive = await exportVeil(keyhive, face.archiveFace);
        await write(archive, face.archiveFace);
      },
      group: face.groupId && fleetRoot ? { groupId: face.groupId, scope: fleetRoot } : null,
      bags: face.bags,
      // A face's seat reads every standing through the dyad's guard: with no reader composed each ask
      // throws by name, so the seat wraps for nobody and performs no key act. It never reads the absence
      // as `clear`.
      ...(fleetRoot ? {
        standingOf: async (member: string) => requireDyadReader(face.dyad(), "the content-key seat")(fleetRoot, bareId(member)),
        ownEdgeShadowed: async () => (await requireDyadReader(face.dyad(), "the content-key seat")(fleetRoot, face.atomKey())) === "aside",
      } : {}),
      // THE VESSEL'S OWN FOLD OF THIS FACE: a shore that injects `countedRaises` names them; else the face's last reading.
      countedRaises: countedRaises && fleetRoot ? () => countedRaises(fleetRoot) : () => entry.counted,
      unansweredRaises: () => entry.unanswered,
      ...(freshBase ? { freshBase } : {}),
      // THE SEAT'S STANDING READS THE VESSEL'S CHAIN OF THIS FACE, as its last reading carried it: before any session of
      // the face asked, no writer stands. A seat roll names no session, so it takes no signer and stays owed by name; a
      // session's own act signs through the door its verb reads (`faces.session`).
      // A REALM WORKING LAYER'S BAG reads the realm's writer book (realm-rest): any face the roster seats as a writer stands,
      // and a revoked writer stands for the versions before its removal (u2). Every other bag reads the face's own chain.
      session: { signer: () => null, standing: faceStanding({ own: () => entry.chain, bags: face.bags, realmWriters: (bagId) => realmBook.writers(bagId), realmMark: () => realmBook.mark() }) },
      // THE REST SEALS FOR THE ROSTER (cabal-realm#/the-working-layer): a realm working layer's bag wraps for every hive its
      // realm seats now, and founds only under the realm owner's seat; a wrap's operations reach each lit sibling's hive here.
      ...(face.archiveFace ? { realm: realmRestPort({
        provider: () => keyhive, ledger: async () => (await workingLayerLedgerOf(ctx)).doc(), face: face.archiveFace,
        // THE OWNER'S HANDLE, read off the lit faces: the face whose own derived realm this bag rests in, so the wait names a runnable line.
        ownerHandle: (realmId, slug) => {
          const lit = [{ group: daemonAuth.personaGroupId ?? null, handleIndex: daemonAuth.handleIndex }, ...litSiblingFaces().map((f) => ({ group: f.group as string | null, handleIndex: f.handleIndex as number | undefined }))];
          return lit.find((f) => f.group !== null && privateCabalRealmId(f.group, slug) === realmId)?.handleIndex ?? null;
        },
      }) } : {}),
      handOn: (served, wrapper) => handRealmOpsOn(keyhive, served, wrapper),
      // A report names a result, a founding's opaque locator and a key version: no key, and no bag's name.
      report: (o) => console.log(`[daemon] content-key roll: ${o.result}${o.founding ? ` founding ${o.founding.slice(0, 12)}…` : ""}${o.keyVersion ? ` → version ${o.keyVersion.slice(0, 12)}…` : ""} (${o.raises.length} raise(s))`),
    });
  };
  /** A lit sibling's own seat, in its own entry; its identity's dispose closes the entry whole. */
  const standSiblingSeat = (ctx: IslandContext, key: string, face: JoinedFaceAuth, keyhive: KeyhiveProvider): void => {
    if (!sealedStore || faces.lit(key)?.seat) return;
    // THE CLEANUP REGISTERS BEFORE THE SEAT STANDS (standSiblingEntry): a seat that throws leaves with its identity.
    standSiblingEntry(faces, key, keyhive, (entry) => seatOfFace(ctx, keyhive, entry, {
      groupId: face.personaGroupId, fleetRoot: face.deviceEdge.personaRootDid, atomKey: () => face.atom.key,
      bags: () => face.registerBags, dyad: () => dyadReading, archiveFace: face.personaGroupId,
    }));
  };
  // THE HOLDER AND ITS DOOR STAND BEFORE ANY READ OF A SEALED DOCUMENT (the working-layer-first rule, red 3): the face's
  // catalog rests sealed, and the vessel opens its chunks only through this door, so a boot that read the catalog
  // before its holder stood would wait on itself. The door says when it stands (`docstore:answering`), and the vessel's
  // asks cross only then.
  const standHolder = (ctx: IslandContext, keyhive: KeyhiveProvider): void => {
    // ── THE CONTENT-KEY HOLDER STANDS HERE, beside the face identity ──────────
    // One subscription: its roll takes this island's seat rolls (kapae#/keys). A wrap rests the wrapping
    // identity's Archive through the SAME door as the floor above, and only where the archive opens: a locked
    // vessel rests nothing, so it wraps nothing.
    if (sealedStore) {
      const fleetRoot = daemonAuth.deviceEdge?.personaRootDid;
      mountedFace.seat = seatOfFace(ctx, keyhive, mountedFace, {
        groupId: daemonAuth.personaGroupId ?? null, fleetRoot: fleetRoot ?? null, atomKey: () => faceAtom().key,
        bags: () => daemonAuth.registerBags, dyad: () => dyadReading, archiveFace: daemonAuth.personaGroupId ?? null,
      });
      // THE HOLDER LEAVES WITH ITS IDENTITY: a disposed provider opens no lockbox, so the seat unsubscribes
      // and overwrites every key in the same breath.
      const seat = mountedFace.seat;
      keyhive.whenDisposed(() => { seat.lock(); if (mountedFace.seat === seat) mountedFace.seat = null; });
      holderCtx = ctx;
      // EACH HAT ITS OWN HOLDER: a sibling lit before the holder stood seats its own now.
      for (const [key, face] of litSiblings) {
        const lit = providers.get(key);
        if (lit) standSiblingSeat(ctx, key, face, lit.provider);
      }
    }
    // THE DOCUMENT STORE'S DOOR (sealed-store#/owed): the vessel's Repo seals each save here under the session that
    // booked its change, through the ask the vessel's book holds for it, and opens each value for hydration. The
    // answers ride the port alone and carry addresses and bodies, never a key; no outcome rests in the daemon wiki.
    stopDocStoreDoor?.();
    stopDocStoreDoor = docStoreDoor ? answerDocStoreAsks(docStoreDoor, faces.docStoreHolder()) : null;
  };
  const standCustodyOnce = (ctx: IslandContext): Promise<WorkingStand> => (async () => {
      // THE BINDING GATE'S OWN LEASE READ — the same fold, done once here (boot only re-runs the gate at
      // boot, so a single read at this moment is exactly as fresh as the gate itself). An UNAVAILABLE frontier
      // threads no epoch, and the gate refuses a persona-bound boot on it.
      const bindingGateLease = await readLeaseEpoch(ctx.vesselState);
      if (bindingGateLease.kind === "unavailable" && daemonAuth.personaGroupId) {
        console.log(`[daemon] Binding Gate lease read: current lease frontier unavailable (${bindingGateLease.why})`);
      }
      let booted: Awaited<ReturnType<typeof bootDaemonKeyhive>>;
      try {
        // THE HOLDER STANDS AFTER THIS STEP: a sealed document the vessel asks for meanwhile waits `holder-locked` on it.
        booted = await bootWait("island-keyhive", "the daemon island's keyhive boot (the archive restore, the cap event replay and the Binding Gate); the sealed store's holder stands after it", bootDaemonKeyhive({
          ...(daemonAuth.atom ? { atomSeed: meshHexToBytes(daemonAuth.atom.seed) } : {}),
          eventStore:            secretEvents(ctx, daemonAuth.personaGroupId!),
          ...(daemonAuth.atom ? { faceVerifyingKey: daemonAuth.atom.key } : {}),
          // The face pins ride CONDITIONALLY — the gate runs in full or grants no persona caps at all.
          ...(daemonAuth.personaGroupId   ? { personaGroupId:   daemonAuth.personaGroupId }   : {}),
          ...(daemonAuth.faceAnchor ? { faceAnchor: daemonAuth.faceAnchor } : {}),
          ...(daemonAuth.meshCabalDocIdHex      ? { meshCabalDocIdHex:      daemonAuth.meshCabalDocIdHex }      : {}),
          registerBags:          daemonAuth.atom ? daemonAuth.registerBags.filter(isVesselGround) : daemonAuth.registerBags,
          ledger:                daemonBagDocLedger(ctx.composite, daemonAuth.personaGroupId),
          ...(daemonAuth.signerDid  ? { signerDid:  daemonAuth.signerDid }  : {}),
          ...(daemonAuth.personaKel ? { personaKel: daemonAuth.personaKel } : {}),
          ...(daemonAuth.deviceEdge ? { deviceEdge: daemonAuth.deviceEdge } : {}),
          ...(bindingGateLease.kind === "epoch" ? { expectedEpoch: bindingGateLease.n } : {}),
          // THE DYAD'S SHADOW over this vessel's own device edge, asked of the vessel's own fold of its fleet board.
          ...(daemonAuth.deviceEdge
            ? { dyad: await requireDyadReader(dyadReading, "the Binding Gate")(daemonAuth.deviceEdge.personaRootDid, daemonAuth.deviceEdge.deviceVerifyingKey) } : {}),
          ...(daemonAuth.atom && daemonAuth.personaGroupId ? await (async () => {
            const archive = await readVeilAtRest(daemonAuth.atom!.seed, daemonAuth.personaGroupId!, typeof daemonAuth.handleIndex === "number" ? `h${daemonAuth.handleIndex}` : "worn");
            return archive ? { veilArchiveBytes: archive } : {};
          })() : {}),
          ...(sealedStore?.chunks ? { chunkRest: sealedStore.chunks } : {}),
          ...(typeof daemonAuth.handleIndex === "number" ? { handle: daemonAuth.handleIndex } : {}),
        }));
      } catch (error) {
        const cause = error instanceof Error ? error.message : String(error);
        // A persona-bound boot that does not complete refuses the face, whichever step refused it.
        if (daemonAuth.deviceEdge && daemonAuth.personaGroupId) {
          ctx.post({ type: "gate:refused", cause });
          refuseGate(new Error(cause));
        }
        throw error;
      }
      const { keyhive } = booted;
      if (daemonAuth.deviceEdge && daemonAuth.personaGroupId) {
        ctx.post({ type: "gate:clear", edgeDigest: deviceEdgeDigest(daemonAuth.deviceEdge), personaRoot: daemonAuth.deviceEdge.personaRootDid });
        gateCleared = true;
        clearGate();
      }
      kh = keyhive;
      keyhive.onMembership(() => seatWatch?.moved());
      standHolder(ctx, keyhive);
      if (daemonAuth.atom) mintedByHex = daemonAuth.atom.key;
      if (daemonAuth.atom) {
        faceLedger = null;
        if (daemonAuth.personaGroupId) {
          try {
            // The face's plane as this island mounts it, else the catalog's entry for it. The entry rests in the face's own
            // catalog, sealed, which opens only through this island's holder and its door, both standing above
            // (sealed-store#/owed, T2), so the vessel's open meets a listening door and the boot never waits on itself.
            const planeBag = personaBagIdFor(daemonAuth.personaGroupId);
            const mounted = ctx.composite.hasBag(planeBag) ? ctx.composite.storeForBag(planeBag) : null;
            if (!mounted && !ctx.catalogUrl) throw new Error("catalog unavailable");
            const store = mounted ?? await bootWait("island-face-plane", "the face's plane document, found through the face's own sealed catalog", homeStoreOf(makeCatalogAccessor(ctx.repo, ctx.catalogUrl!, ctx.faceCatalogUrl), planeBag));
            if (!store) throw new Error("face plane absent");
            await bootWait("island-plane-records", "the face plane's visible records", () => store.listVisible(), (titles) => `${titles.length} record(s)`);
            faceLedger = planeBagDocLedger(store);
          } catch (cause) {
            console.warn(`[daemon] face bag document plane unavailable (${(cause as Error)?.message ?? String(cause)}); registering face bags without durable bindings`);
          }
        }
        const faceBags = daemonAuth.registerBags.filter(facesOwnBag);
        await bootWait("island-face-bags", "the face bags' registration on the island's keyhive", namingThePrekey(daemonAuth.atom.key, async () => {
          if (faceLedger) await registerBagsDurably({ provider: keyhive, bags: faceBags, ledger: faceLedger, ...faceGroupOf() });
          else for (const bag of faceBags) await keyhive.registerBag(bag);
        }, daemonAuth.handleIndex), () => `${faceBags.length} bag(s)`);
      }
      // ── M3 — THE ARCHIVE FLOOR, THROUGH THE ONE DOOR ──────────────────────────────────────────
      // The face archive carries the atom's prekeys and capability state. The write door reads
      // custody standing before export; a shut face writes nothing. A failed write surfaces below.
      const floor = await bootWait("island-archive-floor", "the face archive's export after its card, and its rest through the custody door", persistArchiveFloor({
        archiveOpens: daemonAuth.archiveOpens,
        writers: archiveWriters,
        // EACH ARCHIVE NAMES ITS FACE: the mounted hive's own PersonaGroup names the entry, so the vessel never picks one.
        face: daemonAuth.personaGroupId ?? null,
        // EACH STAND'S CARD MINTS BEFORE ITS ARCHIVE LEAVES. Every later ask in this boot (a binding's
        // a face-join or a crossing) presents that same card, so the Archive that
        // lands here holds the secret behind every prekey this boot presents.
        exportVeilArchive: () => exportVeil(keyhive, daemonAuth.personaGroupId ?? null),
      }));
      return { keyhive, floor };
  })();

  // THE FACE'S SEAT STANDS OVER THE COMPOSITION, right behind custody: its grant take, its fleet watch and its group document read
  // the keyhive, the catalog, the secret home and the Repo, and no engine, so its verdict lands before the daemon's TW5 boot. Every
  // binding a face composition answers waits on this verdict (`seatReading`); the face's intent door, which reads the engine,
  // stands at ea over the same seat. Null where the composition stands no seat (the floor, or a face without its lineage).
  type SeatStand = {
    readonly group: string; readonly edge: NonNullable<typeof daemonAuth.deviceEdge>; readonly veil: KeyhiveProvider;
    readonly catalog: ReturnType<typeof makeCatalogAccessor>;
    /** Hears each daemon-layer change after the seat's own wakes (ea's door retries its attach here). */
    readonly onDaemonChange: (hear: () => void) => void;
  };
  const seatStands = new WeakMap<object, Promise<SeatStand | null>>();
  const standSeat = (ctx: IslandContext): Promise<SeatStand | null> => {
    const standing = seatStands.get(ctx);
    if (standing) return standing;
    const fresh = standSeatOnce(ctx);
    seatStands.set(ctx, fresh);
    return fresh;
  };
  const standSeatOnce = async (ctx: IslandContext): Promise<SeatStand | null> => {
    await standCustody(ctx);
    // Grant arrivals and founder-proof wakes drive the joinee's single serialized seat act.
    if (!(daemonAuth.personaGroupId && daemonAuth.deviceEdge && daemonAuth.personaKel && kh && ctx.catalogUrl)) return null;
    const group = daemonAuth.personaGroupId;
    const edge = daemonAuth.deviceEdge;
    const veil = kh;
    const catalog = makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl);
    faceSeat = makeFaceSeat({
      group, selfVerifyingKey: edge.deviceVerifyingKey, personaRootDid: edge.personaRootDid,
      personaKel: daemonAuth.personaKel,
      knowsAgent: (agent) => veil.knowsAgent(agent),
      // ── leaf-fleet: THE CARRIED GRANT, read before the plane (`seatGrantsReader`, carried-seat). A leaf with no road to the
      // face's hearth never holds the persona plane; a grant a person carried to it by file rests in this vessel's own
      // secret home, and the seat judges it by the same verifier as a synced one. ──
      grants: seatGrantsReader({ carried: ctx.secretStore, plane: () => homeStoreOf(catalog, personaBagIdFor(group)), group, deviceKey: edge.deviceVerifyingKey }),
      // The founder's standing, off this vessel's own fold of the face's fleet board: no reader composed reads nothing as clear.
      founderStanding: async (key) => requireDyadReader(dyadReading, "the grant founder")(edge.personaRootDid, key),
      verify: verifyFaceGrantRecord,
      ingest: async (record, admit) => { await absorbCapEvents(veil, secretEvents(ctx, daemonAuth.personaGroupId!), record.capEvents.map(base64ToBytes), { admit }); },
      // THE LIFT WAITS ON THE WORKING LAYER'S ATTACH (an event): the seat's verdict stands over the composition, before the
      // engine boots, and the lift moves floor records under the face only once the marker attached the layer they land in.
      lift: async () => {
        await attachOf(ctx).stood;
        // The seat landed, so every wiki bound at the floor binds under the face once its entries stand.
        const lifted = await slotDocsOf(ctx).liftFloor({ landed: () => seatWatch?.moved() });
        if (lifted.moved.length + lifted.finished.length > 0)
          console.log(`[daemon] the seat landed: ${lifted.moved.length} floor record(s) moved under the face, ${lifted.finished.length} floor document(s) burned`);
        // THE LIFT NAMES WHAT IT MOVED AND WHAT IT LEFT, so a count that reads short shows which record stayed at the floor.
        if (lifted.moved.length > 0) console.log(`[daemon] face lift moved: ${lifted.moved.join(" · ")}`);
        if ((lifted.kept?.length ?? 0) > 0) console.log(`[daemon] face lift kept at the floor: ${lifted.kept!.map((k) => `${k.slug}: ${k.titles.join(", ")}`).join(" · ")}`);
        // One wake per skipped document, on what it waits for: a document peers have not delivered wakes on its arrival (`whenReady`); a
        // document whose flush storage never confirmed wakes when a flush of it rests. A ready document's arrival would resolve at once.
        const arrivals = lifted.skippedDocs.map(({ url, waits }) => ctx.repo.find<LarDoc>(url as never).then((handle) =>
          waits === "arrival" ? (handle as { whenReady?: () => Promise<unknown> }).whenReady?.() : ctx.repo.flush([handle.documentId])));
        // A floor document that still stands may take a word from an island not yet moved: that word wakes the pass that carries it.
        return { skipped: lifted.skipped.length, arrivals, lateWords: lifted.waiting.map((wait) => lateWords(ctx.repo as unknown as LiftRepo, wait)) };
      },
      log: (message) => console.log(`[daemon] ${message}`),
    });
    const seat = faceSeat;
    let stopped = false;
    // THE SEAT'S LIVE WAKE: the island's OWN replica of the face's fleet board, on both shores. The browser island folds
    // that replica itself; the node island asks the vessel's ring, whose replica the island's syncs from, so a move the
    // island sees has already turned the ring's reading dark and the ring's door refolds before it answers. The board
    // opens by its deterministic id, materialized blank where none arrived yet, so an absent board never fails the
    // attach: the founding's acts merge into it on arrival and wake the seat. Attach wakes once, so a lift that landed
    // while the watch was opening is read. An open that still fails retries on the next daemon-layer change (below).
    const fleetWatch = watchFaceSeatFleet({
      open: async () => {
        const handle = await materializeSharedLarDoc(ctx.repo, fleetEdgeBoardDocUrl(edge.personaRootDid), "board:edge-kapae");
        return { on: (event, listener) => handle.on(event, listener), off: (event, listener) => handle.off(event, listener) };
      },
      wake: () => { seat.daemonChanged("fleet-board"); seat.wake(); },
      log: (message) => console.log(`[daemon] ${message}`),
    });
    // The group document's arrival gates its listener without holding the boot: the catalog's own change brings a URL it
    // learns after boot, a daemon-layer change retries a rejected open, and the attach lands exactly once.
    const groupDoc = makeGroupDocListener({
      group, selfVerifyingKey: edge.deviceVerifyingKey,
      urlOf: () => catalog.urlOf(personaBagIdFor(group)),
      open: async (url): Promise<GroupDocHandle> => {
        const handle = await ctx.repo.findWithProgress<LarDoc>(url as AutomergeUrl).whenReady();
        return { on: (e, l) => handle.on(e, l as never), off: (e, l) => handle.off(e, l as never), titles: () => Object.keys(handle.doc()?.tiddlers ?? {}) };
      },
      subscribeCatalog: async (onChange) => {
        const handle = await catalog.handle();
        handle.on("change", onChange);
        return () => handle.off("change", onChange);
      },
      wake: () => seat.wake(),
      log: (message) => console.log(`[daemon] ${message}`),
    });
    const hearers: Array<() => void> = [];
    const stopLease = ctx.composite.subscribe((change) => {
      if (stopped || change.bag !== DAEMON_BAG_ID) return;
      seat.daemonChanged(change.title);
      void fleetWatch.attach();
      if (!groupDoc.attached()) void groupDoc.attempt();
      for (const hear of hearers) hear();
    });
    veil.whenDisposed(() => { stopped = true; stopLease(); fleetWatch.stop(); groupDoc.stop(); });
    void fleetWatch.attach();
    void groupDoc.attempt();
    await bootWait("island-seat", "the face seat's verdict, and the lift of its floor documents", seat.run());
    return { group, edge, veil, catalog, onDaemonChange: (hear) => { hearers.push(hear); } };
  };

  const options: DaemonBehaviorOptions = {
    ...daemonExtra, // the vessel-injected telemetry capture SINK flows through (idempotent cap → live)
    faceIntents: !!daemonAuth.personaGroupId,
    // WHO A VERB PRESENTS AS. The vessel's presence channel (the 0600 rendezvous) carries a session, and a session
    // wears the face this island mounts (session model): authority comes from the channel, never from the unsigned
    // `requestedBy` claim. With a face lit, a local verb that names this place presents as the mounted face's atom;
    // at the floor the place presents as itself and reaches floor acts only. A claim naming any other DID stays that
    // DID, so the verifier judges it as the stranger it is, and a synced summons never borrows the local channel.
    presenterOf: (invocation, local) => presenterFor({ invocation, local, auth: { ...daemonAuth, holds: (group) => [...providers.values()].some((face) => face.group === group), atomOf: (group) => [...providers.entries()].find(([, face]) => face.group === group)?.[0] ?? null } }),
    // Sovereign-worker data-plane: register the read-only reactors in-worker over the
    // IslandContext composite (verify-then-delegate gate inherited); the residency
    // ACTION reactors register alongside them below.
    wireWorkerVerbs: (registry, ctx: IslandContext, cross) => {
      intentRegistry = registry;
      registerIntentView?.();
      const kahuReach = kahuReachOf(ctx);
      // `where` reaches every registered bag across both oracle planes by ACCESS
      // (access≠load) — the daemon queries all bags, mounts none. resolve stays
      // cascade-scoped.
      registry.register("where",      makeWhereReactor(ctx.composite, {
        repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: ctx.faceCatalogUrl ?? null, floorUrl: ctx.floorUrl,
        slotDocUrl: async (slug, kind, opts) => (await slotDocsOf(ctx).slotDoc(slug, kind, opts))?.url ?? null,
        systemCanonUrl: realmCanonUrlOf(ctx),
      }, async (args, vctx) => {
        const title = args["tiddler"];
        if (typeof title !== "string") return args;
        const folded = await foldedDoorArgs({ tw5: ctx.tw5, ...(realmLabels === undefined ? {} : { realmLabels }) }, "where", { title }, vctx);
        return { ...args, tiddler: String(folded["title"] ?? title) };
      }));
      registry.register("resolve",    makeResolveReactor(ctx.composite));
      registry.register("canon-layer", makeCanonLayerReactor(ctx.composite));
      // THE DAEMON FOLLOWS ITS FLOOR ENTRY TOO (floor-design §4, §14 Q2): the house's floor moved, so this island mounts it,
      // adoption reads each moved title, and every named wiki engine it composed re-reads its floor on the same event
      // (`floorSwapped`). A floor that moved its code mounts at the next boot; the vessel keeps the herm's restand proposal.
      ctx.floorFollow?.((floor, why) => { console.warn(`[floor] the daemon keeps its floor; ${floor.slice(0, 12)}… waits for the next boot: ${why}`); });
      registry.register("unbound-docs", async () => ({ verb: "unbound-docs", unbound: await unboundMints(ctx.composite) }));
      // Residency ACTION verbs (ADD/COPY/MOVE/CLEAR/DROP/LOAD) — verify-then-delegate
      // gated, the `lares lar:///carriage.*` front door. The daemon reaches a deep target bag by
      // ACCESS (ephemeral mount, released after — no standing system-bag mount; the
      // edit/action split, wiki-layer-ontology#write-law).
      // A new bag is born WITH its cap: register its Keyhive Document + hand the
      // operator's PersonaGroup the reach below, in the same act as the mint (the
      // resolveOrMintBinding sequence). Shared by CREATE and wiki init — a mint
      // that only writes a catalog entry leaves the bag cap-denied until restart.
      // `kh` binds late — booted before dispatch.
      // THE REACH this vessel hands its OWN face over every bag it mints.
      //
      // The string stays keyhive's, because the wire speaks keyhive's vocabulary; the NAME says what the grant
      // does here. Keyhive's `admin` names one precise power — "the ability to revoke any members of a group,
      // not just those that they have causal seniority over" — never the web2 administrator its spelling
      // suggests, and never a tier of person. A face that mints a bag may seat and unseat within it; that is
      // the whole of what crosses.
      //
      // The mint and the join's re-grant read this ONE name, so a re-grant can never hand the group more than
      // the mint did — the two cannot drift into a silent promotion, because nothing stands for them to drift
      // apart FROM.
      const FACE_SEATS_AND_UNSEATS = "admin" as const;
      const registerBagCap = async (bagUrl: string): Promise<void> => {
        if (!kh) throw new VerbRefusal("waking-floor", "lightAFace before minting a bag");
        // bagUrl = the lar: bag URL — the key registerBag/delegate/verify all share,
        // the same string boot-registration registers (never the automerge doc url).
        if (faceDoor() && await kh!.knowsAgent(daemonAuth.personaGroupId!)) await faceDoor()!.mint(bagUrl, FACE_SEATS_AND_UNSEATS);
        else await kh.registerBag(bagUrl);
      };
      // THE CONTENT VERBS NEED A FACE. Every ACTION verb mints or writes under the face's reach, and REPACK
      // registers beside them; a floor holds no face, so each refuses by naming the lift
      // BEFORE the cap check, the mint or any registry write. The set derives from the mesh table, never a list.
      if (daemonAuth.personaGroupId) {
        const reach: NonNullable<Parameters<typeof registerActionReactors>[1]["reach"]> = {
          repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: ctx.faceCatalogUrl ?? null, floorUrl: ctx.floorUrl,
          slotDocUrl: async (slug, kind, opts) => (await slotDocsOf(ctx).slotDoc(slug, kind, opts))?.url ?? null,
          systemCanonUrl: realmCanonUrlOf(ctx),
        };
        // The daemon island's engine as its deserializer registry, read lazily through its live $tw at action time: every
        // reactor below stands beside it, and LOAD and INGEST parse each carrier inside it.
        const tw5 = makeTw5Deserializer(ctx.tw5);
        // THE FRESHER-CANON READ: the working copies that shadow a canon record fresher than the one they forked from
        // (`override-bases.ts`), reached by the same access the action verbs reach a deep bag by. It reads alone.
        registry.register("fresher-canon", makeFresherCanonReactor({ composite: ctx.composite, reach, tw5 }), { summary: "Read the working copies of one wiki that shadow a canon record fresher than the one each forked from; nothing writes.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
        registry.register("override-bases", makeOverrideBasesReactor({ composite: ctx.composite, reach, tw5 }), { summary: "Read the override base each working copy of one layer names, by title, so an export carries it; nothing writes.", surfaces: [VERB_SURFACE.cli] });
        registerActionReactors(registry, {
          composite: ctx.composite,
          ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
          reach,
          registerBag: registerBagCap,
          tw5,
          // Resolve a carrier body a LOAD/INGEST verb rode BY REFERENCE (never inline) —
          // the fs-less worker pulls it from the corpus CAS by content-address.
          ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
          // The crossing gate's tier reader — node's disk, injected here so the gate can price direction.
          ...(bagTier ? { bagTier } : {}),
          ...(kahuReach ? { kahuReach } : {}),
          // THE LIT SET: a face-named INGEST lands in THAT face's own document, the owner read off the vessel state.
          faceTarget: litFaceTargetOf(ctx),
          // A wave's render warnings ride the wiki-alert rail into the operator's pinned VM.
          alert: makeIngestAlertRail(ctx.composite, ctx.post),
        });
        // THE OFFERING DOOR (offering#/the-canon-offer): a face offers working records toward house canon on the Nexus's offer
        // table, and the steward carries what it keeps into canon by the checkout. The same three reactors stand on node and
        // browser; the Nexus reads off the shore's cabal board, and the signer derives the lit face's offer key at that Nexus from
        // its atom seed (the offer names no PersonaGroup and no atom key).
        registerCanonOfferVerbs(registry, {
          composite: ctx.composite, reach, tw5,
          ...(kahuReach ? { kahuReach } : {}),
          nexus: async () => { try { return (await kahuCabal?.(ctx)?.())?.nexus ?? null; } catch { return null; } },
          board: async (nexus) => {
            const handle = await materializeSharedLarDoc(ctx.repo, canonOfferDocUrl(nexus), "board:canon-offer");
            return { doc: () => handle.doc(), change: (fn) => { handle.change(fn); } };
          },
          signer: () => { try { faceAtom(); const seed = daemonAuth.atom!.seed; return (nexus) => nexusOfferSigner(meshHexToBytes(seed), nexus); } catch { return null; } },
        }, VERB_SURFACE);
      } else {
        for (const v of [...ACTION_VERBS, "REPACK", ...CANON_OFFER_VERBS]) registry.register(v, lightAFace(v));
      }
      // draft needs no catalog — register it regardless of slot.
      registry.register("draft", makeDraftReactor({ composite: ctx.composite, tw5: ctx.tw5, ...(kahuReach ? { kahuReach } : {}) }));

      // THE FAMILY READS AND THE BAG REACH — the options every content door shares: the anchor rides the daemon's own
      // $tw.wiki; a named recipe or bag reaches its store by access (access≠load).
      // A PERSONAL SLOT A PUT MINTS takes the face's cap on its bag in the same act (a wiki this session never mounted holds
      // none yet), so the write gate that follows reads the face's own hand on the layer that takes the write.
      const personalCap = async (slug: string): Promise<void> => {
        const bag = wikiSlotUri(slug, "personal");
        if (slug === DAEMON_WIKI_SLUG || !kh || kh.docIdOfBag(bag) !== null) return;
        if (faceDoor() && daemonAuth.personaGroupId && await kh.knowsAgent(daemonAuth.personaGroupId)) await faceDoor()!.mint(bag, "admin");
        else await kh.registerBag(bag);
      };
      const memeOpts = { ...memeVerbOptions(ctx, async (slug, kind, opts) => {
        const url = (await slotDocsOf(ctx).slotDoc(slug, kind, opts))?.url ?? null;
        // A read after a restart asks the same cap: the face's hand on its own personal bag stands again from its ledger record.
        if (url && kind === "personal") await personalCap(slug);
        return url;
      }, realmCanonUrlOf(ctx)), writeSlot: (slug: string) => slotDocsOf(ctx).writeSlot(slug), ...(kahuReach ? { kahuReach } : {}) };
      // EACH HAT REACHED BY NAME: each verb runs as the face whose session placed it, the mount over its own wiki, a lit
      // sibling on its own lane (its daemon canon, its own document, sealed by its own chain); every answer names the face.
      const lanePorts: FaceLanePorts = {
        // With no face mounted the place itself acts here, under what its own key reaches.
        mountedKey: () => daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey,
        mountedOrdinal: () => (typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null),
        lit: (key) => { const face = litSiblings.get(key); return face && typeof face.handleIndex === "number" ? { handleIndex: face.handleIndex } : null; },
        waking: (face) => (typeof face === "number" ? wakingByHandle(face) : lighting.get(face)),
        target: async (face, bag) => {
          const resolved = await litFaceTargetOf(ctx)(face, bag);
          return resolved ? { store: resolved.store, owner: resolved.owner } : null;
        },
      };
      // A LIT FACE RECEIVES VISITS: a read naming another lit face as its `target` answers from that face's cross-face view,
      // keeping the worn face, under the target's own standing read (a read alone: no admin ask passes); a write naming another
      // face refuses, and a private bag refuses first (`crossFaceReactor`).
      const faceKeyOf = (face: number): string | null => {
        if (typeof daemonAuth.handleIndex === "number" && face === daemonAuth.handleIndex) return daemonAuth.atom?.key ?? null;
        for (const [key, lit] of litSiblings) if (lit.handleIndex === face) return key;
        return null;
      };
      const crossPorts: CrossFacePorts = {
        ...lanePorts,
        // The mount, or a sibling lit here until it drops; whether its answer may leave, the vessel's face actor decides.
        stands: (face) => faceKeyOf(face) !== null,
        view: (face) => crossFaceViewsOf(ctx).of(face),
        wikiView: visitedWikiOf(ctx),
        readAs: (face) => async (access, bagUrl) => {
          await wakingByHandle(face);
          const key = faceKeyOf(face);
          if (access !== "read") return { ok: false, reason: `cross-face-read: a visit to ${faceWho(face)} reads alone, and takes no ${access}` };
          if (key === null || !intentVerifier) return { ok: false, reason: `face-not-open: ${faceWho(face)} stands shut on this island` };
          const proof = await intentVerifier.verify({ presenter: key, bagUrl, access, channel: "local" });
          // A LIT SIBLING'S WORKING LAYER OF ITS OWN CABAL (`ownCabalMapped`): the sibling's hive here stands from its seed and holds no mapping of the
          // bag its own mount founded, so its cap reads `bag not registered`, a fact about this island's reading. The lock is the gate
          // (the-lock-is-the-gate): the face stands lit and open, and the seat read above already named the realm the vessel's map holds.
          return !proof.ok && proof.kind === "bag-not-registered" && isWorkingLayerBag(bagUrl) && face !== daemonAuth.handleIndex ? { ok: true } : proof;
        },
      };
      // The view's own options: its engine and composition, and the floor's public snapshots; no reach beyond the view.
      const visitOpts = (view: Pick<FaceEngine, "tw5" | "composite">) => ({ tw5: view.tw5, composite: view.composite, ...(memeOpts.floorCanon ? { floorCanon: memeOpts.floorCanon } : {}) });
      const visited = (verb: string, routed: VerbReactor, make: (opts: ReturnType<typeof visitOpts>) => VerbReactor, fold?: CrossFacePorts["fold"]): VerbReactor =>
        crossFaceReactor(verb, routed, (view) => make(visitOpts(view)), fold === undefined ? crossPorts : { ...crossPorts, fold });
      const lane = (verb: string, make: (opts: MemeVerbOptions) => VerbReactor): VerbReactor =>
        visited(verb, faceLaneReactor(verb, make(memeOpts), (faceLane) => make({ ...memeOpts, faceLane }), lanePorts), make);
      // ONE DOOR READS AND WRITES: every surface reads a meme through `tiddler-get` with `meme: true`, and a family lands, patches
      // and leaves through `tiddler-put` and `tiddler-delete`.
      registry.register("meme-list", lane("meme-list", makeMemeListReactor), { summary: "List every meme root a seat holds with its canonical hash; `tree` nests the slot tree.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });

      // THE TIDDLER DOOR (wiki-surface-scout #/a-lean, lane 1): every TiddlyWiki act over one record or the wiki's engine,
      // answered by this island's own `$tw` on the anchor (`recipe: "default"`, the worn face's daemon wiki). The same
      // options the meme verbs read: the caller's cap decides reach, the Kahu predicate and the write cap gate each write,
      // and a write lands through the live wiki so the cascade routes it to the working layer. No action string rides here.
      // EACH HAT REACHED BY NAME: each engine verb answers in the daemon wiki of the face whose session placed it, this island's own for the
      // mounted face and the hat's own island for a lit sibling; every answer names the face.
      // EVERY WIKI ITS ENGINE: the mounted face's `recipe: <slug>` answers in that wiki's own island (`homed`), or in an engine here.
      // A WHOLE READ takes a pointer's bytes from the corpus CAS by CID alone (tiddler-get), so the engine verbs carry the shore.
      const casOpts = ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {};
      const callerOf = (vctx: { readonly presenter?: string }): number | null => callingFace(vctx)?.handleIndex ?? null;
      // The faces lit now are read at each call, since a face may light, shut or rename while this island stands.
      const faceRealmsNow = faceRealms === undefined ? null : (() => {
        const litNow = (): FaceOrdinal[] => [
          ...(typeof daemonAuth.handleIndex === "number" ? [{ handleIndex: daemonAuth.handleIndex, relation: daemonAuth.faceRelation ?? null, ...(daemonAuth.atom ? { keyId: hearthName(daemonAuth.atom.key) } : {}) }] : []),
          ...[...litSiblings].flatMap(([key, f]) => typeof f.handleIndex === "number" ? [{ handleIndex: f.handleIndex, relation: f.faceRelation ?? null, keyId: hearthName(key) }] : []),
        ];
        const read = (vctx: { readonly presenter?: string }) => {
          const caller = callerOf(vctx);
          const lit = litNow();
          const me = caller === null ? null : lit.find((f) => f.handleIndex === caller) ?? null;
          return faceRealms({ caller: me, others: me === null ? [] : lit.filter((f) => f !== me) });
        };
        return { faceRealms: (vctx: { readonly presenter?: string }) => read(vctx).own, visits: (vctx: { readonly presenter?: string }) => { const { own: _own, ...visits } = read(vctx); return visits; } };
      })();
      // WHAT ONE ASK MAY DO IN ONE WIKI (`wiki-grant`): what this island's own verifier answers the same asker, bag by bag, and nothing wider.
      // A named wiki's island lays the worn face's layers, so a sibling draws no grant there. Its OWN daemon wiki stands in its own
      // island (`hat`), and that hat alone draws the grant that opens it.
      grantOf = async (slug, vctx, hat) => {
        if (hat !== undefined) {
          const relation = litByKeyId(hat)?.faceRelation ?? null;
          return grantOn(groundOfRecipe({ wikiSlug: DAEMON_WIKI_SLUG, ...(relation !== null ? { canonBag: daemonFaceCanonBag(relation) } : {}) }), vctx, hat);
        }
        const record = await memeOpts.recipeOf?.(slug) ?? null;
        if (record === null) throw new VerbRefusal("wiki-unreached", `wiki-unreached: ${vctx.invocation.action}: no recipe names the wiki "${slug}", so no grant opens it`);
        return grantOn(groundOfRecipe(recipeFromRecord(record, slug)), vctx);
      };
      const grantOn = async (ground: WikiGround, vctx: WikiGrantAsk, hat?: string): Promise<WikiGrant> => {
        const slug = ground.wiki;
        const asks = bareKey(vctx.presenter ?? ""), mounted = daemonAuth.atom ? bareKey(daemonAuth.atom.key) : null;
        await lighting.get(asks);
        const sibling = litSiblings.get(asks);
        if (hat !== undefined && (sibling === undefined || hearthName(asks) !== hat)) throw new VerbRefusal("face-not-open", `face-not-open: ${vctx.invocation.action}: ${hatWikiId(hat)} opens to that face alone, lit on this island; nothing ran`);
        // THE HERM STANDS UNDER EVERY HAT: whichever lit face asks reads there which act a word names, and what a search across every
        // wiki finds there, by its own keys alone.
        const readsWord = sibling !== undefined && hat === undefined && isPlaceWiki(slug) && (vctx.invocation.action === "wiki-carriers" || vctx.invocation.action === "wiki-visited");
        if (sibling && hat === undefined && !readsWord) throw new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: ${vctx.invocation.action}: the wiki "${slug}" stands under the worn face, and another face asks; wear that face first`);
        const key = `0x${daemonAuth.placeVerifyingKey}`;
        const worn = hat !== undefined ? sibling!.personaGroupId : mounted !== null && asks === mounted && daemonAuth.personaGroupId;
        const own = faceRealmsNow?.faceRealms(vctx), labels = realmLabels?.();
        return wikiGrantOf({
          ground, ...(hat === undefined ? {} : { hat }),
          // Beneath a worn face the place answers by its own key; with none the asker's own answers stand alone.
          place: { key, cap: worn ? makeCapVerify(intentVerifier ?? undefined, key, vctx.local === true) : vctx.cap },
          ...(worn ? { face: {
            group: worn, under: ctx.repo ? repoReach(ctx.repo, asks) : null, locked: !providers.has(asks), presenter: vctx.presenter!, cap: vctx.cap,
            ...(kahuReach ? { kahuReach } : {}), ...(vctx.worn ? { worn: vctx.worn } : {}),
          } } : {}),
          ...(vctx.asker ? { asker: vctx.asker } : {}), ...(own ? { faceRealms: own } : {}), ...(labels ? { realmLabels: labels } : {}),
        });
      };
      // WHAT A PAGE ON THIS WIKI SEES: the bags of this island's own recipe, asked as the face it wears, or as the place with none.
      shownTo = async () => {
        const presenter = `0x${daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey}`;
        const grant = await grantOn(groundOfRecipe(ctx.recipe), { presenter, cap: makeCapVerify(intentVerifier ?? undefined, presenter, true), local: true, invocation: { action: "port-open" } });
        const under = grant.face?.under ?? null, repo = ctx.repo;
        return { bags: pageBagsOf(grant), writes: pageWritesOf(grant), face: grant.face?.group ?? null, stands: () => under === null || (!!repo && repoReach(repo, daemonAuth.atom!.key) === under) };
      };
      /**
       * ONE ASK VISITS EVERY WIKI: the census each ask takes (`reachedWikis`), and the standing road into each wiki: the worn face's own
       * engines, a lit sibling's own engine where that sibling asks, and the visit road for every other lit face's wiki.
       */
      const directory = async (vctx: VerbContext): Promise<WikiDirectory<VisitedEngine>> => {
        const caller = callerOf(vctx), worn = typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null;
        const held = new Map<number, KeyhiveProvider | null>();
        for (const [key, entry] of litSiblings) if (typeof entry.handleIndex === "number") held.set(entry.handleIndex, providers.get(key)?.provider ?? null);
        const ledger = (await workingLayerLedgerOf(ctx)).doc();
        const realms = realmLabels?.();
        // An engine one ask opens reads alone, so it holds no road to leave a thing for another face.
        const { wikis: _wikis, directory: _directory, leave: _leave, ...ownOpts } = engineOpts;
        return reachedWikis<VisitedEngine>({
          caller, worn, siblings: [...held.keys()],
          names: { faces: faceRealmsNow?.faceRealms(vctx), visits: faceRealmsNow?.visits(vctx) },
          recipes: async () => {
            const planes = { catalog: ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null, floor: ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null };
            const slugs = new Set<string>();
            for (const plane of RECIPE_PLANES) for (const slug of recipeSlugsOf((await planes[plane]?.handle().catch(() => null))?.doc()?.tiddlers, plane)) slugs.add(slug);
            const out = new Map<string, Readonly<Record<string, unknown>>>();
            for (const slug of slugs) { const recipe = await effectiveRecipeOf(slug, planes); if (recipe !== null) out.set(slug, recipe.record.tiddler); }
            return out;
          },
          bound: async () => ledgerWorkingLayers(ledger).map((layer) => layer.slug),
          seated: async (face, slug) => {
            const hive = face === worn ? kh ?? null : held.get(face!) ?? null;
            return hive !== null && (await seatedWorkingLayers(hive, ledger, slug)).length > 0;
          },
          realmOf: (slug) => realms?.find((label) => label.slug === slug)?.owner ?? null,
          stands: (face) => face === null || crossPorts.stands(face),
          open: async (face, slug, visited) => {
            const at = { space: slug ?? "default", ...(visited !== undefined ? { visited } : {}) };
            const cap = visited === undefined || face === null ? vctx.cap : crossPorts.readAs(face);
            if (slug !== null && (face === worn || isPlaceWiki(slug))) {
              // THE WIKI'S OWN ISLAND ANSWERS, off the one engine that stands for it; where no such island runs, this one opens it.
              const home = await atHome(slug);
              if (home !== null) return { ask: async (asked) => await cross!({ verb: "wiki-visited", args: { ...asked, recipe: home }, slug: home }, vctx) as Record<string, unknown>, ...at };
              const engine = await engineOpts.wikis.of(slug, { write: false });
              return engine && { opts: { ...ownOpts, tw5: engine.tw5, composite: engine.composite, wiki: { slug, gate: engine.gate } }, cap, ...at };
            }
            if (visited === undefined && slug === null && face === worn) return { opts: ownOpts, cap, ...at };
            // A visit reads shared layers alone, so a hat's own daemon wiki answers one through the same view every other face reads.
            const view = slug === null ? await crossPorts.view(face!) : await crossPorts.wikiView!(face!, slug);
            return view && { opts: visitOpts(view), cap: visited === undefined ? cap : crossPorts.readAs(face!), ...at };
          },
        });
      };
      const doorOpts = { ...memeOpts, ...casOpts, ...(faceRealmsNow ?? {}), leave: leaveOver(ctx), ...(realmLabels === undefined ? {} : { realmLabels }), directory };
      /**
       * A WIKI RUNS IN ONE ENGINE, ITS OWN ISLAND'S, and every verb asked of it here crosses to it, under the worn face or the place
       * alone. The daemon wiki and the catalog answer in this island, and so does a visit.
       */
      const atHome = async (slug: unknown): Promise<string | null> => {
        if (daemonAuth?.wikisAtHome !== true || cross === undefined || typeof slug !== "string") return null;
        const wiki = slug.trim();
        if (wiki === "" || wiki === "default" || AWAY_FROM_HOME.has(wiki)) return null;
        return await memeOpts.recipeOf?.(wiki) ? wiki : null;
      };
      /** Whether a wiki's own island holds the bag a call names: its slots, and its canon where neither the house nor a realm carries it. */
      const mounts = async (slug: string, bag: string): Promise<boolean> =>
        wikiSlotKindOf(slug, bag) !== null || (bag === wikiBagUri(slug) && !isHouseCanonBag(bag) && !await memeOpts.realmReadable?.(bag));
      const homed = (verb: string, here: VerbReactor, byStore: VerbReactor): VerbReactor => async (args, vctx) => {
        // The course rests in the daemon wiki, whatever wiki its caller names.
        const slug = asksAVisit(args) || verb === "course-leave" ? null : await atHome(args["recipe"]);
        if (slug === null) return here(args, vctx);
        const { bag } = readContainer(args, verb);
        // Any other bag's record reads, lands and leaves by its own store, and no engine of the wiki stands for it.
        return bag !== null && !await mounts(slug, bagUriOf(bag)) ? byStore(args, vctx) : cross!({ verb, args, slug, mints: grantedWake(verb, args) === "open", asked: await askedAtDoor(doorOpts, args, vctx) }, vctx);
      };
      const packOf = keepPacks();
      const carriers = async (name: string, vctx: VerbContext): Promise<CallReader | null> => {
        const slug = await atHome(name);
        return slug === null ? null : packOf(slug, async (wiki, as) =>
          await cross!({ verb: "wiki-carriers", args: { recipe: wiki, ...(as === undefined ? {} : { as }) }, slug: wiki }, vctx) as { pack?: CallPack });
      };
      const engineOpts = { ...doorOpts, wikis: { ...namedWikiEnginesOf(ctx, memeOpts), carriers, get: (args: Record<string, unknown>, vctx: VerbContext) => homeGet(args, vctx) } };
      const { libraryWritable: _shut, ...storeOpts } = { ...doorOpts, bagsAlone: true as const };
      const homeGet = homed("tiddler-get", makeTiddlerGetReactor(engineOpts), makeTiddlerGetReactor(storeOpts));
      const enginePorts: FaceEnginePorts = {
        ...lanePorts,
        mounts: (face, bag) => {
          const relation = litFaces().find((f) => f.handleIndex === face)?.relation ?? null;
          return wikiSlotKindOf(DAEMON_WIKI_SLUG, bag) !== null || (relation !== null && bag === daemonFaceCanonBag(relation));
        },
        // A hat mints no layer here: its own wear made them (`hatLayersOf`).
        run: async (face, verb, args, vctx) => {
          if (cross === undefined) throw new VerbRefusal("face-not-open", `face-not-open: ${verb}: this island holds no road to the wiki of ${faceWho(face)}; nothing ran.`);
          await wakingByHandle(face);
          const key = faceKeyOf(face);
          if (key === null) throw new VerbRefusal("face-not-open", `face-not-open: ${verb}: ${faceWho(face)} stands shut on this island; nothing ran.`);
          return cross({ verb, args, slug: DAEMON_WIKI_SLUG, hat: hearthName(key), asked: await askedAtDoor(doorOpts, args, vctx) }, vctx);
        },
        view: (face) => crossPorts.view(face),
      };
      const engineVerb = (verb: string, make: (opts: TiddlerVerbOptions) => VerbReactor): VerbReactor =>
        visited(verb, faceEngineReactor(verb, homed(verb, make(engineOpts), make(storeOpts)), (view) => make({ ...visitOpts(view), directory }), enginePorts,
          (faceLane) => make({ ...memeOpts, ...casOpts, faceLane })), make, (args, vctx, named) => foldedDoorArgs(engineOpts, named, args, vctx));
      // A projection's meme names its wiki in its own address, folded as every record door folds a title; a bag beside it picks one layer there.
      const canonGet = canonFromTheHerm(engineVerb("tiddler-get", makeTiddlerGetReactor));
      const projects = drawnInTheHerm(visited("meme-project", makeMemeProjectReactor(memeOpts), makeMemeProjectReactor), canonGet, "uri");
      registry.register("meme-project", async (args, vctx) => {
        const { uri, bag, ...rest } = args;
        if (typeof uri !== "string") return projects(args, vctx);
        const { title, ...folded } = await foldedDoorArgs(engineOpts, "meme-project", { ...rest, title: uri }, vctx);
        return projects({ ...folded, uri: title, ...(bag === undefined ? {} : { bag }) }, vctx);
      }, { summary: "Project a meme root to a target — md · html · tid · json — as { uri, to, text, contentType, meta? }; the anchor renders every target in-VM, a recipe or bag target projects md. The carrier itself reads through tiddler-get (meme: true, aperture: arc).", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("wiki-filter", engineVerb("wiki-filter", makeWikiFilterReactor), { summary: "Run a TiddlyWiki filter in the wiki's own engine (`recipe: default` the daemon wiki, `recipe: <slug>` any wiki this face reaches); answers a bounded page of titles (or entries with named fields), `total`, and a `next` cursor to hand back as `after`. `[all[wikis]] :visit[search[boat]]` asks every wiki the lit faces reach and answers each record under its own address, with `visited` naming how many answered, which failed and which faces stand locked. A malformed filter refuses `filter-malformed`.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("filter-watch", engineVerb("filter-watch", makeFilterWatchReactor), { summary: "Watch a TiddlyWiki filter over the caller's reader view (`lar:///engine.filter.watches`): the watch stands as a tiddler (`$:/state/lares/watch/<id>`, listed by `[prefix[$:/state/lares/watch/]]`) the wiki's own change event moves, its digest the answering titles plus each record's hash. One call holds: it answers `changed` when the digest moves (at once where `asOf` reads stale), `ended` where `until` answers, `removed` where the watch left, `unchanged` when `hold` (ms) runs out; hand the answer's `id` and `asOf` back to continue. `unask` drops the watch `id` names; a dropped line or a cancel drops it too (`watch-withdrawn`).", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("tiddler-get", canonGet, { summary: "Read one tiddler or one meme on a gradient: every answer leads with a `<<~ has …>>` line and echoes its `aperture` and `next`. The record lens (default) answers the fields, `hash` (a writer's base) and `textHash`, whole within one page and its card past it; `meme: true` recomposes the root and its slots into one sealed carrier, whole within a page, its has-stack past it, `aperture: arc` paged on slot boundaries (`after` the cursor). `aperture` names pulse · beat · measure (the card) · arc · theme (the whole), or 0..20 (any other word refuses); `fields` names a subset; `slot` reads one slot.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("wiki-render", renderByAddress(engineOpts, drawnInTheHerm(engineVerb("wiki-render", makeWikiRenderReactor), canonGet)), { summary: "Wikify a title or a wikitext span through the wiki's own engine (the daemon wiki or any wiki this face reaches) to `text` or `html`, under a byte cap with a `next` cursor.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("wiki-parse", drawnInTheHerm(engineVerb("wiki-parse", makeWikiParseReactor), canonGet), { summary: "Parse a title or a wikitext span in the wiki's own engine (`wiki.parseText(type, text).tree`) and answer the trees a render walks, cut by `aperture` (lar:///engine.wiki.parses): pulse the node types · beat the nodes with attributes · measure the widget tree · arc the transclusion edges · theme the whole. Read reach rides as wiki-render's; a parse fires no action.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("wiki-render-out-prepare", engineVerb("wiki-render-out-prepare", makeWikiRenderOutReactor), { summary: "Prepare native render bytes under the reader and output grant; node custody publishes them.", surfaces: [] });
      registry.register("wiki-action", engineVerb("wiki-action", makeWikiActionReactor), { summary: "Run one named action from the admitted table in the wiki's own engine (`recipe` names the wiki, `name` the entry, `expected` and `resulting` the checked values; no caller action text). It reads the floor shadow unoverridden, runs it on an isolated view against the one target the entry may change, and lands that change through the ordinary gated put; the answer leads with its `<<~ has …>>` line and carries the receipt and `change`. A stale `expected` answers `conflict` and writes nothing; an unknown name or parameter, an overridden shadow, a withheld target or a denied write refuses by name.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // A CARRIER BRINGS ITS OWN ACT (comms-ux-enacts landing 13): `call` on an address whose skin line names `acts/<title>` runs that
      // action tiddler live in the wiki's own engine under the caller's face; its answer carries the receipts of the records it moved (receipts where an act or a votum moves a record; the CRDT remembers every hand).
      registry.register("carrier-act", engineVerb("carrier-act", makeCarrierActReactor), { summary: "Run a carrier's own act (the `acts/<title>` action tiddler its skin line names) live in the wiki's own engine under the caller's face: the bound params ride as variables, its answer carries the receipt of each record it moved (receipts where an act or a votum moves a record; the CRDT remembers every hand), a writing message (`tm-rename-tiddler`, `tm-relink-tiddler`) runs through the rename door, and `dry` previews the writes over a capture view, landing nothing.", surfaces: [] });
      registry.register("ewer-pour", engineVerb("ewer-pour", makeEwerPourReactor), { summary: "Hear one stream in the wiki's own engine (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): the ewer's act (`$:/lares/ewer/pour`) compares the pins to their marks at `$:/state/lares/ewer/<key>`, moves them and answers `heard` (what moved, or null) and `pending`; `count: true` counts and moves nothing.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("tiddler-put", engineVerb("tiddler-put", makeTiddlerPutReactor), { summary: "Patch one tiddler: set fields, unset fields, add and remove tags, and move the text only where named (`text` whole); `base` = the hash last read (stale answers `conflict`), `create` lands only where no tiddler stands. `recipe` lands in that wiki's working layer through its engine; `bag` lands in that one bag through its store. A meme family's text (a root's carrier, a slot `<root>#/<slot>`, a `cut` of named slots) lands through the three-way gate and reseals: a slot the text omits stays (`kept`), and a partial base guards a slot within the span it read.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("tiddler-delete", engineVerb("tiddler-delete", makeTiddlerDeleteReactor), { summary: "Remove one tiddler by the family law: with no `mode` a delete deletes plainly (each record leaves its own layer, no tombstone; `mode: plain` in the answer) and retracts a kāpae that hides nothing; a meme root or slot answers its `consequence` and `decision: refused` (`tiddler-delete-in-a-family`) unless `family: true` names the family act, which lands every member as one change; where a lower layer holds the title too, no mode refuses `delete-mode-needed` and the caller names one: `kapae` tombstones in a writable layer and shadows the records beneath, `reveal` retracts the topmost record so the one beneath surfaces; each act names `holds` and `shadowed` or `reveals`; `base` = the hash last read. A slot (`<root>#/<slot>`) leaves by the explicit cut of its parent's text (`mode: cut`), and the answer names what the cut tombstoned; `bag` removes a record, or with `family: true` a family, from that one bag through its store.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("tiddler-rename", engineVerb("tiddler-rename", makeTiddlerRenameReactor), { summary: "Rename one tiddler (or a meme root, its slots following) over TiddlyWiki's own relink: every reference the engine's relinkers rewrite (core: tags and list fields; text links only where a relink plugin mounts) follows to `to`, and the old title stays as a forwarder (a pointer tiddler whose `forward-to` names the new title and whose text transcludes it). The move lands in the working layer alone: a record resting elsewhere refuses `rename-source-layer`, referrers outside it refuse `rename-referrers-unreachable` (a count, never titles), a standing target refuses `rename-target-stands`, a slot refuses `slot-without-root`, a `lar:` title another layer holds takes a hand alone, a `$:/` title on either side refuses `rename-system-title`; an answer names only records the face reads and counts the rest (`withheld`); `base` = the hash last read.", surfaces: [VERB_SURFACE.cli] });
      registry.register("course-leave", engineVerb("course-leave", makeCourseLeaveReactor), { summary: "Cut one course item out of state/course by the bold title its words lead with (`title`), in one change under the course's base guard; a founding om calls it once the shrine its `intent=` seeds stands, so the item leaves the course as it becomes a spirit's work (rulings/om-founds-with-intent). A title no item carries answers `absent` and moves nothing; `dry` previews the item.", surfaces: [] });
      registry.register("wiki-status", statusByAddress(engineOpts, engineVerb("wiki-status", makeWikiStatusReactor)), { summary: "Name each layer the wiki composes (the daemon wiki, or any wiki this face reaches) and whether the session's face reads and writes it; `working` names the layer a write lands in.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // THE ORACLE CONSULT (`lar:///library.oracle.speaks`, carrier at lar:///library.oracle.speaks): one
      // consult of the library shelf `by` names (e-jing by default), an ACT that lands as a record of the ask and the throw under `casts/` through the meme door's own gate, in the engine of the face whose
      // session placed it; its slots read from canon (api/pono/oracle-record#/record). The coins draw through the platform's entropy
      // door, or a person types six; the caller names the time.
      // THE CALENDAR ON THE ISLAND'S OWN TABLE: a `ddate` votum pays through the intent door's declared effect here, as any face;
      // it reads no clock (the caller names the day) and writes nothing. The CLI's own `ddate` stays on the vessel's table.
      if (!registry.has("ddate")) registry.register("ddate", ddateVerb, {
        summary: "Read the Discordian date through the house's own calendar for an intent votum: `format` (ddate(1) codes, its `%.` draw barred from a votum) and a date (`day`, `month`, `year`), or `today` ({year, month, day}); reads no clock and writes nothing. The CLI's own `lares ddate` rides the vessel's table.",
        surfaces: [],
      });
      registry.register("oracle-cast", engineVerb("oracle-cast", makeOracleCastReactor), { summary: "Consult an oracle from its library shelf at a named fork (`lar:///library.oracle.speaks`): `by` names the shelf (`library/oracles/<kind>/`, default `e-jing`) whose index declares its method (e-jing and doa: the I Ching by three coins a line), and an unknown kind or an unrun method refuses by name (`oracle-shelf-unknown`, `oracle-method-unrun`); the cast lands once as an OODA-HA meme under `lar:///ha.ka.ba/lares/oracle/casts/` whose slots read from the carrier the caller's stack seats (its #/record, which calls api/pono/oracle-record#/record): `ground` (context pointers) and `uncertain` (the gathered uncertainty) fill #/ground and #/question, the throw fills #/figure, and every reading with its credit fills #/readings. `at` (the time; the verb reads no clock) required; `asking` names the query, and the same asking answers the standing cast (`replayed`) with the uncertainty it kept. `coins`, `fresh`, `seed` and a seat's own `nonce` ride a person's hand: a seat that sends one reads `asks`. The loop reads from the stack, the baked pack the floor; where neither answers loop entries the cast refuses `oracle-record-unread`. Answers {has, band, intent, replayed, decision, created, title, carrier, cast, text, readings, asOf, uncertain, ground, slots, next, note}. A blind throw to collide uncertainty with: the throw stands, the reading stays open.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // THE MSG DOOR (`lar:///engine.msg.lands`, comms-ux-enacts landings 14 and 15): one entry lands in its stream through the put
      // law, in the engine of the face whose session placed it; `mu=?0` reads the stream's inbox, `mu=00` withdraws an unanswered entry.
      registry.register("msg", engineVerb("msg", makeMsgReactor), { summary: "Land one entry in a stream (`stream` names it, its Spirit's pet): a root record at `lar:///ha.ka.ba/memory/stream/<pet>` founds on the first msg, and each entry lands at `<root>-<h8>-<slug>` (h8 the birth hash, never recomputed) with fields `stream`, `bearing` (the ha.ka.ba bearing the writer takes), `prev` (the stream's one head; two heads refuse `stream-forked`), `re` (entries it answers or braids), `to` (a Spirit by its pet, or a repository's branch; none lands a thought on the caller's own stream), `about` (a title at its hash), `note` (one line, 72 characters or fewer) and the writer's set panel (`mode`, `mood`, `mu` from `carry`, `stance`, `aperture`, `drift-ward`). `read: \"inbox\"` answers the entries addressed to the stream that no entry of it names in `re`; `retract: true` withdraws the caller's own unanswered entry (`title`, else the stream's head). Every write rides `tiddler-put`; `dry` walks the landing and lands nothing. Reached through `call` (`lares msg`, the seat's `msg`).", surfaces: [] });
      // THE ONE CALL (comms-ux-enacts landing 4): each core verb and the consult register by address, and the `call` verb resolves a
      // verb word, a skin spelling or an address through the live stack's routes, binds the params against the live `#/takes`,
      // and runs the registered verb under the caller's own context; every answer names the carrier that shaped it.
      // THE FORGE'S CARETAKER LAWS (`lar:///forge.law.ash-list`): read-only over the shard records, reached through `call`.
      registry.register("forge-ash-list", engineVerb("forge-ash-list", makeForgeAshListReactor), { summary: "Name the tool shards that tend no seam and that no runner reaches (`lar:///forge.law.ash-list`): reads the shard records of `recipe`, answers {recipe, shards, ash, total, next, asOf, blind} a page of 32 at a time (`after` the cursor). Candidates, never a burn list; writes nothing; no shard record refuses `forge-shards-absent`. Reached through `call`.", surfaces: [] });
      for (const [address, seat] of Object.entries({ ...TIDDLER_CALL_SEATS, ...ORACLE_CALL_SEATS, ...MSG_CALL_SEATS, ...FORGE_CALL_SEATS })) registry.answer(address, seat);
      registry.register("call", makeCallReactor(registry, tiddlerCallSource(engineOpts)), { summary: "One call shape: `verb` names a verb word (`get`, `put`, `delete`, `rename`), any skin spelling or an affordance address, and `params` its named params; `sigil` may stand for both, a whole call sigil (``<<~ lares get=`Room 4`>>``) read by the engine's own macro-call parser (a malformed one refuses `sigil-malformed`). The carriers read over the reader view of the recipe the params name (`recipe`, else `default`): the verb resolves through the routes that stack's carriers spell, the params bind against the carrier's live `#/takes` (defaults filled, the container defaulting through `#/takes/container`; an unknown param refuses `param-unknown` naming the nearest), and the registered verb answers under the caller's own context; a carrier whose door the host runs answers `handler/host` with its bound params, and an address no reactor answers refuses `affordance-unhandled`. Every cure renders as a call sigil, runnable as written. Every answer's has line names `carrier/ bag/ base/`.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });

      // switcher-state — the daemon UX widget's IN path: main pushes the live
      // activation state and this writes the LOCAL, volatile $:/temp/lares/switcher
      // tiddler so the projected switcher re-renders (reactive, never a poll).
      registry.register("switcher-state", makeSwitcherStateReactor(ctx.tw5));
      registry.register("promote-state", makePromoteStateReactor(ctx.tw5));
      // A PROMOTION OR A BRAKE MOVED A WIKI'S CODE: its engine here closes, and the next ask composes over the set that stands.
      registry.register("wiki-engine-drop", async (args) => {
        await namedWikiEngines?.drop(String(args["wiki"]));
        await dropVisitedWikis((held) => held.slug === args["wiki"]);
        return { ok: true };
      });

      // persona-state — the daemon persona surface's IN path: main (which holds the IDB
      // persona vault) pushes the live multitude-view and this writes the LOCAL, volatile
      // $:/temp/lares/personas tiddler so the projected surface re-renders. The tiddler
      // carries the PRIVATE pet-names — it stays in the temp slot, syncing to no bag. A
      // headless node daemon registers this verb but never receives a push (browser-only).
      registry.register("persona-state", makePersonaStateReactor(ctx.tw5));
      // hand-state — the glass's hand acts (rulings/2026-12-10-hand-acts-at-terminal-or-glass): the vessel pushes where one act
      // stands (asking, running, landed, refused, declined) and this writes its volatile $:/temp/lares/hand/<act> alert.
      registry.register("hand-state", makeHandStateReactor(ctx.tw5));

      // The FOLLOW-GRAPH verbs — the SOURCE OF TRUTH over the sovereign circles doc. "Adding to a circle IS
      // the follow"; circle-add/circle-remove write circles.memberDids, circle-list reads it back. The daemon
      // reaches this face's `circles-<tag>` by ACCESS off the catalog registry — access≠load, write-
      // then-sync. The circles doc rides the PRIVATE tier: the self-slot FLEET-syncs it same-operator (so a follow
      // lands on ALL the operator's own devices) and the DeterministicFederationGate NEVER volunteers it to a
      // cross-operator (the circles doc sits outside its federatable set). A follow writes ONLY the circles doc — no board shore
      // is reachable here, the never-federates wall made structural. `ctx.tw5` lets a mutation/list re-render
      // the daemon follow surface (a browser paints it; a headless node daemon rests the temp tiddler).
      if (ctx.floorUrl) {
        // The registry a FACE's planes answer to — the persona, circles, identities, sessions and intents planes all share one
        // tag and one home. Built once so the two verb families below cannot drift onto different planes.
        const facePlane = ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null;
        // THE FOLLOW GRAPH BELONGS TO THE FACE THAT IS WORN, AND A FACE'S PLANES ARE USER BAGS.
        //
        // `circles-<tag>` names this PersonaGroup's own circles, derived off the same tag as its persona
        // plane, so a vessel holding a multitude reads the circles of the face it stands in and never
        // another's. The tag comes from the plane id itself — the name is the index — so nothing here holds
        // a second copy to drift from.
        //
        // It resolves from the catalog registry, beside the persona plane it shares a tag with: the oracle plane names the SYSTEM
        // bags, the universal floor every vessel carries, and a person's relations are not universal. Which
        // registry a face's planes answer to reads as an OWNERSHIP question rather than a measured one — the
        // pair matches wherever both halves are written, so evidence alone never settled it (canon:
        // wiki-layer-ontology, ruled by the operator).
        const resolveCirclesStore = async () => {
          const face = personaSiblingBagIds(personaBagIdFor(faceGroup()));
          if (!face) throw new Error("circle-verb: this vessel's PersonaGroup plane names no face");
          if (!facePlane) throw new Error("circle-verb: this island carries no catalog plane — a user bag has no registry to resolve from");
          const store = await facePlane.storeOf(face.circles);
          if (!store) throw new Error(`circle-verb: ${face.circles} unresolved — the catalog registry names no such plane for the face this vessel wears`);
          return store;
        };
        // THIS device's own did (M5′): `cold-boot-ceremony` mints a fresh genesis follow's dot as
        // `<did>.0` off this SAME `vesselVerifyingKey` — injecting it here as the replica id keeps every
        // circle-verb dot this device mints disjoint from every OTHER device of the same operator by
        // construction, matching the dot a device's own genesis follow already carries.
        const circleReactors = daemonAuth.personaGroupId && daemonAuth.atom ? makeCircleReactors({
          resolveStore: resolveCirclesStore,
          tw5: ctx.tw5,
          replica: didFromVerifyingKey(faceAtom().key),
        }) : null;

        // A FACE'S OWN NAMES ANSWER NO VERB. The private pet-name and the declared Handle ride the persona plane, and
        // the vessel's main thread writes them there from its custody door, only onto a plane whose rest seals (the
        // node package's `sealed-acts`, entries `selves.read` and `selves.carry`). A verb's outcome rests in the daemon's document in the clear and the
        // digest of its arguments rests in a receipt, so this island registers no verb that takes or answers a
        // pet-name or a declared Handle.
        // A FACELESS PLACE OFFERS NO FACE VERBS.
        //
        // A founding stands a PLACE first — carrying, serving the public shelf — and lights a FACE after. In
        // that window `faceGroup()` names nothing, so the follow verbs register only where they can act; absent
        // a face each answers with the act that lights one.
        if (circleReactors) {
          // THE FOLLOW-GRAPH RIDES THE FACE, so it registers on the same fact the persona verbs do.
          // Founding writes the circles doc in the same breath as the PersonaGroup plane and its sentinel — a
          // PLACE bootstrap carries the daemon bag alone — and the boot refuses a partial set outright, so the
          // two stand or fall together. Registering the follow verbs on a faceless floor would answer a
          // human "circles-<tag> unresolved: the oracle registry names no such plane" — a true sentence
          // that reads as a broken registry, when the honest answer is that no face has been lit yet.
          registry.register("circle-add",    circleReactors.add);
          registry.register("circle-remove", circleReactors.remove);
          registry.register("circle-list",   circleReactors.list);
        } else {
          // Leaving these unregistered answers a caller "no handler registered for circle-list" — true,
          // and it hands a human nothing to act on. Every verb that needs a face answers with the lift.
          registry.register("circle-add",     lightAFace("circle-add"));
          registry.register("circle-remove",  lightAFace("circle-remove"));
          registry.register("circle-list",    lightAFace("circle-list"));
        }

        // The CABAL-REALM verbs over the vessel's fixed-title state, where the per-writer lease slots rest. `realm-feed` rolls the
        // presenter's own leaf slot, its writer bound through the face→leaf bond — the offering a realm lives by; `realm-clock` reads every slot back and reports
        // who feeds and how deep, VERDICT-FREE (what spread counts as capture stays the operator's
        // calibration, and mechanizing it here would recreate the root a realm exists without).
        // The slots rest in the vessel's fixed-title state — the island's state store holds it on every platform.
        const resolveDaemonStore = async () => {
          const store = stateLayerOf(ctx.vesselState);
          if (!store) throw new Error("cabal-realm-verb: secret-home-unavailable — the vessel opened no secret home, so this island holds no lease slots");
          return store;
        };
        const realmReactors = makeCabalRealmReactors({ resolveStore: resolveDaemonStore });
        registry.register("realm-feed",  realmReactors.feed);
        registry.register("realm-clock", realmReactors.clock);

        // `face-join` — the CAPABILITY half of joining this operator's own face, run where the booted
        // provider already lives. A device-admit confers STANDING (a signed edge the joinee pins); keyhive
        // still knows no such member, so the joinee reaches the plaintext planes and decrypts nothing sealed.
        // A joinee summons here with its ContactCard + the edge that licenses it, and leaves holding the
        // group key. The human confers standing once, by hand; the machine completes the capability.
        //
        // The gate reads THIS vessel's own edge for its two anchors: the root that signed us is the only root
        // whose edges seat anyone here, and the hearth we bind to is the hearth a joinee must bind to.
        //
        // FRESHNESS TAKES THE LEASE, NEVER THE CLOCK ALONE. The PersonaGroup's per-writer slots fold by
        // max-register — monotone, read locally, no shared now — and a grant bound below that reads stale.
        // Rolling those slots re-admits the WHOLE fleet (the epoch leases, it never revokes one device;
        // a single device leaves by `revokeSentinelMember`).
        // The capability half of a join is persona-scoped too — a hearth with no face seats nobody.
        if (daemonAuth.personaGroupId) {
          // `seat-duties` — THE KEY SIDE OF A REMOVAL, for the face this island wears (kapae#/keys). The vessel
          // folds its fleet's edge board and hands in the acts it counted; this island, where the group's keys
          // live, counts them again under the root its own edge pins, reads each seat, plans what the counted
          // raises owe, and answers through the VEIL (the identity that holds the group). It returns what it did
          // and the rolls the vessel keeps in its own ledger.
          // WHO MAY ASK. The verb recounts signed acts and mints key epochs, so it answers its own vessel's main
          // thread alone: the ask carries the vessel key's signature over this request id and these facts. A
          // wiki island's surface, a session island and a peer's summons hold no such key, whatever requester
          // they name. The check runs before any read of the facts.
          // `kahua-cap` — THE LŌKAHI CAP for the face this island wears: its group holds the kahua stage bag in Keyhive's
          // plane (minted through the face door, adopted on every later ask). It answers for the mounted face's own atom,
          // never a presenter the args name; the operator's grant over the lift itself reads on the stage (`kahua-stage`).
          registry.register("kahua-cap", async (args) => {
            const door = kh && faceDoor() && await kh.knowsAgent(daemonAuth.personaGroupId!) ? faceDoor() : null;
            return { verb: "kahua-cap", ...(await answerKahuaCap({ door, verify: (a) => kh!.verify(a), presenter: faceAtom().key, ensure: args["ensure"] === true })) };
          });
          registry.register("seat-duties", async (args, context) => {
            const unlicensed = seatDutiesAskRefusal({
              requestId: context.invocation.requestId, facts: args["facts"], ask: args["ask"], vesselVerifyingKey: faceAtom().key,
            });
            if (unlicensed) throw new Error(`[daemon] seat-duties: ${unlicensed}`);
            if (!kh) return { verb: "seat-duties", ran: false, reason: "no veil identity stands at the waking floor; light a face." };
            const ownEdge = daemonAuth.deviceEdge;
            if (!ownEdge) throw new Error("[daemon] seat-duties: this vessel carries no device edge of its own, so it names no fleet.");
            const facts = args["facts"] as FleetSeatFacts | undefined;
            if (!facts || typeof facts !== "object" || typeof facts.fleetRoot !== "string" || !Array.isArray(facts.acts) || !Array.isArray(facts.rolled)) {
              throw new Error("[daemon] seat-duties: no facts in args — carry {fleetRoot, acts, rolled}.");
            }
            const answered = await answerFleetSeatDuties({
              provider: kh, facts,
              wornFleetRoot: ownEdge.personaRootDid,
              groupId: faceGroup(),
              ownIdentifiers: [await kh.vesselIdentifierHex(), faceAtom().key],
              sink: announceSeatRoll,
              signReceipt: faceAtom().sign,
            });
            // A ROLL THE ANSWER LEFT OWED SETTLES UNDER THE SESSION THAT BOOKED THIS ASK, inside the act: a seat roll names no
            // signer, and under placement the verb's own outcome waits in the answer store, so no face-sealed save follows
            // to settle it. An ask no session booked settles nothing here, and the roll stays owed for the next session act.
            if (mountedFace.seat) {
              let signer: RecordSigner | null = null;
              try { signer = await sessionOf("seat-duties", context); } catch { signer = null; }
              if (signer) await mountedFace.seat.settle(signer).catch(() => undefined);
            }
            return { verb: "seat-duties", ran: true, ...answered };
          });
          faceJoinEffect = async (args, at) => {
            if (!kh) throw new Error("[daemon] face-join: keyhive unbooted");
            const ownEdge = daemonAuth.deviceEdge;
            if (!ownEdge) {
              throw new Error(
                "[daemon] face-join: this vessel carries no device edge of its own, so it can name no root to " +
                "verify a joinee against — stop the vessel and lift the place with `lares found hearth=true name='<label>'`.",
              );
            }
            const summons = args["summons"] as FaceJoinSummons | undefined;
            if (!summons || typeof summons !== "object") {
              throw new Error("[daemon] face-join: no summons in args — carry {contactCard, deviceEdge}.");
            }
            const operationStore = ctx.catalogUrl
              ? await homeStoreOf(makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl), personaBagIdFor(faceGroup()))
              : null;
            if (!operationStore) throw new Error("[daemon] face-join: the face's PersonaGroup plane is unresolved");
            // A HEARTH NEVER SEATS ITSELF.
            //
            // A summons rides the daemon doc, and the daemon doc fleet-syncs across the operator's own devices — so every
            // seated vessel sees it, and every one of them runs this verb over the SAME PersonaGroup under the
            // SAME root. The joinee's own island would pass its own gate (the edge it presents was signed by the
            // root its boot pins) and seat itself, while the hearth seats it too: two writers, one group, one
            // seat, racing to re-key. The joinee is exactly the vessel that must not answer, and it knows itself
            // by the key it just presented.
            if (summons.deviceEdge?.deviceVerifyingKey?.toLowerCase() === ownEdge.deviceVerifyingKey.toLowerCase()) {
              return {
                verb: "face-join", admitted: false, self: true,
                reason: "this vessel IS the joinee — a summons is answered by the hearth that holds the face, never by the device asking to join it.",
              };
            }
            // The lease read, off the island's own daemon layer: every slot under this group's prefix, folded
            // by max — the SAME read every admission door shares. An unavailable frontier seats nobody.
            const lease = await readLeaseEpoch(ctx.vesselState);
            if (lease.kind === "unavailable") {
              throw new Error(`[daemon] face-join: current lease frontier unavailable (${lease.why}) — no seat moves`);
            }

            // The veil seats the joinee and carries the face's grant events.
            const veil = kh;
            const joinProvider = {
              receiveContactCard: (bytes: Uint8Array) => veil.receiveContactCard(bytes),
              verifyGroupMembership:    (a: string, g: string) => veil.verifyGroupMembership(a, g),
              addGroupMember:           (a: string, g: string) => veil.addGroupMember(a, g),
              revokeGroupSeat:          (a: string, g: string) => veil.revokeGroupSeat(a, g),
              // The provider holding each bag re-seals its standing chunks for the new seat.
              reSealBag:                (bagUrl: string) => veil.reSealBag(bagUrl),
              eventsForPeer:            (peer: string) => veil.eventsForPeer(peer),
              contactCard:              () => veil.contactCard(),
            };
            // THE DYAD'S READING, asked of the vessel once for the device this summons names: the gate reads it
            // twice (before and after the card binds) and must read one answer.
            const joineeKey = typeof summons.deviceEdge?.deviceVerifyingKey === "string" ? summons.deviceEdge.deviceVerifyingKey : "";
            const joineeDyad = await requireDyadReader(dyadReading, "the join gate")(ownEdge.personaRootDid, joineeKey);
            // THE FOUNDER'S OWN STANDING, read apart from the joinee's: the grant this hearth signs carries its authority.
            const founderDyad = await requireDyadReader(dyadReading, "the grant founder")(ownEdge.personaRootDid, ownEdge.deviceVerifyingKey);
            if (!daemonAuth.personaKel) throw new Error("[daemon] face-join: founder persona-KEL proof unavailable — no seat moves");
            const founderKel = daemonAuth.personaKel;
            if (!facePlane) throw new Error("[daemon] face-join: the face's PersonaGroup plane is unresolved");
            // The plane rests as a private-synced home: the grant, its own writer, takes the home road (`homeOf`).
            const planeHandle = facePlane.homeOf ? await facePlane.homeOf(personaBagIdFor(faceGroup())) : await facePlane.find(personaBagIdFor(faceGroup()));
            if (!planeHandle) throw new Error("[daemon] face-join: the face's PersonaGroup plane is unresolved");
            // THE LATER GRANT LANDS AS A RECORD on the PersonaGroup plane — the doc the joinee already syncs by
            // membership — signed under this face's atom and carrying its root-signed edge, so the joinee's own kit
            // verifies it offline against the root it pinned and takes the seat by its own act. The outcome names the
            // record (`recordTitle`, `recordCid`, the plane's heads after the write) and never carries it: a caller that
            // must know what the join granted reads the record off the plane once its history holds those heads.
            return runFaceJoinOperation({
              provider: joinProvider, summons,
              ctx: {
                personaRootDid:         ownEdge.personaRootDid,
                hearthTrueName:         ownEdge.hearthTrueName,
                personaGroupId:         faceGroup(),
                leaseEpoch:             lease.n,
                dyad:                   () => joineeDyad,
                // Re-seal the standing chunks of registered bags for the new seat.
                reseal: daemonAuth.registerBags,
              },
              founderEdge: ownEdge, signGrant: faceAtom().sign, atomSeed: meshHexToBytes(daemonAuth.atom!.seed),
              founderProof: { personaKel: founderKel, dyad: (key) => key.toLowerCase() === ownEdge.deviceVerifyingKey.toLowerCase() ? founderDyad : "unknown" },
              operationStore,
              grantPlane: { store: new AutomergeDocStore(planeHandle, personaBagIdFor(faceGroup()), wearOf(ctx.repo)), heads: () => planeHandle.heads() },
              fence: { intentId: at.intentId, pinnedAtom: at.pinnedAtom, ownAtom: faceAtom().key },
            });
          };
        } else {
          registry.register("seat-duties", lightAFace("seat-duties"));
        }
      }

      // Disk-ward refusals (wiki-island projector → worker.event bridge) — audit
      // in the daemon bag + $:/tags/Alert into the operator's pinned VM.
      registry.register("ward-alert", makeWardAlertReactor(ctx.composite, ctx.post));

      // ── THE SEALED STORE'S VERBS (sealed-store#/the-store) ───────────────────────────────────────────────
      // The content-key holder lives in this island, so every act that needs a content key runs here. No verb
      // answers a key, a plaintext or a parcel: an outcome rests in the daemon wiki, so each answers addresses,
      // opaque ids and counts alone. A body arrives as a staged address (or inline text) and an opened body
      // lands in the cleartext-local tier, the same tier the wake reads. A parcel carries the key shore's
      // public operations, which name readers: it rests in this vessel's own outbox for the member lane, sealed
      // whole under the outbox key an unlock handed this island, under a random name (custody#/the-table, the outbox).
      const holderFor = (verb: string): ContentKeySeat => {
        if (!kh) throw new VerbRefusal("waking-floor", `[daemon] ${verb}: lightAFace before opening a face's content key`);
        if (!mountedFace.seat) throw new SealedStoreUnavailable(verb);
        return mountedFace.seat;
      };
      /** The memory import's signer: the import judges its own door whole (`signer-unavailable` first), so a reading
       *  that refuses hands it none rather than refusing ahead of that door. The face gate holds all the same. */
      const signerOrNone = async (verb: string, context: Parameters<typeof sessionOf>[1]): Promise<RecordSigner | null> => {
        try { return await sessionOf(verb, context); }
        catch (error) { if (error instanceof VerbRefusal && error.reason === "session-face-foreign") throw error; return null; }
      };
      const refusedBy = (verb: string, r: { readonly refusal: string; readonly cause?: string }): never => {
        throw new VerbRefusal(r.refusal, `[daemon] ${verb}: ${r.refusal}${r.cause ? ` (${r.cause})` : ""} — nothing sealed, nothing opened.`);
      };
      const bagOf = (verb: string, args: Record<string, unknown>): string => {
        const bag = args["bag"];
        if (typeof bag !== "string" || bag.length === 0) throw new Error(`[daemon] ${verb}: \`bag\` required — a private body seals under its own bag's content key.`);
        return bag;
      };
      registry.register("sealed-seal", async (args, context) => {
        const seat = holderFor("sealed-seal");
        const bag = bagOf("sealed-seal", args);
        // The session reads first: a place, foreign or absent session learns nothing of the cleartext-local tier.
        const signer = await sessionOf("sealed-seal", context);
        const cid = typeof args["cid"] === "string" ? args["cid"] : "";
        const text = typeof args["text"] === "string" ? args["text"] : "";
        const plaintext = cid ? await sealedStore!.staged.read(cid) : text ? utf8Bytes(text) : null;
        if (plaintext === null) throw new Error(cid ? `[daemon] sealed-seal: no staged body at ${cid} in the cleartext-local tier.` : "[daemon] sealed-seal: `cid` (a staged body) or `text` (an inline body) required.");
        const history = args["history"] === "shareable" || args["history"] === "closed" ? args["history"] : undefined;
        const sealed = await seat.seal({ bagId: bag, plaintext, signer, ...(history ? { founding: { history } } : {}) });
        if ("refusal" in sealed) return refusedBy("sealed-seal", sealed);
        return {
          verb: "sealed-seal", cid: sealed.body.cid, keyVersion: sealed.body.keyVersion, ref: sealed.body.ref, founding: sealed.founding, manifest: sealed.manifest,
          ...(sealed.founded ? { founded: true, unserved: sealed.founded.unserved.length } : {}), ...(sealed.joined ? { joined: sealed.joined.keyVersion } : {}),
        };
      }, { summary: "Seal one private body under its bag's content key; answers the sealed address, the key version and the body's digest.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("sealed-open", async (args, context) => {
        const seat = holderFor("sealed-open");
        await sessionOf("sealed-open", context);
        const opened = await seat.holder.openBlob({ bagId: bagOf("sealed-open", args), ref: typeof args["ref"] === "string" ? args["ref"] : "" });
        if ("refusal" in opened) return refusedBy("sealed-open", opened);
        // The body lands in the cleartext-local tier; the outcome names its address and its length alone.
        return { verb: "sealed-open", cid: await sealedStore!.staged.write(opened.plaintext), bytes: opened.plaintext.length, keyVersion: opened.keyVersion };
      }, { summary: "Open one private body by the digest its pointer names, into the cleartext-local tier.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // THE VESSEL'S DOOR TO THE SEALED VALUES (one owner: the island's rest grant holds the `cad/` tier, and the vessel reads it
      // only here). A sealed value carries ciphertext alone, under an address a relay recomputes holding no key, so these two
      // reads ask no session and no seated holder: only the island's rest.
      registry.register("sealed-value", async (args) => {
        if (!sealedStore) throw new SealedStoreUnavailable("sealed-value");
        const cid = readSealedAddress(args["cid"]);
        if (cid === null) throw new Error("[daemon] sealed-value: `cid` required (a sealed value's `blake3:` address).");
        const bytes = await sealedStore.values.read(cid);
        return bytes === null ? { verb: "sealed-value", cid, held: false } : { verb: "sealed-value", cid, held: true, sealed: bytesToBase64(bytes) };
      }, { summary: "Read one sealed value (ciphertext) by its address from the island's rest; answers held:false where none rests.", surfaces: [VERB_SURFACE.agent] });
      registry.register("sealed-held", async () => {
        if (!sealedStore) throw new SealedStoreUnavailable("sealed-held");
        return { verb: "sealed-held", cids: [...(await sealedStore.held?.() ?? [])] };
      }, { summary: "Name every sealed value's address the island's rest holds (names alone).", surfaces: [VERB_SURFACE.agent] });
      registry.register("sealed-reading", async (args, context) => {
        holderFor("sealed-reading");
        await sessionOf("sealed-reading", context);
        const reading = await holderFor("sealed-reading").holder.reading(bagOf("sealed-reading", args));
        if ("refusal" in reading) return refusedBy("sealed-reading", reading);
        return { verb: "sealed-reading", ...reading };
      }, { summary: "Read one bag's key lineage: each founding, its heads, forks, rival foundings and unserved readers.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("sealed-choose-head", async (args, context) => {
        holderFor("sealed-choose-head");
        await sessionOf("sealed-choose-head", context);
        const head = readKeyVersionId(args["head"]);
        if (head === null) throw new Error("[daemon] sealed-choose-head: `head` (a key version id) required.");
        const chose = await holderFor("sealed-choose-head").holder.chooseHead({ bagId: bagOf("sealed-choose-head", args), head });
        if ("refusal" in chose) return refusedBy("sealed-choose-head", chose);
        return { verb: "sealed-choose-head", ...chose };
      });
      /** The outbox, open under the key this unlock handed the island, or a refusal by name before any key act: a
       *  verb that would hand parcels on asks here first, so a shut outbox wraps nothing it could not rest. */
      const outboxFor = (verb: string): SealedStore => {
        const outboxKey = readOutboxKey(daemonAuth.outboxKey);
        if (outboxKey === null) {
          throw new VerbRefusal("outbox-shut", `[daemon] ${verb}: the outbox holds shut — no unlock handed this island its outbox key, so no parcel seals; unlock the vessel with \`lares wear\` (nothing handed over, nothing rests).`);
        }
        return new SealedStore(sealedStore!.rest, { outboxKey });
      };
      /** Seal each parcel whole into the outbox, its reader inside the seal; answer the random names alone. */
      const parcelsOut = async (outbox: SealedStore, reader: string | null, parcels: readonly KeyParcel[]): Promise<string[]> => {
        const names: string[] = [];
        for (const parcel of parcels) names.push(await outbox.putOutbox(reader ?? "every-reader", encodeKeyParcel(parcel)));
        return names;
      };
      registry.register("sealed-hand-over", async (args, context) => {
        const reader = typeof args["reader"] === "string" ? args["reader"] : "";
        if (!reader) throw new Error("[daemon] sealed-hand-over: `reader` (a seat's identifier on the key shore) required.");
        const from = args["from"] === undefined ? undefined : readKeyVersionId(args["from"]);
        if (from === null) throw new Error("[daemon] sealed-hand-over: `from` reads as no key version id.");
        const holder = holderFor("sealed-hand-over").holder;
        const outbox = outboxFor("sealed-hand-over");
        const signer = await sessionOf("sealed-hand-over", context);
        await holderFor("sealed-hand-over").settle(signer);
        const handed = await holder.handOver({ bagId: bagOf("sealed-hand-over", args), reader, signer, ...(from ? { from } : {}) });
        if ("refusal" in handed) return refusedBy("sealed-hand-over", handed);
        // The hand-over record rests with the other records; the parcels rest in the outbox for the member lane.
        return { verb: "sealed-hand-over", outbox: await parcelsOut(outbox, reader, handed.parcels), versions: handed.record.body.versions, missing: handed.missing };
      });
      registry.register("sealed-admit", async (args, context) => {
        const act = typeof args["act"] === "string" ? args["act"] : "";
        // A REALM-DERIVED ACT opens only at the share door, under the realm owner's hand: this door refuses it by name.
        const reserved = sealedAdmitRefusal(act);
        if (reserved !== null) return refusedBy("sealed-admit", reserved);
        const history = args["history"] === "shareable" ? "shareable" as const : "closed" as const;
        const holder = holderFor("sealed-admit").holder;
        const signer = await sessionOf("sealed-admit", context);
        await holderFor("sealed-admit").settle(signer);
        const admitted = await holder.admitFromNow({ bagId: bagOf("sealed-admit", args), act, history, signer });
        if ("refusal" in admitted) return refusedBy("sealed-admit", admitted);
        return { verb: "sealed-admit", minted: admitted.map((one) => ({ keyVersion: one.keyVersion, founding: one.founding, unserved: one.unserved.length })) };
      });
      registry.register("sealed-parcels", async (args, context) => {
        const reader = typeof args["reader"] === "string" ? args["reader"] : "";
        const holder = holderFor("sealed-parcels").holder;
        await sessionOf("sealed-parcels", context);
        const outbox = outboxFor("sealed-parcels");
        const parcels = await holder.parcelsFor({ bagId: bagOf("sealed-parcels", args), reader });
        if ("refusal" in parcels) return refusedBy("sealed-parcels", parcels as { refusal: string });
        return { verb: "sealed-parcels", outbox: await parcelsOut(outbox, reader, parcels as readonly KeyParcel[]) };
      });
      registry.register("sealed-receive", async (args, context) => {
        holderFor("sealed-receive");
        await sessionOf("sealed-receive", context);
        const read = <T>(list: unknown, one: (bytes: Uint8Array) => T | null): T[] =>
          (Array.isArray(list) ? list : []).map((entry) => (typeof entry === "string" ? one(base64ToBytes(entry)) : null)).filter((x): x is T => x !== null);
        const parcels = read(args["parcels"], readKeyParcel);
        const records = read<SealedRecord>(args["records"], readCarriedRecord);
        const took = await holderFor("sealed-receive").holder.receive({ parcels, records });
        if ("refusal" in took) return refusedBy("sealed-receive", took);
        return { verb: "sealed-receive", parcels: parcels.length, records: records.length, bags: took.bags.length };
      });
      registry.register("sealed-serve", async (_args, context) => {
        const holder = holderFor("sealed-serve").holder;
        await sessionOf("sealed-serve", context);
        const outbox = outboxFor("sealed-serve");
        const served = await holder.serveUnserved();
        if ("refusal" in served) return refusedBy("sealed-serve", served);
        return { verb: "sealed-serve", outbox: await parcelsOut(outbox, null, served.parcels), owed: served.owed };
      });
      // ── A BACKUP BUNDLE'S MEMORY SECTION (sealed-store#/the-store; custody#/the-bundle) ────────────────────
      // The section leaves and enters the holder SEALED: a cut takes a public key and answers ciphertext, and an
      // import takes the section and its pair's secret half sealed to a key this island named for that one import.
      // No bare content key crosses the port, and no outcome names one. Each verb answers its own vessel's main
      // thread alone: the ask carries the vessel key's signature over this request and what it hands in.
      // ONE SIGNED ASK RUNS ONCE. This island keeps each request it answered for its own life, so the same signed
      // invocation placed again refuses. A replay after a restart gains nothing either way: a cut seals to the
      // key its own ask named, a door stands for an import its replayer cannot seal to, and an import meets no door.
      const memoryAsked = new Set<string>();
      const memoryAsk = (verb: string, act: MemoryAct, facts: unknown, args: Record<string, unknown>, requestId: unknown): void => {
        const unlicensed = memoryAskRefusal({ requestId, act, facts, ask: args["ask"], vesselVerifyingKey: faceAtom().key });
        if (unlicensed) throw new VerbRefusal("memory-ask-unlicensed", `[daemon] ${verb}: ${unlicensed}`);
        if (memoryAsked.has(requestId as string)) throw new VerbRefusal("memory-ask-spent", `[daemon] ${verb}: this island already answered that request; a fresh ask carries a fresh request id.`);
        memoryAsked.add(requestId as string);
      };
      /** The pair this island named for ONE import. The next `sealed-memory-door` replaces it; an import spends it. */
      let memoryDoor: MemoryKeypair | null = null;
      registry.register("sealed-memory-cut", async (args, context) => {
        const to = typeof args["to"] === "string" && /^[0-9a-f]{64}$/.test(args["to"]) ? args["to"] : null;
        // THE ACT'S ONE SHADOW READ. The vessel's main thread reads its own edge's shadow at the entry of a
        // backup's cut, before any entry opens, and says so inside the ask it signs. The holder then reads none of
        // its own, so a raise that lands while the cut runs binds the next act. An ask that says nothing of a
        // read leaves the holder to read at its own entry.
        const shadowRead = args["shadow"] === MEMORY_CUT_SHADOW_READ;
        memoryAsk("sealed-memory-cut", "cut", shadowRead ? { to, shadow: MEMORY_CUT_SHADOW_READ } : { to }, args, context.invocation.requestId);
        if (to === null) throw new Error("[daemon] sealed-memory-cut: `to` (the section pair's public half, 64 lower hex) required.");
        await ownReading("sealed-memory-cut");
        const cut = await holderFor("sealed-memory-cut").holder.cutMemory({ bags: daemonAuth.registerBags, to: meshHexToBytes(to), ...(shadowRead ? { shadowRead: true } : {}) });
        if ("refusal" in cut) return refusedBy("sealed-memory-cut", cut);
        return { verb: "sealed-memory-cut", section: bytesToBase64(cut.section), holds: cut.holds.map((one) => ({ ...one })) };
      });
      registry.register("sealed-memory-door", async (args, context) => {
        memoryAsk("sealed-memory-door", "door", {}, args, context.invocation.requestId);
        holderFor("sealed-memory-door");
        memoryDoor?.secret.fill(0);
        memoryDoor = mintMemoryKeypair();
        return { verb: "sealed-memory-door", door: memoryHex(memoryDoor.public) };
      });
      registry.register("sealed-memory-import", async (args, context) => {
        const section = typeof args["section"] === "string" ? args["section"] : null;
        const sealedSecret = typeof args["secret"] === "string" ? args["secret"] : null;
        memoryAsk("sealed-memory-import", "import", { section, secret: sealedSecret }, args, context.invocation.requestId);
        const seat = holderFor("sealed-memory-import");
        await ownReading("sealed-memory-import");
        if (section === null || sealedSecret === null) throw new Error("[daemon] sealed-memory-import: `section` and `secret` (each base64) required.");
        const door = memoryDoor;
        memoryDoor = null;   // one door, one import
        if (door === null) throw new VerbRefusal("memory-door-unnamed", "[daemon] sealed-memory-import: this island named no door for this import — ask `sealed-memory-door` first; nothing imported.");
        let secret: Uint8Array | null = null;
        try {
          secret = openMemorySecret(base64ToBytes(sealedSecret), door.secret);
          if (secret === null) throw new VerbRefusal("memory-malformed", "[daemon] sealed-memory-import: the section's key did not open under this import's door — nothing imported.");
          const imported = await seat.holder.importMemory({ section: base64ToBytes(section), secret, signer: await signerOrNone("sealed-memory-import", context) });
          if ("refusal" in imported) return refusedBy("sealed-memory-import", imported);
          return { verb: "sealed-memory-import", results: imported.results.map((one) => ({ ...one })) };
        } finally { secret?.fill(0); door.secret.fill(0); }
      });
      // The vessel hands back the rolls it kept (`keptSeatRolls`), each under its own receipt: a founding or a
      // head that arrived after a raise settled still takes its roll, and a forged roll moves nothing.
      registry.register("sealed-rolls", async (args) => {
        const rolls = Array.isArray(args["rolls"]) ? args["rolls"] : [];
        return { verb: "sealed-rolls", ...(await holderFor("sealed-rolls").catchUp(rolls, faceAtom().key)) };
      });

      // A person's answers at this island's own disk shore (the daemon wiki's working layer, crossroads).
      if (shore) registry.register("shore", async (args, context) => shore(args as Record<string, unknown>, context.asker));
      if (events) {
        registry.register("events", async (args, context) => events(args as Record<string, unknown>, context.signal));
        registry.answer("lar:///engine.status.follows", { verb: "events" });
      }
      if (journalAppend) registry.register("journal-append", async (args, context) => journalAppend(args as Record<string, unknown>, {
        requestedBy: context.invocation.requestedBy,
        ...(context.invocation.listenable !== undefined ? { listenable: context.invocation.listenable } : {}),
      }));

      // Every other daemon verb reaches USER registry data in the catalog plane (wiki oracles,
      // recipes) via the accessor over ctx.repo/ctx.catalogUrl — access≠load. The daemon
      // recipe NEVER loads the catalog registry as tiddlers. All ride the verify-then-delegate gate.
      // vesselDid mints through `didFromVerifyingKey` wherever a draft key derives, so those keys never drift —
      // the PLACE is what asks, never the persona root.
      if (ctx.catalogUrl) {
        const catalog = makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl);
        // The oracle accessor supplies default system recipes; the catalog supplies their document pointers.
        const sysPlane = ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : undefined;
        // A system wiki's LIVE canon doc rests in the Kahu realm: named only to a hand the cabal's predicate admits.
        const systemCanonUrl = async (bagUri: string): Promise<string | null> =>
          (await holdsKahuReach(kahuReach)) ? realmStandingDocUrl((await catalog.handle()).doc(), bagUri) : null;
        const wikiMintOpts = {
          composite:   ctx.composite,
          systemCanonUrl,
          repo:        ctx.repo,
          catalog,
          ...(sysPlane ? { floor: sysPlane } : {}),
          rootDir:     "",
          vesselDid: async () => didFromVerifyingKey(faceAtom().key),
          registerBag: registerBagCap,
          // AN INIT COMPLETES WHAT A PARTIAL LEFT (idempotent by intent): it registers the bags this face's hive does not
          // hold yet, and stands the face's working layer in the same act (the realm seating its hive, else its own cabal of one).
          // No hive booted yet reads as unknown (null), never as missing: a re-init then registers nothing and answers quietly.
          bagRegistered: async (bag: string) => (kh ? kh.docIdOfBag(bag) !== null : null),
          ...(daemonAuth.personaGroupId ? {
            workingLayer: async (slug: string) => {
              const before = ledgerWorkingLayerRealms((await workingLayerLedgerOf(ctx)).doc(), slug);
              const realmId = await faceWorkingLayer(ctx, () => kh, daemonAuth.personaGroupId!)(slug, true);
              return { realmId, founded: realmId !== null && !before.includes(realmId) };
            },
          } : {}),
          resolveDraftDoc: (slug: string) => slotDocsOf(ctx).draft(slug),
        };
        // The wiki-minting and composing verbs write under the face's reach, so a floor refuses them by
        // naming the lift, as it does the ACTION verbs.
        // THE GATE NAMES THE FLOOR KEY (the-veil-ladder#/the-base-model): a face seated passes; with no face, the vessel whose
        // floor's rest key stands mints and composes as the VEIL, and its writes seal under that key. A locked floor
        // (`vessel-locked`) and a herm (`floor-unkeyed`) cannot seal, so each still refuses by naming the lift. The gate
        // fails closed: a grant that names no floor key refuses.
        const faceStands = !!daemonAuth.personaGroupId;
        const veilStands = async (): Promise<boolean> => floorOf(ctx).refusal() === null;
        const underFace = (verb: string, reactor: VerbReactor, atFloor: VerbReactor = reactor): VerbReactor =>
          faceStands ? reactor : async (args, vctx) => ((await veilStands()) ? atFloor(args, vctx) : lightAFace(verb)(args, vctx));
        // The veil's own mint: the place asks, no Keyhive registers, the entry carries the veil's mark and the canon document
        // files as the vessel's own in the same act (announced `floor`, then named by the floor registry).
        const veilMintOpts = {
          ...wikiMintOpts,
          vesselDid: async () => didFromVerifyingKey(daemonAuth.placeVerifyingKey),
          // The veil registers no Keyhive bag: none reads as missing, so its answer names none registered.
          registerBag: async () => {},
          bagRegistered: async () => true,
          veilFloor: {
            mintedBy: daemonAuth.placeVerifyingKey,
            nameCanon: async (slug: string, documentId: string, url: string) => {
              if (docStoreDoor) announceSlotDoc(docStoreDoor, wikiBagUri(slug), documentId, true);
              await floorOf(ctx).put(floorSlotTitle(slug, "canon"), { text: url, "minted-by": daemonAuth.placeVerifyingKey }, "wiki-init:floor");
            },
          },
        };
        registry.register("init-wiki",   underFace("init-wiki", makeInitWikiReactor(wikiMintOpts), makeInitWikiReactor(veilMintOpts)));
        // THE OWNER'S UNMINT (`lares wiki retire`): a hand act on the worn face's own shell, never the AI seat. It needs a face (the
        // veil floor mints no shell a face could own), and the content fence keeps a sibling's session off it.
        const bindingEntries = () => ctx.composite.hasBag(DAEMON_BAG_ID) ? ctx.composite.storeForBag(DAEMON_BAG_ID) : null;
        const ownSlot = async (slug: string, kind: "draft" | "personal") =>
          faceOwnSlot(bindingEntries(), kind === "draft" ? DRAFT_BINDINGS_PREFIX : PERSONAL_BINDINGS_PREFIX, daemonAuth.personaGroupId!,
            (await slotDocsOf(ctx).slotDoc(slug, kind, { mint: false }))?.url ?? null);
        registry.register("retire-wiki", faceStands ? makeRetireWikiReactor({
          catalog,
          shell: wikiShellPorts({
            provider: () => kh,
            face: daemonAuth.personaGroupId!,
            ledger: async () => asLedgerDoc(await workingLayerLedgerOf(ctx)),
            faceLedger: () => faceLedger,
            shares: async (slug) => (await readShareEntries(vesselStateOf(ctx))).filter((r) => r.slug === slug).map((r) => `${r.kind}:${r.slug}`),
            // EVERY LOOKUP FAULT THROWS: only a slot no document stands for reads as no layer (never a zero for a fault). A draft or
            // personal slot reads only where the face's OWN binding entry names it (`faceOwnSlot`): the floor's fallback reads none.
            layers: async (slug) => {
              const slots = slotDocsOf(ctx);
              const working = await slots.slotDoc(slug, "working", { mint: false });
              const draft = await ownSlot(slug, "draft");
              const personal = await ownSlot(slug, "personal");
              const found = async (url: string, kind: string) => await findOrThrow(ctx.repo, url, `${wikiSlotUri(slug, kind as never)} (the ${kind} layer a retire reads)`) as DocHandle<LarDoc>;
              return {
                working: working ? await materializeSharedLarDoc(ctx.repo, working.url as AutomergeUrl, "board:working-layer") : null,
                draft: draft ? await found(draft.url, "draft") : null,
                personal: personal ? await found(personal.url, "personal") : null,
              };
            },
            // THE FACE'S SLOT BINDINGS: its own draft and personal entries (`slotBindingKey` under its group) naming this slug's documents.
            unbindSlots: async (slug) => {
              const store = bindingEntries();
              if (!store) return [];
              const dropped: string[] = [];
              for (const kind of ["draft", "personal"] as const) {
                for (const title of (await ownSlot(slug, kind))?.titles ?? []) {
                  await store.remove(title, { kind: "lares-verb", requestId: "retire-wiki" });
                  dropped.push(title);
                }
              }
              return dropped.sort();
            },
            // Each named wiki's engine composed over the shell that left: the next ask composes afresh.
            afterForget: async (bags) => {
              for (const slug of [...boundTraces.keys()]) if ((["working", "draft", "personal"] as const).some((kind) => bags.includes(wikiSlotUri(slug, kind)))) { boundTraces.delete(slug); seatWatchOf(ctx).left(slug); }
              await namedWikiEngines?.dropAll().catch(() => undefined); },
            // THE RECORD OF LEAVING'S HOME: the worn face's own daemon working slot, only where the composition holds it in a
            // document (`ctx.handles`) and that document matches the one the vessel state names for this face (`daemonRetiredHome`).
            retiredHome: () => daemonRetiredHome({
              wikiSlug: ctx.recipe.wikiSlug,
              hasBag: (bag) => ctx.composite.hasBag(bag),
              store: (bag) => ctx.composite.storeForBag(bag),
              handleUrl: (bag) => ctx.handles.get(bag)?.url,
              stateSlotUrl: async () => {
                const text = (await vesselStateOf(ctx).get(daemonSlotTitle("working", daemonAuth.personaGroupId!)))?.tiddler?.text;
                return typeof text === "string" && text.length > 0 ? text : null;
              },
            }),
          }),
        }) : lightAFace("retire-wiki"), { summary: "Retire a wiki shell the worn face minted (its catalog entries, its working layer's ledger entries, its slot bindings and its Keyhive bindings) so the slug mints again under another face; the canon bag and its files stay. A person's hand alone; refuses a face that does not own it, a shell another face reaches, and a shell that holds records unless forced with the count.", surfaces: [VERB_SURFACE.cli] });
        registry.register("prune-stale", underFace("prune-stale", makePruneStaleReactor(wikiMintOpts)));
        registry.register("list-wikis",  makeListWikisReactor(catalog, sysPlane, systemCanonUrl));
        // Recipe composition — write the catalog recipe. NO
        // live-layer mount/unmount: the recipe syncs, islands reconcile their own stacks.
        registry.register("add-bag",       underFace("add-bag", makeAddBagReactor({ catalog, ...(sysPlane ? { floor: sysPlane } : {}), post: ctx.post })));
        registry.register("remove-bag",    underFace("remove-bag", makeRemoveBagReactor({ catalog, ...(sysPlane ? { floor: sysPlane } : {}), post: ctx.post })));
        // Catalog-writing residency verbs — mint/oracle via accessor + repo, command
        // residency via post. No live-layer swap (oracle/recipe sync; islands reconcile).
        // A DAEMON DEVICE SLOT'S NAME RESTS IN THE VESSEL STATE under the face that owns it: the cut renames it there, through
        // this island's own state door, and the vessel's map hears the cut's id before its first byte (`announceDevice`).
        const compactSlots: CompactSlotPort = {
          slotOf: (bagUrl) => {
            const kind = bagUrl.slice(DAEMON_SLOT_PREFIX.length);
            const group = daemonAuth.personaGroupId;
            const state = ctx.vesselState;
            if (!group || !state || !["working", "draft", "personal"].includes(kind)) return null;
            const title = daemonSlotTitle(kind, group);
            return {
              wikiSlug: DAEMON_WIKI_SLUG,
              named: async () => tiddlerText(await state.get(title)) || null,
              mintId: () => mintVesselDocumentId(),
              announce: (documentId) => { if (docStoreDoor) wornSlots.device(kind as "working" | "draft" | "personal", documentId); },
              rename: async (url, prev) => {
                await state.put(mutableLarRecord(title, { text: url, kind: "registry", "face-reach": "vessel-only", "cut-from": prev }, "slot-doc:compact"), { kind: "lares-verb", requestId: "bag-compact" });
              },
            };
          },
        };
        registry.register("bag-compact", makeCompactBagReactor({ repo: ctx.repo, catalog, post: ctx.post, slots: compactSlots }));
        // THE CENSUS READS WHAT A CUT WOULD DROP: which records hold the bag's history, ranked by the load they cost. Read-only; it
        // resolves the bag as the cut does (a device slot through the vessel state, every other bag through the catalog).
        registry.register("bag-census", makeBagCensusReactor({ repo: ctx.repo, catalog, slots: compactSlots }), { summary: "Rank the records whose history one bag's document holds, by the load bytes a boot pays for them: per title the changes, ops, body versions, history characters and last writer. Read-only.", surfaces: [VERB_SURFACE.cli] });
        registry.register("rotate-recipe", makeRotateRecipeReactor({ repo: ctx.repo, catalog, post: ctx.post }));
        // The declare act (`lares bag declare tier=`) writes meta.mem alone; this verb re-stamps the standing catalog entry at once,
        // so a bag re-declared public -> private leaves the floor catalog without waiting for the next registration.
        // No tier reader standing reads every bag as undeclared, so a re-stamp fails toward the face, never toward F.
        registry.register("restamp-bag-tier", makeRestampBagTierReactor({ catalog, bagTier: bagTier ?? (() => null) }));
      }
      // THE SHARE CONFIG (sealed-store#/the-share-config): its entries rest in the vessel's fixed-title state, which no face reads;
      // the operator's CLI door writes them (and the file beside them), and no agent surface reaches them.
      registry.register("share-set", makeShareSetReactor({ state: () => vesselStateOf(ctx) }), { summary: "Write or remove one share entry ($:/config/lares/share/<slug>): who reads and writes a bag, by face pet-name.", surfaces: [VERB_SURFACE.cli] });
      registry.register("share-list", makeShareListReactor({ state: () => vesselStateOf(ctx) }), { summary: "List the share entries the vessel's fixed-title state holds.", surfaces: [VERB_SURFACE.cli] });
      // SHARING BY DELEGATION, NEVER A COPY: the owner face's hive delegates a bag it holds to a grantee face, both lit in this
      // island; the grantee's hive ingests the delegation's events. An owner or grantee that stands shut refuses by name, and the
      // vessel keeps the grant owed behind an opaque flag until both stand lit.
      /**
       * THE KEY HOLDER A LANDING HANDS A NEW SEAT ITS LOCKBOX THROUGH (u3): the realm owner's own seat, under the session of
       * the ask, which must wear that owner face. A working layer whose rest holds no founding answers null (its first seal wraps
       * for the roster); a seat that can hand nothing answers the cure by name.
       */
      const ownerCure = (slug: string, owner: { readonly handleIndex: number }) =>
        ({ cure: `wear the realm's owner face (\`lares wear ${owner.handleIndex}\`) and land the share again (\`lares wiki share ${slug}\`)` });
      /** The realm owner's own seat under the session of the ask, which must wear that owner face; null where it does not. */
      const ownerUnderSession = async (owner: { readonly group: string }, context: Parameters<typeof sessionOf>[1] & { readonly asker?: Hand }) => {
        // A landing signs only under a hand: any other asker leaves the cure to the person (the socket refuses a seat first).
        if (!landsUnderAHand(context)) return null;
        const requestId = context.invocation?.requestId;
        const ask = context.local === true && typeof requestId === "string" && requestId.length > 0 ? { requestId, verb: "share-apply" } : null;
        let worn: Awaited<ReturnType<typeof faces.session>>;
        try { worn = await faces.session("share-apply", ask, "lit"); } catch { return null; }
        const ownerEntry = owner.group === daemonAuth.personaGroupId ? mountedFace
          : [...litSiblings].filter(([, f]) => f.personaGroupId === owner.group).map(([key]) => faces.lit(key)).find((e) => e !== undefined);
        const seat = ownerEntry?.seat;
        return seat && worn.face === ownerEntry ? { seat, signer: worn.signer } : null;
      };
      const realmKeyholder = async (slug: string, owner: { readonly handleIndex: number; readonly group: string }, context: Parameters<typeof sessionOf>[1] & { readonly asker?: Hand }, memberIndexOf: (agentHex: string) => number | undefined = () => undefined) => {
        const bagId = wikiSlotUri(slug, "working");
        const cure = ownerCure(slug, owner);
        const under = await ownerUnderSession(owner, context);
        if (under === null) return cure;
        const { seat, signer } = under;
        const reading = await seat.holder.reading(bagId);
        if ("refusal" in reading) return cure;
        if (reading.foundings.every((f) => f.heads.length === 0)) return null;
        return {
          // A WORKING LAYER FOUNDED CLOSED (before its realm bound it) admits the roster from now here, under this same hand. The
          // writer book reads the landed roster and its owner first: the admission counts only under the owner's own chain.
          handOver: async (agentHex: string) => {
            await readRealmBook(ctx, slug);
            const handed = await seat.handOverRealm(bagId, agentHex, signer);
            if ("refusal" in handed) throw new VerbRefusal("seat-needs-keyholder", `seat-needs-keyholder: the owner's holder handed the new seat no lockbox (${handed.refusal}${handed.cause ? `: ${handed.cause}` : ""}); ${handOverCure(slug, handed.refusal, cure.cure, memberIndexOf(agentHex))}`);
          },
        };
      };
      const holderOf = (group: string | null) => {
        if (group === null) return null;
        if (kh && daemonAuth.personaGroupId === group) return kh;
        for (const face of providers.values()) if (face.group === group) return face.provider;
        return null;
      };
      // THE CARRIED ENTRIES of a share (`applyShares`): a granted bag's catalog entry rests in the vessel's fixed-title state, under the
      // vessel's key, until its grantee stands worn and its own catalog half opens.
      const SHARE_ORIGIN = { kind: "lares-verb", requestId: "share-apply" } as const;
      const shareCarryOver = (state: ReturnType<typeof vesselStateOf>): NonNullable<Parameters<typeof applyShares>[0]["carry"]> => ({
        put: async (group, bag, entry) => {
          const title = shareCarryTitle(group, bag);
          const text = JSON.stringify(entry);
          if (tiddlerText(await state.get(title)) !== text) await state.put(mutableLarRecord(title, { text }, "share-apply"), SHARE_ORIGIN);
        },
        list: async (group) => {
          const out: Array<{ bag: string; entry: never }> = [];
          for (const title of await state.listVisible()) {
            const named = shareCarryOf(title);
            if (named === null || named.group !== group) continue;
            try { out.push({ bag: named.bag, entry: JSON.parse(tiddlerText(await state.get(title)) ?? "null") as never }); } catch { /* a torn entry carries nothing */ }
          }
          return out.filter((c) => c.entry !== null);
        },
        clear: async (group, bag) => { const title = shareCarryTitle(group, bag); if (await state.get(title)) await state.remove(title, SHARE_ORIGIN); },
      });
      // THE WEAR LIFTS WHAT CARRIED: this island stands for the worn face, whose own catalog half opens here, so each entry a
      // sibling's share carried for it lands now, by the stand itself and by no later hand.
      if (daemonAuth.personaGroupId && ctx.faceCatalogUrl) {
        const group = daemonAuth.personaGroupId, catalogUrl = ctx.faceCatalogUrl;
        void (async () => {
          const carry = shareCarryOver(vesselStateOf(ctx));
          if ((await carry.list(group)).length === 0) return;
          const half = await findOrThrow(ctx.repo, catalogUrl, "the worn face's catalog half") as never;
          const lifted = await liftCarriedShares({ group, ...(typeof daemonAuth.handleIndex === "number" ? { handleIndex: daemonAuth.handleIndex } : {}), half, carry, log: (line) => console.log(line) });
          if (lifted > 0) console.log(`[share-apply] the wear lifted ${lifted} granted bag(s) into this face's catalog`);
        })().catch((e: unknown) => console.warn(`[share-apply] the carried entries stay in the vessel state until the next landing: ${e instanceof Error ? e.message : String(e)}`));
      }
      // The operator's hand names each face's handle index and pet-name (the CLI reads them off custody); the island adds what
      // it holds lit: each lit face's group and its own catalog half (the worn face's, and each sibling's by its own secret).
      registry.register("share-apply", async (args, context) => {
        const named = Array.isArray(args["faces"]) ? (args["faces"] as Array<Record<string, unknown>>) : [];
        // A FACE'S CATALOG HALF OPENS ONLY WHILE THAT FACE STANDS WORN (it rests sealed under the face's own content key, and
        // this island's holder carries the worn face's): the worn face names its half, a lit sibling names none, and the
        // landing carries a sibling's entry in the vessel state until that sibling's own wear lifts it (`applyShares`).
        const litByIndex = new Map<number, { group: string; catalogUrl: string | null }>();
        if (typeof daemonAuth.handleIndex === "number" && daemonAuth.personaGroupId) litByIndex.set(daemonAuth.handleIndex, { group: daemonAuth.personaGroupId, catalogUrl: ctx.faceCatalogUrl ?? null });
        for (const entry of litSiblings.values()) {
          if (typeof entry.handleIndex !== "number") continue;
          litByIndex.set(entry.handleIndex, { group: entry.personaGroupId, catalogUrl: null });
        }
        const faces = named.filter((f) => typeof f["handleIndex"] === "number").map((f) => {
          const handleIndex = f["handleIndex"] as number;
          const lit = litByIndex.get(handleIndex) ?? null;
          return {
            handleIndex, petname: typeof f["petname"] === "string" ? f["petname"] : null, group: lit?.group ?? null,
            catalog: async () => lit?.catalogUrl ? await findOrThrow(ctx.repo, lit.catalogUrl, `the catalog half of ${faceWho(handleIndex)}`) as never : null,
          };
        });
        const state = vesselStateOf(ctx);
        const unshare = Array.isArray(args["unshare"]) ? (args["unshare"] as unknown[]).filter((s): s is string => typeof s === "string") : [];
        // THE NAMES A SHARE LINE TOOK OUT (`--read-remove`, `--write-remove`): each pair's landed grant revokes.
        const retract = Array.isArray(args["retract"])
          ? (args["retract"] as unknown[]).flatMap((r) => {
            const o = r as { slug?: unknown; grantee?: unknown } | null;
            return o && typeof o.slug === "string" && typeof o.grantee === "number" && Number.isSafeInteger(o.grantee) ? [{ slug: o.slug, grantee: o.grantee }] : [];
          })
          : [];
        const ORIGIN = { kind: "lares-verb", requestId: "share-apply" } as const;
        // HOUSEHOLD SCOPE BY DEFAULT: the realm wikis the hand names (`household`, off the house's realm labels) each land a
        // default entry seating every face, unless an entry of the share config narrows that wiki. The entry names its owner, the lit
        // face whose own realm the ledger binds the slug to; with that face shut the wiki waits for a landing under its light.
        const household = Array.isArray(args["household"]) ? (args["household"] as unknown[]).filter((s): s is string => typeof s === "string") : [];
        const householdOwner = async (): Promise<(slug: string) => string | null> => {
          const ledger = (await workingLayerLedgerOf(ctx)).doc();
          return (slug) => {
            const bound = ledgerWorkingLayerRealms(ledger, slug);
            return faces.find((f) => f.group !== null && f.petname !== null && bound.includes(privateCabalRealmId(f.group, slug)))?.petname ?? null;
          };
        };
        const applied = await seatWatchOf(ctx).during(() => applyShares({
          entries: async () => householdShareEntries(await readShareEntries(state), household, await householdOwner()), faces,
          salt: daemonAuth.placeVerifyingKey,
          log: (line) => console.log(line),
          carry: shareCarryOver(state),
          flag: {
            set: async (title) => { if (!(await state.get(title))) await state.put(mutableLarRecord(title, { text: "owed" }, "share-apply"), ORIGIN); },
            clear: async (title) => { if (await state.get(title)) await state.remove(title, ORIGIN); },
            has: async (title) => Boolean(await state.get(title)),
          },
          // THE WORKING LAYER'S OWNER, read off the vessel's ledger: the lit face whose own derived realm binds the slug.
          workingLayerOwner: async (slug) => {
            const bound = ledgerWorkingLayerRealms((await workingLayerLedgerOf(ctx)).doc(), slug);
            const lit = faces.filter((f) => f.group !== null).find((f) => bound.includes(privateCabalRealmId(f.group!, slug)));
            return { bound: lit?.handleIndex ?? null, founder: typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null, boundElsewhere: bound.length > 0 };
          },
          // A WIKI ENTRY'S WORKING LAYER: the owner face stands the wiki's realm, seats each lit member face on the realm's Document,
          // revokes each face the entry stopped naming, and hands each member's hive the seat's events.
          workingLayer: async (entry, owner, members) => {
            // A face still lighting stands neither lit nor shut: the share waits on the composition's lights, then reads who stands.
            await facesSettled();
            const ownerHive = holderOf(owner.group);
            if (!ownerHive) throw new VerbRefusal("share-face-shut", "share-face-shut: the wiki's owner face stands shut here");
            const seats: Array<{ face: string; agentHex: string; access: "read" | "write"; hive: KeyhiveProvider }> = [];
            for (const m of members) {
              const hive = holderOf(m.group);
              if (!hive) continue;
              const { id } = await ownerHive.receiveContactCard(await hive.contactCard());
              seats.push({ face: m.group, agentHex: id, access: m.access, hive });
            }
            // EACH MEMBER'S HIVE HEARS WHAT THE LANDING DID, a landing that throws part way included: a pen the owner's hive took back
            // leaves the member's own replica too, so no refused landing leaves a face writing on a stale reading.
            const tell = async (): Promise<void> => { for (const seat of seats) await seat.hive.ingestPeerEvents(await ownerHive.eventsForPeer(seat.agentHex)); };
            const landed = await landWorkingLayer(entry, seats.map(({ face, agentHex, access }) => ({ face, agentHex, access })), {
              provider: ownerHive, ledger: asLedgerDoc(await workingLayerLedgerOf(ctx)), ownerFace: owner.group,
              checkoutSourced: isHouseCanonBag(meshBagUri(entry.slug)),
              // A MEMBER'S CURE NAMES ITS OWN HANDLE: the seat's agent reads back to the member face that took it.
              keyholder: () => realmKeyholder(entry.slug, owner, context, (agentHex) => members.find((m) => m.group === seats.find((one) => one.agentHex === agentHex)?.face)?.handleIndex),
            }).catch(async (error: unknown) => { await tell().catch(() => {}); throw error; });
            await tell();
            const keyDoc = workingLayerKeyDocs((await workingLayerLedgerOf(ctx)).doc(), landed.realmId, entry.slug)[0];
            if (keyDoc) for (const seat of seats) adoptWorkingLayer(seat.hive, entry.slug, keyDoc);
            // The landing moved the roster: the realm's writer book reads it again.
            await readRealmBook(ctx, entry.slug);
            // ROLL NOW (a revoke rotates at once, not at the next write): the owner's seat rolls the head the removed faces
            // held, under the share's own session; where none can sign here, the next seal derives the same roll from state.
            if (landed.removed.length > 0) {
              const under = await ownerUnderSession(owner, context);
              const rolled = under === null ? null : await under.seat.rollNow(wikiSlotUri(entry.slug, "working"), under.signer);
              if (rolled === null || "refusal" in rolled) console.log(`[working layer] ${entry.slug}: ${landed.removed.length} seat(s) left the realm; the working layer's key rolls at its next seal${rolled !== null && "refusal" in rolled ? ` (roll-now refused: ${rolled.refusal})` : " (no owner session signs here)"}`);
            }
            const unhanded = landed.unhanded.map((u) => ({ handleIndex: members.find((m) => m.group === u.face)?.handleIndex ?? null, cause: u.cause }));
            return { slug: landed.slug, realmId: landed.realmId, founded: landed.founded, members: landed.members, seated: landed.seated, removed: landed.removed,
              demoted: landed.demoted.flatMap((face) => members.find((m) => m.group === face)?.handleIndex ?? []), ...(unhanded.length > 0 ? { unhanded } : {}) };
          },
          // THE UNSHARE TAKES THE READER BACK: the owner's hive revokes the grantee's agent from the bag, by the pair (the delegation id
          // lived only in the process that made it).
          ...(unshare.length > 0 ? { unshare } : {}),
          ...(retract.length > 0 ? { retract } : {}),
          revoke: async (g) => {
            await facesSettled();
            const owner = holderOf(g.ownerGroup), grantee = holderOf(g.granteeGroup);
            if (!owner || !grantee) throw new VerbRefusal("share-face-shut", "share-face-shut: a face of this grant stands shut here");
            const { id } = await owner.receiveContactCard(await grantee.contactCard());
            await owner.revokeAudience(g.bag, id);
          },
          grant: async (g) => {
            await facesSettled();
            const owner = holderOf(g.ownerGroup), grantee = holderOf(g.granteeGroup);
            if (!owner || !grantee) throw new VerbRefusal("share-face-shut", "share-face-shut: a face of this grant stands shut here");
            // EVERY MINT RIDES ITS FACE'S LEDGER, so a Document this grant mints adopts again after a restart: the mounted face's
            // rests on the plane this island mounts, a lit sibling's on the plane its light opened.
            const ownerIsMounted = daemonAuth.personaGroupId !== undefined && g.ownerGroup === daemonAuth.personaGroupId;
            const ownerLit = [...litSiblings.values()].find((face) => face.personaGroupId === g.ownerGroup);
            const ownerLedger = ownerIsMounted ? faceLedger : ownerLit ? await siblingLedger(ownerLit, ctx, "share-grant") : null;
            return grantShare({ owner, grantee, bag: g.bag, access: g.access, ...(ownerLedger ? { ownerLedger, ownerGroup: g.ownerGroup } : {}) });
          },
        }));
        // A SEAT OR SHARE CHANGE CLOSES THE NAMED WIKIS' ENGINES: each composed over the write slot its face's seat named then
        // (`writeSlot`), so the next ask composes afresh over the seat this landing left, never after the cold clock.
        await namedWikiEngines?.dropAll().catch((error: unknown) => console.warn(`[share-apply] a named wiki's engine closed with a fault: ${error instanceof Error ? error.message : String(error)}`));
        return { ok: true, ...applied, waiting: [...applied.waiting], ...(applied.standing ? { standing: [...applied.standing] } : {}), workingLayers: applied.workingLayers.map((w) => ({ ...w, removed: [...w.removed] })) };
      }, { summary: "Land the share config: lift each shared bag's entry into each lit grantee's catalog half and delegate it from its owner's hive; a shut face's grant waits behind an opaque flag.", surfaces: [VERB_SURFACE.cli] });
      // THE SEAT A CARRY ACT ASKS (cabal-realm#/the-working-layer): a seed or an import lays a working layer once, at the wear of a face
      // that holds a writer's seat there. This answers the worn face's write layer for a wiki and whether the vessel's ledger
      // binds the slug at all; it reads alone and founds nothing.
      registry.register("working-layer-seat", async (args) => {
        const slug = typeof args["slug"] === "string" ? args["slug"].trim() : "";
        if (slug === "") throw new VerbRefusal("working-layer-seat-incomplete", "working-layer-seat-incomplete: name the wiki (`slug`)");
        const realms = ledgerWorkingLayerRealms((await workingLayerLedgerOf(ctx)).doc(), slug);
        // `realms`: the canon realm ids the ledger binds for the slug, which a local realm label records beside its pet name
        // (`lares realm move`); the ids name realms, never a face, and the label stays on this house.
        return { ok: true, slug, writeSlot: await slotDocsOf(ctx).writeSlot(slug), bound: realms.length > 0, realms };
      }, { summary: "Read the worn face's write layer for a wiki (`working` where it holds a writer's seat in the wiki's working layer or its own write would found one, `personal` otherwise), whether this vessel's ledger binds the wiki's working layer, and the realm ids it binds.", surfaces: [VERB_SURFACE.cli] });
      // THE CONTENT FENCE DENIES BY DEFAULT. A verb runs on the MOUNTED face's resources (its content keys, its provider,
      // mint and ledger, its slot documents and catalog) whichever face's provider cleared the verify, so a presenter that
      // is another face refuses by name before any handler reads. The fence stands before EVERY verb on this table,
      // registered now or later, except the ones `FACE_NEUTRAL_VERBS` names with their reasons; until each face holds its
      // own content-key seat and mint (OWED, k19-hive-lane#/the-slices) a sibling's session reaches only those.
      registry.fence({
        open: FACE_NEUTRAL_VERBS,
        // A sibling's verb past the fence holds that face's provider until it settles, so its drop waits for it.
        span: (context, run) => {
          const key = context.presenter === undefined ? undefined : bareKey(context.presenter);
          const face = key === undefined || (daemonAuth.atom && key === bareKey(daemonAuth.atom.key)) ? undefined : providers.get(key);
          return face ? holding(face.provider, run()) : run();
        },
        // THE FENCE READS A SETTLED HOUSE: an ask from a face still lighting, or one naming such a face as its target, waits on
        // that face's light; the check then reads it lit, or refuses it by what its light said.
        ready: async (_verb, context) => {
          if (context.presenter !== undefined) await lighting.get(bareKey(context.presenter));
          const target = (context.invocation.args as Record<string, unknown> | undefined)?.["target"];
          const face = typeof target === "number" ? target : typeof target === "string" && /^h?(0|[1-9]\d*)$/.test(target) ? Number(target.replace(/^h/, "")) : null;
          if (face !== null) await wakingByHandle(face);
        },
        check: (verb, context) => {
          if (!daemonAuth.atom) return;
          // A LIT FACE RECEIVES VISITS, AND ONLY READS: a tiddler door or meme verb naming another face as its `target` passes
          // the fence as a designated read to a lit face alone; a write naming another face refuses, and so does a shut target.
          // The visit itself answers from the target's cross-face view (`crossFaceReactor`), which checks again, private first.
          const target = CROSS_FACE_TARGET_VERBS.has(verb) ? (context.invocation.args as Record<string, unknown> | undefined)?.["target"] : undefined;
          if (typeof target === "number" || (typeof target === "string" && /^h?(0|[1-9]\d*)$/.test(target))) {
            const face = typeof target === "number" ? target : Number(target.replace(/^h/, ""));
            const key = context.presenter === undefined ? bareKey(daemonAuth.atom.key) : bareKey(context.presenter);
            const wears = key === bareKey(daemonAuth.atom.key) ? daemonAuth.handleIndex : litSiblings.get(key)?.handleIndex;
            if (face !== wears) {
              if (!CROSS_FACE_READ_VERBS.has(verb)) throw new VerbRefusal("cross-face-write-refused", `cross-face-write-refused: ${verb} names ${faceWho(face)}; a write through a target flag stays with the face it wears, and nothing moved; a put names the face's own realm, under its pet name, in its address (\`<realm>:lar:///<path>\`) and leaves the record in that face's working layer at once, a delete there removes it from that layer the same way, a rename there moves it inside that layer, and any other write there needs that face worn (\`lares wear <n>\`).`);
              const lit = (typeof daemonAuth.handleIndex === "number" && face === daemonAuth.handleIndex) || [...litSiblings.values()].some((f) => f.handleIndex === face);
              if (!lit) throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — ${faceWho(face)} stands shut on this island; a visit reads a lit face alone, and nothing ran.`);
            }
          }
          // The vessel's own channel pushes its surfaces under labels (`persona`, `disk-projector`…) that name no face: such a
          // call passes the fence and meets every cap check as the stranger it reads as. Any claim naming a DID other than the
          // mounted face's, a label off the channel (a synced summons), and a call naming no presenter refuse.
          if (context.local === true && context.presenter !== undefined && !namesADid(context.presenter)) return;
          // EACH HAT REACHED BY NAME: a lane verb from the vessel's own channel passes to its face lane (`face-lane`), which runs
          // it as the mount, on a lit sibling's own lane, or refuses a shut face `face-not-open`. A synced claim still refuses.
          // Only a DID naming one of this island's own faces (the mount, or a face joined beside it) reaches the lane: a
          // stranger's DID names no face here, so it meets the fence below and refuses `content-mounted-only`.
          // A sibling's DID reaches its lane only on a session the vessel's door bound (`invocation.face`): a one-shot with no bound
          // session never admits as a face other than the mount (Sol 407c H4).
          // THE LANE READS THE INNER VERB: a `call` passes as the verb its word names (`callInnerVerbOf`), never as its envelope.
          if (context.local === true && context.presenter !== undefined
            // A `call` reads which act its word names (`wiki-carriers`) before that act runs, so the lookup passes as the call did.
            && (verb === "wiki-carriers" || FACE_LANE_VERBS.has(callInnerVerbOf(verb, context.invocation.args as Record<string, unknown> | undefined)))
            && (bareKey(context.presenter) === bareKey(daemonAuth.atom.key)
              || (litSiblings.has(bareKey(context.presenter)) && (context.invocation as { face?: unknown } | undefined)?.face !== undefined))) return;
          // A LIT SIBLING WORDS AND READS ITS OWN VOTA: main's entries that issue and show a votum run as the session's face, over
          // that face's own proven plane and under its own atom. Where the fence reads the entry (a routed entry that addresses a
          // wiki or rides off the local channel), it clears for a sibling whose door stands (its planes mounted); an entry the fence
          // never reads binds in main to the session's worn face alone (`worn.ordinal`), so it reaches no other face's plane.
          if (context.local === true && context.presenter !== undefined && FACE_INTENT_ENTRIES.has(verb)
            && litSiblings.has(bareKey(context.presenter)) && intentDoors.open(bareKey(context.presenter))) return;
          // Only the vessel's own channel or a person's surface act wears the mounted face: an unsigned synced claim that
          // names the mounted atom stays a claim and refuses like any other.
          if (context.local !== true || context.presenter === undefined || bareKey(context.presenter) !== bareKey(daemonAuth.atom.key)) {
            throw new VerbRefusal("content-mounted-only", `[daemon] ${verb}: this verb runs on the mounted face's content keys, mint and documents; a presenter that is not the mounted face holds none here.`);
          }
        },
      });
      // THE VERBS STAND: the lot opens, and every standing door, the worn face's and each sibling's, heeds what waited.
      intentDoors.serve();
      heedIntentDoor?.();
    },
    onHostMessage: (msg, ctx) => {
      const face = bareKey(msg.type === "daemon:face-lit" ? msg.entry.atom.key : msg.atomKey);
      const change = (faceChanges.get(face) ?? Promise.resolve()).then(async () => {
        if (msg.type === "daemon:face-lit") {
          try { await lightJoinedFace(msg.entry, ctx); }
          catch (error) { throw new Error(`face ${msg.entry.atom.key} refused: ${String(error)}`); }
          try { await standSiblingDoor(msg.entry, ctx); }
          catch (error) { console.log(`[daemon] face ${face.slice(0, 12)}… stands no intent door: ${String(error)}`); }
          intentDoors.turn(face);
        } else if (msg.type === "daemon:face-bags") {
          await registerLateFaceBags(msg.atomKey, msg.bags, ctx);
        } else {
          const key = bareKey(msg.atomKey);
          if (daemonAuth.atom && key === bareKey(daemonAuth.atom.key)) throw new Error(`mounted face ${key} cannot be dropped`);
          // THE LIT LIFE BOUNDS ITS DOOR: the votum in flight lands under the face's hive, then the door detaches, before the hive goes.
          // The vessel's close reached CLOSED without waiting on this drop (face-lifecycle), so an outcome landing here may miss its
          // drain; it answers again at the face's next lit pass, and a sibling's door pays idempotent declared verbs alone.
          await intentDoors.drop(key);
          const face = providers.get(key);
          if (face) {
            providers.delete(key);
            litInputs.delete(key);
            const dropped = litSiblings.get(key);
            litSiblings.delete(key);
            if (dropped?.personaGroupId) { vowSeats.delete(dropped.personaGroupId); leaveDoors.delete(dropped.personaGroupId); }
            // Its cross-face view closes with it: a shut face receives no visit, cached or fresh.
            if (typeof dropped?.handleIndex === "number") await dropVisitedWikis((held) => held.face === dropped.handleIndex).catch(() => {});
            if (typeof dropped?.handleIndex === "number") await crossFaceViews?.drop(dropped.handleIndex).catch((error: unknown) => console.warn(`[daemon] face ${key.slice(0, 12)}…'s cross-face view closed with a fault: ${error instanceof Error ? error.message : String(error)}`));
            // CLOSING A FACE DROPS ITS ENTRY WHOLE: its seat locks, its chain and fold leave, before its identity goes.
            faces.drop(key);
            await Promise.allSettled([...(inFlight.get(face.provider) ?? [])]);
            await face.provider.dispose();
          }
        }
      });
      const tail = change.catch(() => {});
      faceChanges.set(face, tail);
      void tail.then(() => { if (faceChanges.get(face) === tail) faceChanges.delete(face); });
      return change;
    },
    // THE COMPOSITION'S CLOSE DROPS EVERY ENGINE POOL: no clock expires an engine, so the island's own teardown closes each
    // one that still stands (owed saves drain first), beside the drops a face's leaving and a share's change already make.
    onHooAnu: async () => {
      await dropVisitedWikis(() => true).catch(() => {});
      for (const [what, pool] of [["a named wiki's engine", namedWikiEngines], ["a cross-face view", crossFaceViews]] as const) {
        await pool?.dropAll().catch((error: unknown) => console.warn(`[daemon] ${what} closed with a fault at teardown: ${error instanceof Error ? error.message : String(error)}`));
      }
    },
    onWritable: async (ctx: IslandContext) => {
      if (!daemonAuth.atom && !daemonAuth.personaGroupId && !daemonAuth.deviceEdge) {
        // AT THE FLOOR THE DAEMON'S SLOT STANDS ON THE FLOOR'S OWN DEVICE DOCUMENT (sealed-store#/U1), named in the floor
        // registry (`floor/daemon-slot/working` in the place's daemon document) and sealed under the floor's rest key. No user wiki stands a
        // working layer here: each rests in a realm working layer, which a face stands (cabal-realm#/the-working-layer).
        await attachDaemonWorking(ctx);
        return { state: "standing" };
      }
      await standWorking(ctx);
      return { state: "standing" };
    },
    shownTo: () => shownTo ? shownTo() : Promise.reject(new Error("no verb stands wired, so no page opens")),
    grantOf: (_ctx, slug, context, hat) => grantOf ? grantOf(slug, context, hat) : Promise.reject(new Error("no verb stands wired, so no grant gets built")),
    verifierFactory: async (ctx: IslandContext) => {
      if (!daemonAuth.atom && !daemonAuth.personaGroupId && !daemonAuth.deviceEdge) {
        await attachDaemonWorking(ctx);
        return floorVerifier;
      }
      const { keyhive, floor } = await standWorking(ctx);
      // THE SEAT STOOD OVER THE COMPOSITION (`standSeat`): ea reads its verdict and stands the face's intent door, which reads the engine.
      const seatStand = await standSeat(ctx);
      if (seatStand) {
        const { group, edge, veil, catalog } = seatStand;
        let stopped = false;
        // THE INTENT DOOR: the face's intents plane carries each pinned `face-join` request; this hearth answers only the
        // intents that pin its own atom, through the effect door (`face-join-operation`'s fence). It attaches once the
        // plane and the persona plane resolve in the catalog, and wakes on their own changes alone.
        const intentsBag = personaSiblingBagIds(personaBagIdFor(group))!.intents;
        const faceJoinVia = (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }): Promise<unknown> =>
          faceJoinEffect ? faceJoinEffect((args ?? {}) as Record<string, unknown>, at) : Promise.reject(new VerbRefusal("waking-floor", "face-join: lightAFace before admitting another atom"));
        let doorStop: (() => void) | null = null, doorAttaching = false, doorShutSaid = false;
        const attachDoor = async (): Promise<void> => {
          if (doorStop || doorAttaching || stopped || !daemonAuth.atom) return;
          doorAttaching = true;
          try {
            const [intentsUrl, personaUrl] = [await catalog.urlOf(intentsBag), await catalog.urlOf(personaBagIdFor(group))];
            if (!intentsUrl || !personaUrl) return;
            // THE DOOR READS LIVE AUTHORITY: the face's lineage off this island's own replica of the persona-KEL board (the boot's
            // chain names the face as it stood at boot, and a rotation merged since then must reach the next effect), and each
            // device's standing off the board fold over the island's OWN replicas of the fleet's edge board and the face's edge
            // ledger (the same ledger the vessel's ring keeps), under a witness over those documents and the KEL board. A dyad
            // reader on another shore (the vessel's answer across the port) carries no witness the island can check, so the door
            // never reads through one; the witnessed documents' changes wake it. The fold stands on every shore by intent: it reads
            // only documents this island replicates from the vessel, so no composed reader gates it.
            const kel = daemonAuth.personaKel!;
            if (!kel.board) {
              if (!doorShutSaid) console.log("[daemon] the intent door holds shut: the manifest names no persona-KEL board to read the face's lineage from");
              doorShutSaid = true; return;
            }
            const plane = await ctx.repo.findWithProgress<LarDoc>(intentsUrl as AutomergeUrl).whenReady();
            const personaPlane = await ctx.repo.findWithProgress<LarDoc>(personaUrl as AutomergeUrl).whenReady();
            const kelBoard = await ctx.repo.findWithProgress<LarDoc>(kel.board as AutomergeUrl).whenReady();
            const atom = faceAtom();
            const ownKey = daemonAuth.atom?.key ?? atom.key;
            const ledger = await materializeSharedLarDoc(ctx.repo, edgeLedgerDocUrl(ownKey), "ledger:edge");
            const door = await faceIntentDoorOver(ctx, { group, atom: { key: atom.key, sign: atom.sign }, ownKey, plane, personaPlane, kelBoard,
              kelPrefix: kel.prefix, anchor: daemonAuth.faceAnchor ?? null, fleetRoot: edge.personaRootDid, ledger,
              effects: new Map([["face-join", faceJoinVia]]),
              acting: typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null });
            // THE SHORE KNOWS ITS FACE AND ITS CUSTODY (landing 13): the mounted face's plane and atom seat its vows, and the daemon
            // engine's receipts name it as the worn face.
            vowSeats.set(group, { group, plane, atom: { key: atom.key, sign: atom.sign } });
            leaveDoors.set(group, door);
            seenGroups.add(group);
            seatShoreCustody(ctx, group);
            void flushOwedLeaves();
            registerIntentView = () => {
              if (intentRegistry && !intentRegistry.has("intent-view"))
                intentRegistry.register("intent-view", makeIntentViewReactor(ctx.tw5, intentsBag, async () => (await door.describe()).pane));
              // `kahua-propose` — THE PAGE'S HAND TOWARD A LIFT: this device's atom signs one `kahua-lift` batch over the drafts
              // the daemon top holds, digests only, on this plane; the operator's `lares kahua lift proposal=` binds each body.
              if (intentRegistry && !intentRegistry.has("kahua-propose"))
                intentRegistry.register("kahua-propose", async (args) => {
                  const nonce = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
                  const out = await proposeDraftsToKahua({ group, atom: { key: atom.key, sign: atom.sign }, plane, composite: ctx.composite,
                    titles: pageTitleList(args["titles"]), taint: pageTitleList(args["taint"]),
                    session: typeof args["session"] === "string" && args["session"] ? args["session"] : atom.key, nonce, verbs: faceIntentVerbs() });
                  return { verb: "kahua-propose", id: out.id, cid: out.cid, proposals: out.proposals.map((p) => ({ ...p })) };
                });
              if (intentVerifier) void intentVerifier.verify({ presenter: atom.key, bagUrl: intentsBag, access: "read", channel: "local" })
                .then((proof) => ctx.tw5.setTiddler({ title: INTENT_VIEW_CAP, text: proof.ok ? "1" : "0" }))
                .catch(() => ctx.tw5.setTiddler({ title: INTENT_VIEW_CAP, text: "0" }));
            };
            registerIntentView();
            // THE JOINEE'S HALF: a joined, unseated leaf summons its own seat on this plane, once, pinned to the founding
            // hearth the persona log admitted first ("join = intent; idempotent": the person's fleet join IS the intent). It
            // asks again on every change of the two planes until the seat lands; each answer that is not an issue names itself.
            const summons = makeSeatSummons({
              group, atom: { key: atom.key, sign: atom.sign }, plane, verbs: faceIntentVerbs(),
              seated: () => veil.knowsAgent(group),
              contactCard: async () => { try { return await veil.contactCard(); } catch { return null; } },
              deviceEdge: edge,
              standing: async (device) => standingOfReading(await requireDyadReader(dyadReading, "the seat summons")(edge.personaRootDid, device)),
              // THE VERIFIED PROJECTION names the founding hearth: the face's lineage reads the log, never a raw plane record.
              projection: () => readFace(daemonAuth.personaKel!.chain, daemonAuth.faceAnchor ?? null)?.project(faceRecordsOf([personaPlane.doc()], group) as never, group) ?? null,
              view: async () => (await door.describe()).view,
              log: (message) => console.log(`[daemon] ${message}`),
            });
            let summonsSaid: string | null = null;
            const summon = (): void => {
              void summons.summon().then((answer) => {
                if (answer === "issued" || answer === "seated" || answer === summonsSaid) return;
                summonsSaid = answer;
                console.log(`[daemon] the seat summons waits: ${answer}`);
              }, (error) => console.log(`[daemon] the seat summons faulted: ${String(error)}`));
            };
            heedIntentDoor = () => { void door.heed(); summon(); };
            const wake = (): void => { void door.heed(); summon(); };
            personaPlane.on("change", wake);
            const turnKey = bareKey(atom.key);
            await intentDoors.stand(turnKey, () => door);
            plane.on("change", summon);
            const stopKairos = startKairosBridge(ctx.tw5.$tw.wiki as Parameters<typeof startKairosBridge>[0], atom.key, async (args, digest) => {
              const entry = await buildIntent({ group, signer: atom, verb: "kairos-act", args, nonce: digest,
                audience: { mode: "pinned", atom: atom.key.toLowerCase() }, verbs: faceIntentVerbs() });
              await landIntent(plane, entry);
            }, (message) => console.log(`[daemon] ${message}`));
            summon();
            doorStop = () => { stopKairos(); void intentDoors.drop(turnKey); personaPlane.off("change", wake); plane.off("change", summon); };
          } catch (error) { console.log(`[daemon] the face intent door waits: ${String(error)}`); }
          finally { doorAttaching = false; }
        };
        const doorCatalog = await catalog.handle();
        const doorCatalogWake = (): void => { if (!doorStop) void attachDoor(); };
        doorCatalog.on("change", doorCatalogWake);
        seatStand.onDaemonChange(doorCatalogWake);
        veil.whenDisposed(() => { stopped = true; doorCatalog.off("change", doorCatalogWake); doorStop?.(); });
        void attachDoor();
      }
      // Archive refusal records use the daemon wiki's default writable layer, so attachment precedes them.
      console.log(`[daemon] unbound documents: ${(await unboundMints(ctx.composite)).length} (list them with \`lares vessel unbound\`; nothing removes one)`);
      if (floor.barred) {
        console.log("[daemon] the archive holds shut — the identity archive was NOT re-sealed; every sovereign act waits.");
      }
      // Archive refusal records and operator alerts use the attached daemon working layer. `wardKind`
      // identifies the refusing ward; keyhive stays fs-blind and the record names a `lar:` URI.
      await surfaceFloorRefusals(ctx, floor, null);
      providers.set(bareKey(daemonAuth.atom!.key), { provider: keyhive, group: daemonAuth.personaGroupId! });
      litInputs.set(bareKey(daemonAuth.atom!.key), faceInputsDigest(daemonAuth));
      // THE COMPOSITION'S OTHER FACES LIGHT AFTER THE ISLAND'S EA, each on its own queue and one after another: the daemon wiki
      // answers a read while they light. Each stands in `lighting` until its light ends, and the vessel hears every face's
      // settled word by name (`composed`), lit or refused: it adopted the face lit before the island opened, and no ask of
      // its own stands behind a manifest light.
      // WHAT EACH SIBLING RESTED CROSSES TO THE WORN HIVE ONCE THE ISLAND SENT ITS EA (`ctx.eaSent`): the sibling's cap events rest in custody under
      // its own face, and the worn hive keeps every event it ingests, so the store names the ones still owed and only those
      // cross. The island's ea waits on none of it; the worn face's answers do (`wornHeard`), so a revocation the sibling
      // landed stands in the worn hive before it answers its first ask. The lights queue behind the crossing.
      unmet.clear(); unheard.clear();
      crossing = (async () => {
        await ctx.eaSent;
        for (const face of daemonAuth.joinedFaces ?? []) {
          const key = bareKey(face.atom.key), who = typeof face.handleIndex === "number" ? `h${face.handleIndex}` : key.slice(0, 12);
          try {
            await bootWait(`island-rested-${who}`, "a joined face's rested cap events crossing to the worn hive", (async () => {
              const { owed, rested } = await secretEvents(ctx, face.personaGroupId).beyond(daemonAuth.personaGroupId!);
              if (owed.length > 0) await keyhive.ingestPeerEvents(owed);
              console.log(`[daemon] face ${who}: ${owed.length} of ${rested} rested cap event(s) crossed to the worn hive`);
            })());
          } catch (error) {
            unheard.add(key);
            console.warn(`[daemon] face ${who}: its rested cap events stayed unread (${error instanceof Error ? error.message : String(error)}); the worn face's answers wait on its light`);
          }
          if (!(await keyhive.knowsAgent(key).catch(() => false))) unmet.add(key);
        }
      })().catch(() => {});
      let prior: Promise<void> = crossing;
      for (const face of daemonAuth.joinedFaces ?? []) {
        const key = bareKey(face.atom.key), after = prior;
        lightRefused.delete(key);
        const lit = onFaceQueue(key, async () => {
          await after;
          try { await bootWait(`island-face-${typeof face.handleIndex === "number" ? `h${face.handleIndex}` : key.slice(0, 12)}`, "a joined face's light: its keyhive boot, its bags' registration and its archive's rest", lightJoinedFace(face, ctx)); }
          catch (error) {
            console.warn(`[daemon] face ${face.atom.key} refused: ${String(error)}`);
            lightRefused.set(key, String(error));
            ctx.post(mkDaemonFaceSettled(face.atom.key, "composed", false, String(error)));
            return;
          }
          ctx.post(mkDaemonFaceSettled(face.atom.key, "composed", true));
        }).catch(() => {}).finally(() => {
          if (lighting.get(key) === lit) { lighting.delete(key); unmet.delete(key); unheard.delete(key); }
          // THE WAKING ENDS BY HEEDING THE DOORS: a leave that waited on this face's light waits on a door's next pass, and this
          // call gives it one, whether the face lit or refused.
          void flushOwedLeaves();
        });
        lighting.set(key, lit);
        prior = lit;
        // A SIBLING LIT WITH THE COMPOSITION takes its lit pass behind its light, on its own queue.
        void onFaceQueue(key, async () => {
          if (!litSiblings.has(key)) return;
          try { await standSiblingDoor(face, ctx); }
          catch (error) { console.log(`[daemon] face ${key.slice(0, 12)}… stands no intent door: ${String(error)}`); }
          intentDoors.turn(key);
        });
      }
      // The Kahu predicate stands in the verifier as well: a verb routed into a wiki island clears its cap HERE.
      // The herm's working layer rests in the place's own floor document, so no face's provider registers it: a face lit
      // here clears it at the place's grant (`placeHeldVerifier`), and every other bag asks that face's own provider.
      const mountedKahuVerifier = withKahuReach(
        placeHeldVerifier({ verify: async (args) => {
          const key = bareKey(args.presenter);
          const face = providers.get(key);
          if (!face) {
            // A face whose light refused answers that refusal by name; a face this island never lit holds no provider.
            const refused = lightRefused.get(key);
            return { ok: false, reason: refused !== undefined ? `face-light-refused: face ${key} refused its light (${refused})` : `no provider for face ${key}` };
          }
          return holding(face.provider, faceOwnerVerifier({ face: face.provider, mount: { atomKey: key, placeKey: daemonAuth.placeVerifyingKey } }).verify(args));
        } }, { lit: (presenter) => providers.has(bareKey(presenter)) }),
        kahuReachOf(ctx),
        // THE HOUSEHOLD REALM (operator ruling 2026-12-03, work/edit-not-publish): every face this vessel lit from its own hearth,
        // the mounted one and each sibling, edits house canon; shape and the publish cut stay the Kahu's.
        { householdFace: (presenter) => providers.has(bareKey(presenter)) },
      );
      const mounted = (presenter: string): boolean => bareKey(presenter) === bareKey(daemonAuth.atom!.key);
      intentVerifier = {
        ...mountedKahuVerifier,
        // Fail closed, as the content fence does: a call that names no presenter takes no hand. A sibling edits as the household
        // realm and never borrows the mounted face's Kahu chair for a shape act.
        // EVERY ASK WAITS ON ITS PRESENTER'S LIGHT FIRST: a face still lighting reads lit or refused once its own queue ends.
        kahuReach: async (bagUrl, act, presenter) => {
          await litOrRefused(presenter);
          if (presenter === undefined) throw new VerbRefusal("kahu-reach", `kahu-reach: ${act} names no presenter, so it takes no face's hand into house canon`);
          if (!mounted(presenter) && !(editsCanon(act) && providers.has(bareKey(presenter)))) throw new VerbRefusal("kahu-reach", `kahu-reach: ${act} shapes house canon, which takes the mounted face's Kahu chair; a sibling face edits and holds none here`);
          if (mounted(presenter)) await wornHeard();
          return mountedKahuVerifier.kahuReach!(bagUrl, act, presenter);
        },
        verify: async (args) => {
          await litOrRefused(args.presenter);
          if (args.access === "admin" && isHouseCanonBag(args.bagUrl) && !mounted(args.presenter) && !providers.has(bareKey(args.presenter))) {
            return { ok: false, reason: "kahu-reach: house canon takes a face this vessel lit; a presenter it never lit holds none here" };
          }
          const worn = mounted(args.presenter);
          // The worn hive answers once it has heard every sibling's rested events.
          if (worn) await wornHeard();
          const answer = await mountedKahuVerifier.verify(args);
          // THE WORN FACE'S "NO" WAITS ON A SIBLING IT NEVER MET: that sibling's grant reads only after its light hands over its
          // card, so the ask runs once more then. A "yes" stands: every rested revocation crossed before this answer.
          const owing = worn && !answer.ok ? lightsOf(unmet) : [];
          if (owing.length === 0) return answer;
          await Promise.all(owing);
          return mountedKahuVerifier.verify(args);
        },
      };
      return intentVerifier;
    },

    // NO PEER ADMISSION HERE. A sealed gate (`face-gate`) proves the face key in its Noise finish and sorts the socket
    // itself (`socket-sorter`); the worker vouches no card, device edge or class for a socket.

    // The faceless floor binds a slot document with no Keyhive registration; a seated face registers its own.
    // A binding reads no engine: it may arrive over the composed context (the kernel fills that same object in at the marker).
    resolveBinding: async (composed: ComposedIslandContext, fingerprint: string, recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] }, wikiSlug: string, opts: { readonly mint: boolean } = { mint: true }) => {
      const ctx = composed as IslandContext;
      // AN UNWORN HAT'S OWN DAEMON WIKI (`hatWikiId`): its layers stand off its own light, and a hat that stands shut refuses by name.
      const hat = hatOfWikiId(wikiSlug);
      if (hat !== null) {
        await wakingByKeyId(hat);
        const lit = litByKeyId(hat), face = lit && asLit(lit);
        if (!face || !lit) throw new VerbRefusal("face-not-open", "face-not-open: a face's own daemon wiki answers while that face stands lit, and this one stands shut here");
        return hatLayersOf({
          face, docs: makeLitFaceDocs({ worn: () => asLit(daemonAuth), siblings: litSiblingFaces, state: () => ctx.vesselState ?? null }),
          ...(lit.diskMirrors ? { diskMirrors: lit.diskMirrors } : {}), hearth: hat,
        });
      }
      const slots = slotDocsOf(ctx);
      const bind = (): Promise<SlotBindings> => opts.mint ? slots.bindings(fingerprint, recipeTrace, wikiSlug) : slots.bindings(fingerprint, recipeTrace, wikiSlug, { mint: false });
      // The daemon wiki mounts in no pool island, so no kept spec of it follows a seat.
      if (wikiSlug !== DAEMON_WIKI_SLUG) boundTraces.set(wikiSlug, { fingerprint, recipeTrace });
      const bindings = wikiSlug === DAEMON_WIKI_SLUG ? await bind() : await seatWatchOf(composed).answer(wikiSlug, bind);
      // The first mount mints each slot's bag cap in the same act as its document binding, on the face when seated.
      // A wiki's working bag rides its realm's Document (the working layer adopted it); the daemon wiki's working slot keeps its own.
      // A wiki's PERSONAL bag takes the face's cap too: a face that holds no writer's seat in the working layer writes there.
      for (const kind of (wikiSlug === DAEMON_WIKI_SLUG ? ["working", "draft"] : ["draft", "personal"]) as readonly ("working" | "draft" | "personal")[]) {
        const bag = wikiSlotUri(wikiSlug, kind);
        // A read's binding registers the layers that stand, and no cap for one that does not.
        if (!opts.mint && bindings[`${kind}Url`] === null) continue;
        if (faceDoor() && await kh!.knowsAgent(daemonAuth.personaGroupId!)) await faceDoor()!.mint(bag, "admin");
        else if (kh) await kh.registerBag(bag);
        else floorBags.add(bag);
      }
      // A WIKI'S WORKING DOCUMENT STANDS AT A DERIVED ADDRESS (its realm working layer), stood here after this island asked the
      // vessel for it, and the vessel answered `unavailable`. Its bytes cross with its name (`stood-document`), so the vessel
      // holds the document before its mount reads it. The daemon wiki's device slot mints at a fresh id no peer was asked for.
      if (wikiSlug !== DAEMON_WIKI_SLUG && bindings.workingUrl) {
        const stood = await findOrThrow(ctx.repo, bindings.workingUrl, `${wikiSlotUri(wikiSlug, "working")} (the stood working layer)`);
        return { ...bindings, workingDoc: stoodDocumentBytes(stood) };
      }
      return bindings;
    },

  };
  // THE COMPOSITION ROOTS EVERY BINDING, never the keyhive's readiness. The manifest's daemonAuth names what this vessel composed
  // before any keyhive stands: a face (an atom, a group or a device edge) or none (the floor a herm-relay's stack stands on).
  // Under the floor composition a binding answers the floor's documents at once: no face stands, so the floor stands as the
  // true answer, and the herm wiki alone reads in the clear. Under a face composition CUSTODY COMES FIRST: an absent keyhive means
  // NOT YET, and nothing face-owned reaches an island before the face's holder stands. The keyhive, its holder and the face's seat
  // stand over the composition (`onComposed`, before the daemon's TW5 boot), and a binding waits on the seat reading (that
  // stand's own conclusion, an event), fulfilled where the seat's verdict lands and refused by the stand's own refusal (a Binding
  // Gate that refuses answers every binding by that refusal, never by the floor). So a face wiki's whole boot, its read
  // and its write relation alike (which documents the face owns, its writer seat, its caps), waits on custody alone, never on the daemon's engine.
  const faceComposed = !!(daemonAuth.atom || daemonAuth.personaGroupId || daemonAuth.deviceEdge);
  let seatReadingSettles!: { resolve: () => void; reject: (cause: unknown) => void };
  const seatReading = new Promise<void>((resolve, reject) => { seatReadingSettles = { resolve, reject }; });
  seatReading.catch(() => {});
  let seatRead = false, hermWokeAlone = false;
  /** Stand custody and the seat over this island's context, settling the seat reading on their conclusion (once per context). */
  const seatOver = (ctx: IslandContext): Promise<unknown> => {
    const stood = standSeat(ctx);
    stood.then(() => {
      seatRead = true;
      seatReadingSettles.resolve();
      if (hermWokeAlone) ctx.post(mkDaemonWikiSeatsMoved([HERM_WIKI_SLUG], []));   // the vessel asks again, and the face's layers join the herm
    }, (cause: unknown) => seatReadingSettles.reject(cause));
    return stood;
  };
  const standVerifier = options.verifierFactory!;
  const answerBinding = options.resolveBinding!;
  return {
    ...options,
    facesSettled,
    onComposed: (composed) => {
      if (!faceComposed) return;
      // The kernel never awaits this start: the writable marker and ea read the same memories, and meet any refusal there.
      void seatOver(composed as IslandContext).catch(() => {});
    },
    verifierFactory: (ctx) => {
      // A face composition's seat stood over the composition; a kernel that composed none (a test's ea alone) stands it here.
      if (faceComposed) void seatOver(ctx).catch(() => {});
      return standVerifier(ctx);
    },
    resolveBinding: async (ctx, fingerprint, recipeTrace, wikiSlug, opts) => {
      // THE HERM WAKES WITHOUT A KEY (lar:///ha.ka.ba/memory/rulings/the-herm-wakes-without-a-key): it belongs to the place, so until a
      // seat reads it answers the one layer the place holds. The draft and the personal layer belong to a face and join with it.
      if (faceComposed && !seatRead && isHermWiki(wikiSlug)) {
        hermWokeAlone = true;
        const working = await slotDocsOf(ctx as IslandContext).slotDoc(wikiSlug, "working", { mint: opts?.mint !== false });
        return { personalUrl: null, draftUrl: null, workingUrl: working?.url ?? null };
      }
      if (faceComposed) await seatReading;
      return answerBinding(ctx, fingerprint, recipeTrace, wikiSlug, opts);
    },
  };
}

/**
 * The operator's daemon-island behavior — `operatorDaemonOptions` stood up.
 *
 * The options ride their own door because the wiring pass they carry decides WHICH VERBS A VESSEL OFFERS,
 * and that decision had no witness: `wireWorkerVerbs` is called deep inside `makeDaemonBehavior`'s onEa over
 * a live VerbTable, so nothing could read it without standing a whole daemon. A pass that shapes a vessel's
 * surface deserves to be readable on its own.
 */
export function makeOperatorDaemonBehavior(manifest: IslandMsg_Manifest, extra: DaemonExtra = {}): IslandBehavior {
  return makeDaemonBehavior(operatorDaemonOptions(manifest, extra));
}

/**
 * THE CONTENT FENCE'S OPEN LIST: the daemon verbs that touch no mounted face's material, so a sibling face's session
 * reaches them. Every other verb on the daemon's table refuses a presenter that is not the mounted face
 * (`content-mounted-only`); a new verb stands fenced until it joins this list with its one-line reason.
 */
export const FACE_NEUTRAL_VERBS: Readonly<Record<string, string>> = Object.freeze({
  "ddate": "reads the house calendar off the date its arguments name; reads no clock and closes over no face's key, provider, mint or slot document",
  "realm-clock": "reads the realm's public lease slots off the vessel's daemon layer; closes over no face's key, provider, mint or slot document",
  "realm-feed": "rolls the presenter's own leaf slot on the vessel's daemon layer, its writer bound to the presenter by the face→leaf bond; closes over no face's key, provider, mint or slot document",
});

/**
 * THE INTENT ENTRIES A LIT SIBLING CLEARS: main's store-door entries that word and read a votum on the session face's own plane,
 * under that face's own atom (`intent-issue`, `intent-show`). Where the fence reads a routed entry (one that addresses a wiki,
 * or rides off the local channel: the dispatcher's `admitRouted`), these clear for a lit sibling only while its door stands,
 * so only while its proven planes mount; every other face entry still meets the fence there. A routed entry the fence does not
 * read clears on its session alone, and main binds it to the session's worn face (`worn.ordinal`), never another face.
 */
export const FACE_INTENT_ENTRIES: ReadonlySet<string> = new Set(["intent-issue", "intent-show"]);

/** The bare lowercase hex of a DID claim (`0x…` or bare). */
const bareKey = (did: string): string => did.trim().toLowerCase().replace(/^0x/, "");
/**
 * One digest of what a face's provider boots from: its atom key, group, anchor, KEL, device edge, signer, cabal, bags
 * and address secret (its veil archive rests at this island and never rides a light). Byte fields enter as their own digests, so the digest carries no secret.
 */
function faceInputsDigest(face: Pick<NonNullable<IslandMsg_Manifest["daemonAuth"]>, "atom" | "personaGroupId" | "faceAnchor" | "personaKel" | "deviceEdge" | "signerDid" | "registerBags" | "meshCabalDocIdHex" | "faceAddressSecret"> & Pick<JoinedFaceAuth, "diskMirrors">): string {
  const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
  // Bytes anywhere enter as their digest; key order and the bag list's order carry no meaning.
  const plain = (v: unknown): unknown => v instanceof Uint8Array ? sha256HexBytesSync(v)
    : Array.isArray(v) ? v.map(plain)
    : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
  const fields = {
    atom: face.atom ? bareKey(face.atom.key) : null, group: face.personaGroupId ?? null, anchor: plain(face.faceAnchor ?? null),
    kel: plain(face.personaKel ?? null), edge: plain(face.deviceEdge ?? null), signer: face.signerDid ?? null, cabal: face.meshCabalDocIdHex ?? null,
    bags: [...new Set(face.registerBags)].sort(),
    address: face.faceAddressSecret ? sha256HexBytesSync(encode(face.faceAddressSecret)) : null,
    // A face's mirror grants follow its pet name: a renamed face lights from other inputs, so its grants never go stale.
    mirrors: (face.diskMirrors ?? []).map((m) => `${m.bagId} ${m.mirrorRoot}`).sort(),
  };
  return sha256HexBytesSync(canonicalJsonBytes(fields));
}

/** True for a claim that names a DID or a bare 32-byte key, false for a label that names no face. */
const namesADid = (claim: string): boolean => /^did:/i.test(claim.trim()) || /^[0-9a-f]{64}$/.test(bareKey(claim));

/**
 * Who one verb presents as (see `presenterOf` in `operatorDaemonOptions`). A verb that names a PersonaGroup must name
 * a held face's group, or it refuses by name: a session never falls back silently to another face.
 */
export function presenterFor(input: {
  readonly invocation: { readonly requestedBy: string; readonly args: Readonly<Record<string, unknown>>; readonly face?: string };
  readonly local: boolean;
  readonly auth: Pick<NonNullable<IslandMsg_Manifest["daemonAuth"]>, "placeVerifyingKey" | "atom" | "personaGroupId" | "deviceEdge"> & { readonly holds?: (group: string) => boolean; readonly atomOf?: (group: string) => string | null };
}): string {
  const { invocation, local, auth } = input;
  const claim = invocation.requestedBy;
  const lit = !!(auth.atom && auth.personaGroupId && auth.deviceEdge);
  if (!local || !lit) return claim;
  const named = invocation.args["personaGroup"];
  if (typeof named === "string" && named.length > 0 && named !== auth.personaGroupId && !auth.holds?.(named)) {
    throw new Error(`this vessel wears ${auth.personaGroupId}; name it or wear ${named} first`);
  }
  if (bareKey(claim) !== bareKey(auth.placeVerifyingKey)) return claim;
  if (typeof named === "string" && named.length > 0 && named !== auth.personaGroupId) {
    // A ONE-SHOT NEVER PRESENTS A SIBLING (Sol 407c H4): naming a lit sibling's group presents as it only on a session the
    // vessel's door bound to a face (`invocation.face`); a line with none presents the mount alone.
    if (invocation.face === undefined) throw new VerbRefusal("presenter-rides-a-session", `presenter-rides-a-session: this ask names ${named} with no bound session; a one-shot presents the worn face alone, and a sibling acts on a session of its own`);
    const atom = auth.atomOf?.(named);
    if (!atom) throw new Error(`no atom for held group ${named}`);
    return `0x${bareKey(atom)}`;
  }
  return `0x${auth.atom!.key}`;
}

/** A face's registration that meets `PrekeySecretAbsent` refuses by the face's public atom key (`FaceHoldsNoPrekeySecret`). */
async function namingThePrekey(face: string, register: () => Promise<void>, handle?: number): Promise<void> {
  try { await register(); }
  catch (error) {
    if (error instanceof PrekeySecretAbsent) throw new FaceHoldsNoPrekeySecret(face, error, handle);
    throw error;
  }
}

/**
 * What a recard says once its Archive rests: the face keeps its identity, and each bag whose Document it could not hold gains a
 * fresh one; content sealed under the earlier Document stays unreadable to this face. Bag URIs and the handle only; never a key.
 */
export function recardLine(handle: string, recard: BootDaemonKeyhiveRecard): string {
  if (!recard.stale) return `[daemon] face ${handle} recard: its stand held a live prekey secret, so it lit as it would and nothing was reminted`;
  const lost = recard.reminted.length === 0
    ? "every recorded Document it held stays readable"
    : `${recard.reminted.length} bag Document(s) it held no hand in took fresh Documents, and content sealed under the old ones stays unreadable to this face (share it anew from a stand that holds it): ${recard.reminted.join(", ")}`;
  return `[daemon] face ${handle} recarded: its identity holds, its card minted before its bags and its Archive rests after that card; ${lost}; content a peer sealed to a card whose secret no kept Archive held reads unreadable (ContentKeyNotHeld: its key may still arrive by sync, or its prekey secret was lost, and then that peer shares it anew)`;
}
