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

import { idsCalled } from "@lararium/mesh/place-book";
import { ownEntry, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { repoReach } from "@lararium/mesh/repo-wear";
import {
  makeDaemonBehavior, makeWhereReactor,
  makeTw5Deserializer,
  makeCatalogAccessor, findOrThrow,
  makeDraftReactor,
  makeMemeListReactor, makeMemeProjectReactor, memeVerbOptions, VERB_SURFACE,
  makeWikiFilterReactor, canonFromTheHerm, drawnInTheHerm, makeTiddlerGetReactor, makeWikiRenderReactor, makeWikiParseReactor, makeWikiRenderOutReactor, makeTiddlerPutReactor, makeTiddlerDeleteReactor, makeTiddlerRenameReactor, makeCourseLeaveReactor, makeWikiStatusReactor, makeWikiActionReactor, makeCarrierActReactor, makeEwerPourReactor, makeFilterWatchReactor,
  makeOracleCastReactor, ORACLE_CALL_SEATS, makeCallReactor, TIDDLER_CALL_SEATS, tiddlerCallSource, namesFor, carriesCrossings, foldedDoorArgs, type FaceWikis, statusByAddress, renderByAddress, makeMsgReactor, MSG_CALL_SEATS,
  ddateVerb, makeForgeAshListReactor, FORGE_CALL_SEATS,
  makeWardAlertReactor,
  makeSwitcherStateReactor, makePromoteStateReactor,
  makePersonaStateReactor,
  makeHandStateReactor,
  runLocalVerb, INTENT_VIEW_CAP, MemoryTiddlerStore,
  offerCanonOf, makeCanonLayerReactor, HOUSE_CALL_SEATS, LEAVE_FOR_FACE, seatHouseCards,
  islandShore, wordsOwed, WORDS_OWED_VERB, composeCrossFaceView, enginePool, type EnginePool, type FaceEngine,
  composeWikiEngineSource, wikiEngines, type WikiEngines, type MemeVerbOptions, type TiddlerVerbOptions,
  makeCapVerify, groundOfRecipe, pageBagsOf, type PortShown, type WikiGrantAsk, type VerbContext, type VisitedEngine, type WikiDirectory,
  wikiWearsFace, startKairosBridge,
  askedAtDoor, asksAVisit, bagUriOf, readContainer, CATALOG_SLUG, keepPacks, signerFor, type CallPack, type CallReader,
} from "@lararium/tw5";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import { offerBoardOver, standHouseReads, standJournalRead } from "./house-reads.js";
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { faceAsks } from "./face-ask.js";
import { faceOffer } from "./face-offer.js";
import { faceAction } from "./face-action.js";
import { faceOverrideBases } from "./face-override-bases.js";
import { faceSeatDuties } from "./face-seat-duties.js";
import { workingLayerSeat } from "./working-layer-seat.js";
import { lightAFace, movesASeat, standHouseVerbs, type AnsweredHouse, type HouseFaces } from "./house-verbs.js";
import type { RecipePlugins } from "@lararium/mesh/capability-record";
import { DAEMON_WIKI_SLUG, defaultWritableSlot, daemonFaceCanonBag, hatOfWikiId, hatWikiId, isPlaceWiki, wikiBagUri, wikiSlotKindOf, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { ACTION_VERBS } from "@lararium/mesh/residency-actions";
import { sha256HexBytesSync, canonicalJsonBytes } from "@lararium/mesh/crypto";
import { bootWait } from "@lararium/mesh/boot-wait";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { CATALOG_DOC_URI, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { deviceEdgeDigest } from "@lararium/mesh/device-delegation";
import { censusOf, reachedWikis } from "./reached-wikis.js";
import { openVisitedWorkingLayer, unreached as unreachedRefusal } from "./visited-wiki.js";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { faceWho } from "@lararium/mesh/face-who";
import { isVesselGround } from "@lararium/mesh/register-bags";
import { VesselUnavailable } from "@lararium/mesh/answer-home";
import { wikiAddressOf, type FaceVisits } from "@lararium/mesh/address-fold";
import type { RealmWord } from "@lararium/mesh/island";
import type { LeaveInput, IslandBehavior, IslandContext, DaemonBehaviorOptions, VerbReactor, VerbTable } from "@lararium/tw5";
import type { IslandMsg_Manifest, JoinedFaceAuth, WikiGrant } from "@lararium/mesh/island-protocol";
import type { Hand } from "@lararium/mesh/session-contract";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { CapabilityVerifier } from "@lararium/mesh/capability";

/** Vessel-injected daemon shore the platform entry supplies (node folds the telemetry capture SINK here; a
 *  browser/node entry folds the projection `onBoot` mount so the daemon inherits the wiki render cap).
 *  Forwarded straight to makeDaemonBehavior — the daemon always carries the caps; this makes them live.
 *  Absent → the cap stays inert (sink not wired / no projection mount).
 */
/** A lit face as the island knows it: its ordinal and relation. */
export type { FaceOrdinal } from "./face-votums.js";
/** The wikis that answer in the daemon's island, each by its own road. */
const AWAY_FROM_HOME: ReadonlySet<string> = new Set([DAEMON_WIKI_SLUG, CATALOG_SLUG]);

type DaemonExtra = Pick<DaemonBehaviorOptions, "makeCaptureEngine" | "onBoot" | "runnableHulls"> & {
  /** `hivePort` — this island's way to the hive of each face lit here and to the place's, which all stay at the vessel (`hivesOverPort`): it holds no key of its own. */
  hivePort?: MessagePort;
  /** `shore` — a person's answers at THIS island's disk shore (`lares shore`): the node entry injects the
   *  door that answers from the projector this island mounts (`@lararium/node` `shore-verb.ts`). keyhive
   *  stays fs-blind. Absent (a browser vessel) → the verb never registers. The asker the vessel's door read rides along, so
   *  the acts that settle a shore entry answer a person's hand alone. */
  shore?: (args: Record<string, unknown>, asker?: Hand) => Promise<Record<string, unknown>>;
  /** `shoreList` — every island's disk shore read as one list (`shore-list`), each ask riding the caller's own reach. */
  shoreList?: (args: Record<string, unknown>, ask: (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>) => Promise<Record<string, unknown>>;
  /** `events` — the vessel journal read door (`lares events`). Absent → no journal verb stands. */
  events?: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<Record<string, unknown>>;
  /** `journalAppend` — daemon-owned vessel journal writes from non-daemon islands; the invocation names who placed it. */
  journalAppend?: (args: Record<string, unknown>, invocation: { readonly requestedBy?: string; readonly listenable?: string }) => Promise<Record<string, unknown>>;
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
  /** `slotNotices` — the port this island names each slot's document on (`slot-notice`), ahead of that document's first byte. */
  slotNotices?: SlotNoticeDoor;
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
  realmLabels?: () => ReadonlyArray<RealmWord>;
};

/** A bag a face's PersonaGroup may hold: never the vessel's ground, and never a layer the PLACE holds, which every face shares and none owns. */
export const facesOwnBag = (bag: string): boolean => !isVesselGround(bag) && !PLACE_HELD_BAGS.has(bag);

import { requireDyadReader, type DyadReader } from "./dyad-reader.js";
export { requireDyadReader, type DyadReader } from "./dyad-reader.js";
import { faceBindings, standWornIdentity } from "./face-bindings.js";
import { standFaceIdentity } from "./face-identity-gate.js";
import { hivesOverPort } from "./hive-port.js";
import type { HeldLayer } from "./layer-standing.js";
import { faceHand, type FaceHand } from "./face-hand.js";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import { readLeaseUnderFace, type LeaseFrontier } from "./lease-frontier.js";
import { readFace } from "@lararium/mesh/face-reading";
import { FloorUnavailable } from "@lararium/mesh/floor-registry";
import { type SlotDocResolver } from "./slot-doc-resolver.js";
import { type SlotNoticeDoor } from "./slot-announcer.js";
import { makeLitFaceDocs, makeLitFaceTarget, namedWorkingOver } from "./lit-face-target.js";
import { bootForRecipe, composeCrossFaceViewSource, crossFacePrivateDocs } from "./face-engine-source.js";
import { answerFleetSeatDuties } from "./fleet-seat-duties.js";
import { announceSeatRoll } from "./seat-duty-executor.js";
import { faceJoinEffect, personaPlaneOf, type FaceJoinEffect } from "./face-join-effect.js";
import { faceVotums, type FaceOrdinal } from "./face-votums.js";
import { landIntent } from "@lararium/mesh/intent-entry";
import { buildIntent } from "@lararium/mesh/intent-issue";
import { foldersFollow } from "@lararium/mesh/stands-in";
import { mkDaemonFaceSettled, mkDaemonWikiSeatsMoved } from "@lararium/mesh/island-protocol";
import { PLACE_HELD_BAGS } from "./place-held-verifier.js";
import { crossFaceReactor, faceEngineReactor, faceLaneReactor, type CrossFacePorts, type FaceEnginePorts, type FaceLanePorts } from "./face-lane.js";
/** The verbs a lit sibling reaches on its own lane (`face-lane`). */
export { FACE_LANE_VERBS } from "./face-lane.js";
import { verbGate } from "./verb-gate.js";
import { floorVerifier, faceNamesOf, houseVerifier, wikiGrants } from "./wiki-grants.js";
export { FACE_INTENT_ENTRIES, FACE_NEUTRAL_VERBS } from "./verb-gate.js";
import { unboundMints } from "./resolve-binding.js";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { kahuReachSourceOf, sentinelSeat } from "./kahu-reach-source.js";
import type { KahuReachSource } from "@lararium/mesh/kahu-canon-reach";

/** A daemon boot cannot stand without the daemon wiki's working layer. */
export class WorkingLayerAttachRefusal extends Error {
  constructor(slot: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`[daemon] WorkingLayerAttachRefusal: working layer "${slot}" could not attach (${detail}); nothing here gets deleted: cure the cause this line names, then stand the vessel again.`);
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

export function operatorDaemonOptions(manifest: IslandMsg_Manifest, extra: DaemonExtra = {}): DaemonBehaviorOptions & { readonly facesSettled: () => Promise<void> } {
  const {
    shore, shoreList, events, journalAppend, faceRealms, realmLabels,
    bagTier, recipePlugins, dyadReading, slotNotices, kahuCabal, hivePort, ...daemonExtra
  } = extra;
  const daemonAuth = manifest.daemonAuth;
  const hiveDoor = hivePort ? hivesOverPort(hivePort) : null;
  let clearGate!: () => void;
  let refuseGate!: (reason: Error) => void;
  const gateClear = new Promise<void>((resolve, reject) => { clearGate = resolve; refuseGate = reject; });
  // A faceless island has no binding verdict to wait for.
  if (!daemonAuth?.deviceEdge || !daemonAuth.personaGroupId) clearGate();
  void gateClear.catch(() => undefined);
  if (!daemonAuth) {
    return {
      ...daemonExtra,
      verifierFactory: async () => { throw new WorkingLayerAttachRefusal(defaultWritableSlot(DAEMON_WIKI_SLUG), "daemonAuth absent"); },
      facesSettled: async () => {},
    };
  }

  /** Every face lit in this island, the worn one among them, by bare atom key: its group, and the life its asks hold. */
  const litLives = new Map<string, { readonly life: object; readonly group: string }>();
  // What still holds each lit face (a verify, or a verb past its verify): a drop ends only once these settle.
  const inFlight = new Map<object, Set<Promise<unknown>>>();
  const holding = async <T>(provider: object, pending: Promise<T>): Promise<T> => {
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
  // The mounted face lights from the inputs the vessel handed: this island adds bags of its own to that face's set afterwards.
  const mountedInputs = daemonAuth?.atom ? faceInputsDigest(daemonAuth) : null;
  /** THE LIT SET: every sibling face lit beside the mounted one, by bare atom key (each under its own hive, `litLives`). */
  const litSiblings = new Map<string, JoinedFaceAuth>();
  /**
   * EVERY FACE THE VESSEL HANDED THIS ISLAND, by bare atom key, from the word that hands it until its drop: lit, still lighting, or refused.
   * Its pet name answers for it all that while (`faceNamesOf`), so an ask that names it waits on its light, and only a face no key
   * opens here reads as locked.
   */
  const handed = new Map((daemonAuth.joinedFaces ?? []).map((face) => [bareKey(face.atom.key), face] as const));
  /**
   * THE FACES STILL LIGHTING: each face the composition carried lights after the island's ea, on its own queue, and stands here
   * until that light ends (lit or refused). An ask that names such a face waits on its entry; it never reads the face as shut.
   */
  const lighting = new Map<string, Promise<void>>();
  /** Why a composed face's light refused, by face key, until its next light. */
  const lightRefused = new Map<string, string>();
  /** What ends with this island's stands: each watch a seat or a door opened. */
  const stops: Array<() => void> = [];
  /** Hears each face that lights and leaves once the house's verbs stand. */
  let houseFaces: HouseFaces | null = null;
  /** Every composed face's light has ended, lit or refused. */
  const facesSettled = async (): Promise<void> => { while (lighting.size > 0) await Promise.all([...lighting.values()]); };
  /** The light a composed face still runs, named by its handle index; undefined once it ended or where the composition names none. */
  const wakingByHandle = (handleIndex: number): Promise<void> | undefined => {
    const face = [...handed.values()].find((f) => f.handleIndex === handleIndex);
    return face ? lighting.get(bareKey(face.atom.key)) : undefined;
  };
  /** The same light, named by a hat's key-id (`hatOfWikiId`). */
  const wakingByKeyId = (keyId: string): Promise<void> | undefined => {
    const face = [...handed.values()].find((f) => hearthName(bareKey(f.atom.key)) === keyId);
    return face ? lighting.get(bareKey(face.atom.key)) : undefined;
  };
  /** Wait while `presenter`'s face still lights. */
  const litOrRefused = async (presenter: string | undefined): Promise<void> => { if (presenter !== undefined) await lighting.get(bareKey(presenter)); };
  const lightJoinedFace = async (face: JoinedFaceAuth, ctx: IslandContext): Promise<void> => {
    const key = bareKey(face.atom.key);
    if (litLives.has(key)) {
      if (litInputs.get(key) !== faceInputsDigest(face)) throw new Error(`face-lit-changed: face ${key} stands lit from other keys (anchor, KEL or edge); drop it before it lights again`);
      // WHAT A FACE REACHES GROWS AS ITS PERSON WORKS: a bag or a folder that came since joins the face that stands.
      if (litSiblings.has(key)) litSiblings.set(key, face);
      ownsNow(key, face.registerBags);
      return;
    }
    const handle = typeof face.handleIndex === "number" ? `h${face.handleIndex}` : `${key.slice(0, 12)}…`;
    const lease = await readLeaseUnderFace(ctx.vesselState, face.personaGroupId, readFace(face.personaKel.chain, face.faceAnchor));
    // Each part of the light names its own span, so a slow start says which one it waited on.
    const part = `island-face-${handle.replace("…", "")}`;
    // THE FACE'S OWN HIVE ANSWERS FOR IT, at the vessel: a face the vessel never lit has no door, and the light refuses by that name.
    const door = await bootWait(`${part}-hive`, "the joined face's own hive at the vessel", doorOf(key));
    await bootWait(`${part}-gate`, "the joined face's identity: Gate A, the Binding Gate and the sealed anchor", standFaceIdentity({
      hiveId: door.id, faceVerifyingKey: face.atom.key, personaGroupId: face.personaGroupId,
      faceAnchor: face.faceAnchor, personaKel: face.personaKel, deviceEdge: face.deviceEdge, signerDid: face.signerDid,
      ...(lease.kind === "epoch" ? { expectedEpoch: lease.n } : {}),
      dyad: await requireDyadReader(dyadReading, "the Binding Gate")(face.deviceEdge.personaRootDid, face.deviceEdge.deviceVerifyingKey),
    }));
    // ITS CATALOG OPENS WITHIN THE LIGHT, ahead of every reader: whoever waits on this light (`facesSettled`) then reads which wikis the
    // face holds. A face whose circle has not seated this device begins nothing, as its wikis' layers do (`hatSeats`), and a catalog
    // that will not open yet leaves the face lit: its own daemon wiki's mount asks again.
    const faceSecret = face.faceAddressSecret;
    if (faceSecret) {
      try {
        // Its home then trusts what others shared with it, whichever face sits (`handed-bags`).
        if (await door.knows(bareKey(face.personaGroupId))) await bootWait(`${part}-catalog`, "the joined face's own catalog, which opens through its home", bindings.beginsCatalog(ctx, key, faceSecret));
      } catch (error) { console.warn(`[operator-daemon] face ${handle} lights while its own catalog waits: ${error instanceof Error ? error.message : String(error)}`); }
    }
    litLives.set(key, { life: {}, group: face.personaGroupId });
    litInputs.set(key, faceInputsDigest(face));
    // THE LIT SET: the sibling joins the faces a face-named wave may name, under its own handle index and relation.
    litSiblings.set(key, face);
    hearBook(ctx, face, hearthName(key));
    houseFaces?.faceLit(face);
  };
  // THE BAGS A FACE COMES TO OWN AFTER THIS ISLAND STANDS: the ones its catalog names, and its own layers of each wiki bound here. The
  // worn face's join its own set (the place's, where no face sits), a hat's its own.
  const hatBags = new Map<string, Set<string>>();
  const ownsNow = (key: string, bags: readonly string[]): void => {
    if (key !== bareKey(daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey)) { const held = hatBags.get(key) ?? new Set<string>(); hatBags.set(key, held); for (const bag of bags) held.add(bag); return; }
    const fresh = [...new Set(bags)].filter((bag) => typeof bag === "string" && bag.length > 0 && !ownBags.has(bag));
    for (const bag of fresh) ownBags.add(bag);
    if (fresh.length > 0) (daemonAuth as { registerBags: readonly string[] }).registerBags = [...daemonAuth.registerBags, ...fresh];
  };
  const registerLateFaceBags = async (atomKey: string, bags: readonly string[]): Promise<void> => {
    const key = bareKey(atomKey), known = [daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey, ...(daemonAuth.joinedFaces ?? []).map((face) => face.atom.key), ...litSiblings.keys()];
    if (!known.some((one) => bareKey(one) === key)) throw new Error(`face-bags-foreign: face ${key.slice(0, 12)}… stands not lit here`);
    ownsNow(key, bags);
  };
  const ownBags = new Set<string>(daemonAuth?.registerBags ?? []);
  const placeVerifier = floorVerifier((bag) => ownBags.has(bag));
  // EACH LIT FACE ACTS THROUGH ITS OWN DOOR AT THE VESSEL: this island knows the face's public key alone, and asks by named act.
  const handOf = (key: string): FaceHand => faceHand(key, () => doorOf(key));
  const wornHand = (): FaceHand => {
    if (!daemonAuth.atom || !daemonAuth.personaGroupId || !daemonAuth.deviceEdge) throw new Error("[daemon] face atom absent");
    if (daemonAuth.atom.key !== daemonAuth.deviceEdge.deviceVerifyingKey) throw new Error("[daemon] face atom differs from the device edge");
    return handOf(daemonAuth.atom.key);
  };
  /**
   * WHICH DOCUMENTS EACH WIKI LAYS (`face-bindings`): this island stands the seat, its lift and its watch.
   */
  let seatsPost: IslandContext["post"] | null = null;
  const bindings = faceBindings({
    auth: daemonAuth, siblings: () => litSiblings, hiveDoor, slotNotices, dyadReading,
    owns: (key, bags) => ownsNow(bareKey(key), bags),
    custody: (ctx) => standCustody(ctx as IslandContext),
    layersStand: (ctx) => attachOf(ctx as IslandContext).stood,
    waking: (keyId) => wakingByKeyId(keyId),
    seatsMoved: (slugs, left) => seatsPost?.(mkDaemonWikiSeatsMoved(slugs, left)),
    onStop: (stop) => { stops.push(stop); },
  });
  const { callingFace, catalogOfFace, signsAs, wikisOfFace, wordsOfFaces, slugAtFace, canonHomeAt, canonHomeOf, wornCanonHome, asLit, litSiblingFaces, litFaceOf, doorOf, restsWith, hatSlotsOf, litDaemonDocs, recipeAtFace, layerOfFace,
    announced, slotDocsOf, ownSlotsOf, standSeat, seatOver, faceComposed } = bindings;
  const asks = faceAsks(daemonAuth, callingFace, lightAFace);

  /** The worn face's home setting may hold its own word for a wiki; a house with no face open reads it as it stands. */
  const homeNamed = (ctx: IslandContext) => async (said: string): Promise<string> =>
    typeof daemonAuth.handleIndex === "number" ? slugAtFace(ctx, daemonAuth.handleIndex, said) : said;

  // THE KAHU PREDICATE'S SOURCE, asked at access of the face that asks: the shore's board, and that face's own seat on the cabal's
  // sentinel store as its own hive reads it. An ask that names no face, or one this island holds unlit, finds no chair.
  const kahuReachOf = (ctx: IslandContext): KahuReachSource => async (presenter) => {
    const face = presenter === undefined ? null : callingFace({ presenter }), atom = face?.atom;
    if (!face || !atom || !litLives.has(bareKey(atom.key))) return null;
    const { personaGroupId, meshCabalDocIdHex } = face;
    return await kahuReachSourceOf({
      board: kahuCabal?.(ctx), personaGroupId, meshCabalDocIdHex,
      sentinelMember: async () => personaGroupId && meshCabalDocIdHex ? sentinelSeat(await doorOf(bareKey(atom.key)), personaGroupId, meshCabalDocIdHex) : false,
      // THE HOUSEHOLD EDIT CAP (work/edit-not-publish): a face lit from this vessel's own hearth edits canon.
      householdFace: () => true,
    })?.(presenter) ?? null;
  };

  // A house canon bag's live document, named by the Kahu realm's bag entry in this vessel's catalog. Naming it asks
  // nothing (a copy OUT of canon reads it); every write clears the Kahu predicate before access resolves.
  const realmCanonUrlOf = (ctx: IslandContext) => async (bagUri: string): Promise<string | null> =>
    ctx.catalogUrl ? realmStandingDocUrl((await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, null).handle()).doc(), bagUri) : null;

  /** The face-join effect the intent door runs for a pinned `face-join` intent; the daemon-doc summons route carries no such verb. */
  let faceJoin: FaceJoinEffect | null = null;
  /** The grant for one ask in one wiki, over the door's own recipe and address reads. */
  let grantOf: ((slug: string, ask: WikiGrantAsk, hat?: string) => Promise<WikiGrant>) | null = null;
  let shownTo: (() => Promise<PortShown>) | null = null;
  /** A PAGE THAT ASKS BEFORE THE VERBS STAND WAITS FOR THEM: a page opens as soon as its island answers, ahead of this island's own
   *  wiring. An island whose wiring faults ends, and every page's port ends with it. */
  let verbsStand!: () => void;
  const verbsWired = new Promise<void>((stand) => { verbsStand = stand; });
  let intentRegistry: VerbTable | null = null;
  let intentVerifier: CapabilityVerifier | null = null;
  let paintIntentCap: (() => void) | null = null;
  /** Each lit face's own door for what it vowed (`face-votums`): it pays through this island's table. */
  const vota = faceVotums<IslandContext>({
    auth: daemonAuth, siblings: () => litSiblings, callingFace: (at) => callingFace(at), signsAs: (...asked) => signsAs(...asked), doorOf: (key) => doorOf(key), dyadReading, handOf,
    // A DEVICE JOINS THE FACE IT NAMES: each lit face's door seats it in that face's own circle, whoever stands worn.
    effectsOf: (ctx, face) => {
      const join = faceJoinEffect({ repo: ctx.repo, auth: face, doorOf: (key) => doorOf(key), hand: () => handOf(face.atom.key), lease: () => readLeaseUnderFace(ctx.vesselState, face.personaGroupId, readFace(face.personaKel.chain, face.faceAnchor)), dyadReading,
        plane: async () => face.facePlanes ? await findOrThrow(ctx.repo, face.facePlanes.persona, "the joined face's persona plane") : null });
      return new Map([["face-join", (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }) => join((args ?? {}) as Record<string, unknown>, at)]]);
    },
    petOf: (face) => Object.keys(faceRealms?.({ caller: face, others: [] }).own ?? {})[0] ?? null,
    stands: (key) => litLives.has(key),
    runs: (verb) => intentRegistry?.get(verb) !== undefined && intentVerifier !== null,
    run: (ctx, invocation, atomKey) => runLocalVerb(invocation, { daemon: ctx.composite, registry: intentRegistry!, verifier: intentVerifier!, presenterOf: () => atomKey, localOf: () => true }),
    edits: (presenter, bagUrl) => intentVerifier!.verify({ presenter, bagUrl, access: "edit", channel: "local" }),
    wornWrites: async (ctx, bag) => {
      if (ctx.composite.writableStoreForBag(bag) !== null) return true;
      // A NAMED WIKI'S WORKING LAYER stands in no layer of the daemon wiki: the seat the worn face holds there answers.
      const slot = wikiSlotOf(bag);
      return slot?.kind === "working" && slot.slug !== DAEMON_WIKI_SLUG && daemonAuth.handleIndex !== undefined
        && (await visitedSeatOf(ctx)(daemonAuth.handleIndex, slot.slug)).layer.writes;
    },
    laneOf: (ctx, handleIndex, bag) => litFaceTargetOf(ctx)(handleIndex, bag),
    hold: (key, pending) => { const life = litLives.get(key)?.life; return life ? holding(life, pending) : pending; },
    evict: (ctx, ids) => { for (const id of ids) void ctx.repo.removeFromCache(id as never).catch(() => {}); },
    onStop: (stop) => { stops.push(stop); }, log: (line) => console.log(`[daemon] ${line}`),
  });
  /** Whether the face this island mounts asks, by the presenter its door settled. */
  const wearsMount = (at: { readonly presenter?: string }): boolean => callingFace(at) === daemonAuth;
  /**
   * EACH LIT FACE'S NAMES BOOK, HEARD WHILE IT STANDS, by face key. `named` settles once it first answers here, or opens for none; `waits` says
   * it still travels to this device, as on one that just joined; `stop` ends the hearing as that face leaves.
   */
  const booksHeard = new Map<string, { readonly handleIndex: number | undefined; named: Promise<void>; waits: boolean; stop: () => void }>();
  /** `hat`: the key-id this face's own wikis run under; none for the face an island boots as its one. */
  const hearBook = (ctx: IslandContext, face: JoinedFaceAuth | typeof daemonAuth, hat?: string): void => {
    const key = face.atom ? bareKey(face.atom.key) : null;
    if (key === null || !hiveDoor || !face.faceAddressSecret) return;
    booksHeard.get(key)?.stop();
    let left = false, ends = (): void => {};
    const heard = { handleIndex: face.handleIndex, named: Promise.resolve(), waits: false, stop: (): void => { left = true; ends(); } };
    booksHeard.set(key, heard);
    const inHat = (id: string): string => hat === undefined ? id : hatWikiId(hat, id);
    heard.named = canonHomeAt(ctx, key, () => face.faceAddressSecret).book.watch((_words, came, stands, homes) => {
      if (left) return;
      heard.waits = !came;
      // THE FOLDER FOLLOWS THE PAGE: an edit of a names page moves its wiki, so the vessel hears each one that stands in a single realm. Two moves made apart wait for a person.
      const at = foldersFollow(stands, homes), moved = Object.fromEntries(Object.entries(at).map(([id, realm]) => [inHat(id), realm]));
      if (came && Object.keys(at).length > 0) ctx.post(mkDaemonWikiSeatsMoved([], [], [], {}, moved, homes.filter((id) => at[id] !== undefined).map(inHat)));
    }).then((stop) => { ends = stop; if (left) stop(); })
      .catch((error: unknown) => { if (!left) console.warn(`[names] ${faceWho(face.handleIndex ?? 0)}: its names book did not open: ${String(error)}`); });
  };
  /**
   * The face that asks brings its own book and its own catalog's wikis to the address fold, once its words have arrived: a call that comes right after its light waits for them, so a name the person gave never reads as unknown.
   */
  const wikisOfAsker = (ctx: IslandContext) => async (at: { readonly presenter?: string }): Promise<FaceWikis | null> => {
    const face = callingFace(at), handleIndex = face?.handleIndex;
    if (face?.atom) await booksHeard.get(bareKey(face.atom.key))?.named;
    const asks = typeof handleIndex === "number" ? handleIndex : daemonAuth.handleIndex;
    return typeof asks === "number" ? wikisOfFace(ctx, asks).catch(() => null) : null;
  };
  /**
   * A LIT FACE RECEIVES VISITS: each lit face's CROSS-FACE VIEW (`composeCrossFaceView`), composed on the first visit over that
   * face's daemon canon, the layer its daemon wiki saves in and the shared slots (never a private layer), laid read-only, and
   * closed when the face drops or no visit touched it for the cold span. The worn face's view reads the documents its island
   * mounted; a sibling's the documents its own wear named.
   */
  let crossFaceViews: EnginePool<number, FaceEngine> | null = null;
  const crossFaceViewsOf = (ctx: IslandContext): EnginePool<number, FaceEngine> => (crossFaceViews ??= enginePool<number, FaceEngine>(async (handleIndex) => {
    const worn = asLit(daemonAuth);
    const face = worn !== null && worn.handleIndex === handleIndex ? worn : litSiblingFaces().find((f) => f.handleIndex === handleIndex) ?? null;
    if (face === null) return null;
    // PRIVATE BY DOCUMENT: every document a personal binding names here, which the view refuses whatever label binds it;
    // a deny set that could not read whole refuses the view (fail closed).
    const guard = await crossFacePrivateDocs({ daemon: ctx.composite.hasBag(DAEMON_BAG_ID) ? ctx.composite.storeForBag(DAEMON_BAG_ID) : null });
    return composeCrossFaceView(await composeCrossFaceViewSource({
      face, recipe: ctx.recipe, bootSet: ctx.bootSet, resolveByCid: ctx.resolveByCid,
      docs: makeLitFaceDocs(litDaemonDocs(ctx)),
      shared: (slot) => ctx.handles.get(slot) ?? null,
      open: async (url, bag) => await findOrThrow(ctx.repo, url, `${bag} (${faceWho(handleIndex)}, its own layer, visited)`) as never,
      // Only the worn face's own view reads the documents this island mounted: a sibling's never borrows the mount's.
      worn: face === worn ? (slot) => ctx.handles.get(slot) ?? null : null,
    }), { privateDocs: guard.docs, unread: guard.unread });
  }));
  /**
   * A WIKI THAT ANSWERS IN THIS ISLAND STANDS IN ITS OWN ENGINE (`wiki-engine`): the herm, the forge, the TW5 docs, a visited wiki, and
   * every wiki where the vessel wakes no island for a door (`atHome` names the rest). Each engine stands
   * composed on its first ask over that wiki's recipe as the worn face sees it (canon by reference, the shared working layer,
   * its own personal layer) through the meme door's own reaches, booted from the island's own boot set, and closed
   * when cold. The mount never changes on this island, so the engines answer its face alone; each engine's floor follows the
   * island's live floor swap.
   */
  let namedWikiEngines: WikiEngines | null = null;
  const namedWikiEnginesOf = (ctx: IslandContext, reaches: Pick<MemeVerbOptions, "recipeOf" | "slotStore" | "writeSlot" | "reach">): WikiEngines =>
    (namedWikiEngines ??= wikiEngines((slug, need) => {
      return composeWikiEngineSource({
        recipeOf: reaches.recipeOf ?? (async () => null),
        slotStore: reaches.slotStore ?? (async () => null),
        ...(reaches.writeSlot ? { writeSlot: reaches.writeSlot } : {}),
        userIdOf: (at) => slotDocsOf(ctx).userId(at),
        ...(reaches.reach ? { reach: (key: string, bag: string) => reaches.reach!(key, bag) } : {}),
        // The floor's own entries for each house canon bag: the engine lays them beneath the live canon document, and follows
        // each live swap of this island's floor.
        ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
        ...(ctx.floorSwapped ? { floorSwapped: ctx.floorSwapped } : {}),
        catalog: async () => (ctx.catalogUrl ? (await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl).homeStoreOf?.(CATALOG_DOC_URI)) ?? null : null),
        held: (slot) => ctx.handles.get(slot) ?? null,
        boot: (recipe) => bootForRecipe(ctx, recipePlugins, recipe),
        ...(ctx.hearth ? { hearth: ctx.hearth } : {}),
        // A NAMED WIKI'S PUT RESTS (talos.crest.rests-then-burns): its documents ride this island's Repo, so the island's own
        // receipt asker answers for them, naming the heads this Repo holds; a run fact then outlives a vessel restart.
        flush: (ids: readonly string[]) => ctx.repo.flush([...ids] as never[]),
      }, slug, need);
    }, reaches.writeSlot ? { seatOf: reaches.writeSlot } : {}));
  /**
   * A LIT FACE'S NAMED WIKI RECEIVES A VISIT (`B@notes/x`, the prefix naming no asker): the wiki composes under THAT face's own
   * catalog half (its recipe and canon reaches) and the layer it stands in, never the worn face's. Every face owns a working
   * layer of every wiki but the place's own (`cross-face-wiki-unseated` there), and its personal layer never lays (`cross-face-private`). Where this house cannot open the face's catalog
   * half or compose the wiki, `cross-face-wiki-unreached` names that gap, which says nothing of what the face holds.
   * The engine lays read-only, opens the catalog half for reading alone (nothing writes it), and closes with the face.
   */
  /** EACH LIT FACE READS ITS OWN CATALOG at `lar://catalog/`: one engine a face, over that face's entries, closed as the face leaves. */
  const litCatalogs = new Map<number, WikiEngines>();
  const litCatalogOf = (ctx: IslandContext, face: number): WikiEngines => {
    const held = litCatalogs.get(face);
    if (held) return held;
    const engines = wikiEngines((slug, need) => composeWikiEngineSource({
      recipeOf: async () => null, slotStore: async () => null, boot: (recipe) => bootForRecipe(ctx, recipePlugins, recipe),
      catalog: async () => {
        const url = litFaceOf(ctx, face).catalogUrl;
        return url === null || !ctx.catalogUrl ? null : await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, url).homeStoreOf?.(CATALOG_DOC_URI) ?? null;
      },
    }, slug, need));
    litCatalogs.set(face, engines);
    return engines;
  };
  const visitedWikis = new Map<string, { readonly face: number; readonly slug: string; readonly engine: Promise<FaceEngine | null> }>();
  const dropVisitedWikis = async (leaves: (held: { readonly face: number; readonly slug: string }) => boolean): Promise<void> => {
    for (const [key, held] of [...visitedWikis]) {
      if (!leaves(held)) continue;
      visitedWikis.delete(key);
      await (await held.engine.catch(() => null))?.close().catch(() => {});
    }
  };
  /** What a lit face's own catalog and the house's floor name between them: recipes, layers and canon. */
  const reachesOf = (ctx: IslandContext, catalogUrl: string) => memeVerbOptions({ composite: ctx.composite, tw5: ctx.tw5, repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: catalogUrl, floorUrl: ctx.floorUrl, ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}) }, async () => null, realmCanonUrlOf(ctx));
  /**
   * THE LAYER A LIT FACE STANDS IN FOR A NAMED WIKI (`layerOfFace`), read at each ask since a seat may move: the one read the visit
   * and the leave share. A shut face refuses `face-not-open`; a layer the place holds, and a wiki no recipe this face reads names, refuse `cross-face-wiki-unseated`.
   */
  const visitedSeatOf = (ctx: IslandContext) => async (handleIndex: number, said: string) => {
    // A visit to a face still lighting waits on that light, then reads who stands.
    await wakingByHandle(handleIndex);
    const lit = litFaceOf(ctx, handleIndex), slug = await slugAtFace(ctx, handleIndex, said);
    const unreached = (why: string): VerbRefusal => unreachedRefusal(handleIndex, slug, why);
    // A working layer the place holds belongs to no face, so no face holds a seat to leave words in.
    if (isPlaceWiki(slug)) throw new VerbRefusal("cross-face-wiki-unseated", `cross-face-wiki-unseated: the working layer of ${slug} belongs to the place, never to ${faceWho(handleIndex)}; leave the words in that face's daemon wiki. Nothing ran.`);
    let layer: HeldLayer, named: boolean;
    try {
      layer = await layerOfFace(ctx, lit)(slug);
      named = layer.owner !== null || lit.catalogUrl === null || await reachesOf(ctx, lit.catalogUrl).recipeOf?.(slug) != null;
    } catch (cause) { throw unreached(`its layer could not be read (${cause instanceof Error ? cause.message : String(cause)})`); }
    // Every slug computes an address, so the recipe alone says whether a wiki of that name stands for this face.
    if (!named) throw new VerbRefusal("cross-face-wiki-unseated", `cross-face-wiki-unseated: ${faceWho(handleIndex)} holds no wiki named ${slug} that this device has heard of. Nothing ran.`);
    return { lit, layer, slug };
  };
  const visitedWikiOf = (ctx: IslandContext) => async (handleIndex: number, said: string): Promise<Pick<FaceEngine, "tw5" | "composite">> => {
    await wakingByHandle(handleIndex);
    const { lit, layer, slug } = await visitedSeatOf(ctx)(handleIndex, said);
    const unreached = (why: string): VerbRefusal => unreachedRefusal(handleIndex, slug, why);
    const key = `${handleIndex}\u0000${slug}`;
    const standing = visitedWikis.get(key);
    if (standing) {
      const engine = await standing.engine;
      if (engine !== null) return engine;
    }
    if (lit.catalogUrl === null) throw unreached("this island holds no address secret of that face, so its catalog half cannot be named");
    const catalogUrl = lit.catalogUrl;
    const composing = (async (): Promise<FaceEngine | null> => {
      const reaches = reachesOf(ctx, catalogUrl);
      const source = await composeWikiEngineSource({
        recipeOf: reaches.recipeOf ?? (async () => null),
        // Only the shared working layer lays, the one this face stands in; the personal layer answers none.
        slotStore: async (_slug, kind, bag) => {
          if (kind !== "working") return null;
          // A working layer nobody began holds no words, so the visit reads the wiki's canon alone.
          if (layer.owner === null && !await restsWith(lit.key)(layer.url)) return null;
          const handle = await openVisitedWorkingLayer({
            handleIndex, slug, url: layer.url, announce: (w, url) => announced(w, "working", url), rests: restsWith(lit.key),
            open: (url) => findOrThrow(ctx.repo, url, `${bag} (the working layer ${faceWho(handleIndex)} holds of ${slug}, visited)`),
          });
          return new AutomergeDocStore(handle as never, bag);
        },
        ...(reaches.reach ? { reach: (k: string, bag: string) => reaches.reach!(k, bag) } : {}),
        ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
        ...(ctx.floorSwapped ? { floorSwapped: ctx.floorSwapped } : {}),
        held: (slot) => ctx.handles.get(slot) ?? null,
        boot: (recipe) => bootForRecipe(ctx, recipePlugins, recipe),
      }, slug, { mint: false });
      if (source === null) return null;
      // PRIVATE BY DOCUMENT, as the daemon wiki's view: no binding stands on a document a personal binding names.
      const guard = await crossFacePrivateDocs({ daemon: ctx.composite.hasBag(DAEMON_BAG_ID) ? ctx.composite.storeForBag(DAEMON_BAG_ID) : null });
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
  /** A bag one lit face alone holds (the canon of its daemon wiki), which no registry names; null for a wiki's layers and for anybody else's. */
  const ownStoreOf = (ctx: IslandContext, face: number) => async (bag: string): Promise<LarTiddlerStore | null> => {
    if (/\/wikis\//.test(bag)) return null;
    const own = await litFaceTargetOf(ctx)(face, bag);
    return own !== null && own.owner === face ? own.store : null;
  };
  /** A bag the face's own catalog names, one it made or one lent to it: its store alone. That face's own reach still decides each read and write. Null for a wiki's layers
   *  and for the bag a wiki publishes as its canon: a page reaches that one by a promotion, never by a save that names it. */
  const madeBagOf = async (ctx: IslandContext, face: number, bag: string): Promise<LarTiddlerStore | null> => {
    if (!ctx.catalogUrl || /\/wikis\//.test(bag)) return null;
    const own = litFaceOf(ctx, face), held = ownEntry((await catalogOfFace(ctx, own))?.doc()?.tiddlers, bag) as StoredLarRecord | undefined;
    if (held === undefined || storedDeleted(held)) return null;
    const word = bag.slice(bag.lastIndexOf("/") + 1);
    if (bag === wikiBagUri(word) && await recipeAtFace(ctx, face, word) !== null) return null;
    return await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, own.catalogUrl).storeOf(bag);
  };
  const litFaceTargetOf = (ctx: IslandContext) => {
    return makeLitFaceTarget({
      ...litDaemonDocs(ctx),
      wornStore: (bag) => ctx.composite.hasBag(bag) ? ctx.composite.storeForBag(bag) : null,
      storeOf: async (url, bag) => new AutomergeDocStore(await findOrThrow(ctx.repo, url, `${bag} (a lit face's own layer)`) as never, bag),
      // THE VISIT'S OWN LAYER: the engine the visit composes for that face and wiki carries the working layer its seat opens; no seat refuses there.
      namedWorking: namedWorkingOver({
        // THE FIRST WORD BEGINS A LAYER, whoever says it: making a wiki begins none, so a page left there ahead of its owner's first save
        // begins the owner's own, by the road their own save takes. A layer another maker shared waits until it comes.
        seat: async (face, said) => {
          const held = await visitedSeatOf(ctx)(face, said), lit = [...litSiblings.values()].find((one) => one.handleIndex === face);
          if (lit && held.layer.owner === null && held.layer.writes) await hatSlotsOf(ctx, lit).slotDoc(held.slug, "working", { mint: true });
          return held;
        },
        open: async (face, slug, bag, url) => new AutomergeDocStore(await openVisitedWorkingLayer({
          handleIndex: face, slug, url, announce: (w, url) => announced(w, "working", url), rests: restsWith(litFaceOf(ctx, face).key),
          open: (url) => findOrThrow(ctx.repo, url, `${bag} (the working layer ${faceWho(face)} holds of ${slug}, left in)`),
        }) as never, bag),
      }),
    });
  };
  /**
   * THE DAEMON WIKI'S TWO LAYERS, each at the address the worn face's private name computes (`SlotDocResolver`), or the floor's own
   * with no face. The daemon island mounts them over its composition once custody stands: the working layer its saves land in
   * (`defaultWritableSlot`) first, so a stand that fails names the layer the words need. The routing writes a draft beside
   * its page and the face layout's story list to the personal layer (`current-wiki-personal`).
   *
   * A FLOOR THAT CANNOT SEAL FAILS CLOSED: a floor whose rest key does not stand (a locked hearth, a herm) names no document and mints
   * none, and a face's layer waits the same way on a home the vessel cannot open. The layer then rests in this island's memory
   * alone: no document, no rest, no sync, gone at the next composition. Every keyed act still refuses by name.
   */
  const lightComposed = (ctx: IslandContext): void => {
    // THE COMPOSITION'S OTHER FACES LIGHT AFTER THE ISLAND'S EA, each on its own queue and one after another: the daemon wiki
    // answers a read while they light. Each stands in `lighting` until its light ends, and the vessel hears every face's
    // settled word by name (`composed`), lit or refused: it adopted the face lit before the island opened, and no ask of
    // its own stands behind a manifest light.
    let prior: Promise<void> = Promise.resolve(ctx.eaSent);
    for (const face of daemonAuth.joinedFaces ?? []) {
      const key = bareKey(face.atom.key), after = prior;
      lightRefused.delete(key);
      // Its light and its door open as one: a leave that names this face waits for both.
      const opened = vota.opens(face.personaGroupId);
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
        if (lighting.get(key) === lit) lighting.delete(key);
        // THE WAKING ENDS BY HEEDING THE DOORS: a leave that waited on this face's light waits on a door's next pass, and this
        // call gives it one, whether the face lit or refused.
        void vota.flush();
      });
      lighting.set(key, lit);
      prior = lit;
      // A SIBLING LIT WITH THE COMPOSITION takes its lit pass behind its light, on its own queue.
      void onFaceQueue(key, async () => {
        if (!litSiblings.has(key)) return;
        try { await vota.standSibling(face, ctx); }
        catch (error) { console.log(`[daemon] face ${key.slice(0, 12)}… stands no intent door: ${String(error)}`); }
        vota.doors.turn(key);
      }).finally(opened);
    }
  };
  const standHouseVerifier = (ctx: IslandContext): CapabilityVerifier => {
    // The Kahu predicate stands in the verifier as well: a verb routed into a wiki island clears its cap HERE.
    intentVerifier = houseVerifier({
      ctx, auth: daemonAuth, bindings, siblings: () => litSiblings, stands: (key) => litLives.has(key), settled: litOrRefused,
      lightRefused: (key) => lightRefused.get(key),
      owns: (key, bag) => daemonAuth.atom !== undefined && key === bareKey(daemonAuth.atom.key) ? ownBags.has(bag) : hatBags.get(key)?.has(bag) === true,
      kahuReach: kahuReachOf(ctx),
    });
    const house = intentVerifier;
    if (daemonAuth.atom) return house;
    // NOBODY SITS: an ask no lit face presents answers from the place's own ground, and each lit face answers for itself.
    return { ...house, verify: async (args) => {
      await litOrRefused(args.presenter);
      return args.presenter !== undefined && litLives.has(bareKey(args.presenter)) ? house.verify(args) : placeVerifier.verify(args);
    } };
  };
  const attachDaemonLayers = async (ctx: IslandContext): Promise<void> => {
    const slug = ctx.recipe.wikiSlug;
    for (const kind of ["working", "personal"] as const) {
      const bag = wikiSlotUri(slug, kind);
      try {
        if (ctx.composite.hasBag(bag)) continue;
        let resolved: Awaited<ReturnType<SlotDocResolver["slotDoc"]>>;
        try { resolved = await slotDocsOf(ctx).slotDoc(slug, kind); }
        catch (cause) {
          if (!(cause instanceof VesselUnavailable || cause instanceof FloorUnavailable)) throw cause;
          await ctx.standLayers!([{ slot: bag, store: new MemoryTiddlerStore(bag) }]);
          ownBags.add(bag);
          console.log(`[daemon] ${kind} layer held in memory at the floor (${cause.refusal}): nothing it holds rests`);
          continue;
        }
        if (!resolved) throw new Error(`the ${kind} layer did not resolve`);
        const url = resolved.url;
        const handle = await bootWait(`island-${kind}-doc`, `the daemon wiki's ${kind} layer, hydrating from the store`, findOrThrow(ctx.repo, url, `${bag} (the daemon wiki's ${kind} layer)`),
          (opened) => `${Object.keys((opened.doc() as LarDoc | undefined)?.tiddlers ?? {}).length} record(s)`);
        await ctx.standLayers!([{ slot: bag, handle }]);
        ownBags.add(bag);
      } catch (cause) {
        if (cause instanceof WorkingLayerAttachRefusal) throw cause;
        throw new WorkingLayerAttachRefusal(bag, cause);
      }
    }
    const signs = await slotDocsOf(ctx).userId(slug);
    if (signs !== null) await ctx.signAs?.(signs);
    const saves = defaultWritableSlot(slug);
    if (ctx.composite.defaultWritableBagId() !== saves) throw new WorkingLayerAttachRefusal(saves, new Error("the daemon wiki's saves land in no layer of its own"));
    console.log(`[daemon] layers attached; saves land in ${saves}`);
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
  type WorkingStand = void;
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
      await bootWait("island-layers", "the daemon wiki's three layers (each one's address, its document, its registration)", attachDaemonLayers(ctx));
      attachOf(ctx).settle();
      return custody;
    })();
    writableStands.set(ctx, fresh);
    return fresh;
  };
  const standCustodyOnce = (ctx: IslandContext): Promise<WorkingStand> => (async () => {
      // THE BINDING GATE'S OWN LEASE READ — the same fold, done once here (boot only re-runs the gate at
      // boot, so a single read at this moment is exactly as fresh as the gate itself). An UNAVAILABLE frontier
      // threads no epoch, and the gate refuses a persona-bound boot on it.
      const bindingGateLease = await readLeaseEpoch(ctx.vesselState);
      if (bindingGateLease.kind === "unavailable" && daemonAuth.personaGroupId) {
        console.log(`[daemon] Binding Gate lease read: current lease frontier unavailable (${bindingGateLease.why})`);
      }
      try {
        // THE WORN FACE'S OWN HIVE ANSWERS FOR IT, at the vessel; this island holds no key of it.
        await standWornIdentity({ auth: daemonAuth, doorOf, lease: bindingGateLease, dyadReading });
      } catch (error) {
        const cause = error instanceof Error ? error.message : String(error);
        // A persona-bound boot that does not complete refuses the face, whichever step refused it.
        if (daemonAuth.deviceEdge && daemonAuth.personaGroupId) {
          ctx.post({ type: "gate:refused", cause });
          refuseGate(new Error(cause));
        }
        throw error;
      }
      if (daemonAuth.deviceEdge && daemonAuth.personaGroupId) {
        ctx.post({ type: "gate:clear", edgeDigest: deviceEdgeDigest(daemonAuth.deviceEdge), personaRoot: daemonAuth.deviceEdge.personaRootDid });
        clearGate();
      }
  })();

  const options: DaemonBehaviorOptions = {
    ...daemonExtra, // the vessel-injected telemetry capture SINK flows through (idempotent cap → live)
    faceIntents: true,
    // WHO A VERB PRESENTS AS. The vessel's presence channel (the 0600 rendezvous) carries a session, and a session
    // wears the face this island mounts (session model): authority comes from the channel, never from the unsigned
    // `requestedBy` claim. With a face lit, a local verb that names this place presents as the mounted face's atom;
    // at the floor the place presents as itself and reaches floor acts only. A claim naming any other DID stays that
    // DID, so the verifier judges it as the stranger it is, and a synced summons never borrows the local channel.
    islandOf: (slug, presenter) => litSiblings.has(bareKey(presenter)) && !isPlaceWiki(slug) && hatOfWikiId(slug) === null ? hatWikiId(hearthName(presenter), slug) : slug,
    presenterOf: (invocation, local) => presenterFor({ invocation, local, auth: { ...daemonAuth, holds: (group) => [...litLives.values()].some((face) => face.group === group), atomOf: (group) => [...litLives.entries()].find(([, face]) => face.group === group)?.[0] ?? null } }),
    signsAs: async (ctx, presenter, bound, slug) => bound || wearsMount({ presenter }) ? signsAs(ctx, { presenter }, slug) : null,
    // Sovereign-worker data-plane: register the read-only reactors in-worker over the
    // IslandContext composite (verify-then-delegate gate inherited); the residency
    // ACTION reactors register alongside them below.
    wireWorkerVerbs: (registry, ctx: IslandContext, cross, house) => {
      intentRegistry = registry;
      paintIntentCap?.();
      const kahuReach = kahuReachOf(ctx);
      // `where` reaches every registered bag across both oracle planes by ACCESS
      // (access≠load) — the daemon queries all bags, mounts none. resolve stays
      // cascade-scoped.
      // THE FACE THAT ASKS LENDS ITS OWN CATALOG AND LAYERS, its daemon wiki's among them; an ask with no face reads what the place holds.
      registry.register("where",      makeWhereReactor(ctx.composite, (vctx) => {
        const face = callingFace(vctx), own = face?.atom && typeof face.handleIndex === "number" ? { key: face.atom.key, at: litFaceOf(ctx, face.handleIndex) } : null;
        const slots = () => own === null ? slotDocsOf(ctx) : ownSlotsOf(ctx, own.key);
        return {
          repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: own === null ? ctx.faceCatalogUrl ?? null : own.at.catalogUrl, floorUrl: ctx.floorUrl,
          slotDocUrl: async (slug, kind, opts) => (await slots().slotDoc(slug, kind, opts))?.url ?? null,
          systemCanonUrl: realmCanonUrlOf(ctx),
          ...(own === null ? {} : { ownWikis: [DAEMON_WIKI_SLUG], ownStore: ownStoreOf(ctx, face!.handleIndex!), ownBags: face!.faceRelation ? [daemonFaceCanonBag(face!.faceRelation)] : [] }),
        };
      }, async (args, vctx) => {
        const title = args["tiddler"];
        if (typeof title !== "string") return args;
        const folded = await foldedDoorArgs({ tw5: ctx.tw5, ...(realmLabels === undefined ? {} : { realmLabels }), wikisOf: wikisOfAsker(ctx) }, "where", { title }, vctx);
        return { ...args, tiddler: String(folded["title"] ?? title) };
      }));
      registry.register("canon-layer", makeCanonLayerReactor(ctx.composite));
      // THE DAEMON FOLLOWS ITS FLOOR ENTRY TOO (floor-design §4, §14 Q2): the house's floor moved, so this island mounts it,
      // adoption reads each moved title, and every named wiki engine it composed re-reads its floor on the same event
      // (`floorSwapped`). A floor that moved its code mounts at the next boot; the vessel keeps the herm's restand proposal.
      ctx.floorFollow?.((floor, why) => { console.warn(`[floor] the daemon keeps its floor; ${floor.slice(0, 12)}… waits for the next boot: ${why}`); });
      // What closing this island now would lose, its own wiki's and each named wiki's engine beside it, with the word a person knows each by.
      registry.register(WORDS_OWED_VERB, async () => ({ words: await wordsOfFaces(ctx), owed: await wordsOwed(ctx.repo, [islandShore(ctx), ...(await namedWikiEngines?.standing() ?? []).map((engine) => engine.shore)], ctx.recipe.wikiSlug) }));
      registry.register("unbound-docs", async () => ({ verb: "unbound-docs", unbound: await unboundMints(ctx.composite) }));
      // Residency ACTION verbs (ADD/COPY/MOVE/CLEAR/DROP/LOAD) — verify-then-delegate
      // gated, the `lares lar:///carriage.*` front door. The daemon reaches a deep target bag by
      // ACCESS (ephemeral mount, released after — no standing system-bag mount; the
      // edit/action split, wiki-layer-ontology#write-law).
      // A new bag is born WITH its cap: register its Keyhive Document + hand the
      // operator's PersonaGroup the reach below, in the same act as the mint (the
      // resolveOrMintBinding sequence). Shared by CREATE and `init-wiki` — a mint
      // that only writes a catalog entry leaves the bag cap-denied until restart.
      // `kh` binds late — booted before dispatch.
      // THE CONTENT VERBS NEED A FACE. Every ACTION verb mints or writes under the face's reach; a floor holds no face, so each refuses by naming the lift
      // BEFORE the cap check, the mint or any registry write. The set derives from the mesh table, never a list.
      hearBook(ctx, daemonAuth);
      stops.push(() => { for (const book of booksHeard.values()) book.stop(); });
      const readReach = {
        repo: ctx.repo, catalogUrl: ctx.catalogUrl, faceCatalogUrl: ctx.faceCatalogUrl ?? null, floorUrl: ctx.floorUrl,
        slotDocUrl: async (slug: string, kind: Parameters<ReturnType<typeof slotDocsOf>["slotDoc"]>[1], opts?: Parameters<ReturnType<typeof slotDocsOf>["slotDoc"]>[2]) => (await slotDocsOf(ctx).slotDoc(slug, kind, opts))?.url ?? null,
        systemCanonUrl: realmCanonUrlOf(ctx), ...wornCanonHome(ctx),
      };
      standHouseReads(registry, {
        repo: ctx.repo, callingFace, shows: vota.shows,
        nexus: async () => { try { return (await kahuCabal?.(ctx)?.())?.nexus ?? null; } catch { return null; } },
        canon: offerCanonOf({ composite: ctx.composite, reach: readReach, tw5: makeTw5Deserializer(ctx.tw5), kahuReach, ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}) }),
      });
      /** `begins`: an act that lands begins the asking face's own daemon layer where no word ever rested in it; a read or a preview begins none. */
      const reachOfFace = (face: NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth, begins: boolean) => {
        if (!face.atom || typeof face.handleIndex !== "number") throw new VerbRefusal("face-not-open", "face-not-open: this act requires an open face with an ordinal");
        const at = litFaceOf(ctx, face.handleIndex), key = face.atom.key;
        return { ...readReach, faceCatalogUrl: at.catalogUrl,
          slotDocUrl: async (slug: string, kind: Parameters<ReturnType<typeof slotDocsOf>["slotDoc"]>[1], opts?: Parameters<ReturnType<typeof slotDocsOf>["slotDoc"]>[2]) =>
            (await ownSlotsOf(ctx, key).slotDoc(slug, kind, begins && slug === DAEMON_WIKI_SLUG ? { mint: true } : opts))?.url ?? null,
          ...canonHomeAt(ctx, key, () => face.faceAddressSecret),
          ownStore: ownStoreOf(ctx, face.handleIndex),
        };
      };
      const contentOfFace = (face: NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth, begins = false) => ({
        composite: new CompositeStore(), reach: reachOfFace(face, begins), tw5: makeTw5Deserializer(ctx.tw5),
        kahuReach, ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
      });
      // A PAGE LOADED FOR A FACE'S DAEMON WIKI LANDS IN THAT WIKI'S OWN ENGINE, so "done" says the face reads it: a write beside the engine
      // reaches the store first and the face later.
      const loadsWhereItShows = (byStore: VerbReactor): VerbReactor => async (args, vctx) => {
        const face = callingFace(vctx), bag = args["to-bag"], slot = typeof bag === "string" ? wikiSlotKindOf(DAEMON_WIKI_SLUG, bag) : null;
        if (cross === undefined || daemonAuth.wikisAtHome !== true || !face?.atom || typeof face.handleIndex !== "number" || face.handleIndex === daemonAuth.handleIndex || (slot !== "working" && slot !== "personal")) return byStore(args, vctx);
        return enginePorts.run(face.handleIndex, "LOAD", args, vctx);
      };
      for (const verb of ACTION_VERBS) {
        const byStore = faceAction(verb, asks, (face, args) => ({
          ...contentOfFace(face, args["dry-run"] !== true), ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
          ...(bagTier ? { bagTier } : {}), faceTarget: litFaceTargetOf(ctx),
          ...(faceRealms ? { namesOwnFace: (word: string) => faceNamesOf({ auth: daemonAuth, siblings: () => handed, faceRealms, callingFace })!.ownFace(word) } : {}),
        }));
        registry.register(verb, verb === "LOAD" ? loadsWhereItShows(byStore) : byStore);
      }
      registry.register("override-bases", faceOverrideBases(asks, (face) => contentOfFace(face)),
        { summary: "Read the asking face's working-layer override bases.", surfaces: [VERB_SURFACE.cli] });
      registry.register("offer-make", faceOffer(asks, (face) => {
        const offers = contentOfFace(face), key = face.atom!.key;
        const nexus = async (): Promise<string | null> => { try { return (await kahuCabal?.(ctx)?.())?.nexus ?? null; } catch { return null; } };
        return { ...offers, nexus, canon: offerCanonOf(offers), board: offerBoardOver(ctx.repo), signer: () => handOf(key).offers };
      }), { summary: "Offer records from the asking face's working layer toward house canon.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });

      // THE FAMILY READS AND THE BAG REACH — the options every content door shares: the anchor rides the daemon's own
      // $tw.wiki; a named recipe or bag reaches its store by access (access≠load).
      // A PERSONAL SLOT A PUT MINTS takes the face's cap on its bag in the same act (a wiki this session never mounted holds
      // none yet), so the write gate that follows reads the face's own hand on the layer that takes the write.
      const memeOpts = { ...memeVerbOptions(ctx, async (slug, kind, opts) => (await slotDocsOf(ctx).slotDoc(slug, kind, opts))?.url ?? null, realmCanonUrlOf(ctx)), writeSlot: (slug: string) => slotDocsOf(ctx).writeSlot(slug), kahuReach };
      // EACH HAT REACHED BY NAME: each verb runs as the face whose session placed it, the mount over its own wiki, a lit
      // sibling on its own lane (its daemon canon, its own document, sealed by its own chain); every answer names the face.
      const lanePorts: FaceLanePorts = {
        // With no face mounted the place itself acts here, under what its own key reaches.
        mountedKey: () => daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey,
        mountedOrdinal: () => (typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null),
        lit: (key) => { const face = litSiblings.get(key); return face && typeof face.handleIndex === "number" ? { handleIndex: face.handleIndex } : null; },
        waking: (face) => (typeof face === "number" ? wakingByHandle(face) : lighting.get(face)),
        target: async (face, bag) => {
          const resolved = await litFaceTargetOf(ctx)(face, bag), store = resolved ? null : await madeBagOf(ctx, face, bag);
          return resolved ? { store: resolved.store, owner: resolved.owner } : store && { store, owner: face };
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
      /**
       * A LIT FACE'S OWN ISLAND ANSWERS FOR ITS DAEMON WIKI, a visit alike: it wakes, pours its folder and reads, under that face's own standing
       * read. A view composed here over its documents would answer ahead of its folder. The seated face's daemon wiki runs in this island.
       */
      type Visited = Pick<FaceEngine, "tw5" | "composite"> | { readonly islandOf: string };
      const visitAcross = (key: string, verb: string): VerbReactor => async (args, vctx) => {
        const { asker: _asker, worn: _worn, ...rest } = vctx as VerbContext & { readonly worn?: unknown }, { linksAt } = vctx as { readonly linksAt?: string };
        const host = litSiblings.get(key), presenter = `0x${key}`;
        if (host === undefined) throw new VerbRefusal("face-not-open", `face-not-open: ${verb}: that face stands shut on this island; nothing ran.`);
        return cross!({ verb, args: { ...args, recipe: "default" }, slug: DAEMON_WIKI_SLUG, hat: hearthName(key), asked: { visit: true, ...(linksAt === undefined ? {} : { linksAt }) } },
          { ...rest, presenter, cap: crossPorts.readAs(host.handleIndex!), invocation: { ...vctx.invocation, requestedBy: presenter, face: host.personaGroupId } });
      };
      const crossPorts: CrossFacePorts<Visited> = {
        ...lanePorts,
        // The mount, or a sibling lit here until it drops; whether its answer may leave, the vessel's face actor decides.
        stands: (face) => faceKeyOf(face) !== null,
        view: async (face) => {
          const key = face === daemonAuth.handleIndex || daemonAuth?.wikisAtHome !== true || cross === undefined ? null : faceKeyOf(face);
          return key === null ? crossFaceViewsOf(ctx).of(face) : { islandOf: key };
        },
        wikiView: visitedWikiOf(ctx),
        readAs: (face) => async (access, bagUrl) => {
          await wakingByHandle(face);
          const key = faceKeyOf(face);
          if (access !== "read") return { ok: false, reason: `cross-face-read: a visit to ${faceWho(face)} reads alone, and takes no ${access}` };
          if (key === null || !intentVerifier) return { ok: false, reason: `face-not-open: ${faceWho(face)} stands shut on this island` };
          return intentVerifier.verify({ presenter: key, bagUrl, access, channel: "local" });
        },
      };
      // The view's own options: its engine and composition, and the floor's public snapshots; no reach beyond the view.
      const visitOpts = (view: Pick<FaceEngine, "tw5" | "composite">) => ({ tw5: view.tw5, composite: view.composite, ...(memeOpts.floorCanon ? { floorCanon: memeOpts.floorCanon } : {}) });
      const visited = (verb: string, routed: VerbReactor, make: (opts: ReturnType<typeof visitOpts>) => VerbReactor, fold?: CrossFacePorts<Visited>["fold"]): VerbReactor =>
        crossFaceReactor<Visited>(verb, routed, (view) => "islandOf" in view ? visitAcross(view.islandOf, verb) : make(visitOpts(view)), fold === undefined ? crossPorts : { ...crossPorts, fold });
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
      const faceRealmsNow = faceNamesOf({ auth: daemonAuth, siblings: () => handed, faceRealms, callingFace, joined: bindings.joinedOf(ctx) });
      const grants = wikiGrants({
        ctx, auth: daemonAuth, bindings, siblings: () => litSiblings, stands: (key) => litLives.has(key), settled: litOrRefused, verifier: () => intentVerifier,
        recipeOf: async (slug) => await memeOpts.recipeOf?.(slug) ?? null, names: faceRealmsNow, realmLabels, kahuReach,
      });
      grantOf = grants.grantOf;
      // WHAT A PAGE ON THIS WIKI SEES: the bags of this island's own recipe, asked as the face it wears, or as the place with none.
      shownTo = async () => {
        const presenter = `0x${daemonAuth.atom?.key ?? daemonAuth.placeVerifyingKey}`;
        const grant = await grants.grantOn(groundOfRecipe(ctx.recipe), { presenter, cap: makeCapVerify(intentVerifier ?? undefined, presenter, true), local: true, invocation: { action: "port-open" } });
        const under = grant.face?.under ?? null, repo = ctx.repo;
        return { bags: pageBagsOf(grant), stands: () => under === null || (!!repo && repoReach(repo, daemonAuth.atom!.key) === under) };
      };
      verbsStand();
      /**
       * ONE ASK VISITS EVERY WIKI: the census each ask takes (`reachedWikis`), and the standing road into each wiki: the worn face's own
       * engines, a lit sibling's own engine where that sibling asks, and the visit road for every other lit face's wiki.
       */
      const directory = async (vctx: VerbContext): Promise<WikiDirectory<VisitedEngine>> => {
        const caller = callerOf(vctx), worn = typeof daemonAuth.handleIndex === "number" ? daemonAuth.handleIndex : null;
        const siblings = [...litSiblings.values()].flatMap((entry) => typeof entry.handleIndex === "number" ? [entry.handleIndex] : []);
        const census = await censusOf({ ctx, bindings, worn, siblings, realms: realmLabels?.() ?? [] });
        const spoken = { names: await namesFor(doorOpts, vctx) };
        // An engine one ask opens reads alone, so it holds no road to leave a thing for another face.
        const { wikis: _wikis, directory: _directory, leave: _leave, ...ownOpts } = engineOpts;
        return reachedWikis<VisitedEngine>({
          caller, worn, siblings,
          names: { faces: faceRealmsNow?.faceRealms(vctx), visits: faceRealmsNow?.visits(vctx) },
          ...census, spell: (slug) => wikiAddressOf(slug, spoken),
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
            if (view !== null && "islandOf" in view) return { ask: async (asked) => visitAcross(view.islandOf, "wiki-visited")({ ...asked }, vctx), ...at };
            return view && { opts: visitOpts(view), cap: visited === undefined ? cap : crossPorts.readAs(face!), ...at };
          },
        });
      };
      const bagStands = async (uri: string): Promise<boolean> => {
        const docs = await Promise.all([ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null, ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : null].map((plane) => plane?.handle()));
        return docs.some((half) => { const held = ownEntry(half?.doc()?.tiddlers, uri) as StoredLarRecord | undefined; return held !== undefined && !storedDeleted(held); });
      };
      const bagsCalled = async (word: string, vctx: VerbContext): Promise<readonly string[]> => {
        // THE FACE THAT ASKS LENDS ITS OWN BOOK, whoever gets worn.
        const face = callingFace(vctx), book = face ? canonHomeOf(ctx, face).book : undefined;
        return idsCalled(await book?.bags().catch(() => null) ?? [], word);
      };
      const visitsNow: NonNullable<typeof faceRealmsNow>["visits"] = (vctx) => {
        const seen = faceRealmsNow!.visits(vctx);
        return seen && [...booksHeard.values()].some((book) => book.waits && book.handleIndex === seen.self) ? { ...seen, bookWaits: true } : seen;
      };
      const doorOpts = { ...memeOpts, ...casOpts, ...(faceRealmsNow ?? {}), ...(faceRealmsNow ? { visits: visitsNow } : {}), leave: vota.leave(ctx), wikisOf: wikisOfAsker(ctx), wearsBook: wearsMount, ...(realmLabels === undefined ? {} : { realmLabels }), directory, bagStands, bagsCalled };
      /**
       * A WIKI RUNS IN ONE ENGINE, ITS OWN ISLAND'S, and every verb asked of it here crosses to it, under the worn face or the place
       * alone. The daemon wiki and the catalog answer in this island, and so does a visit.
       */
      const atHome = async (slug: unknown): Promise<string | null> => {
        if (daemonAuth?.wikisAtHome !== true || cross === undefined || typeof slug !== "string") return null;
        const said = slug.trim();
        if (said === "" || said === "default" || AWAY_FROM_HOME.has(said)) return null;
        // The house's own code names a wiki by its word too (a cast asks the `library`): the worn face's book turns it, so no second engine rises here.
        const wiki = isPlaceWiki(said) ? said : await homeNamed(ctx)(said);
        return await memeOpts.recipeOf?.(wiki) ? wiki : null;
      };
      /** The same, for a face lit beside the seat: the slug it runs that name under, where its own catalog or the floor holds it. */
      const atFace = async (face: number, name: string): Promise<string | null> => {
        const said = name.trim();
        if (daemonAuth?.wikisAtHome !== true || cross === undefined || said === "" || said === "default" || AWAY_FROM_HOME.has(said) || isPlaceWiki(said)) return null;
        const slug = await slugAtFace(ctx, face, said);
        return await recipeAtFace(ctx, face, slug) === null ? null : slug;
      };
      /** Whether a wiki's own island holds the bag a call names: its slots, and its canon where neither the house nor a realm carries it. */
      const mounts = async (slug: string, bag: string): Promise<boolean> =>
        wikiSlotKindOf(slug, bag) !== null || (bag === wikiBagUri(slug) && !isHouseCanonBag(bag) && !await memeOpts.realmReadable?.(bag));
      const homed = (verb: string, here: VerbReactor, byStore: VerbReactor): VerbReactor => async (asked, vctx) => {
        // The course rests in the daemon wiki, whatever wiki its caller names.
        const slug = asksAVisit(asked) || verb === "course-leave" ? null : await atHome(asked["recipe"]);
        if (slug === null) return here(asked, vctx);
        // The wiki's own island answers to the id it runs under, and hears no word of this face's book.
        const args = asked["recipe"] === slug ? asked : { ...asked, recipe: slug };
        const { bag } = readContainer(args, verb);
        // Any other bag's record reads, lands and leaves by its own store, and no engine of the wiki stands for it.
        return bag !== null && !await mounts(slug, bagUriOf(bag)) ? byStore(args, vctx) : cross!({ verb, args, slug, asked: await askedAtDoor(doorOpts, args, { ...vctx, signsAs: signerFor(verb, args, vctx.signsAs) }, slug) }, vctx);
      };
      const packOf = keepPacks();
      const carriers = async (name: string, vctx: VerbContext): Promise<CallReader | null> => {
        const asker = callingFace(vctx), beside = asker !== undefined && asker !== null && asker !== daemonAuth && typeof asker.handleIndex === "number" && asker.handleIndex !== daemonAuth.handleIndex ? asker : null;
        const hat = beside === null || isPlaceWiki(name.trim()) ? null : hearthName(bareKey(vctx.presenter!));
        const slug = hat === null ? await atHome(name) : await atFace(beside!.handleIndex!, name);
        return slug === null ? null : packOf(hat === null ? slug : hatWikiId(hat, slug), async (_at, as) =>
          await cross!({ verb: "wiki-carriers", args: { recipe: slug, ...(as === undefined ? {} : { as }) }, slug, ...(hat === null ? {} : { hat }) }, vctx) as { pack?: CallPack });
      };
      const engineOpts = { ...doorOpts, wikis: { ...namedWikiEnginesOf(ctx, memeOpts), carriers, get: (args: Record<string, unknown>, vctx: VerbContext) => engineGet(args, vctx) } };
      const { libraryWritable: _shut, ...storeOpts } = { ...doorOpts, bagsAlone: true as const };
      /** What a lit face's own catalog names and stacks: the recipes, and the stores behind their bags. */
      const reachesAt = (face: number): Pick<MemeVerbOptions, "reach" | "recipeOf" | "recipesStacking"> => {
        const url = litFaceOf(ctx, face).catalogUrl;
        if (url === null) return {};
        const { reach, recipeOf, recipesStacking } = reachesOf(ctx, url);
        return { ...(reach ? { reach } : {}), ...(recipeOf ? { recipeOf } : {}), ...(recipesStacking ? { recipesStacking } : {}) };
      };
      const enginePorts: FaceEnginePorts = {
        ...lanePorts,
        holds: mounts,
        mounts: (face, bag) => {
          const relation = vota.litFaces().find((f) => f.handleIndex === face)?.relation ?? null;
          return wikiSlotKindOf(DAEMON_WIKI_SLUG, bag) !== null || (relation !== null && bag === daemonFaceCanonBag(relation));
        },
        wikiOf: atFace,
        // A hat mints no layer of its daemon wiki here: its own wear made them (`hatLayersOf`).
        run: async (face, verb, args, vctx, slug = DAEMON_WIKI_SLUG) => {
          if (cross === undefined) throw new VerbRefusal("face-not-open", `face-not-open: ${verb}: this island holds no road to the wiki of ${faceWho(face)}; nothing ran.`);
          await wakingByHandle(face);
          const key = faceKeyOf(face);
          if (key === null) throw new VerbRefusal("face-not-open", `face-not-open: ${verb}: ${faceWho(face)} stands shut on this island; nothing ran.`);
          return cross({ verb, args, slug, hat: hearthName(key), asked: await askedAtDoor({ ...doorOpts, ...reachesAt(face) }, args, { ...vctx, signsAs: signerFor(verb, args, vctx.signsAs) }, slug) }, vctx);
        },
        view: (face) => crossFaceViewsOf(ctx).of(face),
      };
      const engineVerb = (verb: string, make: (opts: TiddlerVerbOptions) => VerbReactor): VerbReactor =>
        visited(verb, faceEngineReactor(verb, homed(verb, make(engineOpts), make(storeOpts)), (view) => make({ ...visitOpts(view), directory }), enginePorts,
          (faceLane) => make({ ...memeOpts, ...casOpts, faceLane }),
          (face) => make({ ...engineOpts, wikis: { ...engineOpts.wikis, of: litCatalogOf(ctx, face).of } }),
          (face) => make({ ...storeOpts, ...reachesAt(face) })), make, (args, vctx, named) => foldedDoorArgs(engineOpts, named, args, vctx));
      // A projection's meme names its wiki in its own address, folded as every record door folds a title; a bag beside it picks one layer there.
      const engineGet = engineVerb("tiddler-get", makeTiddlerGetReactor), canonGet = canonFromTheHerm(engineGet);
      // A PROJECTION READS AS THE FACE THAT ASKS: its daemon wiki in that wiki's own engine, a named wiki off the stores that face's catalog
      // names, since the text alone answers there and no engine need wake.
      const projectsByStore = (face: number): VerbReactor => makeMemeProjectReactor({
        ...storeOpts, ...reachesAt(face),
        slotStore: async (slug, kind, bag) => {
          const url = (await ownSlotsOf(ctx, litFaceOf(ctx, face).key).slotDoc(slug, kind))?.url;
          return url === undefined ? null : new AutomergeDocStore(await findOrThrow(ctx.repo, url, `${bag} (the ${kind} layer ${faceWho(face)} reads of ${slug})`) as never, bag);
        },
      } as MemeVerbOptions);
      const projects = drawnInTheHerm(visited("meme-project", faceEngineReactor("meme-project", makeMemeProjectReactor(memeOpts),
        (view) => makeMemeProjectReactor(visitOpts(view)),
        { ...enginePorts, run: (face, verb, args, vctx, slug) => slug === undefined ? enginePorts.run(face, verb, args, vctx) : Promise.resolve(projectsByStore(face)(args, vctx)) as Promise<Record<string, unknown>> },
        (faceLane) => makeMemeProjectReactor({ ...memeOpts, faceLane }), undefined, projectsByStore), makeMemeProjectReactor), canonGet, "uri");
      registry.register("meme-project", async (args, vctx) => {
        const { uri, bag, ...rest } = args;
        if (typeof uri !== "string") return projects(args, vctx);
        const { title, ...folded } = await foldedDoorArgs(engineOpts, "meme-project", { ...rest, title: uri }, vctx);
        // A blank container names the asking face's own daemon wiki: a read says so aloud, as the sibling's lane asks.
        return projects({ ...folded, uri: title, ...(bag === undefined ? { recipe: folded["recipe"] ?? "default" } : { bag }) }, vctx);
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
      const doorPut = carriesCrossings(engineOpts, engineVerb("tiddler-put", makeTiddlerPutReactor));
      registry.register("tiddler-put", doorPut, { summary: "Patch one tiddler: set fields, unset fields, add and remove tags, and move the text only where named (`text` whole); `base` = the hash last read (stale answers `conflict`), `create` lands only where no tiddler stands. `recipe` lands in that wiki's working layer through its engine; `bag` lands in that one bag through its store. A meme family's text (a root's carrier, a slot `<root>#/<slot>`, a `cut` of named slots) lands through the three-way gate and reseals: a slot the text omits stays (`kept`), and a partial base guards a slot within the span it read.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      registry.register("tiddler-delete", engineVerb("tiddler-delete", makeTiddlerDeleteReactor), { summary: "Remove one tiddler by the family law: with no `mode` a delete deletes plainly (each record leaves its own layer, no tombstone; `mode: plain` in the answer) and retracts a kāpae that hides nothing; a meme root or slot answers its `consequence` and `decision: refused` (`tiddler-delete-in-a-family`) unless `family: true` names the family act, which lands every member as one change; where a lower layer holds the title too, no mode refuses `delete-mode-needed` and the caller names one: `kapae` tombstones in a writable layer and shadows the records beneath, `reveal` retracts the topmost record so the one beneath surfaces; each act names `holds` and `shadowed` or `reveals`; `base` = the hash last read. A slot (`<root>#/<slot>`) leaves by the explicit cut of its parent's text (`mode: cut`), and the answer names what the cut tombstoned; `bag` removes a record, or with `family: true` a family, from that one bag through its store.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // A DRAFT LIFTS IN THE WIKI ITS ADDRESS NAMES, the asking face's own; a blank names its daemon wiki.
      const drafts = engineVerb("draft", (opts) => makeDraftReactor(opts as Parameters<typeof makeDraftReactor>[0]));
      registry.register("draft", async (args, vctx) => {
        if (typeof args["tiddler"] !== "string") return drafts(args, vctx);
        const { title, ...folded } = await foldedDoorArgs(engineOpts, "draft", { title: args["tiddler"] }, vctx);
        return drafts({ recipe: "default", ...args, ...folded, tiddler: title }, vctx);
      });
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
      const casts = makeOracleCastReactor(engineOpts, { doors: { get: canonGet, put: doorPut } });
      registry.register("oracle-cast", (args, vctx) => casts(args["bag"] === undefined ? { recipe: "default", ...args } : args, vctx), { summary: "Consult an oracle from its library shelf at a named fork (`lar:///library.oracle.speaks`): `by` names the shelf (`library/oracles/<kind>/`, default `e-jing`) whose index declares its method (e-jing and doa: the I Ching by three coins a line), and an unknown kind or an unrun method refuses by name (`oracle-shelf-unknown`, `oracle-method-unrun`); the cast lands once as an OODA-HA meme under `lar:///ha.ka.ba/lares/oracle/casts/` whose slots read from the carrier the caller's stack seats (its #/record, which calls api/pono/oracle-record#/record): `ground` (context pointers) and `uncertain` (the gathered uncertainty) fill #/ground and #/question, the throw fills #/figure, and every reading with its credit fills #/readings. `at` (the time; the verb reads no clock) required; `asking` names the query, and the same asking answers the standing cast (`replayed`) with the uncertainty it kept. `coins`, `fresh`, `seed` and a seat's own `nonce` ride a person's hand: a seat that sends one reads `asks`. The loop reads from the stack, the baked pack the floor; where neither answers loop entries the cast refuses `oracle-record-unread`. Answers {has, band, intent, replayed, decision, created, title, carrier, cast, text, readings, asOf, uncertain, ground, slots, next, note}. A blind throw to collide uncertainty with: the throw stands, the reading stays open.", surfaces: [VERB_SURFACE.cli, VERB_SURFACE.agent] });
      // THE MSG DOOR (`lar:///engine.msg.lands`, comms-ux-enacts landings 14 and 15): one entry lands in its stream through the put
      // law, in the engine of the face whose session placed it; `mu=?0` reads the stream's inbox, `mu=00` withdraws an unanswered entry.
      registry.register("msg", engineVerb("msg", makeMsgReactor), { summary: "Land one msg (`stream` names who writes: a Spirit by its pet, or daemon for the person who speaks). `to` names the reader (a pet, a stream by <pet>/<ha.ka.ba>, a place by its lar: address, or a repository's branch) and the msg lands whole on that reader's trail; with no `to` it rests on the writer's own stream. `caused-by` alone threads it, naming what it answers or braids. `about`, `note` (the whole words) and the writer's set panel (`mode`, `mood`, `mu` from `carry`, `stance`, `aperture`, `ooda-ha`, `drift-ward`) ride with it. `read: \"inbox\"` answers the letters on the caller's trail that nothing of theirs answers; `retract: true` withdraws the caller's own entry by `title` while no record names it in `caused-by`. Every write rides `tiddler-put`; `dry` walks the landing and lands nothing. Reached through `call` (`lares msg`, the seat's `msg`).", surfaces: [] });
      // THE ONE CALL (comms-ux-enacts landing 4): each core verb and the consult register by address, and the `call` verb resolves a
      // verb word, a skin spelling or an address through the live stack's routes, binds the params against the live `#/takes`,
      // and runs the registered verb under the caller's own context; every answer names the carrier that shaped it.
      // THE FORGE'S CARETAKER LAWS (`lar:///forge.law.ash-list`): read-only over the shard records, reached through `call`.
      registry.register("forge-ash-list", engineVerb("forge-ash-list", makeForgeAshListReactor), { summary: "Name the tool shards that tend no seam and that no runner reaches (`lar:///forge.law.ash-list`): reads the shard records of `recipe`, answers {recipe, shards, ash, total, next, asOf, blind} a page of 32 at a time (`after` the cursor). Candidates, never a burn list; writes nothing; no shard record refuses `forge-shards-absent`. Reached through `call`.", surfaces: [] });
      for (const [address, seat] of Object.entries({ ...TIDDLER_CALL_SEATS, ...ORACLE_CALL_SEATS, ...MSG_CALL_SEATS, ...FORGE_CALL_SEATS, ...HOUSE_CALL_SEATS })) registry.answer(address, seat);
      // A CALL IN A WIKI'S OWN ISLAND LEAVES A RECORD FOR ANOTHER FACE HERE, where the faces' vows stand.
      registry.register(LEAVE_FOR_FACE, async (args, vctx) => await vota.leave(ctx)({ ...(args as unknown as Omit<LeaveInput, "ctx">), ctx: vctx }) as unknown as Record<string, unknown>);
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

      if (ctx.floorUrl) {
        // The registry a FACE's planes answer to — the persona, circles, identities, sessions and intents planes all share one
        // tag and one home. Built once so the two verb families below cannot drift onto different planes.
        const facePlane = ctx.catalogUrl ? makeCatalogAccessor(ctx.repo, ctx.catalogUrl, ctx.faceCatalogUrl) : null;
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
        registry.register("seat-duties", faceSeatDuties(asks, async (face, facts) => {
          const key = face.atom!.key, hand = handOf(key), hive = await doorOf(key);
          return answerFleetSeatDuties({
            hive, facts, wornFleetRoot: face.deviceEdge!.personaRootDid, groupId: face.personaGroupId!,
            ownIdentifiers: [hive.id, key], sink: announceSeatRoll, signReceipt: hand.sign,
          });
        }));
        if (daemonAuth.personaGroupId) {
          faceJoin = faceJoinEffect({ repo: ctx.repo, auth: daemonAuth, plane: () => personaPlaneOf(facePlane, daemonAuth.personaGroupId!), doorOf, hand: wornHand, lease: () => readLeaseEpoch(ctx.vesselState), dyadReading });
        }
      }

      // Disk-ward refusals (wiki-island projector → worker.event bridge) — audit
      // in the daemon bag + $:/tags/Alert into the operator's pinned VM.
      registry.register("ward-alert", makeWardAlertReactor(ctx.composite, ctx.post, homeNamed(ctx)));

      // A person's answers at this island's own disk shore (the daemon wiki's working layer, crossroads).
      if (shore) registry.register("shore", async (args, context) => shore(args as Record<string, unknown>, context.asker));
      if (house) {
        // This island's own verb answers off this table, under its own fence; any other runs at the house.
        const asks = (vctx: VerbContext) => async (verb: string, inner: Record<string, unknown> = {}) => await (registry.get(verb)?.(inner, vctx) ?? house(verb, inner, vctx));
        if (shoreList) registry.register("shore-list", (args, vctx) => shoreList(args, asks(vctx)), { summary: "Look at the disk, then list each pending removal at every island's shore, a page at a time, as one list. Read-only.", surfaces: [VERB_SURFACE.cli] });
      }
      if (house) seatHouseCards(registry, house);
      if (events) {
        standJournalRead(registry, events);
      }
      if (journalAppend) registry.register("journal-append", async (args, context) => journalAppend(args as Record<string, unknown>, {
        requestedBy: context.invocation.requestedBy,
        ...(context.invocation.listenable !== undefined ? { listenable: context.invocation.listenable } : {}),
      }));

      // THE WIKI, SHARE AND CIRCLE VERBS (`house-verbs`) stand here, beside the engine.
      const answered: AnsweredHouse = async (verb, answer) => {
        // A RETIRED SHELL OR A MOVED SEAT CLOSES THE NAMED WIKIS' ENGINES: each composed over the layers its face held then, so the next ask
        // composes afresh.
        if (movesASeat(verb, answer)) {
          await namedWikiEngines?.dropAll().catch((error: unknown) => console.warn(`[${verb}] a named wiki's engine closed with a fault: ${error instanceof Error ? error.message : String(error)}`));
        }
      };
      houseFaces = standHouseVerbs(registry, {
        ctx, auth: daemonAuth, bindings, siblings: () => litSiblings, stands: (key) => litLives.has(key), facesSettled,
        kahuReach, slotNotices, bagTier, post: ctx.post, answered,
        left: (wikiId) => { bindings.wikiLeft(wikiId); },
        asks: (vctx) => async (verb, inner = {}) => {
          const own = registry.get(verb);
          if (own) return own(inner, vctx);
          if (!house) throw new Error(`no road to the house stands for "${verb}"`);
          return house(verb, inner, vctx);
        },
        onStop: (stop) => { stops.push(stop); },
      });
      registry.register("working-layer-seat", workingLayerSeat(asks, {
        slug: async (face, word) => typeof face.handleIndex === "number" ? slugAtFace(ctx, face.handleIndex, word) : word,
        layer: async (face, slug) => {
          if (!face.atom || !face.personaGroupId || typeof face.handleIndex !== "number") return null;
          const at = litFaceOf(ctx, face.handleIndex);
          return layerOfFace(ctx, at)(slug).catch(() => null);
        },
        rests: (face, url) => restsWith(face.atom!.key)(url),
        writeSlot: (face, slug) => ownSlotsOf(ctx, face.atom!.key).writeSlot(slug),
      }), { summary: "Read the asking face's write layer and whether it holds a layer of this wiki here.", surfaces: [VERB_SURFACE.cli] });
      // THE CONTENT FENCE (`verb-gate`) stands before every verb on this table, registered now or later.
      registry.fence(verbGate({
        worn: daemonAuth.atom ? { key: daemonAuth.atom.key, handleIndex: daemonAuth.handleIndex } : null,
        siblings: () => litSiblings,
        // A sibling's verb past the fence holds that face's provider until it settles, so its drop waits for it.
        span: (key, run) => { const face = litLives.get(key); return face ? holding(face.life, run()) : run(); },
        light: (key) => lighting.get(key), lightOf: wakingByHandle,
        refused: (at) => { const key = [...handed].find(([, f]) => f.handleIndex === at)?.[0]; return key === undefined ? undefined : lightRefused.get(key); },
        intents: (key) => vota.doors.open(key),
      }));
      // THE VERBS STAND: the lot opens, and every standing door, the worn face's and each sibling's, heeds what waited.
      vota.doors.serve();
      vota.heedWorn();
    },
    onHostMessage: (msg, ctx) => {
      const face = bareKey(msg.type === "daemon:face-lit" ? msg.entry.atom.key : msg.atomKey);
      const opened = msg.type === "daemon:face-lit" ? vota.opens(msg.entry.personaGroupId) : undefined;
      // It stands in `lighting` for its light alone: its door pays words left for it, and those wait on that light too.
      let lightEnds = (): void => {};
      if (msg.type === "daemon:face-lit") {
        handed.set(face, msg.entry);
        lightRefused.delete(face);
        const lit = new Promise<void>((resolve) => { lightEnds = resolve; }).then(() => { if (lighting.get(face) === lit) lighting.delete(face); });
        lighting.set(face, lit);
      }
      const mountedKey = daemonAuth.atom ? bareKey(daemonAuth.atom.key) : null;
      /** What a face's light stood here ends, in order: its door, its books, its views, its asks under way. */
      const faceLeaves = async (key: string, relights = false): Promise<void> => {
        await vota.doors.drop(key);
        const face = litLives.get(key);
        if (face) {
          litLives.delete(key);
          litInputs.delete(key);
          const dropped = litSiblings.get(key);
          litSiblings.delete(key);
          booksHeard.get(key)?.stop(); booksHeard.delete(key);
          hatBags.delete(key);
          bindings.faceLeft(key);
          houseFaces?.faceLeft(key);
          if (dropped?.personaGroupId) vota.left(dropped.personaGroupId);
          // Its cross-face view closes with it: a shut face receives no visit, cached or fresh.
          if (typeof dropped?.handleIndex === "number") { await dropVisitedWikis((held) => held.face === dropped.handleIndex).catch(() => {}); const own = litCatalogs.get(dropped.handleIndex); litCatalogs.delete(dropped.handleIndex); await own?.dropAll().catch(() => {}); }
          if (typeof dropped?.handleIndex === "number") await crossFaceViews?.drop(dropped.handleIndex).catch((error: unknown) => console.warn(`[daemon] face ${key.slice(0, 12)}…'s cross-face view closed with a fault: ${error instanceof Error ? error.message : String(error)}`));
          // An ask under way may itself wait on the light that follows, so a light that comes at once waits for none of them.
          if (!relights) await Promise.allSettled([...(inFlight.get(face.life) ?? [])]);
        }
      };
      const change = (faceChanges.get(face) ?? Promise.resolve()).then(async () => {
        if (msg.type === "daemon:face-lit") {
          // A FACE WHOSE KEYS MOVED (another device joined it, its chain turned) LIGHTS ANEW: what its older keys stood here ends first.
          try { if (litLives.has(face) && face !== mountedKey && litInputs.get(face) !== faceInputsDigest(msg.entry)) await faceLeaves(face, true); await lightJoinedFace(msg.entry, ctx); }
          catch (error) { lightRefused.set(face, String(error)); throw new Error(`face ${msg.entry.atom.key} refused: ${String(error)}`); }
          finally { lightEnds(); }
          try { await vota.standSibling(msg.entry, ctx); }
          catch (error) { console.log(`[daemon] face ${face.slice(0, 12)}… stands no intent door: ${String(error)}`); }
          vota.doors.turn(face);
        } else if (msg.type === "daemon:face-bags") {
          await registerLateFaceBags(msg.atomKey, msg.bags);
        } else {
          const key = bareKey(msg.atomKey);
          handed.delete(key);
          if (daemonAuth.atom && key === bareKey(daemonAuth.atom.key)) throw new Error(`mounted face ${key} cannot be dropped`);
          // THE LIT LIFE BOUNDS ITS DOOR: the votum in flight lands under the face's hive, then the door detaches, before the hive goes.
          // The vessel's close reached CLOSED without waiting on this drop (face-lifecycle), so an outcome landing here may miss its
          // drain; it answers again at the face's next lit pass, and a sibling's door pays idempotent declared verbs alone.
          await faceLeaves(key);
        }
      });
      const tail = change.catch(() => {});
      faceChanges.set(face, tail);
      void tail.then(() => { opened?.(); if (faceChanges.get(face) === tail) faceChanges.delete(face); });
      return change;
    },
    // THE COMPOSITION'S CLOSE DROPS EVERY ENGINE POOL: no clock expires an engine, so the island's own teardown closes each
    // one that still stands (owed saves drain first), beside the drops a face's leaving and a share's change already make.
    onHooAnu: async () => {
      await dropVisitedWikis(() => true).catch(() => {});
      for (const [what, pool] of [["a named wiki's engine", namedWikiEngines], ["a cross-face view", crossFaceViews], ...[...litCatalogs.values()].map((own) => ["a face's catalog", own] as const)] as const) {
        await pool?.dropAll().catch((error: unknown) => console.warn(`[daemon] ${what} closed with a fault at teardown: ${error instanceof Error ? error.message : String(error)}`));
      }
    },
    onWritable: async (ctx: IslandContext) => {
      if (!daemonAuth.atom && !daemonAuth.personaGroupId && !daemonAuth.deviceEdge) {
        // AT THE FLOOR THE DAEMON'S SLOT STANDS ON THE FLOOR'S OWN DEVICE DOCUMENT (sealed-store#/U1), named in the floor
        // registry (`floor/daemon-slot/working` in the place's daemon document) and sealed under the floor's rest key. No user wiki stands a
        // working layer here: each rests in a realm working layer, which a face stands (cabal-realm#/the-working-layer).
        await attachDaemonLayers(ctx);
        return { state: "standing" };
      }
      await standWorking(ctx);
      return { state: "standing" };
    },
    shownTo: () => verbsWired.then(() => shownTo!()),
    grantOf: (_ctx, slug, context, hat) => verbsWired.then(() => grantOf!(slug, context, hat)),
    verifierFactory: async (ctx: IslandContext) => {
      if (!daemonAuth.atom && !daemonAuth.personaGroupId && !daemonAuth.deviceEdge) {
        await attachDaemonLayers(ctx);
        lightComposed(ctx);
        return standHouseVerifier(ctx);
      }
      await standWorking(ctx);
      // THE SEAT STOOD OVER THE COMPOSITION (`standSeat`): ea reads its verdict and stands the face's intent door, which reads the engine.
      const seatStand = await standSeat(ctx);
      if (seatStand) {
        const intentsBag = personaSiblingBagIds(personaBagIdFor(seatStand.group))!.intents;
        // This hearth answers only the intents that pin its own atom, through the effect door (`face-join-operation`'s fence).
        const faceJoinVia = (args: unknown, at: { readonly intentId: string; readonly pinnedAtom: string }): Promise<unknown> =>
          faceJoin ? faceJoin((args ?? {}) as Record<string, unknown>, at) : Promise.reject(new VerbRefusal("waking-floor", "face-join: lightAFace before admitting another atom"));
        await vota.standWorn(ctx, seatStand, new Map([["face-join", faceJoinVia]]), ({ atom, plane, group }) => {
          wikiWearsFace(ctx.tw5, group);
          paintIntentCap = () => {
            if (intentVerifier) void intentVerifier.verify({ presenter: atom.key, bagUrl: intentsBag, access: "read", channel: "local" })
              .then((proof) => ctx.tw5.setTiddler({ title: INTENT_VIEW_CAP, text: proof.ok ? "1" : "0" }))
              .catch(() => ctx.tw5.setTiddler({ title: INTENT_VIEW_CAP, text: "0" }));
          };
          paintIntentCap();
          return startKairosBridge(ctx.tw5.$tw.wiki as Parameters<typeof startKairosBridge>[0], atom.key, async (args, digest) => {
            const entry = await buildIntent({ group, signer: atom, verb: "kairos-act", args, nonce: digest,
              audience: { mode: "pinned", atom: atom.key.toLowerCase() }, verbs: faceIntentVerbs() });
            await landIntent(plane, entry);
          }, (message) => console.log(`[daemon] ${message}`));
        });
      }
      // Archive refusal records use the daemon wiki's default writable layer, so attachment precedes them.
      console.log(`[daemon] unbound documents: ${(await unboundMints(ctx.composite)).length} (list them with \`lares vessel unbound\`; nothing removes one)`);
      litLives.set(bareKey(daemonAuth.atom!.key), { life: {}, group: daemonAuth.personaGroupId! });
      litInputs.set(bareKey(daemonAuth.atom!.key), mountedInputs!);
      lightComposed(ctx);
      return standHouseVerifier(ctx);
    },

    // NO PEER ADMISSION HERE. A sealed gate (`face-gate`) proves the face key in its Noise finish and sorts the socket
    // itself (`socket-sorter`); the worker vouches no card, device edge or class for a socket.


  };
  const standVerifier = options.verifierFactory!;
  return {
    ...options,
    facesSettled,
    onComposed: (composed) => {
      seatsPost = composed.post;
      if (!faceComposed) return;
      // The kernel never awaits this start: the writable marker and ea read the same memories, and meet any refusal there.
      void seatOver(composed as IslandContext).catch(() => {});
    },
    verifierFactory: (ctx) => {
      seatsPost = ctx.post;
      // A face composition's seat stood over the composition; a kernel that composed none (a test's ea alone) stands it here.
      if (faceComposed) void seatOver(ctx).catch(() => {});
      return standVerifier(ctx);
    },
    resolveBinding: (ctx, ...ask) => { seatsPost = ctx.post; return bindings.resolveBinding(ctx as IslandContext, ...ask); },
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

/** The bare lowercase hex of a DID claim (`0x…` or bare). */
const bareKey = (did: string): string => did.trim().toLowerCase().replace(/^0x/, "");
/**
 * One digest of who a face stands as: its atom key, group, anchor, KEL, device edge, signer, cabal and address secret. What it
 * reaches, its bags and folders, grows while it stands lit and enters no digest (its veil archive rests at this island and never rides a light). Byte fields enter as their own digests, so the digest carries no secret.
 */
function faceInputsDigest(face: Pick<NonNullable<IslandMsg_Manifest["daemonAuth"]>, "atom" | "personaGroupId" | "faceAnchor" | "personaKel" | "deviceEdge" | "signerDid" | "meshCabalDocIdHex" | "faceAddressSecret">): string {
  const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
  // Bytes anywhere enter as their digest; key order carries no meaning.
  const plain = (v: unknown): unknown => v instanceof Uint8Array ? sha256HexBytesSync(v)
    : Array.isArray(v) ? v.map(plain)
    : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
  const fields = {
    atom: face.atom ? bareKey(face.atom.key) : null, group: face.personaGroupId ?? null, anchor: plain(face.faceAnchor ?? null),
    kel: plain(face.personaKel ?? null), edge: plain(face.deviceEdge ?? null), signer: face.signerDid ?? null, cabal: face.meshCabalDocIdHex ?? null,
    address: face.faceAddressSecret ? sha256HexBytesSync(encode(face.faceAddressSecret)) : null,
  };
  return sha256HexBytesSync(canonicalJsonBytes(fields));
}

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

