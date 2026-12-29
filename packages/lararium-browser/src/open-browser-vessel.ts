import { docAtRest, standRepoHomes } from "@lararium/keyhive/repo-homes";
import { handedWikisOf } from "@lararium/mesh/handed-wiki";
import { AsideDevices } from "@lararium/mesh/aside-devices";
import { faceLinkBoards } from "@lararium/mesh/board-link";
import { planeRegistrar, registerPersonaPlanes, registerProvenPlanes } from "@lararium/mesh/plane-registration";
import { serveHives } from "@lararium/keyhive/hive-port";
import { oneEngine } from "./one-engine.js";
import { standVesselBindings, type VesselBindings, type VesselCalls } from "./vessel-bindings.js";
import { browserHiveName, openHiveIdb } from "./hive-idb.js";
import { browserPromoteStores, browserPromoteCas } from "./browser-promoted-store.js";
import { browserWardBindRoute, BrowserWardRefused, browserWardSigner, type WardAskKind } from "./browser-ward.js";
import type { WardRoute } from "./ward-core.js";
import { holdDaemonVm, placeOrDrop, recipeSlugsOf, DaemonRestarting, KAPAE_EMERGENCY_REASON, type DaemonVmHolder, type GrantedVerbRoad } from "@lararium/tw5";
/**
 * openBrowserVessel — local-first browser vessel factory.
 *
 * A thin RECIPE over the composable vessel keel — the BROWSER
 * carries the SAME capabilities as node; only the SUBSTRATE differs. The browser must NOT
 * drift thin via easy-path shortcuts (coreless boot, no residency manager, no corpus, a
 * bypassed island record) — it composes the record through the one composer and holds the full keel. Genuine browser
 * substrate (the ONLY divergence): IndexedDB storage, WebCrypto keys, founding-via-ceremony
 * (vs node's lares-init), Web Worker spawn, NO WS-server inbound gate (a browser cannot
 * listen on a socket), genesis-via-bytes/IDB/OPFS/peer. Capabilities held in common: the
 * BagStowage mechanism, corpus loading, the verb plane, presence.
 *
 * Genesis REQUIRED (no coreless boot). The not-yet-held axis sits at anon↔keeper
 * (PersonaGroup/admin), not genesis — see project-sovereign-worker-model.
 */

import { pagePortGrant } from "./page-port-grant.js";
import { faceIslands, type SessionFace } from "./face-surfaces.js";
import { trailKeyOf } from "@lararium/mesh/face-who";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { DAEMON_SURFACE_ID } from "./daemon-surface.js";
import { answerPageCall, portAnswerOf, portCallOf, type PageCallAnswer } from "./page-call.js";
import type { PortHolderMsg } from "@lararium/mesh/record-port";
import type { PortPolicy, PortPlacement } from "@lararium/mesh/port-lease";
import { faceRealmsOfLabels } from "@lararium/mesh/face-label";
import { readBrowserFaceLabels, writeBrowserFaceLabel } from "./browser-face-labels.js";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { deviceDaemonDocs } from "@lararium/mesh/device-daemon-docs";
import { makeVesselOnlyDocs } from "@lararium/mesh/vessel-only-book";
import { faceCatalogDocUrl, facelessWikiWaits, FLOOR_WIKI, makeCatalogView, type FloorWikiRefusal } from "@lararium/mesh/catalog-view";
import { expectWornCatalog, foundFaceCatalog, type WornCatalog } from "@lararium/mesh/worn-catalog";
import { SecretHomeUnavailable, type SecretHome } from "@lararium/mesh/secret-home";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { bindBrowserPlace, openBrowserSecretHome, standBrowserSecretHome } from "./browser-secret-home.js";
import { browserSeatKept, type SeatVerifyGround } from "./browser-fleet-seat.js";   // leaf-fleet (Leaf-Finisher)
import { keepBrowserVeilLift } from "./browser-veil-lift.js";
import type { DocHandle, AutomergeUrl } from "@automerge/automerge-repo";
import { ENGINE_CORE_ID, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { cosignPortWitness } from "@lararium/mesh/ward-cosign-gate";
import { DAEMON_BAG_ID, BAG_IDS, islandEventPlaced, noiAsk } from "@lararium/mesh/lar-uris";
import { handActOf } from "@lararium/mesh/hand-refusal";
import { personaMultitudeView, renameOwnPersona } from "@lararium/mesh/persona-petname";
import { type GateDial } from "@lararium/mesh/gate-dial";
import { homeDials as standHomeDials, circleSeeks } from "@lararium/mesh/home-dials";
import { leaseSlotTexts, raiseAnchorFromSlots } from "@lararium/mesh/lease-observation";
import { vesselDocBags, type VesselDocBooks } from "@lararium/mesh/wiki-island-reach";
import { slugFromUri, recipeHostFacets } from "@lararium/mesh/wiki-recipe";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { type WikiActivationCap, activationRefusal } from "@lararium/mesh/wiki-activation";
import type { HatIslands } from "@lararium/tw5";
import { materializeGenesisIsland, genesisCasCidsFromFloor } from "@lararium/mesh/genesis-intake";
import { genesisCasManifestFromSeed, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { sha256HexBytesSync, hex } from "@lararium/mesh/crypto";
import { whoFaceCap } from "@lararium/mesh/who-face-cap";
import {
  materializeSharedLarDoc,
  crossroadsDocUrl,
  publicationDocUrl,
  whoBoardDocUrl,
  personaKelBoardDocUrl,
  fleetEdgeBoardDocUrl,
} from "@lararium/mesh/deterministic-doc";
import { registerCrossroadsPointer } from "@lararium/mesh/who-face";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import type { SessionOwnChain } from "@lararium/mesh/island-protocol";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { deriveRegisterBags, catalogNamedBags, catalogFaceSlotBags, wornFaceWikiBags } from "@lararium/mesh/register-bags";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { handleClaimFrom, HANDLE_CLAIM_SURFACES } from "@lararium/mesh/handle-kel";
import {
  nexusIdentity,
  nexusScopeOrThrow,
  nexusIslandsBelow,
  admittedJoineeIsland,
  type NexusIdentityAt,
} from "@lararium/mesh/nexus-identity";
import { climbNexusBoards } from "@lararium/mesh/nexus-board-climb";
import { carryPersonaKelUpTheGradient } from "@lararium/mesh/persona-kel-climb";
import { readLedgeredEdgeBoard, raisesSeenThrough } from "@lararium/mesh/edge-ledger";
import { fleetEdgeAuthority } from "@lararium/mesh/dyad";
import { type EdgeReading } from "@lararium/mesh/edge-kapae";
import { type CapModule } from "@lararium/mesh/cap-compose";
import { type LarariumVesselOptions, type VesselResult } from "@lararium/mesh/lararium-vessel";
import { type HearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { type FloorAnchor, readHearthFloorCard } from "@lararium/mesh/hearth-floor-pins";
import { type VesselBootstrap, type VesselCoreAssembly } from "@lararium/mesh/open-vessel-core";
import { type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { takeInvite, popInvite, type WalkRecord } from "@lararium/mesh/walk-client";
import { type CarryOutcome } from "@lararium/mesh/walk-carry";
import { provenPlaneUrls } from "@lararium/mesh/face-boot-proof";
import { browserGatePins, type BrowserFacePresentation, fileFloorCard, fileOwnHearthPins, hearthNameOf, flowNexusFor } from "./browser-gate-pins.js";
import { readHearthFloor, floorNexusOf, type HearthFloorRead } from "./browser-floor-read.js";
import { browserFloorAccept, browserFloorStatus, type BrowserFloorBinding } from "./browser-floor-pin.js";
import { composeBrowserFacePresentation } from "./browser-face-presentation.js";
import { browserSessionLift, type BrowserUnlockedSession } from "./browser-island-caps.js";
import { browserDyadDoor, type BrowserFleetFollow } from "./browser-dyad-door.js";
import { browserLiftsAtPlace, mintBrowserPlaceSession, type PlaceLiftReading } from "./browser-place-session.js";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, islandLiftStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import { admittedCanonDocs, hearthCrossingOf, provenCrossingPlanes, seatHearthCanon, type HearthCanonDocs } from "./hearth-canon.js";
import { ownEntry } from "@lararium/mesh/stored-value";
import { createBrowserConnectionState, crossingStandingOf } from "./browser-connection-state.js";
import type { BrowserConnectionState } from "./browser-connection-state.js";
import { browserWalkStore, requireAdmittedFaceIsland } from "./browser-walk.js";
import {
  MemoryTiddlerStore,
  loadCatalogCorpora, seedVesselDefaults,
  makeResidencyStatsReactor,
  makeVesselResidency, type VesselResidency,
  COHERENCE_FRAME,
  SENSORIUM_FRAME,
  createWikiSenseSupervisor, registerWikiSenseVerbs,
  effectiveRecipe, liveFace,
}                                            from "@lararium/tw5";
import type { WikiSenseSupervisor }          from "@lararium/tw5";
import type { CoherenceStatus } from "@lararium/tw5";
import type { CoherenceFrameWithRev } from "./wiki-coherence-frame.js";
import { composeBrowser }                    from "./browser-caps.js";
import { browserFaceLives, type BrowserFaceLives } from "./browser-face-lives.js";
import { browserJoinedFacePorts, faceIslandOf } from "./browser-joined-face-ports.js";
import { faceGroupDigest, readFaceIndexEntries } from "./browser-face-custody.js";
import { joinedFaceAuth } from "@lararium/mesh/joined-face-auth";
import type { VesselWikiSlot, DaemonVmCore } from "@lararium/tw5";
import { foundTheFace, runApplyAdmitPayload, foundThePlace } from "@lararium/keyhive";
import { HERM_WIKI_SLUG, hatWikiId, wikiBagUri, wikiCanonOf } from "@lararium/mesh/wiki-recipe";
import { floorCanonAddress } from "@lararium/mesh/house-canon-doc";
import { standHermLayers } from "@lararium/mesh/herm-layers";
import { proposeRestand, vesselFloorCid, raiseFloorAlert, publishFloorMounts, recordFloorMount, floorCodeMoved, floorRemountDecision, type FloorRemount, genesisFloorCidOf, recipeFloorNexusOf, type VesselFloorArgs } from "@lararium/mesh/floor-pin";
import { floorRequiredBlobIds } from "@lararium/mesh/floor-offering";
import { promotePanelApi, isQuietSnapshot } from "@lararium/mesh/promote-panel-api";
import { PROMOTE_PANEL_VERBS, promoteMainVerbs } from "@lararium/mesh/promote-main-verbs";
import { promoteBoardDoor } from "@lararium/mesh/promote-board-door";
import { promotions } from "@lararium/mesh/promote-door";
import {
  promoteBoardRecords,
  landPromoteAct,
  adoptPromotePlane,
  adoptedPromoteUrl,
  adoptPromoteBoard,
} from "@lararium/mesh/promote-board";
import type { PersonaProjection } from "@lararium/mesh/persona-act";
import type { JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { hatOfWikiId, hatSlugOf } from "@lararium/mesh/wiki-recipe";
import { hatPromotes, hatPromoteWiring } from "@lararium/mesh/hat-readers";
import { promoteWikiItems } from "@lararium/mesh/promote-wiki-items";
import { FaceAtomMissing } from "@lararium/mesh/face-atom-custody";
import { browserFaceKeeping } from "./browser-face-keeper.js";
import { mintFaceAnchor, raiseFaceFrontier, type FaceAnchor } from "@lararium/mesh/face-anchor";
import { heldDocOf } from "@lararium/mesh/persona-act-board";
import { readFace, faceRecordsOf } from "@lararium/mesh/face-reading";
import { joinFaceDocumentsOnArrival } from "@lararium/mesh/join-face-documents";
import { proveFaceFromLog } from "@lararium/mesh/face-boot-proof";
import { readFleetFrontier, fleetFrontierLinks, fleetRaiseCids, FLEET_HAND } from "@lararium/mesh/fleet-frontier";
import { readFrontierPins, landFrontierPin } from "@lararium/mesh/edge-frontier-board";
import { faceRelationOf } from "@lararium/mesh/face-relation";
import { standPageWikis, PageWikiRefused, type PageWikiFace, type PageWikis } from "./page-wiki-mount.js";
import { standFaceDaemonCanon, type FaceDaemonCanon } from "@lararium/mesh/face-daemon-canon";
import { type WideningRead } from "@lararium/mesh/edge-frontier";
import { keepBrowserFaceAnchor, loadBrowserFaceAnchor, requireBrowserFaceAnchor } from "./browser-face-anchor.js";
import { browserVesselFaceTagDoor, keepBrowserFaceAtomSeed, mintBrowserFaceAddressSecret, readBrowserFaceAddressSecret, standBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { vesselDyads, verifiedFleetOfGroup } from "@lararium/mesh/dyad";
import { type LarDid } from "@lararium/mesh/lar-did";
import type { CarriedAdmitPayload } from "@lararium/keyhive";
import { islandFaultPhase, type LarOpenPhase } from "@lararium/mesh/lararium-vessel";
import { FaceCardMissing, type FaceCardAsk } from "@lararium/mesh/face-card";
import type { PlaceFoundingCard } from "@lararium/mesh/place-founding-card";
import { FaceMountRefused, readFaceMount } from "@lararium/mesh/persona-vault";
import { fleetRootOf, hatOfMount, litHats, type LitHat } from "@lararium/mesh/lit-hat";
import { browserFaceFold, browserWardAnswer, browserWardCosignPort } from "./browser-ward-cosign.js";
import {
  generateOrLoadBrowserVesselIdentity, loadBrowserSigningSeed,
  browserPersonaRootHeld, landBrowserPersonaRoot, loadBrowserPersonaRootSeed, wearBrowserPersona,
  listBrowserPersonaRoots, loadBrowserActivePersona,
  keepBrowserFaceMount, makeBrowserIdbPersonaVault, makeBrowserPersonaPetnameStore, wearFaceOfVessel,
  openVesselIdb, idbGet, idbCommit, loadBrowserPlaceKel,
}                                            from "./browser-vessel-identity.js";
import type { BrowserVesselIdentity }        from "./browser-vessel-identity.js";
import { personaPanelStateArgs }             from "./persona-panel-state.js";
import { BrowserVesselIslandPool, type PageLifeFeed } from "./browser-vessel-island-pool.js";
import { publishHandleBrowser }              from "./browser-handle-publish.js";
import { burnFaceBrowser, attestFaceBrowser } from "./browser-handle-verbs.js";

/** Browser advertises the MINIMAL grant (constrained vessel): a small live-wiki set
 *  (the daemon bag always + a couple more on reference) and ONE held wiki besides the daemon bag.
 *  The resolver honors this smaller grant — the same cap, a lower point on the spectrum. */
const BROWSER_WIKI_ACTIVATION_CAP = 2;
const BROWSER_WIKI_HOLD_BUDGET     = 1;
/** The holder a browser vessel's holds ride under. A browser vessel wears one face at a time, so one holder names it. */
const BROWSER_WIKI_HOLDER = "wearer";

/** The founding persona's handle-index. A fresh browser founds its FIRST persona here (never the self-
 *  signed floor); the multitude adds h1, h2, … each with its own root (a stage-4+ UX). Kept explicit so
 *  the founding + the worker-reach selector name the SAME index. */
const FOUNDING_PERSONA_INDEX = 0;
import {
  fetchGenesisCasToOpfs,
  readCasBlobFromOpfs,
}                                            from "./browser-genesis.js";
import { browserEngineServing }             from "./browser-engine-serving.js";
import { browserSeedFollow, canonStandingOf, leaveTakenCanon, readCanonTaken, takeOfferedCanon, type CanonBackOutcome, type CanonStanding, type CanonTakeOutcome } from "./browser-seed-follow.js";
import {
  openBrowserDaemonVm,
}                                            from "./open-browser-daemon-vm.js";
import type { WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { offeringLookup, islandPluginReader } from "@lararium/mesh/island-plugins";
import { bootCatalog } from "@lararium/mesh/catalog-boot";
import { wikiVerbs } from "@lararium/mesh/wiki-verbs";
import { faceRecordDoor } from "@lararium/mesh/face-record-door";
import { askIslandVerb } from "@lararium/mesh/island-verb-ask";

import { waitHandle } from "@lararium/mesh/wait-handle";
import { holdVesselLock, ambientLocks, type LockHost } from "./vessel-lock.js";
import { VesselSessionRefused } from "./vessel-sessions.js";
import { BrowserCustodyRefused, CLEAR_CUSTODY_CLEARS, readBrowserCustody, onBrowserCustodyLock, refuseSharedTreeFaceRecords, CUSTODY_TREE_RECORD } from "./browser-custody.js";
import { browserJoiningArchive, fleetJoinRecords } from "./browser-fleet-join.js";
import { nameFace, faceTreeIdOf, faceTreeStands } from "./browser-face-custody.js";
import { clearNamesNoFaceTook, FacePetNameRefused, foundFaceNamed, petNameOrRefuse } from "./face-pet-name.js";
import { keeperSeatOf } from "./keeper-seat.js";
import { clearCustodyVerb, standFounderFace, type CustodyAsk, type CustodyAnswer } from "./browser-boot-custody.js";
import { sweepOrphanBrowserWards } from "./browser-ward-tree.js";
import { guardedBoot, takeDownBoot, BootTeardownRefusal, type BootHold, type TeardownWait } from "./guarded-boot.js";
import { daemonIslandDown } from "./daemon-island-down.js";
import { addressInVessel, type AddressRead, wordsInVessel } from "./address-in-vessel.js";
// ── Bootstrap artifact (IDB-persisted) ──────────────────────────────────────────

const BOOTSTRAP_KEY  = "social-bootstrap";


/**
 * THE BOOT RECORD: THE VEIL FLOOR, AND A FACE'S OVERLAY ABOVE IT (the-veil-ladder#/the-base-model). Every browser vessel stands
 * its floor first: the place's daemon document, with no PersonaGroup, no root, no card and no edge. A record that names no
 * `personaGroupId` reads as that floor and nothing more. A face the person joins lays its fields OVER the floor (`daemonUrl`
 * stays as the floor wrote it); it never founds a second place.
 */
interface BrowserBootstrap extends VesselBootstrap {
  /**
   * THE FLOOR RECORD, written once at the floor's own founding and never rewritten: the place's daemon document. A face that
   * lands later lays its overlay beside it and leaves these bytes as they stood; a burn falls back to exactly this. Absent on
   * a record an earlier line founded together with its first face.
   */
  floor?: { readonly daemonUrl: string };
  /**
   * EVERY FACE THIS BROWSER JOINED, EACH ITS OWN OVERLAY, BY PERSONAGROUP ("a human carries multiple faces"). A founding or
   * an admit adds its entry and never removes another's; the top-level face fields carry the overlay this record boots
   * (the last one landed, or the one a session's hello names). No entry links one face to another.
   */
  faces?: Readonly<Record<string, FaceOverlay>>;
  personaGroupId?:   string;
  meshCabalDocIdHex?:     string;
  /** The signer DID — provenance only (the founding op-key = the persona-KEL inception op-key). */
  signerDid?:             string;
  /** The persona-KEL identifier PREFIX (AID) the Binding Gate PINS — stable across every op-key rotation.
   *  The gate walks the per-Nexus KEL board to this prefix's current head and verifies the edge against it. */
  personaKelPrefix?:      string;
  /** This vessel's self-signed device-delegation edge — the public binding the Binding Gate verifies. */
  deviceEdge?:            DeviceDelegationTiddler;
  /** Cached self-certifying ContactCard, base64 (founding) — the leaf identity a sealed crossing presents. */
  contactCard?:          string;
  /** The face's circle key, closed (`circle-founding`). */
  circle?:               import("@lararium/mesh/anchor-store").CircleFile;
  /** The HEARTH's daemon url — the door this vessel knocks on for its seat. Null/absent when it founded
   *  its own face; such a vessel IS the hearth. Persisted at admission, re-read on every later boot. */
  hearthDaemonUrl?:      string | null;
  /** The gate key of the HEARTH that admitted this vessel, as its admit named it. Null/absent when the vessel
   *  founded its own face. A crossing pinned to this key reaches the vessel's own hearth (`hearth-canon`). */
  hearthGatePubKey?:     string | null;
  /** The hearth's FULL sovereign sync pin its admit carried (the pin whose `signingKey` is `hearthGatePubKey`): what the relay dial files in the pair index and knocks with. */
  hearthGatePin?:        GateBundlePin | null;
  /** The hearth's FLOOR pins at that pin's Nexus, which the root-signed fleet-join answer carried (house ruling "Floor
   *  pins", carrier (b)): the oracle read at the vessel's own hearth files them beside the sovereign pin. */
  hearthFloorPins?:      readonly GateBundlePin[] | null;
  /** The canon documents that hearth's admit named (canon title → document url). A crossing to the vessel's
   *  own hearth federates exactly these, and the vessel's oracle replica points at them. */
  hearthCanonDocs?:      HearthCanonDocs;
  /**
   * THE ISLAND THE HEARTH RESOLVED WHEN IT MINTED THIS FACE'S ADMISSION (`hearthIslandKind` / `hearthIslandScope`, a snapshot),
   * kept as the admit carried it. The landing seats the face's persona-KEL chain on the board this island keys, and the admit
   * rides one boot alone, so every later boot that stands on this overlay resolves its island from here, through the same
   * `admittedJoineeIsland` ruling the landing composed. Absent on a face this vessel founded: its chain seats on the vessel's
   * own gradient.
   */
  hearthIsland?:         { readonly kind: string; readonly scope: string } | null;
}

/** One face's overlay as the boot record keeps it: every field a face's landing wrote, and neither the floor nor another face. */
type FaceOverlay = Omit<BrowserBootstrap, "floor" | "faces">;
const overlayOf = (b: BrowserBootstrap): FaceOverlay => { const { floor: _floor, faces: _faces, ...overlay } = b; return overlay; };
/** The overlays a record holds, by PersonaGroup: its `faces`. */
const overlaysOf = (b: BrowserBootstrap | undefined): Record<string, FaceOverlay> => b?.faces ?? {};
/** `landed` laid over `prior`: the floor record stays as it stood, and every earlier face's overlay stays beside the new one. */
/** A face's ordinal on THIS browser's face index (its join order here), by its group digest; null where none stands. The lit set,
 *  the worn face's manifest and its label all read this one ordinal, never the mount entry's hearth-side handle. */
async function browserFaceOrdinal(idbName: string, group: string): Promise<number | null> {
  const digest = await faceGroupDigest(group);
  const at = (await readFaceIndexEntries(idbName)).findIndex((entry) => entry?.group === digest);
  return at < 0 ? null : at;
}

function overlayFace(prior: BrowserBootstrap | undefined, landed: BrowserBootstrap & { personaGroupId: string }): BrowserBootstrap {
  const floor = prior?.floor;
  return { ...landed, ...(floor ? { floor } : {}), faces: { ...overlaysOf(prior), [landed.personaGroupId]: overlayOf(landed) } };
}

/** A boot record a face stands over: the five pins a face's proof and its gate read. */
type FacedBootstrap = BrowserBootstrap & { personaGroupId: string; meshCabalDocIdHex: string; signerDid: string; personaKelPrefix: string };
const facedBootstrap = (b: BrowserBootstrap): FacedBootstrap | null => (b.personaGroupId && b.signerDid && b.personaKelPrefix && b.meshCabalDocIdHex !== undefined ? b as FacedBootstrap : null);

/**
 * WHAT THE FOUNDING ASK FOUNDS over the record as it rests: `first` where the record boots no face and the ask reads `true`,
 * `beside` where the ask names exactly the faces that stand, else nothing. Run again over the record it already wrote, either
 * ask matches nothing (no counter, no clock: the standing set itself answers). One reading for the island this boot resolves
 * and for the founding itself, so the two never part.
 */
function foundingAskOf(record: BrowserBootstrap | undefined, ask: BrowserVesselOptions["foundFace"]): "first" | "beside" | null {
  if (ask === true) return record === undefined || facedBootstrap(record) === null ? "first" : null;
  if (typeof ask !== "object" || ask === null) return null;
  const standing = Object.keys(overlaysOf(record)).sort(), beside = [...ask.beside].sort();
  return beside.length > 0 && beside.length === standing.length && beside.every((g, i) => g === standing[i]) ? "beside" : null;
}

/**
 * THE JOINED OVERLAY THIS BOOT STANDS ON, read off the record at rest before the island resolves: the face a session's hello
 * names, else the face the record boots. Null where this boot lands an admit (the admit names its own island), founds a
 * face (a founding seats on the vessel's own gradient), stands at the floor, wears a face founded here, or wears a face
 * whose custody tree left this browser (the burn's fall back returns the vessel to its floor further down).
 */
async function joinedOverlayOfBoot(idbName: string, record: BrowserBootstrap | undefined, face: string | null | undefined, lands: boolean): Promise<(FaceOverlay & { hearthIsland: { kind: string; scope: string } }) | null> {
  if (lands || record === undefined) return null;
  const overlay = face && face !== record.personaGroupId ? record.faces?.[face] : overlayOf(record);
  if (!overlay?.personaGroupId || !overlay.hearthIsland) return null;
  if (record.floor && !(await faceTreeStands(idbName, overlay.personaGroupId))) return null;
  return overlay as FaceOverlay & { hearthIsland: { kind: string; scope: string } };
}

// The oracle doc needs no IDB rendezvous key: it lives under the DETERMINISTIC
// doc id (floorGenesisDocUrl), so a reboot RELOADS it by find-first from IndexedDB and
// a peer SYNCS the same address — no stored island-doc-url, mirroring the node path.
interface BootKeyReads {
  bootstrap:       BrowserBootstrap | undefined;
  catalogUrl:      string | undefined;
}

async function readBootKeys(idbName: string): Promise<BootKeyReads> {
  const idb = await openVesselIdb(idbName);
  try {
    const [bootstrap, catalogUrl] = await Promise.all([
      idbGet<BrowserBootstrap>(idb, "bootstrap", BOOTSTRAP_KEY),
      idbGet<string>(idb, "keystore", "catalog-url"),
    ]);
    return { bootstrap, catalogUrl };
  } finally {
    idb.close();
  }
}

/** `joined` names the face whose join this boot landed: its pending join leaves in the write that lands its record. */
interface BootKeyWrites { bootstrap?: BrowserBootstrap; catalogUrl?: string; joined?: string }

/**
 * The faces (PersonaGroups) this browser's store names, public: the bootstrap's face. A session's hello that names no face
 * wears the one face named here, and none where none stands (a fresh browser founds). Its own unlock still admits it.
 */
export async function readBrowserVesselFaces(idbName: string): Promise<string[]> {
  const { bootstrap } = await readBootKeys(idbName);
  return Object.keys(overlaysOf(bootstrap));
}

async function writeBootKeys(idbName: string, writes: BootKeyWrites): Promise<void> {
  const deletes = writes.joined ? await fleetJoinRecords(idbName, writes.joined) : [];
  const idb = await openVesselIdb(idbName);
  try {
    await idbCommit(idb, {
      puts: [
        ...(writes.bootstrap  ? [["bootstrap", BOOTSTRAP_KEY, writes.bootstrap] as const]  : []),
        ...(writes.catalogUrl ? [["keystore", "catalog-url", writes.catalogUrl] as const] : []),
      ],
      deletes,
    });
  } finally {
    idb.close();
  }
}

// ── Options / Result ────────────────────────────────────────────────────────────

export interface BrowserVesselOptions extends LarariumVesselOptions {
  /**
   * THE WARD'S ASK (seat-harness#/the-ward): the unlock ceremony asks the person for the face's passphrase for ONE ward act (a daemon
   * commit, a kāpae-lower, a face's founding or mint, a handle publish, burn or attest) and answers it; the passphrase goes
   * to that one act and nothing keeps it. Where a keeper holds the store the answer arrives as the keeper's ticket, and the
   * passphrase rests at the keeper alone. Absent, every ward act in this browser refuses `ward-needs-fresh-unlock` by name. The
   * ask names its kind: `open` reads a standing ward, and a bind asks `bind` then `retype` and binds only where both match.
   */
  askWardRoute?: (act: string, kind: WardAskKind) => Promise<WardRoute>;
  /**
   * A FAILED BOOT'S TEARDOWN NAMES ITS WAIT (`guarded-boot`): each step it waits on, with its blocker where it reads one (a
   * store whose IndexedDB open stands blocked), and the person's `end` for that step; null once the teardown ends. Absent, a
   * step that never settles holds the page until the blocker lets go.
   */
  onTeardownWait?: (wait: TeardownWait | null) => void;
  /**
   * THE DAEMON ISLAND'S WAITS A PERSON MAY END (sol-deep B-H4/H5): the island the boot stands, handed up once it opens, so the
   * page's wait board reads what it waits on (its wake, asks, teardown), hears each move (`onWaits`), and ends them all by
   * `dispose`. A wedged-alive island gives no event, so no clock and no code ends these; absent, only the page's close does.
   */
  onDaemonIsland?: (island: { waits(): string | null; onWaits(fn: (waits: string | null) => void): () => void; dispose(why?: string): void }) => void;
  portPolicy?: PortPolicy;
  onPortMessage?: (binding: string, islandKey: string, msg: PortHolderMsg) => void;
  idbName?:        string;
  /** The Web Locks host the one-holder-per-store law rides; the platform's own when omitted (the test door). */
  locks?:          LockHost | null;
  displayName?:    string;
  /** The ceremony that reads the new place's cold card back; seated, a founding arms the place KEL (a vessel that holds a face
   *  already keeps the place it stands on), and absent the leaf founds none. */
  placeFoundingCard?: PlaceFoundingCard;
  /** The ceremony that shows a founding face's card, or reads the person's own back (`face-card`): the face's root and recovery key
   *  grow from it. Absent, a founding refuses `face-card-missing` before the face's tree or root stands. */
  faceCard?: FaceCardAsk;
  /** A person pressed a verb on the page of this session, ahead of whatever window the act raises: the host remembers whose tab asked. */
  onPagePress?: (session: string, verb: string, args: Record<string, unknown>) => void;
  /**
   * THE GLASS'S HAND (rulings/2026-12-10-hand-acts-at-terminal-or-glass): a daemon surface summon that names a hand act
   * (`handActOf`, the one hand table) goes here instead of the island, so the host raises the keeper's ceremony window for
   * the person's password and places the act only once the keeper spent its pass. Absent (a host witness that seats no
   * keeper), a hand act's summon places nothing: no password stands behind it.
   */
  glassHand?: (ask: { readonly verb: string; readonly args: Record<string, unknown>; readonly act: string }, pressed: SessionFace) => void;
  /** THE GLASS'S REKEY, raised from the persona surface's `<$button>` (`custody-rekey`): the host asks the ceremony window for
   *  the current passphrase and the new one twice, and the keeper moves every custody tree. Absent, the verb refuses by name.
   *  `pressed` names the face whose surface raised it. */
  glassRekey?: (pressed: SessionFace) => Promise<unknown>;
  /** THE GLASS'S WEAR, raised from the persona surface's `<$button>` (`persona-wear`): the tab that pressed loads again under `face`.
   *  `pressed` names the face whose surface raised it. */
  glassWear?: (face: string, pressed: SessionFace) => void;
  /**
   * The PLAIN-DATA genesis seed (seed.json) — the oracle doc's initial state the
   * boot MATERIALIZES fresh under the deterministic doc id (the node-parity materialize-fresh
   * path). REQUIRED on first boot; a reboot
   * reloads the persisted oracle doc by find-first, a peer syncs it — neither needs the seed.
   */
  genesisSeed?:    GenesisSeed;
  /** Base URL the genesis static host serves (seed + cas/ live under it). */
  genesisCasBaseUrl?:   string;
  /** Relay gate URL (ws://host:port/ws) to dial for the node↔browser spore crossing. When set (and
   *  a founding card is cached), the vessel composes the gate-dial transport (GateDial) and
   *  adds it to the Repo — the browser's outbound crossing. */
  relayUrl?:       string;
  /**
   * The sealed relay dial's three inputs, handed in by a rig: the pair index holding the full gate pin, the hex Nexus the
   * pin is filed under, and the face this page presents at the gate. Absent → the vessel's own index (filed from the
   * fleet join its face carries, and a floor card), the Nexus that join's pin names, and the presentation the joined face
   * composes (`browser-face-presentation`); a device with no face joined presents at no sovereign gate.
   */
  relayDial?: { readonly pins: HearthPinIndex; readonly nexus?: string; readonly presentation: BrowserFacePresentation };
  /**
   * The hearth's oracle floor card a person carried in at the page's carriage door (`hearthFloorCardText`; no URL carries it): the place's signed floor pin
   * claim for the flow route and the KEL entries that fold to its head, carried by the person's own hand off the hearth's banner. A
   * device standing at the floor reads the oracle under it, faceless; the card seats no face and opens no sovereign gate. A torn
   * card files nothing and says so, and the card NEVER anchors itself: it files only against `floorAnchor`.
   */
  floorCard?: string;
  /**
   * The place AID conveyed apart from the card (W14 first contact): the founder's own genesis, an authenticated admit, or a
   * deliberate person-to-person transfer. Without it the card refuses by name (`place-unanchored`); with another place's AID the
   * card refuses the same way.
   */
  floorAnchor?: FloorAnchor;
  /**
   * A `device-admit` payload — this vessel JOINS an existing PersonaGroup instead of FOUNDING its
   * own. The founder's root signed it, so it is self-verifying and CARRIAGE-AGNOSTIC: it may arrive by
   * QR, by paste, by a URL fragment (which never reaches a server), by a file on a stick. It is DATA,
   * never a fetch — a vessel that had to ASK a server for its own admission would be a client
   * petitioning an authority, and it would need that authority REACHABLE at the moment of asking, which
   * is a global now this house does not have.
   *
   * Absent, the vessel founds its own group (an anon at the floor) — which is a correct outcome, not a
   * failure. Present, `runApplyAdmitPayload` seeds this vessel's OWN sovereign social docs and adopts
   * the founder's persona doc (membership crosses; the daemon bag stays sovereign-per-vessel).
   */
  admit?:           CarriedAdmitPayload;
  /**
   * The face (PersonaGroup) the first session wears, from its hello: the vessel boots that face, and refuses `face-not-worn`
   * where its bootstrap (or its admit) names another. Absent or null: the vessel boots the face its store names.
   */
  face?:            string | null;
  /**
   * A carried hosting invite (`lar-invite:…`, membership-doctrine #/the-invite) — a bearer token minted by the
   * hearth whose gate key it names, CARRIED and never fetched (paste, QR, URL fragment). It is written to this
   * vessel's own IndexedDB BEFORE any dial and redeemed at that hearth's OWN gate, which burns it; the grant
   * the hearth pushes back is kept, and the invite settles once a dial presenting that grant stands. Later
   * boots present the grant. An invite for another gate, or a torn string, is no invite. ABSENT, a vessel
   * holding a grant for the dialed hearth walks on it; holding none, it crosses only as its own credentials
   * stand there (a fleet edge), and otherwise meets silence and stays at its own floor.
   */
  walkInvite?:      string;
  /** URL of the compiled browser daemon island Worker script. */
  daemonWorkerUrl?: URL;
  /**
   * This tab's custody door to the person (operator ruling 2026-10-18: each tab asks for its own unlock). A verb that
   * mints a face secret asks here for the first slot (`persona-mint`); `custody-clear` asks here for the route that
   * opens the slot it clears. Absent, both verbs refuse by name: no credential rides a verb's arguments or a tiddler.
   */
  askCustody?: (question: CustodyAsk | { readonly kind: "clear" }) => Promise<CustodyAnswer>;
  /**
   * THE FOUNDING ACT ASKS FOR A FACE (the-veil-ladder#/the-base-model; the node's `found` then `persona new 0`). Every
   * boot stands the veil floor and asks nobody. With this set, a vessel whose record names no face founds its first face OVER
   * that floor in the same boot (its ward, root and bind ask through `askCustody`). Absent, the vessel stays at its floor
   * until an admit overlays a face.
   *
   * A SECOND FACE FOUNDS THROUGH THE SAME DOOR ("a human carries multiple faces"): `{ beside }` names the faces the person saw
   * standing when they acted, and the vessel founds one more face (its own tree, ward, root, atom and daemon document) only where
   * exactly those faces stand. The ask run again over the record it wrote names a set that differs from the faces standing, and founds nothing.
   */
  foundFace?: boolean | { readonly beside: readonly string[] };
  /** THE PET NAME THE FOUNDED FACE WEARS, as the person gave it: every face wears one, so a founding ask that carries none
   *  refuses `face-needs-a-pet-name` before anything of the face gets made (`face-pet-name.ts`). */
  faceName?: string;
  /** URL of the compiled browser wiki Worker script. */
  workerScriptUrl?: URL;
  /**
   * The page's life signals (the lift's `page:life`): the page subscribes to its own `visibilitychange` and `pagehide` and
   * feeds each one here. A hidden page or a leaving one asks the wiki islands to drain, a page seen again wakes the home
   * dials, and a leaving page closes its shared holder session. Absent, no drain rides a page signal.
   */
  pageLife?: PageLifeFeed;
  /** The daemon got picked from the console's own wiki list: the page opens its pages (home), beside the console that painted the list. */
  onHome?:          (face: SessionFace) => void;
  /** Coherence-nalu sink: a `coherence:frame` (the wiki's own consistency-radius read as an indicator
   *  frame) from the hot wiki island. The web surface applies it to a DOM coherence indicator via
   *  The web surface's DOM sink may render it over the tiddler-view. */
  onCoherence?:    (frame: CoherenceFrameWithRev, faces: readonly SessionFace[]) => void;
}

export { DAEMON_SURFACE_ID } from "./daemon-surface.js";
export type { SessionFace } from "./face-surfaces.js";

/**
 * ONE LIT FACE'S SURFACE: what a page wearing that face reads, opens, writes and shows. Its `daemon` names that face's own daemon
 * wiki, so two tabs under two faces work side by side over one vessel and neither turns the other. Every read asks the lit set as it
 * runs: a face that closes answers nothing from then on.
 */
export interface FaceSurface {
  /** The key-id this face's notes stand under (`lar:///ha.ka.ba/shrine/daemon/<key-id>`), one on every device that wears it; null
   *  where no face stands worn. */
  trailKey(): string | null;
  place(surface: string, binding: string, msg: unknown): PortPlacement;
  /** Stand a wiki this vessel already knows, for a port about to open on it: a cooled, reloading or moving wiki answers once it
   *  stands. The binding answers the port's own policy first, so no refused page warms a wiki. Answers null once the wiki
   *  stands, else the refusal by name; a wiki this vessel never mounted wakes for no port. */
  wake(surface: string, binding: string): Promise<string | null>;
  /** STAND THIS PAGE'S WIKI IN THE PAGE behind `port`: this face's daemon wiki, or the herm where `surface` names it (`page-wiki-mount`): resolves once the page's engine stands, else rejects
   *  by name. The session holds one, until `endPageWiki`. */
  standWiki(session: string, surface: string, port: MessagePort): Promise<void>;
  /** Run one call of this face's page as this face, wherever its words lead: the road a terminal takes (`page-call`). */
  /** One call from the wiki `surface` names. `session`: the page that asks, whose own wiki answers it with its newest words. */
  call(surface: string, subject: string, args: Readonly<Record<string, unknown>>, session?: string): Promise<PageCallAnswer>;
  /** The surface this face shows now: its daemon wiki, or a wiki's slug. */
  activeSurface(): string;
  /** Show another surface to this face alone. No boot pointer keeps the choice; a face's home preference
   *  (`$:/config/lares/home/wiki`) rests as the face's own record, read at light. */
  setActiveSurface(surfaceId: string): void;
  /** Wake one of this face's wikis and show it, as the switcher does: null once it shows, else why it stays shut. */
  openWiki(slug: string): Promise<string | null>;
  /** Which of this vessel's wikis an address names, and the title there; or why none answers. It opens nothing. */
  readAddress(address: string): AddressRead;
  /** The engines that stand one of this face's wikis: each page by its session, and `worker`. */
  engines(surface: string): readonly string[];
  /** How a lit sibling's act names it at the daemon: its own key and ordinal. Null for the booted face, whose acts the daemon reads as its own. */
  presenter(): { readonly requestedBy: string; readonly ordinal: number } | null;
}


/** The ONE shared VesselResult (no vessel-by-type) + browser's one substrate extra. */
export interface BrowserVesselResult extends VesselResult<BrowserVesselIslandPool, DaemonVmCore> {
  // ── leaf-fleet (Leaf-Wright): the island this vessel's persona-KEL board keys on, for the fleet-root door's seat ──
  kelIsland: string;
  // ── /leaf-fleet ──
  /** The public identity receipt composed by this vessel. Private signing material never leaves the vessel. */
  identity: BrowserVesselIdentity;
  /** A page's session ended, so its wiki ends (`page-wiki-mount`). */
  endPageWiki(session: string, why: string): Promise<void>;
  /** Paint one panel on every page of one face (`page-panels`). */
  paintPanel(face: SessionFace, verb: string, args: Record<string, unknown>): void;
  /** The face (PersonaGroup) this vessel boots: the one its founding named, its admit joined, or its store holds. */
  face: string | null;
  /** The surface of one lit face, the booted one or any lit beside it (null names the floor of a vessel that wears none); null
   *  where that face stands dark here. */
  surfaceOf(face: SessionFace): FaceSurface | null;
  /** Close every port a binding holds, whichever face opened it. */
  closePort(binding: string): void;
  /**
   * The provider door (K19): one Keyhive provider per unlocked face. The face the vessel boots lights in its daemon manifest;
   * another face lights at its first admitted session (`daemon:face-lit`, its `JoinedFaceAuth` read from its own tree) and
   * drops at its last (`daemon:face-drop`).
   */
  faceProviders: { lit(face: string): Promise<unknown>; drop(face: string, why: string): Promise<unknown> };
  /** Flush the Repo's pending writes to the store. */
  flush: () => Promise<void>;
  /**
   * Bring the vessel down whole (the face's last session, vessel-sessions.ts): the wiki islands drain, then what the boot
   * stood comes down newest first (the daemon island and its signers, the relay, the Repo), then the store lock goes back.
   * A thing that will not come down keeps the lock and refuses by name (`BootTeardownRefusal`).
   */
  close: () => Promise<void>;
  restartDaemonIsland: (reason: string) => Promise<{ restarts: number }>;
  /** leaf-fleet: what a carried seat grant verifies against on this boot, or null at the floor. */
  seatGround: () => SeatVerifyGround | null;
  /**
   * Has this vessel crossed? True once the hearth it dials answered with a verdict signed by the pinned gate key
   * (a fleet device, a contracted member, or a walker); false while it has not — never pinned, unanswered, or
   * met with silence. Either way the vessel booted: standing at its own floor is a correct outcome.
   */
  crossed: () => boolean;
  /** The face planes standing unsynced (`VesselCoreAssembly.planeWaits`): the wait board's `plane/<bag>` road. */
  planeWaits: VesselCoreAssembly["planeWaits"];
  /** THE FACES THIS VESSEL SERVES NOW (B3): the face it boots and every sibling its lit set reads lit. */
  litFaces: () => readonly string[];
  /** B2b ~ EACH LIT SIBLING'S SEAT: its PersonaGroup, its relation, and whether its own place session stands. */
  siblingSeals: () => ReadonlyArray<{ readonly group: string; readonly relation: string | null; readonly session: boolean }>;
  /** Hears each move of `planeWaits`; answers its unsubscribe. */
  onPlaneWaitsMoved: VesselCoreAssembly["onPlaneWaitsMoved"];
  reconnect: () => void;
  /** Reactive crossing snapshot for the served page; peer identity carries the pinned gate key. */
  connectionState: BrowserConnectionState;
  /** The sibling channel as it stands — null when no channel was configured, its refusal when it refuses to stand. */
  /**
   * Hand out one invite from this walker's wallet at the hearth it dials — the oldest unspent token, removed
   * before it returns, as the one `lar-invite:` string to carry. Null when the wallet holds none (or this vessel
   * walks nowhere). Nothing records whom it went to.
   */
  handOutInvite: () => Promise<string | null>;
  /**
   * Hand the hearth this walker dials one document to CARRY, sealed under the walker's own carry secret: the
   * hearth holds ciphertext it cannot open, and the receipt stays on this device. Carriage is a convenience the
   * hearth may reclaim under its own pressure (with notice first) — this vessel's own PersonaGroup holds the
   * durable copy. Null when this vessel walks nowhere or the channel closes or the person withdraws.
   */
  carryAtHearth: (plaintext: Uint8Array, signal?: AbortSignal) => Promise<CarryOutcome>;
  /** Fetch a carried document back by its cid and open it; null when the channel closes or the person withdraws. */
  fetchFromHearth: (cid: string, signal?: AbortSignal) => Promise<Uint8Array | null>;
  /** Read the Nexus's floor off the hearth's porch at `baseUrl` and verify every step here: the genesis epoch re-derives the
   *  Nexus AID, each epoch step verifies, the head release seals as a seat of its epoch under the cabal's approval of the
   *  manifest's exact bytes, and each fetched blob hashes to its CID. It records no acceptance: the vessel accepts a release by
   *  a person's own act (`acceptFloor`), and the vessel mounts the floor its pin names. */
  readFloor: (baseUrl: string) => Promise<HearthFloorRead>;
  /** The vessel's pin on that hearth's Nexus floor (w26-floor-lane#/the-vessel-pin): the same vessel-state record and the same
   *  mesh read the node runs (`floor-pin`); a door this vessel cannot run refuses by name, saying why. */
  floorStatus: (baseUrl: string) => ReturnType<typeof browserFloorStatus>;
  /** Accept a release (or the sole newest) for that Nexus: the same mesh decision the node runs. The floor stages into the OPFS
   *  CAS before the pin moves; no browser island swaps its floor live, so live wikis raise the reboot-pending alert. */
  acceptFloor: (baseUrl: string, release?: string) => ReturnType<typeof browserFloorAccept>;
  /** The canon this vessel stands on (`browser-seed-follow`): the floor its daemon recipe mounts, the engine it serves, and the
   *  floor its seeding peer offers where that differs and rests whole in this store. */
  canonStanding: () => Promise<CanonStanding>;
  /** The person's act on a waiting floor: record it taken at this vessel, so the NEXT boot mounts it. This boot keeps its engine and canon. */
  takeCanon: () => Promise<CanonTakeOutcome>;
  /** Go back from this vessel's take: the NEXT boot stands on the floor the take left, while that floor still rests in the store. */
  leaveCanon: () => Promise<CanonBackOutcome>;
}

/**
 * A browser wiki-alert had no live target and no durable mailbox — surface the drop LOUD. The browser
 * holds no park (unlike node), so an un-deliverable operator alert would otherwise vanish invisibly.
 * The console is the browser's observability floor: a warn keeps the drop legible.
 */
export function warnDroppedBrowserAlert(
  wikiSlug: string,
  message: string,
  cause: string | undefined,
  reason: string,
  onWarn: (msg: string) => void = (m) => console.warn(m),
): void {
  onWarn(
    `[lararium-browser] wiki-alert DROPPED (${reason}) for "${wikiSlug}" — no durable browser mailbox: ` +
    `${message}${cause ? ` (cause: ${cause})` : ""}`,
  );
}

export async function openBrowserVessel(opts: BrowserVesselOptions): Promise<BrowserVesselResult> {
  // THE LOCK LIVES AS LONG AS THE BOOT STANDS: a boot that throws takes down what it stood (the Repo, the relay adapter, the
  // daemon worker) and THEN gives the lock back, so a refused boot (`sealed-locked` and the rest)
  // can retry in the same page over one copy of the store. A boot that cannot take its things down keeps the lock and
  // refuses by name (`BootTeardownRefusal`). A booted vessel keeps both.
  const held: BootHold = { lock: null, stood: [], ...(opts.onTeardownWait ? { onWait: opts.onTeardownWait } : {}) };
  const opened = await guardedBoot(held, () => bootUnderLock(opts, held));
  let closing: Promise<void> | null = null;
  return Object.assign(opened, {
    flush: () => opened.repo.flush(),
    close: () => closing ??= (async () => {
      await opened.pool.disposeAll().catch((e: unknown) => console.warn("[vessel] the wiki islands did not drain whole:", e));
      const failed = await takeDownBoot(held);
      if (failed.length > 0) throw new BootTeardownRefusal(failed, new Error("the vessel's close"));
      await held.lock?.release();
      held.lock = null;
    })(),
  });
}

async function bootUnderLock(opts: BrowserVesselOptions, held: BootHold): Promise<Omit<BrowserVesselResult, "flush" | "close">> {
  const {
    wikiId,
    idbName = "lares:vessel", displayName, onPhase, placeFoundingCard,
    genesisSeed,
    genesisCasBaseUrl,
    daemonWorkerUrl, workerScriptUrl, onCoherence, relayUrl, relayDial, floorCard, floorAnchor,
    admit, walkInvite,
  } = opts;
  // THE SEED THIS BOOT HEARS (`browser-seed-follow`): once the served seed's files rest whole, the floor that seed names stands
  // OFFERED where it differs from the floor this boot stands on. Nothing mounts by the seed alone: a person's take records the
  // floor, and the next boot mounts it (`over`), so a booted vessel stands as a node of its own and never follows its origin.
  const seedFollow = browserSeedFollow(genesisSeed);
  // THE ENGINE THIS BOOT SERVES (engine.follows.the-holder): the node's road over the OPFS CAS, settled under the daemon's floor;
  // every island after it boots the same core. Its seed reads through the follow: a taken floor's own engine, else the boot's seed.
  const serving = browserEngineServing(seedFollow.servingSeed(), { onFollowed: (served, recordCore) =>
    console.log(`[lararium-browser] the daemon's floor names another engine than the founding record's: this boot serves its core ${served.core.slice(0, 12)}…, past the founding record's ${recordCore.slice(0, 12)}…`) });
  const emit = (p: LarOpenPhase) => onPhase?.(p);
  /** One ward act's route, asked of the page's ward dialog for this act alone; no dialog refuses by name. */
  const wardRouteFor = async (act: string): Promise<WardRoute> => {
    if (!opts.askWardRoute) throw new BrowserWardRefused("ward-needs-fresh-unlock", `${act} rides the face's ward, and this page offers no ward dialog`);
    return opts.askWardRoute(act, "open");
  };
  /** The route a fresh ward BINDS over: asked twice alike (`bind`, `retype`), so a typo binds nothing (`ward-route-mismatch`). */
  const wardBindRouteFor = async (act: string): Promise<WardRoute> => {
    const ask = opts.askWardRoute;
    if (!ask) throw new BrowserWardRefused("ward-needs-fresh-unlock", `${act} binds the face's ward, and this page offers no ward dialog`);
    return browserWardBindRoute(ask, act);
  };

  emit("boot");

  // ── One holder per store — the single-owner law across tabs ─────────────────
  // A second tab on this origin would stand a second repo and a second keyhive provider over ONE
  // IndexedDB store and ONE OPFS CAS. The Web Lock refuses that open LOUD, naming the holder; it stays
  // held for this page's life and the browser lets go when the page does. An engine without Web Locks
  // refuses the open by name (`holdVesselLock`): one holder per store cannot be proven there. `steal` never passes.
  // ONE VESSEL WORKER PER ORIGIN stands above this lock: the page's leader lock (`vesselLeaderLockName`) chooses the one tab
  // whose vessel worker opens the store, and every other tab attaches to that worker by port, never opening a second copy.
  held.lock = await holdVesselLock(idbName, opts.locks === undefined ? ambientLocks() : opts.locks);

  // A SEALED KEYSTORE THIS TAB HOLDS NO UNLOCK FOR REFUSES BEFORE ANYTHING STANDS BESIDE THE LOCK: no Repo opens over
  // a store whose boot cannot read its own custody, so the refusal gives the lock back with nothing to take
  // down (each tab unlocks for itself, operator ruling 2026-10-18; `standBrowserCustody` asks before this boot).
  const custodyAtBoot = await readBrowserCustody(idbName);
  // A FACE RECORD NEVER RESTS UNDER THE PLACE TREE: a face's record there, or a record spelled by handle index, refuses by name.
  await refuseSharedTreeFaceRecords(idbName);
  if (custodyAtBoot.reading === "sealed" && !custodyAtBoot.unlocked) throw new BrowserCustodyRefused("sealed-locked", idbName, CUSTODY_TREE_RECORD);

  const vesselOnly = makeVesselOnlyDocs();
  // leaf-fleet (Leaf-Finisher): what a carried seat grant verifies against, set once the face's pins read (none at the floor).
  let seatGround: () => SeatVerifyGround | null = () => null;
  type FleetShadowsRead = { readonly root: string; readonly readings: ReadonlyMap<string, EdgeReading>; readonly rolled: ReadonlySet<string>; readonly frontier: WideningRead; readonly links: ReadonlyMap<string, readonly string[]> };
  // The leaf's fleet reading guards sibling sync. The daemon island reads its own board for gate asks.
  const bareKey = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
  /** The faces this browser lights, each as one value, and the one pointer that names the worn one (`@lararium/mesh/lit-hat`). */
  const hats = litHats();
  // Each lit face's fleet by its bare fleet root, the worn one among them: a face's edge reads off its own fleet board, so the
  // island's Binding Gate never reads it `aside` while another face stands worn. Whoever asks for the worn face's reads by the pointer.
  const fleets = new Map<string, Omit<BrowserFleetFollow, "shadows"> & { readonly shadows: () => FleetShadowsRead | null; readonly ledger: () => DocHandle<LarDoc> | null }>();
  const wornFleet = () => fleets.get(fleetRootOf(hats.worn()) ?? "") ?? null;
  /** FOLLOW ONE FACE'S FLEET BOARD into this vessel's edge ledger (the face's own atom names the ledger). A board move turns the
   *  reading dark and sets off the read that lands next; a read the move overtook lands nothing. The answer settles with the first read. */
  const followFleet = async (f: {
    readonly rootDid: string; readonly vesselKey: string; readonly chain: () => readonly PersonaKelEvent[] | undefined;
  }): Promise<void> => {
    const scope = bareKey(f.rootDid);
    if (fleets.has(scope)) return;
    let ledger: DocHandle<LarDoc> | null = null;
    let shadows: FleetShadowsRead | null = null;
    let inFlight: Promise<void> | null = null;
    let moves = 0;
    let followed = false;
    const readOnce = async (): Promise<void> => {
      const startedAt = moves;
      const read = await readLedgeredEdgeBoard({
        repo, scope, kind: "fleet", boardUrl: fleetEdgeBoardDocUrl(f.rootDid), label: "board:edge-kapae",
        vesselKey: f.vesselKey, authorityFor: fleetEdgeAuthority(f.rootDid),
      });
      if (!followed) {
        followed = true;
        read.handle.on("change", () => {
          shadows = null;
          moves += 1;
          inFlight = readOnce();
        });
      }
      if (startedAt !== moves) return;                  // overtaken: the read the move set off lands instead
      asideDevices.landed(scope, read.readings);
      const lineage = readFace(f.chain())?.lineage ?? null;
      const frontier: WideningRead = lineage ? readFleetFrontier({
        fleetRoot: scope, board: read.handle.doc(), lineage, seenRaises: fleetRaiseCids(read.counted.acts),
        pinned: readFrontierPins(read.ledger.doc(), scope)[FLEET_HAND] ?? null,
      }) : { status: "unknown", missing: [{ hand: FLEET_HAND, why: "no-frontier" }] };
      if (frontier.status === "known") await landFrontierPin(read.ledger, scope, FLEET_HAND, frontier.asOf[FLEET_HAND]!);
      const links = lineage ? fleetFrontierLinks({ fleetRoot: scope, board: read.handle.doc(), lineage }) : new Map<string, readonly string[]>();
      shadows = { root: f.rootDid, readings: read.readings, rolled: raisesSeenThrough(read.ledger.doc(), scope, f.vesselKey), frontier, links };
      ledger = read.ledger;
    };
    inFlight = readOnce();
    fleets.set(scope, { root: () => f.rootDid, shadows: () => shadows, read: () => inFlight, ledger: () => ledger });
    await inFlight;
  };
  /** B2b ~ WHAT CLOSES WITH EACH LIT SIBLING, by PersonaGroup, beside its hat: its relation, and the place session its light seated
   *  in the lift's one book (no chain where its place session stood not). */
  const siblingSeats = new Map<string, { readonly relation: string | null; readonly chain: SessionOwnChain | null; readonly signer: { drop?: () => void } | null; readonly close: () => void }>();
  const bareAtom = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");

  // ── Keypair (WebCrypto substrate) + founding (the personaGroup capability) ───
  // THE FOUNDING ARMS THE PLACE KEL (W29): a browser that holds no face yet reads its place card back before its first key
  // writes, as the node's `found` does; one that founded already keeps the place it stands on (a founding torn before its face
  // stood asks the card again, and a KEL that stands is kept). The card's ceremony rides the vessel's own thread.
  // THE VEIL FLOOR ARMS NO PLACE KEL (the-veil-ladder#/the-base-model, in-house ruling U3): an unbound veil stands at canon's
  // throwaway rung on its bare device key, with no card to write down. The place KEL arms, and its card reads back, at the
  // first join or founding (an admit or the founding ask rides this boot); a KEL that already stands is kept.
  const founding = placeFoundingCard !== undefined && (admit !== undefined || (opts.foundFace !== undefined && opts.foundFace !== false));
  const vesselIdentity = await generateOrLoadBrowserVesselIdentity(idbName, displayName, founding ? { placeFoundingCard } : {});
  const vesselVerifyingKey      = vesselIdentity.verifyingKey;

  // The secret home stays on this vessel, and the floor registry names the floor wikis a wiki island still reaches.
  const secretHomes = new Set<string>();
  const deviceDocs = deviceDaemonDocs();
  const circleOf = (group: string): string => group;
  /** The documents a face's planes rest in; the boot record names them once it reads (`openDaemon`). */
  let planesOf: (group: string) => readonly (string | null | undefined)[] = () => [];
  /** The boards a face's link may carry; the boot names them once it knows its Nexus. */
  let boardsOfLink: () => ReadonlySet<string> = () => new Set();
  // THE DEVICES SET ASIDE from a fleet followed here (`followFleet`): every face's home asks.
  const asideDevices = new AsideDevices();
  const keeping = browserFaceKeeping(idbName);
  const { repo, hives, found: lightFounded, linkOf } = await standRepoHomes({
    place: { key: "place", seed: () => loadBrowserSigningSeed(idbName) },
    rests: async (key) => openHiveIdb(browserHiveName(idbName, key)), planes: (group) => planesOf(group), boards: () => boardsOfLink(), aside: (device) => asideDevices.holds(device),
    acts: keeping.acts, fault: (where, error) => console.error(`[hive] ${where}`, error),
  });
  held.stood.push({ what: "hives", down: () => hives.close() });

  // THE SECRET HOME STANDS IN THE PLACE'S HIVE, named there before its first word, and no wiki island reaches it.
  bindBrowserPlace(repo, (documentId) => { secretHomes.add(documentId); hives.begins(documentId, null); });
  /** The custody door the island reads the vessel's standing through: a keystore that names no secret home holds no face,
   *  and that refusal rides out by name, so the standing reads `place-faceless`. */
  const vesselDoor = async (): Promise<boolean> => {
    try { await openBrowserSecretHome(idbName, repo); return true; } catch (e) { if (e instanceof SecretHomeUnavailable) throw e; return false; }
  };
  // Each slot document the daemon island's resolver named, by bag (`slot-notice`).
  const slotDocsNamed = new Map<string, Set<string>>();
  // WHAT THIS VESSEL KNOWS OF A DOCUMENT, for each wiki island's reach (`wiki-island-reach`), as the node says it.
  const docBooks: VesselDocBooks = {
    bagOf: vesselDocBags({ slotDocs: slotDocsNamed, catalog: () => catalogHandle?.doc(), named: () => [[DAEMON_BAG_ID, documentIdOfUrl(daemon?.daemonHandle.url)]] }),
    vesselOnly: (documentId) => !deviceDocs.floorWiki(documentId) && (vesselOnly.has(documentId) || secretHomes.has(documentId)),
  };
  // THE FLOOR'S REGISTRY rests in the place's daemon document (`device-daemon-docs` `readFloor`): each record keeps a floor
  // document on this vessel, with no control document standing.
  const floorWatched = new Set<string>();
  const watchFloorRegistry = (daemon: DocHandle<LarDoc>): void => {
    if (floorWatched.has(daemon.documentId)) return;
    floorWatched.add(daemon.documentId);
    const refresh = () => {
      vesselOnly.refreshFloor(daemon.doc());
      deviceDocs.readFloor(daemon.doc());
    };
    refresh();
    daemon.on("change", refresh);
  };
  // THE VESSEL'S FIXED-TITLE STATE (`vessel-state`): its secret home, opened from the keystore at each asking; the last one that
  // opened answers the synchronous reads (the floor pin's doors). Its first open watches it: the device documents its records name
  // file by their owners, and the vessel-only deny set reads them.
  let stateHome: DocHandle<LarDoc> | null = null;
  // THE PLACE'S FLOOR, PER RECIPE (`floor-pin`): the accepts rest in the place's daemon document (the floor record's), and each
  // recipe reads its slug -> realm -> Nexus off the ledger the worn face's fleet read keeps (the home charter where no realm names one).
  /** The place's daemon document as the boot found it: the floor doors read and write its accepts. */
  let placeDaemonHandle: DocHandle<LarDoc> | null = null;
  /** The home charter's Nexus, pin-spelled, once the boot reads it (the sovereign dial, the hearth gate, the walk). */
  let homeFloorNexusPin: () => string | null = () => null;
  const placeDaemonDoc = async (): Promise<DocHandle<LarDoc> | null> => {
    const url = bootstrap?.floor?.daemonUrl ?? social?.daemonUrl;
    return url ? repo.find<LarDoc>(url as AutomergeUrl).catch(() => null) : null;
  };
  /** The floor a person took at an earlier boot reads once, off the place's daemon document, before any mount asks the follow. */
  let takenRead: Promise<void> | null = null;
  const readTaken = (): Promise<void> => takenRead ??= placeDaemonDoc().then((handle) => { seedFollow.took(readCanonTaken(handle?.doc(), vesselVerifyingKey)); }, () => { seedFollow.took(null); });
  const floorArgsFor = (slug: string, islandDoc: () => LarDoc | null | undefined): VesselFloorArgs => {
    let ledger: LarDoc | undefined;
    try { ledger = wornFleet()?.ledger()?.doc(); } catch { ledger = undefined; }
    // THE KEEPER'S ADMITTED PINS serve each mount (pulama-browser K5): a Nexus accept mounts only where the keeper admits it.
    const admits = (nexus: string, manifest: string): boolean | null => {
      const floors = keeperSeatOf(idbName)?.mirror().floors;
      return floors ? floors.some((f) => f.nexus === nexus && f.manifest === manifest) : null;
    };
    return { daemon: placeDaemonDoc, islandDoc, pick: recipeFloorNexusOf(ledger, slug, floorNexusOf(homeFloorNexusPin())), admits };
  };
  const readStateDoc = async (): Promise<DocHandle<LarDoc>> => {
    const handle = (await openBrowserSecretHome(idbName, repo)).handle;
    if (stateHome !== handle) {
      stateHome = handle;
      const refresh = () => { vesselOnly.refresh(handle.doc(), handle.url); };
      refresh();
      handle.on("change", refresh);
    }
    return handle;
  };
  held.stood.push({ what: "repo", down: () => repo.shutdown() });
  emit("repo-open");

  // ── THE ISLAND THIS LEAF STANDS IN — the SAME mesh ruling the node composes ──────────────────────────
  // Isomorphic by intent (`nexusIdentity`, @lararium/mesh): one ruling, every vessel class. A leaf supplies an
  // ANCHOR and never a charter — structurally, not by choice: seating a charter reaches a SEAL HOME on disk and
  // a leaf keeps none — so the anchor term decides here and the ordering never gets to argue. The three states
  // read the same as they do on a node: an anchor dialled → the hearth's island; NO anchor → this vessel's own
  // key as a PRIVATE NEXUS OF ONE (coherent — stage one of a lifecycle, since crossing later is a first-class
  // flow); an anchor key that reads as no key → TORN, and the resolver refuses rather than quietly composing a
  // private board under the name of the crossroads.
  //
  // ⚠ CONNECTING MOVES THE BOARD, and this leaf BRICKED on it. `nexusScopeMoved` names the shape: climbing
  // re-keys every per-Nexus board and nothing carries across on its own. The gate below
  // ("a chain the replica does not carry HALTS the boot") REFUSES rather than degrades, so the ordinary
  // leaf walk — found offline at a private nexus of one, then configure the hearth the page dials, then
  // reload — left a vessel that never opened again. The leaf is the WORSE half of the pair the node
  // measured: a node operator holds `--force` and a re-found, while a leaf's anchor key arrives from the
  // page's own configuration, so no knob exists for the operator to turn.
  //
  // ONE statement of the inputs, for the reason the node boot records: the resolution reads them and so do
  // both CARRIES below, and a second copy of this object would drift from the first the day a term is
  // added — the carries would then read a gradient the boot does not stand on.
  //
  // A LEAF PASSES THREE TERMS AND NO MORE. It supplies `explicitScope` off the Nexus it WALKS in — a carried
  // invite, or a grant it already holds for the hearth it dials — the only shore that does, which makes this the
  // only boot whose gradient runs three rungs deep (own → anchor → explicit). It passes NO `genesisEpochCid`
  // and NO `charterStands`: seating a charter reaches a SEAL HOME on disk and a leaf keeps none, so those terms
  // are structurally absent rather than merely unset.
  //
  // THE WALK, read before the island resolves. A carried invite names the hearth that minted it, and is written
  // DURABLY to this vessel's own store before any dial; with no invite, no walk stands.
  const gatePins = relayDial?.pins ?? browserGatePins();
  const walkStore = browserWalkStore(idbName);
  const walked = relayUrl && walkInvite ? await takeInvite(walkStore, walkInvite) : null;
  if (relayUrl && walkInvite && walked === null) console.warn("[lararium-browser] the carried invite does not read — no walk stands");
  const walk: WalkRecord | null = walked?.record ?? null;
  // A leaf names no anchor: a joined face's island rides its admit at the landing and rests in the face's overlay for every
  // boot after (`hearthIsland`), and a device at the floor stands on its own key.
  const nexusStandsAt: NexusIdentityAt = {
    explicitScope: walk?.nexusAid ?? null,
    anchorGateKey: null,
    ownVesselKey:  vesselVerifyingKey,
  };
  // AN ADMIT CARRIES THE FOUNDER'S RESOLVED ISLAND — a SNAPSHOT (`hearthIslandKind`/`hearthIslandScope`) of what
  // the founder itself stood on at mint time. A CLIMBED founder's admitted leaf reads the island its founder stands
  // on, never `kind: "anchor"` off a raw gate key: the node's own admit door reads the same ruling
  // (`admittedJoineeIsland`, `@lararium/mesh`), which is PURE and platform-blind, so this leaf composes the SAME
  // ruling the node's `init.ts` does, not a second reading of it.
  // THE RECORD AT REST, read before the island resolves: a joined face's overlay names the island its landing seeded.
  const bootKeys = await readBootKeys(idbName);
  const foundingAsk = admit ? null : foundingAskOf(bootKeys.bootstrap, opts.foundFace);
  // A JOIN TAKES THE NEXT ORDINAL ON THE FACE INDEX: a name an act that died left there clears first (`face-pet-name.ts`), and the
  // pet name the person chose for the joined face (`faceName`) rests there before anything reads the face.
  if (admit) {
    const names = await makeBrowserPersonaPetnameStore(idbName), next = (await readFaceIndexEntries(idbName)).length;
    await clearNamesNoFaceTook(names, next);
    if (opts.faceName !== undefined) await renameOwnPersona(names, await browserFaceOrdinal(idbName, admit.personaGroupId) ?? next, petNameOrRefuse(opts.faceName, "join a face to this browser"));
  }
  const joinedOverlay = await joinedOverlayOfBoot(idbName, bootKeys.bootstrap, opts.face, admit !== undefined || foundingAsk !== null);
  let nexusPubkey: string;
  if (admit) {
    // The node must carry the island relation it resolved at admission. Without both fields this
    // browser would silently derive its own island and mount a private recipe plane under a face
    // that the hearth believes joined its shared one.
    requireAdmittedFaceIsland(admit);
    nexusPubkey = admittedJoineeIsland({
      hearthGatePubKey:  admit.hearthGatePubKey,
      hearthIslandKind:  admit.hearthIslandKind,
      hearthIslandScope: admit.hearthIslandScope,
      ownVesselKey:      vesselVerifyingKey,
    });
    console.log(`[lararium-browser] island ${nexusPubkey.slice(0, 18)}… (admitted — the founder's resolved `
      + `island at mint time, kind=${admit.hearthIslandKind})`);
  } else if (joinedOverlay) {
    // A RELOAD OF A JOINED FACE STANDS WHERE ITS LANDING STOOD. The admit rode one boot; its island rests in the face's
    // overlay, and this boot composes the same ruling over it. The vessel's own gradient names a board the landing never
    // wrote, where the Binding Gate below refuses the face (fail-closed).
    nexusPubkey = admittedJoineeIsland({
      hearthGatePubKey:  joinedOverlay.hearthGatePubKey,
      hearthIslandKind:  joinedOverlay.hearthIsland.kind,
      hearthIslandScope: joinedOverlay.hearthIsland.scope,
      ownVesselKey:      vesselVerifyingKey,
    });
    console.log(`[lararium-browser] island ${nexusPubkey.slice(0, 18)}… (joined — the island this face's admit named `
      + `at its landing, kind=${joinedOverlay.hearthIsland.kind})`);
  } else {
    const nexusStanding = nexusIdentity(nexusStandsAt);
    nexusPubkey = nexusScopeOrThrow(nexusStanding);
    console.log(`[lararium-browser] island ${nexusPubkey.slice(0, 18)}… (${nexusStanding.kind}${nexusStanding.shared ? ", shared" : ""}) — ${nexusStanding.reading}`);
  }

  // ── THE CLIMB, at the leaf — the boards a moved island would otherwise leave behind ──────────────────
  // `climbNexusBoards` lives in `@lararium/mesh` so both shores share it: a browser leaf climbing from its own
  // island to the anchor it dials composes the identical call. The ANTIGEN fails OPEN when it mints blank —
  // "an empty antigen bans nobody" means a Kapae'd presenter gets RE-ADMITTED — so the boot carries it.
  // An edge shadow rides no Nexus key (a realm's board, a fleet's board), so a climb re-keys none of them.
  //
  // THE CROSSROADS RE-ANNOUNCE STANDS INERT HERE, and that reads as the leaf's shape rather than a gap:
  // `nexusAidOf(readNexusDoc(sealHome))` has no analogue, because a leaf keeps no seal home and so
  // holds no charter, and a realm exists only where a charter does. `reAnnounceRealmBooksAtIsland` answers
  // "a vessel outside every realm announces nothing — it registers nothing either", so `null` states the
  // fact. Borrowing some other id would announce ANOTHER realm's books onto this island, which is exactly
  // the foreign-realm laundering the re-announce exists to refuse.
  //
  // WHO and carriage stay exactly where they are — `nexus-board-climb`'s header carries each reason,
  // and the first is sharpest AT A LEAF: a leaf's own island IS a private nexus of one, so re-landing a card
  // announced there would DISCLOSE a face to strangers the operator never published to. Passing a fourth
  // board here compiles an about-set at a new address; read that header before adding one.
  //
  // UNCONDITIONAL and at the boot's own depth, deliberately outside every face guard: a faceless leaf holds
  // shadows and an antigen too. It also runs ahead of any network adapter, so nothing leaves this vessel.
  // Climb-only and idempotent by construction — every source comes from `nexusIslandsBelow` (empty at the
  // bottom, empty when torn), and every act writes only what the destination LACKS.
  await climbNexusBoards({
    repo, nexusPubkey,
    priorIslands: nexusIslandsBelow(nexusStandsAt),
    realmId:      null,   // a leaf keeps no seal home → no charter → no realm to re-announce
  });

  const bootKeyWrites: BootKeyWrites = {};
  let bootstrap = bootKeys.bootstrap;
  // AN ADMIT SUPERSEDES AN ANON BOOTSTRAP. A vessel MUST boot anon first — it needs a key before anyone
  // can admit that key — so the admit ALWAYS arrives at a vessel that already founded its own group. The
  // anon founding is not a competing state; it is the FLOOR the admit lifts the vessel from. Gating the
  // admit behind `!bootstrap` therefore ignores every admit that will ever arrive.
  // A face keeps its own atom and veil Archive. Admission may replace the bootstrap and writes the joined
  // face's Archive before the new bootstrap lands.
  if (!bootstrap) {
    // THE VEIL FLOOR (the-veil-ladder#/the-base-model: "every vessel stands anon at its floor … its own veiled-key, its own
    // local content, no group"). No admit and no record: the place stands on the vessel's own key and asks nobody. The
    // place's daemon document seeds, and the place's hive seals what the floor writes. THE PLACE MINTS NO SECRET HOME
    // (operator ruling 2026-11-09, whole on both hosts): it mints with the face, where its founding or its admit lands.
    // No PersonaGroup, no root, no ward, no card and no passphrase ask: a face lands later as an overlay (the fleet-join
    // door), and its landing lifts what this floor wrote.
    const place = await foundThePlace({ repo });
    bootstrap = { daemonUrl: place.daemonUrl, personaPlanes: [], hearthDaemonUrl: null, floor: { daemonUrl: place.daemonUrl } };
    bootKeyWrites.bootstrap = bootstrap;
  }
  if (admit) {
    // JOIN. The founder's root already signed this vessel's edge, so the ceremony here ADOPTS a binding
    // rather than minting one: `runApplyAdmitPayload` seeds this vessel's OWN sovereign social docs and
    // takes the founder's persona doc (membership crosses; the daemon bag stays sovereign-per-vessel), then writes
    // the oracle tiddlers and cap events the boot gates read.
    //
    // The payload arrived as DATA — carried, never fetched — so this path runs with no network, no clock
    // and no server, which is also what makes it a pure function of its bytes and therefore testable.
    // It fails closed on a missing binding field: a half-bound daemon doc is the confused-deputy hole.
    // THE JOINEE'S ATOM: the random seed this browser holds for the face it joins (minted here, or the one a fleet-join
    // request already sealed in the face's own record). The edge the root signed delegates to its key, and the atom
    // countersigns its own half; this browser's device seed signs none of it.
    if (opts.face && opts.face !== admit.personaGroupId) throw new VesselSessionRefused("face-not-worn", "this admit joins another face");
    wearFaceOfVessel(idbName, admit.personaGroupId);
    const atomSeed = await standBrowserFaceAtomSeed(idbName, admit.personaGroupId);
    let a: Awaited<ReturnType<typeof runApplyAdmitPayload>>;
    try {
      // THE SECRET HOME STANDS BEFORE THE ADMISSION'S FIRST SECRET WRITE, on this vessel's sealed rest.
      const secret = await standBrowserSecretHome(idbName, repo);
      // THE ADMIT OVERLAYS THE FLOOR: a place that already stands keeps its daemon document (the floor record's `daemonUrl`
      // stays byte-equal), and the face's pins land in that same island. Only a vessel with no floor yet founds one here.
      // A LATER FACE (the record already boots one) keeps its pins in a daemon document of its own, as every admit did before
      // the floor stood: whether two faces' pins can share one island stays unread, so nothing risks one face's pin under
      // another's title. Its overlay still lands beside the first, and the floor record stays as it stood.
      const firstOverlay = facedBootstrap(bootstrap) === null;
      const standing = firstOverlay ? await repo.find<LarDoc>(bootstrap.daemonUrl as AutomergeUrl) : null;
      if (standing) await waitHandle(repo, standing.url);
      const place = standing ? { daemonHandle: standing as unknown as Awaited<ReturnType<typeof foundThePlace>>["daemonHandle"] } : await foundThePlace({ repo });
      const archiveBytes = await browserJoiningArchive(idbName, admit.personaGroupId, atomSeed);
      a = await runApplyAdmitPayload({
        repo, ...(archiveBytes ? { archiveBytes } : {}),
        daemonHandle:       place.daemonHandle,
        secretHandle:       secret.handle,
        atomSeed,
        vesselDisplayName:  displayName ?? "Browser Operator",
        payload:              admit,
        // The ISLAND this leaf crosses into keys the KEL board — an admitted leaf seeds its inception onto the
        // board its HEARTH stands, never onto one only it resolves (a leaf alone on a board reads as agreement).
        nexusPubkey,
        lightHome:          lightFounded,
      });
    } finally { atomSeed.fill(0); }
    // THE VEIL-LIFT LINK (ruling 1): the face's ATOM signs {veil, face, atom} once, and the record rests under this face's
    // tree alone. The vessel's key signs nothing of it; it names no other face, and no board, plane or boot record carries it.
    { const linkSeed = await standBrowserFaceAtomSeed(idbName, admit.personaGroupId); try { await keepBrowserVeilLift(idbName, admit.personaGroupId, vesselVerifyingKey, linkSeed); } finally { linkSeed.fill(0); } }
    // THE SEALED ANCHOR: admission writes it (sync never does), keeping the frontier this device already knew.
    {
      const priorAnchor = await loadBrowserFaceAnchor(idbName, admit.personaGroupId);
      const admitted = mintFaceAnchor({
        personaGroup: admit.personaGroupId, personaKelPrefix: admit.personaKelPrefix,
        personaRootDid: a.deviceEdge.personaRootDid, edge: a.deviceEdge, leaseEpoch: Number(a.deviceEdge.boundEpoch),
      });
      await keepBrowserFaceAnchor(idbName, priorAnchor ? raiseFaceFrontier(admitted, priorAnchor.frontier) : admitted);
    }
    // THE FACE'S MOUNT ENTRY, off the admit's pinned binding: every boot after lights the joined face from it (`readFaceMount`).
    await keepBrowserFaceMount(idbName, { personaGroupId: admit.personaGroupId, meshCabalDocIdHex: admit.meshCabalDocIdHex, signerDid: admit.signerDid, personaKelPrefix: admit.personaKelPrefix, deviceEdge: a.deviceEdge });
    // THE ADMIT LANDS AS AN OVERLAY: the floor record and every face joined earlier stay as they stood (`overlayFace`).
    bootstrap = overlayFace(bootstrap, {
      identitiesUrl: a.identitiesUrl, circlesUrl: a.circlesUrl, sessionsUrl: a.sessionsUrl, intentsUrl: a.intentsUrl,
      daemonUrl: a.daemonUrl, personaUrl: a.personaUrl, personaBagId: a.personaBagId,
      // The compartments this vessel carries. An admitted browser joins one today; the shape takes the
      // family so a second admission adds an entry rather than re-typing the boot path.
      personaPlanes: [{ personaGroupId: admit.personaGroupId, url: a.personaUrl }],
      personaGroupId: admit.personaGroupId,
      meshCabalDocIdHex: admit.meshCabalDocIdHex,
      // The PINNED identifier and the SIGNED edge ride from the payload, never from this vessel: an admitted
      // leaf presents a binding it could not have written for itself, and that is the whole difference
      // between joining a group and declaring one. The gate walks the KEL prefix to the current head.
      signerDid: admit.signerDid, personaKelPrefix: admit.personaKelPrefix, deviceEdge: a.deviceEdge,
      contactCard: a.contactCardB64,
      ...(admit.circle ? { circle: admit.circle } : {}),
      hearthDaemonUrl: a.hearthDaemonUrl,
      hearthGatePubKey: admit.hearthGatePubKey ?? null,
      hearthGatePin: admit.hearthGatePin ?? null,
      hearthFloorPins: admit.hearthFloorPins ?? null,
      hearthCanonDocs: admittedCanonDocs(admit.hearthCanonDocs, nexusPubkey),
      // THE ISLAND THIS LANDING SEEDED RESTS WITH THE FACE: every later boot on this overlay resolves it from here.
      hearthIsland: { kind: admit.hearthIslandKind, scope: admit.hearthIslandScope },
    });
    bootKeyWrites.bootstrap = bootstrap;
    bootKeyWrites.joined = admit.personaGroupId;
  }
  // THE FOUNDING ASK NAMES WHAT STOOD WHEN THE PERSON ACTED: `true` founds a first face where the record boots none, and
  // `{ beside }` founds one more face where exactly the named faces stand. Run again over the record it already wrote, either ask
  // matches nothing and founds nothing (no counter, no clock: the standing set itself answers).
  // The ask reads the record as it rested when this boot began (`foundingAskOf`): the island above resolved on the same answer.
  const foundsFirst = foundingAsk === "first";
  if (foundingAsk !== null) {
    const faceCard = opts.faceCard;
    if (!faceCard) throw new FaceCardMissing();
    const floor: BrowserBootstrap = bootstrap;
    // FOUND, BY ASK (`foundFace`). The founding act asks for a face; no host trait founds one. The floor above stands first,
    // and the face lands OVER it (`foundTheFace` on the floor's own daemon document, the composition the node's
    // `found` then `persona new 0` runs): the floor record's `daemonUrl` stays as the floor wrote it. The vessel
    // raises its own PersonaGroup and founds its FIRST persona (never the self-signed floor). The face atom seeds Keyhive; a DISTINCT PersonaGroup ROOT signs the
    // device-delegation edge. That root grows from the person's card (`face-card`), lands under the face's ward, signs, and gets
    // WORN, as node's `lares found` runs it.
    // A ROOT MINTS ONLY OVER A SLOT: a keystore with no slot asks this tab's person to bind one first, and a boot
    // with no custody door refuses `no-custody-slot` at the mint, by name (#/rulings: a browser leaf holds a
    // passphrase or paper slot before it holds a persona root).
    // THE FOUNDER FACE'S TREE BINDS BEFORE ITS FIRST RECORD: one first bind stands the place tree and the founder's own tree, unnamed
    // until the ceremony below names its PersonaGroup.
    // THE FACE IS BORN UNDER ITS WARD (seat-harness#/the-ward): the route the person typed for the founder face's first bind binds
    // the face's ward too; a face whose tree this vessel already holds asks the ward's ask once. No route, no root.
    // THE FACE WEARS ITS PET NAME FROM ITS FIRST MOMENT (`face-pet-name.ts`): the name the person gave rests at the ordinal the
    // face index gives its next face before the founder's tree, its root or its ceremony stand, so the label below and every line
    // that speaks the face read `<pet-name>@daemon`. A founding that carries no name refuses `face-needs-a-pet-name` here, and a
    // name that does not rest founds nothing.
    const f = await foundFaceNamed({
      names: await makeBrowserPersonaPetnameStore(idbName), typed: opts.faceName, act: foundsFirst ? "found this browser's first face" : "found another face in this browser",
      slot: async () => (await readFaceIndexEntries(idbName)).length, slotEndsTheIndex: true,
      ordinalOf: (face) => browserFaceOrdinal(idbName, face.personaGroupId),
      make: async () => {
        // THE CARD COMES BEFORE THE FACE'S TREE AND ROOT. A root an earlier run left at this handle answers to its own card alone.
        const index = foundsFirst ? 0 : (await readFaceIndexEntries(idbName)).length;
        const card = await faceCard({ index, stands: await browserPersonaRootHeld(idbName, FOUNDING_PERSONA_INDEX).catch(() => false) });
        let bornUnder: CustodyAnswer = null;
        const ask = opts.askCustody;
        const founder = await standFounderFace({ idbName, ...(ask ? { ask: async (q: CustodyAsk) => { const answer = await ask(q); if (answer) bornUnder = answer; return answer; } } : {}) });
        wearFaceOfVessel(idbName, founder);
        // A FOUNDING TORN BEFORE ITS CEREMONY NAMED ITS FACE left a ward no face answers again: it sweeps before the root mints.
        await sweepOrphanBrowserWards(idbName);
        const founding = foundsFirst ? "found this browser's first face" : "found another face in this browser";
        const wardRoute: WardRoute = bornUnder ?? (await browserPersonaRootHeld(idbName, FOUNDING_PERSONA_INDEX) ? await wardRouteFor(founding) : await wardBindRouteFor(founding));
        try { await landBrowserPersonaRoot(idbName, FOUNDING_PERSONA_INDEX, card.root, wardRoute, founder); }
        finally { card.root.seed.fill(0); }
        const signerSeed = await loadBrowserPersonaRootSeed(idbName, FOUNDING_PERSONA_INDEX, wardRoute);
        // THE ROOT SEED LEAVES THE ACT ZEROED: the ceremony signs once with it, and the bytes clear in the finally.
        let made: Awaited<ReturnType<typeof foundTheFace>> & { daemonUrl: string; secretUrl: string };
        try {
          await wearBrowserPersona(idbName, FOUNDING_PERSONA_INDEX);   // the selector points at the founded root
          // THE SECRET HOME STANDS BEFORE THE FACE'S FIRST SEAL, DYAD OR CAP EVENT: the root's slot stood above, so the place
          // tree holds its address record; its document maps on this vessel's sealed rest before its first byte.
          const secret = await standBrowserSecretHome(idbName, repo);
          // THE FIRST FACE LANDS IN THE FLOOR'S OWN DAEMON DOCUMENT. A FACE FOUNDED BESIDE ANOTHER keeps its pins in a daemon document
          // of its own (as a later admit does), so no document carries two faces' pins and neither face's records name the other.
          const floorDaemon = foundsFirst
            ? await repo.find<LarDoc>(floor.daemonUrl as AutomergeUrl)
            : (await foundThePlace({ repo })).daemonHandle as unknown as DocHandle<LarDoc>;
          await waitHandle(repo, floorDaemon.url);
          made = { daemonUrl: floorDaemon.url as string, secretUrl: secret.handle.url as string, ...await foundTheFace({
            repo,
            daemonHandle: floorDaemon as unknown as Parameters<typeof foundTheFace>[0]["daemonHandle"],
            secretHandle: secret.handle,
            placeVerifyingKey: vesselIdentity.verifyingKey,
            vesselDisplayName:  displayName ?? "Browser Operator",
            // The persona-root SIGNS (signerDid == the root DID, DISTINCT from deviceDid). The self-signed anon
            // The root signer stays distinct from the place KEL seed.
            binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: card.recovery.verifyingKey, circleSeed: card.circle.seed },
            hearthTrueName: "",          // hearth-agnostic: an anon is not yet bound to a place; it binds on upgrade
            // The island this leaf stands in keys the KEL board. A FOUNDING leaf dials no anchor, so this resolves to
            // its own key — a private nexus of one, the same value by a different derivation.
            nexusPubkey,
            // The founding mints the face's ward key under a ward of its own, over the route this founding's root rides, and signs its
            // pop inside that ward act; a founding that runs again signs the pop inside a fresh ward act under the same route.
            lightHome: lightFounded,
            vesselTag: browserVesselFaceTagDoor(idbName, { route: async () => wardRoute }, founder),
          }) };
        } finally { signerSeed.fill(0); card.circle.seed.fill(0); }
        // THE CEREMONY NAMED THE GROUP: the founder's tree takes its anchor and its index entry, and every later record names the group.
        await nameFace(idbName, founder, made.personaGroupId);
        wearFaceOfVessel(idbName, made.personaGroupId);
        return made;
      },
    });
    // THE FACE'S ATOM RESTS BEFORE ITS BOOTSTRAP: the founding minted a random seed, and the face's own custody record keeps it.
    try {
      await keepBrowserFaceAtomSeed(idbName, f.personaGroupId, f.atomSeed);
      // THE VEIL-LIFT LINK: a founding over the floor links the veil to its first face the same way a join does; the atom signs it.
      await keepBrowserVeilLift(idbName, f.personaGroupId, vesselVerifyingKey, f.atomSeed);
    } finally { f.atomSeed.fill(0); }
    // THE FACE'S ADDRESS SECRET MINTS BESIDE ITS ATOM, so the face's catalog document derives its address from the first boot.
    await mintBrowserFaceAddressSecret(idbName, f.personaGroupId);
    // THE SEALED ANCHOR: founding writes it (sync never does).
    await keepBrowserFaceAnchor(idbName, mintFaceAnchor({
      personaGroup: f.personaGroupId, personaKelPrefix: f.personaKelPrefix,
      personaRootDid: f.founderEdge.personaRootDid, edge: f.founderEdge, leaseEpoch: 0,
    }));
    // THE FACE'S MOUNT ENTRY: every boot after lights this face from it (`readFaceMount`), as a node's founding persists its anchors.
    await keepBrowserFaceMount(idbName, { personaGroupId: f.personaGroupId, meshCabalDocIdHex: f.meshCabalDocIdHex, signerDid: f.signerDid, personaKelPrefix: f.personaKelPrefix, deviceEdge: f.founderEdge });
    // A face founded beside another carries none of that face's fields into its own overlay: only its own pins ride it.
    bootstrap = overlayFace(floor, {
      ...(foundsFirst ? floor : {}),
      identitiesUrl: f.identitiesUrl, circlesUrl: f.circlesUrl, sessionsUrl: f.sessionsUrl, intentsUrl: f.intentsUrl, daemonUrl: f.daemonUrl, personaUrl: f.personaUrl, personaBagId: f.personaBagId,
      personaPlanes: [{ personaGroupId: f.personaGroupId, url: f.personaUrl }],
      personaGroupId: f.personaGroupId, meshCabalDocIdHex: f.meshCabalDocIdHex,
      signerDid: f.signerDid, personaKelPrefix: f.personaKelPrefix, deviceEdge: f.founderEdge,
      contactCard: f.contactCardB64,
      ...(f.circle ? { circle: f.circle } : {}),
      hearthDaemonUrl: null,   // a vessel that founded its own face IS the hearth
    });
    bootKeyWrites.bootstrap = bootstrap;
  }
  // THE BURN'S FALL BACK (the-veil-ladder#/the-base-model: every vessel "MUST always fall back" to its floor). A face whose
  // custody tree left this browser (the person cleared it: its atom, anchor and every record under it went with the tree) severs
  // forward: its overlay leaves the record, and where the record booted that face the vessel stands at its floor record
  // again, wearing none. A tree that stands LOCKED never reads as burned, and a record an earlier line founded together with
  // its face (no `floor`) keeps refusing by name as it did. Every other face's overlay stays; a hello may still name one.
  if (!admit && bootstrap.floor) {
    const burned: string[] = [];
    for (const group of Object.keys(overlaysOf(bootstrap))) if (!(await faceTreeStands(idbName, group))) burned.push(group);
    if (burned.length > 0) {
      const faces = Object.fromEntries(Object.entries(overlaysOf(bootstrap)).filter(([group]) => !burned.includes(group)));
      const keeps = bootstrap.personaGroupId !== undefined && !burned.includes(bootstrap.personaGroupId);
      const floor = bootstrap.floor;
      bootstrap = keeps
        ? { ...overlayOf(bootstrap), floor, faces }
        : { daemonUrl: floor.daemonUrl, personaPlanes: [], hearthDaemonUrl: null, floor, ...(Object.keys(faces).length > 0 ? { faces } : {}) };
      bootKeyWrites.bootstrap = bootstrap;
      console.log(`[lararium-browser] ${burned.length} face overlay(s) left with their custody; ${keeps ? "the booted face stands" : "the vessel stands at its floor"}`);
    }
  }
  // THE SESSION'S HELLO NAMES THE FACE IT WEARS: a face this record holds an overlay for boots under that overlay, over the
  // same floor; the record at rest stays as it stood. A face it holds none for still refuses by name below.
  const named = opts.face && opts.face !== bootstrap.personaGroupId ? bootstrap.faces?.[opts.face] : undefined;
  const social: BrowserBootstrap = named ? { ...named, ...(bootstrap.floor ? { floor: bootstrap.floor } : {}), ...(bootstrap.faces ? { faces: bootstrap.faces } : {}) } : bootstrap;
  if (opts.face && opts.face !== social.personaGroupId) throw new VesselSessionRefused("face-not-worn", "this vessel's store names another face");
  // The veil floor wears no face: nothing to name on this thread until an admit overlays one.
  if (social.personaGroupId) wearFaceOfVessel(idbName, social.personaGroupId);
  // A pin chooses which gate to knock; the selected face atom's card supplies face peer proof. Name the missing
  // proof here instead of leaving the page pinned while no adapter can stand.
  // THE PINS THE ADMIT CARRIED are filed in the ONE pair index under the hearth's name (the origin of the relay url: the
  // admit carries no other true name for it): the sovereign pin, and the floor pins at its Nexus the signed answer carried
  // (house ruling "The admit's gate pin", carrier (b)), so the oracle read at this hearth holds its pin before any crossing. The
  // verified sovereign crossing files the same set again (carrier (a)). A pin the index refuses files nothing.
  fileOwnHearthPins(gatePins, relayUrl, social);
  // THE FLOOR CARD the arrival URL carried files the oracle's floor pin beside them, at the floor tier alone: a device
  // with no face joined reads what the floor offers under it, and a pin the signed set already holds stays as it stood.
  const readCard = floorCard === undefined ? null : readHearthFloorCard(floorCard);
  if (floorCard !== undefined && readCard === null) console.warn("[lararium-browser] the floor card this URL carries does not read: no floor pin files from it");
  const cardFiling = readCard === null ? null : fileFloorCard(gatePins, relayUrl, readCard, floorAnchor ?? null);
  if (cardFiling !== null && !cardFiling.filed) console.warn(`[lararium-browser] the floor card files nothing (${cardFiling.refusal}${cardFiling.refusal === "place-unanchored" ? ": hand the place AID the banner prints beside the card" : cardFiling.held ? `; the newer head ${cardFiling.held.slice(0, 12)}… stands` : ""})`);
  // The Nexus the card's pin names, where its claim filed: the one trust line the floor read stands on (`readFloor`).
  const carriedCard = cardFiling !== null && cardFiling.filed && readCard !== null ? { pin: cardFiling.reading.pin, publisher: cardFiling.publisher } : null;
  homeFloorNexusPin = () => sovereignNexus ?? carriedCard?.pin.nexus ?? null;
  // THE SOVEREIGN PIN this hearth's dial knocks with: the full pin filed for the relay's hearth at the Nexus the joined
  // face's fleet join names. Its signing key names the gate a verified crossing proves.
  const sovereignNexus = relayDial?.nexus ?? social.hearthGatePin?.nexus ?? (walk ? hex(new TextEncoder().encode(walk.nexusAid)) : null);
  // A Nexus this vessel stands alone under reads as its own key. A face that dials never names it (`board-link`).
  boardsOfLink = () => faceLinkBoards([...new Set([nexusPubkey, sovereignNexus])].filter((nexus): nexus is string => nexus !== null && nexus !== vesselVerifyingKey));
  const relayHeld = relayUrl && sovereignNexus !== null
    ? gatePins.get({ hearth: hearthNameOf(relayUrl), nexus: sovereignNexus, route: "/ws", tier: "sovereign" })
    : null;
  // THE FACE THIS SESSION WEARS. A device stands at the floor until a person joins a face to it (operator ruling,
  // 2026-10-16); the face its boot stands on carries a fleet join where a hearth admitted it, and that face composes its
  // presentation from what the join left in this browser's custody, under its own face-scoped key. A refusal names itself.
  const faceJoined = relayDial !== undefined || Boolean(social.hearthGatePin);
  const composed = relayDial !== undefined
    ? { presentation: relayDial.presentation }
    : faceJoined && relayHeld !== null && social.personaGroupId
      ? await composeBrowserFacePresentation({ idbName, pin: relayHeld, personaGroup: social.personaGroupId })
      : null;
  const facePresentation: BrowserFacePresentation | null = composed !== null && "presentation" in composed ? composed.presentation : null;
  const presentationRefusal = composed !== null && "refusal" in composed ? `${composed.refusal}${composed.detail ? `: ${composed.detail}` : ""}` : null;
  const connectionState = createBrowserConnectionState(crossingStandingOf({
    relayUrl, faceJoined, faceStands: facedBootstrap(social) !== null, pinnedGateKey: relayHeld?.signingKey ?? null, presentationRefusal, hasContactCard: faceJoined && Boolean(social.contactCard),
  }));
  // THE OWN-HEARTH CROSSING: the pinned gate names the hearth whose admit this vessel carries. Such a leaf
  // takes that hearth's base canon (`hearth-canon`); every other crossing reads the public boards alone.
  // The gate this crossing pins: the sovereign pin's signing key, the key a verified crossing proves.
  const pinnedGateKey = relayHeld?.signingKey ?? null;
  // A crossing pinned to a gate by the sovereign pin: its boards and WHO plane stand.
  const relayGated = pinnedGateKey !== null;
  const crossing = hearthCrossingOf({
    pinnedGatePubKey: pinnedGateKey,
    hearthGatePubKey: social.hearthGatePubKey,
    holdsDeviceEdge:  Boolean(social.deviceEdge),
    hearthCanonDocs:  social.hearthCanonDocs,
    nexusPubkey,
  });
  const { ownHearth } = crossing;
  // The canon documents the admit named. The own-hearth gate opens exactly these, and this vessel's own oracle
  // replica points at them; the oracle plane itself stays behind the gate.
  const { hearthCanon } = crossing;
  // The oracle doc as this boot holds it: the recipe reader reads a system wiki's default recipe off it. Null
  // until genesis loads.
  let floorAtBoot: DocHandle<LarDoc> | null = null;
  // ── THE RELATIONSHIPS THIS VESSEL HOLDS — read live at boot (dyad read path) ────────────────
  // The SAME observation node's `openDaemon` makes, through the same platform-blind door
  // (`vesselDyads`, mesh): the ceremony-minted slots are the only source.
  // Every vessel class inherits this read verbatim; the pattern integrity is the ONE door.
  // The vessel's secret home, opened from its keystore record once a face stands; null where none opens.
  let secretHome: SecretHome | null = null;
  try {
    await repo.find<LarDoc>(social.daemonUrl as never);
    // THE DYADS AND SEALS REST IN THE SECRET HOME (placement over patterns), opened here once the keystore stands.
    if (social.deviceEdge) {
      try { secretHome = await openBrowserSecretHome(idbName, repo); }
      catch (e) { if (!(e instanceof SecretHomeUnavailable)) throw e; console.warn(`[secret-home] ${e.message}`); }
    }
    const dyads = vesselDyads(secretHome?.handle.doc());
    if (dyads.length > 0) {
      const boundCount = dyads.filter((d) => d.binding !== null).length;
      // THE DYAD SCOPE READS HERE: a binding counts as this hearth's only where it verifies under the fleet root the
      // leaf's edge names AND roots on the hearth that edge binds.
      const edge = social.deviceEdge;
      const atHearth = edge?.personaRootDid && edge.hearthTrueName
        ? (await verifiedFleetOfGroup(dyads, edge.personaRootDid as LarDid, new Set(), edge.hearthTrueName)).length
        : 0;
      console.log(`[dyad] this vessel holds ${dyads.length} relationship(s), ${boundCount} bound, ${atHearth} verified at this hearth.`);
    }
  } catch { /* the observation never blocks a boot — a torn read stays a torn read */ }

  // ── The spore crossing — the outbound leaf transport (opt-in via relayUrl) ─────────────────
  // When a relay URL is given AND a founding card is cached, compose the platform-blind
  // GateDial and add it to the Repo: the browser dials the node's gate, runs the gate's
  // Noise exchange on the socket, and — on a passing verdict — syncs shared docs (the second spore).
  // FLOW ⊥ AUTHORITY: this is pure authority+sync; the nalu servo / ea-backpressure is not composed here.
  // THE SEALED CROSSING. The dial knocks only under the full sovereign pin the joined face's fleet join carried (filed
  // above for the relay's hearth), presents that face under its own face-scoped key, and reads the gate's verdict under
  // the pin's signing key. A device with no face joined dials no sovereign gate: it stands at the floor and reads what
  // the floor offers (`readFloor`). A hearth resting at its floor stands no sovereign gate, so its dial meets silence
  // and re-dials until a person unlocks it.
  let relayAdapter: GateDial | null = null;
  // EACH LIT HOME DIALS FOR ITSELF (`home-dials`): each face's home as the face lights, under that face's own key.
  const gateHeld = relayUrl && relayHeld !== null && sovereignNexus !== null;
  const homeDials = standHomeDials(hives, gateHeld
    ? { url: relayUrl, pins: gatePins, hearth: hearthNameOf(relayUrl), nexus: sovereignNexus, audience: DAEMON_BAG_ID }
    : null);
  held.stood.push({ what: "relay adapter", down: () => homeDials.close() });
  // THE WALKER ROUTE IS SHUT BY NAME (`walker-route-shut`): the sealed adapter presents a face, not a walk, so the walk
  // is neither presented nor kept here, and `carryAtHearth` / `fetchFromHearth` answer null. The record the walk
  // store holds is read and never spent.
  if (relayUrl && faceJoined && (relayHeld === null || facePresentation === null || !social.contactCard)) {
    const why = relayHeld === null ? "no sovereign gate pin is held for this hearth (pin-absent)"
      : !social.contactCard ? "no social contact card is available for the pinned relay crossing"
      : `the joined face presents nothing here (${presentationRefusal ?? "presentation-absent"})`;
    console.warn(`[lararium-browser] the relay dial is idle: ${why}`);
  }
  // THE PLACE NEVER SPEAKS AS A FACE. A gate admits a place by its own key and its carriage contract (`PlaceArm`). This
  // browser holds no held root to read such a contract from, so the place's home dials nothing and the worn face's dial
  // carries the crossing's standing, under that face's own key (`followRelay`).
  const followRelay = (adapter: GateDial): void => {
    if (relayAdapter === adapter) return;
    relayAdapter = adapter;
    const stopState = adapter.onState((state) => {
      if (state.state === "connected") {
        connectionState.transition({ status: "connected", peer: { gatePubKey: state.gatePubKey } });
        return;
      }
      const current = connectionState.getSnapshot();
      const gatePubKey = current.status === "connected" ? current.peer.gatePubKey
        : "gatePubKey" in current ? current.gatePubKey : null;
      if (!gatePubKey) return;
      if (state.state === "connecting") connectionState.transition({ status: "connecting", gatePubKey });
      if (state.state === "disconnected") connectionState.transition({ status: "disconnected", gatePubKey });
      if (state.state === "refused") connectionState.transition({ status: "refused", gatePubKey, reason: state.reason });
    });
    held.stood.push({ what: "relay state", down: () => { stopState(); } });
  };
  if (gateHeld) {
    // A network change may strand a standing link on a dead socket, so this edge cuts and calls.
    const online = () => homeDials.wake({ relink: true });
    globalThis.addEventListener?.("online", online);
    held.stood.push({ what: "relay online edge", down: () => globalThis.removeEventListener?.("online", online) });
  }

  // ── Catalog ────────────────────────────────────────────────────────────────
  // The floor names public entries; the worn face's own catalog lies over it once its home lights (`worn-catalog`).
  let wornCatalog: WornCatalog | null = null;
  /** The worn face's daemon canon, once its light stood it. */
  let wornDaemonCanon: FaceDaemonCanon | null = null;
  const catalogHandle: DocHandle<LarDoc> = makeCatalogView(await bootCatalog({
    repo,
    authority: "browser-boot",
    url: bootKeys.catalogUrl,
    find: (url) => repo.find<LarDoc>(url),
    keep: (url) => { bootKeyWrites.catalogUrl = url; },
    refoundLost: (message) => console.error(message),
  }));
  emit("catalog-ready");

  // EACH LIT FACE SHOWS A SURFACE OF ITS OWN (`face-surfaces`): which island its page's words reach, and which it shows now. A
  // switch flips that one face's gate live, with no reboot, and turns no other face's page.
  const islands = faceIslands({ hats, daemon: DAEMON_SURFACE_ID });
  const wornFace = (): SessionFace => hats.worn()?.group ?? null;

  // ── Residency MECHANISM (parity with node — a tab has finite memory too) ────
  let vmManager!: BrowserVesselIslandPool;   // set in makePool
  /** What each page's port may do here; the pool asks it at every open, and a wake asks it before it warms a wiki. */
  /** A face's group once its own log proved it: no port opens for a face before that. A face lit beside the worn one stands as a
   *  hat only behind its proof (`prove`). */
  const provenGroup = (face: SessionFace): string | null => face !== wornFace() ? face : hats.worn()?.proof ? face : null;
  /** A PORT'S GRANT READS THE FACE WHOSE PAGE OPENED IT, at every message: on another face's own wiki it finds none. */
  const portPolicy: PortPolicy = opts.portPolicy ?? ((binding, islandKey) => {
    const face = islands.boundFace(binding, islandKey);
    return face === undefined ? null : pagePortGrant({ binding, islandKey, faceId: provenGroup(face), daemonKey: DAEMON_SURFACE_ID });
  });
  /** What an island says to a page's port crosses under the word that page knows it by. */
  const sayPort = opts.onPortMessage && ((binding: string, islandKey: string, msg: PortHolderMsg): void => opts.onPortMessage!(binding, islands.wordOf(islandKey), msg));
  /** A daemon island mid-restart takes no port message: its pages hear it leave, and wake again. */
  const daemonPort = (act: () => PortPlacement): PortPlacement => {
    try { return act(); } catch (err) { if (err instanceof DaemonRestarting) return { ok: false, reason: err.code }; throw err; }
  };
  /** EACH FACE'S OWN APPROVALS (`hat-readers`): an island boots with what the face its id names approved, a bare slug with the worn face's. */
  const promotes = hatPromotes(() => hats.worn()?.group ?? null);
  /** Each lit face's own panel: the verbs its presses run, and its ward answers. A press meets its own face's ledger and board. */
  const promotePanels = new Map<string, { readonly verbs: ReturnType<typeof promoteMainVerbs>; readonly wardAnswer: (args: Record<string, unknown>) => Promise<Record<string, unknown>>; readonly refresh: (whole?: boolean) => Promise<void> }>();
  /** Each lit sibling's own catalog, by its address. */
  const siblingCatalogs = new Map<string, string>();
  /** The face whose surface raised a verb: its presenter's own hat, else the booted face. */
  const pressedBy = (presenter: string | undefined): SessionFace => hats.all().find((hat) => hat.atom !== null && presenter !== undefined && bareAtom(hat.atom.key) === bareAtom(presenter))?.group ?? wornFace();
  const panelOf = (presenter: string | undefined) => {
    const face = pressedBy(presenter), panel = face === null ? undefined : promotePanels.get(face);
    if (!panel) throw new Error("promote-board-dark: the face that pressed stands no approval board here");
    return panel;
  };
  const restartWikiIsland = async (wiki: string) => {
    if (wiki === "daemon") {
      await daemonHolder.restart(KAPAE_EMERGENCY_REASON);
    } else {
      // The daemon's own engine of the wiki closes beside the mount; a restarting island holds none.
      placeOrDrop(() => daemon.placeVerb({ verb: "wiki-engine-drop", args: { wiki }, requestedBy: "promote", origin: "channel" }));
      await vmManager.unmountWiki(wiki, "island-reloading");
      const refused = activationRefusal(await wikiActivation.ensureActive(wiki));
      if (refused !== null) throw new Error(`reload ${wiki}: the wiki did not come back: ${refused}`);
    }
  };
  /**
   * STAND ONE FACE'S APPROVALS, the worn face's and each lit sibling's alike: its wiring over its own board, ledger and layers, and the
   * panel its presses reach. Every act reads its face's signed records as they stand then.
   */
  const standPromotes = async (face: {
    readonly group: string; readonly hearth: string | null; readonly atom: NonNullable<LitHat["atom"]>; readonly board: string; readonly projection: PersonaProjection;
    readonly grant: () => ((signer: string) => boolean) | null; readonly planes: { readonly persona: string; readonly intents: string };
    readonly edge: DeviceDelegationTiddler; readonly anchor: FaceAnchor; readonly chain: () => ReturnType<typeof personaKelChainForPrefix>; readonly epoch: () => number;
    readonly carried: () => LarDoc | null | undefined; readonly catalog: () => LarDoc | null | undefined;
    /** The face's root as one ward act's signer, under the route the ceremony asks for that act. */
    readonly signer: (act: string) => ReturnType<typeof browserWardSigner>;
    /** Lay the panel's snapshot in the face's wiki; null where no road reaches that wiki's volatile stage. */
    readonly push: (data: string) => void;
  }): Promise<void> => {
    const { group, atom } = face, devices = new Set(face.projection.devices), grant = (key: string) => face.grant()?.(key) ?? false;
    const cosign = async () => {
      const intents = await repo.find<LarDoc>(face.planes.intents as AutomergeUrl);
      return browserWardCosignPort({ group, atom, plane: intents, flush: () => repo.flush(),
        fold: browserFaceFold({ records: () => faceRecordsOf([heldDocOf(repo, face.planes.persona), face.carried()], group),
          chain: face.chain, group, anchor: face.anchor, deviceKey: atom.key, edge: face.edge, planes: face.planes }),
        lineage: () => { const lineage = readFace(face.chain())?.lineage; if (!lineage) throw new Error("[lararium-browser] the face's KEL folds no lineage"); return lineage; },
        fleet: () => fleets.get(fleetRootOf(hats.of(group)) ?? "")?.shadows() ?? null });
    };
    const stores = browserPromoteStores(idbName, group), cas = browserPromoteCas(), refresh = async () => { await promotePanels.get(group)?.refresh(); };
    const wiring = hatPromoteWiring({ repo, group, hearth: face.hearth, boardUrl: face.board, devices, grant: face.grant, stores, cas, atom, epoch: face.epoch,
      ward: async () => cosignPortWitness(await cosign()),
      wikiItems: promoteWikiItems({ read: (url) => docAtRest(repo, url), catalog: face.catalog, place: async () => (await placeDaemonDoc())?.doc(), addressSecret: () => readBrowserFaceAddressSecret(idbName, group) }),
      restart: restartWikiIsland, onArrive: refresh });
    const handle = await repo.find<LarDoc>(face.board as AutomergeUrl);
    const boardDoor = promoteBoardDoor({ group, face: { group, grant, device: (key: string) => devices.has(key) }, atom, epoch: face.epoch,
      // THE LOWER RIDES THE WARD: the face root signs in a per-act worker, fresh from the passphrase the person types for it.
      rootSigner: () => face.signer("a kāpae-lower"),
      board: { records: async () => promoteBoardRecords(handle.doc(), group), land: async (act) => { await landPromoteAct(handle, act); await repo.flush(); } },
      projection: () => face.projection,
      // THE CO-SIGN GATE: where the face holds two devices, a lower waits on a second one's answer (seat-harness#/the-hand-store-slices).
      cosign,
    });
    // A local process can name its own hand; this device's click carries the operator's gesture.
    const who = { kind: "hand" as const, id: atom.key };
    const api = promotePanelApi({ who, boardDoor,
      // Each face approves into the wikis it runs awake here, its daemon wiki first.
      wikis: async () => [...new Set(["daemon", ...vmManager.inspect().filter((slot) => slot.temperature === "wela" && hatOfWikiId(slot.wikiId) === face.hearth).map((slot) => hatSlugOf(slot.wikiId) ?? slot.wikiId)])],
      promotionsFor: (wiki) => promotions({ wiki, ...stores, who, items: () => wiring.itemsOf(wiki), board: wiring.board, cas,
        wardSigner: () => face.signer(`a commit in ${wiki}`), face: { grant },
        // THE DROP FLOOR (road L23): a bound record that leaves the ledger lands as a drop on the board, where no custody record reaches.
        landDrops: (tombstones) => boardDoor.drop(tombstones), owner: atom.key }),
    });
    const push = async (data: string) => { face.push(data); };
    // A quiet panel stays unpushed (the island starts quiet): a push is a verb tiddler in the daemon document, and a boot mints no content head.
    let panelQuiet = true;
    promotePanels.set(group, {
      verbs: promoteMainVerbs({ api, push }),
      // THE ANSWER DOOR: an approve of a ward ask signs inside a fresh ward act of this face, from the route the ceremony asks for it.
      wardAnswer: async (args) => {
        if (typeof args["ask"] !== "string" || typeof args["executor"] !== "string") throw new BrowserWardRefused("ward-answer-malformed");
        const entry = await browserWardAnswer({ idbName, group, atom, port: await cosign(), ask: args["ask"], executor: args["executor"],
          deny: args["deny"] === true, route: async (act) => { if (!opts.askWardRoute) throw new BrowserWardRefused("ward-needs-fresh-unlock"); return opts.askWardRoute(act, "open"); } });
        return { verdict: entry.body["verdict"], signer: entry.signer };
      },
      refresh: async (whole = false) => {
        const snapshot = await api.snapshot(), quiet = isQuietSnapshot(snapshot);
        if (quiet && panelQuiet && !whole) return;
        panelQuiet = quiet;
        await push(JSON.stringify(snapshot));
      },
    });
    promotes.stand(group, face.hearth, wiring);
  };
  let wikiActivation!: WikiActivationCap & { readonly hats: HatIslands; readonly runGranted: GrantedVerbRoad };     // set in makePool — activation-on-reference cap (minimal grant)
  let daemonHolder!: DaemonVmHolder;
  let daemon!:     DaemonVmCore;      // set in openDaemon
  let bindings:    VesselBindings | null = null;   // set there too
  let standDaemon: () => void = () => {};
  const daemonStood = new Promise<void>((resolve) => { standDaemon = resolve; });   // the pool stands first; the daemon joins it here
  /** Stand one face's own dial to the hearth, worn or beside it: its home, its presentation, its circle. */
  const dialHome = (group: string, key: string, presentation: BrowserFacePresentation) => {
    const home = hives.face(key)!;
    return homeDials.stand(key, { ...linkOf(key)!, presentation, seeks: () => circleSeeks(home.hive, circleOf(group)) });
  };
  /** The worn face's atom key, public; null at the veil floor. */
  const wornKey = (): string | null => hats.worn()?.atom?.key ?? null;
  /** The lit set (B2a, `browser-face-lives`), seated once the daemon island stands under a worn face. */
  let faceLivesNow: BrowserFaceLives | null = null;
  let wikiSense!:  WikiSenseSupervisor;   // set in wireVerbs (post-daemon)
  let slotActiveWikiId = "";
  let wikiAwaitsFace: FloorWikiRefusal | null = null;   // captured in wikiSlot
  let liftStands = false;   // a face's lift stands: its planes stay warm
  // R4 — the publication board this vessel materializes ONCE, read by every later per-island
  // plugin-offering resolution (the daemon VM's own recipe, and the pool's resolver). Mirrors
  // node's `publicationHandle`.
  let publicationHandle: DocHandle<LarDoc> | undefined;
  /** ONE WIKI, ONE PLUGIN SET: the daemon island's open, every pool mount and every engine the daemon composes for a wiki ask
   *  this resolver with that wiki's own recipe. Set in openDaemon, ahead of every asker. */
  let recipePlugins!: ReturnType<typeof islandPluginReader>;
  let pageWikis: PageWikis | null = null;
  /** The herm as a page stands it: the place's own layers, and the canon its floor carries. */
  const pageHerm = (): PageWikiFace | null => placeDaemonHandle && {
    slug: HERM_WIKI_SLUG, wiki: HERM_WIKI_SLUG, wikiUrl: floorCanonAddress(wikiBagUri(HERM_WIKI_SLUG)), facePlane: placeDaemonHandle.url,
    layers: () => standHermLayers(repo, placeDaemonHandle!, vesselIdentity.verifyingKey),
    canon: { bag: wikiCanonOf({ wikiSlug: HERM_WIKI_SLUG }), url: floorCanonAddress(wikiCanonOf({ wikiSlug: HERM_WIKI_SLUG })) },
    read: (plane, title) => ownEntry((plane === "floor" ? floorAtBoot?.doc() : catalogHandle.doc())?.tiddlers, title),
  };
  /** The names a page's wiki reads by; null until the face's own plane stands proved here. */
  const pageWikiFaceOf = (face: SessionFace): PageWikiFace | null => {
    const hat = islands.hatOf(face), worn = face === wornFace();
    const facePlane = worn ? hat?.docs.plane?.url : face === null ? undefined : social.faces?.[face]?.personaUrl;
    if (!hat?.atom || !facePlane) return null;
    return {
      slug: DAEMON_SURFACE_ID, wiki: worn ? DAEMON_SURFACE_ID : hatWikiId(hearthName(hat.atom.key)), wikiUrl: worn ? social.daemonUrl : floorCanonAddress(wikiBagUri(DAEMON_SURFACE_ID)), facePlane,
      canon: worn && wornDaemonCanon ? { bag: hat.docs.canonBag!, url: wornDaemonCanon.url } : null,
      read: (plane, title) => ownEntry((plane === "floor" ? floorAtBoot?.doc() : catalogOf(face))?.tiddlers, title),
    };
  };

  // Push the live switcher state INTO the daemon widget (main → local, reactive — never
  // a poll): the switcher-state worker verb writes $:/temp/lares/switcher (volatile, local)
  // so the daemon's projected list re-renders. Called on every activation change and on
  // summon. Fire-and-forget — a lost push self-heals on the next change or summon.
  /** Every wiki this vessel names, awake or cold: the catalog's own, then the floor's. */
  const wikisNamed = (catalog: LarDoc | null | undefined = catalogHandle?.doc()): string[] => [...new Set([DAEMON_SURFACE_ID,
    ...recipeSlugsOf(catalog?.tiddlers, "catalog"), ...recipeSlugsOf(floorAtBoot?.doc()?.tiddlers, "floor")])];
  /** The catalog one face reads its wikis by: the worn face's, or a lit sibling's own, null until this browser holds it. */
  const catalogOf = (face: SessionFace): LarDoc | null | undefined => {
    if (face === wornFace()) return catalogHandle?.doc();
    const url = face === null ? undefined : siblingCatalogs.get(face);
    return url === undefined ? null : heldDocOf(repo, url);
  };
  /** Point one face at one surface. */
  const showSurface = (surfaceId: string, face: SessionFace = wornFace()): void => { islands.show(face, surfaceId); };
  /** Wake a wiki and show it to one face: null once it shows, else why it stays shut, whether the wake refuses or throws. The booted
   *  face's switcher list, which the daemon island paints, says it too. */
  const openWiki = async (slug: string, face: SessionFace = wornFace()): Promise<string | null> => {
    const island = islands.islandOf(face, slug);
    const refused = !wikiActivation ? "this vessel opens no wikis yet"
      : island === null ? "surface-unknown"
      : await engines.errand(island, undefined, { page: async () => null, worker: () => wikiActivation.ensureActive(island).then(activationRefusal, (err: unknown) => err instanceof Error ? err.message : String(err)) });
    if (refused === null) showSurface(slug, face);
    else console.warn(`[wiki-switch] ${slug} stays shut: ${refused}`);
    pushSwitcherState(refused === null ? "" : `${slug} did not open: ${refused}`, face);
    return refused;
  };
  /** The road each page's call and press takes, and each record this vessel reads for a face (`wiki-call-road`). Set in wireVerbs. */
  let calls!: VesselCalls;
  // A LIT FACE'S OWN RECORDS read and rest in its own daemon wiki (`face-record-door`), as the node's do.
  const faceRecords = faceRecordDoor((verb, args) => calls.run(wornKey() ?? null, verb, args), () => daemonStood.then(() => daemon.workerEa));
  // The four wiki verbs and the light's hold seating, over the one mesh body (`wiki-verbs`).
  const faceWikis = wikiVerbs({
    activation: () => wikiActivation,
    pool: () => vmManager,
    holder: () => BROWSER_WIKI_HOLDER,
    records: () => liftStands ? faceRecords : null,
    // The daemon stands always and holds no place in the pool: picking it goes home.
    open: async (slug) => {
      if (slug === DAEMON_SURFACE_ID) { showSurface(slug); pushSwitcherState(); opts.onHome?.(wornFace()); return { ok: true }; }
      const why = await openWiki(slug);
      return why === null ? { ok: true } : { ok: false, detail: why };
    },
    changed: () => pushSwitcherState(),
  });
  /** The face each page standing its own wiki wears, by its session. */
  const pageFaces = new Map<string, SessionFace>();
  /** Paint one panel on every page of one face (`page-panels`), or on one session's page. A page that left meanwhile shows nothing. */
  const paintPanel = (face: SessionFace, verb: string, args: Record<string, unknown>, session?: string): void => {
    for (const [at, wearing] of pageFaces) if (wearing === face && (session === undefined || session === at)) {
      pageWikis?.place(at, verb, args).catch((err: unknown) => { if (pageFaces.has(at)) console.warn(`[vessel] a page did not take its ${verb}: ${err instanceof Error ? err.message : String(err)}`); });
    }
  };
  /** The wiki each such page stands, by its session: its face's own daemon wiki, or the herm. */
  const pageStands = new Map<string, string>();
  /** The page an ask for an island's wiki runs in: the one that asked, else for a face's daemon wiki the newest that stands it. The herm
   *  stands in its own worker for everyone else. */
  const pageOf = (island: string, asked?: string): string | undefined => {
    const at = [...pageStands].filter(([session, wiki]) => wiki === island && pageWikis?.stands(session)).map(([session]) => session);
    return asked !== undefined && at.includes(asked) ? asked : island === HERM_WIKI_SLUG ? undefined : at.at(-1);
  };
  /** ONE ENGINE PER FACE'S DAEMON WIKI: its page's, or a worker's that wakes for an errand. */
  const engines = oneEngine({
    page: pageOf, pages: (island) => [...pageStands].filter(([session, wiki]) => wiki === island && pageWikis?.stands(session)).map(([session]) => session),
    worker: (island) => vmManager.has(island), cool: (island) => residency.cool(island, "reclaimed"),
  });
  const facesOnPages = (): SessionFace[] => [...new Set(pageFaces.values())];
  /** Paint every panel of one page afresh, as its wiki stands. */
  const paintPage = (session: string, face: SessionFace): void => {
    pushSwitcherState("", face, session); void pushPersonaState("", session); pushCircleState(undefined, face, session);
    if (face !== null) void promotePanels.get(face)?.refresh(true).catch(console.warn);
  };
  const pushSwitcherState = (refused = "", only?: SessionFace, session?: string): void => {
    if (!daemon || !vmManager || !wikiActivation) return;
    const active = vmManager.inspect().filter((s) => s.temperature === "wela").map((s) => s.wikiId);
    // The recipe surface edits the vessel's HOME wiki (always present) — read its bag-stack through the ONE
    // recipe reader (the vessel's own composition in the catalog shadows a system wiki's default in the
    // oracle), so the widget paints the stack the mount and the live watch stand on.
    const recipeSlug = slotActiveWikiId ? slugFromUri(slotActiveWikiId) : "";
    let recipe: string[] = [];
    if (recipeSlug) {
      const rec = effectiveRecipe(recipeSlug, (plane, title) =>
        ownEntry((plane === "floor" ? floorAtBoot : catalogHandle)?.doc()?.tiddlers, title))?.record;
      if (rec) recipe = bagStackFromRec(rec);
    }
    // Add-candidates: the daemon-resolvable system library bags not already in this
    // recipe. The projection round-trip relays CLICKS only (never text input), so
    // recipe-add rides click-to-add candidates rather than a typed URI.
    const inRecipe = new Set(recipe);
    const availableBags = [BAG_IDS.lararium, BAG_IDS.crossroads]
      .filter((b) => !inRecipe.has(b));
    for (const face of only === undefined ? facesOnPages() : [only]) {
      const catalog = catalogOf(face), named = wikisNamed(catalog);
      paintPanel(face, "switcher-state", {
        wikis:         [...new Set([...named, ...active])].join(" "),
        names:         wordsInVessel(named, handedWikisOf(catalog)),
        active:        active.join(" "),
        held:          [...wikiActivation.held(BROWSER_WIKI_HOLDER)].join(" "),
        surface:       islands.shownBy(face),
        refused,
        recipeSlug,
        recipe:        recipe.join(" "),
        availableBags: availableBags.slice(0, 8).join(" "),
      }, session);
    }
  };
  // Push the live PERSONA multitude INTO the daemon persona surface (main → local, reactive):
  // main HOLDS the IDB persona vault, so it reads the multitude-view here + writes it through the
  // `persona-state` worker verb onto the volatile $:/temp/lares/personas. PRIVATE-all: the view is
  // built with NO public-handle view, so every persona reads private-only — no glamour federates
  // off this push. Fired after a mint/wear + on daemon summon. Fire-and-forget (a lost push self-
  // heals on the next mint/wear or summon), mirroring pushSwitcherState.
  const pushPersonaState = async (refused = "", session?: string): Promise<void> => {
    const vault    = await makeBrowserIdbPersonaVault(idbName);
    const petnames = await makeBrowserPersonaPetnameStore(idbName);
    const view     = await personaMultitudeView(vault, petnames);   // no publicView → private-only
    const active   = await loadBrowserActivePersona(idbName);
    const custody  = await readBrowserCustody(idbName);
    const held     = await readBrowserVesselFaces(idbName);
    for (const face of facesOnPages()) {
      paintPanel(face, "persona-state", { ...personaPanelStateArgs(view, islands.hatOf(face)?.ordinal ?? active), others: held.filter((one) => one !== face).join(" "),
        custody: custody.reading, custodyClears: CLEAR_CUSTODY_CLEARS, refused }, session);
    }
  };
  // The default circle the daemon follow panel paints — the primary system circle seedCirclesDoc plants.
  const CIRCLE_PANEL_DEFAULT = "following";
  // RENDER the daemon follow surface FROM the sovereign circles doc (the follow-graph's SOURCE OF TRUTH). The
  // daemon WORKER holds the circles doc by access, so `circle-list` reads the membership there and writes the volatile
  // $:/temp/lares/circles itself — main only TRIGGERS. The circles doc is PRIVATE + fleet-synced same-operator (a follow
  // shows on ALL the operator's own devices) and NEVER federates. Petname/glamour ride blank until the handle-
  // book co-moves onto the circles doc (the open fork). Fired on a follow/unfollow + daemon summon; fire-and-forget.
  const pushCircleState = (circleId = CIRCLE_PANEL_DEFAULT, only?: SessionFace, session?: string): void => {
    for (const face of only === undefined ? facesOnPages() : [only]) {
      const hat = islands.hatOf(face), key = hat?.atom?.key;
      if (!key) continue;                                  // no face, no follows
      void calls.run(key, "circle-list", { circle: circleId }).then((said) => { paintPanel(face, "circle-state", { circle: circleId, members: said["members"] ?? [] }, session); },
        (err: unknown) => { console.warn(`[vessel] the follows of ${face?.slice(0, 12) ?? "no face"}… stay unpainted: ${err instanceof Error ? err.message : String(err)}`); });
    }
  };
  // The ONE residency collector + pool-wiring, composed through the SHARED factory (both vessels
  // call it). Browser advertises the MINIMAL grant (a small live-wiki set + one held wiki
  // besides the daemon bag) and supplies its vessel-specific hooks: it stays SILENT on a cool (node
  // narrates the cool) and holds NO durable mailbox, so an undeliverable alert WARNS + drops
  // best-effort (node parks it durably). getPool reads vmManager lazily (the forward-ref pattern).
  const residencyWiring: VesselResidency = makeVesselResidency(
    () => vmManager,
    { wikiActivationCap: BROWSER_WIKI_ACTIVATION_CAP, wikiHoldBudget: BROWSER_WIKI_HOLD_BUDGET,
      wornCanon: () => { const bag = hats.worn()?.docs.canonBag; return bag && wornDaemonCanon ? { bag, url: wornDaemonCanon.url } : null; } },
    {
      onUndeliverableAlert: (wikiId, verbOpts, reason) =>
        warnDroppedBrowserAlert(
          wikiId,
          String(verbOpts.args["message"] ?? ""),
          (verbOpts.args["cause"] as string) || undefined,
          reason,
        ),
    },
  );
  const residency = residencyWiring.residency;

  // ── The WHO plane as a LEAF — RESOLVE the per-Nexus crossroads board; announce NOTHING ──
  // Networked only: the board needs the relay to sync, and the island key (`nexusPubkey`) scopes the
  // causal island so a human's two vessels resolve the SAME board. Boot composes whoFaceCap with NO card: it
  // resolves the island's WHO board through the deterministic crossroads address and layers it writable so
  // the relay syncs, giving this vessel RECOGNITION (it reads every peer's card) while publishing none of its
  // own. The identity half of the two-key atom (WHO ⊥ WHERE); the mesh carriage as a leaf (WHERE) composes here once the page's carriage door hands in a peer list (the mesh-leaf door, owed). No relay/gate → [].
  //
  // NO BOOT-TIME FACE, by construction rather than by gate. Canon never collapses binding-the-vessels into
  // announcing-the-identity, so publishing rides a deliberate holder act through the component's `announce` —
  // the ONLY thing that ever federates stays a glamour the human consciously posts, never a boot side-effect.
  // (A boot-minted card also had to name SOME key, and the only key at hand is this vessel's own — publishing
  // it would put the substrate key on the social board, the one co-surface the two-key atom forbids.)
  const whoExtraCaps: CapModule[] = relayGated ? await (async () => {
    const crossroadsHandle = await materializeSharedLarDoc(repo, crossroadsDocUrl(nexusPubkey), "board:crossroads");
    return [whoFaceCap({ repo, crossroadsHandle, nexusPubkey })];
  })() : [];

  const result = await composeBrowser<BrowserVesselIslandPool>({
    keel: {
      repo,
      catalogHandle,
      waitHandle: <T>(url: AutomergeUrl) => waitHandle<T>(repo, url),
      // THE SYSTEM CANON THE SHORE NAMES: this browser vessel reads no Kahu realm registration today, so it names none and
      // reads the floor through `@floor`; a browser that stands the node's role later names its canon here.
      systemCanon: async () => ({}),

      // Genesis is required only for a first materialization or a source-backed byte fetch. The oracle island is a LIVE
      // CRDT under the DETERMINISTIC doc id (floorGenesisDocUrl): materializeGenesisIsland
      // does find-FIRST (a prior boot persisted it to IndexedDB → reload intact; a peer
      // synced it → adopt) ELSE materializes it fresh from the plain-data seed and imports
      // it under that id. No binary import, no merge-into-stale reconcile. One
      // call, isomorphic with the node loadOrMaterializeFloor.
      loadGenesis: async () => {
        await writeBootKeys(idbName, bootKeyWrites);
        emit("bootstrap-kept");
        const islandHandle = await materializeGenesisIsland(repo, genesisSeed, "browser-genesis");
        floorAtBoot = islandHandle;
        if (ownHearth) {
          // The admit names the canon this leaf opens. Seated on this vessel's own catalog, the keel and
          // every island mount the hearth's documents through the reading every vessel shares.
          // CANON MOUNTS ONLY WHERE ITS WORDS REST HERE. The hearth keeps its canon in its place's own home, and a face's link carries the
          // face's stores and the public boards alone. So a pointer to canon this browser lacks would hold the page at a wait nothing ends;
          // the leaf reads the floor's canon instead.
          const named = Object.keys(hearthCanon), rests = new Set<string>();
          await Promise.all(named.map(async (title) => { if (await docAtRest(repo, hearthCanon[title]!).catch(() => null)) rests.add(title); }));
          await seatHearthCanon(catalogHandle, Object.fromEntries(Object.entries(hearthCanon).filter(([title]) => rests.has(title))));
          console.log(named.length > 0
            ? `[lararium-browser] hearth canon named by the admit: ${named.map((title) => `${title} ${rests.has(title) ? "mounts" : "rests elsewhere, so the floor's canon reads"}`).join(", ")}`
            : "[lararium-browser] the admit names no hearth canon — this leaf mounts a wiki document of its own; take a fresh admit from the hearth to open its wiki");
        }
        const coreHash = ownEntry(islandHandle.doc()?.blobs, ENGINE_CORE_ID)?.sha256 ?? null;
        if (!coreHash) throw new Error("[openBrowserVessel] genesis island missing ENGINE_CORE_ID blob metadata");
        // Populate the OPFS CAS — the worker pulls engine + plugin bytes by CID from here
        // (the breath path), never CRDT-syncing the bytes over the port. The genesis CRDT now
        // carries METADATA only; the bytes ship as genesis/cas/<cid> files. Fetch them over HTTP
        // by the seed-derived inventory (the browser face of the node mirrorGenesisCasFs). Once in OPFS they
        // persist (write-once-read-many), so later/replica boots need no separate inventory file.
        const casManifest = genesisSeed ? genesisCasManifestFromSeed(genesisSeed) : undefined;
        const casCids = casManifest
          ? casManifest.blobs.map(({ cid }) => cid)
          : genesisCasCidsFromFloor(islandHandle.doc()!);
        // The seed is the immutable authorization for a remote CAS fetch. A persisted
        // mutable Oracle may name continuity members for a local restart, but it may
        // never widen the remote byte request.
        if (genesisCasBaseUrl && casManifest) await fetchGenesisCasToOpfs(casManifest, genesisCasBaseUrl);
        const missing = (await Promise.all(casCids.map(async (cid) => {
          const bytes = await readCasBlobFromOpfs(cid);
          return bytes && sha256HexBytesSync(bytes) === cid ? null : cid;
        }))).filter((cid): cid is string => cid !== null);
        if (missing.length > 0) {
          throw new Error(
            `[openBrowserVessel] genesis CAS member(s) unavailable: ${missing.join(", ")} — ` +
            "provide the immutable genesis seed/CAS source before starting a worker",
          );
        }
        // The served seed's inventory verified whole above, its floor's envelopes inside the fill: its floor stands offered from here.
        if (genesisCasBaseUrl && casManifest) seedFollow.stands(genesisFloorCidOf(islandHandle.doc()));
        return { islandHandle, coreHash, bootstrap: social };
      },

      tempStore: () => new MemoryTiddlerStore(),

      // Corpus capability (parity — browser syncs corpus bags too; shared loader).
      loadCorpora: (composite) => loadCatalogCorpora({
        repo, catalogHandle,
        mintLocalHandle: (docUrl) => waitHandle<LarDoc>(repo, docUrl),
        source: "browser-boot",
      }, composite),

      ...(onPhase ? { onPhase } : {}),
    },

    wikiSlot: (assembly: VesselCoreAssembly): VesselWikiSlot => {
      const sel = { slug: wikiId, source: "boot-arg" as const };   // every boot stands on its own ask; a lit face's home preference reads at light
      // A page that wears no face boots no user wiki (the sealing scope), and its floor stands all the same: it refuses THAT
      // wiki by name before the wiki mounts, stands on its floor wiki, and names the one that waits on the page's status.
      wikiAwaitsFace = facelessWikiWaits({ wikiId: sel.slug, source: sel.source, wikiBagId: recipeHostFacets(slugFromUri(sel.slug)).wikiBagId,
        faceWorn: facedBootstrap(social) !== null, catalog: (assembly.catalogHandle.doc() as LarDoc | undefined)?.tiddlers });
      if (wikiAwaitsFace) console.log(`[vessel] ${wikiAwaitsFace.message}`);
      const slug = wikiAwaitsFace ? FLOOR_WIKI : sel.slug;
      slotActiveWikiId = slug;
      // A VISIT WITH A FACE OPENS AT HOME, that face's daemon wiki (here-reads-by-where-one-stands). A visit with none stays on the floor
      // wiki, where it can write. `wikiId` stands mounted beneath either way, and a summon or a picked wiki flips the surface live.
      if (facedBootstrap(social) === null) islands.show(null, slug);
      const facets = recipeHostFacets(slugFromUri(slug));
      return {
        activeWikiId: slug, wikiSlug: facets.wikiSlug,
        wikiKey: facets.wikiKey, wikiBagId: facets.wikiBagId,
        workingBagId: facets.workingBagId,
      };
    },

    openDaemon: async ({ assembly, slot }) => {
      if (!daemonWorkerUrl) throw new Error("[openBrowserVessel] daemonWorkerUrl REQUIRED (genesis present → sovereign daemon island)");
      // Register the per-Nexus crossroads (public oracle plane) in this vessel's catalog so the daemon recipe resolves
      // it. Isomorphic: node + browser share registerCrossroadsPointer, and the daemon core splices
      // the crossroads bag into the recipe + registerBags for either vessel — only the nexus key differs (here the
      // relay's gate key, so a human's two vessels register the SAME crossroads doc).
      if (relayGated) await registerCrossroadsPointer(repo, assembly.catalogHandle, nexusPubkey);
      /** The documents a face's planes rest in, as this browser's boot record names them under that face alone. */
      planesOf = (group) => {
        const face = overlaysOf(social)[group] ?? (social.personaGroupId === group ? social : null);
        return face ? [face.personaUrl, face.intentsUrl, face.identitiesUrl, face.circlesUrl, face.sessionsUrl,
          face.deviceEdge ? fleetEdgeBoardDocUrl(face.deviceEdge.personaRootDid) : null] : [];
      };
      // THE CATALOG PLANE REGISTERS, as the node's boot registers it: a face's five planes ride the bootstrap, and every verb
      // and gate that reads a persona plane (the face bag ledger, the join's crash-replay record, the grant record) resolves
      // it from the catalog registry. Idempotent: the url the seed already names re-writes identically.
      const registerInCatalog = planeRegistrar(assembly.catalogHandle, () => null);
      // The planes register AFTER the face proof below, and only the ones a proof vouched for.
      // The worker boots on the WORN persona's binding. The face atom seeds its Keyhive Individual;
      // the place KEL seed never derives the persona-root. `signerDid` +
      // `deviceEdge` carry the WORN PersonaGroup root's founder-signed binding (the Binding Gate pins
      // that root). The selector chooses WHICH face, and `readFaceMount` reads that face's OWN mount entry from
      // its anchors — every face, the founding face among them — over the PersonaVault both vessel classes
      // implement, so the node and browser boots cannot drift on the answer.
      // THE VEIL FLOOR BOOTS NO FACE (the-veil-ladder#/the-base-model): a boot record that names no PersonaGroup proves no face,
      // reads no atom, anchor or KEL, and stands none of the face's wiring (promote, ward). Everything a face proves
      // lives in `faced`; the floor reads null there, and the island boots on the vessel's own key alone (the node's floor shape).
      const bootFace = facedBootstrap(social);
      const faced = bootFace === null ? null : await (async (social: FacedBootstrap) => {
        const wornMount = await readFaceMount(
          await makeBrowserIdbPersonaVault(idbName),
          (why) => console.warn(`[lararium-browser] ${why}`),
          { refuse: "throw" },   // a face whose mount entry stands torn refuses; it never comes up as another face
        );
        if (wornMount !== null && wornMount.handleIndex !== 0) {
          console.log(`[lararium-browser] worn h${wornMount.handleIndex} — the face lights from its OWN mount entry`);
        }
        // THE WORN FACE'S ATOM: the random seed in this face's own custody record. A face whose record is absent refuses by
        // name, and an atom the device edge does not name refuses too: this browser never signs a face act with
        // another key.
        if (wornMount === null) throw new FaceMountRefused(FOUNDING_PERSONA_INDEX, "any anchors at all");
        const wornGroup = wornMount.personaGroupId, wornEdge = wornMount.deviceEdge;
        const ordinal = await browserFaceOrdinal(idbName, wornGroup);
        if (ordinal === null) throw new Error("[lararium-browser] this browser's face index names no entry for the face its mount names; re-found or re-admit it");
        // THE ORDINAL READS OFF THIS BROWSER'S FACE INDEX (its join order), never the mount entry's hearth-side handle: a joined h1 can sit at index 0 here.
        hats.stand({ ...hatOfMount(wornMount), ordinal, edge: wornEdge });
        hats.wear(wornGroup);
        const wornAtom = await keeping.hat(wornGroup);
        if (wornAtom === null) throw new FaceAtomMissing(wornGroup);
        hats.dress(wornGroup, { atom: wornAtom });
        if (wornAtom.key !== wornEdge.deviceVerifyingKey) {
          throw new Error("this face's atom differs from its device edge; re-found or re-admit it");
        }
        await keeping.stand(repo, wornGroup);
        if (social.contactCard && facePresentation !== null) {
          const dial = dialHome(wornGroup, wornAtom.key, facePresentation);
          if (dial) { followRelay(dial); dial.connect(); }
        }
        // THE VESSEL KEEPS NO VEIL ARCHIVE: the worn face's island reads its own from its rest. A keystore record an earlier custody
        // left stays, orphaned and unread; removing it stays the operator's hand act (founding-runbook#/veil-orphans).
        // THE COMPOSE SITE'S WORKING SLOT: the worn face's address secret from its keystore record, and the floor's own anchor its
        // working documents key by, read from what this vessel holds: a place KEL where the leaf founded one, else the private
        // Nexus of one it stands as at the floor (its own key, `nexusStandsAt.ownVesselKey`), which a join never moves. The
        // switch between faces stays owed (W4).
        const wornAddressSecretBytes = await readBrowserFaceAddressSecret(idbName, wornGroup);
        const wornAddressSecret = wornAddressSecretBytes ? hex(wornAddressSecretBytes) : null;
        wornAddressSecretBytes?.fill(0);
        // THE FACE'S CATALOG STANDS AHEAD OF ITS PROOF: a face other than the founding one finds its intents plane there.
        wornCatalog = wornAddressSecret ? expectWornCatalog(catalogHandle, wornAddressSecret) : null;
        if (wornCatalog) held.stood.push({ what: "the face's catalog", down: await wornCatalog.stand({
          repo, begins: (documentId) => hives.begins(documentId, wornAtom.key), log: (line) => { console.log(line); } }) });
        const placeKel = await loadBrowserPlaceKel(idbName).catch(() => null);
        const faceAnchor = await requireBrowserFaceAnchor(idbName, wornGroup);
        const personaKelPrefix = wornMount.personaKelPrefix;
        // THE PERSONA-KEL PIN — the continuity anchor the Binding Gate walks. Read the pinned identifier's
        // seq-sorted key-event-log from the per-Nexus KEL board of the ISLAND this vessel stands in,
        // against the LOCAL replica "as of last sync" (no-global-now). FAIL-CLOSED: a chain the replica does not
        // carry HALTS the boot (never a global lookup, never a fall-through to the raw signer pin).
        //
        // ── THE CLIMB'S CARRY — run BEFORE the gate walks, which is the whole cure ──────────────────
        // A founding leaf seats this inception on the board keyed by the island resolved AT THAT MOMENT,
        // and for a leaf that dials no anchor that island is its OWN key (the founding call above says so
        // in as many words). Configuring the hearth this page dials re-keys the board, and this gate
        // REFUSES rather than degrades — so the leaf walk found-offline → configure-the-anchor → reload
        // left a vessel that never booted again, and unlike the node's operator this one holds no remedy
        // at all. The carry moves the pinned chain onto the island this boot resolved, reading only the
        // islands BELOW it (`nexusIslandsBelow` is empty at the bottom and empty when torn, so nothing
        // ever descends). Idempotent: a destination that already carries it writes nothing, which is
        // every later boot. The gate is untouched — the events land verbatim, their own cids and their own
        // rotation signatures, and the same verifier judges them exactly as on the board they came off.
        await carryPersonaKelUpTheGradient({
          repo, nexusPubkey, prefix: personaKelPrefix,
          priorIslands: nexusIslandsBelow(nexusStandsAt),
        });
        const kelBoard = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(nexusPubkey), "board:persona-kel");
        const personaKelChain = personaKelChainForPrefix(kelBoard.doc(), personaKelPrefix);
        if (!personaKelChain || personaKelChain.length === 0) {
          throw new Error(`[lararium-browser] persona-KEL chain for ${personaKelPrefix.slice(0, 20)}… absent from the local board — the Binding Gate cannot reach a head (fail-closed).`);
        }
        // THE FACE PROVES ITSELF FROM ITS SIGNED RECORDS (node parity): the founding under the anchored prefix, every plane
        // this boot mounts named by a signed act, and this device seated by a signed admission. The persona plane and the
        // daemon doc (where an admit bundle's acts rest) both carry records; the fold judges them.
        // WHAT THE FACE PROOF VOUCHED FOR, read by everything below that mounts or authorizes a plane: the worn face's persona plane (the
        // url the proof checked) and the proven persona planes by group. Nothing below reads the founding bootstrap's singular fields.
        let provenPromoteUrl: string | null = null;
        const provenPlanes = new Map<string, string>();
        let daemonCanon: FaceDaemonCanon | undefined;
        {
          // A FACED BOOT PROVES ITS FACE: a social record that omits the persona plane cannot skip the proof.
          // The founding bootstrap names ONE face's shared documents: the worn face's persona plane reads off its own plane entry,
          // and the identities/circles planes ride the proof only where the worn face IS the founding face that names them.
          const foundingFace = wornGroup === social.personaGroupId;
          const wornPlaneUrl = foundingFace ? social.personaUrl : (social.personaPlanes.find((p) => p.personaGroupId === wornGroup)?.url ?? null);
          if (!wornPlaneUrl) throw new Error("[lararium-browser] Face proof: plane persona; the bootstrap names no persona plane for a face with a sealed anchor; re-found or re-admit the face");
          const wornIntentsBag = personaSiblingBagIds(personaBagIdFor(wornGroup))!.intents;
          const wornIntentsUrl = foundingFace ? social.intentsUrl : tiddlerText(ownEntry(assembly.catalogHandle.doc()?.tiddlers, wornIntentsBag));
          if (!wornIntentsUrl) throw new Error("[lararium-browser] Face proof: plane intents; the vessel names no intents plane for a face with a sealed anchor; re-found or re-admit the face");
          const planeDoc = heldDocOf(repo, wornPlaneUrl);   // an unsynced plane proves from the admit bundle in the daemon doc
          const proof = proveFaceFromLog({
            // THE CARRIED ACTS rest in the secret home until the plane syncs (an unsynced plane proves from the admit's acts there).
            records: faceRecordsOf([planeDoc, secretHome?.handle.doc()], wornGroup),
            chain: personaKelChain, group: wornGroup, anchor: faceAnchor, deviceKey: wornAtom.key, edge: wornEdge,
            planes: { persona: wornPlaneUrl, intents: wornIntentsUrl, ...(foundingFace ? { identities: social.identitiesUrl, circles: social.circlesUrl } : {}) },   // the face's shared documents; sessions stay per vessel
          });
          if (!proof.ok) throw new Error(`[lararium-browser] Face proof: ${proof.refusal.why}${"plane" in proof.refusal ? ` ${proof.refusal.plane}` : ""}; re-found or re-admit the face`);
          const wornRelation = faceRelationOf(proof.projection);
          if (wornRelation) daemonCanon = await standFaceDaemonCanon({ repo, state: await readStateDoc(), faceRelation: wornRelation });
          provenPromoteUrl = adoptedPromoteUrl(adoptPromotePlane(proof.projection, wornGroup));
          // THE VERIFIED HEAD PINS THE ANCHOR'S LOG FRONTIER: a later boot that reads an older valid log names `frontier-falls`.
          // The LEASE rises with it, from a VERIFIED observation alone (a signed advance by the KEL's current roster), so a later
          // missing or replayed older slot never lowers the epoch this device already accepted.
          const head = proof.projection.head;
          const leased = raiseAnchorFromSlots(faceAnchor, leaseSlotTexts(secretHome?.handle.doc(), wornGroup), personaKelChain);
          const pinned = head ? raiseFaceFrontier(leased, { actSeq: head.seq, actCid: head.cid }) : leased;
          if (pinned !== faceAnchor) await keepBrowserFaceAnchor(idbName, pinned);
          // THE FACE LABEL, once the verified head pins, as the node vessel writes it whenever a face stands (`face-labels`): the shared seam decides the
          // record (`@lararium/mesh` `face-label.ts`), and this browser rests it in its OPFS under `face-labels/<F>.json`, so a
          // face founded here names itself as one founded on a node does. An aid, never a gate: a browser with no OPFS says so.
          if (wornRelation) {
            const relation = wornRelation, group = wornGroup;
            void (async () => {
              const handleIndex = await browserFaceOrdinal(idbName, group);
              if (handleIndex === null) return;
              const label = await writeBrowserFaceLabel({ relation, petname: await (await makeBrowserPersonaPetnameStore(idbName)).get(handleIndex), handleIndex });
              if ("refused" in label) console.warn(`[face-label] the label for ${relation} rests nowhere: ${label.refused} (this browser holds no origin-private file system)`);
            })().catch((e: unknown) => console.warn(`[face-label] the label for ${relation} did not write: ${e instanceof Error ? e.message : String(e)}`));
          }
          // EVERY PLANE FAMILY REGISTERS THROUGH A FACE PROOF, and only after it: the worn face's planes ride the proof above, and a
          // face this boot does not wear registers its persona plane only where its own sealed anchor, the verified KEL and its
          // signed log vouch for that url. A bootstrap entry no proof backs registers nothing.
          hats.dress(wornGroup, { anchor: pinned, proof: { projection: proof.projection, relation: wornRelation, kel: { prefix: personaKelPrefix, chain: personaKelChain } } });
          // THE WORN FACE'S PLANES CROSS AT ITS OWN HEARTH as its signed log names them, and only now: no plane url read off the
          // unsealed bootstrap crossed before this proof. The repo asks the hearth again for what the gate now opens.
          crossing.openFacePlanes(provenCrossingPlanes(proof.projection, {
            persona: wornPlaneUrl, intents: wornIntentsUrl, promote: provenPromoteUrl,
            ...(foundingFace ? { identities: social.identitiesUrl, circles: social.circlesUrl, sessions: social.sessionsUrl } : {}),
          }));
          provenPlanes.set(wornGroup, wornPlaneUrl);
          // A browser's record names the worn face's plane alone; every other face proves at its own lift (`browserJoinedFacePorts`).
          registerPersonaPlanes(social.personaPlanes, provenPlanes, () => registerInCatalog);
          if (!foundingFace) registerInCatalog(wornIntentsBag, wornIntentsUrl);
          const named = provenPlaneUrls(proof.projection, { circles: social.circlesUrl ?? null, identities: social.identitiesUrl ?? null, sessions: social.sessionsUrl ?? null, intents: wornIntentsUrl });
          if (foundingFace && social.personaBagId) {
            // The bootstrap rests unsealed in this origin's IndexedDB, so a url read from it proves nothing alone: each sibling
            // registers only as the face's signed log names it, the one rule the node composer holds too.
            registerProvenPlanes(registerInCatalog, wornGroup, named);
          }
          provenPromoteUrl = await adoptPromoteBoard({ repo, group: wornGroup, projection: proof.projection });
          hats.dress(wornGroup, { docs: { canonBag: wornRelation ? daemonFaceCanonBag(wornRelation) : null, board: provenPromoteUrl, plane: { url: wornPlaneUrl, proved: named } } });
          const promoteFace = liveFace({ group: wornGroup, prefix: personaKelPrefix, bootChain: personaKelChain, anchor: faceAnchor, board: repo.find(personaKelBoardDocUrl(nexusPubkey)) });
          if (provenPromoteUrl) await standPromotes({
            group: wornGroup, hearth: null, atom: wornAtom, board: provenPromoteUrl, projection: proof.projection, grant: () => promoteFace.read()?.grant ?? null,
            planes: { persona: wornPlaneUrl, intents: wornIntentsUrl }, edge: wornEdge, anchor: pinned,
            // The chain as the board holds it now, so a second device admitted since boot holds the lower.
            chain: () => personaKelChainForPrefix(kelBoard.doc(), personaKelPrefix), epoch: () => readFace(personaKelChain)?.lineage.at(-1)?.epoch ?? 0,
            carried: () => secretHome?.handle.doc(), catalog: () => assembly.catalogHandle.doc(),
            signer: async (act) => browserWardSigner(idbName, FOUNDING_PERSONA_INDEX, await wardRouteFor(act)),
            push: (data) => { paintPanel(wornGroup, "promote-state", { data }); },
          });
          // THIS DEVICE'S OWN ENTRY joins the face's shared documents the moment its replica holds them (a causal read, never a timer or the next boot).
          if (foundingFace && social.identitiesUrl && social.circlesUrl) {
            const joining = joinFaceDocumentsOnArrival(repo, { identities: social.identitiesUrl, circles: social.circlesUrl }, wornAtom.key, displayName);
            held.stood.push({ what: "the face documents join", down: () => joining.stop() });
          }
        }
        wornDaemonCanon = daemonCanon ?? null;
        return { wornAddressSecret, placeKel, provenPlanes, daemonCanon };
      })(bootFace);
      // THE WORN FACE AS ONE VALUE, whole by here: this opening moves no pointer, so everything below reads the one hat.
      const hat = hats.worn();
      const { wornAddressSecret = null, placeKel = null, daemonCanon = null, provenPlanes = new Map<string, string>() } = faced ?? {};
      const daemonAuth = {
        // Each wiki runs in its own island here too, so the daemon sends an act there and boots no second engine for it.
        wikisAtHome: true as const,
        // THIS WORKER ANSWERS EACH WIKI'S BINDING (`vessel-bindings`), so the island stands no seat of its own.
        bindsAtVessel: true as const,
        placeVerifyingKey: vesselIdentity.verifyingKey,
        stand: globalThis.crypto.randomUUID(),
        // A BROWSER VESSEL HOLDS NO SEALED IDENTITY HOME, so no seal stands that could hold the archive-write door shut.
        // The field rides REQUIRED so a populator that answers nothing fails at the compiler rather than at review.
        archiveOpens: true,
        // THE ATOM rides to the island by its public key alone; the island asks this vessel to sign, by named act, over its hive's port.
        // THE VEIL FLOOR RIDES NONE OF THE FACE PINS (the node's floor shape, `daemonAuthNow`): no atom, no group, no anchor,
        // no KEL and no edge. The island then boots faceless on the place key, and its floor verbs gate on the control document.
        ...(hat?.atom ? { atom: { key: hat.atom.key } } : {}),
        ...(wornAddressSecret ? { faceAddressSecret: wornAddressSecret } : {}),
        ...(secretHome ? { secretUrl: secretHome.url } : {}),
        ...(hat ? { personaGroupId: hat.group } : {}),
        // THE WORN FACE'S ORDINAL AND RELATION, as the node's manifest carries them: the island's lanes, visits and address fold
        // read the worn face by them, and its ordinal on this browser's face index matches the one each lit sibling reads.
        ...(hat ? { handleIndex: hat.ordinal } : {}),
        ...(hat?.proof?.relation ? { faceRelation: hat.proof.relation } : {}),
        ...(hat?.anchor ? { faceAnchor: hat.anchor } : {}),
        ...(hat ? { meshCabalDocIdHex: hat.mount.meshCabalDocIdHex } : {}),
        // The face registers its catalog's wiki layers before the island resolves their documents.
        registerBags: deriveRegisterBags({
          // EVERY compartment registers; exactly one mounts. The two verbs part company here.
          // Only the planes a face proof vouched for: the worn face's and each anchored face's own (never a raw bootstrap entry).
          fleets: [...provenPlanes.keys()].map((personaGroupId) => ({
            personaGroupId,
            catalogNamed: personaGroupId === hat?.group ? catalogNamedBags(catalogHandle.doc()) : [],
          })),
          wikiBags: wornFaceWikiBags({
            slot, lit: hat?.proof != null,
            ...(hat?.docs.canonBag ? { daemonCanon: hat.docs.canonBag } : {}),
            announced: catalogFaceSlotBags(catalogHandle.doc()),
          }).registered,
        }),
        // The WORN persona-root's binding (founder-signed): the gate pins personaKel.prefix and walks the KEL
        // to the current head; deviceEdge is the signed device→hearth edge. From the single bootstrap.
        ...(hat ? { signerDid: hat.mount.signerDid } : {}),
        ...(hat?.proof ? { personaKel: { ...hat.proof.kel, board: personaKelBoardDocUrl(nexusPubkey) } } : {}),
        ...(hat?.edge ? { deviceEdge: hat.edge } : {}),
      };
      const resolveDaemonPlugins = async () => {
        const verdict = await recipePlugins({ wikiSlug: "daemon" });
        if (!verdict.ok) throw new Error(`[openBrowserVessel] the daemon island's plugin resolution refused: ${verdict.error}`);
        return verdict.pluginCids;
      };
      // The leaf reads its fleet board for sibling sync; the island reads its own copy for binding.
      if (hat?.atom && hat.edge) await followFleet({ rootDid: hat.edge.personaRootDid, vesselKey: hat.atom.key, chain: () => daemonAuth.personaKel?.chain });
      // THE CAPABILITY RECORD this vessel hands its daemon island, composed through the ONE composer the node composes
      // through (slice 5b, @lararium/mesh lar-vessel): the FLOOR stack at construction (cas, the rest readings, and the dyad: this vessel keeps the face's edge ledger in its own Repo and answers the
      // island's `dyad:ask` off the fleet read above, as the node's ring answers its island), and the LIFT
      // as a nested stack on unlock. The lift seats `sessionSign` while this vessel's custody stands
      // open and a session of the worn face stands: a joined face's Nexus session, or a SELF-FOUNDED face's PLACE SESSION
      // (its atom presented to the place KEL this browser armed at its founding, `mintBrowserPlaceSession`, the node's
      // `placeSessionCell` ported). Its dispose IS the lock: the door leaves the record and the session's signer drops. A vessel
      // at its floor carries neither (a device joined to another's face stays there until admitted, ruling 2026-10-16),
      // and its island's `session:sign` answers `signer-unavailable`.
      const islandFloor = await composeVessel(islandFloorStack({
        cas: readCasBlobFromOpfs,
        dyad: browserDyadDoor(() => [...fleets.values()]),
        plugins: (recipe) => recipePlugins(recipe),
      }));
      const islandVessel = larVesselOf(islandFloor);
      const islandCaps = islandVessel.record;
      held.stood.push({ what: "the island's floor", down: () => islandFloor.dispose() });
      // The lift's lock-and-flush, once a lift stands: the stand-down runs it again ahead of the daemon worker (P2-3).
      let flushLift: (() => Promise<void>) | null = null;
      // leaf-fleet (Leaf-Finisher): WHAT A CARRIED GRANT VERIFIES AGAINST, all held before any road: the root this face pinned, its
      // persona-KEL off this island's board, and its lineage for the founder's standing.
      seatGround = () => (daemonAuth.deviceEdge && daemonAuth.personaKel
        ? { personaRootDid: daemonAuth.deviceEdge.personaRootDid, personaKel: { prefix: daemonAuth.personaKel.prefix, chain: daemonAuth.personaKel.chain }, lineage: readFace(daemonAuth.personaKel.chain)?.lineage ?? null }
        : null);
      // THE SESSION THE LIFT STANDS ON: the joined face's Nexus presentation, else the self-founded face's place session.
      let unlocked: { readonly session: BrowserUnlockedSession; readonly close: () => void } | null = null;
      let placeReading: PlaceLiftReading | null = null;
      let seatReading: { readonly kept: boolean; readonly reason?: string } | null = null;
      if (facePresentation !== null) {
        const certificate = facePresentation.certificate;
        unlocked = { session: { signer: facePresentation.signer, chain: { scope: certificate.scope, vesselFaceKey: certificate.vesselFaceKey } }, close: () => {} };
      } else if (hat?.atom && browserLiftsAtPlace(placeReading = {
        presented: false,
        joined: faceJoined || Boolean(admit) || Boolean(social.hearthDaemonUrl),
        rootHeld: await browserPersonaRootHeld(idbName, hat.mount.handleIndex).catch(() => false),
        // leaf-fleet (Leaf-Finisher): a joined face whose carried seat grant this browser keeps lifts at its own place, roadless.
        seatKept: (seatReading = await browserSeatKept({ idbName, repo, personaGroup: hat.group, ground: seatGround() })).kept,
        proved: hat.docs.plane !== null,
        placeStands: placeKel?.ok === true,
      })) {
        const minted = await mintBrowserPlaceSession({ idbName, personaGroup: hat.group, atomKey: hat.atom.key });
        if ("refusal" in minted) console.log(`[lift] the place session stands not (${minted.refusal}): the face signs nothing`);
        else unlocked = minted;
      }
      // A joined face holds no root here and lifts at its place only on a kept seat grant: a face that lifts nowhere names why.
      if (unlocked === null && placeReading !== null && !placeReading.rootHeld) console.log(`[lift] the joined face lifts at no place (seat grant ${placeReading.seatKept ? "verified" : seatReading?.reason ? `refused: ${seatReading.reason}` : "absent"}, proved ${placeReading.proved}, place ${placeReading.placeStands ? "stands" : "absent"}): it signs nothing`);
      // THE VEIL FLOOR STANDS NO LIFT: no face signs here.
      if (unlocked !== null && hat !== null) {
        const closeSession = unlocked.close;
        liftStands = true;
        const lift = browserSessionLift(unlocked.session, {
          // EACH HAT ITS OWN CHAIN (B2b): a lit sibling's call reads its own place chain, never the worn face's.
          siblingChain: (face) => { const lit = hats.all().find((each) => each.atom !== null && bareAtom(each.atom.key) === bareAtom(face)); return (lit && siblingSeats.get(lit.group)?.chain) ?? null; },
        });
        const lifted = await composeVessel(islandLiftStack(islandVessel, lift.lift));
        // THE LOCK FLUSHES FIRST: every pending save lands, the face's hive darkens, and the lift drops its signer.
        let locked = false;
        const lockThenDrop = async (): Promise<void> => {
          if (locked) return;
          locked = true;
          await repo.flush();
          if (hat.atom) await homeDials.darken(hat.atom.key);
          // THE LIT LIFE ENDS AT THE LOCK: the wearer's holds free at the budget and the grains the lit face held cool again.
          if (wikiActivation) wikiActivation.releaseAll(BROWSER_WIKI_HOLDER);
          residency.dropLit(BROWSER_WIKI_HOLDER);
          await lifted.dispose();
          closeSession();
        };
        flushLift = lockThenDrop;
        held.stood.push({ what: "the island's lift", down: lockThenDrop });
        held.stood.push({ what: "the lift's lock", down: onBrowserCustodyLock(idbName, () => { void lockThenDrop(); }) });
        // THE KEEPER CLOSES ONE FACE LIVE (two phases): the worn face's lift flushes and drops here, then the keeper locks its key.
        const keeperHere = keeperSeatOf(idbName);
        const liftGroup = hat.group;
        if (keeperHere) held.stood.push({ what: "the lift's close", down: keeperHere.onClosing(async (custodyId) => {
          if ((await faceTreeIdOf(idbName, liftGroup)) === custodyId) await lockThenDrop();
        }) });
      }
      await readTaken();
      const daemonFloorCid = await recordFloorMount(assembly.islandHandle, "daemon", seedFollow.over(await vesselFloorCid(floorArgsFor("daemon", () => assembly.islandHandle.doc()))));
      // THE ISLAND NAMES EACH SLOT'S DOCUMENT ahead of its first byte: the vessel files it for the wiki islands' reach.
      // Where it begins, the island tells that face's own door.
      const fileSlot = (bagId: string, documentId: string): void => {
        const named = slotDocsNamed.get(bagId) ?? new Set<string>();
        slotDocsNamed.set(bagId, named.add(documentId));
      };
      /** THE ISLAND ASKS EACH LIT FACE'S HIVE, AND THE PLACE'S, over a fresh port for each open. */
      let stopHives: () => void = () => {};
      const hiveDoorPort = () => {
        const channel = new MessageChannel();
        stopHives();
        stopHives = serveHives(hives, channel.port1);
        return channel.port2;
      };
      held.stood.push({ what: "the island's hive port", down: () => stopHives() });
      // One place names one floor: a face that brings its own daemon document reads the floor's registry from the place's.
      const laidGrants = {
        // The floor registry's gate: the hive seals the floor's documents, so the floor always stands.
        floorKey: "stands" as const,
        // ACCESS grant, not a LOAD slot — the worker reaches the catalog registry via the accessor.
        catalogUrl: catalogHandle.url,
        ...(wornCatalog ? { faceCatalogUrl: wornCatalog.url } : {}),
        ...(bootstrap?.floor?.daemonUrl && bootstrap.floor.daemonUrl !== social.daemonUrl ? { placeDaemonUrl: bootstrap.floor.daemonUrl } : {}),
      };
      const openOnce = (pluginCids: readonly string[]) => openBrowserDaemonVm({
        hivePort: hiveDoorPort(),
        vesselDoor,
        caps: islandCaps,
        onSlot: fileSlot,
        floorCid: daemonFloorCid,
        repo, daemonUrl: social.daemonUrl, coreHash: serving.coreHash(assembly.coreHash),
        // The persona plane rides only when a face stands. A browser vessel normally holds one — it IS
        // a person's face — so absence here names an unfinished founding rather than a crossroads, and
        // the VM stands faceless instead of resolving a document nobody founded.
        // The plane the face proof checked is the plane the worker mounts (a switched face's own, never the founding bootstrap's).
        ...(hat?.docs.plane ? { personaUrl: hat.docs.plane.url, personaBagId: personaBagIdFor(hat.group) } : {}),
        ...(pluginCids.length ? { pluginCids } : {}),
        workerScriptUrl: daemonWorkerUrl,
        ...(sayPort ? { ports: { key: DAEMON_SURFACE_ID, policy: portPolicy, say: sayPort } } : {}),
        recipe: { wikiSlug: "daemon" } satisfies WikiRecipe,
        faceRelation: hat?.proof?.relation ?? null,
        grants: {
          ...laidGrants,
          islandUrl: assembly.islandHandle.url,
          // The daemon island's OWN bag (daemon = wikiBagUri("daemon"), one-recipe model).
          wikiUrl:   social.daemonUrl,
          ...(daemonCanon ? { canonUrl: daemonCanon.url } : {}),
        },
        // THE LIT SIBLINGS RIDE EVERY OPEN (B2a, `browser-face-lives`): each from the entry its light proved, so a restart re-lights
        // them with no replay and no second proof.
        daemonAuth: ((joinedFaces) => (joinedFaces.length ? { ...daemonAuth, joinedFaces } : daemonAuth))(faceLivesNow?.joinedFaces() ?? []),
      });
      // The vessel state opens, and its watch stands, before the daemon island does.
      await readStateDoc().catch(() => null);
      placeDaemonHandle = await repo.find<LarDoc>((bootstrap?.floor?.daemonUrl ?? social.daemonUrl) as AutomergeUrl);
      watchFloorRegistry(placeDaemonHandle);
      const wornDaemon = await repo.find<LarDoc>(social.daemonUrl as AutomergeUrl);
      watchFloorRegistry(wornDaemon);
      const seats = bindings = standVesselBindings({
        repo, auth: daemonAuth, daemon: wornDaemon, grants: { ...laidGrants, floorUrl: assembly.islandHandle.url },
        secretHome: secretHome?.handle ?? null, hives, dyadReading: browserDyadDoor(() => [...fleets.values()]), fileSlot, island: () => daemon,
      });
      held.stood.push({ what: "the wikis' bindings", down: () => seats.stop() });
      daemonHolder = holdDaemonVm({ vm: await openOnce(await resolveDaemonPlugins()), prepare: () => resolveDaemonPlugins(),
        reopen: (_reason, pluginCids) => openOnce(pluginCids),
        emergency: (reason) => reason === KAPAE_EMERGENCY_REASON,
        // The island's manifest carries every lit face at each open (the worn face's atom, each lit sibling's `joinedFaces`).
        faces: "manifest" });
      daemon = daemonHolder.vm;
      // A re-opened island hears its bags ahead of every other listener, so no call meets a verifier that lacks them.
      daemonHolder.onRestarted(() => { seats.retell(); seats.heed(); });
      seats.stand();
      // THE LIT SET (B2a): one actor per sibling face this browser holds custody for, lit through its own proof. The worn face's
      // provider stands in the manifest; each sibling's lights through `faceProviders.lit`, and its drop closes its actor.
      if (hat !== null) {
        const ownIsland = nexusScopeOrThrow(nexusIdentity(nexusStandsAt));
        /** A face's ordinal on THIS browser's face index (its join order here), by its group digest; null where none stands. */
        const ordinalOf = (group: string): Promise<number | null> => browserFaceOrdinal(idbName, group);
        /** Each proved sibling's signed projection, from its light's proof to its teardown. */
        const siblingProofs = new Map<string, PersonaProjection>();
        const standSiblingPromotes = async (entry: JoinedFaceAuth, atom: NonNullable<LitHat["atom"]>, live: () => boolean): Promise<void> => {
          const group = entry.personaGroupId, anchor = entry.faceAnchor, projection = siblingProofs.get(group), overlay = social.faces?.[group];
          if (!projection || !anchor || !overlay?.personaUrl || !overlay.intentsUrl) return;
          const board = await adoptPromoteBoard({ repo, group, projection });
          if (board === null || !live()) return;
          const { prefix, chain: bootChain } = entry.personaKel;
          const kel = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(faceIslandOf(overlay, ownIsland, vesselVerifyingKey)), "board:persona-kel");
          const reading = liveFace({ group, prefix, bootChain, anchor, board: Promise.resolve(kel) });
          const tree = await faceTreeIdOf(idbName, group), secret = await readBrowserFaceAddressSecret(idbName, group);
          const catalogUrl = secret === null ? null : faceCatalogDocUrl(secret);
          secret?.fill(0);
          if (!live()) return;
          if (catalogUrl !== null) siblingCatalogs.set(group, catalogUrl);
          await standPromotes({ group, hearth: hearthName(entry.atom.key), atom, board, projection, grant: () => reading.read()?.grant ?? null,
            planes: { persona: overlay.personaUrl, intents: overlay.intentsUrl }, edge: entry.deviceEdge, anchor,
            chain: () => personaKelChainForPrefix(kel.doc(), prefix), epoch: () => readFace(bootChain, anchor)?.lineage.at(-1)?.epoch ?? 0,
            carried: () => secretHome?.handle.doc(), catalog: () => catalogUrl === null ? null : heldDocOf(repo, catalogUrl),
            signer: async (act) => { if (tree === null) throw new BrowserWardRefused("ward-absent", "this face holds no warded root in this browser"); return browserWardSigner(idbName, { tree }, await wardRouteFor(`${act} for face h${entry.handleIndex}`)); },
            push: (data) => { paintPanel(group, "promote-state", { data }); } });
          promotes.watch(group);
        };
        const lives = browserFaceLives({
          mountedGroup: hat.group,
          ordinalOf,
          prove: async (ordinal, live) => {
            let litHere: string | null = null;
            const ports = await browserJoinedFacePorts({ idbName, repo, overlays: social.faces ?? {}, mounted: hat.ordinal,
              ownIsland, vesselVerifyingKey, current: () => live(), log: (line) => console.warn(`[lit-set] ${line}`),
              light: async (key, group) => { if (!hives.face(key)) litHere = key; await keeping.stand(repo, group); }, carried: () => [secretHome?.handle.doc()] });
            // A SILENT NULL NAMES ITS CAUSE: the mounted ordinal and a shut custody prove nothing without a log line of their own.
            if (ordinal === ports.mounted) throw new Error(`face h${ordinal} stands mounted, so the lit set proves no sibling there`);
            if (!await ports.unlocked(ordinal)) throw new Error(`face h${ordinal}'s custody rests unopened in this browser's keeper`);
            const [proved] = await joinedFaceAuth({ ...ports, ordinals: () => [ordinal], current: () => live() });
            // A home this proof lit goes dark again where the face proves nothing.
            if (!proved && litHere) await homeDials.darken(litHere);
            // THE SIBLING'S FLEET STANDS FOLLOWED BEFORE IT LIGHTS: the island's Binding Gate asks the dyad door for its edge on its
            // own fleet root at `lightFace`, so its first read lands here, never after.
            const proof = proved ? await ports.proof(proved.personaGroupId) : null;
            if (proved && proof) siblingProofs.set(proved.personaGroupId, proof.projection);
            if (proved) await followFleet({ rootDid: proved.deviceEdge.personaRootDid, vesselKey: proved.atom.key, chain: () => proved.personaKel.chain });
            return proved ?? null;
          },
          island: () => daemon,
          // B2b ~ EACH LIT SIBLING STANDS ITS OWN HIVE AND SESSION: its place session seats before the island
          // lights it (the node's `litSibling` + `siblingSessions`), its close flushes, and its teardown unseats it.
          seal: {
            seat: async (entry, live) => {
              const group = entry.personaGroupId;
              const atomKey = bareAtom(entry.atom.key);
              const prior = siblingSeats.get(group);
              const priorKey = hats.of(group)?.atom?.key;
              if (prior && priorKey && bareAtom(priorKey) === atomKey) return;
              if (prior) { siblingSeats.delete(group); prior.close(); if (priorKey) await homeDials.darken(bareAtom(priorKey)); }
              await keeping.stand(repo, group);
              seats.lit(entry);
              const atom = await keeping.hat(group);
              if (atom === null) throw new FaceAtomMissing(group);
              if (entry.handleIndex === undefined) throw new Error(`face ${group.slice(0, 12)}… names no place in this browser's face index`);
              if (!live()) { await homeDials.darken(atomKey); return; }
              // THE FACE STANDS AS A HAT BESIDE THE WORN ONE: what it holds reads off that one value, and `siblingSeats` keeps its closers.
              hats.stand({ ...hatOfMount({ handleIndex: entry.handleIndex, personaGroupId: group, meshCabalDocIdHex: entry.meshCabalDocIdHex ?? "", signerDid: entry.signerDid, personaKelPrefix: entry.personaKel.prefix, deviceEdge: entry.deviceEdge }),
                atom, edge: entry.deviceEdge, anchor: entry.faceAnchor });
              // ITS CATALOG STANDS HERE BEFORE ANYBODY READS IT: a face that joined this browser and never wore it holds none yet.
              if (entry.faceAddressSecret) { await foundFaceCatalog(entry.faceAddressSecret, { repo, begins: (documentId) => hives.begins(documentId, atomKey) }); if (!live()) { await homeDials.darken(atomKey); return; } }
              // ITS APPROVALS STAND BEFORE ITS ISLAND WAKES, so that island boots with what this face approved and nothing another one did.
              await standSiblingPromotes(entry, atom, live);
              if (!live()) { await homeDials.darken(atomKey); return; }
              // THE SIBLING'S OWN DIAL presents the sibling's own face; a face that presents nothing here dials nothing.
              if (gateHeld) {
                const shown = await composeBrowserFacePresentation({ idbName, pin: relayHeld!, personaGroup: group });
                if ("refusal" in shown) console.log(`[lararium-browser] face ${group.slice(0, 12)}…'s dial stands not (${shown.refusal})`);
                else if (live()) dialHome(group, atomKey, shown.presentation)?.connect();
              }
              const minted = await mintBrowserPlaceSession({ idbName, personaGroup: group, atomKey: entry.atom.key });
              if ("refusal" in minted) {
                console.log(`[lift] face ${group.slice(0, 12)}…'s place session stands not (${minted.refusal}): it signs nothing`);
                if (live()) siblingSeats.set(group, { relation: entry.faceRelation ?? null, chain: null, signer: null, close: () => {} });
                return;
              }
              if (!live()) { minted.close(); return; }
              siblingSeats.set(group, { relation: entry.faceRelation ?? null, chain: minted.session.chain, signer: minted.session.signer as { drop?: () => void }, close: minted.close });
            },
            drain: async () => { await repo.flush(); },
            unseat: async (group, why) => {
              const seat = siblingSeats.get(group);
              siblingSeats.delete(group);
              seat?.signer?.drop?.();
              seat?.close();
              const key = hats.of(group)?.atom?.key;
              promotes.leave(group); promotePanels.delete(group); siblingCatalogs.delete(group);
              hats.leave(group);
              if (key) await seats.dark(key);
              if (key) await homeDials.darken(bareAtom(key));
              if (seat) console.log(`[lift] face ${group.slice(0, 12)}…'s session leaves the book (${why})`);
            },
          },
          hats: () => wikiActivation?.hats,
          dropMounted: async () => { const key = wornKey(); if (key) await daemon.dropFace(key); },
          restart: (reason) => daemonHolder.restart(reason),
          custodyIdOf: (group) => faceTreeIdOf(idbName, group),
          nonce: globalThis.crypto.randomUUID(),
          log: (line) => console.warn(line),
        });
        faceLivesNow = lives;
        held.stood.push({ what: "the lit set", down: async () => { await lives.closeAll("the vessel stands down"); } });
        // THE KEEPER'S CLOSE REACHES EVERY LIT FACE (B2c): a sibling it names closing closes through its actor before the key
        // locks; the worn face keeps its own listener (the lift's close, above).
        const keeperOfLives = keeperSeatOf(idbName);
        if (keeperOfLives) held.stood.push({ what: "the lit set's close", down: keeperOfLives.onClosing((custodyId) => lives.closing(custodyId)) });
        daemonHolder.onRestarted(() => lives.recomposed());
      }
      // THE ISLAND TEARS DOWN ON ITS OWN ANSWER (L29 mirror): its settlement round runs before the floor stands down (the floor,
      // pushed earlier, comes down after it). The step ends on the island's ack, its fault or its exit.
      // A WEDGED ISLAND NEVER ACKS (sol-deep B-H3): the step names what the island stands waiting on, and the person's end
      // disposes the worker (control from outside the blocked execution), so the handshake answers unacked, never flushed.
      held.stood.push({ what: "daemon worker", down: () => daemonIslandDown(daemon), waitsOn: () => daemon.waits(),
        end: () => daemon.dispose("a person ended the daemon island's teardown; its owed writes rest unsaved") });
      opts.onDaemonIsland?.(daemon);
      // THE FLUSH PRECEDES THE ISLAND'S GOING (P2-3): the stand-down runs backward, so this step, pushed after the daemon
      // worker's, locks and flushes while the island still stands.
      held.stood.push({ what: "the lift's flush", down: async () => { await flushLift?.(); } });

      return { workerEa: daemon.workerEa, mountMainVerbs: daemon.mountMainVerbs, resolveBinding: seats.shores, answers: daemon.answers };
    },

    wireVerbs: (registry, _assembly) => {
      seedVesselDefaults(registry);
      // EACH APPROVAL LANDS WITH THE FACE THAT PRESSED: its ledger, its board, its ward.
      for (const name of [...PROMOTE_PANEL_VERBS, "promote-refresh"]) registry.register(name, (args, context) => panelOf(context.invocation.requestedBy).verbs[name]!(args), { summary: name, surfaces: [] });
      registry.register("ward-answer", (args, context) => panelOf(context.invocation.requestedBy).wardAnswer(args as Record<string, unknown>), { summary: "ward-answer", surfaces: [] });
      // THE WIKI, SHARE AND CIRCLE VERBS run here, over the documents this worker holds; the daemon island admits each ask first.
      bindings!.verbs(registry);
      let labels: Awaited<ReturnType<typeof readBrowserFaceLabels>> = [];
      const rereadLabels = (): void => { void readBrowserFaceLabels().then((read) => { labels = read; }, () => {}); };
      rereadLabels();
      const wakeIsland = async (island: string, page?: string): Promise<void> => {
        const why = await engines.errand(island, page, { page: async () => null, worker: async () => activationRefusal(await wikiActivation.ensureActive(island)) });
        if (why !== null) throw new Error(why);
      };
      // A PAGE'S CALL RUNS IN THE WIKI ITS BUTTON STANDS IN: a face's daemon wiki in the page that stands it, every other wiki in its own worker.
      calls = bindings!.calls({
        registry, wake: (island, { page }) => wakeIsland(island, page),
        faceRealms: (faces) => { rereadLabels(); return faceRealmsOfLabels(labels, faces); },
        place: ({ verb, args, grant: { hat, ...grant }, ...asked }, signal, who) => {
          return engines.errand(hat === undefined ? grant.wiki : hatWikiId(hat, grant.wiki), who.page, {
            // The page stands one face's wiki and knows no other's, so the grant that opens it names no hat.
            page: (session) => pageWikis!.place(session, verb, args, { ...asked, grant }, signal),
            worker: () => wikiActivation.runGranted({ verb, args, ...asked, grant: { ...grant, ...(hat === undefined ? {} : { hat }) } }, signal),
          });
        },
        // THE DAEMON ISLAND ANSWERS THE REST: a visit to another face, and the cards of every wiki.
        rest: async (verb, args, who, signal) => {
          const ask = askIslandVerb({
            answers: daemon.answers, placeVerb: (placed) => { daemon.placeVerb({ ...placed, origin: "channel", ...(who.worn ? { ordinal: who.worn.ordinal } : {}) }); },
            verb, args: { ...args }, requestedBy: who.presenter, requestId: crypto.randomUUID(),
          });
          const gone = (): void => ask.abandon();
          signal.addEventListener("abort", gone, { once: true });
          try { return await daemonHolder.guardAsk(ask).answer as Record<string, unknown>; } finally { signal.removeEventListener("abort", gone); }
        },
      });
      // Residency stats, a read.
      registry.register("residency", makeResidencyStatsReactor({ residency }));

      // ── The wiki-SWITCHER surface (the FACE over the activation cap) ────────────
      // The LIVE swap: ACTIVATE the grain (resolveWikiSpec wakes ANY registered wiki cold,
      // single-flight) THEN flip the singleton #projection gate to it — the summon,
      // mount-then-flip. No boot pointer keeps the choice.
      registry.register("wiki-switch", faceWikis.switch);
      // wiki-hold / wiki-release — a hold on the vessel's one hold budget (browser grant = one). A full budget refuses
      // `hold-full` by name and drops no hold. The browser's one wearer holds them under one holder.
      registry.register("wiki-hold", faceWikis.hold);
      registry.register("wiki-release", faceWikis.release);
      // wiki-active — the live switcher state: which wikis run now + which are held +
      // which surface holds the projection. The daemon widget's state-tiddler reads this.
      registry.register("wiki-active", async () => ({ ...await faceWikis.active(), activeSurface: islands.shownBy(wornFace()) }));

      // ── The PERSONA surface (the multitude-of-one door) ─────────────────────────
      // The isomorphic mirror of the wiki-switcher: main holds the IDB persona vault, so
      // these verbs DRIVE it (list / mint / wear) and reflect the fresh state into the
      // daemon persona surface via pushPersonaState. A projected click routes here exactly
      // as wiki-switch does (worker delegates the unknown verb to the main registry).

      // persona-refresh — repaint the surface from the live vault (idempotent read + push).
      registry.register("persona-refresh", async () => {
        void pushPersonaState();
        const roster = await listBrowserPersonaRoots(idbName);
        const active = await loadBrowserActivePersona(idbName);
        return { verb: "persona-refresh", roster, ...(active !== undefined ? { active } : {}) };
      });

      // persona-mint — mint the root of the face this vessel wears where it holds none, and set the private
      // pet-name the person gave it (PRIVATE-all — the label never PUBLICLY federates; only a publicly announced Handle
      // binds a persona to a glamour, and that stays a SEPARATE explicit act, never auto-fired here).
      // ONE ROOT PER FACE: a root rests under its own face's tree, so a second root names a second face, which founds through
      // its own founding; a mint over a face that holds its root refuses `root-names-its-face` by name.
      registry.register("persona-mint", async (args) => {
        const roster = await listBrowserPersonaRoots(idbName);
        if (roster.length > 0) {
          void pushPersonaState("This face already holds its root, so nothing was minted. Another face founds by its own ceremony: \"Found a face of its own here\", under identity & admit.");
          return { verb: "persona-mint", refused: "root-names-its-face" };
        }
        const nextIndex = 0;
        // THE MINT TAKES THE PET NAME THE PERSON GAVE (`name`), and refuses by code where it carries none or an unfit one: no word
        // of the vessel's own ever stands in for it, and no root mints for a face that would stand unnamed.
        let petname: string;
        try { petname = petNameOrRefuse(args["name"], "mint this face's root"); } catch (err) {
          if (!(err instanceof FacePetNameRefused)) throw err;
          void pushPersonaState(err.message);
          return { verb: "persona-mint", refused: err.refusal };
        }
        // The name rests before the root mints, and a mint that fails takes it back (`foundFaceNamed`).
        // The new face is born under its own ward, bound over the route the person types for this mint.
        const card = opts.faceCard;
        if (!card) throw new FaceCardMissing();
        await foundFaceNamed({
          names: await makeBrowserPersonaPetnameStore(idbName), typed: petname, act: "mint this face's root",
          slot: async () => nextIndex, ordinalOf: async () => nextIndex,
          make: async () => {
            const { root } = await card({ index: nextIndex, stands: false });
            try { await landBrowserPersonaRoot(idbName, nextIndex, root, await wardBindRouteFor(`mint ${petname}'s root`)); }
            finally { root.seed.fill(0); }
          },
        });
        void pushPersonaState();
        return { verb: "persona-mint", index: nextIndex, created: true };
      });

      // custody-clear — THE CLEAR-PASSWORD ACT (`tm-clear-password`): return this browser's custody records to the clear.
      // The route comes from the page's custody door, never from the verb's arguments. The first pass answers `asks`
      // with the question; the wiki's confirm road parks it and re-dispatches with `confirmed: "yes"`, and only that
      // literal answer opens the confirm door (`browser-custody.ts`).
      registry.register("custody-clear", async (args) => {
        const answer = await clearCustodyVerb({ idbName, confirmed: args["confirmed"], clears: args["clears"], ...(opts.askCustody ? { askCustody: opts.askCustody } : {}) });
        if (answer.reading === "cleared") void pushPersonaState();
        return { verb: "custody-clear", ...answer };
      });

      // custody-rekey — THE GLASS'S REKEY (`$:/lares/ui/persona-surface`'s button): the host raises the keeper's ceremony window for
      // the current passphrase and the new one twice; no route rides the verb's arguments, and its states land as tiddlers.
      registry.register("custody-rekey", async (_args, context) => opts.glassRekey
        ? { verb: "custody-rekey", answer: await opts.glassRekey(pressedBy(context.invocation.requestedBy)) }
        : { verb: "custody-rekey", refused: "hand-needs-keeper" });

      // persona-wear — THE PERSON PUTS ON ANOTHER FACE THIS BROWSER HOLDS. Each face's keys open by its own passphrase alone, so no
      // running vessel dons it: the tab that pressed selects the face and loads again, and that face's own ceremony admits it.
      registry.register("persona-wear", async (args, context) => {
        const face = String(args["face"] ?? "");
        if (!(await readBrowserVesselFaces(idbName)).includes(face)) throw new Error("persona-wear: this browser holds no such face");
        if (!opts.glassWear) throw new Error("persona-wear: no glass stands to load again under that face");
        opts.glassWear(face, pressedBy(context.invocation.requestedBy));
        return { verb: "persona-wear", face };
      });

      // ── The FACE surface (the public "here I am" door) ──────────────────────────
      // The browser twins of the node `handle` adapters (publish · burn · attest), surfaced as DELIBERATE
      // holder acts — a face NEVER federates as a boot side-effect; only an explicit invocation here posts a
      // glamour. Each resolves the per-Nexus WHO board at the address the who-plane already reads (`whoBoardDocUrl`),
      // seats the persona index (the arg, else the worn persona, else the founding index), and calls the
      // shared act. WITHHELD boots hold no public board, so a face verb fails closed with an honest reason.
      const resolveFaceIndex = async (args: Record<string, unknown>): Promise<number> => {
        if (args["persona"] !== undefined) return Number(args["persona"]);
        return (await loadBrowserActivePersona(idbName)) ?? FOUNDING_PERSONA_INDEX;
      };
      const resolveWhoBoard = async (verb: string): Promise<DocHandle<LarDoc>> => {
        if (!relayGated || !relayAdapter?.session) {
          throw new Error(`[face-${verb}] this vessel holds no public WHO board — it has not crossed to a hearth, so it has no board to name a face on.`);
        }
        return materializeSharedLarDoc(repo, whoBoardDocUrl(nexusPubkey), "board:who-face");
      };
      // The owner of a face rides its SEALED ANCHOR through `readFace`'s door (`readFaceOwner`): the publish and burn adapters load
      // the selected persona's anchor from the origin's custody and read its chain off this per-Nexus persona-KEL board.
      const resolveKelBoard = (): Promise<DocHandle<LarDoc>> =>
        materializeSharedLarDoc(repo, personaKelBoardDocUrl(nexusPubkey), "board:persona-kel");

      // face-publish — announce a persona-anchored glamour onto the WHO board (fail-closed on an absent anchor or chain,
      // in the shared core). Returns the announced card for the UI to reflect.
      registry.register("face-publish", async (args) => {
        const glamour = String(args["glamour"] ?? "").trim();
        if (!glamour) throw new Error("face-publish: a `glamour` (display name) is required");
        const handleIndex = await resolveFaceIndex(args);
        const board = await resolveWhoBoard("publish");
        const card = await publishHandleBrowser({ board, kelBoard: await resolveKelBoard(), handleIndex, glamour, idbName, ward: await wardRouteFor(`publish face h${String(handleIndex)}`) });
        return { verb: "face-publish", nym: card.nym, glamour: card.glamour, actCid: card.actCid, parents: card.parents };
      });

      // face-burn — bury the name. SELF-burn by default (the seated handle key); `from-persona` buries it from
      // ABOVE (the owning persona's head op-key), resolving the owner head off the per-Nexus persona-KEL board.
      registry.register("face-burn", async (args) => {
        const handleIndex = await resolveFaceIndex(args);
        const board = await resolveWhoBoard("burn");
        const fromPersona = args["from-persona"] === true || args["from-persona"] === "true";
        const burnOpts: Parameters<typeof burnFaceBrowser>[0] = { board, handleIndex, idbName, ward: await wardRouteFor(`burn face h${String(handleIndex)}`) };
        if (fromPersona) {
          burnOpts.fromPersona = true;
          burnOpts.kelBoard    = await resolveKelBoard();
        }
        const card = await burnFaceBrowser(burnOpts);
        return { verb: "face-burn", nym: card.nym, actCid: card.actCid, parents: card.parents, burned: true, hand: fromPersona ? "owner" : "self" };
      });

      // face-attest — sign a claim under the face's head, carried ON the card, verified reader-locally. Not a
      // chain event; writes nothing to the board.
      registry.register("face-attest", async (args) => {
        // THE STRUCTURED EDGE, at the browser door: a named surface + the foreign subject it names. The verb
        // reaches the adapter family through the SAME mapping the CLI uses (`handleClaimFrom`), so a new
        // adapter opens on both doors at once and neither door learns a new argument.
        const claim = handleClaimFrom(
          String(args["surface"] ?? ""), String(args["subject"] ?? ""),
          args["return-locator"] === undefined ? undefined : String(args["return-locator"]),
        );
        if (!claim) throw new Error(`[face-attest] no adapter answers that claim — name a surface (${HANDLE_CLAIM_SURFACES.join(" · ")}) and its subject.`);
        const handleIndex = await resolveFaceIndex(args);
        const board = await resolveWhoBoard("attest");
        const statement = await attestFaceBrowser({ board, handleIndex, claim, idbName, ward: await wardRouteFor(`attest under face h${String(handleIndex)}`) });
        return { verb: "face-attest", prefix: statement.prefix, headEventCid: statement.headEventCid, claim: statement.claim, sig: statement.sig };
      });

      // ── The FOLLOW surface (the IoC social-graph door) ──────────────────────────
      // The follow graph rests in the sovereign circles doc, which this worker holds, so circle-add, circle-remove and circle-list run
      // here (`house-verbs`). The doc stays PRIVATE and fleet-synced same-operator (a follow shows on ALL the operator's own devices) and
      // NEVER federates. A projected unfollow click carries the nym and the circle to the daemon island's `circle-remove`, which hands the
      // run here and paints the surface from the answer. FOLLOWING a NEW nym needs a nym and a self-certifying card (recognition, fail-
      // closed) — the `lares circle` CLI / the exported composeFollow, never a projected text field.

      // circle-refresh — repaint the follow surface FROM the circles doc (the island paints what `circle-list` answers).
      registry.register("circle-refresh", async (args) => {
        const circleId = String(args["circle"] ?? CIRCLE_PANEL_DEFAULT) || CIRCLE_PANEL_DEFAULT;
        pushCircleState(circleId);
        return { verb: "circle-refresh", circle: circleId, federated: false };
      });

      // wiki-sense (the supervision reads) — the daemon's supervision READ-verbs over the islands this vessel's pool
      // actually holds. The shores ARE the supervision grant: designation resolves through the pool
      // alone (confused-deputy ward — a name outside the pool fails loud at both ends), and the
      // proof-hold writes into the daemon's OWN daemon layer (local, self-sovereign). The daemon
      // worker reaches these verbs over its existing delegate loop.
      wikiSense = createWikiSenseSupervisor(
        {
          supervises: (island) => vmManager.has(island),
          sendSignal: (island, msg) => vmManager.placeSensoriumSignal(island, msg),
        },
        { proofStore: daemon.composite, proofBag: DAEMON_BAG_ID },
      );
      registerWikiSenseVerbs(registry, wikiSense);
    },

    afterDaemon: (_a, assembly) => {
      standDaemon();
      // THE LIT SET HOLDS WHAT IT NEEDS WARM: the system bags and the lit face's own planes stay warm because a face stands
      // lit, and the hold ends at the face's lock (`lockThenDrop`). The anon floor stands no face, so it holds none.
      if (liftStands) {
        const pinFace = social.personaBagId ? personaSiblingBagIds(social.personaBagId) : null;
        void residency.holdLit(BROWSER_WIKI_HOLDER, [
          BAG_IDS.catalog, BAG_IDS.floor,
          ...(pinFace ? [pinFace.identities, pinFace.circles, pinFace.sessions, pinFace.intents] : []),
          DAEMON_BAG_ID,
        ]);
        void faceWikis.seat();   // the face's kept holds seat again at each light
      }
      assembly.composite.attachResidency(residency);
      // NB: no inbound WS gate — a browser cannot listen on a socket (substrate floor).
    },

    servedCore: serving.coreHash,
    makePool: async (assembly) => {
      const board = publicationHandle ??= await materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey), "board:publication");
      const floorOf = async (slug: string) => (await readTaken(), seedFollow.over(await vesselFloorCid(floorArgsFor(slug, () => assembly.islandHandle.doc()))) ?? genesisFloorCidOf(assembly.islandHandle.doc()));
      // The engine this boot serves settles under the daemon's floor before any island boots (`engine-serving`).
      await serving.settle(assembly.coreHash, await floorOf("daemon"));
      recipePlugins = islandPluginReader({
        floorCid: floorOf,
        islandBlobs: () => serving.blobs(assembly.islandHandle.doc()?.blobs),
        board: () => board.doc(),
        readBytes: readCasBlobFromOpfs,
        promoted: promotes.promotedFor,
      });
      // R4 — TWO WIKIS IN ONE VESSEL: each mount resolves its OWN recipe's plugin-offerings
      // through the selector + OPFS CAS (`island-plugins`), never one vessel-wide
      // floor. The Crossroads board materializes once (lazily,
      // shared with the daemon VM's own resolution above) and is read fresh per mount.
      vmManager = new BrowserVesselIslandPool({
        mainRepo: repo,
        docBooks,
        hearth: () => { const key = wornKey(); return key === null ? null : hearthName(key); },
        portPolicy,
        ...(sayPort ? { onPortMessage: sayPort } : {}),
        // THE FLOOR THE PLACE ACCEPTED (`floor-pin`): the same per-recipe pick the node binds; no accept mounts genesis.
        // The vessel writes the record before the island reads it, so the island follows that record from its first change on.
        floorCid: async (recipe) => recordFloorMount(assembly.islandHandle, recipe.wikiSlug, (await readTaken(), seedFollow.over(await vesselFloorCid(floorArgsFor(recipe.wikiSlug, () => assembly.islandHandle.doc()))))),
        foundingRecord: () => assembly.islandHandle.doc(), // the floor shadow read: each mount reads its floor beside the founding record, serving unchanged
        resolvePluginCids: (recipe, island) => recipePlugins(recipe, island),
        // AN ISLAND THAT FAULTED BEFORE ITS EA says so to the page on the boot's own phase road: the wiki and the fault's first line.
        onIslandFault: (id, error) => emit(islandFaultPhase(id, error)),
        onWorkerEvent: (_id, msg) => {
          // Coherence-nalu frame → the DOM coherence indicator. `obstructing` rode the wire as JSON
          // (the event payload admits only scalars); parse it back for the sink.
          if (msg.listenable === COHERENCE_FRAME) {
            let obstructing: string[] = [];
            try { obstructing = JSON.parse(String(msg.payload["obstructing"] ?? "[]")) as string[]; }
            catch { obstructing = []; }
            onCoherence?.({
              status:      String(msg.payload["status"] ?? "indeterminate") as CoherenceStatus,
              radius:      Number(msg.payload["radius"] ?? 0),
              glues:       Boolean(msg.payload["glues"]),
              vacuous:     Boolean(msg.payload["vacuous"]),
              obstructing,
              lociTotal:   Number(msg.payload["lociTotal"] ?? obstructing.length),
              label:       String(msg.payload["label"] ?? ""),
              rev:         Number(msg.payload["rev"] ?? 0),
            }, facesOf(_id));
            return;
          }
          // Sensorium-nalu frame → the wiki-sense supervisor's return leg. The FRAME's island id
          // (the pool's wikiId, not any payload claim) pins the answer to the ask's designation.
          if (msg.listenable === SENSORIUM_FRAME) {
            wikiSense.acceptFrame(_id, msg.payload);
            return;
          }
          // NOI PRESENTS AS THE FACE WHOSE WIKI FIRED IT (`islandEventPlaced`, the node vessel's one reading): a crossing a
          // browser-booted island fires lands at the far space and reads `crossed`, never `fired` alone. A wiki of a face lit
          // beside the worn one presents that face; every other presents the worn face.
          const owner = hatOfWikiId(_id) === null ? undefined : islands.ownerOf(_id), hat = owner === undefined ? null : islands.hatOf(owner);
          if (owner !== undefined && !hat?.atom) return;   // its face closed as it spoke
          const ask = islandEventPlaced(msg.listenable, msg.payload, hat?.atom?.key ?? wornKey());
          // A FACE'S OWN WIKI CARRIES ITS PERSON'S PRESSES, as the daemon island carries the booted face's.
          if (ask && hat && ask.origin === "surface") { pressedOn(ask, hat); return; }
          if (ask) {
            placeOrDrop(() => daemon.placeVerb(ask), () => console.log("[daemon] a worker event dropped: the island restarts"));
          }
        },
        onSurfaceEvent: ({ sessionId }, msg) => { pagePressed(sessionId, msg.listenable, msg.payload); },
        ...(workerScriptUrl ? { workerScriptUrl } : {}),
      });
      pageWikis = standPageWikis({
        repo,
        binding: { resolveBinding: (...ask) => bindings!.pageSeat.resolveBinding(...ask) }, pool: () => vmManager,
        floorDocument: assembly.islandHandle.url, floorCid: floorOf,
        plugins: (island) => ({ lookup: offeringLookup(board.doc()), readBytes: readCasBlobFromOpfs, coreHash: serving.coreHash(assembly.coreHash), islandBlobs: serving.blobs(assembly.islandHandle.doc()?.blobs), promoted: () => promotes.promotedFor(island) }),
      });
      // Wire the pool through the SHARED residency factory: resolveWikiSpec (the UNKNOWN-grain
      // branch of the true multi-wiki swap) + the activation-on-reference cap (browser's minimal
      // grant) + the sovereign-worker residency binding (daemon evict routes THROUGH the ONE
      // collector) + wiki-alert delivery (the resolver-as-activator single-flight orchestration;
      // browser's hook WARNS + drops best-effort — no durable mailbox). The pool keys a slot by
      // its BARE SLUG (`slotActiveWikiId = sel.slug`), and the shared wiring keys the alert on
      // that same bare slug — never `${hostId}:${wikiSlug}`, which would fork the keyspace and
      // lose every alert. Browser resolves within its minimal grant exactly like node.
      wikiActivation = residencyWiring.wireToPool({
        daemon:        daemonStood.then(() => ({
          ...bindings!.shores, onEvictRequest: daemon.onEvictRequest, onResidencyOp: daemon.onResidencyOp,
          onWikiAlert: daemon.onWikiAlert, onGrantedVerb: daemon.onGrantedVerb,
        })),
        hermLayers:    async () => standHermLayers(repo, await repo.find<LarDoc>((bootstrap?.floor?.daemonUrl ?? social.daemonUrl) as AutomergeUrl), vesselIdentity.verifyingKey),
        pool:          vmManager,
        onDaemonRestarted: (fn) => { void daemonStood.then(() => { daemonHolder.onRestarted(fn); }); },
        coreHash:      serving.coreHash(assembly.coreHash),
        islandUrl:     assembly.islandHandle.url,
        catalogHandle: assembly.catalogHandle,
      });
      /** Every lit face's sessions, or the one whose own wiki spoke. */
      const facesOf = (island: string): SessionFace[] => { const owner = islands.ownerOf(island); return owner !== undefined ? [owner] : [...new Set<SessionFace>([wornFace(), ...hats.all().map((hat) => hat.group)])]; };
      /**
       * A PRESS ON A PAGE runs under the face that page wears, or as the place itself where it wears none: a hand act asks its person's password first, and
       * every other verb takes the road its page's calls take, under that face's key. What the gate there refuses stands as an alert on the
       * page that pressed.
       */
      const pressedOn = (ask: { readonly verb: string; readonly args: Record<string, unknown> }, hat: LitHat | null, face: SessionFace = hat?.group ?? null, session?: string): void => {
        const act = handActOf(ask.verb, ask.args);
        if (act !== null) {
          if (opts.glassHand) opts.glassHand({ verb: ask.verb, args: ask.args, act }, face);
          else console.warn(`[daemon] the hand act ${act} placed nothing: this vessel seats no keeper to prove a password`);
          return;
        }
        void calls.run(hat?.atom?.key ?? null, ask.verb, ask.args, { page: session }).catch((err: unknown) => {
          const why = err instanceof Error ? err.message : String(err);
          console.warn(`[vessel] the press ${ask.verb} did not run: ${why}`);
          if (session !== undefined) void pageWikis?.place(session, "system-alert", { kind: "press", cause: ask.verb, message: `${ask.verb} did not run: ${why}` }).catch(() => {});
        });
      };
      /**
       * A PAGE'S OWN WIKI SPOKE: a person's press, a crossing its kilo fired, or a saved summons. It runs as the face that session wears; the
       * host hears whose tab pressed, so a password window rises on that tab alone.
       */
      const pagePressed = (session: string, listenable: string, payload: Record<string, unknown>): void => {
        if (!pageFaces.has(session)) return;               // it left as it spoke
        const face = pageFaces.get(session)!, hat = islands.hatOf(face);
        const ask = islandEventPlaced(listenable, payload, hat?.atom?.key ?? null);
        if (!ask) return;
        if (ask.origin === "surface") {
          opts.onPagePress?.(session, ask.verb, ask.args);
          pressedOn(ask, hat, face, session);
          return;
        }
        placeOrDrop(() => daemon.placeVerb(ask), () => console.log("[daemon] a page's event dropped: the island restarts"));
      };
      // A wiki made or retired moves the catalog: the switcher hears the new names, and nothing else a catalog write carries.
      let named = wikisNamed().join(" ");
      const onCatalogMove = (): void => { const now = wikisNamed().join(" "); if (now !== named) { named = now; pushSwitcherState(); } };
      catalogHandle.on("change", onCatalogMove);
      held.stood.push({ what: "the switcher's catalog watch", down: () => { catalogHandle.off("change", onCatalogMove); } });
      // The daemon's OWN verb OUT-path (a projected switcher click → wiki-switch /
      // add-bag / remove-bag): re-enter the dispatcher via placeVerb so the verb runs on
      // the main registry. LOOP-SAFE as of #48: the reaction-router fires a verb
      // verse-event ONLY on a tiddler carrying the `lares-dispatch` marker, which the verb
      // machinery's own invocation/outcome writes never set — so re-forwarding cannot loop.
      // Summon args ride the structured `verb-args` payload, not the URI (bearing-only).
      const DAEMON_SURFACE_VERBS_LIVE = true;   // #48 loop-safe dispatch — live
      if (DAEMON_SURFACE_VERBS_LIVE) void daemonStood.then(() => {
        daemon.onVerbEvent((e) => {
          // A HAND ACT NEVER RIDES A BARE GESTURE: the glass's hand road asks the person's password first (`glassHand`).
          const act = handActOf(e.verb, e.args);
          if (act !== null) {
            if (opts.glassHand) opts.glassHand({ verb: e.verb, args: e.args, act }, wornFace());
            else console.warn(`[daemon] the hand act ${act} placed nothing: this vessel seats no keeper to prove a password`);
            return;
          }
          // NOI LEAVES THE DAEMON ISLAND TOO (noi.lands.the-far-record): the daemon wiki's own kilo crossings and its arrivals'
          // answers home place as the worn face on the vessel's channel (`noiAsk`), as the node vessel places them; read as a
          // `daemon-surface` content ask, the daemon's content fence refuses them `content-mounted-only`.
          const noi = e.listenable === undefined ? null : noiAsk({ verb: e.verb, args: e.args, requestedBy: e.listenable, listenable: e.listenable, ...(e.fromUri !== undefined ? { fromUri: e.fromUri } : {}), origin: e.origin }, wornKey() ? `0x${wornKey()!.replace(/^0x/, "")}` : "");
          placeOrDrop(() => {
            if (noi) { void daemon.placeVerb(noi); return; }
            // A PERSON'S SURFACE ACT WEARS THE MOUNTED FACE (the content fence's own reading): a click on the console's born panes
            // presents as the face worn. An ask that a record's text made keeps the bare label, which no provider answers.
            const presenter = e.origin === "surface" && wornKey() ? `0x${wornKey()!.replace(/^0x/, "")}` : "daemon-surface";
            void daemon.placeVerb({
              verb: e.verb, args: e.args, requestedBy: presenter, origin: e.origin,
              ...(e.fromUri ? { fromUri: e.fromUri } : {}),
              ...(e.listenable ? { listenable: e.listenable } : {}),
            });
          }, () => console.log("[daemon] a daemon surface verb dropped: the island restarts"));
        });
        const seated = wornFace(), stopPromoteWatch = seated === null ? null : promotes.watch(seated);
        if (stopPromoteWatch) held.stood.push({ what: "the promote watcher", down: stopPromoteWatch });
      });
      if (opts.pageLife) {
        const stopPageDrains = opts.pageLife((life) => {
          if (life === "visible") homeDials.wake(); else vmManager.requestWikiDrains();
        });
        held.stood.push({ what: "page drain signals", down: stopPageDrains });
      }
      return vmManager;
    },

    afterLive: () => {
      { const face = wornFace(); if (face !== null) void promotePanels.get(face)?.refresh().catch(console.warn); }
      // No boot pin names the home wiki: the daemon surface stays always-live on its own, and a face's home
      // preference (its own record) selects its wiki at light.
    },
  }, whoExtraCaps);

  /** One page's call, run as the face its session wears. `surface` names the wiki the button stands in. */
  const callAs = (face: SessionFace, surface: string, subject: string, args: Readonly<Record<string, unknown>>, session?: string): Promise<PageCallAnswer> => {
    const key = islands.hatOf(face)?.atom?.key ?? null, island = islands.islandOf(face, surface);
    // A caller that names no page asks from the newest one of its face that stands this wiki.
    const page = session ?? [...pageStands].filter(([at, wiki]) => wiki === island && pageFaces.get(at) === face).at(-1)?.[0];
    return answerPageCall({ subject, args }, surface === DAEMON_SURFACE_ID ? null : surface, (asked) => calls.call(key, surface, asked, { page }));
  };
  const surfaceOf = (face: SessionFace): FaceSurface | null => !islands.stands(face) ? null : {
    call: (surface, subject, args, session) => islands.islandOf(face, surface) === null
      ? Promise.resolve({ status: "refused", reason: "surface-unknown" }) : callAs(face, surface, subject, args, session),
    presenter: () => { const hat = face === wornFace() ? null : islands.hatOf(face); return hat?.atom ? { requestedBy: `0x${bareAtom(hat.atom.key)}`, ordinal: hat.ordinal } : null; },
    trailKey: () => { const hat = islands.hatOf(face); const prefix = face === wornFace() ? hat?.proof?.kel.prefix : hat?.mount.personaKelPrefix; return prefix ? trailKeyOf(prefix) : null; },
    place: (surface, binding, msg) => {
      const island = islands.islandOf(face, surface);
      if (island === null) return { ok: false, reason: "surface-unknown" };
      islands.bind(binding, face);
      const call = portCallOf(msg);
      if (call !== null) {
        if (portPolicy(binding, island) === null) return { ok: false, reason: "port-not-granted" };
        void callAs(face, surface, call.subject ?? "", call.args ?? {}).then((said) => opts.onPortMessage?.(binding, surface, portAnswerOf(call, said)));
        return { ok: true };
      }
      // The booted face's own wiki stands outside the pool, and its island fences what a page reads there (`fenced-port`).
      if (island === DAEMON_SURFACE_ID) return daemonPort(() => daemon.placePort(binding, msg));
      if (!vmManager.has(island)) return { ok: false, reason: "surface-unknown" };
      // The page names its daemon wiki by its word; the island knows itself by its own id.
      return vmManager.placePort(island, binding, island !== surface && (msg as { type?: unknown } | null)?.type === "port:open" ? { ...(msg as object), wikiUri: island } : msg);
    },
    wake: async (surface, binding) => {
      const island = islands.islandOf(face, surface);
      if (island === null) return "surface-unknown";
      islands.bind(binding, face);
      // A face lit beside the booted one lights with its own wikis asleep, so each one's first open teaches the pool that wiki.
      if (island === surface && island !== DAEMON_SURFACE_ID && !vmManager.knowsSpec(island)) return "surface-unknown";
      if (portPolicy(binding, island) === null) return "port-not-granted";
      return island === DAEMON_SURFACE_ID ? null : activationRefusal(await wikiActivation.ensureActive(island));
    },
    standWiki: async (session, surface, port) => {
      const wiki = surface === HERM_WIKI_SLUG ? pageHerm() : surface === DAEMON_SURFACE_ID ? pageWikiFaceOf(face) : null;
      if (pageWikis === null || wiki === null) {
        port.close();
        throw surface === HERM_WIKI_SLUG || surface === DAEMON_SURFACE_ID ? new PageWikiRefused("face-not-proved", "this face's own plane stands nowhere here yet")
          : new PageWikiRefused("surface-unknown", `a page stands its face's daemon wiki or the herm, and ${surface} runs in its own worker`);
      }
      const mounts = pageWikis, open = async (): Promise<void> => {
        await mounts.stand(session, wiki, port);
        if (mounts.stands(session)) { pageFaces.set(session, face); pageStands.set(session, wiki.wiki); }
      };
      // The herm stands in its own worker for every other asker, so a page's herm sends no engine away.
      await (wiki.slug === HERM_WIKI_SLUG ? open() : engines.arrive(wiki.wiki, open));
      if (!mounts.stands(session)) return;
      // What a face vowed while no engine of its wiki answered runs now.
      bindings?.heed();
      paintPage(session, face);
    },
    activeSurface: () => islands.shownBy(face),
    engines: (surface) => { const island = islands.islandOf(face, surface); return island === null ? [] : engines.engines(island); },
    openWiki: (slug) => openWiki(slug, face),
    readAddress: (address) => { const catalog = catalogOf(face); return addressInVessel(address, wikisNamed(catalog ?? null), handedWikisOf(catalog)); },
    // Flip this face's gate synchronously (its daemon wiki and the home wiki stand mounted, or wake at their first call). An
    // active-surface change moves a projection gate and rebuilds no manifest.
    setActiveSurface: (surfaceId) => {
      showSurface(surfaceId, face);
      pushSwitcherState("", face);
    },
  };

  // The connection snapshot carries the actual mounted document alongside the crossing verdict, so a
  // served page can report which node wiki it rendered instead of treating a live socket as mount proof.
  if (result.wikiHandle) connectionState.setWikiDocUrl(result.wikiHandle.url);

  /** The face the daemon's manifest carries; null at the veil floor. */
  const bootedFace = hats.worn()?.group ?? null;
  // THE VESSEL'S FLOOR PIN on the browser (w26-floor-lane#/the-vessel-pin): the same Nexus the porch read names, the vessel's
  // fixed-title state the boot opened, the genesis floor its island document witnesses, and the live wikis the alert reaches.
  const floorBinding = (baseUrl: string): BrowserFloorBinding => ({
    baseUrl,
    nexusPin: flowNexusFor(baseUrl, { relayUrl, nexus: sovereignNexus ?? carriedCard?.pin.nexus ?? null }),
    home: () => placeDaemonHandle,
    floorKey: () => null,
    genesisManifest: genesisFloorCidOf(result.assembly.islandHandle?.doc()),
    requiredBlobIds: floorRequiredBlobIds(result.assembly.islandHandle?.doc()?.blobs),
    // The herm wiki keeps one durable proposal beside the volatile alert (F8): "a new floor waits; restand when near".
    raiseAlert: async (remount) => {
      await proposeRestand(async (v) => {
        const activation = await wikiActivation.ensureActive(HERM_WIKI_SLUG);
        if (!activation.ok) throw new Error(`${activation.cause}: ${activation.detail}`);
        return vmManager.placeWikiVerb(HERM_WIKI_SLUG, v);
      }, remount, (line) => console.warn(line));
      return raiseFloorAlert(vmManager, remount);
    },
    // A FLOOR ACCEPT REACHES EVERY ISLAND BY ITS RECORD (road step-5b §B), as on node: the vessel rewrites the floor each recipe
    // mounts now in the floor document every island syncs, and each island swaps on its change, its blobs resolving through its
    // CID shore. The browser daemon island answers no asked verb, and needs none: it follows its record too. A record whose floor
    // moves its island's code mounts at the next boot: that island alerts in its own temp, and the herm wiki keeps one durable
    // proposal (F8). No vessel restarts itself.
    publishMounts: async () => {
      const handle = result.assembly.islandHandle;
      const moves = await publishFloorMounts(handle, ["daemon", ...vmManager.inspect().map((w) => w.wikiId)], async (slug) => seedFollow.over(await vesselFloorCid(floorArgsFor(slug, () => handle.doc()))));
      const codeMoved = await Promise.all(moves.map((m) => floorCodeMoved(m.from, m.to, readCasBlobFromOpfs)));
      const moved = moves.find((_m, i) => codeMoved[i] === true);
      if (moved) {
        const remount = floorRemountDecision({ floorSwap: false }, moved.to) as Extract<FloorRemount, { act: "alert" }>;
        await proposeRestand(async (v) => {
          const activation = await wikiActivation.ensureActive(HERM_WIKI_SLUG);
          if (!activation.ok) throw new Error(`${activation.cause}: ${activation.detail}`);
          return vmManager.placeWikiVerb(HERM_WIKI_SLUG, v);
        }, remount, (line) => console.warn(line));
      }
      return moves;
    },
  });
  // AN ADMISSION THAT MOVES re-reads each recipe's floor record: an accept the keeper admits now, or now refuses,
  // swaps every island on the floor document's change, as an accept does.
  const keeperFloors = keeperSeatOf(idbName);
  if (keeperFloors && result.assembly.islandHandle) {
    const handle = result.assembly.islandHandle;
    held.stood.push({ what: "the admitted floors' follow", down: keeperFloors.onFloors(() => {
      void publishFloorMounts(handle, ["daemon", ...vmManager.inspect().map((w) => w.wikiId)], async (slug) => seedFollow.over(await vesselFloorCid(floorArgsFor(slug, () => handle.doc()))))
        .catch((e: unknown) => console.warn(`[floor] the admitted floors moved, and the records did not re-read: ${e instanceof Error ? e.message : String(e)}`));
    }) });
  }

  return {
    identity: vesselIdentity,
    face: bootedFace,
    kelIsland: nexusPubkey,   // leaf-fleet (Leaf-Wright): read by `browserFleetRootDoor`
    faceProviders: {
      // THE BOOTED FACE lights in its daemon manifest; every other face lights through its own actor in the lit set (B2a).
      lit: async (face: string) => {
        if (face === bootedFace) return "manifest";
        if (!faceLivesNow) throw new Error("face-not-lit: this vessel stands no lit set (it wears no face)");
        return faceLivesNow.provider.lit(face);
      },
      drop: async (face: string, why: string) => {
        if (faceLivesNow) { await faceLivesNow.provider.drop(face, why); return; }
        const key = wornKey(); if (face === bootedFace && key) await daemon.dropFace(key);
      },
    },
    endPageWiki: async (session: string, why: string) => { pageFaces.delete(session); pageStands.delete(session); await pageWikis?.end(session, why); },
    paintPanel,
    restartDaemonIsland: (reason: string) => daemonHolder.restart(reason),
    seatGround: () => seatGround(),   // leaf-fleet (Leaf-Finisher): read by the carried seat's land
    pool: result.pool,
    repo,
    store: result.assembly.composite,
    daemon,
    activeWikiId:     slotActiveWikiId,
    activeWikiSource: wikiAwaitsFace ? "floor" : "boot-arg",
    wikiAwaitsFace,
    wikiDocUrl:       result.wikiHandle?.url ?? null,
    catalogHandleUrl: catalogHandle.url,
    daemonDocUrl:     social.daemonUrl,
    hearthDaemonUrl:  social.hearthDaemonUrl ?? null,
    floorDocUrl:     result.assembly.islandHandle.url,
    larariumDocUrl:   result.assembly.larariumHandle?.url ?? null,
    phase:            "live",
    crossed: () => relayAdapter?.session != null,
    planeWaits: result.assembly.planeWaits,
    litFaces: () => [...(bootedFace ? [bootedFace] : []), ...(faceLivesNow?.litGroups() ?? [])],
    siblingSeals: () => [...siblingSeats].map(([group, seat]) => ({ group, relation: seat.relation, session: seat.chain !== null })),
    onPlaneWaitsMoved: result.assembly.onPlaneWaitsMoved,
    reconnect: () => { if (relayAdapter) relayAdapter.represent(relayAdapter.presentation); },
    connectionState,
    handOutInvite: () => walked !== null ? popInvite(walkStore, walked.gatePubKey, relayUrl) : Promise.resolve(null),
    // Shut by name (`walker-route-shut`): no walk is presented at the sealed gate, so nothing is carried or fetched.
    carryAtHearth: () => Promise.resolve(null),
    fetchFromHearth: () => Promise.resolve(null),
    // The floor reads off the hearth's PORCH, and this vessel verifies it whole (`browser-floor-read`): the Nexus AID is the one
    // trust line the floor card (or the admit) carries, the epoch lineage re-derives from it, and no pin or presentation rides.
    // The Nexus OF THE HEARTH READ: the relay's own where `baseUrl` is the relay's hearth, and none elsewhere.
    readFloor: (baseUrl: string): Promise<HearthFloorRead> => {
      const nexusPin = flowNexusFor(baseUrl, { relayUrl, nexus: sovereignNexus ?? carriedCard?.pin.nexus ?? null });
      // An offline answer names the head it holds: the claim this page last filed for the flow route, "as of my last sync".
      const held = relayUrl && nexusPin ? gatePins.standingOf({ hearth: hearthNameOf(relayUrl), nexus: nexusPin, route: "/flow", tier: "floor" }) : null;
      return readHearthFloor({ baseUrl, nexusPin, ...(held ? { held } : {}) });
    },
    floorStatus: (baseUrl: string) => browserFloorStatus(floorBinding(baseUrl)),
    acceptFloor: (baseUrl: string, release?: string) => browserFloorAccept(floorBinding(baseUrl), release),
    canonStanding: async () => {
      await readTaken();
      const island = result.assembly.islandHandle?.doc();
      const mounted = seedFollow.over(await vesselFloorCid(floorArgsFor(DAEMON_SURFACE_ID, () => island))) ?? genesisFloorCidOf(island);
      return canonStandingOf({ mounted, engine: daemon.mountInputs()?.coreCid ?? null, offered: seedFollow.offered(), heard: seedFollow.heard(), take: readCanonTaken(placeDaemonHandle?.doc(), vesselVerifyingKey) });
    },
    takeCanon: async () => {
      await readTaken();
      const island = result.assembly.islandHandle?.doc();
      const left = seedFollow.over(await vesselFloorCid(floorArgsFor(DAEMON_SURFACE_ID, () => island))) ?? genesisFloorCidOf(island);
      return takeOfferedCanon(seedFollow, placeDaemonHandle, vesselVerifyingKey, left);
    },
    leaveCanon: () => leaveTakenCanon(placeDaemonHandle, vesselVerifyingKey, async (floor) => { const bytes = await readCasBlobFromOpfs(floor); return bytes !== null && sha256HexBytesSync(bytes) === floor; }),
    surfaceOf,
    closePort: (binding) => { vmManager.closePortBinding(binding); daemonPort(() => { daemon.closePortBinding(binding); return { ok: true }; }); islands.unbind(binding); },
  };
}

