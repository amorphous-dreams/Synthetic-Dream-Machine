import { browserPromoteStores, browserPromoteCas } from "./browser-promoted-store.js";
import { browserWardBindRoute, BrowserWardRefused, browserWardSigner, type WardAskKind } from "./browser-ward.js";
import type { WardRoute } from "./ward-core.js";
import { holdDaemonVm, recipeSlugsOf, DaemonRestarting, KAPAE_EMERGENCY_REASON, type DaemonVmHolder } from "@lararium/tw5";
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
import { hearthName } from "@lararium/mesh/hearth-roster";
import { DAEMON_SURFACE_ID } from "./daemon-surface.js";
import { answerPageCall, pageCallOf } from "./page-call.js";
import type { PortHolderMsg } from "@lararium/mesh/record-port";
import type { VesselRestState } from "@lararium/mesh/vessel-island-pool-core-door";
import type { PortPolicy, PortPlacement } from "@lararium/mesh/port-lease";
import { openRepo, type Repo }               from "@lararium/mesh/automerge-repo";
import { StrictIndexedDBStorageAdapter, idbOpenBlocked } from "./strict-idb-adapter.js";
import { browserDeviceFiling } from "./browser-device-filing.js";
import { writeBrowserFaceLabel } from "./browser-face-labels.js";
import { shoreStorage } from "@lararium/mesh/prototype-key-shore-door";
import { composeSealedRest, heldFateLine, clearRosterOf, watchCatalogNames, docStorePortCell, mountedDocumentId, sealedBagMap, vesselDocStoreDoor, type SealedBag } from "@lararium/mesh/sealed-rest";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { facelessWikiWaits, FLOOR_WIKI, type FloorWikiRefusal } from "@lararium/mesh/catalog-view";
import { bindSecretHomeRest, SecretHomeUnavailable, type SecretHome } from "@lararium/mesh/secret-home";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { DAEMON_SLOT_PREFIX, type LitDeviceFaces } from "@lararium/mesh/device-daemon-docs";
import { selvesRecordBagOf } from "@lararium/mesh/persona-selves";
import { fateStorage, memoryStorage } from "@lararium/mesh/fate-storage";
import { openBrowserSecretHome, standBrowserSecretHome } from "./browser-secret-home.js";
import { standBrowserFloorKey } from "./browser-floor-key.js";
import { browserSeatKept, type SeatVerifyGround } from "./browser-fleet-seat.js";   // leaf-fleet (Leaf-Finisher)
import { keepBrowserVeilLift } from "./browser-veil-lift.js";
import { automergeSave, type AutomergeDoc } from "@lararium/mesh/automerge";
import type { DocHandle, AutomergeUrl, PeerId } from "@automerge/automerge-repo";
import { emptyLarDoc, ENGINE_CORE_ID, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { nameInCatalog } from "@lararium/mesh/catalog-entry";
import { cosignPortWitness, WARD_WITNESS_CLOSED } from "@lararium/mesh/ward-cosign-gate";
import { CATALOG_DOC_URI, DAEMON_BAG_ID, BAG_IDS, islandEventPlaced, noiAsk } from "@lararium/mesh/lar-uris";
import { handActOf } from "@lararium/mesh/hand-refusal";
import { resolveRecipePluginCids } from "@lararium/mesh/surface-recipe-door";
import { offeringAnnouncesFromDoc } from "@lararium/mesh/offering-announce";
import { type OfferingLookup } from "@lararium/mesh/plugin-offering-selector";
import { personaMultitudeView } from "@lararium/mesh/persona-petname";
import {
  DeterministicFederationGate,
  federationShareDecision,
  shareConfigOf, type AsksFirstFn,
  type FederationGate,
  type SiblingShare,
} from "@lararium/mesh/federation-gate";
import { wireIdentityOf, seatDialLeg } from "@lararium/mesh/wire-identity-door";
import { seatRepoWear } from "@lararium/mesh/repo-wear";
import { GatedSyncLeg, oneWayDocumentsGate } from "@lararium/mesh/gated-sync-leg-door";
import { LarWSClientAdapter } from "@lararium/mesh/lar-ws-client-adapter";
import {
  standSiblingChannel,
  siblingRefusalLine,
  type SiblingNetworkAdapter,
  type SiblingChannelStatus,
} from "@lararium/mesh/sibling-channel";
import { groupSecretSealTitle, verifyGroupSecretSeal } from "@lararium/mesh/persona-group-secret";
import { leaseEpochPrefix } from "@lararium/mesh/epoch-lease";
import { vesselOnlyBook } from "@lararium/mesh/vessel-only-book";
import { islandPeersOf, wikiIslandPeersOf } from "@lararium/mesh/island-repo-door";
import { islandHearsWhatItOpened, seatRestDoor } from "@lararium/mesh/rest-door";
import { standRelay } from "@lararium/mesh/relay-release";
import { vesselDocBags, wikiIslandReach } from "@lararium/mesh/wiki-island-reach";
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
import type { BookedSession } from "@lararium/mesh/session-sign-book";
import { drainPlans } from "@lararium/mesh/face-lifecycle";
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
import { fleetEdgeAuthority, deviceEdgeId } from "@lararium/mesh/dyad";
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
import { adoptKahuaStage } from "@lararium/mesh/kahua-stage";
import { browserGatePins, type BrowserFacePresentation, fileFloorCard, fileOwnHearthPins, hearthNameOf, flowNexusFor } from "./browser-gate-pins.js";
import { readHearthFloor, floorNexusOf, type HearthFloorRead } from "./browser-floor-read.js";
import { browserFloorAccept, browserFloorStatus, type BrowserFloorBinding } from "./browser-floor-pin.js";
import { composeBrowserFacePresentation } from "./browser-face-presentation.js";
import { browserIslandReceipt, browserSessionLift, sessionAnchorOf, type BrowserUnlockedSession } from "./browser-island-caps.js";
import { browserDyadDoor, type BrowserFleetFollow } from "./browser-dyad-door.js";
import { browserLiftsAtPlace, mintBrowserPlaceSession, type PlaceLiftReading } from "./browser-place-session.js";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, islandLiftStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import { admittedCanonDocs, hearthCanonDocIds, hearthCrossingOf, provenCrossingPlanes, provenHearthDaemon, seatHearthCanon, type HearthCanonDocs } from "./hearth-canon.js";
import { makeSurfaceReturnLeg, type ReturnLegVerdict } from "./surface-return-leg.js";
import {
  readLarControlResult,
  readLarFrame,
  type LarMsg_ControlEvent,
  type LarMsg_ControlResult,
  type LarMsg_Frame,
} from "@lararium/mesh/lar-camera";
import { ownEntry } from "@lararium/mesh/stored-value";
import { createBrowserConnectionState, crossingStandingOf, observeRelayConnection } from "./browser-connection-state.js";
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
  makeCatalogAccessor, effectiveRecipe, liveKahuaFace,
}                                            from "@lararium/tw5";
import type { WikiSenseSupervisor }          from "@lararium/tw5";
import type { CoherenceStatus } from "@lararium/tw5";
import type { CoherenceFrameWithRev } from "./wiki-coherence-frame.js";
import { composeBrowser }                    from "./browser-caps.js";
import { browserFaceLives, type BrowserFaceLives } from "./browser-face-lives.js";
import { browserJoinedFacePorts } from "./browser-joined-face-ports.js";
import { faceGroupDigest, readFaceIndexEntries } from "./browser-face-custody.js";
import { joinedFaceAuth } from "@lararium/mesh/joined-face-auth";
import type { VesselWikiSlot, DaemonVmCore } from "@lararium/tw5";
import { foundTheFace, runApplyAdmitPayload, foundThePlace, assemblePersonaGroupRing, archiveIsOf } from "@lararium/keyhive";
import { HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { standHermLayers } from "@lararium/mesh/herm-layers";
import { proposeRestand, vesselFloorCid, raiseFloorAlert, publishFloorMounts, recordFloorMount, floorCodeMoved, floorRemountDecision, type FloorRemount, genesisFloorCidOf, recipeFloorNexusOf, type VesselFloorArgs } from "@lararium/mesh/floor-pin";
import { floorRequiredBlobIds } from "@lararium/mesh/floor-offering";
import { promotePanelApi, isQuietSnapshot } from "@lararium/mesh/promote-panel-api";
import { promoteMainVerbs } from "@lararium/mesh/promote-main-verbs";
import { promoteBoardDoor } from "@lararium/mesh/promote-board-door";
import { promotions } from "@lararium/mesh/promote-door";
import {
  promoteBoardRecords,
  landPromoteAct,
  adoptPromotePlane,
  adoptedPromoteUrl,
  adoptPromoteBoard,
} from "@lararium/mesh/promote-board";
import { promoteWiring } from "@lararium/mesh/promote-wiring";
import { promoteWikiItems } from "@lararium/mesh/promote-wiki-items";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { mintFaceAnchor, raiseFaceFrontier } from "@lararium/mesh/face-anchor";
import { heldDocOf } from "@lararium/mesh/persona-act-board";
import { readFace, faceRecordsOf } from "@lararium/mesh/face-reading";
import { adoptKahuaPlane, adoptedKahuaUrl, kahuaCatalogEntry } from "@lararium/mesh/kahua-adopt";
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { joinFaceDocumentsOnArrival } from "@lararium/mesh/join-face-documents";
import { proveFaceFromLog } from "@lararium/mesh/face-boot-proof";
import { readFleetFrontier, fleetFrontierLinks, fleetRaiseCids, FLEET_HAND } from "@lararium/mesh/fleet-frontier";
import { readFrontierPins, landFrontierPin } from "@lararium/mesh/edge-frontier-board";
import { faceRelationOf } from "@lararium/mesh/face-relation";
import { standFaceDaemonCanon, type FaceDaemonCanon } from "@lararium/mesh/face-daemon-canon";
import { type WideningRead } from "@lararium/mesh/edge-frontier";
import { keepBrowserFaceAnchor, loadBrowserFaceAnchor, requireBrowserFaceAnchor } from "./browser-face-anchor.js";
import { browserVesselFaceTagDoor, keepBrowserFaceAtomSeed, mintBrowserFaceAddressSecret, readBrowserFaceAddressSecret, requireBrowserFaceAtomSeed, standBrowserFaceAtomSeed } from "./browser-face-atom.js";
import {
  openBrowserCeremonyVeil, landBrowserCeremonyVeil,
} from "./browser-keyhive-archive.js";
import { vesselDyads, verifiedFleetOfGroup } from "@lararium/mesh/dyad";
import { type LarDid } from "@lararium/mesh/lar-did";
import type { CarriedAdmitPayload } from "@lararium/keyhive";
import { islandFaultPhase, type LarOpenPhase } from "@lararium/mesh/lararium-vessel";
import { FaceCardMissing, type FaceCardAsk } from "@lararium/mesh/face-card";
import type { PlaceFoundingCard } from "@lararium/mesh/place-founding-card";
import { readFaceMount } from "@lararium/mesh/persona-vault";
import type { FloorMountReading } from "@lararium/mesh/surface-recipe-door";
import { browserFaceFold, browserWardAnswer, browserWardCosignPort } from "./browser-ward-cosign.js";
import {
  generateOrLoadBrowserVesselIdentity,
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
import type { RecipePlugins } from "@lararium/mesh/capability-record";

import { seatSealedRest, waitHandle } from "@lararium/mesh/wait-handle-door";
import { holdVesselLock, ambientLocks, type LockHost } from "./vessel-lock.js";
import { BrowserCustodyRefused, CLEAR_CUSTODY_CLEARS, readBrowserCustody, onBrowserCustodyLock, refuseSharedTreeFaceRecords } from "./browser-custody.js";
import { fleetJoinRecords } from "./browser-fleet-join.js";
import { nameFace, faceTreeIdOf, faceTreeStands } from "./browser-face-custody.js";
import { clearNamesNoFaceTook, FacePetNameRefused, foundFaceNamed, petNameOrRefuse } from "./face-pet-name.js";
import { keeperSeatOf } from "./keeper-seat.js";
import { clearCustodyVerb, standFounderFace, type CustodyAsk, type CustodyAnswer } from "./browser-boot-custody.js";
import { sweepOrphanBrowserWards } from "./browser-ward-tree.js";
import { guardedBoot, takeDownBoot, BootTeardownRefusal, type BootHold, type TeardownWait } from "./guarded-boot.js";
import { daemonIslandDown } from "./daemon-island-down.js";
import { addressInVessel, type AddressRead } from "./address-in-vessel.js";
import { shoreInbound } from "@lararium/mesh/prototype-key-shore-door";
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
   * THE WARD'S ASK (seat-harness#/the-ward): the unlock ceremony asks the person for the face's passphrase for ONE ward act (a daemon or
   * kahua commit, a kāpae-lower, a face's founding or mint, a handle publish, burn or attest) and answers it; the passphrase goes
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
  /**
   * THE GLASS'S HAND (rulings/2026-12-10-hand-acts-at-terminal-or-glass): a daemon surface summon that names a hand act
   * (`handActOf`, the one hand table) goes here instead of the island, so the host raises the keeper's ceremony window for
   * the person's password and places the act only once the keeper spent its pass. Absent (a host witness that seats no
   * keeper), a hand act's summon places nothing: no password stands behind it.
   */
  glassHand?: (ask: { readonly verb: string; readonly args: Record<string, unknown>; readonly act: string }) => void;
  /** THE GLASS'S REKEY, raised from the persona surface's `<$button>` (`custody-rekey`): the host asks the ceremony window for
   *  the current passphrase and the new one twice, and the keeper moves every custody tree. Absent, the verb refuses by name. */
  glassRekey?: () => Promise<unknown>;
  /** THE GLASS'S WEAR, raised from the persona surface's `<$button>` (`persona-wear`): the tab that pressed loads again under `face`. */
  glassWear?: (face: string) => void;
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
   *  a founding card is cached), the vessel composes the gate-dial transport (LarWSClientAdapter) and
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
   * The pinned relay addresses of the HERMS this vessel's PersonaGroup siblings meet through
   * (`ws://host:port#<gate key hex>`, two or more under distinct gate keys for tolerance) — leaf kind 3, a fleet in which no
   * vessel listens (`docs/pono/identity-slot-policy#/the-leaf-taxonomy`). PRESENT and a face stands → the vessel
   * stands its sibling channel (`standSiblingChannel`, the one composition the node vessel calls too): siblings
   * prove their device edges to each other through every herm and sync over the session the proof binds, and
   * every herm carries the KEL successor drops the leaf catches up from. ONE herm stands it DEGRADED: withholding
   * cannot be tolerated through one herm, said on every dial and in `siblingChannel()`. An address that pins no gate
   * key refuses the channel, said alike. Either way the rest of the vessel boots. ABSENT → no sibling channel stands.
   */
  siblingHerms?: readonly string[];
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
   * feeds each one here. A hidden page or a leaving one asks the wiki islands to drain, and a leaving page closes its shared
   * holder session. Absent, no drain rides a page signal.
   */
  pageLife?: PageLifeFeed;
  /** The vessel's rest reading (the lift's `status`): what it read of its receipt requests, each time it moves. */
  onRest?: (state: VesselRestState) => void;
  /** Camera sink: a keyed `lar:frame` from the gated surface, named by its transport id. */
  onFrame?:         (frame: ProjectionSurfaceFrame) => void;
  /** The daemon got picked from the console's own wiki list: the page opens its pages (home), beside the console that painted the list. */
  onHome?:          () => void;
  /** Answer rail: a `lar:control-result`; the page correlates it by event id. */
  onControlResult?: (surface: string, result: LarMsg_ControlResult) => void;
  /** Coherence-nalu sink: a `coherence:frame` (the wiki's own consistency-radius read as an indicator
   *  frame) from the hot wiki island. The web surface applies it to a DOM coherence indicator via
   *  The web surface's DOM sink may render it over the tiddler-view. */
  onCoherence?:    (frame: CoherenceFrameWithRev) => void;
}

export { DAEMON_SURFACE_ID } from "./daemon-surface.js";

/** A keyed `lar:frame` plus the SURFACE (transport id) whose island emitted it. */
export type ProjectionSurfaceFrame = LarMsg_Frame & { readonly surface: string };

/** The ONE shared VesselResult (no vessel-by-type) + browser's one substrate extra. */
export interface BrowserVesselResult extends VesselResult<BrowserVesselIslandPool, DaemonVmCore> {
  // ── leaf-fleet (Leaf-Wright): the island this vessel's persona-KEL board keys on, for the fleet-root door's seat ──
  kelIsland: string;
  // ── /leaf-fleet ──
  /** The public identity receipt composed by this vessel. Private signing material never leaves the vessel. */
  identity: BrowserVesselIdentity;
  /** The face (PersonaGroup) this vessel boots: the one its founding named, its admit joined, or its store holds. */
  face: string | null;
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
  /** B2b ~ EACH LIT SIBLING'S SEAL SEAT: its PersonaGroup, its relation, and whether its own session stands in the lift's book. */
  siblingSeals: () => ReadonlyArray<{ readonly group: string; readonly relation: string | null; readonly session: boolean }>;
  /** Hears each move of `planeWaits`; answers its unsubscribe. */
  onPlaneWaitsMoved: VesselCoreAssembly["onPlaneWaitsMoved"];
  reconnect: () => void;
  /** Reactive crossing snapshot for the served page; peer identity carries the pinned gate key. */
  connectionState: BrowserConnectionState;
  /** The sibling channel as it stands — null when no channel was configured, its refusal when it refuses to stand. */
  siblingChannel: () => SiblingChannelStatus | null;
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
  /** Relay a `lar:control-event` to the surface that PAINTED its target, whatever surface stands active. */
  sendControlEvent: (surface: string, ev: LarMsg_ControlEvent) => ReturnLegVerdict;
  ports: {
    place(surface: string, binding: string, msg: unknown): PortPlacement;
    close(binding: string): void;
    /** Stand a wiki this vessel already knows, for a port about to open on it: a cooled, reloading or moving wiki answers once it
     *  stands. The binding answers the port's own policy first, so no refused page warms a wiki. Answers null once the wiki
     *  stands, else the refusal by name; a wiki this vessel never mounted wakes for no port. */
    wake(surface: string, binding: string): Promise<string | null>;
  };
  /** The core hash and plugin CIDs a mounted wiki surface boots from, for the page's mirror; null for the daemon, an unmounted surface, or inputs the vessel cannot name. */
  mirrorInputs: (surface: string) => Promise<{ coreCid: string; pluginCids: readonly string[] } | null>;
  /** Ask a surface's island to paint whole under a fresh mount epoch (`lar:resend`). */
  resend: (surface: string) => ReturnLegVerdict;
  /** The surface id the projection gate shows now: the daemon's, or a wiki's slug. */
  activeSurface: () => string;
  /** The uniform pin-selector: flip which VM owns the singleton #projection sink. DAEMON_SURFACE_ID summons the
   *  daemon; a wiki slug surfaces that wiki. LIVE (synchronous gate flip) and nothing more: no boot pointer
   *  persists the choice; a face's home preference (`$:/config/lares/home/wiki`) is the face's own record, read at light. */
  setActiveSurface: (surfaceId: string) => void;
  /** Wake one of the worn face's wikis and show it, as the switcher does: null once it shows, else why it stays shut. */
  openWiki: (slug: string) => Promise<string | null>;
  /** Which of this vessel's wikis an address names, and the title there; or why none answers. It opens nothing. */
  readAddress: (address: string) => AddressRead;
}

/**
 * Load a ALREADY-FOUNDED catalog doc by its persisted url — and never re-found it SILENTLY. A stored
 * catalogUrl means this vessel already founded + persisted a catalog; a find() rejection here means the
 * LOCAL copy is gone (IndexedDB quota eviction under storage pressure, or corruption). Re-founding a
 * BLANK catalog in that case is data-amnesia — every registered wiki/recipe vanishes from local view
 * with no trace. So we surface the loss LOUD (never a bare `catch`→blank) before recovering with a fresh
 * blank catalog, so the vessel still boots but the operator SEES the amnesia. (First boot — no stored
 * url — never reaches here; that founding is legitimate.)
 */
export async function loadFoundedCatalogOrWarn<T>(
  repo: Repo,
  url: string,
  refound: () => DocHandle<T>,
  onLoud: (msg: string) => void = (m) => console.error(m),
): Promise<DocHandle<T>> {
  try {
    return await repo.find<T>(url as AutomergeUrl);
  } catch (err) {
    onLoud(
      `[lararium-browser] DATA-AMNESIA: the persisted catalog doc (${url}) FAILED to load — its local ` +
      `copy is gone (IndexedDB quota eviction or corruption). Founding a BLANK catalog so the vessel ` +
      `boots; previously-registered wikis/recipes are ABSENT locally until a peer re-sync restores ` +
      `them. This is NOT a silent discard — repair or re-admit before relying on local catalog state: ${String(err)}`,
    );
    return refound();
  }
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

/**
 * R4 — "plugins load by recipe" (browser). Resolves ONE island's final manifest `pluginCids`:
 * the fixed boot-set floor (grammar + boot shadows, read off the island/oracle doc's own blobs)
 * UNION this wiki's own recipe's verified, byte-checked offering selection. The browser's exact
 * mirror of node's `resolveNodeIslandPluginCids` — same selector, same CAS-bytes codes — over the
 * ONE substrate divergence: the byte check reads OPFS (`readCasBlobFromOpfs`, inherently async),
 * so this resolver verifies through `verifyCasBytesAsync` rather than node's sync form.
 *
 * Fail-closed throughout, in order: an offering this lookup cannot find, a lying lookup, a
 * boot-set-collision or cross-offering duplicate claim, or any `verifyPluginOffering` code
 * (`selectPluginBlobs`) refuses first; only THEN does a selected CID's bytes get checked against
 * the local OPFS CAS — missing or corrupt bytes refuse by name, never silently as an empty or
 * trimmed set. The daemon VM and the island pool both resolve THROUGH this function (M6).
 */
/** A named floor that did not serve its plugin set: said once per floor and reason, never per mount. */
const floorFallbacksSaid = new Set<string>();
function logFloorFallback(wiki: string, reading: FloorMountReading): void {
  if (reading.source !== "island") return;
  const key = `${reading.manifest}\n${reading.why}`;
  if (floorFallbacksSaid.has(key)) return;
  floorFallbacksSaid.add(key);
  console.warn(`[floor] ${wiki}: the floor ${reading.manifest?.slice(0, 12)}… did not serve its plugin set (${reading.why}); the founding record's boot set serves`);
}

export async function resolveBrowserIslandPluginCids(opts: {
  readonly islandBlobs: Record<string, { readonly id?: string; readonly sha256?: string; readonly mimeType?: string }> | undefined;
  readonly recipe: WikiRecipe;
  readonly promoted?: (wiki: string) => Promise<readonly string[]>;
  readonly onPromotedVoided?: (wiki: string, digests: readonly string[]) => void;
  readonly lookup: OfferingLookup;
  /** The floor this mount loads its set from (`vesselMountFloorCid`); absent or null, the founding record's boot set serves. */
  readonly floorCid?: string | null;
}): Promise<{ readonly ok: true; readonly pluginCids: readonly string[] } | { readonly ok: false; readonly error: string }> {
  // The selection itself stands in mesh (`resolveRecipePluginCids`), the one function the node door and the
  // surface mount's resolver read too; this door hands it the browser's own inputs: the island document's
  // blobs, the Crossroads lookup and the origin's OPFS content store.
  return resolveRecipePluginCids(opts.recipe, { islandBlobs: opts.islandBlobs, lookup: opts.lookup, readBytes: readCasBlobFromOpfs, ...(opts.promoted ? { promoted: opts.promoted } : {}), ...(opts.onPromotedVoided ? { onPromotedVoided: opts.onPromotedVoided } : {}),
    ...(opts.floorCid !== undefined ? { floorCid: opts.floorCid } : {}), onFloorFallback: logFloorFallback });
}

/** Build the browser's offering lookup over the Nexus's publication board (R4): a verified selection re-verifies
 *  every offering it resolves (`selectPluginBlobs` → `verifyPluginOffering`), so this lookup
 *  stays a shape-only projection (`offeringAnnouncesFromDoc`) — never a second, redundant certify
 *  pass. The exact mirror of node's `nodeOfferingLookup`. */
export function browserOfferingLookup(publicationDoc: LarDoc | undefined | null): OfferingLookup {
  const byOfferingCid = new Map(offeringAnnouncesFromDoc(publicationDoc).map((a) => [a.offeringCid, a.offering]));
  return (cid) => byOfferingCid.get(cid);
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
    daemonWorkerUrl, workerScriptUrl, onFrame, onControlResult, onCoherence, relayUrl, relayDial, floorCard, floorAnchor,
    admit, walkInvite, siblingHerms,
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
  // a store whose boot cannot reach its own floor's rest seed, so the refusal gives the lock back with nothing to take
  // down (each tab unlocks for itself, operator ruling 2026-10-18; `standBrowserCustody` asks before this boot).
  const custodyAtBoot = await readBrowserCustody(idbName);
  // A FACE RECORD NEVER RESTS UNDER THE PLACE TREE: a face's record there, or a record spelled by handle index, refuses by name.
  await refuseSharedTreeFaceRecords(idbName);
  if (custodyAtBoot.reading === "sealed" && !custodyAtBoot.unlocked) throw new BrowserCustodyRefused("sealed-locked", idbName, "floor-rest");

  // ── Repo — IndexedDB-backed (substrate) ────────────────────────────────────
  // The federation ring split. This vessel's own islands (daemon + wiki workers) sync over
  // MessageChannel and are house members — they share freely. The spore crossing (below) may add
  // a WS *relay* adapter reaching the wider Nexus; a relay peer must NOT be volunteered every
  // sovereign doc. `relayPeers` tags exactly the peers that arrive via the relay adapter (the
  // adapter-scoped peer-candidate is unambiguous — no socket-map inference), and `fedGate`
  // (a DENY-BY-DEFAULT FederationGate) is armed ONLY for a cross-operator crossing. Absent a
  // gate the relay is the operator's OWN node (same-operator leaf, own DID) → full device sync.
  const relayPeers = new Set<string>();
  // automerge-repo asks a document's access verdict once per peer and again only on `shareConfigChanged`: every growth of the
  // vessel-only deny set (the control document's names, a held home filed) re-asks, so a peer handed a document before it
  // grew meets the new answer. `repo` reads late: no growth comes before it stands.
  const reverdict = (): void => { try { repo.shareConfigChanged(); } catch { /* the repo may be closing */ } };
  const vesselOnly = vesselOnlyBook(() => repo);
  // THE HEARTH'S DAEMON WORKING DOCUMENT this vessel's own-hearth crossing opened (road line `L4f`), by document id: empty until
  // the worn face's proof names one for this device, and at every crossing but the vessel's own hearth.
  const hearthDaemonDocs = new Set<string>();
  let houseIslands: { has(peerId: string): boolean } = new Set<string>();
  // The wiki islands among them (the pool marks each): they render pages and receive no custody document.
  let wikiIslands: { has(peerId: string): boolean } = new Set<string>();
  let wikiReach: ReturnType<typeof wikiIslandReach> = () => undefined;
  // AN ISLAND HEARS OF WHAT IT OPENED, as on the node, and of what the vessel's store lacks (`islandHearsWhatItOpened`): nothing pushes a held document into a worker that never opened it.
  let asksFirst: AsksFirstFn = () => false;
  let   fedGate: FederationGate | null = null;
  /** The public boards and the admitted hearth canon alone (`hearthCrossingOf().clearShelf`): what the clear-name roster reads. */
  let   clearShelf: FederationGate | null = null;
  // THE SIBLINGS — peers this face's sibling channel PROVED (below, once the KEL is walked). A sibling holds
  // standing, never the house: it never shares freely, and only `siblingGate` (the ring's sibling path over the
  // public boards) decides what reaches it. Null denies every doc.
  let   siblings: SiblingNetworkAdapter | null = null;
  // leaf-fleet (Leaf-Finisher): what a carried seat grant verifies against, set once the face's pins read (none at the floor).
  let seatGround: () => SeatVerifyGround | null = () => null;
  let   siblingGate: FederationGate | null = null;
  // ONE SOCKET, ONE RING. The PersonaGroup identity ring composes ONTO `fedGate` itself (the assembly
  // below, once the daemon island boots), so the share verdict reads one gate and the ring has no second
  // socket to stand empty in.
  // The fleet's shadows as this leaf last read them. Null until the first read lands: a sibling then reads as
  // aside (fail closed), and no sibling channel stands that early.
  type FleetShadowsRead = { readonly root: string; readonly readings: ReadonlyMap<string, EdgeReading>; readonly rolled: ReadonlySet<string>; readonly frontier: WideningRead; readonly links: ReadonlyMap<string, readonly string[]> };
  let fleetShadows: FleetShadowsRead | null = null;
  // The leaf's fleet reading guards sibling sync. The daemon island reads its own board for gate asks.
  const bareKey = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
  // The worn face's fleet as the dyad door follows it, and each lit sibling's by its bare fleet root (F8: a sibling's edge
  // reads off its own fleet board, so the island's Binding Gate never reads it `aside` while another face stands worn).
  let wornFleet: BrowserFleetFollow | null = null;
  const siblingFleets = new Map<string, BrowserFleetFollow>();
  /** FOLLOW ONE FACE'S FLEET BOARD into this vessel's edge ledger (the face's own atom names the ledger). A board move turns the
   *  reading dark and sets off the read that lands next (`moved`, then `landed`); a read the move overtook lands nothing. */
  const followFleet = (f: {
    readonly rootDid: string; readonly vesselKey: string; readonly chain: () => readonly PersonaKelEvent[] | undefined;
    readonly moved?: () => void; readonly landed?: (ledger: DocHandle<LarDoc>, shadows: FleetShadowsRead) => void;
  }): { readonly shadows: () => FleetShadowsRead | null; readonly read: () => Promise<void> | null } => {
    const scope = bareKey(f.rootDid);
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
          f.moved?.();
          moves += 1;
          inFlight = readOnce();
          void inFlight.then(() => { try { repo.shareConfigChanged(); } catch { /* the repo may be closing */ } }, () => undefined);
        });
      }
      if (startedAt !== moves) return;                  // overtaken: the read the move set off lands instead
      const lineage = readFace(f.chain())?.lineage ?? null;
      const frontier: WideningRead = lineage ? readFleetFrontier({
        fleetRoot: scope, board: read.handle.doc(), lineage, seenRaises: fleetRaiseCids(read.counted.acts),
        pinned: readFrontierPins(read.ledger.doc(), scope)[FLEET_HAND] ?? null,
      }) : { status: "unknown", missing: [{ hand: FLEET_HAND, why: "no-frontier" }] };
      if (frontier.status === "known") await landFrontierPin(read.ledger, scope, FLEET_HAND, frontier.asOf[FLEET_HAND]!);
      const links = lineage ? fleetFrontierLinks({ fleetRoot: scope, board: read.handle.doc(), lineage }) : new Map<string, readonly string[]>();
      shadows = { root: f.rootDid, readings: read.readings, rolled: raisesSeenThrough(read.ledger.doc(), scope, f.vesselKey), frontier, links };
      f.landed?.(read.ledger, shadows);
    };
    inFlight = readOnce();
    return { shadows: () => shadows, read: () => inFlight };
  };
  const siblingAside = (peerId: string): boolean => {
    const key = siblings?.provenKeyOf(peerId as PeerId);
    if (!key) return false;                       // no sibling behind this id: the sibling lane never reads it
    if (!fleetShadows || fleetShadows.frontier.status !== "known") return true;   // widening waits on the fleet's signed frontier
    return fleetShadows.readings.get(deviceEdgeId(fleetShadows.root, key))?.stands === true;
  };
  // THE SEALED REST (sealed-store#/owed, R1 · R2), as the node composes its own: the worn face's wiki bags rest sealed
  // under each bag's content key through the holder in the daemon island (the door carries a body and a sealed value,
  // never a key); cleartext rests only in the disk projection and the live wiki in memory. A bag maps sealed only while
  // the face's Nexus session stands lifted. Every change books the vessel's own unlocked session while it stands (a
  // tab's own session record waits on the lift's third slice), a save no session booked waits `save-unbooked` in memory
  // until the next lift books it, and the lock flushes the Repo and the rest before the lift drops its signer.
  // The node's shape (`NodeSaveSession`): a booked session (its signer, anchor, subject and, for a lit sibling, its bare atom key)
  // with an id the sealed rest keys its waiting saves by.
  type BrowserSaveSession = BookedSession & { readonly id: string };
  const sealedCells: { face: () => string | null; bags: () => readonly string[]; catalog: () => LarDoc | undefined; mounted: (bagId: string) => string | null; session: BrowserSaveSession | null; hold: ((ask: string, verb: string, session: BrowserSaveSession) => () => void) | null } = {
    face: () => null, bags: () => [], catalog: () => undefined, mounted: () => null, session: null, hold: null,
  };
  // V3: a bag's document by every name it carries: the layer the mount resolved (a working slot's derived address, a
  // draft binding), then the catalog's entry.
  // Each slot document the daemon island's resolver named, by bag (`announceSlotDoc`).
  const slotDocsNamed = new Map<string, Set<string>>();
  // THE PER-DEVICE DAEMON DOCUMENTS the control document names (the daemon wiki's device slots, each face's daemon canon),
  // filed by the face that OWNS each through the one table the node files by (`deviceDaemonDocs`, isomorphic by intent): a
  // group's slot or a face's canon seals under that face's key while its lift stands and waits held otherwise; the floor's
  // slot seals beside the control document under the vessel's key. `litDevices` names the lit set: the browser's one face whose
  // lift stands (a set of one, the node's table read at its smallest), or none.
  let litDeviceGroup: string | null = null;
  let litDeviceRelation: string | null = null;
  /** B2b ~ EACH LIT SIBLING'S OWN SEAT, by PersonaGroup: its relation, its bare atom key, and the place session its light seated
   *  in the lift's one book (null where its place session stood not: its saves wait held, never under another face's key). */
  const siblingSeats = new Map<string, { readonly relation: string | null; readonly atomKey: string; readonly subject: string | null; readonly chain: SessionOwnChain | null; readonly session: BrowserSaveSession | null; readonly close: () => void }>();
  const bareAtom = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
  // THE LIT SET the device table reads: the worn face whose lift stands, then each lit sibling (the node's list, isomorphic).
  const litDevices = (): LitDeviceFaces => [
    ...(litDeviceGroup === null && litDeviceRelation === null ? [] : [{ group: litDeviceGroup, relation: litDeviceRelation, face: sealedCells.face() }]),
    ...[...siblingSeats].filter(([group]) => group !== litDeviceGroup).map(([group, f]) => ({ group, relation: f.relation, face: f.subject })),
  ];
  /** The session standing for one face subject: the worn face's, or the lit sibling's whose subject it names; null otherwise.
   *  FINDING (custody narrowing): the seal layer maps held homes alone (`face: null`, the vessel's key), so no face bag reaches
   *  this lookup today, the worn face's nor a sibling's; it keeps the node's `sessionOfFace` shape for the day a face bag seals.
   *  A sibling's session in the book answers the island's asks booked under it (its own chain), never a vessel save. */
  const sessionOfSubject = (subject: string | null): BrowserSaveSession | null => {
    if (subject === null || subject === sealedCells.face()) return sealedCells.session;
    for (const seat of siblingSeats.values()) if (seat.subject === subject) return seat.session;
    return null;
  };
  // THE SECRET HOME (placement over patterns): this vessel's own secret document maps sealed under its held key, with no
  // face and no session, from the moment an enrollment or an open names it (`browser-secret-home`). The device table and the
  // held homes file through one composition (`browserDeviceFiling`), the path a suite stands.
  const filing = browserDeviceFiling({ repo: () => repo, litDevices });
  const deviceDocs = filing.deviceDocs;
  const secretHomes = filing.secretHomes;
  /** The release of the catalog watch that moves the map (`watchCatalogNames`), re-seated with each face's mount. */
  let unwatchCatalogNames: () => void = () => {};
  const sealedMap = sealedBagMap({
    face: () => sealedCells.face(),
    bags: () => sealedCells.bags(),
    catalog: () => sealedCells.catalog(),
    docsOf: (bagId) => [...deviceDocs.docsOf(bagId, litDevices()), sealedCells.mounted(bagId), ...(slotDocsNamed.get(bagId) ?? []), documentIdOfUrl(tiddlerText(ownEntry(sealedCells.catalog()?.tiddlers, bagId)))],
  });
  // EACH CARRIED FACE'S SELVES RECORD (persona-selves-sealed#/design, the node's law): the faces the bootstrap names a plane
  // for (seated once the bootstrap stands, below). A record files under its own face while that face's lift stands, under
  // none otherwise, so it rides the fleet sync to this vessel and rests sealed, never clear, and the floor never reads it.
  let carriedSelves: () => readonly string[] = () => [];
  // THE SEAL LAYER NARROWS TO CUSTODY (the node's one law; Road A burned 2026-11-28): the secret home seals under
  // the vessel's held key, and nothing else seals.
  const sealedBagOf = (documentId: string): SealedBag | null => secretHomes.bagOf(documentId);
  // THE HOMES BY FATE (fate-storage, the node's one router): custody holds the held homes and each carried face's selves
  // record, replica what a bag, a device filing, the shelf or a local caller names, transit the rest in this tab's memory.
  const clearRoster = clearRosterOf({ names: (documentId) => sealedMap.names(documentId) || deviceDocs.has(documentId), shelf: () => clearShelf });
  const homeStores = [new StrictIndexedDBStorageAdapter(`${idbName}:custody`), new StrictIndexedDBStorageAdapter(`${idbName}:replica`)] as const;
  const vesselFate = fateStorage({
    homes: {
      custody: shoreStorage(homeStores[0]),
      replica: shoreStorage(homeStores[1]),
      transit: memoryStorage(),
    },
    fateOf: async (documentId) => secretHomes.has(documentId) || selvesRecordBagOf(documentId, carriedSelves(), litDevices()) !== null
      ? "custody" : (await clearRoster(documentId)) ? "replica" : null,
    sealsInCustody: (documentId) => secretHomes.has(documentId),
    onStranded: (documentId) => console.warn(`[homes] ${documentId.slice(0, 12)}… waits in transit and its fate now reads custody: its clear copy never moves raw into custody`),
  });
  const docStorePort = docStorePortCell(async (bagId) => {
    const documentId = sealedMap.docOf(bagId);
    const handle = documentId ? (repo.handles as Record<string, { isReady(): boolean; doc(): unknown } | undefined>)[documentId] : undefined;
    return handle?.isReady() ? automergeSave(handle.doc() as AutomergeDoc<unknown>) : null;
  }, {
    onSlot: (bagId, documentId, floor, lifted) => {
      // THE LIFT CARRIED A FLOOR WIKI'S CANON IN PLACE (the node's one order, Ruling 2): the document leaves the vessel's
      // class and files under the face's bag below, where `sealMapped` re-files its seal from the vessel's key to the face's.
      if (lifted && deviceDocs.release(documentId) !== null) { mapMoved(); reverdict(); }
      // A daemon device slot named before its first byte files by the group the control document names for it, never by
      // the face lit as it announces: it waits held (never clear, never under another face's key) until then.
      // A VEIL FLOOR'S WIKI SLOT (`floor`) files the same way (the node's one order): the vessel owns it, so it waits held and
      // then seals beside the control document under the vessel's key, never under a lit face's.
      if (bagId.startsWith(DAEMON_SLOT_PREFIX) || floor) {
        if (deviceDocs.announced(bagId, documentId)) { mapMoved(); reverdict(); }
        const session = sealedCells.session;
        if (session !== null) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
        return;
      }
      const named = slotDocsNamed.get(bagId) ?? new Set<string>();
      if (named.has(documentId)) return;
      named.add(documentId);
      slotDocsNamed.set(bagId, named);
      // THE ANNOUNCEMENT NAMES THE DOCUMENT FOR ITS BAG (the node's one order): it rests in replica.
      vesselFate.name(documentId);
      sealedRest.store.nameDocument(documentId, bagId);
      mapMoved();
      const session = sealedCells.session;
      if (session !== null) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
    },
    // THE ISLAND'S DOOR STANDS (`docstore:answering`), each time it stands (a re-stood door tells again): a hydration waiting
    // on it reads again, and every save of the standing session's face that waited in memory seals under it now; a rebook
    // seals idempotently. No clock re-asks.
    onReady: () => {
      mapMoved();
      const session = sealedCells.session;
      if (session === null) return;
      void sealedRest.rebook(session).catch(() => { /* each keeps waiting, never clear, for the next session */ });
      for (const named of slotDocsNamed.values()) for (const documentId of named) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
      for (const documentId of deviceDocs.ids()) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
    },
  });
  const docStoreDoor = vesselDocStoreDoor<BrowserSaveSession>(() => docStorePort.port(), {
    book: (ask, verb, session) => sealedCells.hold?.(ask, verb, session) ?? (() => {}),
    idPrefix: `docstore-${idbName}`,
    // EACH HAT ITS OWN HOLDER: a lit sibling's bag opens under its own atom key in the island; the worn face's under none.
    faceKeyOf: (subject) => { for (const seat of siblingSeats.values()) if (subject !== null && seat.subject === subject) return seat.atomKey; return undefined; },
  });
  const sealedRest = composeSealedRest<BrowserSaveSession>({
    inner: vesselFate,
    bagOf: sealedBagOf,
    sessionFace: () => sealedCells.face(),
    door: docStoreDoor,
    flushRepo: async () => { await repo.flush(); },
    // EACH HELD SAVE'S OWN SENTENCE (`heldFateLine`): where it rests while it waits, what a stop does to it, and its cure.
    onHeld: (held) => console.log(`[sealed-rest] ${heldFateLine(held)}`),
    // A restart's hydration: a sealed document the engine asks for ahead of the lift waits for its map, never strands;
    // the Repo's stand-down ends the wait by name.
    hydrates: true,
  });
  // THE MAP MOVED: a hydration waiting on custody reads again, and every transit document a name now reaches moves home.
  const mapMoved = (): void => {
    sealedRest.store.mapMoved();
    void vesselFate.moved().catch(() => { /* each waits in transit until its next naming */ });
  };
  // THE VEIL AT THE WIRE (residency-follows-the-contract#/faces-sit-flat): this boot's Repo holds the store id of the face
  // it wears and a peer id minted for this boot alone (the floor holds its own), and each leg that reaches a peer (the
  // relay, the sibling channel) presents the alias of its (face, Nexus). The face settles below, after an admit or a
  // founding has had its turn, and before any adapter that reaches a peer stands: the store id waits on it, and no
  // document's bytes do. A boot that ends before it settles never reads a store id: its teardown leaves the scope unsettled,
  // so no read reaches a store the teardown already closed, and the Repo it stood presented nothing.
  let wornFaceSettles!: (face: string | null) => void;
  const wire = wireIdentityOf({ store: sealedRest.store, face: new Promise<string | null>((settle) => { wornFaceSettles = settle; }) });
  const repo = openRepo({
    signer: null,
    storage: wire.storage,
    // One whole copy per document at rest (`compacting-storage`), as the node vessel keeps: a peer that delivers a document
    // while its load still runs leaves no spare copy behind.
    compaction: {},
    peerId: wire.peerId,
    // The verdict seats on announce AND access (the announce-only lie the node measured in
    // share-policy-is-access.test.ts); `browserShareConfig` composes it through mesh's one law.
    // The gate rides by READER: it arms at the spore crossing below, after this Repo stands.
    share: browserShareConfig(relayPeers, () => fedGate, {
      isSibling: (peerId) => Boolean(siblings?.provenKeyOf(peerId as PeerId)),
      gate: () => siblingGate,
      // THE DYAD'S SHADOW (kapae#/reach): a sibling whose device the fleet root set aside reaches nothing.
      aside: (peerId) => siblingAside(peerId),
    }, { has: (id) => vesselOnly.has(id) || secretHomes.has(id) }, { has: (peerId) => houseIslands.has(peerId), asksFirst: (peerId, documentId) => asksFirst(peerId, documentId) }, { has: (peerId) => wikiIslands.has(peerId), reach: (peerId, documentId) => wikiReach(peerId, documentId) }, { has: (id) => deviceDocs.floorWiki(id) }, hearthDaemonDocs),
  });
  // A SEALED BAG MOUNTS NO WRITABLE FALLBACK (`seatSealedRest`): every `waitHandle` over this Repo holds a sealed document
  // read-only over its own id until its keyed load opens it. This browser keeps no quarantine door: a load refused on
  // integrity evidence stays read-only, its bytes in place, and the line names it.
  seatSealedRest(repo, {
    restsSealed: (documentId) => sealedRest.restsSealed(documentId),
    refusalOf: (documentId) => sealedRest.store.refusalOf(documentId),
    nameDocument: (documentId, bagId) => { vesselFate.name(documentId); return sealedRest.store.nameDocument(documentId, bagId); },
    // THE ROSTER'S LOCAL HALF: every document a local caller of this Repo opens counts as named, and rests in replica.
    solicited: (documentId) => { vesselFate.name(documentId); return sealedRest.store.solicited(documentId); },
    onSettled: ({ documentId, status, reason }) => { if (status !== "mounted") console.warn(`[sealed-rest] ${documentId.slice(0, 12)}… stands ${status}, read-only: ${reason ?? ""}`); },
  });
  // THE COMPOSITION'S ACTOR DOOR, seated on its Repo as the node seats its own: a write that names a worn face lands under the actor the
  // wire identity derives, for this Repo's stores and for each island that asks.
  seatRepoWear(repo, wire);
  // THE SECRET HOME'S REST, bound to this Repo: an enrollment or an open maps the home before its first byte.
  bindSecretHomeRest(repo, secretHomes.rest((documentId) => sealedRest.restsSealed(documentId), () => {
    mapMoved();
    void sealedRest.store.reseal().catch(() => { /* each keeps waiting, never clear */ });
    reverdict();
  }, async () => {
    // The key stands where this browser's keystore stands open; a locked keystore answers false and held writes wait. A
    // keystore that names no secret home holds no face: that refusal rides out by name, so the standing reads `place-faceless`.
    try { await openBrowserSecretHome(idbName, repo); return true; } catch (e) { if (e instanceof SecretHomeUnavailable) throw e; return false; }
  }));
  // THE FLOOR'S REST KEY (the-veil-ladder#/the-base-model, in-house rulings 6 and 7): derived from this browser's own
  // `floor-rest` seed record and stood on this Repo's rest, so every floor document seals with no secret home and no face. The
  // record rests clear before the place tree binds and under the seal after; a sealed keystore with no unlock yet answers
  // `vessel-locked`, and the daemon island's open asks again once the boot's unlock stood.
  const standFloorKey = () => standBrowserFloorKey(idbName, repo);
  // THE DEVICE DAEMON DOCUMENTS the vessel's fixed-title state names, filed by their owners (answers whether any filing moved):
  // the map re-reads, and the lifted session seals what now maps to its face.
  const classDeviceDaemonDocs = (stateDoc: LarDoc | undefined): void => {
    if (!deviceDocs.readState(stateDoc)) return;
    mapMoved();
    reverdict();
    const session = sealedCells.session;
    if (session !== null) void sealedRest.rebook(session).catch(() => { /* each keeps waiting, never clear */ });
  };
  houseIslands = islandPeersOf(repo);
  wikiIslands = wikiIslandPeersOf(repo);
  // THE ISLANDS STAND ON THIS VESSEL'S ONE STORE (`rest-door`), as on the node; a document the vessel opened only to carry
  // between peers leaves once nobody needs the carry (`relay-release`).
  const restDoor = seatRestDoor(repo as never, wire.storage as never);
  asksFirst = islandHearsWhatItOpened(houseIslands, restDoor.ledger, repo as never);
  const relay = standRelay(repo as never, restDoor, { islands: houseIslands });
  held.stood.push({ what: "the relay", down: () => relay.stop() });
  // ONE REACH WITH THE NODE (`wikiIslandReach`): over the mounts this Repo marked and the names this vessel's books hold.
  wikiReach = wikiIslandReach({
    mountOf: (peerId) => wikiIslandPeersOf(repo).mountOf(peerId), proven: (peerId) => houseIslands.has(peerId),
    bagOf: vesselDocBags({ slotDocs: slotDocsNamed, catalog: () => sealedCells.catalog(), named: () => [[DAEMON_BAG_ID, sealedCells.mounted(DAEMON_BAG_ID)]] }),
  });
  // THE FLOOR'S REGISTRY rests in the place's daemon document (`device-daemon-docs` `readFloor`): each record files a floor
  // document under the floor's rest key and keeps it on this vessel, with no control document standing.
  const floorWatched = new Set<string>();
  const watchFloorRegistry = (daemon: DocHandle<LarDoc>): void => {
    if (floorWatched.has(daemon.documentId)) return;
    floorWatched.add(daemon.documentId);
    const refresh = () => {
      vesselOnly.refreshFloor(daemon.doc());
      if (!deviceDocs.readFloor(daemon.doc())) return;
      mapMoved();
      reverdict();
    };
    refresh();
    daemon.on("change", refresh);
  };
  // THE VESSEL'S FIXED-TITLE STATE (`vessel-state`): its secret home, opened from the keystore at each asking; the last one that
  // opened answers the synchronous reads (the floor pin's doors). Its first open watches it: the device documents its records name
  // file by their owners, and the vessel-only deny set reads them.
  let stateHome: DocHandle<LarDoc> | null = null;
  // THE PLACE'S FLOOR, PER RECIPE (`floor-pin`): the accepts rest in the place's daemon document (the floor record's), and each
  // recipe reads its slug -> realm -> Nexus off the ledger the fleet read keeps (the home charter where no realm names one).
  let floorLedger: DocHandle<LarDoc> | null = null;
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
    try { ledger = floorLedger?.doc(); } catch { ledger = undefined; }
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
      const refresh = () => { vesselOnly.refresh(handle.doc(), handle.url); classDeviceDaemonDocs(handle.doc()); };
      refresh();
      handle.on("change", refresh);
    }
    return handle;
  };
  held.stood.push({ what: "repo", down: () => { sealedRest.store.endHydration(); return repo.shutdown(); },
    // The Repo's flush waits on its stores' opens: one another connection blocks names that blocker.
    waitsOn: () => homeStores.map(idbOpenBlocked).filter((why): why is string => why !== null).join("; ") || null });
  // The first stand reads the keystore, so it runs once the Repo's stand-down stands recorded: a read that faults ends the
  // boot through its own teardown, never around it.
  let floorKeyGrant = await standFloorKey();
  // R2's booking, by the change's own writer (T4): a change this replica made books the vessel's unlocked session while
  // it stands, and a peer's change books its peer writer and rests as received under that session.
  // THE SESSION STANDING FOR ONE DOCUMENT (the node's `standingSaveSessionFor`): the one that wears its bag's face.
  sealedRest.watch(repo, (documentId) => {
    const bag = sealedBagOf(documentId);
    return bag === null || bag.held !== undefined ? sealedCells.session : sessionOfSubject(bag.face);
  });
  emit("repo-open");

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
  // A JOIN TAKES THE NEXT ORDINAL ON THE FACE INDEX, and carries no pet name of its own: a name a founding left there before it
  // died (`face-pet-name.ts`) clears first, so the joined face never reads as a face that never stood.
  if (admit) await clearNamesNoFaceTook(await makeBrowserPersonaPetnameStore(idbName), (await readFaceIndexEntries(idbName)).length);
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
  carriedSelves = () => (bootstrap?.personaPlanes ?? []).map((plane) => plane.personaGroupId);
  // AN ADMIT SUPERSEDES AN ANON BOOTSTRAP. A vessel MUST boot anon first — it needs a key before anyone
  // can admit that key — so the admit ALWAYS arrives at a vessel that already founded its own group. The
  // anon founding is not a competing state; it is the FLOOR the admit lifts the vessel from. Gating the
  // admit behind `!bootstrap` therefore ignores every admit that will ever arrive.
  // A face keeps its own atom and veil Archive. Admission may replace the bootstrap and writes the joined
  // face's Archive before the new bootstrap lands.
  if (!bootstrap) {
    // THE VEIL FLOOR (the-veil-ladder#/the-base-model: "every vessel stands anon at its floor … its own veiled-key, its own
    // local content, no group"). No admit and no record: the place stands on the vessel's own key and asks nobody. The
    // place's daemon document seeds, and the floor's rest key (stood above from the `floor-rest` seed, the pre-bind
    // window, `browser-custody`) seals what the floor writes. THE PLACE MINTS NO SECRET HOME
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
    if (opts.face && opts.face !== admit.personaGroupId) throw new Error(`face-not-worn: the session wears another face than the one this admit joins`);
    wearFaceOfVessel(idbName, admit.personaGroupId);
    const atomSeed = await standBrowserFaceAtomSeed(idbName, admit.personaGroupId);
    let a: Awaited<ReturnType<typeof runApplyAdmitPayload>>;
    try {
      // THE ARCHIVE B'S ISLAND RESTS, under the key B's atom derives: B's hive restores only from an Archive that belongs to
      // B's atom, so the card its summons presented keeps its prekeys; any other offers it nothing.
      const recordAtomArchive = await openBrowserCeremonyVeil(idbName, admit.personaGroupId, atomSeed);
      const keptAtomArchive = recordAtomArchive && await archiveIsOf(atomSeed, recordAtomArchive) ? recordAtomArchive : undefined;
      // THE SECRET HOME STANDS BEFORE THE ADMISSION'S FIRST SECRET WRITE, on this vessel's sealed rest.
      const secret = await standBrowserSecretHome(idbName, repo);
      // THE ADMIT OVERLAYS THE FLOOR: a place that already stands keeps its daemon document (the floor record's `daemonUrl`
      // stays byte-equal), and the face's pins land in that same island. Only a vessel with no floor yet founds one here.
      // A LATER FACE (the record already boots one) keeps its pins in a daemon document of its own, as every admit did before
      // the floor stood: whether two faces' pins can share one island stays unread, so nothing risks one face's pin under
      // another's title. Its overlay still lands beside the first, and the floor record stays as it stood.
      const firstOverlay = facedBootstrap(bootstrap) === null;
      const standing = firstOverlay ? await repo.find<LarDoc>(bootstrap.daemonUrl as AutomergeUrl) : null;
      if (standing) await standing.whenReady();
      const place = standing ? { daemonHandle: standing as unknown as Awaited<ReturnType<typeof foundThePlace>>["daemonHandle"] } : await foundThePlace({ repo });
      a = await runApplyAdmitPayload({
        repo,
        daemonHandle:       place.daemonHandle,
        secretHandle:       secret.handle,
        secretRest:         secret.rest,
        atomSeed,
        vesselDisplayName:  displayName ?? "Browser Operator",
        payload:              admit,
        // The ISLAND this leaf crosses into keys the KEL board — an admitted leaf seeds its inception onto the
        // board its HEARTH stands, never onto one only it resolves (a leaf alone on a board reads as agreement).
        nexusPubkey,
        ...(keptAtomArchive ? { archiveBytes: keptAtomArchive } : {}),
      });
    } finally { atomSeed.fill(0); }
    // The face Archive rests in its island's custody before the bootstrap that names this admit.
    await landBrowserCeremonyVeil(idbName, admit.personaGroupId, a.archive);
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
          await floorDaemon.whenReady();
          made = { daemonUrl: floorDaemon.url as string, secretUrl: secret.handle.url as string, ...await foundTheFace({
            repo,
            daemonHandle: floorDaemon as unknown as Parameters<typeof foundTheFace>[0]["daemonHandle"],
            secretHandle: secret.handle,
            secretRest:   secret.rest,
            placeVerifyingKey: vesselIdentity.verifyingKey,
            vesselDisplayName:  displayName ?? "Browser Operator",
            // The persona-root SIGNS (signerDid == the root DID, DISTINCT from deviceDid). The self-signed anon
            // The root signer stays distinct from the place KEL seed.
            binding: { mode: "self-stood", signerSeed, recoveryVerifyingKey: card.recovery.verifyingKey },
            hearthTrueName: "",          // hearth-agnostic: an anon is not yet bound to a place; it binds on upgrade
            // The island this leaf stands in keys the KEL board. A FOUNDING leaf dials no anchor, so this resolves to
            // its own key — a private nexus of one, the same value by a different derivation.
            nexusPubkey,
            // The founding mints the face's ward key under a ward of its own, over the route this founding's root rides, and signs its
            // pop inside that ward act; a founding that runs again signs the pop inside a fresh ward act under the same route.
            vesselTag: browserVesselFaceTagDoor(idbName, { route: async () => wardRoute }, founder),
          }) };
        } finally { signerSeed.fill(0); }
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
    // THE FACE ARCHIVE RESTS BEFORE ITS BOOTSTRAP. The ceremony's provider left with the act; the key
    // agreement state of what it created lives in these bytes. A founding that stops before its
    // bootstrap runs again and replaces the record.
    await landBrowserCeremonyVeil(idbName, f.personaGroupId, f.veilArchive);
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
  if (opts.face && opts.face !== social.personaGroupId) throw new Error("face-not-worn: the session wears another face than the one this vessel's store names");
  // The veil floor wears no face: nothing to name on this thread until an admit overlays one.
  if (social.personaGroupId) wearFaceOfVessel(idbName, social.personaGroupId);
  // THE WIRE SCOPE SETTLES HERE, on the face this boot presents at its relay and to its siblings (the floor where none).
  wornFaceSettles(social.personaGroupId ?? null);
  // The scope's id reads (or mints) HERE, inside the boot: a boot that ends on a later line never leaves that read in
  // flight over a store its teardown closes.
  await wire.storeId();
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
  // LarWSClientAdapter and add it to the Repo: the browser dials the node's gate, runs the gate's
  // Noise exchange on the socket, and — on a passing verdict — syncs shared docs (the second spore).
  // FLOW ⊥ AUTHORITY: this is pure authority+sync; the nalu servo / ea-backpressure is not composed here.
  // THE SEALED CROSSING. The dial knocks only under the full sovereign pin the joined face's fleet join carried (filed
  // above for the relay's hearth), presents that face under its own face-scoped key, and reads the gate's verdict under
  // the pin's signing key. A device with no face joined dials no sovereign gate: it stands at the floor and reads what
  // the floor offers (`readFloor`). A hearth resting at its floor stands no sovereign gate, so its dial meets silence
  // and re-dials until a person unlocks it.
  let relayAdapter: LarWSClientAdapter | null = null;
  // THE WALKER ROUTE IS SHUT BY NAME (`walker-route-shut`): the sealed adapter presents a face, not a walk, so the walk
  // is neither presented nor kept here, and `carryAtHearth` / `fetchFromHearth` answer null. The record the walk
  // store holds is read and never spent.
  if (relayUrl && faceJoined && (relayHeld === null || facePresentation === null || !social.contactCard)) {
    const why = relayHeld === null ? "no sovereign gate pin is held for this hearth (pin-absent)"
      : !social.contactCard ? "no social contact card is available for the pinned relay crossing"
      : `the joined face presents nothing here (${presentationRefusal ?? "presentation-absent"})`;
    console.warn(`[lararium-browser] the relay dial is idle: ${why}`);
  }
  if (relayUrl && social.contactCard && relayHeld !== null && facePresentation !== null && sovereignNexus !== null) {
    // THE LEG'S SEAT (`seatDialLeg`, the door the node's client dial calls too): the dialed hearth reads the alias of the
    // worn face at the Nexus this relay names, and its own store id rests here under that pair's scope. The face settled
    // above, so the seat names it outright; every listener and wrapper below stands on the seated adapter.
    const adapter = seatDialLeg(wire, new LarWSClientAdapter({
      url: relayUrl, pins: gatePins, hearth: hearthNameOf(relayUrl), nexus: sovereignNexus,
      presentation: facePresentation, audience: DAEMON_BAG_ID,
    }), { face: social.personaGroupId ?? null, nexus: sovereignNexus });
    observeRelayConnection(connectionState, adapter);
    relayAdapter = adapter;
    const online = () => adapter.represent(adapter.presentation);
    globalThis.addEventListener?.("online", online);
    held.stood.push({ what: "relay online edge", down: () => globalThis.removeEventListener?.("online", online) });
    held.stood.push({ what: "relay adapter", down: () => adapter.disconnect() });
    // Tag the relay ring: every peer reached through this adapter enters `relayPeers`, so the
    // sharePolicy gates them while the in-process island peers keep sharing freely. Listeners
    // attach BEFORE addNetworkAdapter so a peer is classified before any doc is announced to it.
    adapter.on("peer-candidate",    ({ peerId }: { peerId: PeerId }) => { relayPeers.add(peerId); });
    adapter.on("peer-disconnected", ({ peerId }: { peerId: PeerId }) => { relayPeers.delete(peerId); });
    // Arm the deny-by-default gate for the pinned crossing: the Nexus's deterministic crossroads doc and WHO board are
    // the public surface, widened at the face's own hearth by exactly the canon its admit names (`hearthCrossingOf`).
    fedGate = crossing.gate;
    // THE CLEAR SHELF never widens with the face's planes or the hearth's daemon working document (`hearthCrossingOf`).
    clearShelf = crossing.clearShelf;
    // CANON CROSSES HEARTH TO LEAF ALONE. The gate above decides which documents this leaf FETCHES from its
    // hearth; it says nothing about which way a change travels. The leg reads every sync message this Repo
    // sends toward the hearth and keeps back any that carries a change to a canon document the admit named.
    const canonIds = hearthCanonDocIds(hearthCanon);
    // THE PROTOTYPE-KEY SHORE rides every leg: a sync message carrying a `__proto__` key never reaches the Repo.
    repo.networkSubsystem.addNetworkAdapter(shoreInbound(
      canonIds.size > 0 ? new GatedSyncLeg(adapter, oneWayDocumentsGate({ receiveOnly: canonIds })) : adapter,
    ));
  }

  // ── Catalog ────────────────────────────────────────────────────────────────
  const blankCatalog = (): DocHandle<LarDoc> => {
    const h = repo.create<LarDoc>(emptyLarDoc());
    nameInCatalog(h, CATALOG_DOC_URI, h.url, {}, "browser-boot");
    return h;
  };
  let catalogHandle: DocHandle<LarDoc>;
  if (bootKeys.catalogUrl) {
    // A catalog stands founded + persisted — a load failure is DATA-AMNESIA, surfaced LOUD
    // (never a silent blank re-founding). See loadFoundedCatalogOrWarn.
    catalogHandle = await loadFoundedCatalogOrWarn<LarDoc>(repo, bootKeys.catalogUrl, blankCatalog);
  } else {
    catalogHandle = blankCatalog();
    bootKeyWrites.catalogUrl = catalogHandle.url;
  }
  emit("catalog-ready");

  // The uniform pin-selector's ONE live pointer (BA·HA braid): which VM surface owns the singleton #projection
  // sink right now. Defaults to the pinned wiki at boot; setActiveSurface flips it live (a pure gate flip, no
  // reboot). Pin ⊥ active — the frame gate admits only this surface's frames, keyed on the transport id.
  let activeSurfaceId = "";

  // ── Residency MECHANISM (parity with node — a tab has finite memory too) ────
  let vmManager!: BrowserVesselIslandPool;   // set in makePool
  let portFaceId: string | null = null;
  /** What each page's port may do here; the pool asks it at every open, and a wake asks it before it warms a wiki. */
  const portPolicy: PortPolicy = opts.portPolicy ?? ((binding, islandKey) => pagePortGrant({ binding, islandKey, faceId: portFaceId, daemonKey: DAEMON_SURFACE_ID }));
  /** A daemon island mid-restart takes no port message: its pages hear it leave, and wake again. */
  const daemonPort = (act: () => PortPlacement): PortPlacement => {
    try { return act(); } catch (err) { if (err instanceof DaemonRestarting) return { ok: false, reason: err.code }; throw err; }
  };
  let promoteHandlers: ReturnType<typeof promoteMainVerbs> | null = null;
  /** The worn face's answer door (`ward-answer`): this browser answers a ward ask through its own ward (seat-harness#/the-hand-store-slices). */
  let wardAnswerHandler: ((args: Record<string, unknown>) => Promise<Record<string, unknown>>) | null = null;
  let pushPromoteSnapshot: (() => Promise<void>) | null = null;
  let promoteWiringRef: ReturnType<typeof promoteWiring> | null = null;
  /** Wikis that booted before the face's approvals could read (the herm wakes ahead of every face); the watch reads them again. */
  const bootedEarly = new Set<string>();
  const promotedFor = (wiki: string): Promise<readonly string[]> => {
    if (promoteWiringRef) return promoteWiringRef.boot.promotedFor(wiki);
    bootedEarly.add(wiki);
    return Promise.resolve([]);
  };
  const restartWikiIsland = async (wiki: string) => {
    if (wiki === "daemon") {
      await daemonHolder.restart(KAPAE_EMERGENCY_REASON);
    } else {
      // The daemon's own engine of the wiki closes beside the mount; a restarting island holds none.
      try { daemon.placeVerb({ verb: "wiki-engine-drop", args: { wiki }, requestedBy: "promote", origin: "channel" }); } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; }
      await vmManager.unmountWiki(wiki, "island-reloading");
      const refused = activationRefusal(await wikiActivation.ensureActive(wiki));
      if (refused !== null) throw new Error(`reload ${wiki}: the wiki did not come back: ${refused}`);
    }
  };
  let wikiActivation!: WikiActivationCap & { readonly hats: HatIslands };     // set in makePool — activation-on-reference cap (minimal grant)
  let daemonHolder!: DaemonVmHolder;
  let daemon!:     DaemonVmCore;      // set in openDaemon
  let standDaemon: () => void = () => {};
  const daemonStood = new Promise<void>((resolve) => { standDaemon = resolve; });   // the pool stands first; the daemon joins it here
  /** The booted face's atom key, public: the provider door drops that face's provider by it. */
  let bootedAtomKey: string | null = null;
  /** The lit set (B2a, `browser-face-lives`), seated once the daemon island stands under a worn face. */
  let faceLivesNow: BrowserFaceLives | null = null;
  let wikiSense!:  WikiSenseSupervisor;   // set in wireVerbs (post-daemon)
  let slotActiveWikiId = "";
  let wikiAwaitsFace: FloorWikiRefusal | null = null;   // captured in wikiSlot
  // R4 — the publication board this vessel materializes ONCE, read by every later per-island
  // plugin-offering resolution (the daemon VM's own recipe, and the pool's resolver). Mirrors
  // node's `publicationHandle`.
  let publicationHandle: DocHandle<LarDoc> | undefined;
  /** ONE WIKI, ONE PLUGIN SET: the daemon island's open, every pool mount and every engine the daemon composes for a wiki ask
   *  this resolver with that wiki's own recipe. Set in openDaemon, ahead of every asker. */
  let recipePlugins!: RecipePlugins;

  // Push the live switcher state INTO the daemon widget (main → local, reactive — never
  // a poll): the switcher-state worker verb writes $:/temp/lares/switcher (volatile, local)
  // so the daemon's projected list re-renders. Called on every activation change and on
  // summon. Fire-and-forget — a lost push self-heals on the next change or summon.
  /** Every wiki this vessel names, awake or cold: the catalog's own, then the floor's. */
  const wikisNamed = (): string[] => [...new Set([DAEMON_SURFACE_ID,
    ...recipeSlugsOf(catalogHandle?.doc()?.tiddlers, "catalog"), ...recipeSlugsOf(floorAtBoot?.doc()?.tiddlers, "floor")])];
  /** Point the projection gate at one surface. Its frames dropped at the gate until now, so it paints whole under a fresh epoch. */
  const showSurface = (surfaceId: string): void => {
    const moved = surfaceId !== activeSurfaceId;
    activeSurfaceId = surfaceId;
    if (moved) returnLeg.resend(surfaceId);
  };
  /** Wake a wiki and show it: null once it shows, else why it stays shut, said beside the switcher's list too, whether the wake refuses or throws. */
  const openWiki = async (slug: string): Promise<string | null> => {
    const refused = !wikiActivation ? "this vessel opens no wikis yet"
      : await wikiActivation.ensureActive(slug).then(activationRefusal, (err: unknown) => err instanceof Error ? err.message : String(err));
    if (refused === null) showSurface(slug);
    else console.warn(`[wiki-switch] ${slug} stays shut: ${refused}`);
    pushSwitcherState(refused === null ? "" : `${slug} did not open: ${refused}`);
    return refused;
  };
  const pushSwitcherState = (refused = ""): void => {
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
    void daemon.placeVerb({ origin: "channel",
      verb: "switcher-state",
      args: {
        wikis:         [...new Set([...wikisNamed(), ...active])].join(" "),
        active:        active.join(" "),
        held:          [...wikiActivation.held(BROWSER_WIKI_HOLDER)].join(" "),
        surface:       activeSurfaceId,
        refused,
        recipeSlug,
        recipe:        recipe.join(" "),
        availableBags: availableBags.slice(0, 8).join(" "),
      },
      requestedBy: "switcher",
    });
  };
  // Push the live PERSONA multitude INTO the daemon persona surface (main → local, reactive):
  // main HOLDS the IDB persona vault, so it reads the multitude-view here + writes it through the
  // `persona-state` worker verb onto the volatile $:/temp/lares/personas. PRIVATE-all: the view is
  // built with NO public-handle view, so every persona reads private-only — no glamour federates
  // off this push. Fired after a mint/wear + on daemon summon. Fire-and-forget (a lost push self-
  // heals on the next mint/wear or summon), mirroring pushSwitcherState.
  const pushPersonaState = async (refused = ""): Promise<void> => {
    if (!daemon) return;
    const vault    = await makeBrowserIdbPersonaVault(idbName);
    const petnames = await makeBrowserPersonaPetnameStore(idbName);
    const view     = await personaMultitudeView(vault, petnames);   // no publicView → private-only
    const active   = await loadBrowserActivePersona(idbName);
    const custody  = await readBrowserCustody(idbName);
    void daemon.placeVerb({ origin: "channel",
      verb:        "persona-state",
      args:        { ...personaPanelStateArgs(view, active), others: (await readBrowserVesselFaces(idbName)).filter((face) => face !== social.personaGroupId).join(" "), custody: custody.reading, custodyClears: CLEAR_CUSTODY_CLEARS, refused },
      requestedBy: "persona",
    });
  };
  // The default circle the daemon follow panel paints — the primary system circle seedCirclesDoc plants.
  const CIRCLE_PANEL_DEFAULT = "following";
  // RENDER the daemon follow surface FROM the sovereign circles doc (the follow-graph's SOURCE OF TRUTH). The
  // daemon WORKER holds the circles doc by access, so `circle-list` reads the membership there and writes the volatile
  // $:/temp/lares/circles itself — main only TRIGGERS. The circles doc is PRIVATE + fleet-synced same-operator (a follow
  // shows on ALL the operator's own devices) and NEVER federates. Petname/glamour ride blank until the handle-
  // book co-moves onto the circles doc (the open fork). Fired on a follow/unfollow + daemon summon; fire-and-forget.
  const pushCircleState = (circleId = CIRCLE_PANEL_DEFAULT): void => {
    if (!daemon) return;
    void daemon.placeVerb({ origin: "channel", verb: "circle-list", args: { circle: circleId }, requestedBy: "circle" });
  };
  // The ONE residency collector + pool-wiring, composed through the SHARED factory (both vessels
  // call it). Browser advertises the MINIMAL grant (a small live-wiki set + one held wiki
  // besides the daemon bag) and supplies its vessel-specific hooks: it stays SILENT on a cool (node
  // narrates the cool) and holds NO durable mailbox, so an undeliverable alert WARNS + drops
  // best-effort (node parks it durably). getPool reads vmManager lazily (the forward-ref pattern).
  const residencyWiring: VesselResidency = makeVesselResidency(
    () => vmManager,
    { wikiActivationCap: BROWSER_WIKI_ACTIVATION_CAP, wikiHoldBudget: BROWSER_WIKI_HOLD_BUDGET },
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
      waitHandle: <T>(url: AutomergeUrl, bagId: string) => waitHandle<T>(repo, url, bagId),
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
          seatHearthCanon(catalogHandle, hearthCanon);
          const named = Object.keys(hearthCanon);
          console.log(named.length > 0
            ? `[lararium-browser] hearth canon named by the admit — this leaf mounts ${named.join(", ")}`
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
        mintLocalHandle: (docUrl, bagId) => waitHandle<LarDoc>(repo, docUrl, bagId),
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
      activeSurfaceId  = facedBootstrap(social) !== null ? DAEMON_SURFACE_ID : slug;
      const facets = recipeHostFacets(slugFromUri(slug));
      return {
        activeWikiId: slug, wikiSlug: facets.wikiSlug,
        wikiKey: facets.wikiKey, wikiBagId: facets.wikiBagId,
        draftBagId: facets.draftBagId, workingBagId: facets.workingBagId,
      };
    },

    openDaemon: async ({ assembly, slot }) => {
      if (!daemonWorkerUrl) throw new Error("[openBrowserVessel] daemonWorkerUrl REQUIRED (genesis present → sovereign daemon island)");
      // Register the per-Nexus crossroads (public oracle plane) in this vessel's catalog so the daemon recipe resolves
      // it. Isomorphic: node + browser share registerCrossroadsPointer, and the daemon core splices
      // the crossroads bag into the recipe + registerBags for either vessel — only the nexus key differs (here the
      // relay's gate key, so a human's two vessels register the SAME crossroads doc).
      if (relayGated) await registerCrossroadsPointer(repo, assembly.catalogHandle, nexusPubkey);
      // THE CATALOG PLANE REGISTERS, as the node's boot registers it: a face's five planes ride the bootstrap, and every verb
      // and gate that reads a persona plane (the face bag ledger, the join's crash-replay record, the grant record) resolves
      // it from the catalog registry. Idempotent: the url the seed already names re-writes identically.
      const registerInCatalog = (bagId: string, url: string | null | undefined): void => {
        if (url) nameInCatalog(assembly.catalogHandle, bagId, url, { kind: "registry" }, "vessel-boot");
      };
      // The planes register AFTER the face proof below, and only the ones a proof vouched for.
      // The worker boots on the WORN persona's binding. The face atom seeds its Keyhive Individual;
      // the place KEL seed never derives the persona-root. `signerDid` +
      // `deviceEdge` carry the WORN PersonaGroup root's founder-signed binding (the Binding Gate pins
      // that root). The selector chooses WHICH face, and `readFaceMount` reads that face's OWN mount entry from
      // its anchors — every face, the founding face among them — over the PersonaVault both vessel classes
      // implement, so the node and browser boots cannot drift on the answer.
      // THE VEIL FLOOR BOOTS NO FACE (the-veil-ladder#/the-base-model): a boot record that names no PersonaGroup proves no face,
      // reads no atom, anchor or KEL, and stands none of the face's wiring (kahua, promote, ward). Everything a face proves
      // lives in `faced`; the floor reads null there, and the island boots on the vessel's own key alone (the node's floor shape).
      const bootFace = facedBootstrap(social);
      const faced = bootFace === null ? null : await (async (social: FacedBootstrap) => {
        const wornMount = await readFaceMount(
          await makeBrowserIdbPersonaVault(idbName),
          (why) => console.warn(`[lararium-browser] ${why}`),
          { refuse: "throw" },   // a face whose mount entry stands torn refuses; it never comes up as another face
        );
        if (wornMount && wornMount.handleIndex !== 0) {
          console.log(`[lararium-browser] worn h${wornMount.handleIndex} — the face lights from its OWN mount entry`);
        }
        // THE WORN FACE'S ATOM: the random seed in this face's own custody record. A face whose record is absent refuses by
        // name, and an atom the device edge does not name refuses too: this browser never signs a face act with
        // another key.
        const wornGroup = wornMount?.personaGroupId ?? social.personaGroupId;
        const wornEdge = wornMount?.deviceEdge ?? social.deviceEdge;
        const wornAtomSeed = await requireBrowserFaceAtomSeed(idbName, wornGroup);
        const wornAtom = faceAtomKeyFromSeed(wornAtomSeed, wornGroup);
        bootedAtomKey = wornAtom.key;
        if (wornEdge && wornAtom.key !== wornEdge.deviceVerifyingKey) {
          wornAtomSeed.fill(0);
          throw new Error("this face's atom differs from its device edge; re-found or re-admit it");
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
        const placeKel = await loadBrowserPlaceKel(idbName).catch(() => null);
        const faceAnchor = await requireBrowserFaceAnchor(idbName, wornGroup);
        const personaKelPrefix = wornMount?.personaKelPrefix ?? social.personaKelPrefix;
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
        let provenWornPlaneUrl: string | null = null;
        // THE FACE'S KAHUA STAGE, adopted off the same verified projection (`adoptKahuaPlane`): the daemon island mounts
        // `bags/kahua` from this grant alone, and the catalog record rides as a hint that refuses by name when it disagrees.
        let provenKahuaUrl: string | null = null;
        let provenPromoteUrl: string | null = null;
        let provenHearthWorkingUrl: string | null = null;
        const provenPlanes = new Map<string, string>();
        let wornFaceProjection: Parameters<typeof provenPlaneUrls>[0] | null = null;
        let wornRelation: string | null = null;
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
            chain: personaKelChain, group: wornGroup, anchor: faceAnchor, deviceKey: wornAtom.key, ...(wornEdge ? { edge: wornEdge } : {}),
            planes: { persona: wornPlaneUrl, intents: wornIntentsUrl, ...(foundingFace ? { identities: social.identitiesUrl, circles: social.circlesUrl } : {}) },   // the face's shared documents; sessions stay per vessel
          });
          if (!proof.ok) throw new Error(`[lararium-browser] Face proof: ${proof.refusal.why}${"plane" in proof.refusal ? ` ${proof.refusal.plane}` : ""}; re-found or re-admit the face`);
          wornRelation = faceRelationOf(proof.projection);
          if (wornRelation) daemonCanon = await standFaceDaemonCanon({ repo, state: await readStateDoc(), faceRelation: wornRelation,
            beforeFirstByte: (bagId, documentId) => { if (deviceDocs.canonMinted(bagId, documentId, wornRelation!)) reverdict(); mapMoved(); } });
          const kahua = adoptKahuaPlane(proof.projection, wornGroup, kahuaCatalogEntry(assembly.catalogHandle.doc()));
          if (kahua.staleEntry) console.warn(`[lararium-browser] kahua stage: the catalog record names ${kahua.staleEntry}, a stale hint (the face pins ${"mount" in kahua ? kahua.mount : "none"}); the pin decides`);
          provenKahuaUrl = adoptedKahuaUrl(kahua);
          provenPromoteUrl = adoptedPromoteUrl(adoptPromotePlane(proof.projection, wornGroup));
          // THE VERIFIED HEAD PINS THE ANCHOR'S LOG FRONTIER: a later boot that reads an older valid log names `frontier-falls`.
          // The LEASE rises with it, from a VERIFIED observation alone (a signed advance by the KEL's current roster), so a later
          // missing or replayed older slot never lowers the epoch this device already accepted.
          const head = proof.projection.head;
          const leasePrefix = leaseEpochPrefix(wornGroup);
          const leaseDoc = secretHome?.handle.doc();
          const leaseSlots = Object.entries(leaseDoc?.tiddlers ?? {}).filter(([title]) => title.startsWith(leasePrefix)).map(([, rec]) => tiddlerText(rec));
          const observedLease = readFace(personaKelChain)?.observedLease(wornGroup, leaseSlots) ?? 0;
          const pinned = raiseFaceFrontier(faceAnchor, { leaseEpoch: observedLease, ...(head ? { actSeq: head.seq, actCid: head.cid } : {}) });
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
          portFaceId = wornGroup;
          wornFaceProjection = proof.projection;
          // THE WORN FACE'S PLANES CROSS AT ITS OWN HEARTH as its signed log names them, and only now: no plane url read off the
          // unsealed bootstrap crossed before this proof. The repo asks the hearth again for what the gate now opens.
          // The face's kahua stage crosses with them where its signed log pins the face's derived stage.
          const planesOpened = crossing.openFacePlanes(provenCrossingPlanes(proof.projection, {
            persona: wornPlaneUrl, intents: wornIntentsUrl, kahua: provenKahuaUrl, promote: provenPromoteUrl,
            ...(foundingFace ? { identities: social.identitiesUrl, circles: social.circlesUrl, sessions: social.sessionsUrl } : {}),
          }));
          // THE HEARTH'S DAEMON WORKING DOCUMENT CROSSES WITH THEM (road line `L4f`), where the face's signed log names one for this
          // device and this crossing reaches the vessel's own hearth: the gate opens it, the share verdict lets that one
          // vessel-only document reach the relay, and the daemon island mounts it as the daemon wiki's working slot (the grant
          // below). A guest page, a face founded here and a log that names none open nothing and keep the device's own slot.
          const hearthDaemonUrl = provenHearthDaemon(proof.projection, wornAtom.key);
          const hearthDaemonId = crossing.openHearthDaemon(hearthDaemonUrl);
          if (hearthDaemonId && hearthDaemonUrl) { hearthDaemonDocs.add(hearthDaemonId); provenHearthWorkingUrl = hearthDaemonUrl; }
          if (planesOpened || hearthDaemonId) { try { repo.shareConfigChanged(); } catch { /* the repo may be closing */ } }
          provenWornPlaneUrl = wornPlaneUrl;
          provenPlanes.set(wornGroup, wornPlaneUrl);
          for (const plane of social.personaPlanes) {
            if (plane.personaGroupId === wornGroup) continue;
            const other = await loadBrowserFaceAnchor(idbName, plane.personaGroupId);
            if (!other) continue;
            const chain = personaKelChainForPrefix(kelBoard.doc(), other.personaKelPrefix);
            if (!chain || chain.length === 0) continue;
            const otherDoc = heldDocOf(repo, plane.url);
            const otherIntentsBag = personaSiblingBagIds(personaBagIdFor(plane.personaGroupId))!.intents;
            const otherIntentsUrl = tiddlerText(ownEntry(assembly.catalogHandle.doc()?.tiddlers, otherIntentsBag));
            if (!otherIntentsUrl) continue;
            if (proveFaceFromLog({
              records: faceRecordsOf([otherDoc, secretHome?.handle.doc()], plane.personaGroupId),
              chain, group: plane.personaGroupId, anchor: other, planes: { persona: plane.url, intents: otherIntentsUrl },
            }).ok) provenPlanes.set(plane.personaGroupId, plane.url);
          }
          for (const plane of social.personaPlanes) {
            if (provenPlanes.get(plane.personaGroupId) === plane.url) registerInCatalog(personaBagIdFor(plane.personaGroupId), plane.url);
          }
          if (!foundingFace) registerInCatalog(wornIntentsBag, wornIntentsUrl);
          const wornFace = foundingFace && social.personaBagId ? personaSiblingBagIds(social.personaBagId) : null;
          if (wornFace) {
            // The bootstrap rests unsealed in this origin's IndexedDB, so a url read from it proves nothing alone: each sibling
            // registers only as the face's signed log names it, the one rule the node composer holds too.
            const named = wornFaceProjection ? provenPlaneUrls(wornFaceProjection, { circles: social.circlesUrl ?? null, identities: social.identitiesUrl ?? null, sessions: social.sessionsUrl ?? null, intents: social.intentsUrl ?? null }) : null;
            if (named) for (const key of ["circles", "identities", "sessions", "intents"] as const) { const url = named[key]; if (url) registerInCatalog(wornFace[key], url); }
          }
          // THE KAHUA STAGE ADOPTS FROM THE PROVEN PROJECTION (node parity): a joined browser of the face stands the derived doc and
          // its catalog record names it for the daemon wiki's recipe; the layer trusts the fold, never the record.
          provenKahuaUrl = await adoptKahuaStage({ repo, group: wornGroup, projection: proof.projection, register: registerInCatalog });
          provenPromoteUrl = await adoptPromoteBoard({ repo, group: wornGroup, projection: proof.projection });
          const promoteFace = liveKahuaFace({ group: wornGroup, prefix: personaKelPrefix, bootChain: personaKelChain, anchor: faceAnchor, board: repo.find(personaKelBoardDocUrl(nexusPubkey)) });
          const devices = new Set(proof.projection.devices);
          // THE PORT FOLDS THE WORN FACE AT EACH ACT (node parity: the node loads its face per act): the persona plane and the admit
          // bundle as they stand now, under the KEL as it stands now, so a second device admitted since boot holds the lower.
          const liveKelChain = () => personaKelChainForPrefix(kelBoard.doc(), personaKelPrefix);
          const browserCosignPortOf = async () => {
            const intents = await repo.find<LarDoc>(wornIntentsUrl as AutomergeUrl);
            return browserWardCosignPort({ group: wornGroup, atom: wornAtom, plane: intents, flush: () => repo.flush(),
              fold: browserFaceFold({ records: () => faceRecordsOf([heldDocOf(repo, wornPlaneUrl), secretHome?.handle.doc()], wornGroup),
                chain: liveKelChain, group: wornGroup, anchor: pinned, deviceKey: wornAtom.key, ...(wornEdge ? { edge: wornEdge } : {}),
                planes: { persona: wornPlaneUrl, intents: wornIntentsUrl } }),
              lineage: () => { const lineage = readFace(liveKelChain())?.lineage; if (!lineage) throw new Error("[lararium-browser] the worn face's KEL folds no lineage"); return lineage; },
              fleet: () => fleetShadows });
          };
          promoteWiringRef = provenPromoteUrl ? promoteWiring({
            repo, group: wornGroup, boardUrl: provenPromoteUrl, stageUrl: provenKahuaUrl,
            foldFace: () => { const f = promoteFace.read(); return { group: wornGroup, grant: f ? f.grant : () => false }; },
            // THE BOARD READS UNDER THE CO-SIGN WITNESS: on a face of two devices, a lower stands only beside its spent co-sign; a fold
            // that does not prove stands no lower, so the brake holds (seat-harness#/the-hand-store-slices).
            boardFace: async () => {
              const f = promoteFace.read();
              let ward = WARD_WITNESS_CLOSED;
              try { ward = cosignPortWitness(await browserCosignPortOf()); } catch { /* the brake holds */ }
              return { group: wornGroup, grant: f ? f.grant : () => false, device: (k) => devices.has(k), ward };
            },
            stores: browserPromoteStores(idbName, wornGroup), cas: browserPromoteCas(),
            // THE OWNER (road L23): this device's atom binds its ledger into each ward signature and signs the drops boot lands.
            atom: wornAtom, epoch: () => readFace(personaKelChain)?.lineage.at(-1)?.epoch ?? 0,
            wikiItems: promoteWikiItems({ repo, catalog: () => assembly.catalogHandle.doc(), place: async () => (await placeDaemonDoc())?.doc() }), restart: restartWikiIsland,
            onArrive: async () => { await pushPromoteSnapshot?.(); },
            onFault: (reason) => console.warn(`[promote] ${reason}`),
            onReport: (wiki, r) => { if (r.orphans.length || r.updateWaits.length || r.voided.length) console.warn(`[promote] ${wiki}: orphans=${r.orphans.join(",")} updateWaits=${r.updateWaits.join(",")} voided=${r.voided.map(v => v.digest).join(",")}`); },
            onRestartFailed: (wiki, error) => { console.warn(`[promote] restart of ${wiki} failed: ${error instanceof Error ? error.message : String(error)}`); void pushPromoteSnapshot?.().catch(console.warn); },
          }) : null;
          if (promoteWiringRef && provenPromoteUrl) {
            const wiring = promoteWiringRef;
            const handle = await repo.find<LarDoc>(provenPromoteUrl as AutomergeUrl);
            const boardFace = { group: wornGroup, grant: (key: string) => promoteFace.read()?.grant(key) ?? false, device: (key: string) => devices.has(key) };
            /** One ward act's signer: the unlock ceremony asks the passphrase for this act, and the ward worker signs under it. */
            const wardRootSignerOf = async (act: string) => browserWardSigner(idbName, FOUNDING_PERSONA_INDEX, await wardRouteFor(act));
            // THE ANSWER DOOR: an approve of a ward ask signs inside a fresh ward act of this face, from the route the ceremony asks for it.
            wardAnswerHandler = async (args) => {
              if (typeof args["ask"] !== "string" || typeof args["executor"] !== "string") throw new BrowserWardRefused("ward-answer-malformed");
              const entry = await browserWardAnswer({ idbName, group: wornGroup, atom: wornAtom, port: await browserCosignPortOf(), ask: args["ask"], executor: args["executor"],
                deny: args["deny"] === true, route: async (act) => { if (!opts.askWardRoute) throw new BrowserWardRefused("ward-needs-fresh-unlock"); return opts.askWardRoute(act, "open"); } });
              return { verdict: entry.body["verdict"], signer: entry.signer };
            };
            const boardDoor = promoteBoardDoor({ group: wornGroup, face: boardFace, atom: wornAtom,
              epoch: () => readFace(personaKelChain)?.lineage.at(-1)?.epoch ?? 0,
              // THE LOWER RIDES THE WARD: the face root signs in a per-act worker, fresh from the passphrase the person types for it.
              rootSigner: () => wardRootSignerOf("a kāpae-lower"),
              board: { records: async () => promoteBoardRecords(handle.doc(), wornGroup), land: async act => { await landPromoteAct(handle, act); await repo.flush(); } },
              projection: () => proof.projection,
              // THE CO-SIGN GATE: where the face holds two devices, a lower waits on a second one's answer (seat-harness#/the-hand-store-slices).
              cosign: browserCosignPortOf,
            });
            // A local process can name its own hand; this device's click carries the operator's gesture.
            const who = { kind: "hand" as const, id: wornAtom.key };
            const core = promotePanelApi({ who,
              wikis: async () => ["daemon", ...vmManager.inspect().filter(slot => slot.temperature === "wela" && slot.wikiId !== "daemon").map(slot => slot.wikiId)],
              promotionsFor: wiki => promotions({ wiki, ...browserPromoteStores(idbName, wornGroup), who,
                items: () => wiring.itemsOf(wiki), board: wiring.board, cas: browserPromoteCas(),
                wardSigner: () => wardRootSignerOf(`a commit in ${wiki}`), face: { grant: (key: string) => promoteFace.read()?.grant(key) ?? false },
                // THE DROP FLOOR (road L23): a bound record that leaves the ledger lands as a drop on the board, where no custody record reaches.
                landDrops: (tombstones) => boardDoor.drop(tombstones), owner: wornAtom.key }), boardDoor,
            });
            const push = async (data: string) => { daemon.placeVerb({ verb: "promote-state", args: { data }, requestedBy: "promote", origin: "channel" }); };
            // A quiet panel stays unpushed (the island starts quiet): a push is a verb tiddler in the daemon document, and a boot mints no content head.
            let panelQuiet = true;
            pushPromoteSnapshot = async () => {
              const snapshot = await core.snapshot();
              const quiet = isQuietSnapshot(snapshot);
              if (quiet && panelQuiet) return;
              panelQuiet = quiet;
              await push(JSON.stringify(snapshot));
            };
            promoteHandlers = promoteMainVerbs({ api: core, push });
          }
          // THIS DEVICE'S OWN ENTRY joins the face's shared documents the moment its replica holds them (a causal read, never a timer or the next boot).
          if (foundingFace && social.identitiesUrl && social.circlesUrl) {
            const joining = joinFaceDocumentsOnArrival(repo, { identities: social.identitiesUrl, circles: social.circlesUrl }, wornAtom.key, displayName);
            held.stood.push({ what: "the face documents join", down: () => joining.stop() });
          }
        }
        return { wornMount, wornGroup, wornEdge, wornAtomSeed, wornAtom, wornAddressSecret, placeKel, faceAnchor, personaKelPrefix, personaKelChain, provenWornPlaneUrl, provenKahuaUrl, provenPromoteUrl, provenHearthWorkingUrl, provenPlanes, wornFaceProjection, wornRelation, daemonCanon };
      })(bootFace);
      const wornMount = faced?.wornMount ?? null;
      const wornGroup = faced?.wornGroup ?? null;
      const wornEdge = faced?.wornEdge ?? null;
      const wornAtomSeed = faced?.wornAtomSeed ?? null;
      const wornAtom = faced?.wornAtom ?? null;
      const wornAddressSecret = faced?.wornAddressSecret ?? null;
      const placeKel = faced?.placeKel ?? null;
      const faceAnchor = faced?.faceAnchor ?? null;
      const personaKelPrefix = faced?.personaKelPrefix ?? null;
      const personaKelChain = faced?.personaKelChain ?? null;
      const provenWornPlaneUrl = faced?.provenWornPlaneUrl ?? null;
      const provenKahuaUrl = faced?.provenKahuaUrl ?? null;
      const provenHearthWorkingUrl = faced?.provenHearthWorkingUrl ?? null;
      const wornRelation = faced?.wornRelation ?? null;
      const daemonCanon = faced?.daemonCanon ?? null;
      const provenPlanes = faced?.provenPlanes ?? new Map<string, string>();
      const wornOrdinal = wornGroup ? await browserFaceOrdinal(idbName, wornGroup) : null;
      const daemonAuth = {
        // Each wiki runs in its own island here too, so the daemon sends an act there and boots no second engine for it.
        wikisAtHome: true as const,
        placeVerifyingKey: vesselIdentity.verifyingKey,
        stand: globalThis.crypto.randomUUID(),
        // A BROWSER VESSEL HOLDS NO SEALED IDENTITY HOME, so the archive-write door's reading is
        // vacuously open here: no seal stands that could hold it shut. The island's writer rests the worn face's Archive at its
        // own rest grant (`daemon-island-start`, `@lararium/mesh/veil-rest`); nothing crosses back here. The field rides
        // REQUIRED so a populator that answers nothing fails at the compiler rather than at review.
        archiveOpens: true,
        // THE ATOM rides to the island as the face's own Individual: hex seed and its key. The island holds it for
        // the boot and the seed leaves this closure with the manifest.
        // THE VEIL FLOOR RIDES NONE OF THE FACE PINS (the node's floor shape, `daemonAuthNow`): no atom, no group, no anchor,
        // no KEL and no edge. The island then boots faceless on the place key, and its floor verbs gate on the control document.
        ...(wornAtomSeed && wornAtom ? { atom: { seed: hex(wornAtomSeed), key: wornAtom.key } } : {}),
        ...(wornAddressSecret ? { faceAddressSecret: wornAddressSecret } : {}),
        ...(secretHome ? { secretUrl: secretHome.url } : {}),
        ...(wornGroup ? { personaGroupId: wornGroup } : {}),
        // THE WORN FACE'S ORDINAL AND RELATION, as the node's manifest carries them: the island's lanes, visits and address fold
        // read the worn face by them, and its ordinal on this browser's face index matches the one each lit sibling reads.
        ...(wornAtom && wornOrdinal !== null ? { handleIndex: wornOrdinal } : {}),
        ...(wornAtom && wornRelation ? { faceRelation: wornRelation } : {}),
        ...(faceAnchor ? { faceAnchor } : {}),
        ...(bootFace ? { meshCabalDocIdHex: wornMount?.meshCabalDocIdHex ?? bootFace.meshCabalDocIdHex } : {}),
        // The face registers its catalog's wiki layers before the island resolves their documents.
        registerBags: deriveRegisterBags({
          // EVERY compartment registers; exactly one mounts. The two verbs part company here.
          // Only the planes a face proof vouched for: the worn face's and each anchored face's own (never a raw bootstrap entry).
          fleets: [...provenPlanes.keys()].map((personaGroupId) => ({
            personaGroupId,
            catalogNamed: personaGroupId === wornGroup ? catalogNamedBags(catalogHandle.doc()) : [],
          })),
          wikiBags: [...wornFaceWikiBags({
            slot, lit: wornAtom !== null && wornGroup !== null && faced?.wornFaceProjection != null,
            ...(wornRelation ? { daemonCanon: daemonFaceCanonBag(wornRelation) } : {}),
            announced: catalogFaceSlotBags(catalogHandle.doc()),
          }).registered, ...(provenKahuaUrl ? [KAHUA_BAG] : [])],
        }),
        // The WORN persona-root's binding (founder-signed): the gate pins personaKel.prefix and walks the KEL
        // to the current head; deviceEdge is the signed device→hearth edge. From the single bootstrap.
        ...(bootFace ? { signerDid: wornMount?.signerDid ?? bootFace.signerDid } : {}),
        ...(personaKelPrefix && personaKelChain ? { personaKel: { prefix: personaKelPrefix, chain: personaKelChain, board: personaKelBoardDocUrl(nexusPubkey) } } : {}),
        ...(wornEdge ? { deviceEdge: wornEdge } : {}),
      };
      wornAtomSeed?.fill(0);   // the manifest carries the seed's hex; the byte copy leaves this closure
      const resolveDaemonPlugins = async () => {
        const verdict = await recipePlugins({ wikiSlug: "daemon" });
        if (!verdict.ok) throw new Error(`[openBrowserVessel] the daemon island's plugin resolution refused: ${verdict.error}`);
        return verdict.pluginCids;
      };
      // The leaf reads its fleet board for sibling sync; the island reads its own copy for binding.
      const fleetRootOfFace = daemonAuth.deviceEdge?.personaRootDid;
      if (fleetRootOfFace && wornAtom) {
        const worn = followFleet({
          rootDid: fleetRootOfFace, vesselKey: wornAtom.key, chain: () => daemonAuth.personaKel?.chain,
          moved: () => { fleetShadows = null; },
          landed: (ledger, shadows) => { floorLedger = ledger; fleetShadows = shadows; },   // the floor pick reads each recipe's realm off this ledger
        });
        wornFleet = { root: () => (wornAtom ? fleetRootOfFace : null), shadows: () => fleetShadows, read: worn.read };
        await worn.read();
      }
      // THE CAPABILITY RECORD this vessel hands its daemon island, composed through the ONE composer the node composes
      // through (slice 5b, @lararium/mesh lar-vessel): the FLOOR stack at construction (receipt, cas, the document store
      // door, the sealed-rest reading, and the dyad: this vessel keeps the face's edge ledger in its own Repo and answers the
      // island's `dyad:ask` off the fleet read above, as the node's ring answers its island), and the LIFT
      // as a nested stack on unlock. The lift seats `sessionSign` while this vessel's custody stands
      // open and a session of the worn face stands: a joined face's Nexus session, or a SELF-FOUNDED face's PLACE SESSION
      // (its atom presented to the place KEL this browser armed at its founding, `mintBrowserPlaceSession`, the node's
      // `placeSessionCell` ported). Its dispose IS the lock: the door leaves the record and the session's signer drops. A vessel
      // at its floor carries neither (a device joined to another's face stays there until admitted, ruling 2026-10-16),
      // and its island's `session:sign` answers `signer-unavailable`.
      // THE RECEIPT WAITS ON THE ISLAND'S LEG, as the node's does: the daemon island stands below, so a receipt asked before
      // it stands waits for its sync leg (the island's peer), and the stand-down ends every wait still holding.
      const receiptClosers = new Set<() => void>();
      let standDaemonIsland: () => void = () => {};
      const daemonIslandStood = new Promise<void>((resolve) => { standDaemonIsland = resolve; });
      held.stood.push({ what: "the receipt waits", down: () => { for (const close of [...receiptClosers]) close(); receiptClosers.clear(); } });
      const islandFloor = await composeVessel(islandFloorStack({
        receipt: browserIslandReceipt(repo, {
          ready: daemonIslandStood.then(() => daemon.syncLegReady()),
          onClose: (fn) => { receiptClosers.add(fn); return () => { receiptClosers.delete(fn); }; },
        }, { name: (documentId) => { vesselFate.name(documentId); return sealedRest.store.solicited(documentId); }, heldOf: (documentId) => sealedRest.store.heldRefusalOf(documentId), looseOf: (documentId) => sealedRest.store.loose(documentId) }),
        cas: readCasBlobFromOpfs,
        dyad: browserDyadDoor(() => [...(wornFleet ? [wornFleet] : []), ...siblingFleets.values()]),
        docStore: (port) => docStorePort.attach(port),
        // The daemon island's secret home asks this rest before each secret act (`restsAtVessel`).
        restsSealed: (documentId) => sealedRest.restsSealed(documentId),
        plugins: (recipe) => recipePlugins(recipe),
        // A VISIT asks the map before it opens a document: sealed, mapped, or named clear (`namesDocument`), as the node answers.
        restsNamed: (documentId) => sealedRest.namesDocument(documentId),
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
      } else if (wornGroup !== null && wornAtom !== null && browserLiftsAtPlace(placeReading = {
        presented: false,
        joined: faceJoined || Boolean(admit) || Boolean(social.hearthDaemonUrl),
        rootHeld: await browserPersonaRootHeld(idbName, wornMount?.handleIndex ?? FOUNDING_PERSONA_INDEX).catch(() => false),
        // leaf-fleet (Leaf-Finisher): a joined face whose carried seat grant this browser keeps lifts at its own place, roadless.
        seatKept: (seatReading = await browserSeatKept({ idbName, repo, personaGroup: wornGroup, ground: seatGround() })).kept,
        proved: provenWornPlaneUrl !== null,
        placeStands: placeKel?.ok === true,
      })) {
        const minted = await mintBrowserPlaceSession({ idbName, personaGroup: wornGroup, atomKey: wornAtom.key });
        if ("refusal" in minted) console.log(`[sealed-rest] the place session stands not (${minted.refusal}): the face's saves wait in memory, never clear`);
        else unlocked = minted;
      }
      // A joined face holds no root here and lifts at its place only on a kept seat grant: a face that lifts nowhere names why.
      if (unlocked === null && placeReading !== null && !placeReading.rootHeld) console.log(`[sealed-rest] the joined face lifts at no place (seat grant ${placeReading.seatKept ? "verified" : seatReading?.reason ? `refused: ${seatReading.reason}` : "absent"}, proved ${placeReading.proved}, place ${placeReading.placeStands ? "stands" : "absent"}): its saves wait in memory, never clear`);
      // THE VEIL FLOOR STANDS NO LIFT: no face signs here, so no session books a face's save. The floor's own documents
      // seal under the vessel-held key with no session (the held homes), and every face-half bag stays unmapped.
      if (unlocked !== null && wornGroup !== null) {
        const closeSession = unlocked.close;
        // THE LIFT SEATS NO CUSTODY WRITE: the worn face's veil archive rests in its island's own custody, so no island hands
        // this worker an Archive to seal.
        const lift = browserSessionLift(unlocked.session, {
          // EACH HAT ITS OWN CHAIN (B2b): a lit sibling's call reads its own place chain, never the worn face's.
          siblingChain: (face) => { for (const seat of siblingSeats.values()) if (seat.atomKey === bareAtom(face)) return seat.chain; return null; },
        });
        const lifted = await composeVessel(islandLiftStack(islandVessel, lift.lift));
        // R1 · R2: while the lift stands, the worn face's wiki bags map sealed and the vessel's session books each change;
        // every save that waited for a session seals under it now. The face reads by its subject at the session's anchor.
        const face = lift.subject;
        const session: BrowserSaveSession = { ...lift.booked, id: `browser-session-${crypto.randomUUID()}` };
        sealedCells.face = () => face;
        // THE LIT FACE'S DEVICE DAEMON DOCUMENTS seal under its key while the lift stands (the node's law, isomorphic by intent).
        litDeviceGroup = wornGroup;
        litDeviceRelation = wornRelation;
        // Read the resolver's names live: its ack files each bag before the document's first storage access.
        sealedCells.bags = () => wornFaceWikiBags({
          slot, lit: true,
          ...(wornRelation ? { daemonCanon: daemonFaceCanonBag(wornRelation) } : {}),
          announced: slotDocsNamed.keys(),
        }).sealed;
        sealedCells.catalog = () => catalogHandle.doc() as LarDoc | undefined;
        sealedCells.mounted = (bagId) => mountedDocumentId(assembly.composite.storeForBag(bagId));
        // A CATALOG RECORD NAMES A DOCUMENT AT ONCE: each catalog change moves the map, so a held save a new record alone names lands then.
        unwatchCatalogNames();
        unwatchCatalogNames = watchCatalogNames(catalogHandle, () => mapMoved());
        sealedCells.hold = (ask, verb, by) => lift.hold(ask, verb, by);
        sealedCells.session = session;
        mapMoved();
        for (const named of slotDocsNamed.values()) for (const documentId of named) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
        for (const documentId of deviceDocs.ids()) void sealedRest.sealMapped(documentId, session).catch(() => { /* it seals at its next booked save */ });
        void sealedRest.rebook(session).catch((e: unknown) => console.log(`[sealed-rest] a waiting save stays in memory: ${e instanceof Error ? e.message : String(e)}`));
        // THE LOCK FLUSHES FIRST: every pending save lands sealed under the lift's session, then the lift drops its signer.
        // THE LOCK UNMAPS (P2-2): once the flush lands, the face and its bags leave the map, so a later save waits in memory
        // (`save-unmapped`) and a read refuses; the island's holder overwrites its content keys at once.
        let locked = false;
        const lockThenDrop = async (): Promise<void> => {
          if (locked) return;
          locked = true;
          sealedCells.session = null;
          try { await sealedRest.lock(); } catch { /* a refused flush keeps its changes in memory */ }
          sealedCells.face = () => null;
          sealedCells.bags = () => [];
          litDeviceGroup = null; litDeviceRelation = null;
          sealedCells.hold = null;
          docStoreDoor.lock();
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
        const liftGroup = wornGroup;
        if (keeperHere) held.stood.push({ what: "the lift's close", down: keeperHere.onClosing(async (custodyId) => {
          if ((await faceTreeIdOf(idbName, liftGroup)) === custodyId) await lockThenDrop();
        }) });
      }
      await readTaken();
      const daemonFloorCid = await recordFloorMount(assembly.islandHandle, "daemon", seedFollow.over(await vesselFloorCid(floorArgsFor("daemon", () => assembly.islandHandle.doc()))));
      const openOnce = (pluginCids: readonly string[]) => openBrowserDaemonVm({
        caps: islandCaps,
        floorCid: daemonFloorCid,
        repo, daemonUrl: social.daemonUrl, coreHash: serving.coreHash(assembly.coreHash),
        // The persona plane rides only when a face stands. A browser vessel normally holds one — it IS
        // a person's face — so absence here names an unfinished founding rather than a crossroads, and
        // the VM stands faceless instead of resolving a document nobody founded.
        // The plane the face proof checked is the plane the worker mounts (a switched face's own, never the founding bootstrap's).
        ...(provenWornPlaneUrl && wornGroup ? { personaUrl: provenWornPlaneUrl, personaBagId: personaBagIdFor(wornGroup) } : {}),
        ...(pluginCids.length ? { pluginCids } : {}),
        workerScriptUrl: daemonWorkerUrl,
        ...(opts.onPortMessage ? { ports: { key: DAEMON_SURFACE_ID, policy: portPolicy, say: opts.onPortMessage } } : {}),
        recipe: { wikiSlug: "daemon" } satisfies WikiRecipe,
        faceRelation: wornRelation,
        grants: {
          // The floor's rest key as this boot holds it: the floor registry's gate in the island.
          floorKey:  floorKeyGrant,
          islandUrl: assembly.islandHandle.url,
          // The daemon island's OWN bag (daemon = wikiBagUri("daemon"), one-recipe model).
          wikiUrl:   social.daemonUrl,
          // ACCESS grant, not a LOAD slot — the worker reaches the catalog registry via the accessor.
          catalogUrl: catalogHandle.url,
          ...(daemonCanon ? { canonUrl: daemonCanon.url } : {}),
          // The face's kahua stage, from the verified pin alone: the daemon recipe stacks this device's own top over it.
          ...(provenKahuaUrl ? { kahuaUrl: provenKahuaUrl } : {}),
          // The hearth's daemon working document, from the face's signed log and the own-hearth crossing alone (road line `L4f`):
          // the daemon wiki's working slot mounts it, so a page edit lands in the document the hearth projects.
          ...(provenHearthWorkingUrl ? { hearthWorkingUrl: provenHearthWorkingUrl } : {}),
          // One place names one floor: a face that brings its own daemon document reads the floor's registry from the place's.
          ...(bootstrap?.floor?.daemonUrl && bootstrap.floor.daemonUrl !== social.daemonUrl ? { placeDaemonUrl: bootstrap.floor.daemonUrl } : {}),
        },
        // THE LIT SIBLINGS RIDE EVERY OPEN (B2a, `browser-face-lives`): each from the entry its light proved, so a restart re-lights
        // them with no replay and no second proof.
        daemonAuth: ((joinedFaces) => (joinedFaces.length ? { ...daemonAuth, joinedFaces } : daemonAuth))(faceLivesNow?.joinedFaces() ?? []),
      });
      // The vessel state opens (and its watch stands) before the floor's key: its records name the device documents the map files.
      await readStateDoc().catch(() => null);
      // The boot's unlock stood by now where the keystore rests sealed: the floor's key stands, and its registry files.
      floorKeyGrant = await standFloorKey();
      placeDaemonHandle = await repo.find<LarDoc>((bootstrap?.floor?.daemonUrl ?? social.daemonUrl) as AutomergeUrl);
      watchFloorRegistry(placeDaemonHandle);
      watchFloorRegistry(await repo.find<LarDoc>(social.daemonUrl as AutomergeUrl));
      daemonHolder = holdDaemonVm({ vm: await openOnce(await resolveDaemonPlugins()), prepare: () => resolveDaemonPlugins(),
        reopen: (_reason, pluginCids) => openOnce(pluginCids),
        emergency: (reason) => reason === KAPAE_EMERGENCY_REASON,
        // The island's manifest carries every lit face at each open (the worn face's atom, each lit sibling's `joinedFaces`).
        faces: "manifest" });
      daemon = daemonHolder.vm;
      // THE LIT SET (B2a): one actor per sibling face this browser holds custody for, lit through its own proof. The worn face's
      // provider stands in the manifest; each sibling's lights through `faceProviders.lit`, and its drop closes its actor.
      if (wornGroup) {
        const ownIsland = nexusScopeOrThrow(nexusIdentity(nexusStandsAt));
        /** A face's ordinal on THIS browser's face index (its join order here), by its group digest; null where none stands. */
        const ordinalOf = (group: string): Promise<number | null> => browserFaceOrdinal(idbName, group);
        const lives = browserFaceLives({
          // The face the vessel reports booting (`bootedFace` below, read off the same record before it stands).
          mountedGroup: social.personaGroupId ?? null,
          ordinalOf,
          prove: async (ordinal, live) => {
            // THE MOUNTED ORDINAL READS OFF THE SAME INDEX the sibling's ordinal reads off: the worn group's place in this
            // browser's join order, never the mount entry's hearth-side handle (a joined h1 can sit at index 0 here, or h0 at 1).
            const mountedAt = social.personaGroupId ? await ordinalOf(social.personaGroupId) : null;
            const ports = await browserJoinedFacePorts({ idbName, repo, overlays: social.faces ?? {}, mounted: mountedAt ?? -1,
              ownIsland, vesselVerifyingKey, current: () => live(), log: (line) => console.warn(`[lit-set] ${line}`) });
            // A SILENT NULL NAMES ITS CAUSE: the mounted ordinal and a shut custody prove nothing without a log line of their own.
            if (ordinal === ports.mounted) throw new Error(`face h${ordinal} stands mounted, so the lit set proves no sibling there`);
            if (!await ports.unlocked(ordinal)) throw new Error(`face h${ordinal}'s custody rests unopened in this browser's keeper`);
            const [proved] = await joinedFaceAuth({ ...ports, ordinals: () => [ordinal], current: () => live() });
            // THE SIBLING'S FLEET STANDS FOLLOWED BEFORE IT LIGHTS: the island's Binding Gate asks the dyad door for its edge on its
            // own fleet root at `lightFace`, so its first read lands here, never after.
            const siblingRoot = proved?.deviceEdge.personaRootDid;
            if (proved && siblingRoot && !siblingFleets.has(bareKey(siblingRoot))) {
              const chain = proved.personaKel.chain;
              const follow = followFleet({ rootDid: siblingRoot, vesselKey: proved.atom.key, chain: () => chain });
              siblingFleets.set(bareKey(siblingRoot), { root: () => siblingRoot, ...follow });
              await follow.read();
            }
            return proved ?? null;
          },
          island: () => daemon,
          // B2b ~ EACH LIT SIBLING SEALS UNDER ITS OWN SESSION: its place session seats in the lift's one book before the island
          // lights it (the node's `litSibling` + `siblingSessions`), its close drains its own saves, and its teardown unseats it.
          seal: {
            seat: async (entry, live) => {
              const group = entry.personaGroupId;
              const atomKey = bareAtom(entry.atom.key);
              const prior = siblingSeats.get(group);
              if (prior && prior.atomKey === atomKey) return;
              if (prior) { siblingSeats.delete(group); prior.close(); }
              const minted = await mintBrowserPlaceSession({ idbName, personaGroup: group, atomKey: entry.atom.key });
              if ("refusal" in minted) {
                console.log(`[sealed-rest] face ${group.slice(0, 12)}…'s place session stands not (${minted.refusal}): its saves wait in memory, never clear`);
                if (live()) siblingSeats.set(group, { relation: entry.faceRelation ?? null, atomKey, subject: null, chain: null, session: null, close: () => {} });
                mapMoved();
                return;
              }
              if (!live()) { minted.close(); return; }
              const { kind, subject } = sessionAnchorOf(minted.session.chain);
              const session: BrowserSaveSession = { signer: minted.session.signer, anchor: { kind }, subject, face: atomKey, id: `browser-sibling-session-${crypto.randomUUID()}` };
              siblingSeats.set(group, { relation: entry.faceRelation ?? null, atomKey, subject, chain: minted.session.chain, session, close: minted.close });
              mapMoved();
              reverdict();
              void sealedRest.rebook(session).catch((e: unknown) => console.log(`[sealed-rest] a sibling's waiting save stays in memory: ${e instanceof Error ? e.message : String(e)}`));
            },
            drain: async (group, ordinal) => {
              const seat = siblingSeats.get(group);
              if (!seat || seat.subject === null) return;
              const docs = [...new Set([...Object.keys(repo.handles), ...sealedRest.store.waitingDocuments()])].filter((id) => sealedBagOf(id)?.face === seat.subject);
              await drainPlans(ordinal, [{ session: seat.session, docs }], { drain: (session, ids) => sealedRest.drain(session, ids), waiting: (id) => sealedRest.store.waiting(id) });
            },
            unseat: (group, why) => {
              const seat = siblingSeats.get(group);
              if (!seat) return;
              siblingSeats.delete(group);
              (seat.session?.signer as { drop?: () => void } | undefined)?.drop?.();
              seat.close();
              mapMoved();
              reverdict();
              console.log(`[sealed-rest] face ${group.slice(0, 12)}…'s session leaves the book (${why})`);
            },
          },
          hats: () => wikiActivation?.hats,
          dropMounted: async () => { if (bootedAtomKey) await daemon.dropFace(bootedAtomKey); },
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
      standDaemonIsland();
      // THE ISLAND TEARS DOWN ON ITS OWN ANSWER (L29 mirror): its settlement round runs before the floor stands down (the floor,
      // pushed earlier, comes down after it). The step ends on the island's ack, its fault or its exit.
      // A WEDGED ISLAND NEVER ACKS (sol-deep B-H3): the step names what the island stands waiting on, and the person's end
      // disposes the worker (control from outside the blocked execution), so the handshake answers unacked, never flushed.
      held.stood.push({ what: "daemon worker", down: () => daemonIslandDown(daemon), waitsOn: () => daemon.waits(),
        end: () => daemon.dispose("a person ended the daemon island's teardown; its owed writes rest unsaved") });
      opts.onDaemonIsland?.(daemon);
      // THE FLUSH PRECEDES THE ISLAND'S GOING (P2-3): the stand-down runs backward, so this step, pushed after the daemon
      // worker's, locks and flushes while the island still answers the document store's door.
      held.stood.push({ what: "the lift's flush", down: async () => { await flushLift?.(); } });

      // ── THE PERSONAGROUP IDENTITY-SLOT RING (docs/pono/identity-slot-policy, arm B) ─────────────────
      // The ONE assembly the node vessel composes (`assemblePersonaGroupRing`), over the face this boot
      // wears, its pinned root and the KEL chain the Binding Gate just walked. Only the PROOF SOURCE differs:
      // a leaf dials out, so the key it reads for a peer is the key that peer PROVED to this leaf — the gate
      // key that signed this leaf's verdict on the relay socket — never a key the wire named. It widens the
      // cross-operator gate by the face's own planes and nothing else; with no cross-operator gate armed the
      // relay is the operator's own node and every doc already syncs, so there is nothing to widen.
      //
      // The SAME ring decides for this face's SIBLINGS by its own path (`composeSiblings`), reading the device
      // key each one proved over the sibling session: the face's own planes and the public boards, never the
      // daemon-plane, never another face's planes.
      const ringRelay = relayAdapter;
      const ringRoot = daemonAuth.deviceEdge?.personaRootDid;
      if (ringRoot && daemonAuth.personaKel && daemonAuth.personaGroupId) {
        const ring = await assemblePersonaGroupRing({
          catalog: makeCatalogAccessor(repo, catalogHandle.url),
          personaGroupId: daemonAuth.personaGroupId,
          personaRootDid: ringRoot,
          personaKel: daemonAuth.personaKel,
          provenKeyOf: (peerId) => ringRelay?.provenKeyOf(peerId) ?? null,
          siblingKeyOf: (peerId) => siblings?.provenKeyOf(peerId) ?? null,
          // THE DYAD'S SHADOW at the face-grant seat and the sibling lane (kapae#/reach): a device the fleet root
          // set aside holds no seat here. Until this leaf's first read of the fleet board lands, every key reads aside.
          deviceAside: (vesselKey) => !fleetShadows || fleetShadows.frontier.status !== "known" || fleetShadows.readings.get(deviceEdgeId(fleetShadows.root, vesselKey))?.stands === true,
        });
        if (fedGate && ringRelay) fedGate = ring.compose(fedGate);
        // THE FLEET'S EDGE BOARD rides the sibling lane beside the public boards, so the root's raise reaches every
        // device; this leaf read it before its island booted (above) and re-reads it whenever it changes.
        const fleetBoardUrl = fleetEdgeBoardDocUrl(ringRoot);
        siblingGate = ring.composeSiblings(new DeterministicFederationGate(nexusPubkey, [fleetBoardUrl]));
      }

      // ── THE SIBLING CHANNEL (leaf kind 3, docs/pono/identity-slot-policy#/the-leaf-taxonomy) ────────
      // The ONE composition the node vessel calls (`standSiblingChannel`). This face's siblings — devices
      // its own PersonaGroup delegated — prove their edges to each other through every pinned herm against the
      // KEL chain the Binding Gate just walked, under the PersonaGroup secret the root sealed to this device at
      // enrolment and the lease epoch this vessel holds, and sync over the session that proof binds. Each herm
      // carries sealed frames and reads none; every pinned herm carries the KEL drops this leaf pulls before it
      // joins. Herms the channel cannot stand over refuse the channel alone, never the vessel. The seed stays in
      // these closures.
      const siblingEdge = daemonAuth.deviceEdge;
      const siblingKel = daemonAuth.personaKel;
      if (siblingHerms && siblingHerms.length > 0 && siblingEdge && siblingGate && wornGroup && wornAtom && personaKelPrefix && siblingKel) {
        const group = wornGroup;
        const sealText = tiddlerText(ownEntry(secretHome?.handle.doc()?.tiddlers, groupSecretSealTitle(group)));
        let sealRaw: unknown = null;
        try { sealRaw = sealText ? JSON.parse(sealText) : null; } catch { sealRaw = null; }
        const seal = await verifyGroupSecretSeal(sealRaw);
        if (!seal) {
          console.warn("[sibling] this face holds no PersonaGroup secret sealed to this device — its enrolment delivered none, so no sibling channel stands.");
        } else {
          // THE LEASE READER: the face reading over the vessel state's lease slots, read at every licensing act, so a
          // roll that lands after the channel stood refuses an edge bound below it at the next act.
          const leasePrefix = leaseEpochPrefix(group);
          const leaseSlotsNow = (): Array<string | null> => Object.entries(secretHome?.handle.doc()?.tiddlers ?? {})
            .filter(([title]) => title.startsWith(leasePrefix)).map(([, rec]) => tiddlerText(rec));
          siblings = await standSiblingChannel({
            // THE CHANNEL SEATS AS THE WIRE LEG OF THIS FACE AT THIS NEXUS: a sibling reads the pair's alias store id.
            repo, wire, face: group, herms: siblingHerms, nexusPubkey, personaKelPrefix,
            deviceKey: wornAtom.key, sign: wornAtom.sign,
            enrolment: { edge: siblingEdge, seal }, open: wornAtom.opener,
            expectedEpoch: () => readFace(siblingKel.chain, faceAnchor ?? undefined)?.leaseEpoch(group, leaseSlotsNow()) ?? null,
            onRefusal: (r) => console.warn(`[sibling] ${siblingRefusalLine(r)}`),
          });
        }
      }
      return { workerEa: daemon.workerEa, mountMainVerbs: daemon.mountMainVerbs, resolveBinding: daemon, answers: daemon.answers };
    },

    wireVerbs: (registry, _assembly) => {
      seedVesselDefaults(registry);
      if (promoteHandlers) for (const [name, handler] of Object.entries(promoteHandlers)) registry.register(name, args => handler(args), { summary: name, surfaces: [] });
      if (wardAnswerHandler) { const answer = wardAnswerHandler; registry.register("ward-answer", args => answer(args as Record<string, unknown>), { summary: "ward-answer", surfaces: [] }); }
      // Thin main verb plane (node parity). Every catalog/recipe/residency-mutating
      // daemon verb lives in the worker now (wireWorkerVerbs) — access≠load, write-then-sync.
      // Main keeps only residency stats (a read).
      registry.register("residency", makeResidencyStatsReactor({ residency }));

      // ── The wiki-SWITCHER surface (the FACE over the activation cap) ────────────
      // The LIVE swap: ACTIVATE the grain (resolveWikiSpec wakes ANY registered wiki cold,
      // single-flight) THEN flip the singleton #projection gate to it — the summon,
      // mount-then-flip. No boot pointer keeps the choice.
      registry.register("wiki-switch", async (args) => {
        // slug rides as a structured `slug` arg — from the CLI / MCP, OR from a DOM
        // verse-event whose `arg-slug` field the reaction-router lifted into the args
        // payload (#48 unified the DOM path onto the CLI's structured-args contract).
        const slug = String(args["slug"] ?? "");
        if (!slug) throw new Error("wiki-switch: `slug` required");
        // The daemon stands always and holds no place in the pool: picking it goes home.
        if (slug === DAEMON_SURFACE_ID) { showSurface(slug); pushSwitcherState(); opts.onHome?.(); return { verb: "wiki-switch", slug, active: true, held: [...wikiActivation.held(BROWSER_WIKI_HOLDER)] }; }
        const active = await openWiki(slug) === null;
        return { verb: "wiki-switch", slug, active, held: [...wikiActivation.held(BROWSER_WIKI_HOLDER)] };
      });
      // wiki-hold / wiki-release — a hold on the vessel's one hold budget (browser grant = one). A full budget refuses
      // `hold-full` by name and drops no hold. The browser's one wearer holds them under one holder.
      registry.register("wiki-hold", async (args) => {
        const slug = String(args["slug"] ?? "");
        if (!slug) throw new Error("wiki-hold: `slug` required");
        const held = await wikiActivation.hold(slug, BROWSER_WIKI_HOLDER);
        pushSwitcherState();
        return { verb: "wiki-hold", slug, held: held.ok, ...(held.ok ? {} : { cause: held.cause, detail: held.detail }), holds: [...wikiActivation.held(BROWSER_WIKI_HOLDER)], budget: wikiActivation.grant.holdBudget };
      });
      registry.register("wiki-release", async (args) => {
        const slug = String(args["slug"] ?? "");
        if (!slug) throw new Error("wiki-release: `slug` required");
        wikiActivation.release(slug, BROWSER_WIKI_HOLDER);
        pushSwitcherState();
        return { verb: "wiki-release", slug, holds: [...wikiActivation.held(BROWSER_WIKI_HOLDER)] };
      });
      // wiki-active — the live switcher state: which wikis run now + which are held +
      // which surface holds the projection. The daemon widget's state-tiddler reads this.
      registry.register("wiki-active", async () => {
        const active = vmManager.inspect().filter((s) => s.temperature === "wela").map((s) => s.wikiId);
        return {
          verb: "wiki-active", active, held: [...wikiActivation.held(BROWSER_WIKI_HOLDER)], activeSurface: activeSurfaceId,
          activationCap: wikiActivation.grant.activationCap, holdBudget: wikiActivation.grant.holdBudget,
        };
      });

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
      registry.register("custody-rekey", async () => opts.glassRekey
        ? { verb: "custody-rekey", answer: await opts.glassRekey() }
        : { verb: "custody-rekey", refused: "hand-needs-keeper" });

      // persona-wear — THE PERSON PUTS ON ANOTHER FACE THIS BROWSER HOLDS. Each face's keys open by its own passphrase alone, so no
      // running vessel dons it: the tab that pressed selects the face and loads again, and that face's own ceremony admits it.
      registry.register("persona-wear", async (args) => {
        const face = String(args["face"] ?? "");
        if (!(await readBrowserVesselFaces(idbName)).includes(face)) throw new Error("persona-wear: this browser holds no such face");
        if (!opts.glassWear) throw new Error("persona-wear: no glass stands to load again under that face");
        opts.glassWear(face);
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
      // The follow-graph's SOURCE OF TRUTH rides the sovereign circles doc, held in the daemon WORKER: the
      // FOLLOW-GRAPH verbs (circle-add / circle-remove / circle-list) live there (registered by the shared
      // operator-daemon-behavior), reaching the circles doc by access and writing-then-syncing. The circles doc is PRIVATE +
      // fleet-synced same-operator (a follow shows on ALL the operator's own devices) and NEVER federates. A
      // projected unfollow click carries the record's nym + circle straight to the WORKER `circle-remove` verb
      // (verse-event → placeVerb → the worker dispatcher, which shadows any main reactor); it self-renders the
      // surface from the circles doc. FOLLOWING a NEW nym needs a nym + a self-certifying card (recognition, fail-
      // closed) — the `lares circle` CLI / the exported composeFollow, never a projected text field.

      // circle-refresh — repaint the follow surface FROM the circles doc (the worker `circle-list` reads + renders it).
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
      if (litDeviceGroup !== null) {
        const pinFace = social.personaBagId ? personaSiblingBagIds(social.personaBagId) : null;
        void residency.holdLit(BROWSER_WIKI_HOLDER, [
          BAG_IDS.catalog, BAG_IDS.floor,
          ...(pinFace ? [pinFace.identities, pinFace.circles, pinFace.sessions, pinFace.intents] : []),
          DAEMON_BAG_ID,
        ]);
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
      recipePlugins = async (recipe) => {
        const floorCid = await floorOf(recipe.wikiSlug);
        return resolveBrowserIslandPluginCids({
          floorCid,
          islandBlobs: serving.blobs(assembly.islandHandle.doc()?.blobs),
          recipe,
          lookup: browserOfferingLookup(board.doc()),
          promoted: promotedFor,
          onPromotedVoided: (wiki, digests) => console.warn(`[promote] ${wiki}: promoted digest(s) ${digests.join(", ")} failed the local byte check and were dropped from the plugin union`),
        });
      };
      // R4 — TWO WIKIS IN ONE VESSEL: each mount resolves its OWN recipe's plugin-offerings
      // through the selector + OPFS CAS (`resolveBrowserIslandPluginCids`), never one vessel-wide
      // floor. The Crossroads board materializes once (lazily,
      // shared with the daemon VM's own resolution above) and is read fresh per mount.
      vmManager = new BrowserVesselIslandPool({
        mainRepo: repo,
        hearth: () => bootedAtomKey === null ? null : hearthName(bootedAtomKey),
        portPolicy,
        ...(opts.onPortMessage ? { onPortMessage: opts.onPortMessage } : {}),
        ...(opts.onRest ? { onRest: opts.onRest } : {}),
        // THE FLOOR THE PLACE ACCEPTED (`floor-pin`): the same per-recipe pick the node binds; no accept mounts genesis.
        // The vessel writes the record before the island reads it, so the island follows that record from its first change on.
        floorCid: async (recipe) => recordFloorMount(assembly.islandHandle, recipe.wikiSlug, (await readTaken(), seedFollow.over(await vesselFloorCid(floorArgsFor(recipe.wikiSlug, () => assembly.islandHandle.doc()))))),
        foundingRecord: () => assembly.islandHandle.doc(), // the floor shadow read: each mount reads its floor beside the founding record, serving unchanged
        resolvePluginCids: (recipe) => recipePlugins(recipe),
        // AN ISLAND THAT FAULTED BEFORE ITS EA says so to the page on the boot's own phase road: the wiki and the fault's first line.
        onIslandFault: (id, error) => emit(islandFaultPhase(id, error)),
        onWorkerEvent: (_id, msg) => {
          // The camera's traffic reaches here the way an `event` does. A frame paints ONLY from the ACTIVE surface:
          // the gate keys on the transport id (never a payload claim), so a summon that flips activeSurfaceId
          // auto-supersedes the previous surface's frames with no explicit teardown (the wlroots seat / tmux
          // active-pane rhyme: one sink, N emitters, one gate). An answer passes ungated: the page drops one whose
          // surface or epoch it stops showing. A host-door ask waits on the root-services slice.
          if (msg.type === "lar:frame") {
            if (_id === activeSurfaceId) onFrame?.({ ...msg, surface: _id });
            return;
          }
          if (msg.type === "lar:control-result") { onControlResult?.(_id, msg); return; }
          if (msg.type !== "event") return;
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
            });
            return;
          }
          // Sensorium-nalu frame → the wiki-sense supervisor's return leg. The FRAME's island id
          // (the pool's wikiId, not any payload claim) pins the answer to the ask's designation.
          if (msg.listenable === SENSORIUM_FRAME) {
            wikiSense.acceptFrame(_id, msg.payload);
            return;
          }
          // NOI PRESENTS AS THE WORN FACE here too (`islandEventPlaced`, the node vessel's one reading): a crossing a
          // browser-booted island fires lands at the far space and reads `crossed`, never `fired` alone.
          const ask = islandEventPlaced(msg.listenable, msg.payload, bootedAtomKey);
          if (ask) {
            try { daemon.placeVerb(ask); } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; console.log("[daemon] a worker event dropped: the island restarts"); }
          }
        },
        ...(workerScriptUrl ? { workerScriptUrl } : {}),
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
        daemon:        daemonStood.then(() => daemon),
        hermLayers:    async () => standHermLayers(repo, await repo.find<LarDoc>((bootstrap?.floor?.daemonUrl ?? social.daemonUrl) as AutomergeUrl), vesselIdentity.verifyingKey),
        pool:          vmManager,
        onDaemonRestarted: (fn) => { void daemonStood.then(() => { daemonHolder.onRestarted(fn); }); },
        coreHash:      serving.coreHash(assembly.coreHash),
        islandUrl:     assembly.islandHandle.url,
        catalogHandle: assembly.catalogHandle,
      });
      // The daemon inherits the render cap (dormant-mounted at boot). Forward its frames into the SAME
      // #projection sink the pool wikis use — gated on the active-surface pointer, so a summoned daemon paints
      // and otherwise its frames drop. One sink, the daemon a peer surface among the wikis (KA·BA braid).
      void daemonStood.then(() => {
      daemon.onFrame((raw) => {
        if (activeSurfaceId !== DAEMON_SURFACE_ID) return;
        const frame = readLarFrame(raw);
        if (frame) onFrame?.({ ...frame, surface: DAEMON_SURFACE_ID });
      });
      daemon.onControlResult((raw) => {
        const result = readLarControlResult(raw);
        if (result) onControlResult?.(DAEMON_SURFACE_ID, result);
      });
      });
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
            if (opts.glassHand) opts.glassHand({ verb: e.verb, args: e.args, act });
            else console.warn(`[daemon] the hand act ${act} placed nothing: this vessel seats no keeper to prove a password`);
            return;
          }
          // NOI LEAVES THE DAEMON ISLAND TOO (noi.lands.the-far-record): the daemon wiki's own kilo crossings and its arrivals'
          // answers home place as the worn face on the vessel's channel (`noiAsk`), as the node vessel places them; read as a
          // `daemon-surface` content ask, the daemon's content fence refuses them `content-mounted-only`.
          const noi = e.listenable === undefined ? null : noiAsk({ verb: e.verb, args: e.args, requestedBy: e.listenable, listenable: e.listenable, ...(e.fromUri !== undefined ? { fromUri: e.fromUri } : {}), origin: e.origin }, bootedAtomKey ? `0x${bootedAtomKey.replace(/^0x/, "")}` : "");
          try {
            if (noi) { void daemon.placeVerb(noi); return; }
            // A PERSON'S SURFACE ACT WEARS THE MOUNTED FACE (the content fence's own reading): a click on the console's born panes
            // presents as the face worn. An ask that a record's text made keeps the bare label, which no provider answers.
            const presenter = e.origin === "surface" && bootedAtomKey ? `0x${bootedAtomKey.replace(/^0x/, "")}` : "daemon-surface";
            void daemon.placeVerb({
              verb: e.verb, args: e.args, requestedBy: presenter, origin: e.origin,
              ...(e.fromUri ? { fromUri: e.fromUri } : {}),
              ...(e.listenable ? { listenable: e.listenable } : {}),
            });
          } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; console.log("[daemon] a daemon surface verb dropped: the island restarts"); }
        });
        const stopPromoteWatch = promoteWiringRef?.watch(bootedEarly);
        if (stopPromoteWatch) held.stood.push({ what: "the promote watcher", down: stopPromoteWatch });
      });
      if (opts.pageLife) {
        const stopPageDrains = opts.pageLife(() => vmManager.requestWikiDrains());
        held.stood.push({ what: "page drain signals", down: stopPageDrains });
      }
      return vmManager;
    },

    afterLive: ({ wikiHandle }) => {
      void pushPromoteSnapshot?.().catch(console.warn);
      // Presence — ephemeral, does not travel via CRDT. The PLACE announces itself, never a face:
      // being-as-place costs nothing civic, so a vessel key is the right thing to be seen by here.
      // Carried in the canonical DID form (`0x` + verifying key) so the field holds what it names.
      wikiHandle?.broadcast({ did: `0x${vesselVerifyingKey}` });
      // No boot pin names the home wiki: the daemon surface stays always-live on its own, and a face's home
      // preference (its own record) selects its wiki at light.
    },
  }, whoExtraCaps);

  const returnLeg = makeSurfaceReturnLeg({
    daemonSurfaceId: DAEMON_SURFACE_ID,
    daemon: () => daemon,
    pool:   () => vmManager,
    // A refused act answers on the same rail an island's answer rides, so the page hears every act it relayed.
    answer: (surface, result) => onControlResult?.(surface, result),
  });

  // The connection snapshot carries the actual mounted document alongside the crossing verdict, so a
  // served page can report which node wiki it rendered instead of treating a live socket as mount proof.
  if (result.wikiHandle) connectionState.setWikiDocUrl(result.wikiHandle.url);

  const bootedFace = social.personaGroupId ?? null;
  // THE VESSEL'S FLOOR PIN on the browser (w26-floor-lane#/the-vessel-pin): the same Nexus the porch read names, the vessel's
  // fixed-title state the boot opened, the genesis floor its island document witnesses, and the live wikis the alert reaches.
  const floorBinding = (baseUrl: string): BrowserFloorBinding => ({
    baseUrl,
    nexusPin: flowNexusFor(baseUrl, { relayUrl, nexus: sovereignNexus ?? carriedCard?.pin.nexus ?? null }),
    home: () => placeDaemonHandle,
    floorKey: () => floorKeyGrant === "stands" ? null : floorKeyGrant,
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
        if (face === bootedFace && bootedAtomKey) await daemon.dropFace(bootedAtomKey);
      },
    },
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
    siblingSeals: () => [...siblingSeats].map(([group, seat]) => ({ group, relation: seat.relation, session: seat.session !== null })),
    onPlaneWaitsMoved: result.assembly.onPlaneWaitsMoved,
    reconnect: () => { if (relayAdapter) relayAdapter.represent(relayAdapter.presentation); },
    connectionState,
    siblingChannel: () => siblings?.status() ?? null,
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
    // The return leg routes each event to the surface that painted its target; the active pointer plays no
    // part, so a switch between the person's act and its arrival never moves the event to another island.
    sendControlEvent: returnLeg.sendControlEvent,
    ports: {
      // The daemon's wiki stands outside the pool, and its island fences what a page reads there (`fenced-port`).
      place: (surface, binding, msg) => {
        const call = pageCallOf(msg);
        if (call !== null) {
          if (portPolicy(binding, surface) === null) return { ok: false, reason: "port-not-granted" };
          void answerPageCall(call, surface === DAEMON_SURFACE_ID ? null : surface, {
            answers: daemon.answers, placeVerb: (placed) => { daemon.placeVerb({ ...placed, origin: "channel" }); },
            guardAsk: (ask) => daemonHolder.guardAsk(ask), requestedBy: `0x${(bootedAtomKey ?? vesselVerifyingKey).replace(/^0x/, "")}`,
          }).then((answer) => opts.onPortMessage?.(binding, surface, answer));
          return { ok: true };
        }
        return surface === DAEMON_SURFACE_ID ? daemonPort(() => daemon.placePort(binding, msg)) : !vmManager.has(surface)
        ? { ok: false, reason: "surface-unknown" } : vmManager.placePort(surface, binding, msg);
      },
      close: (binding) => { vmManager.closePortBinding(binding); daemonPort(() => { daemon.closePortBinding(binding); return { ok: true }; }); },
      wake: async (surface, binding) => surface !== DAEMON_SURFACE_ID && !vmManager.knowsSpec(surface) ? "surface-unknown"
        : portPolicy(binding, surface) === null ? "port-not-granted" : surface === DAEMON_SURFACE_ID ? null : activationRefusal(await wikiActivation.ensureActive(surface)),
    },
    // The mirror boots natively from these names: the core and plugin CIDs its island booted from.
    mirrorInputs: (surface) => surface === DAEMON_SURFACE_ID ? Promise.resolve(daemon.mountInputs()) : !vmManager.has(surface) ? Promise.resolve(null)
      : vmManager.mountInputsOf(surface),
    resend: (surface: string) => returnLeg.resend(surface),
    activeSurface: () => activeSurfaceId,
    openWiki,
    readAddress: (address) => addressInVessel(address, wikisNamed()),
    // The uniform surface-selector: flip the live gate synchronously (mount-then-flip — daemon + the home wiki
    // are already mounted). No reboot — an active-surface change is a projection-gate flip, not a manifest rebuild.
    setActiveSurface: (surfaceId: string) => {
      showSurface(surfaceId);
      // Summoning the daemon: seed its switcher list + persona multitude with the live state so
      // the projected widgets paint a current view the moment the daemon becomes the surface.
      if (surfaceId === DAEMON_SURFACE_ID) { pushSwitcherState(); void pushPersonaState(); void pushCircleState(); }
    },
  };
}

/**
 * The browser's share verdict on both hooks — one decision, announce and access alike.
 *
 * `fedGateOf` reads the federation gate AT EACH DECISION. The Repo takes this config before the spore
 * crossing arms the gate, so a gate passed by value holds the pre-crossing `null` for the vessel's life —
 * and a null gate reads a cross-operator relay as the operator's own node (full device sync).
 *
 * The gate it reads is the whole verdict: the PersonaGroup ring composes onto that gate, never beside it.
 * A SIBLING — a peer the sibling channel proved — never reads as a house member: `siblings` hands it to the
 * sibling gate, the ring's sibling path, and nothing else reaches it.
 */
export function browserShareConfig(relayPeers: ReadonlySet<string>, fedGateOf: () => FederationGate | null, siblings?: SiblingShare | null, vesselOnly?: { has(id: string): boolean }, islands?: { has(id: string): boolean; asksFirst?: AsksFirstFn }, wikiIslands?: { has(id: string): boolean; reach?: ReturnType<typeof wikiIslandReach> }, floorWiki?: { has(id: string): boolean }, hearthDaemon?: { has(id: string): boolean }) {
  // `siblings.aside` carries the dyad's shadow: mesh's one law reads it ahead of the sibling gate.
  // VESSEL-ONLY DOCUMENTS (the secret home, the control document and what it names) reach only this vessel's own DAEMON
  // island: a wiki island renders pages and never needs a custody document, so it never receives one (`wikiIslands`).
  // A VEIL FLOOR'S WIKI SLOT (`floorWiki`) alone reaches a wiki island too: it holds the wiki's own working layer, the vessel's
  // own content, and the wiki island mounts it. It still reaches no relay peer and no sibling.
  // THE HEARTH'S DAEMON WORKING DOCUMENT (`hearthDaemon`, road line `L4f`) alone reaches a relay peer: the own-hearth crossing
  // opened it off the worn face's signed log, this vessel's control record names it as the face's working slot, and the
  // crossing's gate decides it like any plane that crossing opened. A sibling and a wiki island still read none of it.
  // THE WIKI ISLAND'S REACH reads first (`reach`), for a peer neither carrier claims: what the island's mount names, and no other wiki's.
  return shareConfigOf(async (peerId, documentId) => {
    const reached = relayPeers.has(peerId) || siblings?.isSibling(peerId) ? undefined : wikiIslands?.reach?.(peerId, documentId);
    if (reached !== undefined) return reached;
    if (documentId && hearthDaemon?.has(documentId) && relayPeers.has(peerId) && !siblings?.isSibling(peerId)) return federationShareDecision(relayPeers, fedGateOf(), peerId, documentId, siblings ?? null);
    if (documentId && vesselOnly?.has(documentId)) return !relayPeers.has(peerId) && !siblings?.isSibling(peerId) && !!islands?.has(peerId) && (!wikiIslands?.has(peerId) || !!floorWiki?.has(documentId));
    return federationShareDecision(relayPeers, fedGateOf(), peerId, documentId, siblings ?? null);
  }, undefined, islands?.asksFirst);
}
