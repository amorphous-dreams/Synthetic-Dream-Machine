import { faceWho } from "@lararium/mesh/face-who";
import { shutdownComposition, closeCompositionRepo, ownDialPresentation, IslandShutdownCut, closeRefusedComposition, type ShutdownEntry, type ShutdownPhase } from "./composition-shutdown.js";
/**
 * openNodeVessel — local-first Node.js vessel factory.
 *
 * A thin opener over the composable-keel engine. Node supplies the platform atoms (NodeFS storage,
 * sync route behind its face gates, worker_threads pool) and the capability pieces it holds (the inbound
 * gate, the corpus loader, the residual pool/repo verbs, the main-resident BagStowage mechanism).
 *
 * `prepareNodeBoot` builds those atoms + the keel + the boot closures ONCE, and BOTH entry-points
 * run it: the doors differ only in which #has-cap-stack they compose over the one preparation.
 *   - openNodeVessel → composeLararium — a hearth: the base course plus the caps a FACE lifts.
 *   - openNodeHerm   → composeHerm     — a crossroads: the base course plus the caps an HTTP floor
 *     serves. A clear place-owned Herm working layer stands; no sovereign user-wiki pool opens. The daemon stays, and its
 *     registerBags omits the user-wiki bags where no wiki stands.
 * Each stack is declared at its compose site and derived by `composeVessel`; read it there.
 *
 * The node vessel holds no semantic privilege. It carries roads, docks, and sync; live VM state lives
 * in sovereign islands (daemon + wiki). FPI-5 (trim tab): all Node-specific code lives here.
 */
import { provedComposedRelation } from "./composed-relation.js";
import { takeWardTicket, type WardCredential } from "./ward-credential.js";
import { receiptInStore } from "@lararium/mesh/receipt-with-heads";
import { repoHeadsRestAt, restedOnSave } from "./heads-rest.js";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { wornAtOf } from "@lararium/mesh/sealed-doc-store";
import { bootWait } from "@lararium/mesh/boot-wait";
import { answerStore } from "@lararium/mesh/answer-home";
import { composeSealedRest, heldFateLine, refusedFateLine, standDownLine, restOwedWatch, type RestOwed, clearRosterOf, watchCatalogNames, docStorePortCell, mountedDocumentId, sealedBagMap, vesselDocStoreDoor, DOCSTORE_SEAL_VERB, type SealedBag } from "@lararium/mesh/sealed-rest";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { standingSessionSeat, type BookedSession } from "@lararium/mesh/session-sign-book";
import {
  bindSecretHomeRest,
  vesselHeldHomes,
  enrollBesideSecretHome,
  releaseBesideSecretHome,
  standFloorKeyOn,
  floorKeyStandsOn,
  SecretHomeUnavailable,
  type SecretHome,
} from "@lararium/mesh/secret-home";
import { floorRestKey, type HeldRestKey } from "@lararium/mesh/held-rest-key";
import { type SessionOwnChain } from "@lararium/mesh/island-protocol";
import { preparePlaceFace } from "@lararium/mesh/session-face";
import { signAsFaceAtom } from "@lararium/mesh/face-atom";
import { seatMintCensus, capMintsUnpointed } from "@lararium/mesh/mint-census";
import { wikiIslandReach, vesselDocBags, type WikiIslandMount } from "@lararium/mesh/wiki-island-reach";
import { namesTw5Docs, refuseTw5DocsWrite } from "@lararium/mesh/tw5-docs-name";
import { houseCanonIsHousehold } from "@lararium/mesh/kahu-canon-reach";
import { automergeSave, type AutomergeDoc } from "@lararium/mesh/automerge";
import { watchCallTouches, type CallTouches } from "@lararium/mesh/call-touches";
import { awaitCallHeads, type HeadsEnded } from "./call-heads.js";
import { seatNodeCallScope } from "./node-call-scope.js";

/** A summoned panel verb's ward: the ref the CLI parked, spent only on the verb and arguments it was bound to. */
function takeSummonedWard(raw: unknown): WardCredential | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const w = raw as { ref?: unknown; verb?: unknown; args?: unknown };
  if (typeof w.verb !== "string" || !w.args || typeof w.args !== "object") return undefined;
  return takeWardTicket(w.ref, { verb: w.verb, args: w.args as Record<string, unknown> });
}
import { wardRootSigner } from "./ward-signer.js";
import { provenPlaneUrls, registerFacePlanesForRelay } from "./face-plane-registration.js";
import { enabledIntentRelayFaces } from "./intent-relay-ring.js";

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { publishWikiRender, trackedTreeRoots, type RenderFile } from "./render-output.js";
import { larBootstrapPath, larCatalogUrlPath, larHouseRoot, larConfigHome, larWorkspacesHome, larHearthHome, larRealmsHome } from "./vessel-paths.js";
import { readHouseConfig } from "./house-config-read.js";
import { CARRIAGE_RADIUS_TITLE, SIBLING_HERMS_TITLE, configList, configNumber, configValue, type ConfigReading } from "@lararium/mesh/config-defaults";
import { makeConfigCell } from "./config-cell.js";
import { makeLiveConfig, type LiveConfig } from "./live-config.js";
import { createAfterRoll } from "./after-roll-chain.js";
import { basename, dirname, join, relative, resolve as resolvePath, sep } from "path";
import type { Server }                  from "node:http";
import type { HttpFaceDispatcher } from "./http-face-dispatcher.js";
import type { DocHandle, AutomergeUrl, DocumentId, PeerId } from "@automerge/automerge-repo";
import { interpretAsDocumentId, openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { nodeFateStorage } from "./vessel-fate-storage.js";
import { claimStore, type StoreClaim } from "./owned-store.js";
import { NodeWSServerAdapter }          from "@automerge/automerge-repo-network-websocket";
import type { WebSocketServer }         from "isomorphic-ws";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { LarariumVesselOptions, VesselResult, LarOpenPhase } from "@lararium/mesh/lararium-vessel";
import type { FacePlaneUrls, VesselBootstrap, VesselCoreAssembly } from "@lararium/mesh/open-vessel-core";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { DiskMirrorGrant } from "@lararium/mesh/vessel-island-pool-core-door";
import { emptyLarDoc, tiddlerText, ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";
import { nameInCatalog } from "@lararium/mesh/catalog-entry";
import { plainRecord, plainRecordOrNull, plainValue } from "@lararium/mesh/stored-value";
import { editBases } from "@lararium/mesh/canon-under-edit";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import {
  LARARIUM_DOC_URI,
  CATALOG_DOC_URI,
  CROSSROADS_DOC_URI,
  DAEMON_BAG_ID,
  BAG_IDS,
  islandEventPlaced,
  noiAsk,
  NOI_LISTENABLES,
} from "@lararium/mesh/lar-uris";
import { recipeHostFacets, slugFromUri, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { registerCrossroadsPointer } from "@lararium/mesh/who-face";
import { whoFaceCap } from "@lararium/mesh/who-face-cap";
import { materializeSharedLarDoc, crossroadsDocUrl, realmAnnounceDocUrl, publicationDocUrl } from "@lararium/mesh/deterministic-doc";
import { type RealmBagRegistration, RealmBoardGate } from "@lararium/mesh/realm-bag";
import { MEMORY_CUT_SHADOW_READ } from "@lararium/mesh/memory-section";
import { type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { BagStowage } from "@lararium/mesh/bag-residency";
import {
  deriveRegisterBags,
  catalogNamedBags,
  catalogFaceSlotBags,
  wornFaceWikiBags,
  isFaceSlotBag,
  standingDaemonCanonBag,
} from "@lararium/mesh/register-bags";
import { standFaceDaemonCanon } from "@lararium/mesh/face-daemon-canon";
import {
  FACE_CATALOG_BAG_ID,
  faceViewBook,
  makeCatalogView,
  catalogViewOf,
  openFaceCatalog,
  faceCatalogDocUrl,
  facelessWikiWaits,
  FLOOR_WIKI,
  type FloorWikiRefusal,
  liftFaceCatalogEntries,
  catalogEntryHalf,
  standLitFaceCatalog,
  faceCatalogUrlOf,
} from "@lararium/mesh/catalog-view";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { coupleMesh } from "@lararium/mesh/mesh-couple";
import { crystallize } from "@lararium/mesh/crystallization";
import { nexusIdentity, nexusScopeOrThrow, nexusIslandsBelow, type NexusIdentityAt } from "@lararium/mesh/nexus-identity";
import { nexusAidOf, foundingRoster } from "@lararium/mesh/nexus-seal-seed";
import { climbNexusBoards } from "@lararium/mesh/nexus-board-climb";
import { faceAtomKeyFromSeed, type FaceAtomKey } from "@lararium/mesh/face-atom";
import { faceRelationOf } from "@lararium/mesh/face-relation";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import { hatTurn, type HatTurnAnswer } from "@lararium/mesh/hat-turn";
import { fleetRootOf, hatOfMount, litHats, type HatDocs, type HatDress, type LitHat } from "@lararium/mesh/lit-hat";
import { siblingPlaneMounts } from "@lararium/mesh/sibling-plane-mount";
import { carriageFloorDutyOf, type PlaceSigner } from "@lararium/mesh/place-signer";
import { genesisCasCidsFromFloor } from "@lararium/mesh/genesis-intake";
import { provenVesselKeyOf } from "@lararium/mesh/persona-group-ring";
import { wikiSlugOfBag } from "@lararium/mesh/surface-recipe-door";
import { resolveDiskMirrors } from "@lararium/mesh/vessel-island-pool-core-door";
import { gateSweep, type GateSweepSeat } from "@lararium/mesh/gate-sweep";
import { PromoteRefused } from "@lararium/mesh/promote";
import type { FaceMount } from "@lararium/mesh/persona-vault";
import { promoteWiring } from "@lararium/mesh/promote-wiring";
import { promoteWikiItems } from "@lararium/mesh/promote-wiki-items";
import { promotePanelApi, isQuietSnapshot } from "@lararium/mesh/promote-panel-api";
import { promoteMainVerbs } from "@lararium/mesh/promote-main-verbs";
import { promoteBoardDoor } from "@lararium/mesh/promote-board-door";
import { promotions } from "@lararium/mesh/promote-door";
import { promoteBoardRecords, landPromoteAct } from "@lararium/mesh/promote-board";
import { resolveNodeIslandPluginCids, nodeOfferingLookup, logFloorFallback } from "./node-plugin-resolution.js";
import { registerStoreDoorReactors } from "./store-door-registry.js";
import { makeDurableMailbox, type DurableMailbox } from "./vessel-mailbox.js";
import { makeRealmPlane, type RealmPlanesHolder } from "./realm-plane.js";
import { noteVesselRealm, readVesselRealms } from "./edge-board.js";
import { makeEdgeShadowRing, ringDyadDoor, type EdgeShadowRing } from "./edge-shadow-ring.js";
import { floorShadowRing } from "./floor-fleet-lanes.js";
import type { JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { type WikiActivationCap, activationRefusal } from "@lararium/mesh/wiki-activation";
import type { HatIslands, WornWikis } from "@lararium/tw5";
import type { PortHolderMsg } from "@lararium/mesh/record-port";
import type { PortPolicy, PortPlacement } from "@lararium/mesh/port-lease";
import type { DocCensusReading, DocRef } from "@lararium/mesh/doc-census";
import type { HeldSaves } from "@lararium/mesh/sealed-doc-store";
import type { MountManifest } from "@lararium/mesh/open-vessel-core";
import { readDocCensus, type DocCensusDoor } from "./doc-census-door.js";
import { nodePromoteStores, nodePromoteCas } from "./promoted-store.js";
import { casDirForStorage, casFetchReading, corpusCasDirFromEnv, makeNodeCasResolver, type IslandCasData, mirrorGenesisCasFs, installCasSweep, makeRealmPaceCell, readCasPins, hermCasTransitFromEnv, collectSupersededFloors, listCasBlobs } from "./node-cas.js";
import { libraryBlobReader, tendLibrary } from "./library-store.js";
import { shardBlobReader } from "./shard-store.js";
import { boardReleaseManifests, foundingKey, genesisGitOf, heldBlobReader, heldCensus, heldCensusRefusal, heldRederives, holdNamed, holdStagedFloors, holdingRealm, releaseHeld, settleFloorHolds, type HeldHomes, type HoldReading } from "./held-git.js";
import { readGenesisPinCommit } from "./genesis-resolve.js";
import { RECEIVING_REALM, offeredBlobReader, realmTakesOfferings } from "./offering.js";
import { offeringHand } from "./offering-hand.js";
import { OFFERING_FOLD, OFFERING_FOLD_EVENT, foldRealmOf } from "@lararium/mesh/offering-records";
import { breathDirFromEnv } from "./island-breath.js";
import { adoptKahuaPlane, adoptedKahuaUrl, kahuaCatalogEntry } from "@lararium/mesh/kahua-adopt";
import { adoptPromotePlane, adoptedPromoteUrl, adoptPromoteBoard } from "@lararium/mesh/promote-board";
import { workingLayerDocIds, workingLayerDecider, workingLayerDocumentSeatHolds } from "@lararium/mesh/working-layer";
import { edgeLedgerDocUrl } from "@lararium/mesh/deterministic-doc";
import { realmMaintenanceFromBoard } from "@lararium/mesh/cabal-realm-clock";
import { shareConfigOf, type AsksFirstFn } from "@lararium/mesh/federation-gate";
import { wireIdentityOf, seatDialLeg } from "@lararium/mesh/wire-identity-door";
import { seatRepoWear } from "@lararium/mesh/repo-wear";
import { SessionTable, sessionBinding } from "@lararium/mesh/session-contract";
import { protectedDocGuard } from "@lararium/mesh/protected-doc-guard";
import { heavyLoadLine, islandPeersOf, wikiIslandPeersOf, watchDocumentLoads } from "@lararium/mesh/island-repo-door";
import { loadBillBook, type BillPlace } from "@lararium/mesh/load-bill";
import { hermLandings } from "./herm-landings.js";
import { isBagId } from "@lararium/mesh/lar-uris";
import { peerArrivals } from "@lararium/mesh/peer-arrivals";
import { admitGatePinDigest } from "@lararium/mesh/admit-gate-pin";
import { ownEntry } from "@lararium/mesh/stored-value";
import { CATALOG_ENTRY_TIER_FIELD } from "@lararium/mesh/catalog-view";
import {
  SHARE_CONFIG_FILE,
  parseShareFile,
  shareEntryOf,
  shareEntryFields,
  reconcileShareEntries,
  shareEntryTitle,
  type ShareEntry,
} from "@lararium/mesh/share-config";
import { makeBagTierReader } from "./vessel-bag-tier.js";
import type { ShareVerdictRecord, ShareVerdictSink } from "@lararium/mesh/federation-gate";
import type { CapabilityRecord, DyadReader, ReceiptIssuer, RecipePlugins } from "@lararium/mesh/capability-record";
import type { LarVessel } from "@lararium/mesh/lar-vessel";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, islandLiftStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import {
  DaemonRestarting, HOME_WIKI_TITLE, readHomeWikiSlug, HOLD_LIST_TITLE, holdListFilter, holdListWith, holdListWithout, readHoldList,
  MemoryTiddlerStore,
  seedVesselDefaults,
  loadCatalogCorpora,
  composeVerbPlane,
  mempalaceProviderCap, formPalaceProviderCap, daemonVerbProviderCap, telemetryProviderCap,
  recallVerbCap, telemetryVerbCap, captureVerbCap, worldlineVerbCap,
  makeCatalogAccessorOver, liveKahuaFace, KAPAE_EMERGENCY_REASON, PROMOTE_RESTART_REASON,
} from "@lararium/tw5";
import type {
  VesselWikiSlot, DaemonVmCore, DaemonVmHolder, VesselDaemonVm, VesselOrchestration, PlaceInHerm,
  VerbContribution, MempalaceProvider, FormPalaceProvider, DaemonVerbProvider, TelemetryProvider, RecallClient,
} from "@lararium/tw5";
import {
  loadOrMaterializeFloor,
  readGenesisCasManifest, genesisProtectSet, genesisCasDir, readGenesisSeed,
} from "./genesis-artifact.js";
import { foundingRecordLine, readFoundingRecordTruths } from "./genesis-truths.js";
import { engineBlessingLine } from "./engine-blessing.js";
import { computeEngineCid } from "@lararium/mesh/genesis-doc";
import { bootFacePlanes, bootDaemonUrl }               from "./boot-face-planes.js";
import { canonSourceStandsInCheckout, seatHouseCanonFromCheckout, standKahuCanon, kahuHandAtWire, kahuProtectedHolder, kahuStandingBook, protectedDocsOver, watchKahuStanding, type KahuCanonDocs } from "./kahu-realm.js";
import { dialRelationOf, seatDialPeer, unseatDialPeer, type DialRelation, type DialSeatMaps } from "./dial-relation.js";
import { assemblePersonaGroupRing }       from "@lararium/keyhive";
import { armedLight, recardArms } from "./recard-arms.js";
import { fenceReceiptAtStop } from "./stop-receipt-fence.js";
import { daemonGenesisDir, daemonBagsDir, loadLaresConfig, tempConsentedSlugs } from "./lares-config.js";
import type { VesselLogSink } from "./vessel-log-sink.js";
import { faceFolders } from "./face-folders.js";
import { projectionRoots, workspaceRootsOf, workspaceFolders, litFaceDiskMirrors, isPrivateProjectionSlug, FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR, faceRoot, type WorkspaceFolder } from "./bag-paths.js";
import { ensureRealmLabel, healOwnWikis, nameRealm, placeInRealm, readRealmLabels, realmPlacement, settleRealmMoves } from "./realm-labels.js";
import { faceRealmOf, settleFaceFolders } from "./face-realm-folders.js";
import { bagLeavesOf, faceLeafShelf, wikiLeavesOf, type WikiLeaf } from "./wiki-leaves.js";
import { leafPourOf, mintsAtPour, realmLeafOutside, type LeafPour, type PourOutcome } from "./founding-pour.js";
import { ledgerWorkingLayers, ledgerWorkingLayerRealms, privateCabalRealmId, workingLayerSeats } from "@lararium/mesh/working-layer";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import { armCheckoutWatch, armFacePoolWatch, armWorkspaceWatch, pourBehindFloor, tendLitFacePool, CHECKOUT_SEAM, type FacePoolWatch } from "./watch-core.js";
import { ensurePoolTree, healPoolTrees, poolTreeLine } from "./pool-tree.js";
import { islandBaseDoor, islandIngestSubmit, openSyncedTree, poolIngestPorts, workspaceIngestPorts, type BaseRoad } from "./ingest-scan.js";
import { poolHeads } from "./pool-head.js";
import { newRequestId } from "@lararium/mesh/verb-tiddler";
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { mempalaceWaitRoad, orderHandleTurnsToStubs, type HandleTurn } from "@lararium/mempalace";
import { waitBoard } from "@lararium/mesh/nalu";
import { writebackWing, TelemetryUnavailable } from "@lararium/sensorium";
import { DeterministicFederationGate } from "@lararium/mesh/federation-gate";
import { carriageDocUrl, hostingDocUrl } from "@lararium/mesh/deterministic-doc";
import {
  standSiblingChannel,
  siblingRefusalLine,
  type SiblingNetworkAdapter,
  type SiblingChannelStatus,
} from "@lararium/mesh/sibling-channel";
import { groupSecretSealTitle, verifyGroupSecretSeal } from "@lararium/mesh/persona-group-secret";
import { leaseEpochPrefix } from "@lararium/mesh/epoch-lease";
import { CROSSROADS_WIKI_SLUG, DAEMON_WIKI_SLUG, HERM_WIKI_SLUG, hatOfWikiId, hatWikiId, isHermWiki, isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { standHermLayers } from "@lararium/mesh/herm-layers";
import { proposeRestand, holdFloorSettle, settleStagedFloor, type FloorBootMount, vesselFloorCid, floorRemountDecision, type FloorRemount, publishFloorMounts, recordFloorMount, floorCodeMoved, type FloorMountMove, carriedFloorOf, floorPinsOf, floorsHeldOf, genesisFloorCidOf, recipeFloorNexusOf, type CarriedFloor, type FloorNexusPick, type VesselFloorArgs } from "@lararium/mesh/floor-pin";
import { floorReleaseEntriesFromBoard } from "@lararium/mesh/floor-release";
import { floorRequiredBlobIds } from "@lararium/mesh/floor-offering";
import { readFace } from "@lararium/mesh/face-reading";
import { proveFaceFromLog } from "@lararium/mesh/face-boot-proof";
import { adoptKahuaStage } from "@lararium/mesh/kahua-stage";
import { joinFaceDocumentsOnArrival } from "@lararium/mesh/join-face-documents";
import { raiseFaceFrontier } from "@lararium/mesh/face-anchor";
import { heldDocOf } from "@lararium/mesh/persona-act-board";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { nodeHandleBookReading, runRealmBag, runRealmBags, stewardGuard } from "./realm-steward.js";
import { LarEventBusImpl, DEFAULT_RINGS } from "./lar-event-bus-impl.js";
import type { SessionSignDoor } from "@lararium/mesh/capability-record";
import type { SparseFormVector } from "@lararium/mesh/worldline-trajectory";
import type { AntigenRing, FederationGate, FederationPosture, NexusMembership } from "@lararium/mesh/federation-gate";
import type { PeerClass } from "@lararium/mesh/island-protocol";
import type { PersonaGroupIdentityRing } from "@lararium/mesh/persona-group-ring";
import { selfSlotShareDecision } from "./self-slot-share.js";
import { vesselOnlyShareVerdict, vesselOnlyClass } from "./vessel-only-share.js";
import { deviceDaemonDocs, DAEMON_SLOT_PREFIX, floorSlotTitle, type LitDeviceFaces } from "@lararium/mesh/device-daemon-docs";
import { selvesRecordBagOf, selvesRecordOf, selvesRestOf, type SelvesRecordRef } from "@lararium/mesh/persona-selves";
import { vesselOnlyBook } from "@lararium/mesh/vessel-only-book";
import { classDeviceLedgers, readBootTiddlers, vesselPrivateBook, vesselPrivateRelationOpens } from "./vessel-private.js";
import { makeAntigenRingHolder } from "./antigen-ring.js";
import { makePersonaKelRingHolder, carryPersonaKelUpTheGradient } from "./persona-kel-ring.js";
import { vesselDyads, verifiedFleetOfGroup } from "@lararium/mesh/dyad";
import { type LarDid } from "@lararium/mesh/lar-did";
import {
  makeNexusMembership, makeRealmCharterConsult, readCarriedNexuses, liveBoardOpener,
  type NexusMembershipHolder, type SocketBinding, type CarriedNexusReading,
} from "./nexus-carriage.js";
import { readHearthDialPin } from "./hearth-dial-pin.js";
import { nodeNexusStandsAt } from "./nexus-standing.js";
import { rollQuorumLeaseOnBoard } from "./lease-rekey.js";
import { leaseCharterOf } from "./lease-charter.js";
import { selectHeldQuorumSigners } from "./held-quorum.js";
import { readBulbArtifact, type BulbArtifact } from "./bulb.js";
import { hermRealmShoreBooks, publicCasShore } from "./bulb-read-face.js";
import { mountFloorPorch, releasedFloorCids } from "./floor-porch.js";
import { readNexusDoc } from "./nexus-doc.js";
import { makeSealedPlaneRegistry } from "./plane-seal.js";
import { registerSealedCarrier } from "./seal-carrier-federation.js";
import { makeBagTracker } from "./bag-tracker.js";
import { startCarriageRelay, type CarriageRelay } from "./carriage-relay.js";
import { makeCarriageLog } from "@lararium/mesh/carriage-log";
import { placeSignerKeyAt, type PlaceKelEvent } from "@lararium/mesh/vessel-kel";
import { CARRIAGE_LOG_FILE, fileCarriageJournal } from "./carriage-log-file.js";
import { openRelayGateSeed } from "./relay-gate-seed.js";
import { maybeStartNexusClientDial, type NexusClientDial } from "./nexus-client-dial.js";
import { gateLegs, gateSessionSettles, seatGateLeg } from "./wire-legs.js";
import { nodeDialSocket } from "./node-dial-socket.js";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { loadFaceAnchorOfGroup, keepFaceAnchorOfGroup } from "./face-anchor-store.js";
import { raiseAnchorFromSlots } from "./lease-observation.js";
import { readFacePersonaRecords, proveSiblingFromRest, SIBLING_PLANE_USE } from "./persona-act-store.js";
import { personaGroupDigest } from "./persona-group-file.js";
import { CustodyLocked, WardNeedsFreshUnlock } from "./custody-holder.js";
import { servesFaceOfGroup, standingCustody, custodyFloorKeyDoor, unlockedFaceOrdinals, watchCustodyOpened } from "./custody-seat.js";
import { joinedFaceAuth, type JoinedFaceAuthPorts } from "@lararium/mesh/joined-face-auth";
import { drainPlans, faceLives, type FaceLives, type FaceLit, type FacesClosed, type LightAnswer } from "@lararium/mesh/face-lifecycle";
import { adoptFirstLit, composeRefusalHearing, faceLight, refusedHoldEntries, settleFaceSaves, type ComposedFace } from "./face-light.js";
import { fleetLineageOf } from "./fleet-lineage.js";
import { hearthGatePins, hearthNameOf, chooseHearthDial, fileHearthPins, type HearthDialChoice } from "./hearth-gate-pins.js";
import { certifyFounderAt, composeDialPresentation } from "./dial-presentation.js";
import { dialAnchorCell, nodeSessionDoor } from "./uds-session-door.js";
import { SessionSignBook } from "./session-sign-door.js";
import { faceProofSubjectRef, placeProofSubjectRef } from "@lararium/mesh/face-proof-subjects";
import type { UdsSessionDoor } from "./uds-channel.js";
import { hexToBytes as carriageHexToBytes } from "@lararium/mesh/crypto";
import { type MeshPalaceDoc } from "@lararium/mesh/mesh-palace";
import { type FlowPullResult } from "@lararium/mesh/flow-read-client";
import { gateReadingsFor, layStatementOn, flowFloorPinAt, vesselCarriagePull } from "./herm-carriage.js";
import { readKeptAdmitBundles } from "./admit-bundle.js";
import { readCasBlobFromFs, readVerifiedCasBlobFromFs, shelfOrHeld } from "./node-cas.js";
import { checkoutFloorPorts, checkoutFloorStands, cutCheckoutFloor, restampCheckoutFloor, floorCodeFieldsOf, lastVerifiedCheckoutFloor, type FloorMember } from "./checkout-floor.js";
import { houseFloor } from "./house-floor.js";
import { builtHouseSource, checkoutMoves, sourceAheadOf } from "./house-source.js";
import type { FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { makeSourceCapture, type SourceCapture } from "./capture/capture-source.js";
import { VesselIslandPool, NODE_WIKI_ACTIVATION_CAP } from "./vessel-island-pool.js";
import { makeHoldBudgetCell } from "./hold-budget-cell.js";
import { wikiSwitchVerb } from "./wiki-switch-verb.js";
import { runFlow } from "./flow-run.js";
import { faceRecordDoor } from "./face-record-door.js";
import { composedWords, faceStandsAfter, wakeHat } from "./hat-wake.js";

// Node advertises held wikis BESIDES the daemon bag (resource-rich vessel). Every face's hold list rides one budget the
// herm wiki's `$:/config/lares/wiki/hold-budget` record sets (default `HOLD_BUDGET_DEFAULT`, ten); the cap refuses by name past
// it and drops no hold. The `holdBudgetCell` inside `openNodeVessel` holds the last reading.
/** The daemon wiki's working slot (sealed-store#/owed, U1). */
const DAEMON_WORKING_SLOT = wikiSlotUri("daemon", "working");

import { larSealHome, larStructurePalaceDir, larFormPalaceDir, memorySensoriumDir, meshSensoriumDir, larContentDir, sensoriumDir }  from "./vessel-paths.js";
import { makeFormPalace, type FormPalace, makeStructurePalace, type StructurePalace }  from "./sensorium.js";
import { readCoupling } from "./sensorium-coupling.js";
import { readCohere } from "./sensorium-cohere.js";
import { readJing } from "./sensorium-square.js";
import { extractSignalFromTarget } from "./sensorium-signal.js";
import {
  rosterSensoria, inspectSensorium, buildEphemeralSensorium, promoteSensorium,
  retireSensorium, unRetireSensorium, purgeSensorium, reconcileSensorium, reconcileAllSensoria,
} from "./sensorium-lifecycle-verbs.js";
import { makeRecallHolder, type RecallHolder } from "./recall-holder.js";
import { holderJobWaitRoad, listContentDrawers, makeContentPalace, type ContentPalace } from "./sensorium.js";
import { multiGraphRecall, makeFormSearch, makeStructureSearch }  from "./sensorium-recall.js";
import { waitHandle, resolveBootDoc, seatSealedRest } from "./repo-helpers.js";
import { actReleaseAsks, makeChildProcessDocLoadProbe, quarantineDoc, quarantineMoveLine, recoverCleanTail, releaseAskLine } from "./doc-load-probe.js";
import { listFaceOrdinals, listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { openOutboxKey } from "./outbox-key.js";
import { sweepFoundingSeeds } from "./face-atom-store.js";
import { readFaceMount } from "./worn-mount.js";
import { openDaemonVm }                    from "./open-daemon-vm.js";
import { standDaemonIsland }               from "./daemon-island-reopen.js";
import { repoPersonaSelvesPlane }          from "./persona-selves-plane.js";
import { makeSeatSettler, type SeatDutiesAnswer } from "./seat-settle.js";
import { islandAsk } from "./daemon-island-ask.js";
import { promoteActGate, type PromoteActGate } from "./promote-act-gate.js";
import { askIslandMemory, askIslandVerb, askSeatDuties, IslandVerbRefused, type IslandAsk } from "./island-verb-ask.js";
import { islandAskRefusal, tapInboundDocs, ISOLATE_ENGINE } from "./engine-watch.js";
import { fallAwareProbeDoors, heldBackReason, heldInFlight, holdBackStorage, readEngineFalls, type ProbeDoors } from "./engine-fall.js";
import { ROUTING_ARG_MALFORMED, routingObject, routingString } from "./routing-arg.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { BAG_PROJECTED_LISTENABLE, projectedFolderOf } from "./journal-append-gate.js";
import { CANON_EDITS, canonDrawnOver, type SettledMark } from "./settled-mark.js";
import { SHORE_VERB, flushEveryShore, shoreFlushStandDown, type ShoreFlushReading, type ShoreIslandAsk } from "./shore-verb.js";
import { faceCanonThroughState } from "./commands/kahua.js";
import type { BackupDoor }                from "./face-bundle-cut.js";
import { readLocalPersonaKelChain }       from "./local-persona-kel.js";
import { runEdgeSeatFacts, runEdgeSeatMarks, fleetRaisesOf, EdgeSeatError, type WornFleet } from "./commands/edge-seats.js";
import type { PersonaSelvesPlane, SealedActContext } from "./sealed-acts.js";

/** The hearth dial a custody act reads: `SealedActContext.walk`, lent by the standing composition. */
export type WalkDialReading = NonNullable<SealedActContext["walk"]>;
/** The store a hosting roll lands on: `SealedActContext.hosting`, lent by the standing composition. */
export type HostingDoor = NonNullable<SealedActContext["hosting"]>;
import {
  makeResidencyStatsReactor,
  makeVesselResidency, type VesselResidency,
} from "@lararium/tw5";   // residency stats — the lone read that stays main-resident; the shared residency/pool-wiring factory
import { loadVesselIdentity, vesselPlaceSignerDoor, loadPersonaGroupRootVerifyingKey, listPersonaRoots, sovereignStands } from "./node-vessel-identity.js";
import { socketsNoLongerHeld, ownPlacePosture, sameOperatorStands, seatedDeviceKey, type PlaceClass, type SeatedPresenter } from "./socket-sorter.js";
import { faceGateServer, gateSessionRegistry } from "./face-gate-server.js";
import { gateSyncServer, type GateSyncSocket }    from "./gate-sync-server.js";
import { vesselAdmitReader, vesselGate, type VesselGateDeps } from "./vessel-gates.js";
import { gateShadowRing, type FaceDeviceReading } from "./gate-shadow-ring.js";
import { faceDeviceBook }                        from "./face-device-book.js";
import { faceFleetViews, bridgeBooks }                from "./face-fleet-view.js";
import { heldRootHoldings }                      from "./face-root-holdings.js";
import { gateGrantRing }                         from "./gate-rings.js";
import { readFaceJoinRecord, readFaceAddressSecret } from "./fleet-join-custody.js";
import { openVesselSecretHome } from "./secret-home-store.js";
import { gateMemoryRecords }                        from "./gate-memory-records.js";
import { custodyGateDoor }                       from "./custody-seat.js";
import { intentRelayService, type IntentRelayService } from "./intent-relay.js";
import { resolveIntentRelayFace } from "./intent-relay-face.js";
import { vesselFloorKeyDoor, loadPlaceKelChain, loadPlaceAid, placeReadingWatch, makeNodePersonaPetnameStore } from "./node-vessel-identity.js";
import { writeFaceLabel, keepFaceBases, readFaceLabel, faceSiteOf, type IslandKeptDoc, type KeptDoc } from "./face-labels.js";
import { islandKeptDoc } from "./face-bases-reader.js";
import { REST_READS_BYTES, flushRepoAndDoor, islandHearsWhatItOpened, restDoorOf, seatRestDoor } from "@lararium/mesh/rest-door";
import { standRelay } from "@lararium/mesh/relay-release";
import { placeSessionCell, type PlaceWorn } from "./place-session-cell.js";
import { hearthFloorPins }                       from "./hearth-sovereign-pin.js";
import { hearthFloorProof }                      from "./hearth-floor-claims.js";
import { readKeptHearthFloorPins }               from "./hearth-floor-pin-store.js";
import type { FlowGateArgs, FlowReadGate }  from "./flow-read-face.js";
import {
  deriveGateBundle,
  sovereignGateRoot,
  floorGateRoot,
  sovereignRoute,
  floorRoute,
  type GateBundle,
} from "@lararium/mesh/gate-bundle-door";
import { storedWithdrawals } from "@lararium/mesh/gate-withdrawal-store-door";
import { memoryBackedWithdrawals, type GateWithdrawalMemory, type GateSession, type GateSessionTable } from "@lararium/mesh/face-gate-door";
import { SOVEREIGN_SYNC_ROUTE } from "@lararium/mesh/admit-gate-pin";
import { FLOW_SOCKET_ROUTE } from "@lararium/mesh/flow-read-client";
import { cosignPortWitness, WARD_WITNESS_CLOSED } from "@lararium/mesh/ward-cosign-gate";
import { placeCarriedNexuses, unionReadings }      from "./vessel-raise.js";
import { landEveryHostingAct }                    from "./commands/host.js";
import { loadNodeWardCosignPort }                  from "./commands/intent.js";
import { listWalkRecords }        from "./node-walk-store.js";
import { storeDoorReactors, awaitOnRolled }       from "./store-door-verbs.js";
import { custodyHandStoreWiki }                       from "./hand-store-wiki.js";
import { carriedSet, contractedInto, readCarriedCharters }       from "./carried-set.js";
import { composeLararium, composeHerm, carriageStack, type MeshSelf } from "./node-caps.js";
import { PLANE_LABELS } from "@lararium/mesh/plane-labels";
import { shoreInbound } from "@lararium/mesh/prototype-key-shore-door";
import { vesselMountFloorCid } from "@lararium/mesh/floor-pin";
import { casReferences } from "@lararium/mesh/cas";
import type { CanonLayerAnswer } from "@lararium/mesh/canon-offer";
import { nodeEngineServing, seedFollower } from "./seed-follow.js";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { nodeFloorPorts } from "./commands/floor.js";

/** The genesis dir when a caller sites none — resolves through the composable genesis cap
 *  (`LAR_GENESIS` → `<root>/config/config.json` → repo-relative `<corpus>/genesis`). Genesis stays
 *  checked-in-by-default, so a no-config boot reads the repo's tracked seed. */

function defaultGenesisDir(): string {
  return daemonGenesisDir();
}

/** FNV-1a 32-bit over a string → a STABLE non-negative index label. Deterministic per axis-id, so
 *  the SAME axis id maps to the SAME index in EVERY turn's vector — the cross-turn alignment a sparse
 *  form-vector needs. (A dense global basis index would be exact, but the stored `document` does not
 *  carry it — see parseFormVector; this keeps the axis IDENTITY instead of discarding it.) */
function axisIdToIndex(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;   // unsigned 32-bit
}

/**
 * Pull a sparse form-vector out of a form-store entry's stored `document` (the move-space position
 * the worldline-trajectory read joins). The python store keeps the dense embedding internally; the
 * JSON `document` carries the axis activation. The host fetches this node-side (the form store is a
 * node child_process the worker can't reach) and SHIPS it to the in-VM trajectory read. An absent /
 * unparseable document yields null (the worker keeps the turn's TIME slot, form null). The node-side
 * reads live here; the trajectory read itself runs in the sovereign worker.
 *
 * The stored `document` carries `axis_activation` as an axis-ID-KEYED map (`{ "voice:council": 0.9, … }`).
 * Each key IS the axis identity — it MUST determine the sparse index, else two turns whose active-axis
 * SETS differ get misaligned indices (a positional counter maps `voice:council`→0 in one turn and →1 in
 * another, silently corrupting every cross-turn comparison). We derive a stable index per axis-id so the
 * axis KEY survives. When the encoder's canonical `form_vector` rides the document (the exact indices),
 * we prefer it verbatim.
 */
export function parseFormVector(document: string): SparseFormVector | null {
  try {
    const obj = JSON.parse(document) as Record<string, unknown>;
    // Preferred: the encoder's canonical sparse vector, if the store persisted it — exact basis indices.
    const fv = obj["form_vector"];
    if (fv && typeof fv === "object") {
      const rec = fv as Record<string, unknown>;
      const idx = rec["indices"];
      const val = rec["values"];
      if (Array.isArray(idx) && Array.isArray(val) && idx.length === val.length
          && idx.every((n) => typeof n === "number") && val.every((n) => typeof n === "number")) {
        return { indices: idx as number[], values: val as number[] };
      }
    }
    const act = obj["axis_activation"];
    if (act && typeof act === "object") {
      const entries = Object.entries(act as Record<string, unknown>).filter(([, v]) => typeof v === "number");
      if (entries.length === 0) return { indices: [], values: [] };
      // Index by the axis KEY (not by position) so the identity survives + aligns across turns; sort
      // by the derived index so the pairing stays deterministic.
      const pairs = entries
        .map(([k, v]) => [axisIdToIndex(k), v as number] as const)
        .sort((a, b) => a[0] - b[0]);
      return {
        indices: pairs.map(([i]) => i),
        values: pairs.map(([, v]) => v),
      };
    }
    return { indices: [], values: [] };
  } catch {
    return null;
  }
}

/**
 * Upstream's NodeWSServerAdapter declares ready only on its FIRST client
 * connection — un-pono for a local-first vessel: readiness reads from local
 * state (the server listens), never from a peer's arrival (no global now).
 * Upstream's own CLIENT adapter force-readies on a 1s timer for the same
 * reason. Without this, a zero-client vessel parks every storage-miss
 * repo.find() at networkSubsystem.whenReady() and the island→main→island
 * doc relay deadlocks silently (no reply, not even doc-unavailable).
 */
export class ListeningWSServerAdapter extends NodeWSServerAdapter {
  /** The socket whose message the adapter reads right now, or null between messages: the adapter announces a joining
   *  peer before it files that peer's socket, and the leg's seat reads the arrival's session here (`wire-legs`). */
  arriving: unknown = null;
  override receiveMessage(...args: Parameters<NodeWSServerAdapter["receiveMessage"]>): void {
    this.arriving = args[1];
    try { super.receiveMessage(...args); } finally { this.arriving = null; }
  }
  private resolveConnected!: () => void;
  private rejectConnected!: (reason: unknown) => void;
  readonly connected = new Promise<void>((resolve, reject) => { this.resolveConnected = resolve; this.rejectConnected = reject; });
  override isReady(): boolean { return true; }
  override whenReady(): Promise<void> { return Promise.resolve(); }
  override connect(...args: Parameters<NodeWSServerAdapter["connect"]>): void {
    try { super.connect(...args); } catch (error) { this.rejectConnected(error); throw error; }
    this.resolveConnected();
  }
}

/** @see LarOpenPhase in @lararium/mesh */
export type NodeOpenPhase = LarOpenPhase;

/**
 * What the operator ASKS this vessel to stand as — the first argument `standAs` weighs.
 *
 * A vessel composes by what it EARNS, never by a type it declares: every one stands as a herm and lifts to a
 * hearth when a face stands. So this DECLINES the lift ("herm" — a public crossroads meant to stay faceless)
 * or leaves it open; it never selects a different kind of thing.
 *
 * The word "recipe" belongs to the pinned WIKI's composition and to nothing else.
 */
export type AskedStanding = "lararium" | "herm";

export interface NodeVesselOptions extends LarariumVesselOptions {
  /**
   * The route of the unlock act that stands this composition (seat-harness#/the-ward), handed in as an argument: the composition's
   * boot dial alone may issue the founder's certificate at a new scope under it, and drops it once that dial settles.
   */
  readonly bootWard?: WardCredential;
  /** Settles once the vessel's door serves its callers: the start's housekeeping waits on it. Absent, it runs as soon as it may. */
  readonly doorsOpen?: Promise<void>;
  /**
   * The boot's log sink (`vessel-log-sink`): once the daemon island stands it takes the sink's records into the worn face's
   * daemon temp layer, and each island restart replays the whole ring (a re-opened temp layer stands empty). Absent: the
   * vessel's console stays the flat log alone.
   */
  readonly shoreLog?: Pick<VesselLogSink, "attach" | "replay">;
  /** Hear once the herm stands, and whether it woke on the place's working layer (`edits`): the socket's doors read through it. */
  onHermStands?: (place: PlaceInHerm, edits: boolean) => void;
  portPolicy?: PortPolicy;
  onPortMessage?(binding: string, islandKey: string, msg: PortHolderMsg): void;
  storageDir: string;
  wss:        WebSocketServer;
  catalogUrl?: string | null;
  /** Directory holding the BAKED GENESIS SEED (island + cas). */
  genesisDir?: string;
  /** The corpus root this vessel boots from (the caller's `--root`). Disk projections follow the house root instead:
   *  `<LAR_ROOT>/faces` and `realms`, beside sourced working mirrors. */
  rootDir?: string;
  /** HTTP server the Herm's FLOW-map read-face serves over (required for openNodeHerm). */
  httpServer?: Server;
  /** Optional sole request dispatcher for production face composition. */
  dispatcher?: HttpFaceDispatcher;
  /** This vessel's mesh standing — derived once via deriveMeshSelf. Present → it self-announces,
   *  self-peers, re-ranks by proximity + drifts r (a Lararium carries ALONGSIDE its wiki-full core; a
   *  Herm IS its carriage). Absent → a leaf that only carries what it pulls. */
  meshSelf?: MeshSelf;
  /** Carriage pull cadence (ms) — tuning, kept separate from membership. */
  /** STAND the herm's relay port: siblings of a PersonaGroup leave persona-KEL drops on it over plain HTTP, and every
   *  WebSocket upgrade meets silence. The port the relay BINDS (0 → an OS-assigned free port; a Pi deployment pins a
   *  stable one). ABSENT (and `LAR_HERM_RELAY_PORT` unset) → NO relay port stands (provably inert). */
  standCarriageRelayPort?: number;
  /** The peer node's `/ws` URL (Socket A, cleartext CRDT) this vessel DIALS to sync — the same-operator device
   *  breath. ABSENT → NO client adapter mounts, NO dial, zero change (provably inert). */
  joinSyncUrl?: string;
  /** The DIALED hearth's verifying-key hex, pinned out of band and NEVER trusted from the wire: the island anchor a
   *  joinee resolves its Nexus under. The dial itself reads its full gate pin
   *  from the pair index (house ruling "The admit's gate pin"), never from this key. */
  joinGatePubKey?: string;
  /** The pinned relay addresses of the HERMS this vessel's PersonaGroup siblings meet through
   *  (`ws://host:port#<gate key hex>`, two or more under distinct gate keys for tolerance) — a device of a fleet
   *  that reaches its siblings by dialing out (`docs/pono/identity-slot-policy#/the-leaf-taxonomy`). PRESENT and a
   *  face stands → the vessel stands its sibling channel (`standSiblingChannel`, the one composition the browser
   *  vessel calls too) over every one, and pulls its KEL successor drops off every one. ONE herm stands it
   *  DEGRADED: withholding cannot be tolerated through one herm, said on every dial and in `siblingChannel()`. An
   *  address that pins no gate key refuses the channel, said alike. Either way the rest of the vessel boots.
   *  ABSENT (and the house's `$:/config/lares/mesh/sibling-herms` setting empty) → no sibling channel stands. */
  siblingHerms?: readonly string[];
  /** OPTIONAL doc URL the dial-out `repo.find()`s once mounted. Absent → the document the admit named beside its pin
   *  (`fleet join answer --doc-url`, kept by the landing: hearth-dial-pin.ts); neither → the vessel syncs only docs it
   *  already knows. */
  joinDocUrl?: string;
  /**
   * The session table and binding the dial's face session opens on (`composeDialPresentation`). Absent → the vessel
   * makes the dial's own table (`@lararium/mesh/session-contract`, one per boot) and opens a "socket" binding.
   */
  dialSessions?: Pick<Parameters<typeof composeDialPresentation>[0], "table" | "binding" | "profile">;
  /** THE WIRE PROBE — an injectable sink over every share verdict this vessel answers and every sync message
   *  its Repo generates or receives. ABSENT (and `LAR_WIRE_LOG` unset) → nothing wraps the policy and nothing
   *  listens; the boot behaves exactly as it did (provably inert). A witness arms it to read WHERE a document
   *  enters or leaves a peer's sync session. */
  onShareVerdict?: ShareVerdictSink;
  /** The floor this composition stands on. Given: the composition uses its claim and never releases it, so the
   *  caller composes again on the same floor after a `teardown`. Absent: the composition stands its own floor and
   *  releases it when it tears down or refuses. */
  floor?: NodeFloor;
  /** The private entries this composition reads. `null` composes at the FLOOR: no reader runs, so no private entry is
   *  read and nothing private is minted. Absent: the seated custody's entries when this process holds its vessel key,
   *  the floor otherwise. */
  sovereign?: SovereignReaders | null;
  /** THE OPERATOR ASKED A HERM (`--recipe herm`): a public crossroads that never unlocks. It derives no floor key and
   *  registers no floor entry, whatever its custody reads (the-veil-ladder#/the-base-model, in-house ruling 7). */
  askedHerm?: boolean;
}

/**
 * THE FLOOR A COMPOSITION STANDS ON — the vessel's one claim on its store, held for the process's life.
 *
 * A composition (the Repo, the gate, the daemon island, every closure a boot builds) stands on a floor and
 * tears down off it; the floor's rendezvous name answers throughout, so a caller that reaches the vessel between
 * two compositions waits on the name instead of meeting a refused socket. The floor reads no private entry.
 */
export interface NodeFloor {
  readonly storageDir: string;
  readonly storeClaim: StoreClaim & { readonly holder: "vessel" };
  /** Free the store's name. Idempotent. */
  readonly release: () => Promise<void>;
}

/**
 * THE SOVEREIGN SEAM — every private carrier entry a composition reads, behind one object. A composition handed
 * `null` reads none of them: it stands at the floor, faceless and carrying, and every sovereign act waits.
 */
export interface SovereignReaders {
  readonly faceMount: (storageDir: string) => ReturnType<typeof readFaceMount>;
  readonly personaRoots: () => ReturnType<typeof listPersonaRoots>;
  readonly walkRecords: () => ReturnType<typeof listWalkRecords>;
  /** The vessel's outbox key, minted into its hot entry on the first ask and opened on every later one (`outbox-key`). */
  readonly outboxKey: (face: number) => Promise<Uint8Array>;
}

/** The sovereign entries, read and written through the custody seated in this process (`custody-seat`). */
export function seatedSovereignReaders(): SovereignReaders {
  return { faceMount: (dir: string) => readFaceMount(dir, { refuse: "throw" }), personaRoots: listPersonaRoots, walkRecords: listWalkRecords,
    outboxKey: openOutboxKey };
}

/**
 * THE LATE DIAL'S ONE FLIGHT. A board change and the after-roll hook both ask for the late dial, unserialized, and the
 * dial's choice awaits before it stands: each ask that read "no dial" would stand its own client adapter, and only the
 * last one the vessel keeps is ever stopped. One flight answers every ask while it runs; an ask once the dial stands,
 * or once the vessel stands down, stands nothing; `stand` reads `live` again after each of its awaits.
 */
export function lateDialOnce(deps: {
  /** A dial already stands. */
  readonly standing: () => boolean;
  /** The vessel stood its dial down: nothing stands after it. */
  readonly tornDown: () => boolean;
  /** Stand the dial; `live` answers false once a dial stood or the vessel stood down, and the stand then stands nothing.
   *  `nexusAid` names the Nexus a take's route answers for. */
  readonly stand:    (live: () => boolean, ward?: WardCredential, nexusAid?: string) => Promise<void>;
}): (ward?: WardCredential, nexusAid?: string) => Promise<void> {
  let flight: Promise<void> | null = null;
  let flightWard = false;
  const live = (): boolean => !deps.standing() && !deps.tornDown();
  return (ward, nexusAid) => {
    if (!live()) return Promise.resolve();
    // A TAKE'S ROUTE IS NEVER DROPPED SILENTLY: a take that joins a dial already in flight with no route of its own refuses by
    // name, since that dial cannot issue the founder's certificate the take's route would (seat-harness#/the-ward).
    if (flight !== null && ward !== undefined && !flightWard) return Promise.reject(new WardRefused("ward-dial-in-flight", "a dial with no ward route stands in flight; take again once it settles"));
    if (flight !== null) return flight;
    const mine: Promise<void> = Promise.resolve().then(() => deps.stand(live, ward, nexusAid)).finally(() => { if (flight === mine) { flight = null; flightWard = false; } });
    flight = mine;
    flightWard = ward !== undefined;
    return mine;
  };
}

/**
 * One late stand of a take's re-present. With a hearth to dial, the dial carries the take's route (the founder's certificate at
 * that Nexus issues inside it). With none, the route is never dropped silently: it certifies the founder at the TAKEN Nexus,
 * where a kept bundle there names no sync url (seat-harness#/the-ward). One ward answer, one act: no other kept Nexus takes a
 * certificate under it. A route naming no Nexus, or a Nexus that neither the dial nor a no-url bundle answers for, certifies
 * nothing and refuses `ward-route-unspent`. With no route and no hearth it does nothing, and a
 * closed stand does nothing; `live` reads again before the certificate's await.
 */
export async function standLateTake<C extends { readonly syncUrl: string | null }>(deps: {
  readonly choose:  () => C;
  readonly live:    () => boolean;
  readonly dial:    (choice: C, ward?: WardCredential) => Promise<void>;
  /** The kept admit bundles, read at the moment of the stand. */
  readonly kept:    () => ReadonlyArray<{ readonly aid: string; readonly syncUrl?: string | null }>;
  readonly certify: (nexusAid: string, ward: WardCredential) => Promise<void>;
}, ward?: WardCredential, nexusAid?: string): Promise<void> {
  const late = deps.choose();
  if (!deps.live()) return;
  if (late.syncUrl !== null) return deps.dial(late, ward);
  if (ward === undefined) return;
  if (nexusAid === undefined) throw new WardRefused("ward-route-unspent", "the take's route names no Nexus to certify at, and the late choice dials no hearth");
  const taken = deps.kept().find((k) => !k.syncUrl && k.aid.toLowerCase() === nexusAid.toLowerCase());
  if (!deps.live()) return;
  // THE ROUTE NEVER GOES UNSPENT IN SILENCE: a taken bundle that names a hearth the choice does not dial, or a Nexus no kept
  // bundle names, leaves nothing to certify, and the take reads its reason instead of `represented`.
  if (!taken) throw new WardRefused("ward-route-unspent", "the taken Nexus keeps no bundle without a sync url, and the late choice dials no hearth for it");
  await deps.certify(taken.aid, ward);
}

/**
 * Stand the floor: bind the store's rendezvous name before any Repo opens (`claimStore`) and hold it. Every
 * caller that reaches the name from here on waits on this vessel; a direct act mid-flight is waited out, and
 * another vessel on this store refuses by name.
 */
export async function standNodeFloor(storageDir: string): Promise<NodeFloor> {
  const storeClaim = await claimStore(storageDir, {
    holder: "vessel", awaitDirect: true,
    onAwait: (heldBy) => console.log(`[lararium] the store waits on a direct act before this vessel opens it: ${heldBy}`),
  });
  console.log(`[lararium] this vessel holds its store at ${storeClaim.socketPath}`);
  // THE HAND'S RELEASE ASKS: under this claim and before any Repo opens, each word the hand rested (`lares vessel release`)
  // acts here and burns; a stand with no ask moves nothing.
  for (const acted of actReleaseAsks(storageDir)) {
    console.log(`[lararium] ${releaseAskLine(acted)}`);
    if (!acted.ok) console.log("[lararium] <<~ lares vessel read>>");
  }
  let released: Promise<void> | null = null;
  return { storageDir, storeClaim, release: () => (released ??= storeClaim.release()) };
}

/** Each resource names the ownership boundary where it closes. */
type Stood = ShutdownEntry[];

/** What a wear answers: the pointer moved; the face did not dress, and the herm stands alone; or this composition cannot turn, and the
 *  vessel composes whole. */
export type WearAnswer = HatTurnAnswer | { readonly whole: string };

/** A bootstrap's planes for one face, whole or none: some standing and others absent names a half-finished founding, and guessing which
 *  half to trust would confuse one face with another. */
function facePlanesWhole(planes: ReturnType<typeof bootFacePlanes>): FacePlaneUrls {
  const { identitiesUrl, circlesUrl, sessionsUrl, intentsUrl, personaUrl, personaBagId } = planes;
  const held = [identitiesUrl, circlesUrl, sessionsUrl, intentsUrl, personaUrl, personaBagId].filter(Boolean).length;
  if (held > 0 && held < 6) {
    throw new Error(
      `[lararium] the face this vessel carries reads TORN — some social planes stand and others do not.\n` +
      `  missing: ${[!identitiesUrl && "the identities plane", !circlesUrl && "the circles plane", !sessionsUrl && "the sessions plane", !intentsUrl && "the intents plane", !personaUrl && "the PersonaGroup plane", !personaBagId && "the PersonaGroup sentinel"].filter(Boolean).join(", ")}\n` +
      `  Re-light the face (\`lares persona new 0\`) rather than booting on half of one.`,
    );
  }
  return {
    ...(identitiesUrl ? { identitiesUrl } : {}),
    ...(circlesUrl    ? { circlesUrl }    : {}),
    ...(sessionsUrl   ? { sessionsUrl }   : {}),
    ...(intentsUrl    ? { intentsUrl }    : {}),
    ...(personaUrl    ? { personaUrl }    : {}),
    ...(personaBagId  ? { personaBagId }  : {}),
  };
}

export interface NodeVesselResult extends VesselResult<VesselIslandPool, DaemonVmCore> {
  /** THE CAPABILITY RECORD this vessel handed its islands, read as they read it: the members standing now. */
  readonly islandCaps: Readonly<CapabilityRecord>;
  /** The floor's rest key as this composition began with it: `stands` on an unlocked vessel, else the floor's refusal. */
  readonly floorKey: "stands" | "vessel-locked" | "floor-unkeyed";
  /** The checkout cut or fallback this composition currently stands on, with its refusal. */
  readonly floorStanding: () => string | null;
  /** Settles once the lit face's home-preference read ends: `activeWikiId` then names the wiki it opened, or the boot's own
   *  where none stands or its wiki refused. Settles at once where no face lit. */
  homeWikiSettled: () => Promise<void>;
  restartWiki: (wiki: string) => Promise<void>;
  /** The promote and kapae session acts in flight: main begins each one, the channel ends it once the reply left. */
  promoteActs: PromoteActGate;
  restartDaemonIsland: (reason: string) => Promise<{ restarts: number }>;
  daemonIslandState: () => Promise<{ restarts: number; leg: string }>;
  lightFace: (ordinal: number) => Promise<LightAnswer | void>;
  dropFace: (ordinal: number) => Promise<void>;
  /** THE WORN FACE's ordinal (the mounted face, lit), or null at the floor: the AI seat acts as it alone (`seat-hand`). */
  mountOrdinal: () => number | null;
  /** EACH HAT REACHED BY NAME: the ordinals of the sibling faces lit beside the mount, each with its own place session. */
  composedOrdinals: () => readonly number[];
  /** EACH FACE LIVES ONE LIFE: the face actors the door admits work and visits through (`face-lifecycle`). */
  faceLife: Pick<FaceLives, "admitWork" | "admitVisit" | "state" | "known" | "stopped" | "light">;
  /**
   * Close every face through its actor (a whole lock, ahead of the custody door's line; a stand-down): resolves once each closed or
   * faulted. Under `strict` (a whole lock) a face that did not close whole rejects, naming it, so the key stays open.
   */
  closeFaces: (reason: string, options?: { readonly strict?: boolean; readonly stop?: boolean }) => Promise<FacesClosed>;
  /** Lift the hold a lock's close set on a face (`dropFace`), once its key locked or the lock let it be: a mount that went dark
   *  while its key still stands open reads lit again. */
  releaseFace: (ordinal: number) => void;
  /** Lift every hold (a whole lock that did not lock its key). */
  releaseFaces: () => void;
  /** Hold a face past CLOSED right before its key locks; false where it lit again since its close (the key stays open). */
  holdFace: (ordinal: number) => boolean;
  /** Hold every face this composition knows past CLOSED right before the vessel key locks; false where any stands lit. */
  holdFaces: () => boolean;
  /** Each face dark here because its last light refused, with its cause (the census names it served-but-dark). */
  refusedLights: () => Array<{ readonly ordinal: number; readonly cause: string; readonly heldSaves?: number }>;
  /** Each face the island's open refused that still holds closing over unsealed saves, with its cause (`FaceLives.refusedCloses`). */
  refusedCloses: () => Array<{ readonly ordinal: number; readonly cause: string }>;
  /** Each refused face that holds unsealed saves in memory, with its cause and their count, held by a lock or not. */
  refusedHolds: () => Array<{ readonly ordinal: number; readonly cause: string; readonly saves: number }>;
  /** Replay the lit set now: every served face neither mounted, lit nor closing at its source lights (the served-but-dark clearing line). */
  replayLight: () => Promise<void>;
  /** Settles once the worn face's pool and every workspace watch ran their catch-up (`armed`): a founding's pour landed. */
  poolSettled: () => Promise<PourOutcome>;
  /** Arm face `ordinal`'s next light as a recard (`face-recard`): one use, consumed by that light whether it stands or refuses. */
  armRecard: (ordinal: number) => void;
  disarmRecard: (ordinal: number) => boolean;
  /** Hear the mounted face close at its custody's word (a pūlama's close, a forced lock): the vessel stands again. Returns the unsubscribe. */
  onMountClosed: (listener: () => void) => () => void;
  /** The bare atom key of the lit sibling a verified presenter names (its place session stands), or undefined. */
  siblingFaceOf: (presenter: string) => string | undefined;
  ports: { place(surface: string, binding: string, msg: unknown): PortPlacement; close(binding: string): void };
  /** Started event bus — ingress rings registered; tick loop running at 20 Hz (node substrate). */
  eventBus:  LarEventBusImpl;
  /** Stop the N-accumulator tick loop (call on graceful shutdown). */
  stopTick:  () => void;
  /** Tear this composition down whole: every island, timer, socket and listener it stood, then its Repo. The
   *  floor it was handed keeps standing; a floor it stood itself releases. */
  /** Answers whether every face closed whole through its actor before the rest tore down: a stand-down that met a face
   *  holding unsealed saves still tears down, and says so here. */
  teardown: (closeSessions?: () => Promise<void>) => Promise<FacesClosed>;
  /** The oracle's floor gates, one per Nexus this vessel stands in — the read face a host mounts takes them. */
  floorGates: FlowGateArgs["gates"];
  /** The sibling channel as it stands — null when no channel was configured, its refusal when it refuses to stand. */
  siblingChannel: () => SiblingChannelStatus | null;
  /** This vessel's claim on its store, taken before its Repo opened; its verb channel serves it (`startUdsChannel`). */
  storeClaim: StoreClaim & { readonly holder: "vessel" };
  /** Each carried face's own persona plane off this thread's Repo, for the custody door's `selves` acts; null where no face stands lit. */
  personaSelves: PersonaSelvesPlane | null;
  /** The hearth dial as the custody door's `walk` acts read it. */
  walkDial: WalkDialReading;
  /** This vessel's own Repo and its after-roll refold, for the custody door's `host` acts. */
  hostingDoor: HostingDoor;
  /** What this composition lends a backup bundle's cut: the mounted face, its own edge's shadow, the island's memory section and the board's key history. */
  backupDoor: BackupDoor;
  /** M15: which social planes mounted live vs degraded vs PENDING (probe answered no verdict at all —
   *  distinct from a real condemn). `degraded` already logs its own line live (`quarantineDoc`
   *  above); `pending` entries carried NO log line at all until this field threaded them out here for
   *  the boot log to name (main.ts). */
  mountManifest: MountManifest;
  /** The session socket's door: each face this vessel holds opens its own session at the Nexus the vessel dials. */
  sessionDoor: UdsSessionDoor;
  /** The session sign door's book, the LIFT's own: the UDS seat books each session call, and the daemon island signs
   *  through the door this lift seated on its record (`islandCaps.sessionSign`). */
  sessionSigns: SessionSignBook;
  /** Wear the face the mount selects now, over this standing composition (`hat-turn`). */
  wearMounted: (ward?: WardCredential) => Promise<WearAnswer>;
  /** What each entry of this composition's down registry names, in the order it stood. */
  standingParts: () => readonly string[];
  /** The lock ritual's first move for one session (sealed-store#/owed, R2): flush the Repo and the sealed rest, so every
   *  save that session booked lands sealed, then drop its bookings. The UDS seat awaits it before the signer drops. */
  sealedRestLock: (signer: object) => Promise<void>;
  /** NO SILENT LOSS at a write door: the count of held saves as a call begins (`mark`), and after its answer, the Repo's
   *  flush and the documents that held a save since the mark and still wait unsealed (`owed`; null: every save sealed). */
  restOwed: { mark(): number; owed(since: number, touches: CallTouches | null): Promise<RestOwed | null> };
  /** The stand-down's last flush of the sealed rest (T3), after every session closed and before the daemon island goes:
   *  answers how many saves still wait unbooked (each rests nowhere new; its change returns by sync). */
  sealedRestStandDown: () => Promise<number>;
  /** The stand-down's watch close: the worn face's pool drains its final wave and runs its commit seam, as a down. */
  facePoolStandDown: () => Promise<void>;
  /** The census of saves this vessel's sealed rest holds in memory, by document and never by body (`lares vessel census`). */
  heldSaves: () => readonly HeldSaves[];
  /** The document census of this vessel's stores, read-only (`lares vessel census docs=true`). */
  docCensus: () => Promise<DocCensusReading>;
  /** Ask every island that mounts a disk shore to flush (`shore` op `flush`), each on its own road (`flushEveryShore`). */
  shoreFlush: () => Promise<ShoreFlushReading>;
}

/** A composed Herm: the daemon immune core, clear place-owned working layer and served meshpalace FLOW-map; no sovereign user-wiki pool. */
export interface NodeHermResult {
  /** THE CAPABILITY RECORD this herm handed its islands, read as they read it: the members standing now. */
  readonly islandCaps: Readonly<CapabilityRecord>;
  restartDaemonIsland: (reason: string) => Promise<{ restarts: number }>;
  daemonIslandState: () => Promise<{ restarts: number; leg: string }>;
  lightFace: (ordinal: number) => Promise<LightAnswer | void>;
  dropFace: (ordinal: number) => Promise<void>;
  repo:             Repo;
  store:            CompositeStore;
  daemon:           DaemonVmCore;
  floorDocUrl:     string;
  catalogHandleUrl: string;
  larariumDocUrl:   string | null;
  phase:            "live";
  /** The bound port the STOOD herm relay port listens on — `null` when no relay was configured (inert). A sibling
   *  pins `ws://<host>:<port>#<gate key>` from this. */
  carriageRelayPort:       number | null;
  /** The stood relay port's gate verifying-key hex — the fragment of a sibling's pinned relay address.
   *  `null` when no relay was configured. */
  carriageRelayGatePubKey: string | null;
  /** The oracle's floor gates, one per Nexus this vessel stands in. */
  floorGates:       FlowGateArgs["gates"];
  /** This vessel's claim on its store, taken before its Repo opened; its verb channel serves it (`startUdsChannel`). */
  storeClaim:       StoreClaim & { readonly holder: "vessel" };
  /** Each carried face's own persona plane off this thread's Repo; null where no face stands lit. */
  personaSelves:    PersonaSelvesPlane | null;
  /** The hearth dial as the custody door's `walk` acts read it. */
  walkDial:         WalkDialReading;
  /** This vessel's own Repo and its after-roll refold, for the custody door's `host` acts. */
  hostingDoor:      HostingDoor;
  /** What this composition lends a backup bundle's cut: the mounted face, its own edge's shadow, the island's memory section and the board's key history. */
  backupDoor:      BackupDoor;
  /** The census of saves this herm's sealed rest holds in memory, by document and never by body (`lares vessel census`). */
  heldSaves:       () => readonly HeldSaves[];
  /** The document census of this herm's stores, read-only (`lares vessel census docs=true`). */
  docCensus:       () => Promise<DocCensusReading>;
  /** The floor's rest key as this composition began with it: `stands` on an unlocked veil floor, else the floor's refusal. */
  floorKey:        "stands" | "vessel-locked" | "floor-unkeyed";
  floorStanding: () => string | null;
  /** M15: which social planes mounted live vs degraded vs PENDING — see `NodeVesselResult.mountManifest`. */
  mountManifest:    MountManifest;
  /** Tear down the read-face + the daemon island, then the composed vessel (reverse build order). */
  dispose:          () => Promise<void>;
  /** `dispose`, then everything else this composition stood, then its Repo. The floor it was handed keeps
   *  standing; a floor it stood itself releases. */
  teardown:         () => Promise<void>;
}

/** The atoms + keel + boot closures both node cap-stacks compose over (built ONCE per boot). */
interface NodeBootPrep {
  /** The caller's mesh standing with its radius read live (`live-config`): `coord.r` answers the herm wiki's record once it stands. */
  meshSelf?: MeshSelf;
  /** THE CAPABILITY RECORD this vessel hands every island it constructs (daemon, wiki, session): one per vessel, never global.
   *  It reads `islandVessel.record`, composed at the floor (`islandFloorStack`). */
  islandCaps: Readonly<CapabilityRecord>;
  /** The record read as the one `LarVessel`: a lift composes over it (`islandLiftStack`), and its predicates read it. */
  islandVessel: LarVessel;
  /** The floor's own stand-down: every floor member leaves the record (a herm's dispose runs it; the teardown runs it too). */
  disposeIslandFloor: () => Promise<void>;
  /** The face a lifted composition's lift stands for, or null at the floor: only a sovereign composition lifts. */
  liftFace: string | null;
  /** Seat how the lift turns with the worn face: null takes it down, a face lifts anew over a fresh session book. */
  onLiftTurn: (turn: (face: string | null) => Promise<void>) => void;
  /** Wear the face the mount selects now, over this standing composition. */
  wearMounted: (ward?: WardCredential) => Promise<WearAnswer>;
  /** What each entry of this composition's down registry names, in the order it stood. */
  standingParts: () => readonly string[];
  dropHatSessions: () => void;
  onShutdown: (entry: ShutdownEntry) => void;
  dropCompositionSessions: () => void;
  /** The vessel's ONE runtime `cid/` dir, fixed at construction: every site that reads or serves the CAS reads this. */
  cidDir: string;
  restartWiki: (wiki: string) => Promise<void>;
  promoteActs: PromoteActGate;
  mountFace: () => { readonly face: number; readonly personaGroup: string } | null;
  repo:             Repo;
  /** The store's claim, taken before the Repo opened and held for the vessel's life. */
  storeClaim:       StoreClaim & { readonly holder: "vessel" };
  catalogHandle:    DocHandle<LarDoc>;
  /** This vessel's own daemon doc — the plane a caller writes a verb SUMMONS onto (VesselResult carries it
   *  out, so a host surface can ask this vessel rather than only render it).
   *
   *  A THUNK, like every other late-bound member here: the bootstrap lands inside `loadGenesis`, which runs
   *  well after this prefab is built. Reading it at construction time reads `undefined` — and a FACELESS
   *  place, which stands with no bootstrap at all until a face is lit, is where that shows. */
  daemonDocUrl:     () => string;
  /** The HEARTH this vessel asks for a seat — null when it holds its own face and IS the hearth. A thunk for
   *  the same reason. */
  hearthDaemonUrl:  () => string | null;
  /** Each carried face's own persona plane off this Repo, or null where the bootstrap names no face. A thunk, as above. */
  personaSelves:    () => PersonaSelvesPlane | null;
  /** The hearth dial as a custody act reads it: the gate key it pins, and the standing walk dial's re-presentation. */
  walkDial:         WalkDialReading;
  /** The store a hosting roll lands on, and the refold a landed roll owes. */
  hostingDoor:      HostingDoor;
  /** What this composition lends a backup bundle's cut: the mounted face, its own edge's shadow, the island's memory section and the board's key history. */
  backupDoor:      BackupDoor;
  sessionDoor:     UdsSessionDoor;
  /** The sealed rest's lock for one session's signer: the Repo and the rest flush, then its bookings drop. */
  sealedRestLock:  (signer: object) => Promise<void>;
  restOwed: { mark(): number; owed(since: number, touches: CallTouches | null): Promise<RestOwed | null> };
  /** The stand-down's last flush of the sealed rest (T3), after every session closed: answers how many saves still wait. */
  sealedRestStandDown: () => Promise<number>;
  /** The stand-down's watch close over the worn face's pool: the final wave, then the commit seam, as a down. */
  facePoolStandDown: () => Promise<void>;
  /** The census of saves the sealed rest holds in memory, by document and never by body. */
  heldSaves: () => readonly HeldSaves[];
  /** Ask every island that mounts a disk shore to flush (`shore` op `flush`): the daemon island and each resident wiki island. */
  shoreFlush: () => Promise<ShoreFlushReading>;
  /** The document census of this vessel's stores, read-only (`lares vessel census docs=true`). */
  docCensus: () => Promise<DocCensusReading>;
  /** The floor's rest key as this composition began with it (`standFloorKey`). */
  floorKey: "stands" | "vessel-locked" | "floor-unkeyed";
  floorStanding: () => string | null;
  /** THE SESSION SIGN LIFT, built and seated by the lift alone: each call stands a fresh book and its door over this
   *  prep's chain and fleet fold, and stands nothing itself. The Lararium lift seats `door` on `islandCaps.sessionSign`
   *  and owns `down`; a herm never calls it, so a herm's record signs nothing (`session-sign-door.ts`). */
  liftSessionSign: () => SessionSignLift;
  /** This place's scoped five-duty signer at the standing KEL head. */
  placeSigner:    PlaceSigner;
  /** This vessel's own gate key — the node ANCHORS its confederation, so its gate key doubles as the Nexus
   *  key its admitted browser leaves resolve. Every per-Nexus board (WHO, KEL, antigen) scopes to it. */
  nexusPubkey:      string;
  /** This vessel's gate key — its own verifying key, the key every gate it stands answers under. */
  vesselGateKey:    string;
  /** The oracle's floor gates, one per Nexus this vessel stands in. */
  floorGates:       FlowGateArgs["gates"];
  /** THE GATE-NATIVE CARRIAGE PULL (the routes ruling, stable-founding-road: carriage peering flips on a proven gate-native
   *  caller): one floor dial per (peer, Nexus) at the pin this vessel's boards carried, presenting what it stands as there. */
  carriagePull:     (peer: string, publisherKey: string) => Promise<FlowPullResult<MeshPalaceDoc>>;
  residency:        BagStowage;
  /** The STOOD herm relay port — present ONLY when a relay port was configured; else null (inert). It keeps the
   *  persona-KEL drops siblings leave over plain HTTP. The two vessel entry-points fold its `close()` into their
   *  teardown so no server leaks past close. */
  carriageRelay:    CarriageRelay | null;
  /** The sibling channel as it stands — null when no channel was configured, its refusal when it refuses to stand. */
  siblingChannel:   () => SiblingChannelStatus | null;
  /** The client dial-out (Socket A) — present ONLY when a peer sync URL + gate key were configured; else null
   *  (inert). The two vessel entry-points fold its `stop()` into teardown so no client socket leaks past close. */
  nexusDial:        NexusClientDial | null;
  /** The HELD bulb (genesis seed + CAS + bootstrap, epoch-PINNED) this vessel can serve over the public floor —
   *  null when the genesis is absent. A Herm serves it by cid so a stranger kindles their OWN sovereign hearth. */
  bulb:             BulbArtifact | null;
  emit:             (p: NodeOpenPhase) => void;
  /** The full-node orchestration (keel + every VM closure) the shared cap composer walks. */
  orchestration:    VesselOrchestration<VesselIslandPool>;
  /** The daemon/verb closures the granular herm caps consume (openDaemon takes the slot OPTIONAL). */
  openDaemon:       (a: { assembly: VesselCoreAssembly; slot?: VesselWikiSlot }) => Promise<VesselDaemonVm>;
  wireVerbs:        (registry: Parameters<NonNullable<VesselOrchestration<VesselIslandPool>["wireVerbs"]>>[0], assembly: VesselCoreAssembly) => void;
  afterDaemon:      (daemon: VesselDaemonVm, assembly: VesselCoreAssembly) => void;
  /** The STANDING realm registrations this vessel's realm carries (empty while it stands in none) — the Herm's
   *  shore reads them to follow the realm's PUBLIC books, and the realm plane is the only hand that folds them. */
  realmStanding:    () => Promise<ReadonlyMap<string, RealmBagRegistration>>;
  /** Forward-ref reads — set as the closures run (the same `let vmManager!` pattern, surfaced). */
  lightFace: (ordinal: number) => Promise<LightAnswer | void>;
  dropFace: (ordinal: number) => Promise<void>;
  mountOrdinal: () => number | null;
  composedOrdinals: () => readonly number[];
  faceLife: Pick<FaceLives, "admitWork" | "admitVisit" | "state" | "known" | "stopped" | "light">;
  closeFaces: (reason: string, options?: { readonly strict?: boolean; readonly stop?: boolean }) => Promise<FacesClosed>;
  releaseFace: (ordinal: number) => void;
  releaseFaces: () => void;
  holdFace: (ordinal: number) => boolean;
  holdFaces: () => boolean;
  refusedLights: () => Array<{ readonly ordinal: number; readonly cause: string; readonly heldSaves?: number }>;
  refusedCloses: () => Array<{ readonly ordinal: number; readonly cause: string }>;
  /** Each refused face that holds unsealed saves in memory, with its cause and their count, held by a lock or not. */
  refusedHolds: () => Array<{ readonly ordinal: number; readonly cause: string; readonly saves: number }>;
  replayLight: () => Promise<void>;
  poolSettled: () => Promise<PourOutcome>;
  armRecard: (ordinal: number) => void;
  disarmRecard: (ordinal: number) => boolean;
  onMountClosed: (listener: () => void) => () => void;
  siblingFaceOf: (presenter: string) => string | undefined;
  daemonVm:         () => DaemonVmCore;
  /** The daemon island answers verbs: the composition awaits it before it returns, so no caller reports live ahead of it. */
  islandAnswers: () => Promise<void>;
  restartDaemonIsland: (reason: string) => Promise<{ restarts: number }>;
  daemonIslandState: () => Promise<{ restarts: number; leg: string }>;
  eventBus:         () => LarEventBusImpl;
  slotActiveWikiId: () => string;
  activeWikiSource: () => "boot-arg" | "home-preference" | "floor";
  /** Settles once the lit face's home-preference read ends (opened, refused or absent); at once where no face lit. */
  homeWikiSettled: () => Promise<void>;
  /** The wiki this composition stands in for on its floor wiki, waiting on a face; null where none waits. */
  wikiAwaitsFace:   () => FloorWikiRefusal | null;
  /** Stand down everything the prep and its closures stood, then the Repo; releases a floor the prep stood itself. */
  teardown: () => Promise<void>;
}

/**
 * Build the shared node boot substrate: the platform atoms (repo + WS relay/gate, catalog, operator
 * identity, residency mechanism) + the keel + the VM-focused closures (wiki-slot, daemon,
 * verbs, pool, after-hooks). NO sequencing here — `composeLararium`/`composeHerm` wire the order.
 */
async function prepareNodeBoot(opts: NodeVesselOptions, placeClass: PlaceClass): Promise<NodeBootPrep> {
  if (opts.floor && opts.floor.storageDir !== opts.storageDir) {
    throw new Error("[lararium] the floor handed to this composition holds another store");
  }
  const floor = opts.floor ?? await standNodeFloor(opts.storageDir);
  const ownsFloor = opts.floor === undefined;
  const stood: Stood = [];
  let down: Promise<void> | null = null;
  // A REFUSED BOOT FREES ITS STORE. Whatever stood before the refusal stands down, and a floor this composition
  // stood itself releases, so the next boot never meets a name a dead composition still holds.
  const teardown = (): Promise<void> => (down ??= (async () => {
    await shutdownComposition(stood, ownsFloor ? () => floor.release() : undefined);
  })());
  try {
    return await prepareNodeBootOn(opts, placeClass, floor, stood, teardown);
  } catch (e) {
    return closeRefusedComposition(e, teardown);
  }
}

/**
 * The founding-seed sweep runs under the sovereign gate only: a composition at the floor sweeps nothing, since the sweep reads and
 * moves private entries. One door for the boot's call, so a witness drives the gate's caller without a vessel boot.
 */
export async function sweepUnderTheGate(sovereignOpen: boolean, sweep: () => Promise<void>): Promise<void> {
  if (sovereignOpen) await sweep();
}

async function prepareNodeBootOn(
  opts: NodeVesselOptions, placeClass: PlaceClass, floor: NodeFloor, stood: Stood, teardown: () => Promise<void>,
): Promise<NodeBootPrep> {
  const { wikiId, storageDir, wss, catalogUrl, onPhase, genesisDir } = opts;
  // THE CAPABILITY RECORD: ONE per vessel, composed through the one composer (slice 5b, @lararium/mesh lar-vessel) and
  // handed to every island this vessel constructs. Its floor members stand below as their transports stand (`docStore`,
  // `restsSealed`, `receipt`, `cas`, `dyad`), and the floor stack composes them as one record before any island stands
  // (`islandFloorStack`, below); the lift (`sessionSign`) composes over it only on a lifted composition
  // (`composeNodeVesselOn`). An island reads each member off this record at ask time, and no other vessel ever sees it.
  // THE UNLOCK ACT'S ROUTE, held for THIS composition's boot dial alone: a founder's first presentation at a scope issues its
  // certificate, a ward act, under the route the person typed for the unlock that stands this composition. It drops once that
  // dial settles; a later dial (a take's) carries its own act's route (seat-harness#/the-ward).
  let bootWard = opts.bootWard;
  // THE GATE: sovereign only when the node key stands held AND the mounted face stands unlocked; otherwise the floor composes.
  const sovereignOpen = sovereignStands();
  await sweepUnderTheGate(sovereignOpen, sweepFoundingSeeds);
  // ONE READING OF WHAT THIS COMPOSITION MAY OPEN. Handed readers, it reads the private entries through them; handed
  // `null`, it stands at the floor and reads none. Left to itself it reads the seated custody's entries when this
  // process holds its vessel key, and stands at the floor when it holds none.
  const sovereign = opts.sovereign !== undefined ? opts.sovereign : (sovereignOpen ? seatedSovereignReaders() : null);
  // THE VESSEL KEEPS NO VEIL ARCHIVE: each face's Archive rests in its island's custody (`veil-island-rest`). An entry an earlier
  // custody left here stays where it rests, orphaned and unread: nothing opens it, and removing it stays the operator's hand act
  // (founding-runbook#/veil-orphans).
  const bootstrapPath = larBootstrapPath();   // <root>/hearth/vessel — beside the docs it addresses
  // The hearth dial an admission pinned (null on a self-founded vessel — it IS the hearth).
  const hearthPin = readHearthDialPin(bootstrapPath);
  // THE VESSEL'S PRIVATE DOCUMENTS, classed by IDENTITY off its own bootstrap before any peer can ask (lane `ralias`): the
  // daemon document and every face's five planes, then the catalog once it stands. The book re-reads the bootstrap where
  // it changed and never drops a class; the one guard below withholds each from every peer no proven relation opens it to.
  // Its growth re-asks the Repo's cached verdicts once the Repo stands (`reverdictLater`, set beside `reverdict` below).
  let reverdictLater: () => void = () => {};
  const vesselPrivate = vesselPrivateBook({ bootstrapPath, onGrow: () => reverdictLater() });
  // THE FACE THE COMPOSITION MOUNTS: the one the selector names (h0 where it names none), lit from that face's OWN mount
  // entry in its anchors (register-many). No document pins a face for the vessel, the founding face's included. Null names a
  // faceless place; a locked custody reads as the floor.
  let faceMountLocked = false;
  const openedMount = sovereign
    ? await sovereign.faceMount(storageDir).catch((e: unknown) => { if (e instanceof CustodyLocked) { faceMountLocked = true; return null; } throw e; })
    : null;
  // THE LIT HATS AND THE ONE POINTER (`@lararium/mesh` `lit-hat`): the worn hat stands here, READ FROM SEALED CUSTODY ALONE (the
  // mount entry's group), and each stage of its opening below dresses it. The mutable bootstrap never names the face (it carries
  // planes; the proof checks them against this one). A locked or faceless place wears none, and `worn()` answers null.
  // Whatever the vessel owns asks `worn()` when it runs; whatever a hat owns keeps that hat.
  const hats = litHats();
  if (openedMount) { hats.stand(hatOfMount(openedMount)); hats.wear(openedMount.personaGroupId); }
  const wornGroup = (): string | null => hats.worn()?.group ?? null;
  /** WHAT THE WORN HAT STANDS leaves with it: each entry rides the composition's registry too, so a teardown meets it either way. */
  const hatStood: ShutdownEntry[] = [];
  const standForHat = (entry: ShutdownEntry): void => { stood.push(entry); hatStood.push(entry); };
  /** Take down what the worn hat stood, latest first, in the phases named. Every entry runs; the first fault throws after them. */
  const undressPhases = async (...phases: ReadonlyArray<ShutdownPhase>): Promise<void> => {
    const leaving = hatStood.filter((e) => phases.includes(e.phase ?? "resources")).reverse();
    const faults: unknown[] = [];
    for (const entry of leaving) {
      hatStood.splice(hatStood.indexOf(entry), 1);
      const at = stood.indexOf(entry);
      if (at === -1) continue;   // the teardown took it
      stood.splice(at, 1);
      try { await entry.down(); }
      catch (error) { faults.push(error); console.error(`[wear] ${entry.what}: ${error instanceof Error ? error.message : String(error)}`); }
    }
    if (faults.length > 0) throw faults[0];
  };
  /** The worn hat's atom key, or the empty key, which carries no face authority. */
  const wornAtomKey = (): string => hats.worn()?.atom?.key ?? "";
  /** The worn hat's atom, or the refusal a vessel gives where none stands open. */
  const wornAtom = (): FaceAtomKey => {
    const atom = hats.worn()?.atom;
    if (!atom) throw new Error("this face holds no atom; re-found or re-admit it");
    return atom;
  };
  /** The worn hat where it stands lit and proved; null through every earlier stage of its opening. */
  const wornLit = (): LitHat | null => { const hat = hats.worn(); return hat?.session ? hat : null; };
  /** The worn hat's folder under `faces/`, which the face-rooted grants (personal layers, drafts, temp) ask for at each mount. */
  const wornFolder = (): string | null => hats.worn()?.folder ?? null;
  // THE ROSTER READS WHOLE BEFORE ANYTHING STANDS ON IT. Every reading of what this vessel carries by persona (a
  // seated chair, a kept consent, the worn leaf) answers off the persona roster, and those readings answer empty
  // when they cannot read. So a sovereign composition reads the roster here, once, with no catch: a roster that
  // stands and does not open refuses this composition by entry name, and the vessel stands at the floor naming it.
  if (sovereign) await sovereign.personaRoots();
  if (openedMount && openedMount.handleIndex !== 0) {
    console.log(`[persona] worn ${faceWho(openedMount.handleIndex)} — the face lights from its OWN mount entry`);
  }
  const emit = (p: NodeOpenPhase) => onPhase?.(p);

  emit("boot");

  // ── 0. The claim — ONE STORE, ONE HOLDER, AT EVERY INSTANT ──────────────────
  // The vessel binds its store's rendezvous name BEFORE its Repo opens, the same claim a direct lares command
  // takes for its act (`claimStore`), and holds it for its whole life: through the boot every caller that reaches
  // the name waits on this vessel's verb channel, so no command opens a second Repo beside this one while it boots.
  // A direct act mid-flight is waited out; another vessel on this store refuses the boot by name.
  const storeClaim = floor.storeClaim;

  // ── 1. Repo — NodeFS storage + the sync route behind this vessel's face gates ─────
  // One sovereign gate per Nexus on the sync route (`SOVEREIGN_SYNC_ROUTE`), each on its own knock, stood once the
  // custody root answers (below). A dial its gate verified opens a sealed session; the registry hands each opened
  // session to the Repo's adapter as one socket (`gate-sync-server`), so no frame reaches the Repo before the
  // gate's verdict left.
  // THE SEALED REST (sealed-store#/owed, R1 · R2): the document store's own rest for a sealed bag, under this Repo. The
  // daemon mount's wiki bags rest sealed under each bag's content key through the holder in the daemon island (the door
  // carries a body and a sealed value, never a key); cleartext rests only in the disk projection and the live wiki in
  // memory. A bag maps sealed while the daemon mount stands proved (the face cell, below), and with no face lit every
  // face-half entry of the catalog maps sealed under no face. A session reads (face, anchor), whatever the anchor: a
  // dialed Nexus's session signs, and with no dial the daemon mount's place session does, so a sovereign node's saves seal
  // and rest at its own place. Every change books the session whose call stands as
  // it lands (`SessionSignBook`'s hold), each save signs under the session that booked it, a save no session booked
  // waits `save-unbooked` in memory until the next session's call books it, and a session's signer drops only after the Repo and the rest flush (`beforeSignerDrops`).
  type NodeSaveSession = BookedSession & { readonly id: string };
  /** The release of the catalog watch that moves the map (`watchCatalogNames`), re-seated with each daemon mount. */
  let unwatchCatalogNames: () => void = () => {};
  const sealedCells: { face: () => string | null; wornAt: (face: string, subject: string) => boolean; bags: () => readonly string[]; catalog: () => LarDoc | undefined; mounted: (bagId: string) => string | null; book: SessionSignBook | null } = {
    face: () => null, wornAt: () => false, bags: () => [], catalog: () => undefined, mounted: () => null, book: null,
  };
  // V3: each slot document the daemon island's resolver named, by bag (`announceSlotDoc`). A slot's document moves when
  // the seat lands (the floor's document gives way to the face's derived one), and each it ever named stays mapped.
  const slotDocsNamed = new Map<string, Set<string>>();
  // T2: the face's own catalog, by the document its secret derives, named sealed from the moment the face proves and
  // before the document opens (`expectFaceCatalog`); null at the floor and on a herm.
  let faceCatalogDocId: string | null = null;
  // THE PER-DEVICE DAEMON DOCUMENTS the vessel state names (`daemon-slot/<kind>/<group>`, `daemon-canon/<face>`): the
  // daemon wiki's device slots and the face's daemon canon, the AI's memory on this device. Each files by the face that OWNS
  // it (`device-daemon-docs`): a group's slot or a face's canon seals under that face's key while it stands lit and waits
  // held otherwise; a floor's own slot seals beside the secret home under the vessel's key, held until the key opens.
  const deviceDocs = deviceDaemonDocs({
    enrollFloor: (documentId, bagId) => { if (!secretHomes.has(documentId)) enrollBesideSecretHome(repo, documentId, bagId); },
    releaseFloor: (documentId) => { releaseBesideSecretHome(repo, documentId); },
  });
  // THE LIT SET (stable-founding-road #/rulings: each face hive isolated; a shut face waits by name): every face open on this
  // vessel now, by PersonaGroup. The daemon mount's entry answers its subject live (the dial's Nexus subject or its place
  // subject, `sealedCells.face`); a sibling face lit beside it (`lightFace`, the boot's joined faces) answers its own place
  // subject. Each device document files under its OWNER within the set, never under another member's key; `vault lock
  // --face N` removes N, and its waiting saves stay in memory, never written to disk.
  // The worn hat's own entry reads off its value (`wornLit`): its group, its relation, its folder and its canon bag.
  /** THE WATCH over the worn face's pool (`watch-core`, face-pools W1, W2): armed at after-live, downed at teardown and stand-down. */
  let facePoolWatch: FacePoolWatch | null = null;
  /** THE WORKSPACE FOLDERS a shared wiki's one disk copy rests in (`workspaceFolders`, its reader set in makePool): each bound
   *  workspace, then each `<root>/realms/<realm pet name>/wikis/<slug>` a realm label holds that no workspace takes, read
   *  afresh at each after-live. */
  let readWorkspaces: () => WorkspaceFolder[] = () => [];
  let renderWorkspaceOf: (slug: string) => Promise<string | null> = async () => null;
  /** THE QUIET POINT'S REALM MOVES (`settleRealmMoves`), set in makePool: run at the re-stand and at the last workspace watch's lock. */
  let settleRealmFolders: () => void = () => {};
  /** The realm folder a wiki's private layers rest under inside a face root, set in makePool beside the quiet point's moves. */
  let faceRealmAt: (slug: string) => string | null = () => null;
  /** THE WATCHES over the workspace folders (`armWorkspaceWatch`): armed at after-live beside the face pool's, downed with it. */
  const workspaceWatches = new Set<FacePoolWatch>();
  /** THE POUR'S SETTLE: resolves once the worn hat's pool and workspace watches armed (or no face is worn); each wear starts one. */
  let poolsArmed: () => void = () => {};
  let poolsArmedNow: Promise<void> = Promise.resolve();
  const awaitPools = (): void => { poolsArmedNow = new Promise<void>((resolve) => { poolsArmed = resolve; }); };
  awaitPools();
  /** THE POUR'S OUTCOME, leaf by leaf (`founding-pour`): set where after-live arms the worn face's watches; none worn, no leaf. */
  let pourOutcome: () => Promise<PourOutcome> = async () => ({ leaves: [] });
  /** The folder a face's pet name makes under `faces/`, or null (named in the log) where it makes none. The label names the pet
   *  name where the sealed entry reads none (a locked key); the segment rule reads the other faces' names off the label shelf. */
  const faceSegmentOf = async (relation: string, handleIndex: number): Promise<string | null> => {
    const projections = larHouseRoot();
    let petname: string | null | undefined = readFaceLabel(relation, projections)?.petname;
    if (!petname) petname = await (await makeNodePersonaPetnameStore()).get(handleIndex).catch(() => undefined);
    const read = faceSiteOf({ relation, petname: petname ?? null, handleIndex }, projections);
    if ("refused" in read) { console.warn(`[faces] the face ${relation} makes no folder under ${FACES_PROJECTION_DIR}/ (${read.refused.code}: ${read.refused.why}); its private planes project nowhere until it does`); return null; }
    return read.site.segment;
  };
  /**
   * EVERY LIT FACE PROJECTS ITS OWN WRITES: a sibling's light carries the mirror grants for its own root alone
   * (`litFaceDiskMirrors`, `faces/<its pet name>/`), so the daemon island projects its writes while another face stands worn.
   * A face that makes no folder carries none and projects nothing; only an unlocked face ever lights, so a shut one never does.
   */
  const withFaceMirrors = async (entry: JoinedFaceAuth): Promise<JoinedFaceAuth> => {
    const relation = entry.faceRelation ?? null;
    if (relation === null || typeof entry.handleIndex !== "number") return entry;
    const segment = await faceSegmentOf(relation, entry.handleIndex).catch(() => null);
    try {
      const diskMirrors = litFaceDiskMirrors(larHouseRoot(), segment === null ? null : { relation, segment });
      if (diskMirrors.length === 0) return entry;
      const met = folders.take(entry.handleIndex, diskMirrors.map((grant) => grant.mirrorRoot));
      if (met === null) return { ...entry, diskMirrors };
      console.warn(`[faces] face ${faceWho(entry.handleIndex)} writes no folder: ${met.root} belongs to face ${faceWho(met.holder)}; name one of them another folder`);
      return entry;
    } catch (e) {
      console.warn(`[faces] face ${faceWho(entry.handleIndex)} carries no mirror of its own (${e instanceof Error ? e.message : String(e)}); its writes rest unprojected until it is worn`);
      return entry;
    }
  };
  /** `catalogDoc`: the document id of the sibling's own catalog half, derived from its address secret at its light; null where the entry carries none. */
  const siblingFaces = new Map<string, { readonly ordinal: number; readonly relation: string | null; readonly face: string | null; readonly catalogDoc: string | null }>();
  /** THE FACES WHOSE NEXT LIGHT RECARDS (`lares vault recard face=N`, the custody door arms it): one use, taken the moment that
   *  light starts, and cleared at the face's drop, its hold before a lock, or a whole close (`recard-arms`). */
  const recardArmed = recardArms();
  /** EACH LIT SIBLING'S PROVEN PLANES (sibling-plane-mount): its intents and persona planes file under its own face while it stands
   *  lit, under none once dark, and leave whole at its close; only a proof under its own log and KEL mounts them. */
  const siblingPlanes = siblingPlaneMounts();
  /** A sibling's plane mount leaves whole: its two documents leave the Repo's cache, so nothing of the pair replicates while the
   *  face stands dark, and any save of theirs waiting in memory drops unwritten. A REFUSED face's plane saves stay instead
   *  (`why`): they wait in the sealed rest's memory as plain Automerge bytes behind the face gate, unwritten, for its next seat. */
  const dropSiblingPlanes = (group: string, why?: "refused"): string[] => {
    const unmounted = siblingPlanes.drop(group);
    if (unmounted.length === 0) return [];
    // A REFUSED FACE'S PLANE SAVES STAY HELD, as its own documents' do (`settleFaceSaves`).
    settleFaceSaves(unmounted, why, { forget: (ids) => sealedRest.forget(ids), keep: (ids) => sealedRest.keep(ids) });
    for (const id of unmounted) void repo.removeFromCache(id as never).catch(() => {});
    mapMoved();
    return [...unmounted];
  };
  /** EACH REFUSED FACE'S DOCUMENTS, kept from the teardown its refusal ran: their waiting saves stay held for its next light,
   *  and the census counts them on the face's dark entry. A clean close of the face clears its entry. */
  const refusedHeldDocs = new Map<number, string[]>();
  /** Why each such face's light refused, kept from that teardown: its entry keeps its cause once a relight clears the actor's. */
  const refusedHeldCause = new Map<number, string>();
  /** Which face writes which folder: the worn face's roots and each lit hat's (`face-folders`). */
  const folders = faceFolders(join(larHouseRoot(), FACES_PROJECTION_DIR));
  /** Each lit hat's key-id, by the handle index this vessel derives it at. */
  const hatKeyIds = new Map<number, string>();
  /** Each face the daemon island's open composed with, and the island's settled word for it (`hat-wake`). */
  const composedFaceWords = composedWords();
  /** A LIT HAT READS LIT HERE BEFORE ITS DOOR DRAINS. The face's own door stands in the daemon island and pays what other faces left, in
   *  this hat's island; a hat still unmarked here would answer `face-not-open` to its own words. So each road marks it before the daemon
   *  island hears of the face, and the pool's wiring marks whichever face lit before it. */
  const markHat = (entry: JoinedFaceAuth): void => {
    const ordinal = entry.handleIndex;
    if (typeof ordinal !== "number" || ordinal === mountFace || !wikiActivation) return;
    const keyId = hearthName(entry.atom.key);
    hatKeyIds.set(ordinal, keyId);
    wikiActivation.hats.stand(keyId);
  };
  /** A LIT HAT'S DAEMON WIKI STANDS IN AN ISLAND OF ITS OWN: awake while the hat stands lit where this vessel writes its folder, and
   *  otherwise woken by its first call. The hat's light never waits on it, and the wake rests on the daemon island holding
   *  that face lit (`hat-wake`). */
  const standHat = (entry: JoinedFaceAuth): void => {
    const ordinal = entry.handleIndex;
    if (typeof ordinal !== "number" || ordinal === mountFace || !wikiActivation) return;
    markHat(entry);
    const keyId = hearthName(entry.atom.key);
    const hats = wikiActivation.hats;
    // A face the island's open composed with waits on its own lit word; any other lit by its own ask, which answered.
    const faceStands = faceStandsAfter(islandAnswers, composedFaceWords, entry.atom.key);
    void wakeHat({ faceStands, stillLit: () => hatKeyIds.get(ordinal) === keyId, light: () => hats.light(keyId, { holds: (entry.diskMirrors?.length ?? 0) > 0 }) })
      .catch((e: unknown) => console.warn(`[faces] face ${faceWho(ordinal)}'s own island did not wake: ${e instanceof Error ? e.message : String(e)}; its next call asks again`));
  };
  const restHat = async (ordinal: number): Promise<void> => { const keyId = hatKeyIds.get(ordinal); if (keyId !== undefined) { hatKeyIds.delete(ordinal); await wikiActivation?.hats.rest(keyId); } };
  /** The saves a refused face holds in this composition's memory alone: a save at rest under the vessel's key survives any
   *  composition, so it gates nothing. */
  const heldSavesOf = (ordinal: number): number => (refusedHeldDocs.get(ordinal) ?? []).reduce((n, id) => n + sealedRest.store.loose(id), 0);
  /**
   * EACH FACE LIVES ONE LIFE (`face-lifecycle`): one lifecycle actor per face this composition may light, the mount's beside each
   * sibling's. The actor alone holds a face's opening, its island atom key and its custody opening; the door admits work and
   * visits through it, a lock closes through it, and the island composes again from its states. Its slow work binds below.
   */
  let lightSlow: (ordinal: number, opening: string, live: () => boolean) => Promise<FaceLit> = async (ordinal) => { throw new Error(`face ${faceWho(ordinal)} cannot light before the composition stands`); };
  /** The faces the island's LAST open composed with: a restart releases every closing face it left out (the supervisor). */
  let composedWith: ReadonlySet<number> = new Set();
  let restartForFaces: (reason: string) => Promise<void> = async () => {};
  /** The light watch, bound once the composition stands: every return of a face to dark replays it. */
  let replayLight: () => void = () => {};
  /** The same replay, awaited: the served-but-dark clearing line (an unlock over a held key) waits on its lights. */
  let replayLightNow: () => Promise<void> = async () => {};
  /** Each lit sibling's joined entry, held from its light to its teardown: the supervisor composes the island again from these
   *  alone, with no custody read on the restart's path. */
  const faceEntries = new Map<number, JoinedFaceAuth>();
  /** Each lit face's custody id, read at its light: the light watch reads its custody opening through it, and a pūlama's close names it. */
  const custodyIdOf = new Map<number, string>();
  const faceLife = faceLives({
    light: (ordinal, opening, live) => lightSlow(ordinal, opening, live),
    // The hat's own island closes first: what it still holds becomes saves this drain seals.
    drainSaves: async (ordinal) => { await restHat(ordinal); await drainFaceSaves(ordinal); },
    dropWorker: (_ordinal, atomKey) => daemonVm.dropFace(atomKey),
    teardownHost: (ordinal, _opening, why) => teardownFaceHost(ordinal, why),
    recompose: (reason) => restartForFaces(reason),
    // A FACE BACK AT DARK REPLAYS THE LIT SET: a face the lit set still serves lights again, under a fresh opening.
    onDark: () => replayLight(),
    log: (line) => console.warn(line),
  }, { nonce: globalThis.crypto.randomUUID() });
  /** The document id of a lit sibling's own catalog half: the address its own secret derives; null where its entry carries none. */
  const siblingCatalogDocOf = (entry: JoinedFaceAuth): string | null => {
    if (!entry.faceAddressSecret) return null;
    const secret = Buffer.from(entry.faceAddressSecret, "hex");
    try { return documentIdOfUrl(faceCatalogDocUrl(secret)) ?? null; } catch { return null; } finally { secret.fill(0); }
  };
  const litDevices = (): LitDeviceFaces => {
    const worn = wornLit();
    return [
      ...(worn ? [{ group: worn.group, relation: worn.proof?.relation ?? null, face: sealedCells.face() }] : []),
      ...[...siblingFaces].filter(([group]) => group !== worn?.group).map(([group, f]) => ({ group, relation: f.relation, face: f.face })),
    ];
  };
  /** The realm a working bag's working layer rests in, as the vessel's ledger binds its slug to ONE realm; null for any other bag. */
  const realmOfBag = (bagId: string): { readonly realmId: string; readonly slug: string; readonly ledger: LarDoc | undefined } | null => {
    const slot = wikiSlotOf(bagId);
    if (slot === null || slot.kind !== "working") return null;
    let ledger: LarDoc | undefined;
    try { ledger = workingLayerLedger?.doc(); } catch { return null; }   // the ledger stands later in the boot: no realm reads yet
    const realms = ledgerWorkingLayerRealms(ledger, slot.slug);
    return realms.length === 1 ? { realmId: realms[0]!, slug: slot.slug, ledger } : null;
  };
  const openFaceSubjects = (): string[] => litDevices().map((f) => f.face).filter((f): f is string => typeof f === "string");
  // V3: a bag's document by every name it carries: the layer the mount resolved (a working slot's derived address, a
  // draft binding: no catalog entry names either), then the catalog's entry.
  const bagDocsOf = (bagId: string): Array<string | null | undefined> => bagId === FACE_CATALOG_BAG_ID
    ? [faceCatalogDocId]
    : [...deviceDocs.docsOf(bagId, litDevices()), sealedCells.mounted(bagId), ...(slotDocsNamed.get(bagId) ?? []), documentIdOfUrl(tiddlerText(ownEntry(sealedCells.catalog()?.tiddlers, bagId)))];
  const sealedMap = sealedBagMap({
    face: () => sealedCells.face(),
    bags: () => sealedCells.bags(),
    catalog: () => sealedCells.catalog(),
    docsOf: bagDocsOf,
    // A LIT SIBLING'S CATALOG HALF keeps the bag id it takes when its face stands worn, under its own face (sealed-rest#siblingDocs).
    siblingDocs: () => [...siblingFaces.values()].flatMap((f) => f.catalogDoc !== null && f.face !== null ? [{ documentId: f.catalogDoc, face: f.face, bagId: FACE_CATALOG_BAG_ID }] : []),
  });
  // The session that stands for the daemon mount now: a call's, else a seated one (the dial's own, V6).
  // A dropped signer never stands, and a call of another face that merely stands first never stands for the worn face.
  const standingSaveSession = (): NodeSaveSession | null => {
    const face = sealedCells.face();
    if (face === null) return null;
    const standing = sealedCells.book?.standingFor((s) => (s.subject === face || sealedCells.wornAt(face, s.subject)) && signsSaves(s)) ?? null;
    return standing ? saveSessionOf(standing) : null;
  };
  // A SIGNER THAT STANDS AND SIGNS NOTHING STANDS FOR NO SAVE (`SealedRest.signs`): a session whose latest seal came back
  // refused by its own signer gives way to another live session of the face, else the save waits `save-unbooked`.
  const signsSaves = (s: BookedSession): boolean => sealedRest.signs(saveSessionOf(s));
  // THE SESSION OF A FACE (the lit set): the daemon mount's standing session for its own bags; a sibling's seated session for a
  // bag that sibling owns. A face no seated session wears answers none, and its save waits: never another face's session.
  const sessionOfFace = (subject: string | null): NodeSaveSession | null => {
    if (subject === null) return null;
    if (subject === sealedCells.face() || sealedCells.wornAt(subject, sealedCells.face() ?? "")) return standingSaveSession();
    const seated = sealedCells.book?.seated().find((s) => s.subject === subject && signsSaves(s)) ?? sealedCells.book?.standing().find((s) => s.subject === subject && signsSaves(s));
    return seated ? saveSessionOf(seated) : null;
  };
  // The session standing FOR ONE DOCUMENT: the one that wears its bag's face (the sealed rest re-checks the match).
  const standingSaveSessionFor = (documentId: string): NodeSaveSession | null => {
    const bag = sealedBagOf(documentId);
    return bag === null || bag.held !== undefined ? standingSaveSession() : sessionOfFace(bag.face);
  };
  // A document the map names sealed after it rested holds clear chunks: they seal under the standing session.
  const sealNowMapped = (documentId: string): void => {
    const session = standingSaveSession();
    if (session === null || sealedBagOf(documentId) === null) return;
    void sealedRest.sealMapped(documentId, session).then((sealed) => {
      if (sealed) console.log(`[sealed-rest] ${documentId.slice(0, 8)}… mapped sealed after it rested clear: its clear chunks sealed and left rest`);
    }, (e: unknown) => console.log(`[sealed-rest] ${documentId.slice(0, 8)}… keeps its clear chunks until its next booked save: ${e instanceof Error ? e.message : String(e)}`));
  };
  // WHAT WAITED ON A DOOR ASKS AGAIN, once per event (the island's door stood, the lift seated its door, the custody key
  // opened): the map moves, so a hydration waiting on it reads again, and every save of `session`'s face that waits in
  // memory seals under it now. No clock re-asks; an event that never comes leaves each save waiting by name, never clear.
  const rebookWaiting = (session: BookedSession | null, why: string): void => {
    mapMoved();
    if (session === null) return;
    void sealedRest.rebook(saveSessionOf(session)).catch((e: unknown) => console.log(`[sealed-rest] a waiting save stays in memory after ${why}: ${e instanceof Error ? e.message : String(e)}`));
    for (const named of slotDocsNamed.values()) for (const documentId of named) sealNowMapped(documentId);
    for (const documentId of deviceDocs.ids()) sealNowMapped(documentId);
  };
  const onSlotNamed = (bagId: string, documentId: string, floor = false, lifted = false, sibling = false): void => {
    // THE LIFT CARRIED A FLOOR WIKI'S CANON IN PLACE (the-veil-ladder#/the-base-model, Ruling 2): the document leaves the
    // vessel's class (the device table and the held homes release it) and files under the face's bag below, where
    // `sealNowMapped` re-files its seal from the vessel's key to the face's. A document the vessel never held releases nothing.
    if (lifted && deviceDocs.release(documentId) !== null) { mapMoved(); reverdictLater(); }
    // A DAEMON DEVICE SLOT files by the group the vessel state names for it, never by the face lit as it announces: it
    // maps held (never clear, never under another face's key) until the vessel state names its owner.
    // A VEIL FLOOR'S WIKI SLOT (`floor`) files the same way: the vessel owns it, so it waits held until the vessel state
    // names it and then seals beside the secret home under the vessel's key, never under a lit face's.
    if (bagId.startsWith(DAEMON_SLOT_PREFIX) || floor) {
      if (deviceDocs.announced(bagId, documentId)) { mapMoved(); reverdictLater(); }
      sealNowMapped(documentId);
      return;
    }
    // A SIBLING'S RESOLVER NAMES ITS DAEMON DEVICE SLOTS ALONE (above): a face's own layer of a user wiki it named would file
    // under the WORN face here, so it files nowhere and the log names it.
    if (sibling && isFaceSlotBag(bagId)) { console.warn(`[sealed-rest] a lit sibling named ${bagId} (${documentId.slice(0, 8)}…): a face's own layer of a wiki files under its own face's mount, never the worn face's map`); return; }
    const named = slotDocsNamed.get(bagId) ?? new Set<string>();
    if (named.has(documentId)) return;
    named.add(documentId);
    slotDocsNamed.set(bagId, named);
    // THE ANNOUNCEMENT NAMES THE DOCUMENT FOR ITS BAG: a clear bag's slot (the island minted it on its own Repo) joins the
    // clear-name roster and its held saves land; a sealed bag's maps by that bag's entry (`nameDocument`).
    vesselFate.name(documentId);
    sealedRest.store.nameDocument(documentId, bagId);
    mapMoved();
    sealNowMapped(documentId);
  };
  // THE SECRET HOME (placement over patterns): the vessel's own secret document rests sealed under the held key its custody
  // keeps. Enrollment or an open (`secret-home-store`) names it here before the Repo moves a byte of it; it maps with no
  // face and no session, and no page recipe, disk mirror or peer ever reaches it.
  const secretHomes = vesselHeldHomes();
  // EACH CARRIED FACE'S SELVES RECORD (persona-selves-sealed#/design): the faces whose plane a proof vouched for (seated once
  // `provenPlanes` stands, below). Each record files under its OWN face while that face stands lit, and under none while it
  // stands shut, so it neither loads nor rests clear until the lift and the floor never reads it (`selvesRecordBagOf`).
  let carriedSelves: () => readonly string[] = () => [];
  // THE SEAL LAYER NARROWS TO CUSTODY (fate-storage; Road A burned 2026-11-28): the secret home seals under the
  // vessel's held key, and nothing else seals. A face's bag, a device slot, a sibling's plane and a selves record
  // rest clear, each in the home its fate names.
  // THE FACE CELL SPEAKS AS IT MOVES: each read names the lit face and the documents the map names for its bags, once per
  // change (the face cell lights at its own place on a sovereign node; `none` at the floor). It reports; it seals nothing.
  let sealedMapNamed = "";
  const sealedBagOf = (documentId: string): SealedBag | null => {
    const face = sealedCells.face();
    const named = face === null ? "none" : `${face.slice(0, 16)}… ${sealedCells.bags().map((b) => `${b}=${sealedMap.docOf(b)?.slice(0, 8) ?? "?"}`).join(" ")}`;
    if (named !== sealedMapNamed) { sealedMapNamed = named; console.log(`[sealed-rest] the map names: ${named}`); }
    return secretHomes.bagOf(documentId);
  };
  // THE HOMES BY FATE (fate-storage): custody holds what something names and no mirror holds (the held homes, a face's
  // persona planes and selves record); replica what a bag the vessel knows, a device filing, the federatable shelf or a local
  // caller names; transit the rest, in this process's memory, until a name arrives (the "unknown means wait" law).
  const clearRoster = clearRosterOf({ names: (documentId) => sealedMap.names(documentId) || deviceDocs.has(documentId), shelf: () => clearShelf });
  const custodyNames = (documentId: string): boolean =>
    secretHomes.has(documentId) || siblingPlanes.bagOf(documentId, litDevices()) !== null || selvesRecordBagOf(documentId, carriedSelves(), litDevices()) !== null;
  const vesselFate = nodeFateStorage(storageDir, async (documentId) => custodyNames(documentId) ? "custody" : (await clearRoster(documentId)) ? "replica" : null, {
    sealsInCustody: (documentId) => secretHomes.has(documentId),
  });
  const sealedDocOf = (bagId: string): string | null => sealedMap.docOf(bagId);
  const sessionIds = new WeakMap<object, NodeSaveSession>();
  let sessionSeq = 0;
  const saveSessionOf = (session: BookedSession): NodeSaveSession => {
    let booked = sessionIds.get(session.signer);
    if (booked === undefined) { booked = { ...session, id: `node-session-${++sessionSeq}` }; sessionIds.set(session.signer, booked); }
    return booked;
  };
  const docStorePort = docStorePortCell(async (bagId) => {
    const documentId = sealedDocOf(bagId);
    const handle = documentId ? (repo.handles as Record<string, { isReady(): boolean; doc(): unknown } | undefined>)[documentId] : undefined;
    if (handle?.isReady()) return automergeSave(handle.doc() as AutomergeDoc<unknown>);
    // A DOCUMENT ITS ISLAND RESTS ITSELF: the island that holds it answers its saved bytes; the vessel opens no copy.
    const door = documentId && handle === undefined ? restDoorOf(repo as never) : null;
    if (!door) return null;
    const answer = await door.read(documentId!, REST_READS_BYTES);
    if (answer.refusal !== undefined) { console.warn(`[docstore] the live document of ${bagId} did not read from its island: ${answer.refusal}`); return null; }
    return answer.value instanceof Uint8Array ? answer.value : null;
  }, {
    onSlot: onSlotNamed,
    // THE ISLAND'S DOOR STANDS (`docstore:answering`): the map re-reads and the standing session's waiting saves seal, once.
    onReady: () => rebookWaiting(standingSaveSession(), "the island's door stood"),
  });
  const docStoreDoor: NonNullable<CapabilityRecord["docStore"]> = (port) => docStorePort.attach(port);
  // V2: the daemon island's secret home asks this rest before each secret act (`vesselRestAsker`).
  const restsSealedDoor: NonNullable<CapabilityRecord["restsSealed"]> = (documentId) => sealedRest.restsSealed(documentId);
  const restsNamedDoor: NonNullable<CapabilityRecord["restsNamed"]> = (documentId) => sealedRest.namesDocument(documentId);
  // THE BASE PINS WHAT SEALED: each island's Synced tree asks whether the heads a pin read rest here before the pin reaches
  // its directory. This replica holds them, that one document's flush lands, and no save of it waits in memory.
  // The Repo stands further down this boot, so the door reads it at each ask, never at composition.
  const restsAtDoor: NonNullable<CapabilityRecord["restsAt"]> = (...ask) =>
    repoHeadsRestAt(repo as never, (documentId) => sealedRest.store.waiting(documentId))(...ask);
  // THE SAVE BOOK'S REST, TOLD: once a save of a document lands and none of its saves waits in memory, every island hears it,
  // and each pending pin of that document asks again (`rest:rested`).
  const restedDoor: NonNullable<CapabilityRecord["rested"]> = (listener) => { restedListeners.add(listener); return () => { restedListeners.delete(listener); }; };
  // THE TRAP-NAMED DOCUMENTS HOLD ON EVERY LOAD PATH (`engine-fall`): each document a resting engine fall names in flight
  // reaches the engine through no path, the storage source's included, until the hand clears the count.
  const heldBack = heldInFlight(readEngineFalls(storageDir));
  // THE REST-OWED WATCH (No silent loss): every save held back numbers here, so a write door reads, after its flush, which
  // documents its call wrote still wait unsealed, and answers `owed` rather than a bare ok (`restOwedAfter`).
  const owedWatch = restOwedWatch({ waiting: (documentId) => sealedRest.store.waiting(documentId) });
  const restedListeners = new Set<(documentId: string) => void>();
  // EACH HELD SAVE'S SENTENCE PRINTS ONCE PER DOCUMENT AND FATE while that document waits (`heldFateLine`): a signer that
  // refuses for a whole boot names itself once, never once per save. The document's next rest clears its told fates.
  const heldTold = new Map<string, Set<string>>();
  const tellOnce = (documentId: string, fate: string): boolean => {
    const told = heldTold.get(documentId) ?? new Set<string>();
    if (told.has(fate)) return false;
    told.add(fate);
    heldTold.set(documentId, told);
    return true;
  };
  const sealedRest = composeSealedRest<NodeSaveSession>({
    // HOLD-BACK OUTERMOST OVER EVERY HOME; a save that landed in transit rested nowhere durable, so it tells no rest.
    inner: restedOnSave(holdBackStorage(vesselFate, heldBack, (line) => console.warn(`[lararium] ${line}`)), (documentId) => {
      if (vesselFate.transits(documentId)) return;
      if (sealedRest.store.waiting(documentId) === 0) heldTold.delete(documentId);
      if (restedListeners.size === 0 || sealedRest.store.waiting(documentId) > 0) return;
      for (const listener of [...restedListeners]) listener(documentId);
    }),
    bagOf: sealedBagOf,
    sessionFace: () => sealedCells.face(),
    openFaces: openFaceSubjects,
    wornAt: (face, subject) => sealedCells.wornAt(face, subject),
    // THE REST SEALS FOR THE ROSTER (cabal-realm#/the-working-layer): a realm working layer's bag takes a save from any lit face
    // the vessel's ledger seats in its realm, each under its own session and holder, and opens whichever writer the holder
    // verified under the roster. The ledger's seat entries mirror the realm's key Document (`projectWorkingLayerRoster`).
    realm: {
      keeps: (bagId) => realmOfBag(bagId) !== null,
      wears: (bagId, subject) => {
        const realm = realmOfBag(bagId);
        const group = realm === null ? undefined : litDevices().find((f) => f.face === subject)?.group;
        return realm !== null && typeof group === "string" && workingLayerSeats(realm.ledger, realm.realmId, realm.slug).has(group);
      },
    },
    door: vesselDocStoreDoor<NodeSaveSession>(() => docStorePort.port(), {
      book: (ask, verb, session) => sealedCells.book?.hold(ask, verb, session) ?? (() => {}),
      idPrefix: `docstore-${process.pid}`,
      faceKeyOf: (subject) => faceKeyOfSubject(subject),
    }),
    flushRepo: (documentIds) => flushRepoAndDoor(repo as never, documentIds),
    // A DROPPED SIGNER STANDS FOR NOTHING: a booking whose session's signer dropped (a place session's re-mint, an anchor
    // move, a switch) gives way to the session standing now, or waits `save-unbooked`, never `signer-refused`.
    stands: (session) => !session.signer.dropped,
    // A SAVE HELD BACK NAMES WHY: the store's refusal, and for a seal the holder refused, the holder's own refusal and cause.
    // A SAVE REFUSED OUTRIGHT rests nowhere and waits nowhere: the watch hears it, so its write door answers owed.
    // A DOCUMENT AT ITS COUNTED CEILING ESCALATES (`held-bound`): one error line names it, its writer's door answers owed,
    // and the census lists its entry at its bound.
    onRefused: (refused) => {
      const { documentId, refusal, cause } = refused;
      owedWatch.notice({ documentId, refusal: "save-refused", error: refusal, ...(cause !== undefined ? { cause } : {}) });
      if (!tellOnce(documentId, `refused\u0000${refusal}`)) return;
      if (refusal === "held-bound") console.error(`[sealed-rest] ${refusedFateLine(refused)}`);
      else console.log(`[sealed-rest] ${refusedFateLine(refused)}`);
    },
    // FOUR FATES, FOUR SENTENCES (`heldFateLine`): each names where the save rests while it waits, what a stop does to it,
    // and the act that seals it; the bag and the face the map reads name the entry behind the document.
    onHeld: (held) => {
      owedWatch.notice(held);
      if (!tellOnce(held.documentId, `${held.refusal}\u0000${held.error ?? ""}\u0000${held.rests ?? ""}\u0000${held.carried === true ? "carried" : ""}`)) return;
      const line = `[sealed-rest] ${heldFateLine(held)}`;
      // A content-free sync state loses nothing at a stop, and a save at rest under the vessel's key survives one: neither cries.
      if (held.syncState !== true && held.rests !== "sealed-pending") console.warn(line);
      else console.log(line);
    },
    // A HYDRATING LOAD THAT WAITS NAMES WHAT IT WAITS ON, once per document and refusal: the refusal and the bag holding it.
    onHydrationWait: ({ documentId, refusal, bagId }) => console.log(`[sealed-rest] ${documentId.slice(0, 12)}… waits to hydrate on ${refusal}${bagId ? ` in ${bagId}` : " (no bag names it yet)"}; it reads again at the next map move`),
    // A restart's hydration: a sealed document the engine asks for ahead of the dial waits for its map, never strands;
    // the Repo's stand-down ends the wait by name.
    hydrates: true,
  });
  // THE MAP MOVED: a hydration waiting on custody reads again, and every transit document a name now reaches moves home.
  const mapMoved = (): void => {
    sealedRest.store.mapMoved();
    void vesselFate.moved().catch((e: unknown) => console.warn(`[homes] a transit document stays in transit: ${e instanceof Error ? e.message : String(e)}`));
  };
  // A STAND-DOWN THAT LEAVES A SAVE UNSEALED NAMES IT: each document, the refusal that held it and the bag the map names for
  // it now, never a byte of its body. Such a save rests nowhere new; only a replica that holds its change can hand it back.
  const nameHeldSaves = (waiting: number): void => {
    const entries = sealedRest.store.held();
    const carried = entries.reduce((n, held) => n + (held.pending ?? 0), 0);
    console.log(`[sealed-rest] ${waiting} save(s) leave unsealed: ${carried} rest sealed-pending under the vessel's key (the next boot reads them back), ${waiting - carried} leave in memory alone (the replica that holds each change hands it back by sync after the next unlock)`);
    for (const held of entries) console.log(`[sealed-rest]   ${held.refusal}: ${held.documentId.slice(0, 12)}… ${held.saves} save(s), ${held.pending ?? 0} sealed-pending, bag ${held.bagId ?? "(none mapped)"}${held.atBound === true ? " (at its ceiling)" : ""}`);
  };
  // THE TEARDOWN TESTIFIES: the stand-down prints one line per document that waited (sealed, carried, dropped) and one
  // closing line whatever the count, so a stop's log always shows what the sealed rest did with its waiting saves.
  const standSealedRestDown = async (): Promise<number> => {
    let entries = 0;
    const waiting = await sealedRest.standDown((sealedCells.book?.seated() ?? []).map(saveSessionOf), (entry) => { entries++; console.log(`[sealed-rest] ${standDownLine(entry)}`); });
    console.log(`[sealed-rest] stand-down: ${entries} document(s) waited as the stop began; ${waiting} save(s) leave unsealed`);
    if (waiting > 0) nameHeldSaves(waiting);
    return waiting;
  };
  // THE FLOOR PIN SET (house ruling "The admit's gate pin": a floor route's full pin travels through an authenticated
  // relation): each sovereign session hears, at open, the floor pins this
  // hearth stands at the Nexus that seated it, the same pins the floor gates below derive (`hearthFloorPins`).
  let adapterConnected!: () => void;
  let adapterFailed!: (reason: unknown) => void;
  const adapterReady = new Promise<void>((resolve, reject) => { adapterConnected = resolve; adapterFailed = reject; });
  // THE VEIL AT THE WIRE (residency-follows-the-contract#/faces-sit-flat): the Repo's own peer id and store id name the vessel's
  // floor scope and reach the house's islands alone, so they stay as the worn hat turns. Each wire leg presents the alias of
  // the (face, Nexus) it serves (`wire-legs`) and rests a peer's sync state under that pair: a session on the sync gate reads
  // the pair it faced as it opened, the client dial the pair it presents. No peer reads one identifier under two faces.
  const wire = wireIdentityOf({ store: sealedRest.store, face: null });
  const sessionLegs = gateLegs(wornGroup);
  const gateSync = gateSyncServer({ adapterConnected: adapterReady, settle: gateSessionSettles(wire, sessionLegs), floorPins: async (nexus) => hearthFloorPins(nexus, await vesselFloorKeyDoor()), floorProof: hearthFloorProof });
  const syncSessions = gateSessionRegistry((channel, session) => gateSync.onOpen(channel, session));
  const gateServer = faceGateServer({
    onRefuse: (path, refusal) => console.warn(`[lar-gate] an upgrade on ${path.slice(0, 24)}… refused before any 101 (${refusal})`),
  });
  stood.push({ what: "the sync gates", down: () => { gateServer.close(); syncSessions.close(); gateSync.close(); } });
  const network  = seatGateLeg(wire, new ListeningWSServerAdapter(gateSync.wss as unknown as typeof wss), gateSync, sessionLegs,
    (refusal, peerId) => { if (refusal !== "store-gossip") console.warn(`[wire] the sync gate's leg said nothing to ${peerId.slice(0, 12)}… (${refusal})`); });
  adapterReady.catch(() => { /* the connect throw rides its own caller; the gate closes each held channel on this rejection */ });
  network.connected.then(adapterConnected, adapterFailed);
  const peerIdentifierMap = new Map<string, string>();
  // The self-slot CLASS map — peerId → the class the keyholder vouched at admission. Populated in the
  // SAME microtask as peerIdentifierMap so that by the time the outer admission gate sees a peer in
  // peerIdentifierMap (its admit condition), the class is already keyed — no read-before-set window for
  // an admitted same-operator peer. A WS peer absent here (or present-but-not-same-operator) reads as the
  // stricter cross-operator class at the sharePolicy (fail-closed).
  const peerClassMap = new Map<string, PeerClass>();
  // peerId → the Nexus whose gate seated the peer's session: a refold reads that Nexus's posture for it.
  const peerNexus = new Map<string, string | null>();
  // peerId → the session its gate seated, while its socket stands. `peerIdentifierMap` keys the FACE key a gate proved,
  // never a device: every consult that reads a peer's DEVICE (the edge ring's shadow, the fetch door's fleet class, the
  // PersonaGroup ring) reads it here, through the D4 device book (`seatedDeviceKey`), and an unbound face reads none.
  const peerSessions = new Map<string, GateSession>();
  // The D4 binding, set once the device book stands (below); until then every face reads unbound.
  let deviceOfPresenter: ((seat: SeatedPresenter) => FaceDeviceReading) | null = null;
  const deviceOfPeer = (peerId: string): string | null =>
    seatedDeviceKey(peerSessions.get(peerId), (x) => (deviceOfPresenter ? deviceOfPresenter(x) : { unreadable: "face-device-unbound" }));
  // Every device a gate-seated session under this proven face key was certified to (D4); an unbound face reads none.
  const seatedDevicesOfFace = (key: string): string[] => {
    const face = provenVesselKeyOf(key);
    if (face === null) return [];
    const out: string[] = [];
    for (const [pid, ident] of peerIdentifierMap) {
      if (provenVesselKeyOf(ident) !== face) continue;
      const device = deviceOfPeer(pid);
      if (device !== null) out.push(device);
    }
    return out;
  };
  // The refold's same-operator sweep, set once the gates' readers stand (below).
  let sweepSameOperator: (() => void) | null = null;
  // D3: the bootstrap's tiddlers once the boot reads them, and one scoped view per same-operator session over the
  // planes of the face its gate proved (`face-fleet-view`). The share verdict reads a same-operator peer through it.
  let faceBootTiddlers: Record<string, { text?: string }> | null = null;
  // The mounted face's persona/identities/circles planes pass the face proof in the daemon open, which dresses the hat's `proof`: the
  // gates, the same-operator views and every other reader of the mounted face's planes read nothing until it stands.
  // The persona planes a face proof vouched for, by group: the mounted face's own, and each anchored face's whose held log names its url.
  // Registration and every reader of a face's plane (the selves plane, the bag list) read THIS, never the bootstrap's list.
  const provenPlanes = new Map<string, string>();
  carriedSelves = () => [...provenPlanes.keys()];
  // The live system documents THIS vessel holds, named by the Kahu realm at boot (`standKahuCanon`): empty outside the cabal.
  let kahuCanon: KahuCanonDocs = {};
  // The custody group's Kahu admission as the carriage board reads NOW (`watchKahuStanding`): the wire consult and the
  // same-face bridge read it, so a counted removal closes the canon at the board's next change (road `P26`).
  // EVERY HOME'S STANDING, ONE BOOK (road `P26`; Sol's reads, SHOULD 3 and BLOCKER 4): the primary home's watch and one per
  // carried home Nexus the protected ids were classed under. A document decides on ITS home's standing; an unwatched home
  // reads not admitted (fail closed); a charter roll re-reads every watch.
  const kahuStandings = kahuStandingBook();
  stood.push({ what: "the Kahu standings", down: () => kahuStandings.close() });
  // THE PROTECTED DOCUMENTS, classed by IDENTITY (road `P26`; controller design ruling 2026-10-31): the live Kahu canon's
  // ids, derived durably (`kahuProtectedDocIds`), so a retained replica keeps its class after a removal, across a reboot and
  // under any alias. ONE guard at the head of the share verdict withholds them from every wire or sibling peer that does not
  // hold Kahu reach live (`kahuHandAtWire`), ahead of the same-face bridge and the realm gate.
  // The holder recounts at every classification source's write (a kept registration, a key re-issue), on every board
  // change, on the charter path and at boot; a map that moved re-asks the Repo's cached share verdicts.
  // It stands in `systemCanon` (where the seal home and the reverdict stand), before any wire peer can.
  let kahuProtected: ReturnType<typeof kahuProtectedHolder> | null = null;
  // Each carried home Nexus the holder names gets its own live standing watch, once; a home whose board cannot stand a watch
  // stays unwatched and reads not admitted.
  let kahuStandingVessel = "";
  const standCarriedKahuStandings = async (): Promise<void> => {
    const primary = kahuStandings.primary;
    if (!primary) return;                                // the primary watch names its own Nexus first
    for (const nexus of kahuProtected?.homes() ?? []) {
      if (nexus === primary.nexus || kahuStandings.hasCarried(nexus)) continue;
      try {
        const watch = await watchKahuStanding({
          repo, sealHome, vesselKey: kahuStandingVessel, personaGroupId: wornGroup(), aid: nexus,
          onChange: () => reverdict(),
          // A carried home's board carries its key hand-overs too: every change recounts, as the primary's does.
          onBoardChange: () => { void recountKahuProtected().catch(() => {}); },
        });
        kahuStandings.addCarried(nexus, watch);
      } catch (err) { console.warn(`[kahu-realm] no live standing at the carried home ${nexus.slice(0, 18)}…: ${String(err)} (its canon stays withheld)`); }
    }
  };
  /** The primary standing reads for the worn face: a wear closes the watch before it and stands its own. */
  const watchWornKahu = async (): Promise<void> => {
    kahuStandingVessel = wornAtomKey();
    const watch = await watchKahuStanding({
      repo, sealHome, vesselKey: wornAtomKey(), personaGroupId: wornGroup(),
      onChange: () => { void recountKahuProtected().catch(() => {}).finally(() => reverdict()); },
      onBoardChange: () => { void recountKahuProtected().catch(() => {}); },
    });
    kahuStandings.primary?.close();
    kahuStandings.setPrimary(watch);
  };
  const recountKahuProtected = async (): Promise<void> => { await kahuProtected?.recount(); await standCarriedKahuStandings(); };
  // ONE ID MAP, TWO CLASSES (`protectedDocsOver`): the vessel's private documents, then the Kahu canon over them.
  // RECOUNT BEFORE SERVE (Sol's reads, SHOULD 2 and BLOCKER 3): an ask reads the ids once no recount queued before its read
  // stays pending, in that same turn. A torn count withholds every document from every wire peer until a whole recount
  // (controller re-ruling 2026-10-31); so does a bootstrap that tore after a whole read (lane `ralias`), and so does a holder
  // that has not stood yet (T22): until `systemCanon` stands it, the readings read incomplete.
  // THE WORKING LAYERS (cabal-realm#/the-working-layer): every wiki's working layer rests in a realm the vessel ledger names.
  // The ledger stands once the vessel key reads (below); until then no working layer classes, and none exists to serve.
  let workingLayerLedger: DocHandle<LarDoc> | null = null;
  let workingLayerIds: ReadonlyMap<string, string> = new Map();
  const readWorkingLayerIds = (): void => { workingLayerIds = workingLayerDocIds(workingLayerLedger?.doc()); };
  const protectedReadings = protectedDocsOver(() => kahuProtected, vesselPrivate, () => workingLayerIds);
  let boundWaiter: Promise<void> | null = null;
  const protectedDocs = protectedDocGuard({
    ...protectedReadings,
    // A tripped bound withheld asks: once the queue drains, re-ask the cached verdicts (one waiter at a time, no clock).
    onBound: () => {
      if (boundWaiter) return;
      boundWaiter = (async () => {
        try { while (kahuProtected?.pending() === true) await kahuProtected.settled(); } catch { /* the re-ask still runs */ }
        boundWaiter = null;
        reverdictLater();
      })();
    },
    decide: {
      "kahu-canon": (peerId, documentId) => kahuHandAtWire({ session: peerSessions.get(peerId), custodyGroup: wornGroup(), faceProven: Boolean(hats.worn()?.proof), canon: kahuCanon,
        kahuStanding: kahuStandings.heldAt(kahuProtected?.homeOf(documentId) ?? null) }),
      // A vessel-private document crosses only where a relation the peer PROVED already opens it: the scoped view of the face
      // its same-operator session proved, the sibling gate, a face-join grant on the face's own planes (lane `ralias`).
      // Ownership reads first: the document crosses only to a peer proven as its owning face (the train's Sol read).
      // A working layer crosses only to a device of a face the vessel seated in that working layer's realm (its ledger's seat notes,
      // written beside each Keyhive seat the share door made; a face the entry stopped naming loses its note at the revoke).
      "realm-working-layer": workingLayerDecider({
        realmOfDoc: (documentId) => workingLayerIds.get(documentId),
        faceOfPeer: (peerId) => faceViews.faceOf(peerId),
        holds: (realmId, face, documentId) => workingLayerDocumentSeatHolds(workingLayerLedger?.doc(), realmId, documentId, face),
      }),
      "vessel-private": (peerId, documentId) => vesselPrivateRelationOpens({
        owner: vesselPrivate.ownerOf(documentId), wornFace: wornGroup(), peerFace: faceViews.faceOf(peerId),
        sibling: Boolean(siblings?.provenKeyOf(peerId as PeerId)), siblingGate,
        sameOperator: peerClassMap.get(peerId) === "same-operator", sessionFace: faceViews.gateFor(peerId),
        faceGrant: faceGrantRing, peerId, documentId,
      }),
    },
  });
  // The mounted face also reads this vessel's wikis, catalog and bags (the bridge until O1, `face-fleet-view`).
  let catalogForViews: (() => LarDoc | undefined) | null = null;
  // A HAT'S KAHUA STAGE (`docs.stage`) stands adopted off its verified projection at the face proof below (`adoptKahuaPlane`): the
  // face's `kahua` facet and the daemon island's `bags/kahua` grant read it there, never a catalog entry.
  let promoteWiringRef: ReturnType<typeof promoteWiring> | null = null;
  /** Wikis that booted before the face's approvals could read (the herm wakes ahead of every face); the watch reads them again. */
  const bootedEarly = new Set<string>();
  const promotedFor = (wiki: string): Promise<readonly string[]> => {
    if (promoteWiringRef) return promoteWiringRef.boot.promotedFor(wiki);
    bootedEarly.add(wiki);
    return Promise.resolve([]);
  };
  let promoteHandlers: ReturnType<typeof promoteMainVerbs> | null = null;
  let promoteVerbsStand = false;
  let pushPromoteSnapshot: (() => Promise<void>) | null = null;
  let setupPromotePanel: (() => Promise<void>) | null = null;
  let rebuildPromoteWiring: () => void = () => {};
  const faceViews = faceFleetViews(() => (hats.worn()?.proof ? faceBootTiddlers : null), wornGroup,
    () => (catalogForViews ? bridgeBooks(catalogForViews(), kahuCanon) : new Set<string>()),
    (group) => hats.of(group)?.docs.stage ?? null,
    (group) => hats.of(group)?.docs.board ?? null,
    // THE FACE'S DAEMON WORKING SLOT (road entry `L4f`): the document the vessel state names for that face's working slot.
    (group) => { const id = deviceDocs.ids().find((d) => deviceDocs.workingGroupOf(d)?.toLowerCase() === group.toLowerCase()); return id ? `automerge:${id}` : null; });
  stood.push({ what: "the face views", down: () => faceViews.close() });
  // THIS HEARTH'S OWN HOSTING DOCS — one per Nexus it carries, under its own gate key. A contracted peer (a carrier
  // of that Nexus) replicates them for the cross-check every walker's fork reading rests on. Filled once the vessel
  // key and the carried set are read, below, and on every roll.
  const ownHostingDocs = new Set<DocumentId>();
  // The carriage board of this vessel's own island — on the shelf for carriers, withheld from walkers.
  let ownCarriageBoard: DocumentId | null = null;
  // THE ROOT MAP — peerId → a persona-root nym. The REALM consult reads it (`contractNymOfPeer`) and nothing
  // fills it: no root-signed edge travels on any socket, and no proof binding a leaf to a root travels on the
  // wire. The seat stands for the realm doc's write side. The membership consult never reads it.
  const peerContractNymMap = new Map<string, string>();
  // THE LEAF MAP's input — the admit each admitted socket PRESENTED at THIS gate, as it rode, under the face key the
  // gate's chain proved (no vessel key rides the gate). Keyed at the seat below and handed to the membership holder,
  // which verifies it (leaf proof · held against the carried Nexus's deny board and antigen · carried set) and
  // alone decides whether the peer stands in the leaf map. A peer that presented no admit keys `null`.
  const peerBindings = new Map<string, SocketBinding | null>();
  // Forward-declared: the holder stands once the vessel's island is known, below, and replays `peerBindings`.
  let nexusMembershipHolder: NexusMembershipHolder | null = null;
  // The dial's re-presentation check — set once the dial stands (below); a board change or a refresh calls it.
  let representIfMoved: ((ward?: WardCredential, nexusAid?: string) => Promise<void>) | null = null;
  // THE CHARTER'S HEARTH, at the other end of a socket THIS vessel dialed. The realm's return lane reads it:
  // the operator pinned that gate key out of band and imported that hearth's charter, so the realm's own
  // registered books federate back toward it. Filled by the dial below; empty on a vessel that dials nobody.
  const charterHearthPeers = new Set<string>();
  // THE DIAL'S SEAT MAPS: the class, standing and view a dialed peer takes, and the hearth the realm's return lane names.
  const dialSeatMaps: DialSeatMaps = { peerClassMap, peerNexus, faceViews, dialedHearth: null, dialedPeer: null };
  // THE ONE ARRIVAL TABLE (road `P26`; controller transport ruling 2026-10-31): every relation a peer holds here stands on the
  // arrival that proved it, keyed by (adapter, peerId) (`peerArrivals`). A replacement arrival of the id on another adapter
  // drops the relation and clears what it seated; an arrival's own leave removes that arrival alone.
  // Each inbound arrival keeps its own unseat and, once seated, the socket it arrived on: a leave reaches the arrival whose
  // socket closed and never a newer one of the same id (generation identity, Sol's transport read).
  const inboundUnseats = new Map<string, { readonly unseat: () => void; socket: { readonly readyState: number } | null }>();
  const clearInboundPeer = (peerId: string): void => {
    peerBindings.delete(peerId);
    peerNexus.delete(peerId);
    peerSessions.delete(peerId);
    peerIdentifierMap.delete(peerId);
    peerClassMap.delete(peerId);
    faceViews.drop(peerId);
    void nexusMembershipHolder?.present(peerId, null);
  };
  network.on("peer-candidate", ({ peerId }: { peerId: string }) => {
    // Marked in the emit itself, before the Repo's network subsystem hears the arrival.
    const arrival = { gate: "inbound" } as const;
    const held = { unseat: peerArrivals(repo).mark(network, peerId, arrival, () => clearInboundPeer(peerId)), socket: null as { readonly readyState: number } | null };
    inboundUnseats.set(peerId, held);
    queueMicrotask(() => {
      if (peerArrivals(repo).of(peerId)?.relation !== arrival) return;   // replaced before the seat: the newer arrival holds the id
      const socket = (network.sockets as Record<string, unknown>)[peerId];
      if (socket && typeof socket === "object") {
        held.socket = socket as { readonly readyState: number };
        // THIS arrival's own socket closing unseats THIS arrival alone.
        try { (socket as { once?: (e: string, f: () => void) => void }).once?.("close", () => { held.unseat(); if (inboundUnseats.get(peerId) === held) inboundUnseats.delete(peerId); }); }
        catch { /* the adapter's leave still reaches it below */ }
      }
      const session = socket ? gateSync.sessionOf(socket) : null;
      if (session) {
        const face = session.class === "same-operator" && session.face ? `, face ${session.face.personaGroup.slice(0, 12)}…` : "";
        console.log(`[lar-gate] session ${peerId.slice(0, 12)}…: ${session.class}${face}`);
        // The key the gate proved: the session's face key, or a faceless place's own key. No vessel key rides.
        const identHex = session.scope?.faceKey ?? session.placeKey;
        if (identHex) peerIdentifierMap.set(peerId, identHex);
        peerSessions.set(peerId, session);
        peerClassMap.set(peerId, session.class);
        peerNexus.set(peerId, session.scope?.nexus ?? session.standing?.aid ?? null);
        // D3: the view of the face this session proved, for a same-operator seat alone.
        faceViews.seat(peerId, session.class === "same-operator" ? session.face : null);
        // THE LEAF SEAT. The gate read this session's admit HELD before its verdict; the holder keeps the admit as it
        // rode, under the face key the gate's chain proved, so every later refold re-reads it. A session that rode no
        // admit seats `null`.
        const binding: SocketBinding | null = session.class === "contracted" && session.arm?.kind === "admit" && session.scope
          ? { presentedAdmit: { admit: session.arm.admit, lineage: session.arm.lineage }, faceKey: session.scope.faceKey }
          : null;
        peerBindings.set(peerId, binding);
        void nexusMembershipHolder?.present(peerId, binding);
      }
    });
  });
  // A socket that closes takes its presentation with it: the next socket from the same peer presents afresh.
  network.on("peer-disconnected", ({ peerId }: { peerId: string }) => {
    const held = inboundUnseats.get(peerId);
    // A leave whose id now names a newer arrival on a socket still open belongs to an older socket: the newer stands.
    if (!held || (held.socket !== null && held.socket.readyState !== 3)) return;
    held.unseat();
    inboundUnseats.delete(peerId);
  });
  // The #59 antigen ring — the live Kapae-immune consult. Forward-declared here (the sharePolicy closes
  // over it) and STOOD once the operator's own nym (its Nexus key) is loaded, below. Null reads UNSTOOD: the share
  // verdict withholds every document from a wire or sibling peer until the ring stands (`unstoodShareInputs`).
  let antigenRing: AntigenRing | null = null;
  // The self-slot FEDERATION gate — the federatable-own/private-own classifier for a CROSS-OPERATOR peer.
  // Forward-declared (the sharePolicy closes over it) and STOOD once the operator's own nym is loaded,
  // below (the nexus pubkey it addresses the federatable planes from). Null keeps the pre-classification
  // boot window inert (no peer gated) — correct: no doc crosses to any WS peer until the gate arms anyway.
  let selfSlotFedGate: FederationGate | null = null;
  /** The same gate with no hat's ring over it: what a wear composes the next ring on, and what stands while none is worn. */
  let ringlessGate: FederationGate | null = null;
  /** The deterministic public boards of this vessel's Nexus (`DeterministicFederationGate`): what the clear-name roster reads. */
  let clearShelf: FederationGate | null = null;
  // The SIBLING CHANNEL and the gate its peers pass — forward-declared (the sharePolicy closes over both) and
  // stood once the mounted face's KEL is walked, below. A sibling holds standing only: the gate is the PersonaGroup
  // ring's sibling path over the public boards, and null denies every doc (fail-closed).
  let siblings: SiblingNetworkAdapter | null = null;
  let siblingGate: FederationGate | null = null;
  // The PersonaGroup ring (set once it assembles, below): the vessel-private decider asks its face-join grant path alone.
  let faceGrantRing: PersonaGroupIdentityRing | null = null;
  // The REALM plane — the relation's shared CRDT (realm-bag-brief). Stood once the oracle plane loads and a
  // charter names a realm; INERT (null) on a vessel outside every relation. Its gate composes ATOP the
  // deterministic shelf: the realm doc and each steward-registered bag's doc federate to a MEMBER peer alone.
  let realmPlane: RealmPlanesHolder | null = null;
  // THE EDGE SHADOW RING (kapae#/reach) — one live reading of this vessel's fleet board and realm boards, which
  // the sorter, the share verdict, carriage serve and the realm's gates all consult. Stood beside the Repo,
  // below. The ring itself answers fail-closed until its first fold lands; null (no Repo yet) reads UNSTOOD, and the
  // share verdict withholds every document from a wire or sibling peer until the ring stands.
  let edgeShadows: EdgeShadowRing | null = null;
  // The nexus-doc MEMBERSHIP consult — the carry-split's member gate (a cross-operator MEMBER blind-transits a
  // sealed plane; a STRANGER reaches only the public shelf). Forward-declared (the sharePolicy closes over
  // it) and STOOD once the operator's own nym is loaded, below. Null keeps every cross-operator STRANGER
  // (public-read only) through the boot window — the fail-closed default (a node never assumes Nexus-pono).
  let nexusMembership: NexusMembership | null = null;
  // THE SEAL-PRODUCER — a LIVE sealed-plane registry, empty at boot (fail-closed: behaves EXACTLY as
  // DENY-ALL until the encrypt-on-CAS installer seals a body). `sealRegistry.seal` is the oracle the
  // sharePolicy closes over; the moment `installSealedBody(sealRegistry, …)` seals a cad body, its docId
  // registers here AS A SIDE-EFFECT and the member blind-transit lane opens for that ciphertext body. A
  // cleartext body reaches no encrypt path → never registers → a doc can never self-label sealed.
  const sealRegistry = makeSealedPlaneRegistry();
  // THE WIRE PROBE, armed by the caller or by `LAR_WIRE_LOG=1` on a STAGED vessel. It reads the verdict on both
  // hooks and every sync message the Repo moves, so a witness can quote the sequence for one (peer, document)
  // from a peer's request through the holder's next change. Unarmed it is null and wraps nothing.
  const wireProbe: ShareVerdictSink | null = opts.onShareVerdict
    ?? (process.env["LAR_WIRE_LOG"] === "1"
      ? (v: ShareVerdictRecord) => console.log(`[wire] verdict ${v.hook} peer=${v.peerId} doc=${v.documentId ?? "-"} → ${v.verdict}`)
      : null);
  // THE HOUSE'S OWN ISLAND PEERS, PROVEN (road `P26`): the peers that reached this Repo on an adapter the vessel attached for
  // its own islands (`islandPeersOf`). Read through this cell, which the Repo's own set fills once the Repo stands; until
  // then no peer reads as the house's own.
  let houseIslands: { has(peerId: string): boolean } = new Set<string>();
  let asksFirst: AsksFirstFn = () => false;
  // The wiki islands among them (the pool marks each): they render pages and receive no custody document.
  let wikiIslands: { has(peerId: string): boolean; mountOf(peerId: string): WikiIslandMount | null } = { has: () => false, mountOf: () => null };
  // A WIKI ISLAND RECEIVES WHAT ITS OWN MOUNT NAMES (`wiki-island-reach`): the bag the vessel files each document under, by the
  // resolver's names, the daemon document's own layer and the catalog's entries.
  const vesselDocBagOf = vesselDocBags({ slotDocs: slotDocsNamed, catalog: () => sealedCells.catalog(), named: () => [[DAEMON_BAG_ID, sealedCells.mounted(DAEMON_BAG_ID)]] });
  const wikiReach = wikiIslandReach({ mountOf: (peerId) => wikiIslands.mountOf(peerId), bagOf: vesselDocBagOf, proven: (peerId) => houseIslands.has(peerId) });
  // The deny set GROWS as the vessel state names device documents: each growth re-asks every cached verdict.
  const vesselOnly = vesselOnlyBook(() => repo);
  const repo = openRepo({
    signer: null,
    // EVERY DOCUMENT COMPACTS BY COUNT AND BYTES, never by clock (`compactingStorage`): the burned control document's outcome ledger
    // grew a 30 MB snapshot, so the engine's own policy (incremental bytes reach the snapshot's) left thousands of chunks
    // standing between compactions. The live document a compaction snapshots comes off this Repo's own handle table.
    storage: wire.storage,
    compaction: {
      onFault: (documentId, error) => console.warn(`[lararium] compaction of ${documentId} faulted; its chunks stay at rest: ${error instanceof Error ? error.message : String(error)}`),
    },
    peerId: wire.peerId,
    // THE PROTOTYPE-KEY SHORE: a sync message carrying a `__proto__` key never reaches the Repo.
    network: [shoreInbound(network)],
    // Two rings: WS peers (outside) must have passed a face gate; the
    // vessel's OWN islands (MessageChannel peers — daemon + wiki workers) are
    // house members and share freely. Without the island ring, main never
    // relays daemon-island-minted docs (personal/draft bindings) to the wiki
    // island and its slot-resolve hangs at boot.
    //
    // The node passes no identity slot.
    //
    // ONE VERDICT, BOTH HOOKS. A bare `sharePolicy` fills automerge-repo's ANNOUNCE hook alone and leaves
    // ACCESS wide open, so a peer that REQUESTS a doc by id pulls it whatever the verdict said — and every
    // `bags/*` id derives from the shared genesis (mesh `shareConfigOf`, measured in
    // share-policy-is-access.test.ts). The verdict below is an ACCESS verdict; mesh's `shareConfigOf` seats it on both.
    share: shareConfigOf(async (peerId, documentId) => {
      // THE ADMISSION LANDS FIRST. The WS adapter emits `peer-candidate` BEFORE it keys the socket into
      // `network.sockets`, and the Repo's listener resolves this verdict synchronously inside that emit — so a
      // read of `network.sockets[peerId]` here answered `undefined` and the peer read as an in-process house
      // member, for every doc the vessel held at that instant. The identifier/class/contract-nym maps above
      // fill in a microtask queued during the same emit; yielding one microtask here lets them land before a
      // single byte is decided (measured: a stranger at the floor read a private plane).
      await new Promise<void>((settle) => queueMicrotask(settle));
      const wsSocket = (network.sockets as Record<string, unknown> | undefined)?.[peerId];
      // A WIKI ISLAND NEVER RECEIVES ANOTHER WIKI'S LAYER, THE DAEMON DOCUMENT OR A FACE'S PLANES: its replica holds what it
      // receives, so the vessel withholds every document its mount does not name. A hat's island receives that hat's own layers.
      const reached = wsSocket ? undefined : wikiReach(peerId, documentId);
      if (reached !== undefined) return reached;
      // VESSEL-ONLY DOCUMENTS STAY ON THIS VESSEL: the secret home and every document the vessel state names reach the
      // house's own proven islands alone, never a wire peer, sibling or other device, whatever lane would otherwise admit them.
      // It reads BY BAG as well as by name: a device-private document any boot-time source files (a held home, an announced
      // device slot, a catalog entry) stays here before the vessel state hydrates and while its custody entry cannot read.
      // ONE DOCUMENT YIELDS (road entry `L4f`): the daemon wiki's working slot of the face this peer's session proved. The lanes
      // below then decide it, and that face's own fleet view lets it through (`faceFleetViews`).
      const peerFace = faceViews.faceOf(peerId);
      const ownFaceWorking = peerFace !== null && documentId !== undefined && deviceDocs.workingGroupOf(String(documentId))?.toLowerCase() === peerFace.toLowerCase();
      const vesselVerdict = vesselOnlyShareVerdict(vesselOnlyClass({ named: vesselOnly, held: secretHomes, device: deviceDocs, catalog: () => sealedCells.catalog() }), { has: (p) => houseIslands.has(p) && (!wikiIslands.has(p) || (documentId !== undefined && deviceDocs.floorWiki(documentId))) }, peerId, documentId, !!wsSocket, Boolean(siblings?.provenKeyOf(peerId as PeerId)), ownFaceWorking);
      if (vesselVerdict !== undefined) return vesselVerdict;
      // OUTER peer-admission gate (unchanged): a WS peer whose session no face gate opened is not in
      // `peerIdentifierMap` → deny; an in-process island peer (no WS socket) is a house member → admit.
      if (wsSocket && !peerIdentifierMap.has(peerId)) return false;
      // THE SELF-SLOT SPLIT — federatable-own vs private-own, keyed on the class the keyholder vouched
      // (selfSlotShareDecision holds the whole law + fail-closed default). A same-operator WS peer and
      // every in-process island peer full-sync; a cross-operator/unclassified WS peer reaches only the
      // deterministically-federatable planes; the antigen draws Mu on a Kapae'd presenter regardless.
      return selfSlotShareDecision({
        // A WIRE PEER is every peer the house did not prove its own (road `P26`; in-process gets proven, never inferred from
        // a missing listening socket): a dialed hearth on the dial's own adapter reads as wire, the guard first. A sibling
        // keeps its own lane below.
        hasWsSocket:     !!wsSocket || (!houseIslands.has(peerId) && !siblings?.provenKeyOf(peerId as PeerId)),
        // A SIBLING rides the sibling channel, proven there under the peer id its device key derives. It holds
        // standing, never the house: the sibling gate decides its every doc, and sibling-ness decides first.
        sibling:         Boolean(siblings?.provenKeyOf(peerId as PeerId)),
        siblingGate,
        peerClass:       peerClassMap.get(peerId),
        selfSlotFedGate,
        antigenRing,
        // THE CARRY-SPLIT — a cross-operator MEMBER (per the nexus-doc consult) blind-transits a PROVABLY-sealed
        // private plane (carry ciphertext, never the read-cap); a STRANGER reaches only the federatable shelf.
        // planeSeal is DENY-ALL today (the sync wire carries cleartext — no plane is provably sealed), so the
        // member lane stands ready but inert; it opens the moment a sealed plane type (cad/BeeKEM) registers.
        membership:      nexusMembership,
        // THE LIVE SEAL ORACLE — reads the current sealed set (fail-closed empty ⇒ DENY-ALL). A cad ciphertext
        // body sealed by `installSealedBody` registers its docId here; the member lane then blind-transits it
        // (carry the ciphertext, never the read-cap — the read-cap rides the private keyhive lane).
        planeSeal:       sealRegistry.seal,
        // D3: a same-operator session reads by its proven face's scoped view, never by class: the view of the
        // PersonaGroup its gate's grant ring answered (`face-fleet-view`). A session with no view reads the shelf.
        sessionFace:     faceViews.gateFor(peerId),
        // A walker never reads the carriage board's contract ledger; a carrier replicates this hearth's hosting docs.
        carriageBoard:   ownCarriageBoard,
        hostingDocs:     ownHostingDocs,
        peerId,
        documentId: documentId as DocumentId | undefined,
        // A device the fleet root set aside reads nothing on any lane, the same-operator and sibling lanes included.
        shadow:          edgeShadows,
        // THE ONE GUARD: the live Kahu canon, classed by id, crosses only while Kahu reach holds now; it also holds the canon
        // until the mounted face proves, since the reach reads the proof (road `P26`).
        protectedDocs,
      });
      // AN ISLAND ASKS FIRST: a document this vessel holds crosses to a house island once that island asks for it.
    }, wireProbe ?? undefined, (peerId, documentId) => asksFirst(peerId, documentId)),
  });
  // THE CALL'S OWN CHANGES TAG AT THE CHANGE (`call-touches`): a seat's act or verb runs in its call's scope, and every change
  // this Repo makes inside it names that call's documents, so the door owes the call's own writes alone (sealed-store#/owed).
  seatNodeCallScope();
  watchCallTouches(repo as never);
  // THE LOAD BILL (`@lararium/mesh/load-bill`): each heavy load lands one fact in the herm's state plane, naming the bag that
  // carries the document and whether it rests sealed, where kilo's `compact` pass reads it. The herm door binds in `wireVerbs`.
  const billPlace = async (documentId: string): Promise<BillPlace> => {
    const sealedBag = sealedMap.bagOf(documentId);
    if (sealedBag !== null) return { bag: sealedBag.bagId, sealed: true };
    for (const [title, record] of Object.entries(sealedCells.catalog()?.tiddlers ?? {})) {
      if (isBagId(title) && documentIdOfUrl(tiddlerText(record)) === documentId) return { bag: title, sealed: await sealedRest.restsSealed(documentId) };
    }
    return { bag: null, sealed: null };
  };
  const loadBill = loadBillBook({ place: billPlace, log: (line) => console.warn(line) });
  // THE BOOT METER (`watchDocumentLoads`): a load pays for its document's whole history at its peak, and the heaviest load sets
  // the engine's size, so each heavy load or high-water raise names its document, its operations and the engine beside it.
  watchDocumentLoads(repo, (r) => {
    console.warn(heavyLoadLine("lararium", r));
    loadBill.hear(r);
  });
  // A SEALED BAG MOUNTS NO WRITABLE FALLBACK (`seatSealedRest`): every `waitHandle` over this Repo (the social planes, the
  // wiki layers, the corpora) holds a sealed document read-only over its own id until its keyed load opens it. A load refused
  // on integrity evidence moves the bytes aside through the probe's own quarantine, held across boots.
  seatSealedRest(repo, {
    // A HELD-BACK DOCUMENT (`engine-fall`) stands read-only and unread over its own id, never under a writable fallback.
    heldBack: heldBackReason(heldBack),
    restsSealed: (documentId) => sealedRest.restsSealed(documentId),
    refusalOf: (documentId) => sealedRest.store.refusalOf(documentId),
    nameDocument: (documentId, bagId) => { vesselFate.name(documentId); return sealedRest.store.nameDocument(documentId, bagId); },
    // THE ROSTER'S LOCAL HALF: every document a local caller of this Repo opens counts as named, and rests in replica.
    solicited: (documentId) => { vesselFate.name(documentId); return sealedRest.store.solicited(documentId); },
    quarantine: (documentId, reason) => {
      const verdict = { documentId, status: "load-error" as const, reason };
      const bagId = sealedBagOf(documentId)?.bagId;
      console.warn(quarantineMoveLine(verdict, quarantineDoc(storageDir, verdict, bagId !== undefined ? { bagId } : {})));
    },
    onSettled: ({ documentId, status, reason }) => { if (status !== "mounted") console.warn(`[sealed-rest] ${documentId.slice(0, 12)}… stands ${status}, read-only: ${reason ?? ""}`); },
  });
  // THE STAND-DOWN SEALS ONCE, BEFORE THE SHORE'S LAST PINS: the shore's flush entry runs it first (`shoreFlushStandDown`'s
  // `seal`), so every pin its islands still hold pending meets heads that rest; the sealed rest's own entry then reads the
  // same run. A boot that never went live stands no shore flush, and the sealed rest's entry runs it alone.
  let sealedRestDowned: Promise<void> | null = null;
  const sealedRestDown = (): Promise<void> => (sealedRestDowned ??= (async () => { await standSealedRestDown(); })());
  // The Repo stands down after everything that writes through it: it flushes, then closes its storage and network.
  stood.push({ what: "the Repo", phase: "repo", down: () => closeCompositionRepo({
    flush: () => repo.flush(),
    seal: async () => {
      await sealedRest.store.flush();
      const waiting = sealedRest.store.waiting();
      if (waiting > 0) nameHeldSaves(waiting);
    },
    endHydration: () => sealedRest.store.endHydration(),
    shutdown: () => repo.shutdown(),
  }) });
  stood.push({ what: "the sealed rest", phase: "flush", down: () => sealedRestDown() });
  stood.push({ what: "the Repo's final session flush", phase: "flush", down: () => repo.flush() });
  // THE COMPOSITION'S ACTOR DOOR, seated on its Repo: every store over this Repo's documents (`wearOf(repo)`) writes a worn
  // face's change under the actor the wire identity derives, and the daemon island's own Repo asks for its actors here.
  seatRepoWear(repo, wire);
  // THE DOCUMENT IN FLIGHT (`engine-watch`): each inbound message the Repo handles names its document to the isolate's watch,
  // so a trap met there rests with the document a boot probe can hold back (`engine-fall`).
  // A message naming a held-back document never reaches the engine.
  tapInboundDocs(repo.networkSubsystem, ISOLATE_ENGINE, heldBack);
  // THE MINT CENSUS, seated on the same Repo: each document a cap creates while it builds and names under no pointer reads
  // as an unbound `cap-mint` once the composition stands (a compose mints nothing it cannot find again).
  seatMintCensus(repo);
  // The SECOND half of the probe — a doc enters a peer's sync session exactly when sync messages start moving
  // for that (doc, peer) pair, and leaves it when they stop. `doc-metrics` carries both directions.
  if (wireProbe) {
    // WHAT THIS COMPOSITION PRESENTS, and what each peer it meets presents: the peer id and the store id of the peer
    // metadata, so a witness reads both sides of a face switch off two vessels' logs. It names the scope's kind, never a group.
    void wire.storeId().then(
      (storeId) => console.log(`[wire] presents peer=${wire.peerId} store=${storeId} scope=${wornGroup() === null ? "floor" : "face"}`),
      (e: unknown) => console.log(`[wire] presents peer=${wire.peerId} store=(unread: ${e instanceof Error ? e.message : String(e)})`),
    );
    repo.networkSubsystem.on("peer", ({ peerId, peerMetadata }) => console.log(`[wire] met    peer=${peerId} store=${peerMetadata.storageId ?? "-"}${peerMetadata.isEphemeral ? " ephemeral" : ""}`));
    repo.on("doc-metrics", (e) => {
      if (e.type === "generate-sync-message")     console.log(`[wire] out    doc=${e.documentId} peer=${String(e["forPeer"])}`);
      else if (e.type === "receive-sync-message") console.log(`[wire] in     doc=${e.documentId} peer=${String(e["fromPeer"])}`);
      else if (e.type === "doc-denied")           console.log(`[wire] denied doc=${e.documentId}`);
    });
  }
  // THE RECEIPT CAPABILITY. An island mints a slot document its own Repo keeps no store for; this Repo saves it. The
  // island asks for a receipt before it records the binding, and the answer waits until the document has reached this
  // Repo and rests in its store — so no binding names a document a hard stop could leave unsaved.
  const receiptClosers = new Set<() => void>();
  const onReceiptClose = (fn: () => void): (() => void) => { receiptClosers.add(fn); return () => { receiptClosers.delete(fn); }; };
  // THE STOP'S RECEIPT FENCE (`fenceReceiptAtStop`): from the stop's first step, a receipt whose document holds a save in
  // memory refuses `held-in-memory`, so a write that lands after the stop sealed (its session dropped, the lift lifted) never
  // reads as resting.
  let stopping = false;
  const receiptDoor: ReceiptIssuer = fenceReceiptAtStop(
    (documentIds, heads) => receiptInStore(repo, documentIds, { ready: daemonVmStood.then(() => daemonVm.syncLegReady()), onClose: onReceiptClose }, heads, { name: (documentId) => { vesselFate.name(documentId); return sealedRest.store.solicited(documentId); }, heldOf: (documentId) => sealedRest.store.heldRefusalOf(documentId), looseOf: (documentId) => sealedRest.store.loose(documentId) }),
    { stopping: () => stopping, held: () => sealedRest.store.held() },
  );
  stood.push({ what: "the receipt waits", down: () => { for (const close of [...receiptClosers]) close(); receiptClosers.clear(); } });
  stood.push({ what: "the stop's receipt fence", phase: "producers", down: () => { stopping = true; } });
  houseIslands = islandPeersOf(repo);
  // THE ISLANDS STAND ON THIS VESSEL'S ONE STORE (`rest-door`), beneath its compaction: each island loads and saves its own
  // documents there, the vessel tells an island of a document that island opened or one the store lacks, and a document the vessel opened
  // only to carry between peers leaves once nobody needs the carry (`relay-release`).
  const restDoor = seatRestDoor(repo as never, wire.storage as never);
  asksFirst = islandHearsWhatItOpened(houseIslands, restDoor.ledger, repo as never);
  const relay = standRelay(repo as never, restDoor, { islands: houseIslands });
  stood.push({ what: "the relay", down: () => relay.stop() });
  wikiIslands = wikiIslandPeersOf(repo);
  // THE SECRET HOME'S REST, bound to this Repo: an enrollment or an open maps the home before its first byte, and the rest
  // alone answers whether it holds the home sealed (`@lararium/mesh` `secret-home`).
  // The map moved (a home enrolled, or the vessel's key opened): every hydration waiting on it reads again, and a held
  // home's waiting saves (a floor's held writes) seal under the key that now stands.
  bindSecretHomeRest(repo, secretHomes.rest((documentId) => sealedRest.restsSealed(documentId), () => {
    mapMoved();
    void sealedRest.store.reseal().catch(() => { /* each keeps waiting, never clear */ });
    // The held homes ARE vessel-only: a home filed now re-asks every verdict a peer was handed before it.
    reverdictLater();
  }, async () => {
    // The key stands where this vessel's custody stands open; a locked vessel answers false and its held writes wait. A
    // custody that names no secret home holds no face: that refusal rides out by name, so the standing reads `place-faceless`.
    try { await openVesselSecretHome(repo); return true; } catch (e) { if (e instanceof SecretHomeUnavailable) throw e; return false; }
  }));
  // THE FLOOR'S REST KEY (the-veil-ladder#/the-base-model, in-house ruling 7): one child of the custody root, stood on this
  // Repo's rest where the custody stands unlocked, so every floor document seals with no secret home and no face. A locked
  // hearth derives none (`vessel-locked`), and a place the operator asked to stand as a herm derives none and registers
  // none (`floor-unkeyed`). The custody's open stands it for the saves that wait; the daemon island's gate reads the answer
  // this composition holds where its standing read, and an unlock composes again.
  const standFloorKey = (): "stands" | "vessel-locked" | "floor-unkeyed" => {
    if (opts.askedHerm) return "floor-unkeyed";
    // ONE READING WITH THE VESSEL'S STANDING: the floor's key stands wherever this home's custody stands open, as the
    // standing reads there, whatever entries this composition was handed. A founded node composed at its floor over an open
    // custody keeps its daemon wiki's floor slot.
    if (floorKeyStandsOn(repo)) return "stands";
    let key: HeldRestKey;
    try { key = floorRestKey(custodyFloorKeyDoor()); }
    catch (e) { if (e instanceof CustodyLocked) return "vessel-locked"; throw e; }
    try { standFloorKeyOn(repo, key); } finally { key.fill(0); }
    return "stands";
  };
  // The composition's reading of the floor key: read here, and read again where the daemon's standing reads (a custody
  // that opens at that read, through its seat's opener, stands the key too), so the island's floor gate, the host's working
  // layer and the floor verbs all read the key the standing read under.
  let floorKeyGrant = standFloorKey();
  /** The floor key's answer as the accept doors read it: null where it stands, else the refusal by name. */
  const floorKeyRefusal = (): FloorKeyRefusal | null => { floorKeyGrant = standFloorKey(); return floorKeyGrant === "stands" ? null : floorKeyGrant; };
  const stopFloorKeyOpened = standingCustody()?.onOpened?.(() => { try { standFloorKey(); } catch (e) { console.warn(`[floor] the floor's rest key did not stand when the custody opened: ${e instanceof Error ? e.message : String(e)}`); } }) ?? null;
  stood.push({ what: "the floor key watch", down: () => { stopFloorKeyOpened?.(); } });
  // R2's booking, by the change's own writer (T4): a save of a sealed bag's document reads its change's actor off its
  // bytes; a change this replica made books the session whose call stands, and a peer's change books its peer writer
  // and rests as received under that session.
  // P2-4: with no call in flight, a change books a session of the daemon mount that stands seated (open, its signer standing).
  sealedRest.watch(repo, standingSaveSessionFor);
  // THE CUSTODY KEY OPENED: a save the island refused `wrap-failed` while this vessel's key rested unopened (its wrap
  // rests the face's Archive through custody) waits in memory, and seals again on the open, never on a timer. The watch
  // follows the seat (`watchCustodyOpened`): a custody a pūlama dial opened before this composition rebooks once here
  // (it stands after the rest it rebooks composes and watches its Repo), and a holder a restand seats is heard at its own open.
  const stopCustodyOpened = watchCustodyOpened(() => rebookWaiting(standingSaveSession(), "the custody key opened"));
  stood.push({ what: "the custody open watch", down: () => { stopCustodyOpened(); } });
  emit("repo-open");

  // ── 2. Catalog — local-first rendezvous anchor (catalog-url file) ───────────
  const catalogUrlFile = larCatalogUrlPath(storageDir);   // the ONE pointer a direct store door reads too (`readCatalogPointer`)
  let resolvedCatalogUrl: string | null = catalogUrl ?? null;
  if (!resolvedCatalogUrl) {
    try { resolvedCatalogUrl = readFileSync(catalogUrlFile, "utf8").trim() || null; } catch { /* first boot */ }
  }
  // ⚠ THE POINTER MUST NEVER OUTLIVE ITS DOCUMENT. `repo.create` mints in MEMORY and the doc reaches
  // storage only when the repo flushes, while this pointer file lands synchronously. A process killed
  // between the two leaves a `catalog-url` naming a document no store holds — and the next boot reads
  // that pointer, asks for a doc nobody has, and fails TERMINAL on a vessel whose store is intact.
  //
  // So the flush comes FIRST. A pointer written after its referent is durable can be stale; one written
  // before can be a lie, and a lie here reads as a corrupt vessel.
  const blankCatalog = async (): Promise<DocHandle<LarDoc>> => {
    const h = repo.create<LarDoc>(emptyLarDoc());
    nameInCatalog(h, CATALOG_DOC_URI, h.url, {}, "lararium-seed");
    await repo.flush();
    try { mkdirSync(storageDir, { recursive: true }); writeFileSync(catalogUrlFile, h.url, "utf8"); } catch { /* quota */ }
    return h;
  };
  vesselPrivate.add(resolvedCatalogUrl);     // the catalog classes by its pointer before its document resolves
  const catalogFloor: DocHandle<LarDoc> = resolvedCatalogUrl
    ? await resolveBootDoc<LarDoc>(repo, resolvedCatalogUrl as AutomergeUrl, { tideline: "hearth-private", label: PLANE_LABELS.catalog })
    : await blankCatalog();  // first boot (no url yet): legitimate founder-mint, not a ghost fallback
  // THE SPLIT CATALOG (sealed-store#/owed, U1): the floor's document names public entries; a lit face's own catalog lays its
  // entries over it once the face proves (`standFaceCatalog`, below). Every reader of this handle reads the view, and each
  // write lands on the half its entry class names. The `catalog-url` file names the floor alone.
  const catalogHandle: DocHandle<LarDoc> = makeCatalogView(catalogFloor);
  if (resolvedCatalogUrl && resolvedCatalogUrl !== catalogUrl) {
    try { mkdirSync(storageDir, { recursive: true }); writeFileSync(catalogUrlFile, catalogHandle.url, "utf8"); } catch { /* quota */ }
  }
  vesselPrivate.add(catalogHandle.url);      // the catalog keeps its class from the moment it stands
  emit("catalog-ready");

  // ── Operator identity (node-held) ──────────────────────────────────────────
  // Load-only: a boot mints no key. A vessel with no key file refuses here by name and points at the founding.
  const vesselIdentity = await loadVesselIdentity();
  // The vessel ledger the daemon island notes each wiki's realm in (`edgeLedgerDocUrl` under the place key the island reads as
  // `placeVerifyingKey`): its working layer ids class at the guard, and every change re-asks the cached share verdicts.
  workingLayerLedger = await materializeSharedLarDoc(repo, edgeLedgerDocUrl(vesselIdentity.verifyingKey), "ledger:working-layer");
  readWorkingLayerIds();
  workingLayerLedger.on("change", () => { const before = workingLayerIds; readWorkingLayerIds(); if (before.size !== workingLayerIds.size || [...workingLayerIds.keys()].some((k) => !before.has(k))) reverdictLater(); });
  const placeSigner    = await vesselPlaceSignerDoor();

  // The antigen holder folds quorum-signed bans on the resolved island's board. Seal material belongs to
  // the operator's seal home; runtime corpus bags supply no private seal custody.
  const sealHome = larSealHome();

  // Resolve the island from explicit scope, charter, dial anchor, then the vessel's own place. A present
  // but unreadable charter refuses; absence permits a private island. The shared resolver also supplies
  // board climbs and CLI readers, so each observes the same inputs and identity gradient.
  const nexusStandsAt: NexusIdentityAt = nodeNexusStandsAt({
    ownVesselKey:   vesselIdentity.verifyingKey,
    joinGatePubKey: opts.joinGatePubKey ?? null,
    sealHome,
    bootstrapPath,
  });
  const nexusStanding = nexusIdentity(nexusStandsAt);
  const nexusPubkey   = nexusScopeOrThrow(nexusStanding);
  console.log(`[nexus] island ${nexusPubkey.slice(0, 18)}… (${nexusStanding.kind}${nexusStanding.shared ? ", shared" : ""}) — ${nexusStanding.reading}`);

  const antigenHolder = makeAntigenRingHolder({
    repo,
    nexusPubkey,
    sealHome,
    peerIdentifierMap,
  });
  antigenRing = antigenHolder.ring;
  stood.push({ what: "the antigen ring", down: () => antigenHolder.dispose() });

  // Stand the membership consult — the carry-split's member gate — now the island is known. It reads the LEAF
  // MAP alone: a peer stands MEMBER only on an admit its socket PRESENTED, proven by the admit's own leaf over
  // this gate's nonce, held against a carried Nexus's deny board and antigen (`nexus-carriage.ts`). No board
  // admit, kahu seat or raw wire key seats anybody. FAILS CLOSED: no carried Nexus, no proof, or any verdict
  // short of `held` leaves the peer a STRANGER (public-read only). The after-roll hook refolds the HOLDER.
  // RE-VERDICT. The Repo caches its share verdict per (doc, peer) at the peer's admission; every live change to
  // what that verdict reads — the member set, the posture, the antigen, a realm registration — must ask the Repo
  // to read it again, or a member contracted AFTER its socket stood keeps drawing DENIED (measured: B's realm doc
  // arrived empty while A's board named her). `shareConfigChanged` re-evaluates every doc for every peer.
  const reverdict = (): void => { try { repo.shareConfigChanged(); } catch { /* the repo may be closing */ } };
  reverdictLater = reverdict;
  // THE CARRIED NEXUSES' BOARDS, read off this vessel's own live replica: every Nexus in the carried set, each
  // island resolved over its own charter home. A change on any of them — a revoke arriving by sync — refolds
  // the leaf map; the dialed island's board also re-checks what this vessel presents when it dials.
  const carriedBoards = liveBoardOpener(repo, () => {
    void nexusMembershipHolder?.refold();
    void representIfMoved?.();
  });
  stood.push({ what: "the carried boards", down: () => carriedBoards.dispose() });
  const readCarried = (): Promise<readonly CarriedNexusReading[]> =>
    readCarriedNexuses({ sealHome, ownVesselKey: vesselIdentity.verifyingKey, open: carriedBoards.open });
  // Every Nexus this vessel carries, either way it carries: a persona's consent or seated chair, or this PLACE's
  // own counted carrier seal. The sorter reads the postures of all of them.
  const readEveryCarried = async (): Promise<readonly CarriedNexusReading[]> => unionReadings(
    await readCarried(),
    await placeCarriedNexuses({ sealHome, ownVesselKey: vesselIdentity.verifyingKey, open: carriedBoards.open }),
  );
  /**
   * Every Nexus a gate stands in, for a sweep's readings: this vessel's own, and each it carries. A HERM stands at the
   * explicit Nexus it was joined to and only there (the routes ruling, stable-founding-road: "an explicit Nexus opens the
   * herm relay"): a Nexus whose carriage board counts a `carry` for this place's own key. A charter it merely holds stands
   * no gate.
   */
  const gateNexusesOf = (readings: readonly CarriedNexusReading[]): string[] => {
    const own = placeClass === "herm" ? null : ownNexusAid();
    return [...new Set([...(own ? [own] : []), ...readings.map((r) => r.aid)])];
  };
  // THE GATE SWEEP'S ONE OWNER (`gateSweep`, mesh; test-recut-road T19/T27). One turn at a time it reads the carried
  // postures, drops the sockets a refold demotes ON THOSE READINGS, stands the sync gates down and up to match, then runs
  // the same-operator sweep and the intent relay. A read that throws reads as nothing carried. Its ports name capabilities:
  // reads carried postures, serves a gate (the sync seat, below, once armed at `afterDaemon` and only where a sovereign
  // custody root answers), drops what a refold demotes. Every port that reaches a later stage reads `gatesArmed` first.
  let gatesArmed = false;
  const gateSweepOwner = gateSweep<CarriedNexusReading>({
    readCarried: async () => gateReadingsFor(placeClass, await readEveryCarried()),
    nexusesOf:   gateNexusesOf,
    seat:        () => (gatesArmed && sovereign ? syncSeat : null),
    drop:        () => dropNoLongerHeld(),
    // The D4 binding reads again at every sweep: a fleet-join answer's note reaches the gates at the refold its device
    // edge sets off. A read that fails leaves the book unbound, so every presenter reads fleet-aside.
    before:      async () => {
      if (gatesArmed && sovereign) await deviceBook.refresh().catch((err: unknown) => console.warn(`[lar-gate] the face device book did not read: ${err instanceof Error ? err.message : String(err)}`));
    },
    after:       () => afterGateSweep(),
    onFault:     (err) => console.warn(`[lar-gate] the gate sweep met a fault: ${err instanceof Error ? err.message : String(err)}`),
  });
  // The oracle faces that follow the floor gates' set (`floorGates`, below): every refold tells them, and each sweeps again.
  const floorFollowers = new Set<() => void>();
  const floorGatesMoved = (): void => { for (const follower of [...floorFollowers]) { try { follower(); } catch { /* a face's own fault */ } } };
  /** This vessel's own Nexus: the AID of the charter it keeps at its seal home, or null. */
  const ownNexusAid = (): string | null => nexusAidOf(readNexusDoc(sealHome)) ?? null;
  /**
   * The posture of ONE Nexus a gate stands in. A herm answers the knock (operator ruling): OPEN by class at every gate it
   * stands, and it stands one only where a quorum counted its carry (`gateNexuses`); this vessel's own Nexus reads its
   * charter; a carried one reads the charter this vessel holds for it; any other reads PRIVATE.
   */
  const postureOf = (nexus: string): FederationPosture => {
    const aid = nexus.trim().toLowerCase();
    if (placeClass === "herm") return ownPlacePosture(placeClass, null);
    if (ownNexusAid()?.toLowerCase() === aid) return ownPlacePosture(placeClass, readNexusDoc(sealHome));
    return gateSweepOwner.readings().find((r) => r.aid.toLowerCase() === aid)?.posture ?? "private";
  };
  /** A peer a contracted class holds: a leaf the membership reads held, or a PLACE whose key this board carries. */
  const contractHolds = (peerId: string): boolean => {
    const holder = nexusMembershipHolder;
    if (!holder) return false;
    if (holder.membership.holdsCarriagePeer(peerId)) return true;
    const ident = peerIdentifierMap.get(peerId);
    return ident !== undefined && holder.carriers().has(ident.slice(-64).toLowerCase());
  };
  // A REFOLD THAT DEMOTES CLOSES. When a refold reads a contracted socket's admit unheld, or reads every
  // carried Nexus PRIVATE under a stranger's socket, that socket would be silence at the gate today — so it is
  // dropped the way the gate drops a refused one: no frame, no reason.
  const dropNoLongerHeld = (): void => {
    const holder = nexusMembershipHolder;
    if (!holder) return;
    const sockets = (network.sockets ?? {}) as Record<string, unknown>;
    const admitted = Object.entries(sockets).map(([peerId, socket]) => ({ peerId, socket, cls: peerClassMap.get(peerId) }));
    // One gate stands per Nexus, so each session answers to the posture of the Nexus whose gate seated it.
    for (const entry of admitted) {
      const nexus = peerNexus.get(entry.peerId) ?? null;
      const drop = socketsNoLongerHeld([entry], { holds: contractHolds, answersStrangers: nexus !== null && postureOf(nexus) === "open" });
      for (const socket of drop) (socket as GateSyncSocket).close();
    }
  };
  const membershipHolder: NexusMembershipHolder = makeNexusMembership({
    sealHome,
    repo,
    nexusPubkey,
    readCarried,
    // A REFOLD READS AGAIN, THEN DROPS: the sweep owner's one turn refreshes the carried postures before its drop.
    onRefold:    () => {
      reverdict();
      void gateSweepOwner.refold().catch((err: unknown) => console.warn(`[lar-gate] the gate sweep did not run: ${err instanceof Error ? err.message : String(err)}`));
      floorGatesMoved();
    },
  });
  nexusMembershipHolder = membershipHolder;
  nexusMembership = membershipHolder.membership;

  /**
   * THE ONE AFTER-WRITE HOOK — every `store-door-verbs` entry that lands a board or a practice joint (a host
   * roll, a kapae/un_kapae, a contract/revoke/carry/uncarry, a posture flip, a taken admit bundle) fires this
   * when its write counts, and so does a reconnect on either socket after a partition. Every door entry takes
   * the ONE held Repo, direct from `open-node-vessel.ts` or `owned-store.ts` (`direct-repo-witness.sh`), so no
   * disk-cold state waits to merge in. The hook re-folds the live holders off what the held Repo already
   * carries (a same-process write landed in it directly; a remote peer's write arrived by CRDT sync): it
   * re-folds the antigen and the membership leaf map, re-stands a realm freshly imported, re-verdicts the
   * Repo's cached share answers for every peer, and re-derives this vessel's own dial presentation.
   * `nexusAid` names the hosting doc a hosting roll just opened; every other caller passes nothing.
   *
   * H2 — AWAITED, SERIALIZED, AND TRUTHFUL (never fire-and-forget). Every caller (`store-door-verbs`'s
   * `onRolled` hook, the nexus dial-out's `onReconnect` below) awaits this call's own `Promise<boolean>`
   * rather than firing it into the void: `admit-take`'s `represented` and `seal-home-refold`'s
   * `refolded` read this SAME answer, so a fire-and-forget refold could never answer either
   * truthfully (it always finished AFTER the CLI's own answer left). A SECOND roll that lands while
   * the first still runs waits on it and then runs a full pass afterward — `after-roll-chain.ts` owns the
   * order of a pass and the queue: passes run one at a time, each holder queues at most one pass, and a
   * roll that lands before that pass starts folds into it, so a storm completes in bounded passes with no
   * overlap and no starved holder (G15). The return value answers ONE question — did the re-presentation
   * run without throwing — because that is exactly what `represented`/`refolded` claim.
   */
  // THE HOSTING DOC RE-DERIVES FROM THE SEALED STATE (set where the walkers' session verbs stand, below). While a
  // landing stays owed, every refold tries it again, so one failed landing never leaves an epoch off the doc for
  // the vessel's life.
  let landOwedHostingActs: (() => Promise<void>) | null = null;
  // The chain stands in `after-roll-chain.ts`: the pass order and the bounded, per-holder queue live there.
  const afterRollQueue = createAfterRoll({
    landOwedHostingActs: async () => { await landOwedHostingActs?.(); },
    refoldAntigen: () => antigenHolder.refold(),
    refoldMembership: () => membershipHolder.refold(),
    // The Kahu standing re-reads FIRST: an admission a roll closed never waits on the realm's own maintenance (road `P26`).
    refreshRealmPlane: async () => {
      kahuStandings.refreshAll();                          // every home: a carried charter's roll closes its admission too
      await recountKahuProtected().catch((e: unknown) => console.warn(`[kahu-realm] the protected canon ids would not re-read: ${String(e)}`));
      await realmPlane?.refresh(readNexusDoc(sealHome));
    },
    refoldEdgeShadows: async () => { await edgeShadows?.refold(); },
    reverdict: () => reverdict(),
    representIfMoved: async (ward, nexusAid) => { await representIfMoved?.(ward, nexusAid); },
    log: (line) => console.log(`[nexus] ${line}`),
  });
  const afterRoll = (nexusAid?: string, ward?: WardCredential): Promise<boolean> => {
    if (nexusAid) ownHostingDocs.add(interpretAsDocumentId(hostingDocUrl(nexusAid, vesselIdentity.verifyingKey)) as DocumentId);
    return afterRollQueue(nexusAid, ward);
  };

  // Replay every socket that presented before the holder stood.
  for (const [peerId, binding] of peerBindings) void membershipHolder.present(peerId, binding);
  // The ring reads this vessel's own faces as fleet roots, the realm of its charter, and every realm its ledger
  // notes. A board that changes (a peer's act arriving by sync) refolds it, and the Repo re-reads its verdicts.
  // THE FLEET ROOTS REST SEALED. The roots this vessel serves read off the persona roster, an entry under the vessel
  // key, so a composition at the floor names none of them and, below, reads EVERY device as set aside: a floor
  // serves no fleet lane, and the first unlock stands a composition that reads the roster.
  // THE FLEET THIS VESSEL'S OWN DEVICE EDGE NAMES reads off the daemon document, in the clear, so a floor names
  // it too. The ring folds that one board at every standing: the Binding Gate asks what this vessel's own seat
  // reads there (the dyad door, below), and a device its fleet root set aside binds nothing even at the floor.
  // The lanes a floor serves stay shut whatever that board reads (`floor-fleet-lanes`).
  /** The face this composition mounts LIT (a sovereign composition presenting that face's signed edge), by handle-index; null where none stands. */
  let mountFace: number | null = null;
  const builtRing = makeEdgeShadowRing({
    // The ring folds once before the mounted face loads. An empty key carries no face
    // authority; the mounted atom triggers a fresh fold after custody opens.
    repo, vesselKey: wornAtomKey, sealHome,
    fleetRoots: async () => {
      const roots = new Set<string>();
      const wornFleetRoot = fleetRootOf(hats.worn());
      if (wornFleetRoot) roots.add(wornFleetRoot);
      for (const index of sovereign ? await sovereign.personaRoots() : []) {
        const key = await loadPersonaGroupRootVerifyingKey(index);
        if (key) roots.add(key.trim().toLowerCase().replace(/^0x/, ""));
      }
      return [...roots];
    },
    // THE FLEET ROOT'S ROSTER PER EPOCH: its persona KEL, read off the anchors this vessel holds in custody and the
    // verified chain on the island's board (or an island below it, before the boot's carry has run). At the floor
    // custody is locked and no chain reads: the frontier stands unknown and widens nothing.
    lineageOfFleet: (fleetRoot) => fleetLineageOf(repo, fleetRoot, [nexusPubkey, ...nexusIslandsBelow(nexusStandsAt)]),
    charterRealm:    () => nexusAidOf(readNexusDoc(sealHome)),
    // The DEVICE behind the peer (D4), never the face key its gate proved: a device set aside draws Mu on every lane.
    vesselKeyOfPeer: deviceOfPeer,
    realmNymOfPeer:  (peerId) => peerContractNymMap.get(peerId) ?? null,
    onRefold:        () => {
      reverdict();
      void gateSweepOwner.refold().catch((err: unknown) => console.warn(`[lar-gate] the gate sweep did not run: ${err instanceof Error ? err.message : String(err)}`));
      if (seatSettler) void (islandAnswering ?? Promise.reject(new Error("no daemon island stands yet"))).then(() => seatSettler.onFold(), () => undefined);
    },
  });
  // THE SETTLE ON EVERY FOLD (kapae#/keys). A counted raise owes one key roll, and the fold itself sets the answer
  // off: no person types a verb and no timer runs. The settler reads the fold, hands the facts to the daemon
  // island's `seat-duties` verb (where the face's group keys live) and awaits its answer on the daemon's
  // document, then keeps the signed rolls in this vessel's own ledger. It stands with a SOVEREIGN composition
  // alone: the facts read the sealed roster, and a floor's island holds no veil. A vessel that holds no root of
  // the fleet its device edge names reads no facts for it, exactly as `lares edge settle` refuses there, and says
  // so once.
  let rootlessSaid = false;
  // THE FLEET THIS VESSEL WEARS (road `T34`): its device edge's root and its own atom, the pair every edge-seats door reads
  // its own fleet by, so a joinee (which holds no root) settles its own foundings on a counted removal. None at the floor.
  const wornFleetOf = (): { worn?: WornFleet } => {
    const hat = hats.worn();
    const fleetRoot = fleetRootOf(hat);
    return fleetRoot !== null && hat?.atom ? { worn: { fleetRoot, atomKey: hat.atom.key } } : {};
  };
  // THE ONE ASKER OF `seat-duties`: this main thread, signing each ask as the vessel. The fold's settle below and
  // the store door's entry for `lares edge settle` share it; no other road reaches the verb with a proof.
  const askSeatDutiesAsVessel = (facts: { readonly fleetRoot: string; readonly acts: readonly unknown[]; readonly rolled: readonly string[] }): IslandAsk => {
    if (!daemonVm) throw new Error("the daemon island does not stand yet");
    return islandAsk(daemonHolder)((ports) => askSeatDuties({
      ...ports, facts,
      vesselKey: wornAtomKey(), sign: (image) => wornAtom().sign(image),
      // THE SEATED SESSION ANSWERS THE ROLL'S SIGNER: a vessel that dials no Nexus still wears its face at its place, so a roll
      // the verb leaves owed settles under that session inside the act, never waiting on a face-sealed save to come by.
      hold: (requestId, verb) => {
        const book = sealedCells.book;
        const seated = book?.seated()[0] ?? null;
        return book && seated ? book.hold(requestId, verb, seated) : () => {};
      },
    }));
  };
  const seatSettler = sovereign ? makeSeatSettler({
    wornFleetRoot: () => fleetRootOf(hats.worn()),
    fold:          () => builtRing.fold(),
    facts: async (fleetRoot) => {
      try { return (await runEdgeSeatFacts({ repo, fleetRoot, ...wornFleetOf() })).fleets[0] ?? null; }
      catch (err) {
        if (!(err instanceof EdgeSeatError)) throw err;
        if (!rootlessSaid) { rootlessSaid = true; console.log(`[edge-seats] no settle runs here for this vessel's own fleet: ${err.message}`); }
        return null;
      }
    },
    answer: (facts) => {
      if (!daemonVm) throw new Error("the daemon island does not stand yet");
      const ask = askSeatDutiesAsVessel(facts);
      return { answer: ask.answer as Promise<unknown> as Promise<SeatDutiesAnswer>, abandon: () => ask.abandon() };
    },
    mark:       (fleetRoot, rolls) => runEdgeSeatMarks({ repo, fleetRoot, rolls, ...wornFleetOf() }),
    // The marks moved the ledger and no board: the ring folds again so every gate reads the roll, and the Repo
    // re-reads its verdicts. This fold sets off no further settle.
    afterMarks: async () => { await builtRing.refold(); reverdict(); },
    onLog:      (line) => console.log(`[edge-seats] ${line}`),
  }) : null;
  if (seatSettler) stood.push({ what: "the seat settler", down: () => seatSettler.dispose() });
  // AT THE FLOOR EVERY FLEET LANE STAYS SHUT (`floor-fleet-lanes`): the sorter reads each device as set aside, and
  // the share verdict's own consult sets a proven sibling aside too. A peer on neither lane keeps the public shelf.
  const shadowRing: EdgeShadowRing = sovereign ? builtRing : floorShadowRing(builtRing, (peerId) => Boolean(siblings?.provenKeyOf(peerId as PeerId)));
  edgeShadows = shadowRing;
  stood.push({ what: "the edge shadow ring", down: () => shadowRing.dispose() });
  // Before custody selects a face the ring has no face ledger to read. Its null fold
  // closes every face gate; the selected atom starts the first fold below.
  // ── THE FACE GATES ─────────────────────────────────────────────────────────────────────────────
  // One gate per (Nexus, route), every one assembled from the same readers (`vessel-gates`): the held root of its
  // own Nexus, the D4 shadow ring, the PersonaGroup grant ring, the one sorter over that Nexus's posture, and the
  // withdrawal memory a sovereign gate keeps across a restart.
  // THE WORN FACE the gates' rings read: the mount's own, or the founding face the bootstrap pins.
  const mountGateFace = (): { readonly face: number; readonly personaGroup: string } | null => {
    // The sealed custody group, and only once the face proof passed: the bootstrap's group text decides nothing here.
    const hat = hats.worn();
    return hat?.proof ? { face: hat.ordinal, personaGroup: hat.group } : null;
  };
  const wornFaceRecords = async () => {
    const worn = mountGateFace();
    const record = worn ? await readFaceJoinRecord(worn.personaGroup) : null;
    return record ? [record] : [];
  };
  // D4: the device a presenting face-scoped key was certified to, off this vessel's own records: its own
  // certificates, and on the root holder the issued book each fleet-join answer noted (`face-device-book`). A gate
  // sweep and every refold read it again; a presenter it does not bind reads fleet-aside.
  const deviceBook = faceDeviceBook({ records: wornFaceRecords, ownVesselKey: async () => wornAtom().key });
  deviceOfPresenter = (seat) => deviceBook.deviceOfSeat(seat);
  // THE WITHDRAWAL MEMORY FOLLOWS THE POINTER: it rests in the worn hat's subtree under its key (the founding face's where none is
  // worn), read as each gate asks, so a gate that outlives a wear keeps no other hat's book.
  const withdrawalBooks = new Map<number, GateWithdrawalMemory>();
  const wornWithdrawals = (): GateWithdrawalMemory => {
    const ordinal = hats.worn()?.ordinal ?? 0;
    let book = withdrawalBooks.get(ordinal);
    if (!book) withdrawalBooks.set(ordinal, book = storedWithdrawals(gateMemoryRecords(ordinal), { onTorn: (name) => console.warn(`[lar-gate] a gate memory entry reads torn (${name.slice(0, 12)}…); a hand repairs or removes it`) }));
    return book;
  };
  const gateDeps: VesselGateDeps = {
    readings: readEveryCarried,
    posture:  postureOf,
    shadows:  gateShadowRing({ ring: shadowRing, deviceOf: (presenter) => deviceBook.deviceOf(presenter) }),
    grants:   gateGrantRing({
      joinRecords: wornFaceRecords,
      // The root holder answers the grant its held root would sign for each scope the face stands at here.
      rootHoldings: async () => {
        const worn = mountGateFace();
        return worn ? heldRootHoldings({ sealHome, faces: [worn] }) : [];
      },
    }),
    withdrawals: sovereign ? { read: (scope) => wornWithdrawals().read(scope), keep: (memory) => wornWithdrawals().keep(memory) } : memoryBackedWithdrawals(),
    audience:  DAEMON_BAG_ID,
    onRefuse:  (at, reason, detail) => console.warn(`[lar-gate] ${at.tier} ${at.route} at ${at.nexus.slice(0, 18)}… fell silent: ${reason}${detail ? ` (${detail})` : ""}`),
    onShut:    (arm, at) => console.warn(`[lar-gate] a walker's ${arm} arm at ${at.route} reads SHUT by name`),
  };
  // A REFOLD THAT SETS A DEVICE ASIDE, OR REVOKES AN ADMIT, CLOSES. A same-operator session stands only while its gate
  // would seat it same-operator today: its device still binds and stands, and its admit still reads held at its Nexus
  // (`sameOperatorStands`). One that fails it is dropped silently, as the gate drops a refused socket. Sweeps run
  // one at a time; a sweep asked while one runs runs once more after it.
  let sameOperatorSweep: Promise<void> = Promise.resolve();
  sweepSameOperator = (): void => {
    sameOperatorSweep = sameOperatorSweep.then(async () => {
      const now = { deviceOf: (seat: SeatedPresenter) => deviceBook.deviceOfSeat(seat), deviceAside: (d: string) => (edgeShadows ? edgeShadows.deviceAside(d) : true), admits: (nexus: string) => vesselAdmitReader(gateDeps, nexus) };
      const gone = new Set<GateSession>();
      for (const { session } of syncSessions.live()) {
        if (session.class === "same-operator" && !(await sameOperatorStands(session, now))) gone.add(session);
      }
      if (gone.size > 0) console.log(`[lar-gate] ${syncSessions.drop((s) => gone.has(s))} same-operator session(s) closed: the device stands aside, binds no more, or the admit no longer holds`);
    }).catch((err: unknown) => console.warn(`[lar-gate] the same-operator sweep did not run: ${err instanceof Error ? err.message : String(err)}`));
  };
  /**
   * The oracle's floor gates, one per Nexus, each seating through the face's own table (`flow-read-face`). The set
   * moves as the sync gates' does: every membership refold tells each face that follows it (`floorGatesMoved`), and the
   * face asks again, so a carry taken on a running herm stands its floor gate and an uncarry stands it down.
   */
  const floorGates: FlowGateArgs["gates"] = Object.assign(async (sessions: GateSessionTable) => {
    const door = await vesselFloorKeyDoor();
    // One owner turn reads the carried postures fresh. Never call `floorGates` from inside a sweep port: a turn that waits
    // on its own successor never ends (the cold read's SHOULD 3; no port reaches it today).
    await gateSweepOwner.refold();
    return gateNexusesOf(gateSweepOwner.readings()).map((nexus): FlowReadGate => {
      const bundle = deriveGateBundle(floorGateRoot(door), new TextEncoder().encode(nexus), floorRoute(FLOW_SOCKET_ROUTE));
      return { gate: vesselGate(gateDeps, { bundle, nexus, sessions }), pin: bundle.pin };
    });
  }, {
    onMoved: (follower: () => void) => { floorFollowers.add(follower); return () => { floorFollowers.delete(follower); }; },
  });
  // THE SYNC SEAT: one sovereign gate per Nexus on the sync route, under the custody root, each on its own knock; the
  // sweep owner stands the gate of every Nexus newly read and stands down the gate of each Nexus the read leaves out.
  // THE STOOD KNOCK, SAID. Each sync gate says the path it stands on, once, as it stands: the knock a device handed
  // this hearth's pin derives, so an operator (and a witness) reads where the gate answers. At the floor the
  // composition says once that it stands none (stable-founding-road: a hearth rests at its floor until a person
  // unlocks it).
  const syncSeat: GateSweepSeat = {
    stand(nexus) {
      const bundle: GateBundle = deriveGateBundle(sovereignGateRoot(custodyGateDoor()), new TextEncoder().encode(nexus), sovereignRoute(SOVEREIGN_SYNC_ROUTE));
      const at = gateServer.stand({ gate: vesselGate(gateDeps, { bundle, nexus, sessions: syncSessions.table }), pin: bundle.pin });
      // THE KNOCK. The dispatcher hands this path to the gate server and destroys every other upgrade before any 101.
      const unregister = opts.dispatcher?.registerUpgrade({
        name: `sync:${at.path}`, path: at.path,
        handle: (req, socket, head) => { if (!gateServer.handleUpgrade(req, socket, head)) socket.destroy(); },
      });
      console.log(`[lar-gate] the sync gate for Nexus ${nexus.slice(0, 18)}… stands on ${at.path}`);
      return () => { unregister?.(); at.unstand(); bundle.drop(); };
    },
  };
  let registerRelayPlanes: (() => Promise<void>) | null = null;
  /** After each sweep turn: the same-operator sweep, then (armed and sovereign) the intent relay beside the sync gates. */
  const afterGateSweep = async (): Promise<void> => {
    // The book just read again: a binding it drops ends the same-operator session that stood on it.
    sweepSameOperator?.();
    if (!gatesArmed || !sovereign) return;
    // THE INTENT RELAY stands beside the sync gates: one route per operator-enabled face, off until a person enables it.
    // Its admit signs under the relay's own key; the agent holds its own key and never wears a face's session.
    await registerRelayPlanes?.();
    if (gateSweepOwner.closed) return;
    if (intentRelay === null) {
      // The composition owns the relay's cleanup from its first route on (train t3's Sol read): the service lands in the cell
      // BEFORE its first sweep, so a teardown that meets a sweep stalled on one face's read stands its routes down.
      intentRelay = intentRelayService({
        gateServer, ...(opts.dispatcher ? { dispatcher: opts.dispatcher } : {}), rootDoor: custodyGateDoor(),
        faces: (group) => resolveIntentRelayFace(group, { repo, catalogUrl: catalogHandle.url }), log: (message) => console.log(message),
      });
      await intentRelay.refresh();
    } else await intentRelay.refresh();
  };
  let intentRelay: IntentRelayService | null = null;
  stood.push({ what: "the intent relay", down: () => { intentRelay?.close(); intentRelay = null; } });
  // The sweep owner closes first: every sync gate and its knock stand down, and a turn still in flight stands nothing.
  stood.push({ what: "the sync gates' knocks", down: () => gateSweepOwner.close() });

  // Read the bulb off the genesis dir — the ALL-PUBLIC seed + CAS a Herm serves so a stranger kindles their OWN
  // sovereign hearth (serve fire, never key). Null when the genesis is absent (nothing to hand). It pins no epoch
  // and carries no bootstrap: the charter's freshness rides the corm-lease pointer on the read-face breath.
  const bulb: BulbArtifact | null = readBulbArtifact(genesisDir ?? defaultGenesisDir());

  // The relay-side discovery index the seal producer announces a sealed cid onto (DHT-free; hint → peers → tracker).
  const casBagTracker = makeBagTracker();

  // Stand the self-slot federation gate on the SAME island scope the antigen board derives from — a gate
  // keyed elsewhere would refuse the very boards this vessel is meant to federate. Its federatable surface is a PURE function of that scope
  // (crossroads plane · WHO · kapae-antigen board — deny-by-default for every other doc), so a cross-operator
  // peer reaches exactly the always-carried public/infra planes and nothing private. No hand-maintained
  // allow-list; the private planes (catalog/personal/daemon/home/wikis) fall outside the set → DENY.
  // A realm's own vouch board and edge board cross to a peer that holds standing in that realm, and to nobody else.
  selfSlotFedGate = new RealmBoardGate(new DeterministicFederationGate(nexusPubkey), shadowRing.realmBoards, shadowRing.standsInRealm);
  // THE CLEAR SHELF reads the deterministic public boards alone: the share gate widens (realm boards, the identity ring, a
  // realm plane), yet what it widens to may rest sealed, so the clear-name roster never reads those widenings.
  clearShelf = new DeterministicFederationGate(nexusPubkey);
  ownCarriageBoard = interpretAsDocumentId(carriageDocUrl(nexusPubkey)) as DocumentId;
  for (const aid of await carriedSet(sealHome).catch(() => new Set<string>())) {
    ownHostingDocs.add(interpretAsDocumentId(hostingDocUrl(aid, vesselIdentity.verifyingKey)) as DocumentId);
  }

  // ── THE HERM RELAY PORT — INERT until a relay port rides the config ─────────────────────────────────────────
  // Siblings of a PersonaGroup pin it (`ws://<host>:<port>#<gate key>`) and leave persona-KEL drops there over plain
  // HTTP; every WebSocket upgrade meets silence, so no envelope crosses it. It reads NO plaintext and holds NO read-cap /
  // content key / roster (carry ⊥ read ⊥ contract). Its random S entry stays stable across restart. It stands apart
  // from the Automerge `/ws` relay (Socket A, cleartext CRDT). ABSENT the port → this branch never runs and no port opens.
  const relayPortRaw = opts.standCarriageRelayPort ?? process.env["LAR_HERM_RELAY_PORT"];
  const relayPort = relayPortRaw !== undefined && relayPortRaw !== "" ? Number(relayPortRaw) : null;
  // The herm's sight of a sibling channel stays transient: the vessel hands the relay no frame observer, so carried
  // frames are routed and forgotten. A witness of that sight stands its own relay and passes its own observer.
  // THE PLACE'S CARRIAGE LOG — every place keeps one, herm and hearth alike (lamplighters#/the-carriage-log): an append-only,
  // unsealed journal on the place's floor, one receipt per carriage signed by the place signer and keyed by the carriage's
  // own id. A receipt under any signer the place's KEL seated reads back; a rotated place keeps its earlier receipts.
  const placeSignerKeys = new Set<string>([placeSigner.key]);
  for (const event of await loadPlaceKelChain().catch(() => [] as readonly PlaceKelEvent[])) {
    try { placeSignerKeys.add(placeSignerKeyAt(event)); } catch { /* an entry that does not read seats nobody */ }
  }
  const carriageLog = makeCarriageLog({
    signer: placeSigner, journal: fileCarriageJournal(join(storageDir, CARRIAGE_LOG_FILE)), signedByPlace: (key) => placeSignerKeys.has(key),
  });
  const carriageRelay: CarriageRelay | null = await (async () => {
    if (relayPort === null || Number.isNaN(relayPort)) return null;
    const gateSeed = openRelayGateSeed();
    try { return await startCarriageRelay({ gateSeed, port: relayPort, dropJournalPath: join(storageDir, "persona-kel-drops.jsonl"), carriageLog }); }
    finally { gateSeed.fill(0); }
  })();
  if (carriageRelay) {
    console.log(`[carriage] crossroads relay standing — dial ws://<host>:${carriageRelay.port}#${carriageRelay.gatePubKey}`);
  }
  stood.push({ what: "the carriage crossroads", down: async () => { await carriageRelay?.close(); } });

  // ── THE CAS CAPABILITY, vessel side — `makeCidResolver(localRead, casTransit, cacheWriteThrough)` ─────────────
  // Fetch-on-read: a read that misses the local `cid/` asks the Herm's public shore (`LAR_HERM_SHORE`), the bytes
  // verify against the cid's own class, and the verified body lands write-through in `cid/`. Every worker (the
  // daemon island, each wiki island) reaches this ONE `islandCaps.cas` through `cas:want`. No shore → it answers every
  // ask from `cid/` alone (PENDING stays PENDING; a dead upstream faults nothing).
  // The CAS dirs FIX HERE, at construction: the one runtime `cid/` dir and the CORPUS dir (the corpus store rides inside `cas`
  // as its second tier). The pool and the daemon island are handed them; no content read touches the environment afterward.
  const cidDir = casDirForStorage(storageDir);
  // THE HELD HOMES (held-git.ts): every body a live record pins and no head re-derives (the founding record's members, each held
  // floor's closure, promoted code) rests under `refs/held/<class>/<key>` in the holding realm's git at its write, beside the
  // replica cache that drops whole; the stand's census reads git, the cache and the shipped genesis. A body develop's genesis
  // carries (its tip, the commit the seed witness pins, or a commit a held ref names) rests in the checkout's git and takes no copy,
  // a canon floor body as much as a founding member (iris.genesis.rests-in-git, iris.canon-floor.rests-in-checkout-git).
  const heldHomes: HeldHomes = { realmRoot: holdingRealm(larRealmsHome()), cacheDir: cidDir, genesisCasDir: genesisCasDir(genesisDir), genesisGit: genesisGitOf(dirname(genesisCasDir(genesisDir))), genesisPin: readGenesisPinCommit(storageDir) };
  // THE BLOBS THAT RESTED BEFORE THIS LIFE (kīnā cas-sweep-never-paced): read before the boot stages anything, so the stand's
  // shed (`installCasSweep` `stand`) weighs only these, and a body this life stages waits for its record.
  const restedBeforeLife = new Set(listCasBlobs(cidDir).map((b) => b.cid));
  const corpusCasDir = corpusCasDirFromEnv();
  // THE HOUSE CANON SEATS HERE, off the checkout's disk-sourced holdings (`seatHouseCanonFromCheckout`), before any island
  // spawns: every island is handed the same slugs.
  // THE BREATH DIR rides in too: each island writes its boot breath there off the main thread (`island-breath`).
  const houseCanon = seatHouseCanonFromCheckout();
  const casData: IslandCasData = { cidDir, corpusCasDir, houseCanon, household: houseCanonIsHousehold(), breathDir: breathDirFromEnv() };
  const hermShore = hermCasTransitFromEnv();
  // THE LIBRARY SHELVES ride as the third local tier: an island's `cas:want` for a shelf body reads the library realm's git at the
  // commit its index line pins (`libraryBlobReader`, the reader the sleeping CLI cast calls too), the realms home fixed here.
  // THE OFFERINGS ride as the fourth: a body some realm holds on offer reads out of that realm's git, so the replica cache drops
  // whole and the house still reads it; a body the shore carries in offers itself to the receiving realm before the cache takes it.
  // THE HELD REFS ride as the fifth: a body a live record pins reads out of the holding realm's `refs/held/*` (held-git.ts).
  // THE FORGE SHARDS ride as the sixth: a shard's text reads out of the checkout's git at the commit its manifest names (shard-store.ts).
  // THE OFFERING HAND (offering-hand.ts) carries every arrival: the body rests in git before the put answers, and one `offered`
  // record lands in the herm, where kilo's `offering` pass hears it and asks the fold at kairos. Its records ride the herm's write
  // door, bound once the pools stand armed (below); `hermAsk` stands later in this boot and the hand asks it only after that bind.
  const receivingRealm = join(larRealmsHome(), RECEIVING_REALM);
  const offering = offeringHand({ ask: (verb, args) => hermAsk(verb, args), realmsHome: larRealmsHome, log: (line) => console.warn(line) });
  // The fold an ask names runs here, one realm at a time in arrival order, so two asks never cut two folds over one realm at once.
  let folding: Promise<unknown> = Promise.resolve();
  const answerFold = (realm: string | null): void => {
    if (realm === null) return;
    folding = folding.then(() => offering.fold(realm)).then((f) => {
      if (f && f.wave !== null && (f.folded.length + f.taken.length + f.returned.length) > 0) {
        console.log(`[offerings] ${realm}: wave ${f.wave} · folded ${f.folded.length} · taken ${f.taken.length} · returned ${f.returned.length} · held ${f.held.length}`);
      }
    }, (e: unknown) => { console.warn(`[offerings] ${realm}: the fold faulted: ${e instanceof Error ? e.message : String(e)}`); });
  };
  const heldBytes = heldBlobReader(heldHomes.realmRoot, heldHomes.genesisGit);
  const resolveCid = makeNodeCasResolver({
    cidDir, corpusCasDir, shore: hermShore, library: libraryBlobReader(larRealmsHome()), offered: offeredBlobReader(larRealmsHome()), held: heldBytes,
    shards: shardBlobReader(larRealmsHome(), dirname(resolvePath(daemonBagsDir()))),
    offer: (bytes) => { if (realmTakesOfferings(receivingRealm)) offering.arrive(bytes, { origin: "shore" }); },
  });
  // The floor stack carries `resolveCid` as the record's `cas` (below): a boot that refuses before it composes leaves no `cas` behind.
  if (hermShore) console.log(`[carriage] fetch door open — the herm shore · cid/ ${cidDir}`);

  // ── The CLIENT dial-out (Socket A, cleartext CRDT) — INERT until a peer sync URL + gate key ride the config ──
  // When configured, the vessel mounts a `LarWSClientAdapter` carrying the operator's OWN leaf identity onto the
  // running Repo and DIALS the peer node's `/ws`, so a same-operator second device syncs the private planes both
  // ways (the peer's gate vouches it `same-operator`; `selfSlotShareDecision` opens full sync). The dial rides the
  // Automerge `/ws` relay (Socket A) — the SAME transport the server adapter answers on, SEPARATE from the herm
  // relay port. REAL crypto: the outbound proof binds to the peer's gate key (out-of-band, never the wire) and
  // carries the operator's own identity, never a forged one. ABSENT the config → no adapter, no dial, no change.
  // THE PINNED EDGE'S HEARTH IS THE DIAL'S DEFAULT. A joinee founded by an admit edge carries the hearth's sync
  // url + gate key in its bootstrap (hearth-dial-pin.ts); an explicit option outranks it, and a vessel holding no
  // pin dials nobody.
  // THE HEARTH THIS VESSEL WALKS AT names its own dial: where its relay answers, and the gate key to pin there —
  // kept on the walk record `lares walk take` wrote. It is the dial's last default — an explicit option or a
  // hearth pin each outranks it. A vessel walks at one hearth (the take refuses a second).
  // THE WALK RECORDS REST SEALED, so this read belongs to a sovereign composition alone: a floor reads no walk
  // record and so dials no walked hearth, and the first unlock stands a composition that reads them.
  const walkingAt      = (sovereign ? await sovereign.walkRecords() : []).find((w) => w.record.relay) ?? null;
  // The dial reads the pin from the pair index (`gatePins`), and a hearth is named by an option, its admit's pin or a
  // walk record. No environment names a hearth, its gate or its document.
  const gatePins       = hearthGatePins();
  // ── THE GATE-NATIVE CARRIAGE PULL ──────────────────────────────────────────────────────────────
  // Carriage peering flips on this caller (the routes ruling, stable-founding-road). Each pull dials a peer's floor gate once per
  // Nexus this vessel stands in, at the pin the pair index holds for that peer there, and nowhere else:
  //   · THE PINS a place signed for its floor gate ride each Nexus's carriage board; this vessel files one only where its own
  //     replica of that board counts the place as a carrier (`place-floor-pin`: the quorum's act authenticates the key, the
  //     key authenticates the pin). A herm signs and lays its own statement on its own replica of every board that carries it.
  //   · WHAT IT PRESENTS: a place's counted `carry` at that Nexus where its own key stands carried (a herm: the place arm,
  //     `place-floor-pin`); otherwise the mounted face with the admit it took for that Nexus. Nothing composed, nothing dialed.
  const carriageSessions = opts.dialSessions ?? { table: new SessionTable(`carriage-${globalThis.crypto.randomUUID()}`), binding: sessionBinding("socket"), profile: "face" as const };
  const carriageSign = placeSigner;
  const carriagePull = vesselCarriagePull<MeshPalaceDoc>({
    placeClass,
    ownPlaceKey: vesselIdentity.verifyingKey,
    sign:        async (image) => {
      const duty = carriageFloorDutyOf(image);
      if (duty === null) throw new Error("place-signer: unframed floor duty");
      return carriageHexToBytes(await carriageSign.signFloor(duty, image));
    },
    readings:    readEveryCarried,
    ownNexus:    ownNexusAid,
    openBoard:   (url) => carriedBoards.open(url, "board:carriage-contracts"),
    ...(placeClass === "herm" ? {
      ownFloorPin: async (nexus: string) => flowFloorPinAt(nexus, await vesselFloorKeyDoor()),
      ownPlaceChain: () => loadPlaceKelChain(),
      layStatement: async (url, statement, kel) => { await layStatementOn(await materializeSharedLarDoc(repo, url, "board:carriage-contracts"), statement, kel); },
    } : {
      facePresentation: async (pin) => {
        const composed = await composeDialPresentation({ sealHome, pin, personaGroup: mountGateFace()?.personaGroup ?? null, ...carriageSessions });
        return "presentation" in composed && composed.presentation ? composed.presentation : null;
      },
    }),
    pins:      gatePins,
    // The refold that stands a floor gate on a carry taken also files the pins that carry brought: the carriage follows it.
    moved:     (follower) => { floorFollowers.add(follower); return () => { floorFollowers.delete(follower); }; },
    audience:  DAEMON_BAG_ID,
    dialSocket: nodeDialSocket,
    onLog:     (line) => console.log(`[carriage] ${line}`),
  });
  // THE DIAL'S URL AND PIN ARE ONE CHOICE (`chooseHearthDial`): an explicit option, the bootstrap's url, the one url the kept
  // admit bundles agree on (`AdmitBundle.syncUrl`), then a walk record's relay; the pin is the one held for THAT hearth. Each
  // pin files under the hearth that issued it, and a kept bundle is re-read at seeding (its opening answers its admit's
  // commitment, its pin reads at its own Nexus and is signed by its own gate key).
  const hearthDial     = chooseHearthDial({
    explicitUrl: opts.joinSyncUrl ?? null,
    hearthPin:   hearthPin ? { syncUrl: hearthPin.syncUrl, ...(hearthPin.gatePin ? { gatePin: hearthPin.gatePin } : {}) } : null,
    kept:        readKeptAdmitBundles(sealHome),
    walkRelay:   walkingAt?.record.relay ?? null,
    // THE FLOOR PINS a signed fleet-join answer carried, kept per Nexus: they file under the dialed hearth (house ruling "The admit's gate pin": a carried signed pin set).
    keptFloor:   (nexusHex) => readKeptHearthFloorPins(sealHome, Buffer.from(nexusHex, "hex").toString("utf8")),
  });
  for (const note of hearthDial.notes) console.log(`[nexus-join] ${note}`);
  for (const warning of hearthDial.warnings) console.warn(`[nexus-join] ${warning}`);
  const joinSyncUrl    = hearthDial.syncUrl;
  const joinGatePubKey = opts.joinGatePubKey ?? hearthPin?.gatePubKey ?? walkingAt?.gatePubKey   ?? null;
  // The document the dial asks for: an explicit option, else the one the admit named beside its pin (`--doc-url`).
  const joinDocUrl     = opts.joinDocUrl     ?? hearthPin?.docUrl ?? null;
  // The operator's OWN light leaf identity (cached ContactCard + bare-Ed25519 signer). A missing card (never
  // `lares found`-ed) → skip the dial rather than crash the boot (fail-open to inert; a dial needs a real card).
  let nexusDial: NexusClientDial | null = null;
  /** The pin the face dial stands at, once its own presentation composed there; none means the place anchor. */
  const dialAnchor = dialAnchorCell();
  // V6: THE VESSEL'S OWN SESSION. The dial's presentation opens a session of the daemon mount at the Nexus it dials; while it
  // stands, it sits seated in the lift's book, so a change written with no CLI call in flight books it and seals, and a
  // save waits `save-unbooked` only where no face stands unlocked. A dial that clears unseats it.
  const dialSeat = standingSessionSeat();
  // A SESSION READS (FACE, ANCHOR), AND THE ANCHOR READS A NEXUS OR THE PLACE (session-contract#/the-hands). A vessel that
  // dials nothing still wears its face at its own place: its daemon mount's PLACE SESSION stands seated while no dial
  // session does, so a change written with no call in flight books it and its save seals and rests. Held in memory for a
  // later dial, it would not outlive a restart (stable-founding-road#/rulings, "A timer save signs under its session").
  let dialSession: BookedSession | null = null;
  let dropDialPresentation: (() => void) | null = null;
  // The daemon mount's place session (and the atom at this vessel's place its chain names), while that face stands lit and
  // proved here; the stand-down drops it (place-session-cell).
  const reseatStanding = (): void => { dialSeat.stand(dialSession ?? placeCell.session()); mapMoved(); };
  const standDialSession = (presentation: unknown): void => {
    const signer = (presentation as { signer?: BookedSession["signer"] } | null | undefined)?.signer;
    const chain = dialAnchor.chain();
    dialSession = signer && chain ? { signer, anchor: { kind: "nexus" }, subject: faceProofSubjectRef(chain.scope as never) } : null;
    reseatStanding();
  };
  const placeReading = placeReadingWatch();
  /** Mint the daemon mount's place session: its atom signs the session's certificate at this vessel's place, read afresh
   *  from custody at the mint and overwritten after. */
  const mintPlaceSession: Parameters<typeof placeSessionCell>[0] = async (worn) => {
    const place = await placeReading();
    const target = preparePlaceFace({
      personaGroup: worn.group, atomKey: worn.atomKey, place, anchorHead: async () => (await placeReading()).head,
      signAsAtom: async (image) => {
        const seed = await loadFaceAtomOfGroup(worn.group);
        if (seed === null) throw new Error("the face's atom entry went before its place session minted");
        try { return await signAsFaceAtom(seed, image); } finally { seed.fill(0); }
      },
    });
    if (!("face" in target)) return { refusal: target.refusal };
    const table = new SessionTable(`place-${globalThis.crypto.randomUUID()}`);
    const binding = sessionBinding("socket");
    const opened = table.open(binding, target.face, "face");
    if (!opened.ok) return { refusal: opened.refusal };
    const close = (): void => { table.close(opened.session.sessionId); };
    const minted = await target.mint({ table, binding, session: opened.session });
    if (!("signer" in minted)) { close(); return { refusal: "refusal" in minted ? String(minted.refusal) : "mint-refused" }; }
    return {
      session: { signer: minted.signer, anchor: { kind: "place" }, subject: placeProofSubjectRef(target.scope) },
      scope: Object.freeze({ atomKey: target.scope.atomKey, place: target.scope.place }),
      close,
    };
  };
  const placeCell = placeSessionCell(mintPlaceSession, reseatStanding);
  // THE LIT SET'S SESSIONS: each sibling face lit beside the worn one stands its OWN place session (its atom signs its
  // certificate at this vessel's place), seated in the same book, so a save of a document that sibling owns books its own
  // session and seals under its own key (`sessionOfFace`), never the daemon mount's. A sibling that leaves the set stands down.
  const bareFaceKey = (key: string): string => key.trim().toLowerCase().replace(/^0x/, "");
  // EACH HAT ITS OWN CHAIN: a sibling's session names its face (its bare atom key), so the book answers that sibling's own
  // chain and fold for it (`chainOfFace`, `foldOfFace`) and the island seals through that sibling's own holder.
  const siblingSessions = new Map<string, { readonly cell: ReturnType<typeof placeSessionCell>; readonly seat: ReturnType<typeof standingSessionSeat>; readonly face: string; readonly fleetRoot: string | null }>();
  const standSiblingSession = async (worn: PlaceWorn, live: () => boolean, fleetRoot: string | null = null): Promise<void> => {
    if (!live()) return;
    let held = siblingSessions.get(worn.group);
    if (!held) {
      const seat = standingSessionSeat();
      const face = bareFaceKey(worn.atomKey);
      const mintSibling: Parameters<typeof placeSessionCell>[0] = async (w) => {
        const out = await mintPlaceSession(w);
        return "session" in out ? { ...out, session: { ...out.session, face } } : out;
      };
      const cell: ReturnType<typeof placeSessionCell> = placeSessionCell(mintSibling, () => {
        if (!live()) { cell.standDown(); return; }
        const session = cell.session();
        seat.stand(session);
        mapMoved();
        if (session !== null) rebookWaiting(session, `the sibling ${worn.group.slice(0, 8)}…'s place session stood`);
      });
      seat.book(sealedCells.book);
      held = { cell, seat, face, fleetRoot };
      siblingSessions.set(worn.group, held);
    }
    const mine = held;
    try {
      await mine.cell.stand(worn);
      if (!live()) return;
      if (siblingSessions.get(worn.group) === mine && mine.cell.session() === null) throw new Error("sibling place session refused; light the face to retry");
    } catch (error) {
      if (siblingSessions.get(worn.group) === mine) dropSiblingSession(worn.group);
      throw error;
    }
  };
  const dropSiblingSession = (group: string): void => {
    const held = siblingSessions.get(group);
    if (!held) return;
    siblingSessions.delete(group);
    held.cell.standDown();
    held.seat.stand(null);
    held.seat.book(null);
  };
  const standPlaceSession = (worn: PlaceWorn | null): Promise<void> => placeCell.stand(worn);
  /** The vessel's own chain at every anchor its daemon mount meets: the dial's Nexus while one stands, its place beside. */
  const ownChain = (): SessionOwnChain | null => {
    const nexus = dialAnchor.chain();
    const placeScope = placeCell.scope();
    if (nexus !== null) return placeScope ? { ...nexus, place: placeScope } : nexus;
    return placeScope ? { place: placeScope } : null;
  };
  /** The lit sibling whose session names `face` (its bare atom key), while its place session stands. */
  const siblingOfFace = (face: string): { readonly group: string; readonly held: NonNullable<ReturnType<typeof siblingSessions.get>> } | null => {
    for (const [group, held] of siblingSessions) if (held.face === bareFaceKey(face)) return { group, held };
    return null;
  };
  /** EACH HAT ITS OWN CHAIN: the worn face's chain (null), or a lit sibling's own at its place; a shut face names none. */
  const chainOfFace = (face: string | null): SessionOwnChain | null => {
    if (face === null) return ownChain();
    const scope = siblingOfFace(face)?.held.cell.scope() ?? null;
    return scope ? { place: scope } : null;
  };
  /** The key the island seats a lit sibling's entry under, read off the face its bag wears; undefined for the worn face. */
  const faceKeyOfSubject = (subject: string | null): string | undefined => {
    if (subject === null) return undefined;
    for (const [group, held] of siblingFaces) if (held.face === subject) return siblingSessions.get(group)?.face;
    return undefined;
  };
  // THE SESSION SIGN DOOR (sealed-store#/the-store): the daemon island holds no session key. A session call books its
  // signer in a book, and the island's ask signs through it, under the vessel's own chain at the pin its dial composed at.
  // The door rides the LIFT: prep builds only the factory and stands no door, so a herm floor's record carries none.
  // Each read carries the vessel's own fold of the face's fleet board: the raises it counts and those no subscriber
  // took yet, so the holder counts removal versions and owed rolls across a restart.
  // A vessel that wears a face folds that face's fleet off its device edge's root and its own atom; a piece still unread
  // refuses the fold by name (road `T35`). Only a faceless vessel reads unread.
  // THE FACE CELL READS THE FACE THIS VESSEL PROVED, at the anchor its sessions meet it (`uds-session-door`): the dial's
  // chain names the Nexus subject while a dial stands composed; with none, the daemon mount proved and lit stands at the
  // vessel's own place, under its atom's place subject. A floor, a locked face or a face whose proof refused lights none.
  const wornPlace = (): string | null => hats.worn()?.session?.place ?? null;
  sealedCells.face = () => { const c = dialAnchor.chain(); return c ? faceProofSubjectRef(c.scope as never) : wornPlace(); };
  // ONE FACE, TWO ANCHORS: the daemon mount proved at this vessel's place names its bags by the place subject until a dial
  // composes, then by the dial's Nexus subject. A save its place session booked before the dial seals after it, and a
  // value either anchor sealed opens at the other, across a restart whose dial stands again first (meme-realm-bag ⑮b).
  // The port answers for the daemon mount alone (mesh `wornAtOf`): a bag of another face never passes through the worn subject.
  sealedCells.wornAt = wornAtOf(() => sealedCells.face(), () => {
    const c = dialAnchor.chain();
    return [wornPlace(), c !== null ? faceProofSubjectRef(c.scope as never) : null];
  });
  const liftSessionSign = (): SessionSignLift => {
    // A call of a session books here, and the sealed rest seals every save that waited for one under it (R2); the
    // document store's own seal books here too, and books nothing further.
    // THE REBOOK WAITS ON THE DOOR: a session seated before the lift seats its door on the record (the place session
    // stands with the face, ahead of the lift) rebooks once the door stands, so its waiting saves seal through it rather
    // than meet an island that finds no door.
    let doorSeated = false;
    const rebookUnder = (session: BookedSession): void => rebookWaiting(session, "a session booked");
    // A SIGNER THAT REFUSES NAMES ITSELF ONCE PER CAUSE: the island hears `signer-refused` alone, so the vessel's log
    // carries the signer's own word, the session's anchor and its face.
    const refusedTold = new WeakMap<object, Set<string>>();
    const book = new SessionSignBook({ onHold: (session, verb) => {
      if (verb === DOCSTORE_SEAL_VERB || !doorSeated) return;
      rebookUnder(session);
    }, onRefused: (session, verb, why) => {
      const told = refusedTold.get(session.signer) ?? new Set<string>();
      if (told.has(why)) return;
      told.add(why);
      refusedTold.set(session.signer, told);
      console.warn(`[session-sign] ${verb}: the signer of a ${session.anchor.kind} session of face ${session.subject.slice(0, 16)}…${session.face ? ` (lit sibling ${session.face.slice(0, 12)}…)` : " (worn)"} signed nothing: ${why}. Its saves wait for another live session of that face. Cure: run any \`lares\` call under that face, or \`lares wear\``);
    } });
    sealedCells.book = book;
    dialSeat.book(book);
    for (const sibling of siblingSessions.values()) sibling.seat.book(book);
    mapMoved();
    return {
      book,
      // EACH HAT ITS OWN FOLD: a sibling's raises read off its own fleet board, under its own atom.
      door: book.door(chainOfFace, async (face) => {
        const hat = hats.worn();
        if (face === null) return fleetRaisesOf({ repo, worn: hat ? { fleetRoot: fleetRootOf(hat), atomKey: hat.atom?.key ?? null } : null });
        const sibling = siblingOfFace(face);
        if (sibling === null) throw new Error(`face-not-open: face ${face.slice(0, 12)}… stands shut`);
        return fleetRaisesOf({ repo, worn: { fleetRoot: sibling.held.fleetRoot, atomKey: face } });
      }),
      seated: () => {
        if (doorSeated) return;
        doorSeated = true;
        for (const session of book.seated()) rebookUnder(session);
      },
    };
  };
  // Set when the vessel stands its dial down: a late dial still in flight then stands nothing.
  let dialStoodDown = false;
  /** Which hat's dial stands: each opening takes the next number, and a dial of an earlier one stands nothing more. */
  let dialTurn = 0;
  // The dial itself fires in `openDaemon`, once the daemon doc is read — the identity it presents carries this vessel's OWN
  // device-delegation edge (the one a fleet-join landing seated), so the peer's keyholder vouches it
  // `same-operator` (the FLEET class every same-operator door reads) rather than the cross-operator floor.

  // ── Main-resident residency MECHANISM (sovereign-worker: policy in the worker,
  //    mechanism here). onEvict commands the pool via the forward `vmManager` ref. ──
  let vmManager!: VesselIslandPool;        // set in makePool
  let wikiActivation!: WikiActivationCap & { readonly hats: HatIslands; readonly worn: WornWikis };  // set in makePool — the activation-on-reference cap
  const promoteActs = promoteActGate();
  // The kapae emergency alone carries the brake (a refused prepare closes the standing island). A hand's verb reloads under a routine
  // reason: a refused prepare there leaves the island running and names the failure.
  const restartDaemonNow = async (reason: string = KAPAE_EMERGENCY_REASON) => {
    console.log(reason === KAPAE_EMERGENCY_REASON ? "[promote] the daemon island restarts: a shadow meets a loaded rite" : "[promote] the daemon island restarts: a hand's verb reloads it");
    const done = await daemonHolder.restart(reason);
    console.log(`[promote] the daemon island restarted (${done.restarts})`);
  };
  // A restart that runs after a raise or a commit answered has no asker to tell: its failure is named, and the next arrive tries again.
  const restartDaemonDeferred = () => { void restartDaemonNow(PROMOTE_RESTART_REASON).catch((error) => { console.warn(`[promote] restart of the daemon island failed: ${error instanceof Error ? error.message : String(error)}`); void pushPromoteSnapshot?.().catch(console.warn); }); };
  const restartWikiIsland = async (wiki: string, hit?: readonly string[]): Promise<void | { pending: Promise<void> }> => {
    if (wiki === "daemon") {
      // The holder's restart never waits. On the RAISING device the arrival lands before this device's own raise reply leaves, so the restart
      // follows that raise's completion; no other act is waited on, and any other arrival (a remote raise, a sync) restarts at once.
      // A deferred restart answers PENDING, never done: the board's arrive keeps the loaded edges until it reports, so a failure retries.
      let settle!: { resolve: () => void; reject: (error: unknown) => void };
      const pending = new Promise<void>((resolve, reject) => { settle = { resolve, reject }; });
      // Only a local raise over one of THE EDGES this arrival carries is waited on: an unrelated raise never holds the brake.
      if (promoteActs.after(["kapae-raise"], () => { restartDaemonNow().then(settle.resolve, settle.reject); }, hit ?? [])) return { pending };
      await restartDaemonNow();
    } else {
      // The daemon's own engine of the wiki closes beside the mount; a restarting island holds none.
      try { daemonVm.placeVerb({ verb: "wiki-engine-drop", args: { wiki }, requestedBy: "promote", origin: "channel" }); } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; }
      await vmManager.unmountWiki(wiki, "island-reloading");
      // The grain stays wela in the collector across its own reload, so a touch hydrates nothing: the pool re-mounts it from its
      // retained spec, reading its promoted set afresh; a grain the pool never retained wakes through activation.
      if (await vmManager.ensureWiki(wiki)) return;
      const refused = activationRefusal(await wikiActivation.ensureActive(wiki));
      if (refused !== null) throw new Error(`reload ${wiki}: the wiki did not come back: ${refused}`);
    }
  };
  // The store door's own verbs (commit, drop) run INSIDE the act that asks for the reload, so the daemon reload follows that act's completion.
  const reloadWikiAfterVerb = async (wiki: string) => {
    if (wiki !== "daemon") { await restartWikiIsland(wiki); return; }
    if (!promoteActs.after(["promote-commit", "promote-drop", "promote-orphan"], restartDaemonDeferred)) restartDaemonDeferred();
  };
  let mailbox!: DurableMailbox;            // set in makePool — the durable park/drain lane (node-only capability)
  let lightFace: (ordinal: number) => Promise<LightAnswer | void> = async () => {};
  /** THE LIT SET: a sibling face's relation, read off its own proved log once the boot proves the faces; null before. */
  let siblingRelationOf: (group: string) => Promise<string | null> = async () => null;
  /** A LIT SIBLING'S PROVEN PLANES, proved at its light under its own custody opening and mounted for its lit life; null before the boot proves the faces. */
  let siblingPlanesOf: (group: string) => Promise<{ readonly persona: string; readonly intents: string } | null> = async () => null;
  /** Remove the face's owned resources together; an obsolete failure cannot remove its replacement. */
  /** `keepPlanes`: the face's plane mount stays (a re-seat under a fresh entry, whose light just landed that mount). */
  /** `why` "refused": the island refused the face, so its waiting saves stay held in memory for its next light (`settleFaceSaves`). */
  const removeSibling = (group: string, expected = siblingFaces.get(group), keepPlanes = false, why?: "refused"): void => {
    if (!expected || siblingFaces.get(group) !== expected) return;
    siblingFaces.delete(group);
    const planes = keepPlanes ? [] : dropSiblingPlanes(group, why);
    const owned = deviceDocs.ids().filter((id) => deviceDocs.bagOf(id, [{ group, relation: expected.relation, face: expected.face }])?.face === expected.face && expected.face !== null);
    const { dropped, held } = settleFaceSaves(owned, why, { forget: (ids) => sealedRest.forget(ids), keep: (ids) => sealedRest.keep(ids) });
    for (const id of owned) void repo.removeFromCache(id as never).catch(() => {});
    // THE VISIT'S READ LEAVES WITH THE FACE: the sibling's catalog half drops from this Repo's cache, so its opened bytes leave with its light.
    if (expected.catalogDoc !== null) void repo.removeFromCache(expected.catalogDoc as never).catch(() => {});
    if (why === "refused") {
      refusedHeldDocs.set(expected.ordinal, [...new Set([...(refusedHeldDocs.get(expected.ordinal) ?? []), ...owned, ...planes])]);
      const cause = faceLife.refusedCause(expected.ordinal);
      if (cause !== null) refusedHeldCause.set(expected.ordinal, cause);
    } else { refusedHeldDocs.delete(expected.ordinal); refusedHeldCause.delete(expected.ordinal); }
    if (dropped > 0) console.log(`[sealed-rest] face ${faceWho(expected.ordinal)} left: ${dropped} waiting save(s) of its own dropped from memory, none written`);
    if (held > 0) console.log(`[sealed-rest] face ${faceWho(expected.ordinal)} went dark refused: ${held} waiting save(s) of its own stay held in memory, unwritten, until its next light seals them`);
    dropSiblingSession(group);
    siblingBasesKeepers.get(group)?.stop();
    siblingBasesKeepers.delete(group);
    mapMoved();
  };
  /** Every document this vessel holds, or an island rests through the vessel's door, whose sealed bag files under one of
   *  `subjects`: a face's own drain flushes these alone. */
  const docsOfFace = (...subjects: ReadonlyArray<string | null>): string[] => {
    const named = new Set(subjects.filter((s): s is string => s !== null));
    return [...new Set([...Object.keys(repo.handles), ...(restDoorOf(repo as never)?.ledger.documents() ?? []), ...sealedRest.store.waitingDocuments()])].filter((id) => { const face = sealedBagOf(id)?.face; return face !== undefined && face !== null && named.has(face); });
  };
  /**
   * A CLOSING FACE'S SAVES DRAIN while its sealing seat in the island still stands: every waiting save of the face books under
   * its own session (the mount's standing session, a sibling's seated one), and its own documents and bags flush, never another
   * face's. A save that still waits after it holds the close: the drain throws, so no CLOSED (and no key lock) lands over it.
   */
  const drainFaceSaves = async (ordinal: number): Promise<void> => {
    const plans: Array<{ readonly session: NodeSaveSession | null; readonly docs: readonly string[] }> = [];
    if (ordinal === mountFace) {
      const subject = sealedCells.face();
      // THE MOUNT'S DOCUMENTS BY EVERY ANCHOR IT WEARS: its place subject and its dial's Nexus subject, as the sealed rest's own
      // match reads them, so a save booked under the other anchor drains and counts too.
      const dial = dialAnchor.chain();
      if (subject !== null) plans.push({ session: standingSaveSession(), docs: docsOfFace(subject, wornPlace(), dial !== null ? faceProofSubjectRef(dial.scope as never) : null) });
    }
    for (const [group, held] of [...siblingFaces]) {
      if (held.ordinal !== ordinal || held.face === null) continue;
      const session = siblingSessions.get(group)?.cell.session() ?? null;
      plans.push({ session: session !== null ? saveSessionOf(session) : null, docs: docsOfFace(held.face) });
    }
    // NO SESSION, NO DRAIN, NO CLOSE OVER WAITING SAVES: a face whose saves wait with no session to seal them holds its close,
    // so its key never locks and its teardown never forgets them.
    await drainPlans(ordinal, plans, { drain: (session, docs) => sealedRest.drain(session, docs), waiting: (id) => sealedRest.store.waiting(id) });
  };
  /** A closed face's host side drops: what still waits unsaved (from memory, never to disk), its cache, session and keepers. */
  /** A CLOSED FACE'S LIT LIFE ENDS: its holds free at the hold budget and the grains it held become cooling candidates.
   *  The holder derives from the face's own group, so a close never frees another face's holds. */
  const endLitLife = (ordinal: number): void => {
    const group = faceEntries.get(ordinal)?.personaGroupId ?? (ordinal === mountFace ? wornLit()?.group ?? null : null);
    if (!group) return;
    const holder = `face-${group}`;
    if (wikiActivation) wikiActivation.releaseAll(holder);
    residency.dropLit(holder);
  };
  const teardownFaceHost = (ordinal: number, why?: "refused"): void => {
    endLitLife(ordinal);
    folders.leave(ordinal);
    for (const [group, held] of [...siblingFaces]) if (held.ordinal === ordinal) removeSibling(group, held, false, why);
    // THE LIT LIFE BOUNDS A SIBLING'S PLANE MOUNT: the close takes it whole, whether or not its host side ever stood.
    const closing = faceEntries.get(ordinal);
    if (closing) {
      const planes = dropSiblingPlanes(closing.personaGroupId, why);
      if (why === "refused" && planes.length > 0) refusedHeldDocs.set(ordinal, [...new Set([...(refusedHeldDocs.get(ordinal) ?? []), ...planes])]);
    }
    // THE CUSTODY ID STAYS PAST DARK: the lit set sweep the return to dark replays reads it to skip a face its pūlama names closing
    // (the next light reads it afresh).
    faceEntries.delete(ordinal);
    mapMoved();
    void intentRelay?.refresh().catch((e: unknown) => console.warn(`[lit-set] the relay did not refresh after face ${faceWho(ordinal)} closed: ${e instanceof Error ? e.message : String(e)}`));
  };
  /**
   * A LOCK CLOSES THE FACE THROUGH ITS ACTOR: the promise answers at CLOSED (no visit or work admits, its saves drained, the
   * island told, the host side down), the moment a custody holder may lock the key; the island's ack is not waited on.
   */
  const dropFace = (ordinal: number): Promise<void> => { recardArmed.clear(ordinal); return faceLife.close(ordinal, "the lock door closes it", { hold: true }); };
  /** A dark mount whose key still stands open reads lit again (bound once the composition stands). */
  let readoptMount: (ordinal: number) => void = () => {};
  /**
   * A LOCK THAT DID NOT LOCK LETS ITS FACE BE: the hold lifts, a sibling the lit set still serves lights again (its return to dark
   * replays the lit set), and the mount, which no lit set relights, reads lit again while its key stands open.
   */
  const releaseFace = (ordinal: number): void => { faceLife.release(ordinal); readoptMount(ordinal); };
  /** Each listener hears the mounted face close at its custody's word: the vessel stands again (main recomposes). */
  const mountClosedListeners = new Set<() => void>();
  let mountClosedHeard = false;
  const mountClosed = (): void => { if (mountClosedHeard) return; mountClosedHeard = true; for (const l of [...mountClosedListeners]) { try { l(); } catch (e) { console.warn(`[lit-set] a mount-closed listener faulted: ${e instanceof Error ? e.message : String(e)}`); } } };
  let daemonHolder!: DaemonVmHolder;
  // THE VESSEL'S ANSWER STORE outlives each island: the socket seat and every ask subscribe to it once, so an in-place re-open
  // (a kapae raise, a promote verb, a wear) answers into the store they already read.
  const daemonAnswers = answerStore();
  /** THE HAT THE DAEMON ISLAND OPENS UNDER. While none stands (between two wears) an open waits for the next, so a restart asked
   *  meanwhile never opens the island under the hat that left. */
  const islandHat = (() => {
    type Opening = Pick<Parameters<typeof standDaemonIsland>[0], "readJoinedFaces" | "open">;
    let standing: Opening | null = null, heard: () => void = () => {}, next = new Promise<void>((resolve) => { heard = resolve; });
    return {
      stand: (o: Opening): void => { standing = o; heard(); },
      leave: (): void => { standing = null; next = new Promise<void>((resolve) => { heard = resolve; }); },
      now: async (): Promise<Opening> => { while (standing === null) await next; return standing; },
    };
  })();
  let daemonVm!:   DaemonVmCore;           // set in openDaemon
  let standDaemonVm: () => void = () => {};
  const daemonVmStood = new Promise<void>((resolve) => { standDaemonVm = resolve; });   // the receipt capability waits on the island's leg through it
  // THE VESSEL'S OWN ASKS WAIT ON THE ISLAND ANSWERING VERBS: the daemon island says `ea` once its keyhive, its archive floor,
  // its working layer and its verb table stand, and every ask the composition places of its own (the seat settle, the live
  // settings, a lit face's records) waits on that word. The composition returns only once it stands; no clock ends the wait.
  let islandAnswering: Promise<void> | null = null;
  const islandAnswers = (): Promise<void> => (islandAnswering ??= bootWait("island-answers", "the daemon island's ea (its keyhive, its archive floor, its working layer and its verb table stand first)",
    () => daemonVm.workerEa));
  let eventBus!:  LarEventBusImpl;         // set in makePool
  // R3 — the publication board this vessel materializes ONCE (openDaemon), read by every later
  // per-island plugin-offering resolution (makePool's pool, and the daemon VM's own recipe).
  let publicationHandle: DocHandle<LarDoc> | undefined;
  /** ONE WIKI, ONE PLUGIN SET: the daemon island's open, every pool mount and every engine the daemon composes for a wiki ask
   *  this resolver with that wiki's own recipe. Set in openDaemon, ahead of every asker. */
  let recipePlugins!: RecipePlugins;
  let bootstrap!: VesselBootstrap;         // captured in loadGenesis; a wear turns the face it names
  let composed: { readonly assembly: VesselCoreAssembly; readonly slot?: VesselWikiSlot } | null = null;   // what each hat opens over
  let personaSelves: PersonaSelvesPlane | null = null;   // the carried faces' selves records, built at the first ask
  let selvesCatalogEntry: ((record: SelvesRecordRef) => void) | null = null;   // each record's entry in its own face's catalog
  let slotActiveWikiId = "";               // captured in wikiSlot
  let activeWikiSource: "boot-arg" | "home-preference" | "floor" = "boot-arg";
  let homeWikiRead: Promise<void> = Promise.resolve();
  let wikiAwaitsFace: FloorWikiRefusal | null = null;   // captured in wikiSlot
  // The recall FORM leg holder — opened ONCE, lazily, shared by BOTH the dual recall fuse and the
  // worldline form pre-fetch (makeFormPalace ref-counts per canonical dir → one reference, never a
  // second process). Owned by the form provider impl below; closed implicitly at process exit / idle-reap.
  let recallFormPalace: FormPalace | null = null;
  // The STRUCTURE recall leg (the 3rd fusion graph) — ref-counts per canonical dir → one reference.
  let recallStructurePalace: StructurePalace | null = null;
  // SOVEREIGN recall — the house-code content leg (`search_io.py` embeds+searches · `content_io.py`
  // get/scan) over the MEMORY content plane. `lares sense recall` reads through THIS, never the guest
  // mempalace client (that stays the `lares mempalace` sidecar lane) — the sovereign/guest separation.
  // Lazy: the read holders spawn on first recall, reused after (distinct lock-prefixes from the capture
  // holder, so a concurrent re-pour never blocks a read).
  // One recall holder PER sensorium root — ADDRESSED recall up the cap ladder (each sensorium's own
  // coordinator; `memory` is the default). The same machinery serves ai-sessions, text, and encoded streams.
  const recallHolders = new Map<string, RecallHolder>();
  const recallFor = (root?: string): RecallHolder => {
    const r = root && root.length > 0 ? root : memorySensoriumDir();
    let h = recallHolders.get(r);
    if (!h) { h = makeRecallHolder(r); recallHolders.set(r, h); }
    return h;
  };
  let recallContent: ContentPalace | null = null;
  /** Every persona-KEL ring holder a daemon open stood; each listens on a board until disposed. */
  const kelHolders: Array<{ dispose(): void }> = [];
  const sovereignRecallClient: RecallClient = {
    // Combined-arms search rides the ONE Python coordinator (recall_session.py → LaresCoordinator): it
    // composes the sensorium's #has recall-surfaces (content-vector ⊕ mempalace lexical+entity), RRF-fuses,
    // and resolves verbatim — machine-code stays Python; this is a thin coordinator call. STREAM-AGNOSTIC +
    // ADDRESSED: `sensoriumRoot` picks any sensorium's holder up the ladder (ai-sessions → text → encoded).
    search: async (a) => {
      const root = typeof a["sensoriumRoot"] === "string" ? a["sensoriumRoot"] : undefined;
      // Forward the CLI args VERBATIM to the one Python coordinator. The daemon holds NO filter knowledge:
      // recall_session introspects LaresCoordinator.recall — the SINGLE source of truth for the filter set —
      // and forwards whatever it accepts, dropping the rest. So a new recall filter needs zero change here
      // (2 surfaces, 1 API — the collapse: the API signature is the capability, the surfaces just forward).
      const { sensoriumRoot: _sensoriumRoot, ...req } = a;
      return await recallFor(root).recall(req);
    },
    getImago: async (imagoId) => {
      recallContent ??= makeContentPalace(larContentDir());
      const e = await recallContent.get(imagoId);
      return e ? { imago_id: e.cid, content: e.document, ...e.metadata } : {};
    },
    listDrawers: async (a) => {
      recallContent ??= makeContentPalace(larContentDir());
      return await listContentDrawers(recallContent, a);
    },
  };
  // One Python source-stream owner for the sovereign memory sensorium. It receives pointers only;
  // parsing, CID identity, embedding and land all stay on the Python side of the boundary.
  // One serialized capture holder PER sensorium root (each owns its own content-palace singleton flock).
  // `memory` is the default; a `lares sense <sensorium> …` address threads its own root here.
  const sourceCaptures = new Map<string, SourceCapture>();
  const captureFor = (root?: string): SourceCapture => {
    const r = root && root.length > 0 ? root : memorySensoriumDir();
    let sc = sourceCaptures.get(r);
    if (!sc) { sc = makeSourceCapture(r); sourceCaptures.set(r, sc); }
    return sc;
  };
  // The composed verb plane (the four provider-heavy groups, NESTED-composed). composeVerbPlane is async
  // but wireVerbs runs SYNCHRONOUSLY (daemonCap.build calls it un-awaited); the plane composes at the END
  // of openDaemon (where daemonVm is ready, awaited BEFORE wireVerbs inside daemonCap) and wireVerbs
  // applies this cached contribution synchronously.
  let pendingVerbContribution: VerbContribution | null = null;

  // The ONE residency collector + pool-wiring, composed through the SHARED factory (both vessels
  // call it). Node advertises the FULL grant (concurrent multi-wiki + held wikis besides
  // the daemon bag) and supplies its vessel-specific hooks: it NARRATES a cool (browser stays silent),
  // stamps the alert `kind`, and PARKS an undeliverable alert in the durable mailbox (a dropped
  // verb stays observable, never nowhere — the Akka /deadLetters lesson; browser has no mailbox,
  // so it warns + drops best-effort). getPool reads vmManager lazily (the forward-ref pattern);
  // the alert hook reads the forward-declared mailbox at delivery time (long after boot).
  // The stowage cools by the realm's rolls — the same reading the CAS sweep wakes on, held in one cell.
  const realmPaceCell = makeRealmPaceCell();
  // THE HOLD BUDGET READS FROM THE HERM WIKI: the cap's grant asks this cell at every hold, and the cell reads the herm's record
  // afresh through the daemon island's one tiddler-get door (recipe `herm`), so a change re-grants with no restart.
  // WHO ASKS, NAMED PER ASK: the worn face, or, with none worn, the place in its own name. The two never stand for each other: the
  // place's key signs no face relation, and the herm's door answers the place under the place's own grant (`placeHeldVerifier`).
  const hermAsker = (): string => { const atom = hats.worn()?.atom; return atom ? atom.key : vesselIdentity.verifyingKey; };
  const hermAsk = (verb: string, args: Record<string, unknown>): Promise<unknown> => islandAsk(daemonHolder)((ports) => askIslandVerb({
    ...ports, verb, args, requestedBy: `0x${hermAsker()}`, requestId: newRequestId(),
  })).answer;
  const holdBudgetCell = makeHoldBudgetCell(hermAsk);
  // THE HERM'S LANDING DOORS (herm-landings.ts): the restand proposal, the lei board and the load bill each put through the
  // daemon island's `tiddler-put` with `recipe: "herm"`.
  const hermDoors = hermLandings(hermAsk);
  // A LIT FACE'S OWN RECORDS (`face-record-door`): its hold list and its home-wiki preference rest in its daemon wiki's
  // working layer, which the daemon island holds, so each read and put crosses the island's record doors under the face's
  // own key and waits there on the island answering.
  const faceRecords = faceRecordDoor(hermAsk, () => islandAnswers());
  // THE LIVE SETTINGS (`live-config`): the carriage radius and the sibling herms each read the config home before any wiki
  // stands (the boot reading), then follow their `$:/config/lares/…` record in the herm wiki: a change of that title wakes
  // one read through the same tiddler-get door, and the wiki's live record rules.
  const liveSetting = <V>(title: string, boot: ConfigReading, value: (r: ConfigReading) => V, same: (a: V, b: V) => boolean, moved: (next: V) => void | Promise<void>): LiveConfig<V> => makeLiveConfig({
    cell: makeConfigCell(hermAsk, { title, recipe: "herm", read: (text, unreadable) => configValue(title, text, unreadable), same: (a, b) => a.text === b.text && a.source === b.source && a.note === b.note }),
    boot, value, same, moved,
  });
  // The radius the caller handed (`main` reads it from the config home) stands as the boot reading; the mesh standing reads the
  // live radius at each announce through `coord.r`.
  const radiusLive = opts.meshSelf
    ? liveSetting(CARRIAGE_RADIUS_TITLE, { text: String(opts.meshSelf.coord.r), source: "default", note: null }, (r) => configNumber(r) ?? 1, (a, b) => a === b,
        (next) => console.log(`[carriage] the carriage radius reads ${next} from the herm wiki's ${CARRIAGE_RADIUS_TITLE}`))
    : null;
  const liveMeshSelf: MeshSelf | undefined = opts.meshSelf && radiusLive
    ? { ...opts.meshSelf, coord: { theta: opts.meshSelf.coord.theta, get r() { return radiusLive.now(); } } }
    : undefined;
  // The sibling herms: a caller's own list stands fixed; otherwise the setting stands live and a moved list re-stands the channel.
  let restandSiblings: ((herms: readonly string[]) => Promise<void>) | null = null;
  const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((w, i) => w === b[i]);
  const siblingHermsLive = opts.siblingHerms !== undefined ? null
    : liveSetting(SIBLING_HERMS_TITLE, readHouseConfig(SIBLING_HERMS_TITLE), configList, sameList, async (next) => {
        console.log(`[sibling] the sibling herms read ${next.length} from the herm wiki's ${SIBLING_HERMS_TITLE}`);
        await restandSiblings?.(next);
      });
  /** The herm wiki changed one of the live settings' titles (or just stood): each owes one fresh read. */
  const wakeLiveSettings = (title?: string): void => {
    if (title === undefined || title === CARRIAGE_RADIUS_TITLE) radiusLive?.wake();
    if (title === undefined || title === SIBLING_HERMS_TITLE) siblingHermsLive?.wake();
  };
  const residencyWiring: VesselResidency = makeVesselResidency(
    () => vmManager,
    { wikiActivationCap: NODE_WIKI_ACTIVATION_CAP, wikiHoldBudget: () => holdBudgetCell.now().budget, clock: realmPaceCell.read,
      // THE WORK FLOOR'S ONE JUDGE: this vessel's own herm island judges the floor ledger (`IslandGrants.floorJudge`); a
      // browser view open on herm holds no grant (floor-in-the-wiki, "Ruling on step 4's fork").
      floorJudgeSlugs: ["herm"],
      // A catalog pointer never resolves a wiki onto one of this vessel's private documents (lane `ralias`).
      wikiDocRefused: (wikiUrl) => {
        if (!wikiUrl.startsWith("automerge:")) return null;
        return vesselPrivate.has(String(interpretAsDocumentId(wikiUrl as AutomergeUrl))) ? "vessel-private" : null;
      } },
    {
      onWikiCooled: (id) => console.log(`[residency] cooled wiki ${id} (island unmounted)`),
      onBagCooled:  (id) => console.log(`[residency] cooled bag ${id} (compact-then-drop reserved for repo#358)`),
      alertArgs:    (kind) => ({ kind: kind ?? "" }),
      onUndeliverableAlert: (wikiId, verbOpts) => { void mailbox.park(wikiId, verbOpts).catch((e: unknown) => { console.log(`[mailbox] ${wikiId} parks nothing: ${e instanceof Error ? e.message : String(e)}`); }); },
    },
  );
  const residency = residencyWiring.residency;
  // A ROLL THE VESSEL HEARS SWEEPS THE STOWAGE: the pace cell moves on the realm's own clock, and that edge alone ages a grain.
  realmPaceCell.onRoll(() => residency.requestSweep());

  // EVERYTHING THE CLOSURES BELOW STAND, read at teardown through the same forward refs they set. Each line
  // tolerates a ref no closure reached, so a boot that refuses midway stands down exactly what stood.
  stood.push({ what: "the recall holders",    down: async () => {
    for (const h of recallHolders.values()) await h.close();
    for (const c of sourceCaptures.values()) await c.close();
    recallHolders.clear(); sourceCaptures.clear();
  } });
  stood.push({ what: "the realm plane",       down: () => { realmPlane?.dispose(); } });
  stood.push({ what: "the persona-KEL ring",  down: () => { for (const k of kelHolders.splice(0)) k.dispose(); } });
  stood.push({ what: "the sibling channel",   down: () => { siblings?.disconnect(); } });
  /** The worn hat's dial leaves: its adapter, and the presentation it stood under. */
  const dropHatDial = (): void => {
    dialTurn += 1;
    representIfMoved = null;
    nexusDial?.stop();
    nexusDial = null;
    try { dropDialPresentation?.(); }
    finally { dropDialPresentation = null; dialSession = null; dialAnchor.clear(); }
  };
  /** The worn hat's own sessions leave: its dial's, then its place's. Each lit sibling keeps its own. */
  const dropHatSessions = (): void => {
    try { dropHatDial(); }
    finally {
      void placeCell.stand(null);
      dialSeat.stand(null);
      dialSeat.book(null);
    }
  };
  const dropCompositionSessions = (): void => {
    dialStoodDown = true;
    try { dropHatSessions(); }
    finally {
      placeCell.standDown();
      for (const group of [...siblingSessions.keys()]) dropSiblingSession(group);
    }
  };
  stood.push({ what: "the client dial and face sessions", phase: "signers", down: dropCompositionSessions });
  stood.push({ what: "the event bus", phase: "producers", down: () => { (eventBus as LarEventBusImpl | undefined)?.stop(); } });
  // ── THE DYAD DOOR (kapae#/reach) ─────────────────────────────────────────────────────────────
  // The daemon island's gates ask what one device's edge reads on the worn fleet's board: the Binding Gate for
  // this vessel's own seat, the join gate for the device a summons names. `openDaemon` folds the fleet its edge
  // names BEFORE the island boots, so the island's first ask reads a landed fold. An ask that arrives while a
  // board's change left the reading dark waits on the next fold, never on a clock, and a fold that fails
  // answers `aside`. The door stands with the floor and drops at its teardown.
  const dyadDoor: DyadReader = ringDyadDoor(shadowRing);
  // THE FLOOR COMPOSES (slice 5b): one record through the one composer, before any island stands. Its stand-down runs
  // after the islands shut (T27): its resource phase follows their shutdown phase, so their final asks still read the floor.
  const islandFloor = await composeVessel(islandFloorStack({
    receipt: receiptDoor, cas: resolveCid, dyad: dyadDoor, docStore: docStoreDoor, restsSealed: restsSealedDoor, restsNamed: restsNamedDoor, restsAt: restsAtDoor, rested: restedDoor,
    plugins: (recipe) => recipePlugins(recipe),
  }));
  const islandVessel = larVesselOf(islandFloor);
  const islandCaps = islandVessel.record;
  stood.push({ what: "the island's floor", down: () => islandFloor.dispose() });
  stood.push({ what: "the daemon island", phase: "islands", down: async () => {
    const receipt = await (daemonVm as DaemonVmCore | undefined)?.shutdown();
    if (receipt && !receipt.acked) throw new IslandShutdownCut("daemon cut (ack silent)");
  } });
  stood.push({ what: "the wiki islands", phase: "islands", down: async () => {
    const receipt = await (vmManager as VesselIslandPool | undefined)?.disposeAll();
    if (receipt && receipt.cut.length > 0) throw new IslandShutdownCut(`islands cut (${receipt.cut.join(", ")})`);
  } });

  // Read the daemon doc (idempotent re-resolve; openDaemonVm finds the same handle).
  const readDaemonDoc = async (): Promise<DocHandle<LarDoc>> =>
    resolveBootDoc<LarDoc>(repo, bootstrap.daemonUrl as AutomergeUrl,
      // THE BOOTSTRAP NAMES THIS DOC, so an `unavailable` here waits for this vessel's own flush rather than reading as
      // a doc nobody wrote: a founding seeds it moments earlier in this same process.
      { tideline: "hearth-private", label: PLANE_LABELS.daemon, settled: () => repo.flush() });

  // The per-device daemon documents the vessel's fixed-title state names, each filed by its owner (answers whether any moved).
  const readDeviceDaemonDocs = (stateDoc: LarDoc | undefined): boolean => {
    const moved = deviceDocs.readState(stateDoc);
    for (const hat of hats.all()) {
      const id = deviceDocs.workingOf(hat.group), working = id === null ? null : `automerge:${id}`;
      if (working !== hat.docs.working) hats.dress(hat.group, { docs: { ...hat.docs, working } });
    }
    if (moved) { faceBasesKeeper?.refresh(); for (const k of siblingBasesKeepers.values()) k.refresh(); }
    return moved;
  };
  /** Reconcile `$LAR_ROOT/config/share.tid` into the vessel's fixed-title state: the file wins; with no file, the entries stand. */
  const reconcileShareConfig = async (state: DocHandle<LarDoc>): Promise<void> => {
    const path = join(larConfigHome(), SHARE_CONFIG_FILE);
    const file = existsSync(path) ? parseShareFile(readFileSync(path, "utf8")) : null;
    const held = Object.entries(state.doc()?.tiddlers ?? {}).map(([, r]) => shareEntryOf((plainRecordOrNull(r as never)?.tiddler ?? {}) as Record<string, unknown>)).filter((r): r is ShareEntry => r !== null);
    const { put, remove } = reconcileShareEntries(file, held);
    if (put.length + remove.length === 0) return;
    await landRecords(state, Object.fromEntries(put.map((entry) => { const { title: _t, ...fields } = shareEntryFields(entry); const title = shareEntryTitle(entry.slug); return [title, storedLarRecord(title, fields, "share-config")]; })), remove);
    console.log(`[share] the share config's file reconciled into the vessel state: ${put.length} entry(s) written, ${remove.length} removed`);
  };
  // THE LIT FACE'S BASES SIDECAR (`face-labels`): kept true off the face's own working slots while it stands.
  let faceBasesKeeper: { stop(): void; refresh(): void } | null = null;
  /** A face's working documents this vessel holds a ready copy of. */
  const heldWorkingDocs = (ids: readonly string[]): KeptDoc[] =>
    ids.map((id) => repo.handles[id as keyof typeof repo.handles]).filter((h): h is NonNullable<typeof h> => h !== undefined && h.isReady()) as never;
  /** A face's working documents the vessel holds no copy of while the rest door stands: their island answers their bases. */
  const islandWorkingDocs = (ids: readonly string[]): IslandKeptDoc[] => {
    const door = restDoorOf(repo as never);
    return door === null ? [] : ids.filter((id) => repo.handles[id as keyof typeof repo.handles] === undefined).map((id) => islandKeptDoc(door, id));
  };
  // ONE BASES KEEPER PER LIT SIBLING: each keeps its own face's sidecar off its own working slots (the lit set).
  const siblingBasesKeepers = new Map<string, { stop(): void; refresh(): void }>();
  stood.push({ what: "the face bases keepers", phase: "producers", down: () => {
    faceBasesKeeper?.stop();
    faceBasesKeeper = null;
    for (const keeper of siblingBasesKeepers.values()) keeper.stop();
    siblingBasesKeepers.clear();
  } });

  // THE FLOOR'S REGISTRY rests in the place's daemon document (`device-daemon-docs` `readFloor`): each entry files a floor
  // document under the floor's rest key and keeps it on this vessel, with no secret home standing.
  let floorWatched = false;
  const watchFloorRegistry = async (): Promise<void> => {
    if (floorWatched) return;
    const daemon = await readDaemonDoc();
    floorWatched = true;
    const refresh = () => {
      vesselOnly.refreshFloor(daemon.doc());
      if (deviceDocs.readFloor(daemon.doc())) { rebookWaiting(standingSaveSession(), "the daemon document named a floor document"); reverdictLater(); }
    };
    refresh();
    daemon.on("change", refresh);
  };
  // THE VESSEL'S FIXED-TITLE STATE (`vessel-state`): its secret home, opened through the vessel's custody each time it is
  // asked, so a locked custody refuses by name and an unlock answers the home at the next read. Its first open per document
  // watches it: the device documents its entries name file by their owners, and the vessel-only deny set reads them.
  let stateDocId: string | null = null;
  const readStateDoc = async (): Promise<DocHandle<LarDoc>> => {
    const handle = (await openVesselSecretHome(repo)).handle;
    if (stateDocId !== handle.documentId) {
      const refresh = () => {
        vesselOnly.refresh(handle.doc(), handle.url);
        if (readDeviceDaemonDocs(handle.doc())) { rebookWaiting(standingSaveSession(), "the vessel state named a device document"); reverdictLater(); }
      };
      refresh();
      handle.on("change", refresh);
      stateDocId = handle.documentId;
      mapMoved();
    }
    return handle;
  };
  // THE SEED FOLLOWS THE IMAGE (genesis-follows, `seed-follow`): before any mount reads an accept, the place adopts the seed its
  // image offers at each Nexus it accepted and at its home charter, once per seed per Nexus (the follow record rests beside each
  // accept in the daemon document), so the raise that stood the image serves its skins. A hand's move since stands; a shut floor
  // key asks again at the next mount.
  const followImageSeed = seedFollower({
    genesisDir: genesisDir ?? defaultGenesisDir(),
    nexuses: async () => floorPinsOf((await readDaemonDoc()).doc()).map((p) => p.nexus),
    ports: (aid) => nodeFloorPorts({ repo, sealHome, casDir: cidDir, floorKey: floorKeyRefusal, ...(aid !== undefined ? { aid } : {}) }),
  });
  // THE ENGINE THE BOOT SERVES (engine.follows.the-holder): the founding record's core, else the image seed's core where the floor the
  // daemon mounts names ITS engine and the runtime CAS holds bytes hashing to it (a household's followed engine, `servedEngineCore`).
  // `standPluginReader` settles it once per boot, ahead of every island.
  let engineServedMoved: (() => void) | null = null;
  const serving = nodeEngineServing({ genesisDir: genesisDir ?? defaultGenesisDir(), casDir: cidDir }, (served, recordCore, floorCid) => {
    console.log(`[engine] the floor ${floorCid?.slice(0, 12)}… names the image seed's engine ${computeEngineCid(served.core).slice(0, 12)}…: this boot serves its core ${served.core.slice(0, 12)}… (its bytes hash to it), past the founding record's ${recordCore.slice(0, 12)}…`);
    engineServedMoved?.();
  });
  // THE PLACE'S FLOOR, PER RECIPE (`floor-pin`): each mount reads its recipe's slug -> realm -> Nexus off the vessel's ledger
  // (the home charter where no realm names one) and that Nexus's accept off the daemon document. A herm accepts nothing, so its
  // mounts show the carried head its leyline carries, stamped carried-unaccepted (canon over the genesis engine and plugins).
  const floorPickOf = (slug: string): FloorNexusPick => {
    let ledger: LarDoc | undefined;
    try { ledger = workingLayerLedger?.doc(); } catch { ledger = undefined; }
    return recipeFloorNexusOf(ledger, slug, ownNexusAid());
  };
  const carriedFloorFor = (slug: string, islandDoc: () => LarDoc | null | undefined) => async (): Promise<CarriedFloor | null> => {
    const pick = floorPickOf(slug);
    const genesis = genesisFloorCidOf(islandDoc());
    if (!("nexus" in pick) || pick.nexus === null || genesis === null || !publicationHandle) return null;
    const board = publicationHandle;
    return carriedFloorOf({
      entries: async () => floorReleaseEntriesFromBoard(board.doc()), nexus: pick.nexus, genesisManifest: genesis,
      requiredBlobIds: floorRequiredBlobIds(islandDoc()?.blobs),
      fetchCas: async (cid) => floorBytes(cid),
      stage: async (blobs) => { holdStagedFloors(blobs.map((b) => ({ cid: b.cid, bytes: b.bytes })), heldHomes); },
    });
  };
  // ONE ATTEMPT PER BOOT (`claimStagedFloor`): this boot's identity, minted once per open and never a time. A staged floor at
  // the daemon's Nexus mounts only once this identity rests beside it; the daemon's par settles it (`settleStagedFloor`).
  const floorBoot = globalThis.crypto.randomUUID();
  // EVERY FLOOR MEMBER THIS LIFE STAGED stays out of the CAS sweep (floor-design §18 G3): islands open envelopes by CID, and an
  // overlay or an in-flight read may still name a member an older cut staged. The sweep's protect set takes these beside genesis.
  const sweepProtect = new Set<string>();
  // THE HOUSE SOURCE (floor-design §18 G4): a house whose canon source stands in a checkout founds and advances on its checkout
  // floor; every other house (a package install) on its accepted release or the baked floor, and ignores any checkout cache.
  const floorSource: "checkout" | "release" = canonSourceStandsInCheckout(daemonBagsDir()) ? "checkout" : "release";
  let checkoutFloorStanding: string | null = null;
  // THE HOUSE FLOOR (`house-floor`): the checkout floor this boot cuts and every re-cut after it (the hints', the local floor's), the
  // code each carries (the genesis floor's at the boot's cut; the local floor its Nexus stages once this boot claims that floor's
  // attempt, floor.mounts.what-it-stages), and the floor each cut stands on for the boot's par settlement. Every member stages in the
  // runtime CAS before the pointer moves (§18 G8): no island reads a floor whose bytes it cannot reach.
  const floorBytes = shelfOrHeld(cidDir, heldBytes, (cid) => { sweepProtect.add(cid); });
  const stageFloor = (members: readonly FloorMember[]): void => { holdStagedFloors(members, heldHomes); for (const m of members) sweepProtect.add(m.cid); };
  // CANON WAITS FOR ITS CODE (`house-source`): a checkout whose packages moved past what this house got built from cuts nothing here.
  const builtFrom = builtHouseSource(dirname(genesisDir ?? defaultGenesisDir()));
  let recutAsked: () => void = () => undefined;
  const checkoutGit = floorSource === "checkout" && builtFrom !== null ? checkoutMoves(dirname(resolvePath(daemonBagsDir())), () => recutAsked()) : null;
  if (checkoutGit) stood.push({ what: "the checkout's git seat", phase: "producers", down: async () => { checkoutGit.stop(); } });
  const heldToCode = builtFrom === null || checkoutGit === null ? {} : { ahead: () => sourceAheadOf(builtFrom, dirname(resolvePath(daemonBagsDir()))), moving: checkoutGit.moving };
  const house = houseFloor({
    cut: (code, known) => cutCheckoutFloor({ repoRoot: dirname(resolvePath(daemonBagsDir())), casDir: cidDir, ...code, ...heldToCode, ...(known ? { known } : {}), stage: stageFloor }),
    stands: (cut) => checkoutFloorStands(dirname(resolvePath(daemonBagsDir())), cut),
    restamp: (cut, code) => restampCheckoutFloor(cut, { casDir: cidDir, ...code, stage: stageFloor }),
    codeOf: (manifest) => floorCodeFieldsOf(floorBytes(manifest)),
  });
  // Whether the boot stood a house floor code at all: the hints' re-cut arms only where it did.
  let houseCodeStood = false;
  const cutCheckoutFloorAtBoot = async (islandDoc: LarDoc | undefined, runtimeCas: string): Promise<string | null> => {
    if (floorSource !== "checkout") return null;
    const genesis = genesisFloorCidOf(islandDoc);
    const code = genesis ? floorCodeFieldsOf(readCasBlobFromFs(genesis, runtimeCas)) : null;
    if (!code) {
      checkoutFloorStanding = `baked floor ${genesis ?? "unnamed"} stands: the genesis seed names no floor manifest the runtime CAS holds; the checkout floor cuts nothing`;
      console.warn(`[floor] ${checkoutFloorStanding}`);
      return null;
    }
    houseCodeStood = true;
    try {
      const cut = house.boot(code);
      checkoutFloorStanding = `verified checkout floor ${cut.manifestCid} stands`;
      console.log(`[floor] checkout floor ${cut.manifestCid.slice(0, 12)}… · ${Object.keys(cut.bodies).length} records · ${cut.written} member(s) written${cut.moved ? " · the pointer moved" : ""}`);
      return cut.manifestCid;
    } catch (error) {
      // A REFUSED RECUT KEEPS THE LAST VERIFIED CHECKOUT FLOOR (G4): the pointer's floor, read whole and staged; none, the baked floor.
      const why = error instanceof Error ? error.message : String(error);
      const last = await lastVerifiedCheckoutFloor(cidDir, stageFloor);
      if (last.cid !== null) house.standOn(last.cid);
      checkoutFloorStanding = last.cid !== null
        ? `last verified checkout floor ${last.cid} stands; checkout cut refused: ${why}`
        : `baked floor ${genesis ?? "unnamed"} stands; checkout cut refused: ${why}; ${last.reason}`;
      console.warn(`[floor] ${checkoutFloorStanding}`);
      return last.cid;
    }
  };
  /** The house floor carries the local floor a checkout house's mount claims (`VesselFloorArgs.houseCode`); a release house carries none. */
  const houseCode = async (manifest: string): Promise<void> => {
    if (floorSource !== "checkout") return;
    await house.carry(manifest);
    const cid = house.cid();
    if (cid !== null) checkoutFloorStanding = `verified checkout floor ${cid} stands`;
  };
  let daemonFloorReading: FloorBootMount | null = null;
  const pickedNexus = (pick: FloorNexusPick): string | null => "nexus" in pick ? pick.nexus : null;
  /** The house floor's entry publish (`publishHouseFloor`), seated once the verbs wire over the assembly; the checkout's re-cut calls it. */
  let houseFloorEntries: (() => Promise<FloorMountMove[]>) | null = null;
  const floorArgsFor = (slug: string, islandDoc: () => LarDoc | null | undefined): VesselFloorArgs => {
    const pick = floorPickOf(slug);
    const attempted = pickedNexus(pick) !== null && pickedNexus(pick) === pickedNexus(floorPickOf("daemon"));
    return {
      daemon: () => readDaemonDoc().catch(() => null), islandDoc, pick, source: floorSource, house: () => house.cid(),
      ...(opts.askedHerm ? { carried: carriedFloorFor(slug, islandDoc) } : {}),
      ...(attempted ? { attempt: { boot: floorBoot, floorKey: floorKeyRefusal, flush: () => repo.flush() }, houseCode } : {}),
    };
  };

  const keel: VesselOrchestration<VesselIslandPool>["keel"] = {
    repo,
    catalogHandle,
    waitHandle: <T>(url: AutomergeUrl, bagId: string) => waitHandle<T>(repo, url, bagId),

    // Genesis island (required) + the social-plane bootstrap it carries.
    loadGenesis: async () => {
      // The oracle island is a LIVE CRDT under a DETERMINISTIC doc id — reload
      // it when persisted (operator writes intact), else MATERIALIZE it fresh from
      // the plain-data seed (seed.json). No Automerge-binary boot seed,
      // no merge-into-stale. The catalog registry's oracle pointer (written by assembleVessel)
      // serves as an advisory back-reference, not the identity mechanism.
      const islandHandle = await loadOrMaterializeFloor(repo, genesisDir);

      // The live lararium document mints at the FOUNDING, in the Kahu realm (`kahu-realm`); no genesis office
      // mints it and no catalog entry names it. The keel mounts what `systemCanon` names below.

      const coreBlobEntry = (islandHandle.doc()?.blobs ?? {})[ENGINE_CORE_ID];
      if (!coreBlobEntry) {
        throw new Error(`[openNodeVessel] missing TW5 core blob metadata (${ENGINE_CORE_ID}) in LarDoc; re-run build:genesis`);
      }
      const coreHash = coreBlobEntry.sha256;
      if (!coreHash) throw new Error(`[openNodeVessel] TW5 core blob missing sha256; re-run build:genesis`);
      // Both truths, one line: the founding record beside the seed (offered) on disk, ratchet by ratchet (D1). Reads only.
      console.log(foundingRecordLine(readFoundingRecordTruths({ record: islandHandle.doc()!, genesisDir })));
      let lastBlessing: string | null = null;
      const reportBlessing = async () => {
        // The engine the boot serves: the founding record's, until the daemon's floor settles a followed one.
        const engineCid = computeEngineCid(serving.coreHash(coreHash));
        let line: string | null;
        try { line = await engineBlessingLine(repo, catalogHandle.url, ownNexusAid(), engineCid); }
        catch (error) { line = `[engine-bless] running ${engineCid}; lineage unread here (${error instanceof Error ? error.message : String(error)})`; }
        if (line && line !== lastBlessing) { lastBlessing = line; console.log(line); }
      };
      await reportBlessing();
      engineServedMoved = () => { void reportBlessing().catch(() => {}); };
      // The floor may boot locked. Re-read after a face opens, without holding that open or the boot on the report.
      const stopBlessingWatch = watchCustodyOpened(() => { void reportBlessing().catch(() => {}); });
      stood.push({ what: "the engine blessing watch", down: () => { stopBlessingWatch(); } });

      const runtimeCas = cidDir;
      // THE STAND'S CENSUS (held-git.ts): the founding record keeps serving the engine, plugins and index envelopes it names after
      // the image ships a newer seed, so genesis/cas may carry none of them, and the cache drops whole. Each named member
      // resolves from the holding realm's git, the cache or the shipped genesis; one found outside git writes in under
      // `refs/held/founding/<set>`, one the cache lacks lays back into it, and a cid no home holds refuses the stand by class
      // and cid, before any island asks for it.
      const census = (readings: readonly HoldReading[], what: string): void => {
        const ingested = readings.reduce((n, r) => n + r.ingested.length, 0), laid = readings.reduce((n, r) => n + r.laid.length, 0);
        const rested = new Set(readings.flatMap((r) => r.rested)).size;
        if (ingested + laid > 0) console.log(`[openNodeVessel] held: ${ingested} ${what} member(s) came to rest in git · ${laid} laid back into the cache · ${rested} rest in the checkout's git, uncopied`);
        const refusal = heldCensusRefusal(readings, heldHomes);
        if (refusal !== null) throw new Error(refusal);
      };
      const founding = genesisCasCidsFromFloor(islandHandle.doc()!);
      const foundingSet = foundingKey(founding);
      census([holdNamed("founding", foundingSet, founding, heldHomes)], "founding");
      // RELEASE FOLLOWS THE PIN: the founding record names one set, so every other founding set's ref (an older founding's,
      // whose record this realm outlived) leaves here, once the census stood this one whole.
      const foundingReleased = releaseHeld(heldHomes.realmRoot, "founding", [foundingSet]);
      if (foundingReleased.length > 0) console.log(`[openNodeVessel] held: ${foundingReleased.length} founding set(s) no founding record names left git's refs`);
      // THE HOUSE'S OWN FLOOR (floor-design §3, §14 Q4): a house whose canon source stands in a checkout cuts that checkout's
      // public house canon into the runtime CAS at each boot, over the genesis floor's engine and plugins, and stages the
      // members a mount reads whole in the runtime CAS. A cut the checkout refuses keeps the genesis floor and names why.
      await cutCheckoutFloorAtBoot(islandHandle.doc(), runtimeCas);
      // EVERY FLOOR THE FLOOR DOCUMENT HOLDS joins the census once the boot's cut stands: the genesis floor, each recipe's mount
      // entry and the house pointer, each with its whole closure under `refs/held/floor/<manifest>`. The accepts the daemon
      // document holds count at the boot's floor collect (`collectFloors`), where that document reads.
      const heldFloors = new Set([...floorsHeldOf(islandHandle.doc(), undefined), genesisFloorCidOf(islandHandle.doc()), house.cid()].filter((c): c is string => c !== null));
      census([...heldFloors].map((m) => holdNamed("floor", m, [m], heldHomes)), "floor");
      // THE CENSUS LAYS THE CACHE; NO EAGER MIRROR (lar:///iris.genesis.rests-in-git): the walks above laid every founding member
      // and every held floor's closure the cache lacked, read from git, the checkout or the shipped genesis. Only the image seed's
      // own members the founding record never named (a newer image's core and skins the seed-follow and engine-serving read by
      // CID off the runtime CAS) still lay here, from genesis/cas, so a house on its founding seed copies nothing at this step.
      const manifest = readGenesisCasManifest(genesisDir);
      if (manifest) {
        const casWritten = mirrorGenesisCasFs(manifest, genesisCasDir(genesisDir), runtimeCas);
        if (casWritten > 0) console.log(`[openNodeVessel] fs CAS: laid ${casWritten} image-seed blob(s) by CID from genesis/cas the census never reached`);
      }

      // Bootstrap URLs: the vessel's own social bootstrap answers for the place and every face. The
      // oracle answers for none of them.
      // BOTH parses are guarded, and a tear reads {} — the same answer every other reader of this file
      // gives (the hearth-dial pin, the bulb, the init packer). A bootstrap whose outer JSON is valid while
      // its packed `text` is truncated, absent or not a string reads as none here, as the pin reader three
      // hundred lines earlier answers `null` on that exact file. Two readers of one file must not disagree
      // about whether it is fatal.
      const bootstrapTiddlers: Record<string, { text?: string }> = readBootTiddlers(bootstrapPath) ?? {};   // torn reads as none
      faceBootTiddlers = bootstrapTiddlers;
      const daemonUrl = bootDaemonUrl(bootstrapTiddlers);
      // The mounted face decides which plane mounts; the Binding Gate below resolves the same face. The
      // family, the pin and every face plane read off the bootstrap alone.
      // THE PLANES FOLLOW THE FACE CUSTODY SELECTED (the worn mount, else the founding handle's own anchors), never a bootstrap pin a
      // sibling's landing left naming another face: selection and mount resolution agree on one face.
      const planes = bootFacePlanes(bootstrapTiddlers, wornGroup());
      const { personaPlanes } = planes;
      // ── THE PLACE STANDS ALONE; THE FACE RIDES OPTIONAL ────────────────────────────────────────
      // Only the daemon doc reads required — a founding stands a PLACE first (`lares found`) and a FACE
      // later (`lares persona new 0`), so a vessel that carries and serves while holding no persona names
      // none of the social planes here. Absence reads as the WAKING FLOOR.
      if (!daemonUrl) {
        throw new Error(`[lararium] this vessel names no daemon doc — the place never finished founding. Run \`lares found\`.`);
      }
      // A TORN face refuses outright, mirroring `bootDaemonKeyhive`: some pins standing and others absent
      // names a half-finished founding, and guessing which half to trust is the confused-deputy error.
      bootstrap = { daemonUrl, personaPlanes, ...facePlanesWhole(planes) };
      return { islandHandle, coreHash, bootstrap };
    },

    tempStore: () => new MemoryTiddlerStore(),

    // L1/L2 — the child_process load-probe + quarantine, closing over this vessel's
    // storageDir. Each social-plane doc materializes in a disposable process before the
    // live repo touches it; a condemned doc gets MOVED aside (never deleted) and its plane
    // mounts read-only, so a torn doc downgrades the vessel to degraded instead of aborting
    // the whole boot. L3 — clean-tail recovery, tried AHEAD of quarantine: salvage the doc's
    // verified clean record-prefix and drop only the torn tail, so a torn-tail doc promotes to a
    // writable mount (a suffix of edits lost) instead of downgrading the vessel to degraded.
    // THE DOCUMENT IN FLIGHT AT AN ENGINE FALL runs this same probe (`fallAwareProbeDoors`): a torn one takes this same path,
    // and a clean one stands held in the pending branch, read-only, its bytes in place.
    // A SEALED PLANE'S KEYED LOAD names the refusal it ended on: only integrity evidence quarantines it (`isIntegrityRefusal`).
    sealedRefusalOf: (documentId: string) => sealedRest.store.refusalOf(documentId),
    ...((): ProbeDoors => {
      const doors = fallAwareProbeDoors(readEngineFalls(storageDir), {
        probe: makeChildProcessDocLoadProbe(storageDir),
        recoverCleanTail: (verdict) => recoverCleanTail(storageDir, verdict),
        quarantineDoc: (verdict, bagId) => {
          const moved = quarantineDoc(storageDir, verdict, { bagId });
          console.warn(quarantineMoveLine(verdict, moved));
        },
      });
      return {
        ...doors,
        recoverCleanTail: async (verdict) => {
          const promoted = await doors.recoverCleanTail(verdict);
          if (promoted?.status === "ok" || promoted?.status === "sealed") {
            console.warn(
              `[lararium] PROMOTED plane — clean-tail recovered ${verdict.documentId} (${verdict.reason ?? "?"})` +
              ` → ${promoted.reason ?? "recovered"}; the torn tail sits in quarantine-torn-tail-*`,
            );
          }
          return promoted;
        },
      };
    })(),

    // THE KAHU REALM'S LIVE CANON: the documents the cabal's registrations name, held only where the board carries a
    // counted admission for this vessel's group. A vessel outside the cabal names none and reads the floor.
    systemCanon: async () => {
      // Core assembly asks before the daemon mount loads. The sealed custody
      // selection already names the face; open that atom before any face board read.
      const named = hats.worn();
      if (named && !named.atom) {
        const seed = await loadFaceAtomOfGroup(named.group);
        if (!seed) throw new Error("face-not-named: system canon needs the selected face atom");
        const atom = faceAtomKeyFromSeed(seed, named.group);
        hats.dress(named.group, { atom });
        classDeviceLedgers(vesselPrivate, [atom.key]);
      }
      kahuCanon = await standKahuCanon({
        repo, sealHome, vesselKey: wornAtomKey(),
        personaGroupId: wornGroup(),   // sealed custody names the face; the composition tears down whole if its proof later refuses
      });
      // THE PROTECTED IDS, then THE LIVE STANDING the guard reads: each flip re-counts and re-asks the cached share verdicts.
      const standing = !kahuProtected;
      if (!kahuProtected) {
        const holder = kahuProtectedHolder({ sealHome, canon: () => kahuCanon, onChange: () => reverdict() });
        kahuProtected = holder;
        stood.push({ what: "the protected canon ids", down: () => holder.close() });
      }
      await recountKahuProtected();
      // The holder stood: a verdict cached while it had not (every wire ask withheld) reads again.
      if (standing) reverdict();
      if (!kahuStandings.primary) await watchWornKahu();
      await standCarriedKahuStandings();
      return kahuCanon;
    },

    // Corpus capability piece — one top-level bag per catalog corpus entry (shared loader).
    loadCorpora: (composite) => loadCatalogCorpora({
      repo, catalogHandle,
      mintLocalHandle: (docUrl, bagId) => waitHandle<LarDoc>(repo, docUrl as AutomergeUrl, bagId),
      source: "lararium-seed",
    }, composite),

    ...(onPhase ? { onPhase } : {}),
  };

  // Active-wiki slot — slug from the daemon-doc marker (post-genesis).
  const wikiSlot = async (assembly: VesselCoreAssembly): Promise<VesselWikiSlot> => {
    // EVERY BOOT STANDS ON THE BOOT'S OWN ASK (the floor's wiki); no vessel-scope pointer names a wiki before any face lights. A
    // lit face's home preference selects its wiki at light (`afterLive`), read from that face's own daemon wiki.
    const sel = { slug: wikiId, source: "boot-arg" as const };
    // A COMPOSITION THAT WEARS NO FACE BOOTS NO USER WIKI (the sealing scope): before a face lights (a floor, or a place
    // that founded none), a wiki whose canon bag rests on a face's half reads sealed to a face no session wears, so its
    // documents neither load nor rest. The floor STANDS all the same (every boot rests at the floor; its unlock door must
    // answer): it refuses THAT wiki by name, before any island mounts it, stands on its floor wiki, and names the one
    // that waits; the unlock's composition mounts it.
    wikiAwaitsFace = facelessWikiWaits({ wikiId: sel.slug, source: sel.source, wikiBagId: recipeHostFacets(slugFromUri(sel.slug)).wikiBagId,
      faceWorn: hats.worn() !== null, catalog: (assembly.catalogHandle.doc() as LarDoc | undefined)?.tiddlers });
    if (wikiAwaitsFace) console.log(`[lararium] ${wikiAwaitsFace.message}`);
    const slug = wikiAwaitsFace ? FLOOR_WIKI : sel.slug;
    activeWikiSource = wikiAwaitsFace ? "floor" : sel.source;
    slotActiveWikiId = slug;
    // The draft DOC is no facet of the slug — the daemon's slot-doc resolver names it at mount.
    const facets = recipeHostFacets(slugFromUri(slug));
    return {
      activeWikiId: slug,
      wikiSlug:     facets.wikiSlug,
      wikiKey:      facets.wikiKey,
      wikiBagId:    facets.wikiBagId,
      draftBagId:   facets.draftBagId,
      workingBagId: facets.workingBagId,
    };
  };

  // Daemon VM — sovereign daemon island + the operator's authn/z home. `slot` ABSENT (herm) →
  // registerBags omits the user-wiki bags (the decouple); the daemon's OWN bag still mounts.
  /** THE PLUGIN READER STANDS BEFORE ANY ISLAND: the publication board opens, and the engine this boot serves settles under the
   *  daemon's floor (`engine-serving`), so the herm, which wakes first, boots the same core every later island does. */
  const standPluginReader = async (assembly: VesselCoreAssembly): Promise<void> => {
    const board = publicationHandle ??= await bootWait("publication-board", "the publication board's document", materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey), "board:publication"));
    const floorOf = (slug: string) => followImageSeed().then(() => vesselMountFloorCid(floorArgsFor(slug, () => assembly.islandHandle.doc())));
    await serving.settle(assembly.coreHash, await floorOf(DAEMON_WIKI_SLUG));
    recipePlugins = async (recipe) => {
      const floorCid = await floorOf(recipe.wikiSlug);
      const daemon = recipe.wikiSlug === DAEMON_WIKI_SLUG;
      return resolveNodeIslandPluginCids({
        floorCid,
        islandBlobs: serving.blobs(assembly.islandHandle.doc()?.blobs),
        recipe,
        ...(daemon ? { onFloorReading: (reading) => { daemonFloorReading = reading; } } : {}),
        onFloorFallback: logFloorFallback,
        // Read fresh at each ask, so an offering announced later resolves without a vessel restart.
        lookup: nodeOfferingLookup(board.doc()),
        readBytes: floorBytes,
        promoted: promotedFor,
        onPromotedVoided: (wiki, digests) => console.warn(`[promote] ${wiki}: promoted digest(s) ${digests.join(", ")} failed the local byte check and were dropped from the plugin union`),
      });
    };
  };

  /** DRESS THE WORN HAT over the standing composition: its papers, its proof, its dial, its sessions, its light watch, the island's
   *  reading of it and its sibling channel. `first` also stands what the vessel owns and every later hat finds standing. */
  const openHat = async ({ assembly, slot, first }: { assembly: VesselCoreAssembly; slot?: VesselWikiSlot; first: boolean }): Promise<void> => {
    // At the FLOOR no key is held, custody refuses `CustodyLocked`, and the vessel boots faceless (no pin rests in the clear).
    // A COMPOSITION THAT HOLDS NO SOVEREIGN READERS STANDS AT THE FLOOR, whatever key custody holds: it reads no face's anchors (a
    // face left open beside a locked worn face, or a join still pending, names no mount here).
    let atFloor = sovereign === null;
    const orFloor = async <T,>(read: () => Promise<T | null>): Promise<T | null> => {
      try { return await read(); } catch (e) { if (e instanceof CustodyLocked) { atFloor = true; return null; } throw e; }
    };
    if (faceMountLocked) atFloor = true;
    // THE HAT THIS OPENING DRESSES: everything below belongs to it, so each closure here keeps this group and never the pointer.
    const bootMount = atFloor ? null : hats.worn()?.mount ?? null;
    // Custody selects the mounted face; the daemon document pins none.
    const personaGroupId = bootMount?.personaGroupId ?? undefined;
    const meshCabalDocIdHex = bootMount?.meshCabalDocIdHex ?? undefined;
    // The cabal rides with the FACE — its members read as PersonaGroups, so a faceless place names none.
    // ── THE FACE, IF ONE STANDS ────────────────────────────────────────────────────────────────
    // The signer pin + edge carry the Binding Gate's authority. Their ABSENCE names a place at the
    // WAKING FLOOR rather than a fault: a vessel founded by `lares found` and never lit by
    // `lares persona new 0` holds no persona, by design — canon has it boot permissionlessly on its
    // own key (identity-classes#herm-establishment).
    //
    // THE GATE STILL NEVER SOFTENS. Downstream, `bootDaemonKeyhive` runs the Binding Gate in FULL or
    // grants no persona caps at all, and refuses a TORN face outright. So absence buys fewer caps, never
    // a skipped check — the confused-deputy / PCD cure survives the floor intact.
    const signerDid = bootMount?.signerDid ?? undefined;
    const faceAnchor = personaGroupId ? await orFloor(() => loadFaceAnchorOfGroup(personaGroupId)) : null;
    if (personaGroupId && !faceAnchor && !atFloor) throw new Error("[openNodeVessel] Face anchor: anchor-missing; re-found the face");
    // The worn handle selects the atom seed in local custody for this face's live signer and Keyhive Individual.
    // The mount entry presents the lit face's signed edge; `bootDaemonKeyhive` runs the Binding Gate on it in full, or grants no
    // persona caps at all.
    const deviceEdge: DeviceDelegationTiddler | undefined = bootMount?.deviceEdge;
    const mountedFace = bootMount?.handleIndex ?? 0;
    const atomSeed = sovereign && deviceEdge && personaGroupId ? await loadFaceAtomOfGroup(personaGroupId) : null;
    if (sovereign && deviceEdge && !atomSeed) throw new Error("this face holds no atom; re-found or re-admit it");
    const hatAtom: FaceAtomKey | null = atomSeed && personaGroupId ? faceAtomKeyFromSeed(atomSeed, personaGroupId) : null;
    if (!first && hats.worn() !== null && hatAtom === null) throw new Error("face-not-open: this face's key does not open here; light it, then wear it");
    const dress = (fields: HatDress): void => { if (personaGroupId) hats.dress(personaGroupId, fields); };
    const dressDocs = (fields: Partial<HatDocs>): void => {
      const hat = personaGroupId ? hats.of(personaGroupId) : null;
      if (hat) hats.dress(hat.group, { docs: { ...hat.docs, ...fields } });
    };
    // THE ANCHOR THIS HAT STANDS ON: every later raise (the verified act head, a verified lease) starts from the latest one this vessel
    // kept, so a second write never builds from the copy read before the first and erases the first's pin.
    dress({ atom: hatAtom, anchor: faceAnchor });
    const anchorNow = (): FaceAnchor | null => (personaGroupId ? hats.of(personaGroupId)?.anchor ?? null : null);
    // THE WORKING SLOT'S TWO READINGS, from main-thread custody: the mounted face's address secret (minted at its
    // founding; a face standing without one re-founds, and its working slot refuses by name) and the floor's own anchor, a
    // node's place KEL prefix, by which a faceless floor keys its working documents.
    const addressSecretBytes = atomSeed && personaGroupId ? await readFaceAddressSecret(personaGroupId) : null;
    const faceAddressSecret = addressSecretBytes ? Buffer.from(addressSecretBytes).toString("hex") : null;
    addressSecretBytes?.fill(0);
    // THE SECRET HOME OPENS WITH THE FACE'S CUSTODY (placement over patterns): its address rests in this vessel's custody,
    // so it opens only once the key that holds the atom opened; it maps on this Repo's rest before a byte of it moves, and
    // the daemon island reaches it by its own sync, never through a recipe. A vessel whose custody names none boots with
    // every Keyhive secret write refusing `secret-home-unavailable`, by name.
    let secretHome: SecretHome | null = null;
    if (atomSeed) {
      try { secretHome = await openVesselSecretHome(repo); }
      catch (e) { if (!(e instanceof SecretHomeUnavailable)) throw e; console.warn(`[secret-home] ${e.message}`); }
    }
    // THE FACE'S OWN CATALOG (sealed-store#/owed, U1 · T2): the address the face's secret derives, sealed under the face
    // with the daemon wiki's slots (`wornFaceWikiBags` names `FACE_CATALOG_BAG_ID`), laid over the floor's catalog. It
    // rests sealed, so it hydrates only through the daemon island's holder: the boot reads the floor alone, EXPECTS the
    // face once it proves (the map names the document sealed, and every face entry this boot writes waits in the view's
    // memory, never on the floor), stands the island and its holder, then opens the face's catalog, binds it (the held
    // entries land in it), lifts the floor's face entries into it and re-asks the island's registration with the bags it names.
    // A herm and a locked floor stand none.
    let faceCatalogExpected: string | null = null;
    const expectFaceCatalog = (secretHex: string): void => {
      const view = catalogViewOf(assembly.catalogHandle);
      if (!view || view.faceHandle()) return;
      const secret = Buffer.from(secretHex, "hex");
      try { faceCatalogExpected = faceCatalogDocUrl(secret); } finally { secret.fill(0); }
      faceCatalogDocId = documentIdOfUrl(faceCatalogExpected);
      vesselPrivate.add(faceCatalogExpected);
      mapMoved();
      view.expectFace();
    };
    const standFaceCatalog = async (secretHex: string): Promise<void> => {
      const view = catalogViewOf(assembly.catalogHandle);
      if (!view || view.faceHandle() || !faceCatalogExpected) return;
      const secret = Buffer.from(secretHex, "hex");
      let face: DocHandle<LarDoc>;
      // THE OPEN NAMES ITS WAIT: the sealed catalog hydrates only once the daemon island's holder stands and holds the face's key.
      try {
        face = await bootWait("face-catalog", "the face's sealed catalog, which hydrates through the daemon island's holder once its keyhive stands",
          openFaceCatalog(repo, faceCatalogExpected, secret), (opened) => `${Object.keys(opened.doc()?.tiddlers ?? {}).length} entry(s)`);
      } finally { secret.fill(0); }
      view.bindFace(face);
      // THE FLOOR LETS GO ONLY OF WHAT RESTS SEALED: the face's change flushes through the sealed rest first, and a seal
      // that waits in memory (refused, unbooked) leaves the floor's entries standing for the next lift.
      const faceId = face.documentId;
      const restsSealed = async (): Promise<boolean> => {
        await repo.flush([faceId]);
        await sealedRest.store.flush();
        return sealedRest.store.waiting(faceId) === 0;
      };
      const moved = await liftFaceCatalogEntries(view.floorHandle, face, { restsSealed });
      if (moved.length) console.log(`[catalog] ${moved.length} face entry(s) left the floor for the face's own catalog`);
      else if (Object.keys(view.floorHandle.doc()?.tiddlers ?? {}).some((title) => catalogEntryHalf(title, ownEntry(view.floorHandle.doc()?.tiddlers, title) as never) === "face")) {
        console.log("[catalog] the face's own catalog holds its entries in memory until its seal rests; the floor keeps them for the next lift");
      }
      const unstand = standLitFaceCatalog(assembly.catalogHandle.url, face.url);
      standForHat({ what: "the face's catalog", down: () => { unstand(); view.bindFace(null); } });
      console.log(`[catalog] the face's own catalog stands: ${face.url}`);
    };
    const placeAid = await loadPlaceAid().catch(() => null);
    if (hatAtom && deviceEdge && hatAtom.key !== deviceEdge.deviceVerifyingKey) throw new Error("this face's atom differs from its device edge");
    // THE EDGE LEDGER STAYS ON THIS DEVICE (road `T33`): its roll marks, frontier pins and `seen` entries answer for this
    // device's own key acts, and its id derives from the atom key the fleet board shows in the clear. It classes
    // `vessel-private` under the `device` owner, which no relation opens, from the device edge (readable at the floor).
    classDeviceLedgers(vesselPrivate, [deviceEdge?.deviceVerifyingKey, hatAtom?.key]);
    // THE DYAD DOOR's fold (kapae#/reach): the ring folds the fleet this edge names BEFORE the island boots, so the
    // island's first ask through the floor's `dyad` reads a landed fold.
    if (deviceEdge) dress({ edge: deviceEdge });
    if (hatAtom) await shadowRing.refold();
    // ── THE RELATIONSHIPS THIS VESSEL HOLDS — read live at boot (dyad read path) ──────────────
    // `vesselDyads` reads the ceremony-minted slots, the ONLY source — a bare delegation edge
    // presents no dyad. The read only observes: it carries no caps.
    // THE DYADS REST IN THE SECRET HOME (placement over patterns), never in the daemon document.
    const dyads = vesselDyads(secretHome?.handle.doc());
    if (dyads.length > 0) {
      const bound = dyads.filter((d) => d.binding !== null).length;
      // THE DYAD SCOPE READS HERE (gap 4): a binding counts as this hearth's only where it verifies under the fleet
      // root the worn edge names AND roots on the hearth that edge binds (its seed charter's AID).
      const atHearth = deviceEdge?.personaRootDid && deviceEdge.hearthTrueName
        ? (await verifiedFleetOfGroup(dyads, deviceEdge.personaRootDid as LarDid, new Set(), deviceEdge.hearthTrueName)).length
        : 0;
      console.log(`[dyad] this vessel holds ${dyads.length} relationship(s), ${bound} bound, ${atHearth} verified at this hearth.`);
    }
    // THE PERSONA-KEL PIN — the continuity anchor the Binding Gate walks. Read the pinned identifier PREFIX
    // from the daemon bag (the pin's root of trust), then read its seq-sorted key-event-log from the per-Nexus KEL
    // board — this node's OWN gate key IS its Nexus key. The read runs against the LOCAL replica "as of last
    // sync" (no-global-now); FAIL-CLOSED — a missing prefix OR a chain the local replica does not carry HALTS
    // the boot (never a global lookup, never a fall-through to the raw signer pin).
    // PINNED-BUT-UNWALKABLE ≠ UNPINNED, and the difference decides between a floor and a fault. A vessel
    // that pins NO identifier holds no face and stands at the floor. A vessel that pins one whose chain its
    // local replica cannot reach has a face it cannot prove — the boot refuses
    // (never a global lookup; a not-yet-synced replica denies).
    const personaKelPrefix = bootMount?.personaKelPrefix ?? undefined;
    let personaKelChain: ReturnType<ReturnType<typeof makePersonaKelRingHolder>["chainForPrefix"]> = null;
    // THE PLANES A BOOT MAY REGISTER: only a plane a face proof vouched for (`provenPlanes`, declared with the boot's state above).
    let wornFaceProved = false;
    let wornFaceProjection: Parameters<typeof provenPlaneUrls>[0] | null = null;
    if (personaKelPrefix) {
      // ── THE CLIMB'S CARRY — run BEFORE the gate walks ────────────────────────────────────────
      // A founding seats this inception on the board keyed by the island resolved AT THAT MOMENT, which
      // for an unconnected hearth is its OWN key. Seating a charter later re-keys the board, and this
      // gate REFUSES rather than degrades — so the walk `found` → use → `nexus rite quorum` →
      // restart left a vessel that never booted again, its only remedy a re-found. The carry moves the
      // pinned chain onto the island this boot resolved, reading only the islands BELOW it
      // (`nexusIslandsBelow` is empty at the bottom and empty when torn, so nothing ever descends).
      // Idempotent: a destination that already carries it writes nothing, which is every later boot.
      // The gate is untouched — the events land verbatim and the holder verifies them as it always did.
      await carryPersonaKelUpTheGradient({
        repo, nexusPubkey, prefix: personaKelPrefix,
        priorIslands: nexusIslandsBelow(nexusStandsAt),
      });
      const kelHolder = makePersonaKelRingHolder({ repo, nexusPubkey });
      kelHolders.push(kelHolder);
      await kelHolder.ready;
      personaKelChain = kelHolder.chainForPrefix(personaKelPrefix);
      if (!personaKelChain || personaKelChain.length === 0) {
        throw new Error(`[lararium] persona-KEL chain for the pinned identifier ${personaKelPrefix.slice(0, 20)}… absent from the local board replica — the Binding Gate cannot reach a head (fail-closed).`);
      }
      if (faceAnchor && hatAtom && personaGroupId) {
        // A FACED BOOT PROVES ITS FACE: a bootstrap that omits the persona plane cannot skip the proof, it refuses by name.
        if (!bootstrap.personaUrl) throw new Error("[lararium] Face proof: plane persona; the bootstrap names no persona plane for a face with a sealed anchor; re-found or re-admit the face");
        const records = await readFacePersonaRecords(repo, {
          // The carried admit acts rest in the secret home until the plane syncs, never in the daemon document.
          personaUrl: bootstrap.personaUrl, group: personaGroupId, extraDocs: [secretHome?.handle.doc()], heldOnly: true,
        });
        const proof = proveFaceFromLog({ records, chain: personaKelChain, group: personaGroupId,
          anchor: faceAnchor, deviceKey: hatAtom.key, ...(deviceEdge ? { edge: deviceEdge } : {}),
          // The face's SHARED documents: its persona plane, its circles and its identities, each named by a signed act. Sessions
          // stay per vessel (motion, never a decision that crosses devices), so no act names them.
          planes: { persona: bootstrap.personaUrl, identities: bootstrap.identitiesUrl, circles: bootstrap.circlesUrl, intents: bootstrap.intentsUrl } });
        if (!proof.ok) throw new Error(`[lararium] Face proof: ${proof.refusal.why}${"plane" in proof.refusal ? ` ${proof.refusal.plane}` : ""}; re-found or re-admit the face`);
        // THE BOOT ADOPTS, NEVER PINS: the face's founding act signed the kahua stage's pin, by whichever device founded the
        // face; every boot, the founding device's among them, reads that pin off the verified projection.
        wornFaceProved = true;
        wornFaceProjection = proof.projection;
        dress({ proof: { projection: proof.projection, relation: faceRelationOf(proof.projection), kel: { prefix: personaKelPrefix, chain: personaKelChain } } });
        provenPlanes.set(personaGroupId, bootstrap.personaUrl);
        // THE VERIFIED HEAD PINS THE ANCHOR'S LOG FRONTIER: a later boot that reads an older valid log names `frontier-falls`.
        const head = proof.projection.head;
        if (head) {
          const pinned = raiseFaceFrontier(faceAnchor, { actSeq: head.seq, actCid: head.cid });
          if (pinned !== faceAnchor) { await keepFaceAnchorOfGroup(pinned); dress({ anchor: pinned }); }
        }
        const kahua = adoptKahuaPlane(proof.projection, personaGroupId, kahuaCatalogEntry(assembly.catalogHandle.doc()));
        if (kahua.staleEntry) console.warn(`[lararium] kahua stage: the catalog entry names ${kahua.staleEntry}, a stale hint (the face pins ${"mount" in kahua ? kahua.mount : "none"}); the pin decides`);
        const kahuaUrl = adoptedKahuaUrl(kahua);
        dressDocs({ stage: kahuaUrl, board: adoptedPromoteUrl(adoptPromotePlane(proof.projection, personaGroupId)) });
        const promoteFace = liveKahuaFace({ group: personaGroupId, prefix: personaKelPrefix, bootChain: personaKelChain, anchor: faceAnchor, board: repo.find(personaKelBoardDocUrl(nexusPubkey)) });
        const devices = new Set(proof.projection.devices);
        const promoteHolder = hatAtom.key, promoteAtom = hatAtom;
        rebuildPromoteWiring = () => {
          const docs = hats.of(personaGroupId)?.docs;
          promoteWiringRef = docs?.board ? promoteWiring({
            repo, group: personaGroupId, boardUrl: docs.board, stageUrl: docs.stage,
            foldFace: () => { const f = promoteFace.read(); return { group: personaGroupId, grant: f ? f.grant : () => false }; },
            // THE BOARD READS UNDER THE CO-SIGN WITNESS: on a face of two devices, a lower stands only beside its spent co-sign; a fold
            // that cannot be read stands no lower, so the brake holds (seat-harness#/the-hand-store-slices).
            boardFace: async () => {
              const f = promoteFace.read();
              let ward = WARD_WITNESS_CLOSED;
              try { ward = cosignPortWitness(await loadNodeWardCosignPort(repo, catalogHandle.url, { group: personaGroupId })); } catch { /* the brake holds */ }
              return { group: personaGroupId, grant: f ? f.grant : () => false, device: (k) => devices.has(k), ward };
            },
            stores: nodePromoteStores(personaGroupId), cas: nodePromoteCas(heldHomes, promoteHolder, personaGroupId),
            // THE OWNER (road L23): this device's atom binds its ledger into each ward signature and signs the drops boot lands.
            atom: promoteAtom, epoch: () => readFace(personaKelChain ?? [], faceAnchor)?.lineage.at(-1)?.epoch ?? 0,
            wikiItems: promoteWikiItems({ repo, catalog: () => assembly.catalogHandle.doc(), place: async () => (await readDaemonDoc()).doc() }), restart: restartWikiIsland,
            onArrive: async () => { await pushPromoteSnapshot?.(); },
            onFault: (reason) => console.warn(`[promote] ${reason}`),
            onItemsFault: (wiki, error) => console.warn(`[promote] ${wiki}: stage enumeration rejected: ${error instanceof Error ? error.message : String(error)}`),
            onSwallowed: (wiki, error) => console.warn(`[promote] ${wiki}: boot failed, no promoted code: ${error instanceof Error ? error.message : String(error)}`),
            onPromoted: (wiki, digests) => (digests.length === 0 ? console.info : console.warn)(`[promote] ${wiki}: boots with ${digests.length} promoted: ${digests.map((d) => d.slice(0, 12)).join(",")}`),
            onRestartFailed: (wiki, error) => { console.warn(`[promote] restart of ${wiki} failed: ${error instanceof Error ? error.message : String(error)}`); void pushPromoteSnapshot?.().catch(console.warn); },
            onReport: (wiki, r) => { if (r.orphans.length || r.updateWaits.length || r.voided.length) console.warn(`[promote] ${wiki}: orphans=${r.orphans.join(",")} updateWaits=${r.updateWaits.join(",")} voided=${r.voided.map(v => v.digest).join(",")}`); },
          }) : null;
        };
        rebuildPromoteWiring();
        const atom = hatAtom;
        setupPromotePanel = async () => {
          const wiring = promoteWiringRef;
          const board = hats.of(personaGroupId)?.docs.board;
          if (!wiring || !board) return;
          const handle = await repo.find<LarDoc>(board as AutomergeUrl);
          const boardFace = { group: personaGroupId, grant: (key: string) => promoteFace.read()?.grant(key) ?? false, device: (key: string) => devices.has(key) };
          const boardDoor = promoteBoardDoor({ group: personaGroupId, face: boardFace, atom,
            epoch: () => readFace(personaKelChain ?? [], faceAnchor)?.lineage.at(-1)?.epoch ?? 0,
            // THE PANEL CARRIES NO WARD ROUTE. Its verbs ride the daemon document (a synced record), and a passphrase never rests
            // there; so the panel's root acts (a herm commit, a kāpae-lower) refuse by name and point at the terminal.
            // A summoned lower carries the CLI's one-use ward ticket; a panel click carries none and refuses by name toward the terminal.
            rootSigner: async (ward?: unknown) => {
              const held = takeSummonedWard(ward);
              if (!held) throw new WardNeedsFreshUnlock("the panel's kāpae-lower (the panel carries no ward route: run `lares kapae lower <digest>` at a terminal)");
              return wardRootSigner(mountedFace, held, "a kāpae-lower");
            },
            board: { records: async () => promoteBoardRecords(handle.doc(), personaGroupId), land: async act => { await landPromoteAct(handle, act); await repo.flush(); } },
            projection: () => proof.projection,
            // THE CO-SIGN GATE: a summoned lower reads the daemon mount's signed admission fold and its intent plane at the act and, where
            // the face holds two devices, waits on a second one's answer; a one-device face lowers even where its intents plane cannot
            // load, and a fold that cannot be read refuses by name (seat-harness#/the-hand-store-slices).
            cosign: () => loadNodeWardCosignPort(repo, catalogHandle.url, { group: personaGroupId }),
          });
          const who = { kind: "hand" as const, id: atom.key };
          const core = promotePanelApi({ who,
            wikis: async () => ["daemon", ...vmManager.inspect().filter(slot => slot.temperature === "wela" && slot.wikiId !== "daemon").map(slot => slot.wikiId)],
            promotionsFor: (wiki, ward) => promotions({ wiki, ...nodePromoteStores(personaGroupId), who,
              items: () => wiring.itemsOf(wiki), board: wiring.board, cas: nodePromoteCas(heldHomes, atom.key, personaGroupId),
              // The panel carries no ward route (its verbs ride the daemon document), so a bound commit refuses by name, toward the terminal.
              wardSigner: async () => {
                const held = takeSummonedWard(ward);
                if (!held) throw new WardNeedsFreshUnlock(`the panel's commit in ${wiki} (the panel carries no ward route: run \`lares trust commit <digest> lar://${wiki}/realm.offer.commits\` at a terminal)`);
                return wardRootSigner(mountedFace, held, `a commit in ${wiki}`);
              },
              face: { grant: (key: string) => promoteFace.read()?.grant(key) ?? false },
              // THE DROP FLOOR (road L23): a bound entry that leaves the ledger lands as a drop on the board, where no custody write reaches.
              landDrops: (tombstones) => boardDoor.drop(tombstones), owner: atom.key }), boardDoor,
          });
          const push = async (data: string) => { daemonVm.placeVerb({ verb: "promote-state", args: { data }, requestedBy: "promote", origin: "channel" }); };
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
        };
        // THIS DEVICE'S OWN ENTRY joins the face's shared documents the moment its replica holds them (a causal read, never a timer or the next boot).
        if (bootstrap.identitiesUrl && bootstrap.circlesUrl) {
          const joining = joinFaceDocumentsOnArrival(repo, { identities: bootstrap.identitiesUrl, circles: bootstrap.circlesUrl }, hatAtom.key);
          standForHat({ what: "the face documents join", down: () => joining.stop() });
        }
      }
    }
    // ── THE REST OF THE CLIMB — the boards the KEL carry leaves behind ───────────────────────────────
    // The ANTIGEN fails OPEN when it mints blank: "an empty antigen bans nobody" means a Kapae'd presenter
    // gets RE-ADMITTED. It federates (MANDATORY tier), so an island with other members heals it by sync,
    // bounded by sync latency, and never for the vessel that climbs onto an island where it stands first. So
    // it CARRIES: its entries ARE the record, the bytes move verbatim with their own signatures, and the
    // destination's own fold judges them exactly as the board below did. The crossroads board instead
    // RE-ANNOUNCES: its entries PROJECT the realm doc's n-of-n-signed registrations and carry no signature a
    // reader could re-check, so a copy would launder a stale, lapsed or foreign-realm entry.
    //
    // WHO and carriage stay where they stand, and `nexus-board-climb`'s header carries the reason for each: a
    // face DISCLOSED to strangers the operator never published to, and an allow that takes a fresh consent.
    // An edge shadow rides a realm's board or a fleet's board, never a Nexus key, so no climb moves one.
    //
    // UNCONDITIONAL, deliberately OUTSIDE the persona-KEL guard above: a faceless vessel holds an antigen
    // too. Climb-only and idempotent by the same construction as the KEL carry — every source comes from
    // `nexusIslandsBelow` (empty at the bottom, empty when torn), and every act writes only what the
    // destination LACKS, so this runs every boot with one effect.
    if (first) await climbNexusBoards({
      repo, nexusPubkey,
      priorIslands: nexusIslandsBelow(nexusStandsAt),
      realmId:      nexusAidOf(readNexusDoc(sealHome)),
    });
    // Name the per-Nexus crossroads document in the vessel catalog (isomorphic with the browser): the crossroads wiki's working layer. Both shores
    // compose the SAME `nexusIdentity` ruling — this one off its charter, a leaf off the anchor gate key it
    // passes back — so a node, its browser leaves and its Herm resolve the identical crossroads doc.
    if (first) await registerCrossroadsPointer(repo, assembly.catalogHandle, nexusPubkey);
    // ── THE REALM PLANE — the relation's shared CRDT, materialized on every member's boot ──────────────
    // The realm doc's id derives from the charter both stewards hold (its genesis epoch), so A and B compute
    // ONE address from the charter alone. A bag REGISTERS on it (`realm-bag`), and the daemon island's reach
    // (`lares get title=… bag=<x> meme=true`) walks this plane FIRST through the pointer this stand pins on the oracle plane.
    // The wire gate widens the self-slot shelf by the member-read lane and nothing else: a stranger draws
    // the same denial as any private plane. A vessel with no primary or carried charter stands no realm.
    if (!realmPlane && nexusMembership && selfSlotFedGate) {
      realmPlane = makeRealmPlane({
        repo,
        registry:         assembly.catalogHandle,
        announceHandle:   await materializeSharedLarDoc(repo, realmAnnounceDocUrl(nexusPubkey), "board:realm-announce"),
        membership:       nexusMembership,
        base:             selfSlotFedGate,
        // THE REALM LEG: the realm's own registration answers which documents cross — the ROOT MAP (empty: no
        // root edge is proven at this seat), the charter this vessel itself holds, and the hearth it dialed that
        // charter from. A peer the realm leg does not name falls to the membership consult (the LEAF MAP).
        charter:          makeRealmCharterConsult({ sealHome, peerContractNymMap, charterHearthPeers }),
        // THE LEASE: a registration's `expiry` reads against the realm's own pace in rolls (0 = cannot judge).
        pace:             () => (realmPaceCell.read() > 0 ? realmPaceCell.read() : null),
        // THE MEMBER SHADOW: a member set aside reads none of the realm's documents, by any lane.
        memberAside:      (realmId) => shadowRing.memberAside(realmId),
        // THE STEWARD GUARD: every signer passes it before it seals. It reads the key against this vessel's own
        // material and passes a per-Nexus face key alone (`realm-steward`).
        stewardGuard:     stewardGuard(),
        // THE HANDLE BOOK: a Handle steward's seal reads against the chain this vessel's own book holds for it.
        // A registration naming one of this vessel's private documents never counts here (lane `ralias`).
        sealReading:      { ...nodeHandleBookReading(), vesselPrivate: (id: string) => vesselPrivate.has(id) },
        // MANY REALMS. The planes stand each cabal realm this vessel's own ledger notes under the Nexus standing
        // here, read a peer's lineage standing in a realm off the edge shadow ring, and note a realm under that
        // Nexus the moment an act enters it. A cabal takes no key and no roster: the ledger holds this vessel's
        // own memory of where it acted, and under which Nexus.
        realms:           () => {
          return readVesselRealms(repo, wornAtom().key);
        },
        standsInRealm:    shadowRing.standsInRealm,
        noteRealm:        (realm, nexusAid) => {
          return noteVesselRealm(repo, wornAtom().key, realm, nexusAid);
        },
        // THE CARRIED CHARTERS: a hearth stands on its own seed charter, so another operator's Nexus it contracted
        // into reaches it as a carried charter, and that Nexus's realm stands as a plane of its own, under ITS AID.
        carried:          () => [...readCarriedCharters(sealHome).values()],
        // A LOCKED VESSEL READS NO CONTRACT: the roster of faces rests sealed, so a contract it cannot read stands no
        // realm yet; the custody's open re-reads the plane (below), never a timer.
        contracted:       (aid) => contractedInto(sealHome, aid).catch((e: unknown) => { if (e instanceof CustodyLocked) return false; throw e; }),
        // EACH PLANE'S LANES SCOPE TO ITS OWN NEXUS: the Nexus lane to a leaf that Nexus admitted, the return lane
        // to the hearth this vessel dialed (its pin's charter scope; none on a self-founded vessel).
        leafAidOf:        (peerId) => nexusMembershipHolder?.leafAidOf(peerId) ?? null,
        // THE HEARTH THE DIAL SEATED (Sol's transport read, BLOCKER 1): the Nexus of the pin the standing dial actually seated,
        // never the bootstrap's scope; none while no dialed peer stands.
        dialedHearth:     () => dialSeatMaps.dialedHearth ?? { pinned: false, aid: null },
        // THE REFOLD REVERDICT. The fold decides which documents the realm leg opens, and it moves on a change
        // ANOTHER member writes — a co-signature completing a proposal re-seats a registration this vessel
        // itself un-seated when the proposal replaced it. The Repo caches its verdict per (doc, peer), so the
        // fold and the cache must move together or the registered book stays DENIED to the hand that keeps it.
        onRefold:         reverdict,
        onLog:            (line) => console.log(`[realm] ${line}`),
      });
      selfSlotFedGate = realmPlane.gate;
      await realmPlane.refresh(readNexusDoc(sealHome));
      const stopRealmOnOpen = watchCustodyOpened(() => { void realmPlane?.refresh(readNexusDoc(sealHome)).catch((e: unknown) => console.warn(`[realm] the plane did not re-read when the custody opened: ${e instanceof Error ? e.message : String(e)}`)); });
      stood.push({ what: "the realm plane's custody open watch", down: () => { stopRealmOnOpen(); } });
    } else if (realmPlane) await realmPlane.refresh(readNexusDoc(sealHome));   // the realms this hat's ledger notes

    // ── The CLIENT dial-out fires here (config read above): present the ContactCard + the self device edge ──
    // AFTER THE BOARDS THIS VESSEL DERIVES FROM ITS OWN KEY STAND (crossroads · realm). A find that a connected
    // peer answers "unavailable" settles before the local materialize, and the island that later asks for that
    // board reads the settled verdict, never the doc — measured as a fatal `slot bags/crossroads unavailable —
    // the peer answered WITHOUT doc` on a cross-operator dial (a foreign hearth answers a stranger fast). The
    // dial follows the boards, so no peer can answer for a doc this vessel mints itself.
    // WHAT THE DIAL PRESENTS — one face per vessel per Nexus, and three shapes:
    //   · A LEAF ADMIT, for the Nexus POSITIVELY tied to the dialed gate key (`dialPresentation`: a bundle the
    //     hearth at that key wrote and this vessel took, or the hearth pin's charter island). The kept bundle
    //     presents, or the board's admit head when it descends from the kept admit; the dial carries its closed
    //     lineage and the leaf's proof over the gate's challenge — and NO root-signed edge. No tie → no admit.
    //   · THE FLEET EDGE. A self edge signed by a root this vessel does NOT hold is an ADMIT — a hearth's root
    //     licensed this device — and presents in the FLEET slot, where the peer's keyholder chains it to its
    //     pinned KEL and vouches `same-operator`. A fleet dial never looks for a leaf admit.
    //   · THE CONTACTCARD ALONE. A self-founded vessel (its self edge signed by a root it HOLDS, or no self edge)
    //     with no admit for the dialed Nexus presents its card and nothing else. Its own root-signed edge never
    //     rides any socket: the vessel key is one key across every Nexus, so a root edge to N would link the
    //     root to the leaf the same vessel presents (or will present) to N.
    // RE-PRESENTATION follows what this vessel holds, never a timer: a change on the dialed island's board, a
    // the after-roll hook, or an `admit-take` (which fires it) re-derives the presentation, and a moved
    // one re-dials through the adapter's own close-and-reconnect path.
    // THE DIAL STANDS FROM A CHOICE of url and pin (`chooseHearthDial`): at composition from what the bootstrap and the kept
    // bundles name, and LATER, when a bundle is taken into a RUNNING vessel (`afterRoll`, below), from what it names then.
    const mine = ++dialTurn;
    const dialLives = (): boolean => !dialStoodDown && mine === dialTurn;
    const standFaceDial = async (hd: HearthDialChoice, live: () => boolean = dialLives, ward?: WardCredential): Promise<void> => {
      const dialWard = ward ?? bootWard;
      try {
        // THE FACE DIAL. The dial presents the face's chain through `dialFaceGate` at the pin the pair index holds for the
        // hearth and Nexus it stands at; the pins and the presentation are composed just below, and the dial stands idle,
        // naming the missing piece, when either is absent.
        // The walker route is SHUT by name until a live grant reader opens it.
        // THE PINS. The full sovereign sync pin the admit carried rides the bootstrap beside the sync url, and each kept admit
        // bundle opens the pin its quorum signed. Each is filed in the ONE pair index under the name of the hearth that issued
        // it (the origin of ITS sync url: the admit carries no other true name for it), and the dial reads the index alone.
        // The dial's pin is the one `chooseHearthDial` chose with the url.
        const filed = fileHearthPins(gatePins, hd.filings);
        const dialPin = hd.pin;
        const dialNexus = dialPin?.nexus ?? null;
        if (filed > 0) console.log(`[nexus-join] ${filed} gate pin(s) filed (${[...new Set(hd.filings.map((f) => f.hearth))].join(", ")})`);
        // THE PRESENTATION. The face's chain and session, composed from the joined-face proof (or the founder's lazy
        // self-certificate) and the admit this vessel took for the pinned Nexus. Absent a session table, a pin or any piece
        // of the proof, the dial stands idle and the log names the piece.
        const dialSessions = opts.dialSessions ?? { table: new SessionTable(`dial-${globalThis.crypto.randomUUID()}`), binding: sessionBinding("socket"), profile: "face" };
        const composed = dialPin !== null
          ? await composeDialPresentation({ sealHome, pin: dialPin, personaGroup: personaGroupId, ...dialSessions, ...(dialWard ? { doors: { founder: { ward: dialWard } } } : {}) })
          : null;
        // THE WALKER ROUTE SHIPS SHUT BY NAME (the routes ruling, stable-founding-road: "Walker arms ... ship SHUT by name"; a closed
        // route grants no silent authority): a vessel that walks at a hearth with no admit-carried pin presents no walk at the sealed gate.
        if (walkingAt && dialPin === null) console.log("[walk] walker-route-shut — the walker route ships shut by name; this walk presents nothing at the hearth's gate");
        if (composed !== null && !("presentation" in composed)) console.log(`[nexus-join] no presentation: ${composed.refusal}${composed.detail ? ` (${composed.detail})` : ""}`);
        const dialPresentationNow = composed !== null && "presentation" in composed ? composed.presentation : null;
        const disposePresentation = ownDialPresentation(dialPresentationNow, dialSessions.table);
        if (!live()) { disposePresentation(); return; }
        dropDialPresentation?.();
        dropDialPresentation = disposePresentation;
        // THE ANCHOR FOLLOWS THE DIAL'S OWN PRESENTATION (session-contract#/the-hands): the session door proves faces at
        // this pin only once the vessel's own face composed there; a refusal leaves no pin, and the vessel's sessions
        // anchor at its own place.
        dialAnchor.composed(dialPin, dialPresentationNow);
        standDialSession(dialPresentationNow);
        // THE DIAL'S RELATION, read off this vessel's own records alone (road `P26`; controller fork ruling (b)): the pin's
        // source and the act that wrote it. A pin `fleet join land` wrote for the daemon mount seats a face view of that face; a
        // kept admit bundle's pin seats the contracted class and its standing; any other pin seats nothing beyond the shelf.
        // The daemon mount's SEALED landing record names the pin `fleet join land` wrote (controller revision ruling): a record
        // that cannot open (a locked face, a floor composition) names none, and the dial reads weakest.
        let landedPin: string | null = null;
        const dialing = wornGroup();
        if (dialing !== null) {
          try { landedPin = (await readFaceJoinRecord(dialing))?.hearthPin ?? null; }
          catch (err) { console.log(`[nexus-join] the worn face's landing record would not open (${err instanceof Error ? err.message : String(err)}): the dial seats no face view`); }
        }
        if (!live()) { disposePresentation(); return; }
        const dialRelation: DialRelation = dialRelationOf({
          source: hd.source, landedPin, pinDigest: dialPin ? admitGatePinDigest(dialPin) : null, pinNexus: dialPin?.nexus ?? null, wornGroup: dialing,
        });
        const dialUnseats = new Map<string, () => void>();
        nexusDial = maybeStartNexusClientDial({
          repo, syncUrl: hd.syncUrl, pins: gatePins, hearth: hearthNameOf(hd.syncUrl!), nexus: dialNexus,
          presentation: dialPresentationNow,
          ...(joinDocUrl ? { docUrl: joinDocUrl } : {}),
          onLog: (line) => console.log(`[nexus-join] ${line}`),
          // THE RETURN ON SOCKET A — a return re-folds the boards a partition staled.
          onReconnect: async () => { await afterRoll(); },
          // THE LEG'S SEAT: the dialed hearth reads the alias of the daemon mount at the Nexus this dial names.
          leg: (adapter) => seatDialLeg(wire, adapter, { face: dialing, nexus: dialNexus }),
          // THE ARRIVAL'S SEAT, before the adapter joins: the dialed peer's relation stands on its arrival on THIS adapter, so a
          // replacement arrival of its id elsewhere drops it (and an impostor of a live inbound id on this adapter drops that).
          beforeJoin: (adapter) => {
            adapter.on("peer-candidate", ({ peerId }: { peerId: string }) => {
              dialUnseats.set(peerId, peerArrivals(repo).mark(adapter, peerId, dialRelation, () => {
                unseatDialPeer(dialSeatMaps, peerId);
                charterHearthPeers.delete(peerId);
              }));
              seatDialPeer(dialSeatMaps, peerId, dialRelation);
              // The peer at the other end of this dial IS the hearth the charter came from — the realm's return lane.
              charterHearthPeers.add(peerId);
              console.log(`[realm] the charter's hearth stands at peer ${peerId} — the realm's registered books federate back to it`);
              console.log(`[nexus-join] the dialed hearth ${peerId.slice(0, 12)}… seats as ${dialRelation.kind}${dialRelation.kind === "same-face" ? " (the worn face's own hearth: its planes cross)" : ""}`);
            });
            adapter.on("peer-disconnected", ({ peerId }: { peerId: string }) => { dialUnseats.get(peerId)?.(); dialUnseats.delete(peerId); });
          },
        });
        // A re-presentation has nothing to move while no presentation stands; the hook stays so the boards' callers keep it.
        representIfMoved = () => Promise.resolve();
      } catch (e) {
        // A re-dial that failed keeps no pin it held going in: the vessel stands at its place anchor.
        dialAnchor.clear(); dialSeat.stand(null);
        console.log(`[nexus-join] dial-out skipped: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    if (joinSyncUrl) {
      try { await standFaceDial(hearthDial); } finally { bootWard = undefined; }
    }
    else if (placeClass === "herm") {
      // A herm dials no hearth. Its standing at a Nexus is the counted `carry` that travels by hand
      // (lar:///ha.ka.ba/lararium/node/carry-bundle), and its floor gate answers at that Nexus alone
      // (lar:///ha.ka.ba/lararium/node/herm-carriage).
      console.log("[herm] a herm dials no hearth — its standing travels by hand (carry-bundle)");
    } else if (readKeptAdmitBundles(sealHome).length > 0) {
      console.log("[nexus-join] dial-idle: sync-url-absent — a kept admit bundle names no address the hearth listens at (re-take a bundle issued with --sync-url)");
    }
    // No boot dial stood, or it settled: the unlock act's route leaves this composition either way.
    bootWard = undefined;
    // THE LATE DIAL. `admit-take` on a RUNNING vessel keeps a bundle that names a hearth, its sync url and the sovereign pin to dial,
    // and fires `afterRoll`, and the take stands that dial: the choice is made again over the bundles kept at that moment, and a dial
    // that already stands keeps what it presents (a moved board re-dials through the adapter). A herm dials no hearth, and a floor
    // composition holds no key to present with, so its attempt names `CustodyLocked` and stands nothing.
    if (placeClass !== "herm") {
      representIfMoved = lateDialOnce({ standing: () => nexusDial !== null, tornDown: () => !dialLives(), stand: (live, ward, nexusAid) => standLateTake({
        choose: () => chooseHearthDial({
          explicitUrl: opts.joinSyncUrl ?? null,
          hearthPin:   hearthPin ? { syncUrl: hearthPin.syncUrl, ...(hearthPin.gatePin ? { gatePin: hearthPin.gatePin } : {}) } : null,
          kept:        readKeptAdmitBundles(sealHome),
          walkRelay:   walkingAt?.record.relay ?? null,
          keptFloor:   (nexusHex) => readKeptHearthFloorPins(sealHome, Buffer.from(nexusHex, "hex").toString("utf8")),
        }),
        live,
        dial: async (late, w) => {
          for (const note of late.notes) console.log(`[nexus-join] ${note}`);
          await standFaceDial(late, live, w);
        },
        // THE TAKEN NEXUS, WHERE NO DIAL CARRIES IT (its kept bundle names no sync url: this vessel's own Nexus), takes the founder's
        // certificate under the take's route, so the carriage pull's presentation there reads it standing with no route of its own.
        kept: () => readKeptAdmitBundles(sealHome),
        certify: async (nexus, w) => {
          const out = await certifyFounderAt({ sealHome, nexus, personaGroup: personaGroupId, ward: w });
          console.log(`[nexus-join] founder certificate at ${nexus.slice(0, 18)}…: ${"state" in out ? out.state : `${out.refusal}${out.detail ? ` (${out.detail})` : ""}`}`);
          // A certificate issued gives the carriage a presentation its last pull lacked; the take's refold already woke the
          // floor followers before this await settled, so the issue wakes them again (held-out nexus: no pull after it).
          if ("state" in out && out.state === "issued") floorGatesMoved();
        },
      }, ward, nexusAid) });
    }
    // ── THE BOOTSTRAP SEEDS; THE CATALOG PLANE REGISTERS ────────────────────────────────────────
    // A face is lit by `lares persona new 0` — a CLI act, on a vessel that is not running — so the plane it
    // stands lands in the BOOTSTRAP, which is this island's cold-start seed and reaches no registry. The
    // verbs that read a persona plane resolve it the way every user bag resolves, from the catalog registry. This boot
    // carries the seed across that gap.
    //
    // ALL FIVE OF A FACE'S PLANES, including intents: the circles, identities, sessions and intents planes carry
    // the same tag and answer the same ownership question, so one bridge serves the whole face and the five
    // cannot drift onto different registries.
    //
    // Idempotent by construction: it writes the url the seed already names, so a plane registered on an
    // earlier boot is re-written identically and a plane the operator lit an hour ago registers now.
    // THE FACE'S OWN CATALOG stands EXPECTED once the face proves and its boot dial stood: every face entry this boot
    // registers waits in the view's memory until the island's holder stands and the sealed catalog opens (below).
    if (wornFaceProved && faceAddressSecret) expectFaceCatalog(faceAddressSecret);
    // EACH FACE REGISTERS THROUGH ITS OWN VIEW (sealed-store#/owed, U1): the daemon mount through the vessel's catalog view;
    // a face lit beside it (a relay face, `lightFace`) through its own F with its own D, never the daemon mount's.
    const wornView = catalogViewOf(assembly.catalogHandle);
    const faceViews = faceViewBook(wornView?.floorHandle ?? assembly.catalogHandle, personaGroupId && wornFaceProved ? { group: personaGroupId, view: assembly.catalogHandle } : null);
    catalogForViews = () => faceViews.everyEntry();
    const bagTierOfEntry = makeBagTierReader();
    const registerInCatalogOf = (group: string | null | undefined) => (bagId: string, url: string | null | undefined, privateSynced = false): void => {
      const into = group ? faceViews.viewOf(group) : assembly.catalogHandle;
      if (!url) return;
      // THE DECLARED TIER RIDES THE ENTRY: a bag whose own declaration reads `public` stamps `cap-tier = public`, which routes
      // its entry onto the floor catalog (a public book a herm lists); any other tier stamps nothing and the entry stays the face's.
      const tier = !privateSynced && bagTierOfEntry(bagId) === "public" ? "public" : null;
      nameInCatalog(into, bagId, url, { kind: privateSynced ? "private-synced" : "registry", [CATALOG_ENTRY_TIER_FIELD]: tier }, "vessel-boot");
    };
    const registerInCatalog = registerInCatalogOf(personaGroupId);
    // EACH FACE'S SELVES RECORD lands its entry in that face's own catalog, the first time this Repo stands it.
    selvesCatalogEntry = (record) => registerInCatalogOf(record.personaGroupId)(record.bagId, record.url, true);
    // EVERY PLANE FAMILY REGISTERS THROUGH A FACE PROOF: a face this boot does not wear registers its persona plane only where its
    // own sealed anchor, the verified KEL and its signed log vouch for that url (`proveFaceFromLog`, no device seat to prove);
    // a bootstrap entry no proof backs registers nothing.
    const proveOtherFace = async (plane: (typeof bootstrap.personaPlanes)[number]) => (await proofOfOtherFace(plane))?.planes ?? null;
    // THE LIT SET: a sibling's relation reads off its own proved log, so its daemon canon stands by it.
    siblingRelationOf = async (group: string): Promise<string | null> => {
      const plane = bootstrap.personaPlanes.find((candidate) => candidate.personaGroupId === group);
      return plane ? (await proofOfOtherFace(plane))?.relation ?? null : null;
    };
    siblingPlanesOf = async (group: string) => {
      const plane = bootstrap.personaPlanes.find((candidate) => candidate.personaGroupId === group);
      const proved = plane ? await proofOfOtherFace(plane) : null;
      const intents = proved?.planes?.intents ?? null;
      if (!plane || !intents) { console.log(`[lit-set] ${group.slice(0, 8)}…'s planes mount nothing: no proof of its pair stands`); return null; }
      return { persona: plane.url, intents };
    };
    async function proofOfOtherFace(plane: (typeof bootstrap.personaPlanes)[number]) {
      try {
        // THE BOOTSTRAP NAMES EVERY FACE; THE VESSEL SERVES ITS LIT SET. A face outside what this vessel serves proves nothing here,
        // and none of its entries is asked.
        if (!await servesFaceOfGroup(plane.personaGroupId)) return null;
        const other = await loadFaceAnchorOfGroup(plane.personaGroupId);
        if (!other) return null;
        const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(nexusPubkey), "board:persona-kel");
        const chain = personaKelChainForPrefix(board.doc(), other.personaKelPrefix);
        if (!chain || chain.length === 0) return null;
        const otherFace = faceBootTiddlers ? bootFacePlanes(faceBootTiddlers, plane.personaGroupId) : null;
        if (!otherFace?.intentsUrl) return null;
        // A SIBLING'S PLANE RESTS UNMOUNTED: the composition mounts the worn face's plane alone, so the proof reads the plane's
        // bytes from this vessel's own face-gated store into a scratch document (`proveSiblingFromRest`): no Repo handle, no
        // peer. Custody binds by OPENING (`faceOpening`): the face stands open before the read, the read keys to that opening,
        // and the same opening still stands when the proof is accepted; a lock, or a lock and re-open, voids it. Nothing it
        // reads reaches the live Repo, proved or not. Under a pūlama, a lock not yet heard stays a message's latency wide; the gate's
        // contract (`SiblingFaceGate`) names that window and why a read inside it proves nothing a read before the lock would not.
        let opened: { readonly custodyId: string; readonly opening: string } | null = null;
        const sibling = await proveSiblingFromRest({ storage: sealedRest.store, personaUrl: plane.url, group: plane.personaGroupId,
          face: {
            open: async () => {
              const holder = standingCustody();
              if (holder === null || !holder.isUnlocked()) return null;
              const standing = await holder.faceStanding({ group: personaGroupDigest(plane.personaGroupId) });
              const opening = standing?.unlocked === true ? holder.faceOpening?.(standing.custodyId) ?? null : null;
              opened = standing && opening !== null ? { custodyId: standing.custodyId, opening } : null;
              return opened ? `${opened.custodyId}#${opened.opening}` : null;
            },
            stillOpen: () => { const holder = standingCustody(); return opened !== null && holder !== null && holder.isUnlocked() && holder.faceOpening?.(opened.custodyId) === opened.opening; },
          },
          carried: [secretHome?.handle.doc()],
          prove: (records) => {
            const proof = proveFaceFromLog({ records, chain, group: plane.personaGroupId, anchor: other, planes: { persona: plane.url, intents: otherFace.intentsUrl! } });
            if (!proof.ok) return null;
            return {
              planes: provenPlaneUrls(proof.projection, { circles: otherFace.circlesUrl, identities: otherFace.identitiesUrl, sessions: otherFace.sessionsUrl, intents: otherFace.intentsUrl }),
              relation: faceRelationOf(proof.projection),
            };
          } });
        // THE READING TRAVELS WITH THE RESULT: a proof carries the plane's reading, and a refusal names it (`SIBLING_PLANE_USE`);
        // a refusal for a shut face, a lock mid-read or a slow store clears at the next ask, which reads the plane afresh.
        if (SIBLING_PLANE_USE[sibling.plane] === "refuse") console.warn(`[lit-set] the sibling proof of ${plane.personaGroupId.slice(0, 8)}… refuses on its plane's reading (${sibling.plane}); the carried acts do not stand in`);
        return sibling.proved ? { ...sibling.proved, reading: sibling.plane } : null;
      } catch (e) { if (!(e instanceof CustodyLocked)) throw e; return null; }
    }
    const proveRelayFace = async (group: string) => {
      const plane = bootstrap.personaPlanes.find((candidate) => candidate.personaGroupId === group);
      return plane ? proveOtherFace(plane) : null;
    };
    registerRelayPlanes = async () => {
      for (const plane of bootstrap.personaPlanes) {
        if (plane.personaGroupId === personaGroupId) continue;
        try {
          await registerFacePlanesForRelay({ group: plane.personaGroupId, relayEnabled: async (g) => (await enabledIntentRelayFaces()).includes(g), prove: () => proveOtherFace(plane), register: registerInCatalogOf(plane.personaGroupId) });
        } catch (error) { console.warn(`[lar-gate] relay planes for ${plane.personaGroupId} did not register: ${error instanceof Error ? error.message : String(error)}`); }
      }
    };
    for (const plane of bootstrap.personaPlanes) {
      if (plane.personaGroupId === personaGroupId) continue;
      if (await proveOtherFace(plane)) {
        provenPlanes.set(plane.personaGroupId, plane.url);
        await registerFacePlanesForRelay({ group: plane.personaGroupId, relayEnabled: async (g) => (await enabledIntentRelayFaces()).includes(g), prove: proveRelayFace, register: registerInCatalogOf(plane.personaGroupId) });
      }
    }
    for (const plane of bootstrap.personaPlanes) {
      // Each proven face's plane entry lands in that face's own catalog, never the daemon mount's.
      const registerInCatalog = registerInCatalogOf(plane.personaGroupId);
      if (provenPlanes.get(plane.personaGroupId) === plane.url) registerInCatalog(personaBagIdFor(plane.personaGroupId), plane.url, true);
    }
    // The mounted face's siblings ride the bootstrap under their own derived names; register them beside a PROVEN mounted face.
    const wornFace = wornFaceProved && bootstrap.personaBagId ? personaSiblingBagIds(bootstrap.personaBagId) : null;
    if (wornFace) {
      // The bootstrap file rests in cleartext, so a url read from it proves nothing alone: each sibling registers only as the
      // face's signed log names it (a sessions url no act names, as on a joined device, stays out of the catalog).
      const named = wornFaceProjection ? provenPlaneUrls(wornFaceProjection, { circles: bootstrap.circlesUrl ?? null, identities: bootstrap.identitiesUrl ?? null, sessions: bootstrap.sessionsUrl ?? null, intents: bootstrap.intentsUrl ?? null }) : null;
      if (bootstrap.personaUrl) dressDocs({ plane: { url: bootstrap.personaUrl, proved: named } });
      if (named) for (const key of ["circles", "identities", "sessions", "intents"] as const) { const url = named[key]; if (url) registerInCatalog(wornFace[key], url); }
    }
    // THE KAHUA STAGE ADOPTS FROM THE PROVEN PROJECTION: where the face's signed log pins its derived stage, the doc stands here
    // and the catalog entry names it for the daemon wiki's recipe (a mount hint; the layer trusts the fold alone).
    if (wornFaceProved && wornFaceProjection && personaGroupId) {
      const url = await adoptKahuaStage({ repo, group: personaGroupId, projection: wornFaceProjection, register: registerInCatalog });
      dressDocs({ stage: url });
      dressDocs({ board: await adoptPromoteBoard({ repo, group: personaGroupId, projection: wornFaceProjection }) });
      rebuildPromoteWiring();
      await setupPromotePanel?.();
      console.log(url ? `[kahua] the face's stage stands adopted: ${url}` : "[kahua] the face pins no stage yet; the layer stands absent until its pin syncs");
    }
    // The selected face's custody standing decides whether the island may rest its veil archive at all. The archive itself
    // never rides the manifest: the island reads it from its own rest grant, under the key the face's atom derives there.
    const opens = sovereign !== null;
    mountFace = sovereign && deviceEdge ? mountedFace : null;
    // THE OUTBOX KEY rides to the island beside the atom: opened here under the vessel key this thread holds,
    // and never at the floor, where the island's outbox holds shut (custody#/the-table, the outbox).
    // An entry that stands and opens to no outbox key stops no boot: the island stands with its outbox shut, each parcel
    // verb refuses `outbox-shut`, and `lares vault status` names the entry.
    const outboxKey = sovereign && (first || hatAtom !== null)
      ? await sovereign.outboxKey(mountedFace).catch((err: unknown) => {
        console.log(`[outbox] the outbox key's entry opens to no key (${err instanceof Error ? err.message : String(err)}) — the daemon island stands with its outbox shut`);
        return null;
      })
      : null;
    // THE ANCHOR THE DAEMON STANDS ON ALREADY CARRIES THE VERIFIED LEASE: this runs before the first open snapshots the hat's anchor; a re-open snapshots the anchor the vessel holds now, so the
    // daemon's live join and grant reads floor under the anchor this boot raised, never an older copy (read 6, opening entry 2).
    // The sealed frontier rises only on a VERIFIED observation (`lease-observation`): a signed advance from a key the KEL
    // lineage seats. An unsigned slot in the vessel's state raises nothing, so a forged high slot cannot ratchet custody.
    if (faceAnchor && personaGroupId && personaKelChain) {
      const prefix = leaseEpochPrefix(personaGroupId);
      const leaseDoc = (await readStateDoc()).doc();
      const slots = Object.entries(leaseDoc?.tiddlers ?? {}).filter(([t]) => t.startsWith(prefix)).map(([, r]) => tiddlerText(r));
      const standing = anchorNow() ?? faceAnchor;
      const raised = raiseAnchorFromSlots(standing, slots, personaKelChain);
      if (raised !== standing) { await keepFaceAnchorOfGroup(raised); dress({ anchor: raised }); }
    }
    const faceLit = hatAtom !== null && atomSeed !== null;
    // THE DAEMON WIKI'S CANON FOLLOWS THE WORN FACE (`daemonFaceCanonBag`): `bags/daemon-<F>`, the document the vessel
    // state names, minted at the face's first lit stand. A face that stands unlit or unproven, and the floor, read no canon.
    const wornRelation = wornFaceProved && wornFaceProjection && personaGroupId ? faceRelationOf(wornFaceProjection) : null;
    // R1: the bags the sealed rest seals, the daemon mount's own wiki bags, the daemon wiki's slots and canon (U1's D half), only
    // while that face stands lit and proved; the face's hive registers each (`wornFaceWikiBags`). The canon stands only where
    // its bag stands registered (`standingDaemonCanonBag`), and the map names it before the canon's document moves a byte.
    const faceStandsLit = faceLit && !!personaGroupId && wornFaceProved;
    const canonBagId = standingDaemonCanonBag({ lit: faceStandsLit, faceRelation: wornRelation });
    dressDocs({ canonBag: canonBagId && wornRelation ? canonBagId : null });
    // THE REGISTER SET CARRIES EVERY LAYER THE WORN FACE'S CATALOG ANNOUNCES (`catalogFaceSlotBags`): the mount's own personal layer,
    // and the personal layer and draft of each wiki the catalog names, read off the catalog as it stands at each asking (the floor's
    // entries at the island's open, the face's own once its catalog stands). The island registers them ahead of any slot
    // document's open, so the holder founds each personal layer the resolver names. Only the worn face's catalog binds to this view.
    const faceWikiBags = (): string[] => wornFaceWikiBags({ slot, lit: faceStandsLit, ...(canonBagId ? { daemonCanon: canonBagId } : {}), announced: catalogFaceSlotBags(assembly.catalogHandle.doc()) }).registered;
    // A house canon bag in this set never seals under the face: the map skips it (`sealedBagMap`, cap-tier.mem house canon).
    // EVERY PERSONAL LAYER AND DRAFT THE WORN FACE'S RESOLVER NAMED seals under the lit face beside them (`isFaceSlotBag`): the
    // island registered each on the face's hive before it named it, so the map reads them live off the names it heard.
    sealedCells.bags = () => wornFaceWikiBags({ slot, lit: faceStandsLit, ...(canonBagId ? { daemonCanon: canonBagId } : {}), announced: slotDocsNamed.keys() }).sealed;
    // THE LIT FACE'S DEVICE DAEMON DOCUMENTS (the vessel state names them): they seal under that face from here on.
    dress({ session: faceStandsLit ? { place: wornPlace() } : null });
    // THE FACE LABEL AND ITS BASES, written by the vessel whenever a face stands (`face-labels`): the label names the pet-name
    // the face's relation wears, and the sidecar keeps each working copy's override base, read off the working slots the
    // owner table files under this face's group (never whichever face stands lit later), so a seed after a re-founding
    // keeps each fork's base with no CLI door having run. The pet name then names the face's root (`faces/<pet name>/`).
    faceBasesKeeper?.stop();
    faceBasesKeeper = null;
    dress({ folder: null });
    if (faceStandsLit && personaGroupId && wornRelation !== null) {
      const relation = wornRelation, group = personaGroupId, projections = larHouseRoot();
      const handleIndex = mountedFace;
      try { writeFaceLabel({ relation, petname: await (await makeNodePersonaPetnameStore()).get(handleIndex), handleIndex, group }, projections); }
      catch (e) { console.warn(`[face-label] the label for ${relation} did not write: ${e instanceof Error ? e.message : String(e)}`); }
      const folder = await faceSegmentOf(relation, handleIndex);
      dress({ folder });
      if (folder !== null) folders.take(handleIndex, [faceRoot(larHouseRoot(), folder)]);
      const workingDocs = (): string[] => deviceDocs.docsOf(DAEMON_WORKING_SLOT, [{ group, relation, face: null }]);
      faceBasesKeeper = keepFaceBases({ relation, projections, docs: () => heldWorkingDocs(workingDocs()), islandDocs: () => islandWorkingDocs(workingDocs()) });
    }
    // A place whose secret home does not open (a locked or faceless floor) names no device document here.
    readDeviceDaemonDocs((await readStateDoc().catch(() => null))?.doc());
    mapMoved();
    // THE SHARE CONFIG'S FILE WINS (sealed-store#/the-share-config): `$LAR_ROOT/config/share.tid` survives a re-founding and a
    // person edits it by hand, so each boot reconciles it into the vessel's fixed-title state, the entries' one authority while it stands.
    if (first) await bootWait("share-config", "the vessel state's read and the share config's reconcile into it", async () => { const state = await readStateDoc().catch(() => null); if (state) await reconcileShareConfig(state); }).catch((e: unknown) => console.warn(`[share] the share config stays as the vessel state holds it: ${e instanceof Error ? e.message : String(e)}`));
    const daemonCanon = canonBagId && wornRelation ? await bootWait("daemon-canon", "the worn face's daemon canon document (found or minted, mapped sealed before its first byte)", standFaceDaemonCanon({ repo, state: await readStateDoc(), faceRelation: wornRelation,
      beforeFirstByte: (bagId, documentId) => {
        if (deviceDocs.canonMinted(bagId, documentId, wornRelation)) reverdictLater();
        mapMoved();
      } })) : null;
    const placeSubject = faceStandsLit && placeAid !== null
      ? placeProofSubjectRef({ atomKey: hatAtom.key, place: placeAid } as never) : null;
    if (faceStandsLit) dress({ session: { place: placeSubject } });
    await bootWait("place-session", "the place session's stand under the worn face", standPlaceSession(placeSubject !== null && personaGroupId && hatAtom ? { group: personaGroupId, atomKey: hatAtom.key } : null));
    // The vessel state opens before the daemon island opens over it, and the map names its device documents from here on;
    // the floor's registry files beside it off the daemon document.
    readDeviceDaemonDocs((await readStateDoc().catch(() => null))?.doc());
    await bootWait("floor-registry", "the floor registry's document and its watch", () => watchFloorRegistry());
    mapMoved();
    // A sibling's planes need their own face proof before registration; joinedFaceAuth hands each sibling the vessel ground alone.
    const siblingKel = sovereign ? makePersonaKelRingHolder({ repo, nexusPubkey }) : null;
    if (siblingKel) kelHolders.push(siblingKel);
    const siblingPorts: Omit<JoinedFaceAuthPorts, "current"> | null = sovereign && hatAtom && siblingKel ? {
      ordinals: listFaceOrdinals, mounted: mountedFace,
      unlocked: async (ordinal) => (await standingCustody()?.faceStanding({ ordinal }))?.unlocked === true,
      anchors: loadIdentityAnchors, anchor: loadFaceAnchorOfGroup,
      chain: async (prefix) => { await siblingKel.ready; return siblingKel.chainForPrefix(prefix); },
      atomSeed: loadFaceAtomOfGroup, atomKey: (seed, group) => faceAtomKeyFromSeed(seed, group).key,
      addressSecret: readFaceAddressSecret,
      relation: (group: string) => siblingRelationOf(group),
      planes: (group: string) => siblingPlanesOf(group),
      // The proven pair mounts after the face's last standing check; a refused pair mounts nothing.
      mountPlanes: (group: string, planes: { readonly persona: string; readonly intents: string }) => {
        const mounted = siblingPlanes.mount(group, { ok: true, planes });
        if (!mounted.ok) console.log(`[lit-set] ${group.slice(0, 8)}…'s planes mount nothing: ${mounted.detail}`);
      },
      log: (line: string) => console.log(`[lararium] ${line}`),
    } : null;
    // EVERY OPEN READS THE SIBLINGS' CURRENT CUSTODY STANDING (Sol train #1): a sibling that locked or dropped since boot never rides a
    // re-open. Each joined face's edge ledger stays on this device too (road `T33`): the island opens it under that face's atom.
    // Each proved sibling owns its device documents under its place subject and its canon under its proved relation.
    // A sibling that locked since the last open leaves through the same removal as an explicit drop.
    const litSibling = async (entry: JoinedFaceAuth, live: () => boolean): Promise<void> => {
      if (!live() || placeAid === null || entry.personaGroupId === wornLit()?.group || typeof entry.handleIndex !== "number") return;
      const group = entry.personaGroupId, relation = entry.faceRelation ?? null;
      const face = placeProofSubjectRef({ atomKey: entry.atom.key, place: placeAid } as never);
      const catalogDoc = siblingCatalogDocOf(entry);
      let held = siblingFaces.get(group);
      if (held && (held.ordinal !== entry.handleIndex || held.relation !== relation || held.face !== face || held.catalogDoc !== catalogDoc)) {
        // THE FRESH ENTRY KEEPS THE MOUNT ITS OWN LIGHT LANDED: the stale seat leaves, never the pair this light proved.
        removeSibling(group, held, true);
        held = undefined;
      }
      if (!held) {
        held = { ordinal: entry.handleIndex, relation, face, catalogDoc };
        siblingFaces.set(group, held);
        if (catalogDoc !== null) vesselPrivate.add(catalogDoc, group);
        mapMoved();
      }
      const mine = held;
      const current = (): boolean => live() && siblingFaces.get(group) === mine;
      try { await standSiblingSession({ group, atomKey: entry.atom.key }, current, entry.deviceEdge.personaRootDid); }
      catch (error) { if (current()) removeSibling(group, mine); throw error; }
      if (!current() || relation === null) return;
      // Canon, label, and keeper carry the very same generation as the provider and session.
      void (async () => {
        const state = await readStateDoc();
        if (!current()) return;
        await standFaceDaemonCanon({ repo, state, faceRelation: relation,
          beforeFirstByte: (bagId, documentId) => {
            if (!current()) return;
            if (deviceDocs.canonMinted(bagId, documentId, relation)) reverdictLater();
            mapMoved();
          } });
        if (!current()) return;
        const projections = larHouseRoot();
        if (typeof entry.handleIndex === "number") {
          try {
            const store = await makeNodePersonaPetnameStore();
            if (!current()) return;
            const petname = await store.get(entry.handleIndex);
            if (!current()) return;
            writeFaceLabel({ relation, petname, handleIndex: entry.handleIndex }, projections);
            // The sibling's pool takes its git tree where none stands (a face lit for the first time), then tends its own ignore
            // block here, whichever face the vessel wears: no watch arms over it.
            if (current() && petname !== undefined) {
              try { const founded = poolTreeLine(ensurePoolTree(faceRoot(projections, petname), { face: petname })); if (founded !== null) console.log(`[faces] face ${faceWho(entry.handleIndex)}: ${founded}`); }
              catch (e) { console.warn(`[faces] the pool of ${faceWho(entry.handleIndex)} took no git tree: ${e instanceof Error ? e.message : String(e)}`); }
              try { tendLitFacePool(faceRoot(projections, petname), `face ${faceWho(entry.handleIndex)}`, (line) => console.log(`[faces] ${line}`)); }
              catch (e) { console.warn(`[faces] the pool of ${faceWho(entry.handleIndex)} stands untended: ${e instanceof Error ? e.message : String(e)}`); }
            }
          } catch (e) {
            if (!current()) return;
            console.warn(`[face-label] the label for ${relation} did not write: ${e instanceof Error ? e.message : String(e)}`);
          }
        }
        if (current() && !siblingBasesKeepers.has(group)) {
          const workingDocs = (): string[] => current() ? deviceDocs.docsOf(DAEMON_WORKING_SLOT, [{ group, relation, face: null }]) : [];
          siblingBasesKeepers.set(group, keepFaceBases({ relation, projections, docs: () => heldWorkingDocs(workingDocs()), islandDocs: () => islandWorkingDocs(workingDocs()) }));
        }
      })().catch((e: unknown) => { if (current()) console.warn(`[lit-set] the sibling ${group.slice(0, 8)}…'s canon or sidecar stands not yet: ${e instanceof Error ? e.message : String(e)}`); });
    };
    /** The custody opening a face stands under now, read off the standing holder by the custody id; null where none reads. */
    const custodyOpeningNow = (ordinal: number): string | null => {
      const custodyId = custodyIdOf.get(ordinal);
      return custodyId !== undefined ? standingCustody()?.faceOpening?.(custodyId) ?? null : null;
    };
    /** Read and keep a face's custody id; its custody opening now, under that id. */
    const noteCustody = async (ordinal: number): Promise<string | null> => {
      const standing = await standingCustody()?.faceStanding({ ordinal }).catch(() => null) ?? null;
      if (standing === null) return null;
      custodyIdOf.set(ordinal, standing.custodyId);
      return custodyOpeningNow(ordinal);
    };
    let composedOnce = false;
    /** What the open now under way composed: each face's ordinal, atom key and lit opening (a fresh array per open, never
     *  written again), so the island's refusal of one reaches the life that stood at that open and no later one. */
    let composedManifest: readonly ComposedFace[] = [];
    /** How many opens of the island read their faces: a light that finds it moved lit in an island that left. */
    let islandOpens = 0;
    /**
     * EVERY OPEN OF THE ISLAND. A hat's first reads the custody standing and adopts each face it lit; a face already lit beside the hat
     * before it composes again from the entry its own light proved. Every later
     * open (a refused drop's recompose, a restart) is the SUPERVISOR's: it lights only faces whose actor reads lit and never asks
     * custody, so a face closing stays out whether or not its key has locked, and no cycle can form with a drop.
     * THE FIRST OPEN CARRIES EVERY FACE: a light behind the open door queues each of its many small reads against every caller, and
     * measured 82 s of keyhive boot for 5 s ahead of the door.
     */
    const readJoinedFaces = async (): Promise<JoinedFaceAuth[]> => {
      if (!siblingPorts) return [];
      islandOpens += 1;
      const first = !composedOnce;
      composedOnce = true;
      const ordinals = first ? siblingPorts.ordinals() : faceLife.lit().filter((o) => o !== mountedFace);
      const litNow = (ordinal: number): boolean => faceLife.state(ordinal).kind === "lit";
      // THE SUPERVISOR'S OPEN READS NO CUSTODY OF ITS OWN: each lit face composes again from the entry its light proved, held
      // in memory; its island reads the face's newest Archive from its own rest, so no reopen carries one.
      const carried = new Set(first ? ordinals.filter((o) => o !== mountedFace && litNow(o) && faceEntries.has(o)) : []);
      const faces = first
        ? [...[...carried].map((o) => faceEntries.get(o)!),
          ...await Promise.all((await joinedFaceAuth({ ...siblingPorts, ordinals: () => ordinals.filter((o) => !carried.has(o)), current: () => true })).filter((face) => typeof face.handleIndex === "number").map(withFaceMirrors))]
        : ordinals.flatMap((ordinal) => { const entry = faceEntries.get(ordinal); return entry !== undefined && litNow(ordinal) ? [entry] : []; });
      if (!first) for (const face of faces) if (faceEntries.has(face.handleIndex!) && litNow(face.handleIndex!)) faceEntries.set(face.handleIndex!, face);
      classDeviceLedgers(vesselPrivate, faces.map((face) => face.atom.key));
      const open = new Set(faces.map((f) => f.handleIndex!));
      // A face whose actor reads lit that did not compose again closes through its actor.
      if (!first) for (const ordinal of ordinals) if (!open.has(ordinal)) void faceLife.close(ordinal, "it did not compose again");
      // Each face stands on its own: no face's custody read or host stand waits behind another's.
      await Promise.all(faces.map(async (face) => {
        const ordinal = face.handleIndex!;
        if (first && !carried.has(ordinal)) {
          faceEntries.set(ordinal, face);
          await adoptFirstLit(faceLife, ordinal, face.atom.key, noteCustody);
          if (faceLife.state(ordinal).kind === "lit") markHat(face);
        }
        const opening = faceLife.opening(ordinal);
        if (opening === null) return;
        const live = (): boolean => faceLife.opening(ordinal) === opening;
        try { await litSibling(face, live); }
        catch (error) {
          console.warn(`[lit-set] the sibling ${faceWho(ordinal)} did not stand; it closes, and a light retries: ${error instanceof Error ? error.message : String(error)}`);
          void faceLife.close(ordinal, "it did not stand").catch(() => {});
        }
      }));
      const standing = faces.filter((face) => face.handleIndex === mountedFace || faceLife.state(face.handleIndex!).kind === "lit");
      composedWith = new Set(standing.map((face) => face.handleIndex!));
      composedManifest = standing.flatMap((face) => {
        const ordinal = face.handleIndex!, opening = faceLife.opening(ordinal);
        return ordinal !== mountedFace && opening !== null ? [{ ordinal, atomKey: face.atom.key, opening }] : [];
      });
      // Each face this open composes with owes its settled word; a former open's owed words go by name.
      composedFaceWords.open(composedManifest.map((face) => face.atomKey));
      if (standing.length > 0) mapMoved();
      return standing;
    };
    /**
     * A LIGHT'S SLOW WORK, outside the actor: prove the face, light it in the island, stand its host side and its relay planes.
     * Each step reads `live()` (the actor still waits on this light); work cut short after the island took the face hands its
     * atom key back, so the close drops that entry.
     */
    lightSlow = (ordinal, _opening, live) => armedLight(recardArmed, ordinal, async (recard) => {
      if (!siblingPorts) throw new Error(`face ${faceWho(ordinal)} cannot light without a mounted face`);
      const custody = await noteCustody(ordinal);
      const [proved] = await joinedFaceAuth({ ...siblingPorts, ordinals: () => [ordinal], current: () => live() });
      if (!proved) throw new Error(`face ${faceWho(ordinal)} stands shut, or proves nothing here`);
      const entry = await withFaceMirrors(proved);
      // A LIGHT THAT REFUSES DROPS THE MOUNT ITS PROOF LANDED: a refused light reaches no close, so no teardown would.
      let litInOpen = islandOpens;
      try {
        if (!live()) throw new Error(`face ${faceWho(ordinal)} closed while it lit`);
        classDeviceLedgers(vesselPrivate, [entry.atom.key]);
        // A RECARD RIDES THIS LIGHT ALONE (its arm taken as the light started): the entry the face keeps (`faceEntries`) never
        // carries it, so no reopen recards again.
        markHat(entry);
        await daemonVm.lightFace(recard ? { ...entry, recard: true } : entry);
      } catch (error) { void restHat(ordinal).catch(() => {}); dropSiblingPlanes(entry.personaGroupId); throw error; }
      faceEntries.set(ordinal, entry);
      const lit: FaceLit = { atomKey: entry.atom.key, custody };
      if (!live()) return lit;
      // The mint refused, or the island left: release the face's provider too, so nothing of it stands in the island. An island that
      // restarts holds nothing to drop.
      const release = async (error: unknown): Promise<never> => {
        void restHat(ordinal).catch(() => {});
        await daemonVm.dropFace(entry.atom.key).catch(() => {});
        dropSiblingPlanes(entry.personaGroupId);
        throw error;
      };
      await litSibling(entry, live).catch(release);
      if (!live()) return lit;
      mapMoved();
      const group = entry.personaGroupId;
      await registerFacePlanesForRelay({ group,
        relayEnabled: async (g) => {
          if (!live()) return false;
          const enabled = await enabledIntentRelayFaces();
          return live() && enabled.includes(g);
        },
        prove: async (g) => {
          if (!live()) return null;
          const proof = await proveRelayFace(g);
          return live() ? proof : null;
        },
        register: (bag, url) => { if (live()) registerInCatalogOf(group)(bag, url); },
      });
      if (live()) await intentRelay?.refresh();
      // AN ISLAND THAT OPENED MEANWHILE NEVER MET THIS FACE (its open composed lit faces alone, and this one still lit): it lights there
      // too, last, so no step stands between the check and the actor's word.
      while (live() && litInOpen !== islandOpens) { litInOpen = islandOpens; await daemonVm.lightFace(entry).catch(release); }
      if (live()) { composedFaceWords.forget(entry.atom.key); standHat(entry); }
      return lit;
    });
    // The answer rides back to a caller that must know it (the custody door's recard reads a held or refused light as no light).
    lightFace = async (ordinal) => {
      const answer = await faceLife.light(ordinal);
      if (answer === "refused") console.warn(`[lit-set] face ${faceWho(ordinal)} did not light`);
      return answer;
    };
    // THE LIGHT WATCH AND THE MOUNT'S ONE LIFE (`face-light`): the mount's actor reads lit from this turn on; every custody event
    // sweeps the served set; a pūlama's close closes a face through its actor before `face.closed`; a lock that did not lock its
    // key lets a mount its close took dark read lit again.
    const light = faceLight({
      faceLife, mount: mountFace,
      served: () => unlockedFaceOrdinals(),
      closingAtSource: () => standingCustody()?.closingFaces?.() ?? [],
      custodyIdOf: (ordinal) => custodyIdOf.get(ordinal),
      ordinalOf: (custodyId) => { for (const [ordinal, id] of custodyIdOf) if (id === custodyId) return ordinal; return undefined; },
      custodyOpeningNow, noteCustody,
      faceStanding: async (face) => await standingCustody()?.faceStanding(face) ?? null,
      faceClosed: async (custodyId, opening) => { await standingCustody()?.faceClosed?.(custodyId, opening); },
      lightFace: async (ordinal) => { await lightFace(ordinal); },
      mountClosed,
      log: (line) => console.warn(line),
    });
    readoptMount = (ordinal) => { void light.release(ordinal).catch((e: unknown) => console.warn(`[lit-set] the mount did not read lit again: ${e instanceof Error ? e.message : String(e)}`)); };
    // No sibling ports, no lit set to read: only the mount stands.
    const sweep = (): void => { if (siblingPorts) void light.sweep().catch((e: unknown) => console.warn(`[lit-set] the light watch faulted: ${e instanceof Error ? e.message : String(e)}`)); };
    replayLight = sweep;
    replayLightNow = async () => { if (siblingPorts) await light.sweep(); };
    const stopLightOpened = standingCustody()?.onOpened?.(sweep) ?? null;
    const stopLightClosed = standingCustody()?.onClosed?.(sweep) ?? null;
    // TWO-PHASE CLOSE, THE VESSEL'S HALF: a face this composition holds no actor for answers at once: nothing here serves it.
    const stopLightClosing = standingCustody()?.onClosing?.((custodyId, opening) => {
      void light.closing(custodyId, opening).catch((e: unknown) => console.warn(`[lit-set] the close the pūlama asked did not answer: ${e instanceof Error ? e.message : String(e)}`));
    }) ?? null;
    standForHat({ what: "the lit set's light watch", down: () => {
      stopLightOpened?.();
      stopLightClosed?.();
      stopLightClosing?.();
    } });
    if (first) stood.push({ what: "the lit set", down: () => {
      faceLife.stop();
      for (const keeper of siblingBasesKeepers.values()) keeper.stop();
      siblingBasesKeepers.clear();
    } });
    // The register set the island's last open carried: the lift re-asks only the bags beyond it.
    let sentRegisterBags: readonly string[] = [];
    const standingStage = (): string | null => (personaGroupId ? hats.of(personaGroupId)?.docs.stage ?? null : null);
    const daemonAuthNow = (joinedFaces: readonly JoinedFaceAuth[]) => ({
      ...(joinedFaces.length ? { joinedFaces } : {}),
      placeVerifyingKey: vesselIdentity.verifyingKey,
      wikisAtHome: true as const,   // every composition stands the pool, so the herm answers from its own island and boots nowhere else
      stand: floorBoot,
      archiveOpens:         opens,
      ...(hatAtom && atomSeed ? { atom: { seed: Buffer.from(atomSeed).toString("hex"), key: hatAtom.key } } : {}),
      // The face pins ride CONDITIONALLY — a place at the floor carries none, and writing them as
      // explicit `undefined` would read as a torn face rather than an unlit one.
      // A face rides lit only through its atom: at the floor the atom's entry rests under the vessel key, so the floor
      // carries none of the four pins and boots faceless, never as a face whose edge names a key it cannot hold.
      ...(faceLit && personaGroupId ? { personaGroupId } : {}),
      // THE LIT SET: the daemon mount's handle index and relation, so a face-named wave finds it by the ordinal a person names.
      ...(faceLit && personaGroupId ? { handleIndex: mountedFace } : {}),
      ...(faceLit && wornRelation ? { faceRelation: wornRelation } : {}),
      ...(faceLit && anchorNow() ? { faceAnchor: anchorNow()! } : {}),
      ...(faceLit && faceAddressSecret ? { faceAddressSecret } : {}),
      ...(faceLit && secretHome ? { secretUrl: secretHome.url } : {}),
      ...(meshCabalDocIdHex      ? { meshCabalDocIdHex }      : {}),
      // Derived, never enumerated — one derivation both vessels share, so the node and the browser
      // cannot drift apart on which bags a cap check can resolve. A wiki slot's bags ride only when a
      // wiki stands in the stack; a Herm carries none, blind by structure rather than by a flag.
      registerBags: sentRegisterBags = deriveRegisterBags({
        // The mounted face registers its own planes on its own hive, and no hive registers a face it does not
        // wear: another compartment's planes register when it is worn, under its own atom.
        // The catalog names every face's plane documents; `deriveRegisterBags` leaves every face-scoped bag but the worn group's own four
        // out by their derived shape, so no list of the other faces (a mutable bootstrap's) decides it.
        fleets: personaGroupId && wornFaceProved ? [{
          personaGroupId,
          catalogNamed: catalogNamedBags(assembly.catalogHandle.doc()),
        }] : [],
        // The user wiki's slots ride as a wiki stands; the daemon wiki's slots ride with the lit face, which seals them.
        wikiBags: faceWikiBags(),
        ...(kahuCanon.lararium ? { systemCanon: true } : {}),
      }),
      ...(faceLit && signerDid ? { signerDid } : {}),
      ...(faceLit && personaKelPrefix && personaKelChain
        ? { personaKel: { prefix: personaKelPrefix, chain: personaKelChain, board: personaKelBoardDocUrl(nexusPubkey) } }
        : {}),
      ...(faceLit && deviceEdge ? { deviceEdge } : {}),
      ...(outboxKey ? { outboxKey } : {}),
    });
    // THE HOLDER STANDS ONCE AND EVERY OPEN READS THE HAT WORN THEN (`islandHat`): a wear opens the island again under its own.
    islandHat.stand({
      readJoinedFaces,
      open: async ({ pluginCids, joinedFaces }) => openDaemonVm({
        repo,
        answers: daemonAnswers,
        // The daemon recipe's floor at the home charter: its accept, the herm's carried head, or genesis (`vesselFloorCid`).
        // The vessel's fixed-title state opens here as before (its entries file the device documents), and no floor reads it.
        ...(await readStateDoc().then(() => ({}), () => ({}))),
        floorCid: await recordFloorMount(assembly.islandHandle, DAEMON_WIKI_SLUG, await vesselFloorCid(floorArgsFor(DAEMON_WIKI_SLUG, () => assembly.islandHandle.doc()))),
        caps: islandCaps,
        casData,
        daemonUrl: bootstrap.daemonUrl,
        // The persona plane rides only when a face stands; the daemon VM resolves nothing that is absent.
        ...(bootstrap.personaUrl   ? { personaUrl:   bootstrap.personaUrl }   : {}),
        ...(bootstrap.personaBagId ? { personaBagId: bootstrap.personaBagId } : {}),
        ...await (async () => {
          const relation = wornFaceProjection ? faceRelationOf(wornFaceProjection) : null;
          // The worn face's folder under `faces/`: the pet name carries across a re-found, so the folder does too.
          return { faceRelation: relation, faceSegment: relation === null ? null : (personaGroupId ? hats.of(personaGroupId)?.folder : null) ?? await faceSegmentOf(relation, mountedFace) };
        })(),
        ...(standingStage() !== null ? { faceGroup: personaGroupId! } : {}),
        // A joinee at the floor holds no key to present its dial, so its persona plane (served by the hearth it dials) may
        // stand on the hearth alone; the unlocked composition dials and receives it. A founder's plane stays hearth-private.
        // An admitted device whose replica does not yet hold the plane (it syncs from the fleet) resolves it as a mesh-shared
        // document, which waits for the sync, rather than reading the hearth-private "no reachable copy" under load.
        ...((sovereign === null && joinSyncUrl) || (bootstrap.personaUrl && !heldDocOf(repo, bootstrap.personaUrl)) ? { personaLate: true } : {}),
        coreHash: serving.coreHash(assembly.coreHash),
        ...(pluginCids.length ? { pluginCids } : {}),
        grants: {
          islandUrl: assembly.islandHandle.url,
          // The daemon island's OWN bag (daemon = wikiBagUri("daemon"), one-recipe model).
          wikiUrl:   bootstrap.daemonUrl,
          // The floor's rest key as this composition holds it: the floor registry's gate in the island.
          floorKey:  floorKeyGrant,
          // ACCESS grant, not a LOAD slot — the catalog registry is absent from expandRecipe,
          // so the kernel never layers it; the worker reaches it via the accessor.
          catalogUrl: catalogHandle.url,
          // The lit face's own catalog, laid over the floor's (U1); none at the floor.
          ...((faceCatalogUrlOf(catalogHandle) ?? faceCatalogExpected) ? { faceCatalogUrl: (faceCatalogUrlOf(catalogHandle) ?? faceCatalogExpected)! } : {}),
          // The face's kahua stage, from the verified pin alone: the daemon recipe stacks this device's own top over it.
          ...(standingStage() !== null ? { kahuaUrl: standingStage()! } : {}),
          // The daemon mount's daemon canon (`bags/daemon-<F>`), the document its catalog names; none at the floor.
          ...(daemonCanon ? { canonUrl: daemonCanon.url } : {}),
        },
        // ONE READING WITH THE VESSEL'S STANDING: the daemon VM reads the floor key again once its standing read.
        floorKey: () => (floorKeyGrant = standFloorKey()),
        // A SESSION'S ORDINAL TO ITS FACE: the mounted face's group, or a lit sibling's; a tool-door write names it on its origin.
        wornGroupOf: (ordinal: number) => {
          const mount = mountGateFace();
          if (mount && mount.face === ordinal) return mount.personaGroup;
          for (const [group, held] of siblingFaces) if (held.ordinal === ordinal) return group;
          return null;
        },
        daemonAuth: daemonAuthNow(joinedFaces),
        // THE ISLAND'S OPEN REFUSED A FACE ITS MANIFEST CARRIED: the face read lit here before the island opened, so its actor
        // hears the refusal for the life that stood at THIS open (`composeRefusalHearing`; the recard guard and the door read it).
        onFaceRefused: ((hear) => (atomKey: string, reason: string) => { composedFaceWords.heard(atomKey, false, reason); hear(atomKey, reason); })(composeRefusalHearing(composedManifest, faceLife)),
        // THE ISLAND LIGHTS EACH COMPOSED FACE AFTER ITS EA and says so by name: that face's hat wakes on this word.
        onFaceLit: (atomKey: string) => composedFaceWords.heard(atomKey, true),
        // THE ISLAND'S REST GRANT, the vessel's storage root: the daemon island rests its holder there and owns no document;
        // the daemon document rests once, in this vessel's replica (custody follows the keys).
        storageDir,
        projectionRoot: larHouseRoot(),
      }),
    });
    const opening = "the daemon island's open: each joined face's custody read, the plugin resolve and the worker's start";
    if (first) {
    daemonHolder = await bootWait("daemon-island", opening, standDaemonIsland({
      resolvePlugins: () => recipePlugins({ wikiSlug: DAEMON_WIKI_SLUG }),
      readJoinedFaces: async () => (await islandHat.now()).readJoinedFaces(),
      open: async (inputs) => (await islandHat.now()).open(inputs),
    }));
    daemonVm = daemonHolder.vm;
    // NOI LEAVES THE DAEMON ISLAND TOO: the daemon wiki's own kilo `wire` pass fires its crossings and its arrivals' answers home
    // (`papalohe-arrived`, the far record standing here) as verse events, which reach this vessel on the daemon's verb OUT-path,
    // never on `worker.event`. Unwired, each would drop silently: the far record lands and no `crossed` reaches home
    // (noi.lands.the-far-record). Noi's one shape places as the worn face on the vessel's own channel (`noiAsk`), the same
    // place a pool island's crossing takes; every other daemon verse event drops (this vessel projects no daemon surface
    // whose gestures would place verbs). The holder replays this registration on every re-opened island.
    daemonVm.onVerbEvent((e) => {
      if (e.listenable === undefined) return;
      // A fold ask fired where the daemon island mounts the herm reaches the same fold hand.
      if (e.listenable === OFFERING_FOLD_EVENT) { answerFold(typeof e.args["realm"] === "string" ? foldRealmOf(`${OFFERING_FOLD}${e.args["realm"]}`) : null); return; }
      const ask = noiAsk({ verb: e.verb, args: e.args, requestedBy: e.listenable, listenable: e.listenable, ...(e.fromUri !== undefined ? { fromUri: e.fromUri } : {}), origin: e.origin }, wornAtomKey() ? `0x${wornAtomKey()}` : "");
      // A CROSSING THAT MISSES THE SHAPE SAYS SO: an ask reading no noi shape logs its drop, so an origin never reads `fired`
      // over a drop no line names.
      if (!ask) { if (NOI_LISTENABLES.has(e.listenable)) console.warn(`[daemon] a ${e.listenable} ask from the daemon island reads no noi shape and drops: ${String(e.args["title"] ?? e.fromUri ?? "")} fields ${Object.keys((e.args["fields"] as Record<string, unknown> | undefined) ?? {}).join(",")}`); return; }
      try { daemonVm.placeVerb(ask); } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; console.log("[daemon] a noi answer dropped: the island restarts"); }
    });
    // PAR SETTLES A PERSON'S STAGED FLOOR: the daemon island stood, so its plugin reading settles the staged floor at its Nexus.
    await (async () => {
      const nexus = pickedNexus(floorPickOf("daemon"));
      const genesis = genesisFloorCidOf(assembly.islandHandle.doc());
      if (nexus === null || genesis === null) return;
      const daemon = await readDaemonDoc().catch(() => null);
      if (!daemon) return;
      // A house cut over a local floor's code stood on that floor: the settle reads the floor whose code the mount carried.
      const reading: FloorBootMount | null = daemonFloorReading?.source === "floor"
        ? { source: "floor", manifest: house.floorOf(daemonFloorReading.manifest) }
        : daemonFloorReading;
      const out = settleStagedFloor({ home: daemon, floorKey: floorKeyRefusal, nexus, genesisManifest: genesis }, reading, floorBoot);
      if (out.act === "confirmed") console.info(`[floor] the staged floor ${out.settlement.floor.slice(0, 12)}… reached par at boot and confirms`);
      if (out.act === "reverted") console.warn(`[floor] the staged floor ${out.settlement.floor.slice(0, 12)}… reverts to ${out.settlement.stands.slice(0, 12)}…: ${out.settlement.par}`);
      if (out.act === "held") console.info(`[floor] the staged floor waits for a later boot: ${out.why}`);
    })().catch((e: unknown) => console.warn(`[floor] the boot's settle faulted and moved nothing: ${e instanceof Error ? e.message : String(e)}`));
    daemonHolder.onRestarted(() => { if (seatSettler) void daemonVm.workerEa.then(() => seatSettler.onFold(), () => undefined); });
    // THE ISLAND SUPERVISOR: a refused drop composes the island again from the actors' states, and every open (that one, or any
    // restart) releases each closing face the composition left out.
    restartForFaces = async (reason) => { await daemonHolder.restart(reason); };
    // A LIGHT THE RESTART CUT stands dark, so the island's return replays the lit set: one replay per restart, on that event alone.
    daemonHolder.onRestarted(() => { faceLife.recomposed(composedWith); replayLight(); });
    // THE VESSEL'S LOG RECORDS reach the daemon temp layer from here on (`vessel-log-sink`), and every re-opened island takes the whole ring again.
    if (opts.shoreLog) {
      const shoreLog = opts.shoreLog;
      shoreLog.attach((records) => daemonVm.placeShoreLog(records));
      daemonHolder.onRestarted(() => shoreLog.replay());
    }
    standDaemonVm();
    } else {
      await bootWait("daemon-island", opening, daemonHolder.restart("a wear"));
      islandAnswering = null;   // every ask from here waits on this island's own word
    }
    // THE FACE'S CATALOG OPENS AFTER ITS HOLDER STANDS (T2): the island stood with its holder, so the sealed catalog
    // hydrates; the island then registers every bag it names beyond the set its open carried (the face's user bags, a
    // wiki's entries), since nothing at the floor read them.
    if (faceCatalogExpected && faceAddressSecret && hatAtom) {
      await standFaceCatalog(faceAddressSecret);
      const sent = new Set(sentRegisterBags);
      const late = deriveRegisterBags({
        fleets: personaGroupId && wornFaceProved ? [{ personaGroupId, catalogNamed: catalogNamedBags(assembly.catalogHandle.doc()) }] : [],
        wikiBags: faceWikiBags(),
        ...(kahuCanon.lararium ? { systemCanon: true } : {}),
      }).filter((bag) => !sent.has(bag));
      if (late.length) {
        // THE ASK LEAVES NOW AND THE BOOT WALKS ON: the island answers it only once its working layer stands, and nothing
        // on the way to `live` reads the answer. The island takes the ask in the order it left, ahead of every later call.
        void bootWait("late-bags", "the island's registration of the bags the face's own catalog names", daemonVm.registerFaceBags(hatAtom.key, late), () => `${late.length} bag(s)`).then(() => {
          sentRegisterBags = [...sentRegisterBags, ...late];
          console.log(`[catalog] the island registered ${late.length} bag(s) the face's own catalog names`);
        }, (e: unknown) => console.warn(`[catalog] the island did not register ${late.length} bag(s) the face's own catalog names: ${e instanceof Error ? e.message : String(e)}`));
      }
    }
    // ── THE PERSONAGROUP IDENTITY-SLOT RING (docs/pono/identity-slot-policy, arm B) ───────────────
    // A cross-operator peer holding a VERIFIED face-join grant on THIS face's plane reaches the face's own
    // planes — and nothing else. The ring WIDENS the self-slot fed gate by that ONE path (`compose` ORs it
    // atop the deterministic federatable set), so a stranger, and every private plane, read exactly as
    // before. The grant read reuses the plane the joinee's own seat act reads, bound to
    // the ONE `verifyFaceGrantRecord`. NO CLOCK RIDES IN: admission licenses off the persona-KEL HEAD alone
    // (event order), so absent a resolved KEL chain the ring stays UNWIRED — the pre-ring verdict stands
    // rather than a widening the vessel cannot walk clocklessly.
    //
    // The SAME ring decides for this face's SIBLINGS, by its own path (`composeSiblings`): a device the face's
    // PersonaGroup delegated, proven over the sibling session, reaches the face's own planes and the public
    // boards — never the daemon-plane, never another face's planes. Its proof source is the sibling channel's alone;
    // the grant path reads only what this vessel's inbound gate proved.
    if (personaGroupId && deviceEdge?.personaRootDid && personaKelPrefix && personaKelChain) {
      const ring = await assemblePersonaGroupRing({
        catalog: makeCatalogAccessorOver(repo, catalogHandle),
        personaGroupId,
        personaRootDid: deviceEdge.personaRootDid,
        personaKel: { prefix: personaKelPrefix, chain: personaKelChain },
        provenKeyOf: (peerId) => peerIdentifierMap.get(peerId) ?? null,
        siblingKeyOf: (peerId) => siblings?.provenKeyOf(peerId) ?? null,
        // THE DYAD'S SHADOW at the face-grant seat and the sibling lane (kapae#/reach): a device the fleet root
        // set aside holds no seat here, whatever record or session it proves. No ring yet reads as aside. The
        // grant path proves a FACE key (a face-join grant names it), so the shadow also reads the DEVICE each
        // gate-seated session under that face key was certified to (D4): an aside device's face holds no seat.
        // WIDENING WAITS ON THE FLEET'S SIGNED FRONTIER (K17): a face whose fleet board carries no qualifying frontier
        // seats and shares with nobody; a shadow still narrows at once.
        deviceAside: (key) => edgeShadows
          ? edgeShadows.widenBlocked(deviceEdge.personaRootDid) || edgeShadows.deviceAside(key) || seatedDevicesOfFace(key).some((d) => edgeShadows!.deviceAside(d))
          : true,
      });
      if (selfSlotFedGate) { ringlessGate = selfSlotFedGate; selfSlotFedGate = ring.compose(ringlessGate); }
      faceGrantRing = ring;                  // the vessel-private decider reads the grant path alone, never the gate it widens
      // The fleet's own edge board rides the sibling lane beside the public boards, so a root's raise reaches every device.
      siblingGate = ring.composeSiblings(new DeterministicFederationGate(nexusPubkey, edgeShadows?.fleetBoardUrls() ?? []));
    }

    // ── THE SIBLING CHANNEL (docs/pono/identity-slot-policy#/the-leaf-taxonomy) ─────────────────────
    // The ONE composition the browser vessel calls (`standSiblingChannel`): this face's siblings prove their
    // device edges to each other through every pinned herm against the KEL chain just walked, under the
    // PersonaGroup secret the root sealed to this device at enrolment and the lease epoch this vessel holds, and
    // sync over the session that proof binds; each herm carries sealed frames and reads none, and every pinned herm
    // carries the KEL drops this leaf pulls before it joins. A face whose enrolment delivered no secret stands no
    // channel, and says so; herms the channel cannot stand over refuse the channel alone, never the vessel. The
    // seed stays in these closures.
    const standSiblings = async (siblingHerms: readonly string[]): Promise<void> => {
    if (siblingHerms.length > 0 && personaGroupId && personaKelPrefix && deviceEdge && siblingGate) {
      if (!hatAtom) throw new Error("this face holds no atom; re-found or re-admit it");
      // THE SEAL RESTS IN THE SECRET HOME (placement over patterns), never in the daemon document.
      const sealRecord = tiddlerText(ownEntry(secretHome?.handle.doc()?.tiddlers, groupSecretSealTitle(personaGroupId)));
      let sealRaw: unknown = null;
      try { sealRaw = sealRecord ? JSON.parse(sealRecord) : null; } catch { sealRaw = null; }
      const seal = await verifyGroupSecretSeal(sealRaw);
      if (!seal) {
        console.warn("[sibling] this face holds no PersonaGroup secret sealed to this device — its enrolment delivered none, so no sibling channel stands.");
      } else {
        // THE LEASE READER: the face reading over the vessel state's lease slots, read at every licensing act, so a
        // roll that lands after the channel stood refuses an edge bound below it at the next act.
        const leaseHandle = await readStateDoc();
        const leasePrefix = leaseEpochPrefix(personaGroupId);
        const leaseSlotsNow = (): Array<string | null> => Object.entries(leaseHandle.doc()?.tiddlers ?? {})
          .filter(([title]) => title.startsWith(leasePrefix)).map(([, rec]) => tiddlerText(rec));
        siblings = await standSiblingChannel({
          // THE CHANNEL SEATS AS THE WIRE LEG OF THIS FACE AT THIS NEXUS: a sibling reads the pair's alias store id.
          repo, wire, face: personaGroupId, herms: siblingHerms, nexusPubkey, personaKelPrefix,
          deviceKey: hatAtom.key, sign: (image) => hatAtom.sign(image),
          enrolment: { edge: deviceEdge, seal }, open: hatAtom.opener,
          expectedEpoch: () => readFace(personaKelChain ?? [], anchorNow())?.leaseEpoch(personaGroupId, leaseSlotsNow()) ?? null,
          onRefusal: (r) => console.warn(`[sibling] ${siblingRefusalLine(r)}`),
        });
      }
    }
    };
    await standSiblings(opts.siblingHerms ?? siblingHermsLive?.now() ?? []);
    // A MOVED LIST RE-STANDS THE CHANNEL: the standing one disconnects, and the channel stands over the herms the wiki now names.
    restandSiblings = async (herms) => { siblings?.disconnect(); siblings = null; await standSiblings(herms); };

  };

  const openDaemon = async ({ assembly, slot }: { assembly: VesselCoreAssembly; slot?: VesselWikiSlot }): Promise<VesselDaemonVm> => {
    // R1: the daemon mount's wiki bags rest sealed, each document by the catalog's name for it.
    sealedCells.catalog = () => assembly.catalogHandle.doc() as LarDoc | undefined;
    sealedCells.mounted = (bagId) => mountedDocumentId(assembly.composite.storeForBag(bagId));
    // A CATALOG ENTRY NAMES A DOCUMENT AT ONCE: each catalog change moves the map, so a held save a new entry alone names lands then.
    unwatchCatalogNames();
    unwatchCatalogNames = watchCatalogNames(assembly.catalogHandle, () => mapMoved());
    mapMoved();
    catalogForViews = () => assembly.catalogHandle.doc() as LarDoc | undefined;
    composed = { assembly, ...(slot ? { slot } : {}) };
    await openHat({ assembly, ...(slot ? { slot } : {}), first: true });

    // ── NESTED verb-plane compose (composable-keel idiom) ─────────────────────────────────────────
    // The four provider-heavy verb groups (recall · lar-telemetry · capture · worldline) lift into a
    // #has-cap-stack of provider caps + verb-group caps (@lararium/tw5 verb-caps). The platform builds the
    // provider impls HERE from its node helpers + the now-live daemonVm, and composeVerbPlane wires the
    // stack (a verb cap whose mandatory provider is absent REFUSES — blind by structure). The merged
    // contribution stashes in `pendingVerbContribution`; wireVerbs applies it synchronously below.
    // Ordering: openDaemon runs (awaited) inside daemonCap.build BEFORE the un-awaited wireVerbs, and
    // daemonVm is set just above — so every injected impl is ready at this compose point.
    const mempalaceImpl: MempalaceProvider = {
      // SOVEREIGN recall + worldline: both read through house code, never the guest mempalace client —
      // the sovereign⊥guest separation holds whole on the `lares sense` surface.
      withClient: (fn) => fn(sovereignRecallClient),
      turnsForHandleStubs: async (handle, opts) => {
        // Page the content plane, keep drawers stamped with this agent-lineage handle, order by the shared
        // functor — house-code content_io alone, the guest client nowhere. The join keys (lar_agent_handle ·
        // lar_verbatim_sha) ride sovereign-captured exchange drawers; an empty plane → an empty trajectory.
        recallContent ??= makeContentPalace(larContentDir());
        const turns: HandleTurn[] = [];
        for (let offset = 0; ; ) {
          const page = await recallContent.scan({ offset, limit: 512 });
          for (const r of page.records) {
            const m = (r.metadata ?? {}) as Record<string, unknown>;
            if (m["lar_agent_handle"] !== handle) continue;
            if (opts?.wing !== undefined && m["wing"] !== opts.wing) continue;
            const sha = m["lar_verbatim_sha"];
            if (typeof sha !== "string" || !sha) continue;
            turns.push({
              drawerId: r.cid,
              verbatimSha: sha,
              ...(typeof m["lar_ffz"] === "string" ? { ffz: m["lar_ffz"] } : {}),
              ...(typeof m["chunk_index"] === "number" ? { chunkIndex: m["chunk_index"] } : {}),
              ...(typeof m["filed_at"] === "string" ? { filedAt: m["filed_at"] } : {}),
              ...(typeof m["source_file"] === "string" ? { sourceFile: m["source_file"] } : {}),
            });
          }
          if (page.next === null) break;
          offset = page.next;
        }
        return orderHandleTurnsToStubs(turns);
      },
    };
    const formImpl: FormPalaceProvider = {
      // The worldline form pre-fetch: a miss/fault → null (the worker keeps the turn's TIME slot, form
      // null). REUSES the recall form holder (one process).
      getForm: async (sha) => {
        recallFormPalace ??= makeFormPalace(larFormPalaceDir());
        try {
          const entry = await recallFormPalace.get(sha);
          return entry?.document ? parseFormVector(entry.document) : null;
        } catch {
          return null;
        }
      },
      // The dual recall fuse — the form leg (held as a placeholder, Train Q: it answers []) + the RRF
      // fuse. A form-leg rejection collapses to [] → fuse content-only. REUSES the recall form palace.
      multiRecall: (legs, args) => {
        recallFormPalace ??= makeFormPalace(larFormPalaceDir());
        recallStructurePalace ??= makeStructurePalace(larStructurePalaceDir());
        const formSearchLeg = makeFormSearch({ query: args["query"] as string, formPalace: recallFormPalace });
        // The STRUCTURE leg rides the reserved `extraGraphs` slot — the 3rd graph, fused on the shared
        // verbatim_sha like content+form (a holder fault degrades to []). The N-ary core needs no change.
        const structureLeg = makeStructureSearch(recallStructurePalace);
        return multiGraphRecall(
          {
            contentSearch: (a: Record<string, unknown>) => legs.contentSearch(a),
            formSearch: async (input: { nResults: number; where?: Record<string, unknown> }) => { try { return await formSearchLeg(input); } catch { return []; } },
            extraGraphs: [{ name: "structure", search: structureLeg }],
          } as unknown as Parameters<typeof multiGraphRecall>[0],
          args as unknown as Parameters<typeof multiGraphRecall>[1],
        ) as unknown as Promise<Record<string, unknown>>;
      },
    };
    // The ki↔R comparator body, extracted so BOTH the `mismatch` verb and the `flow` runner's mismatch
    // cap-step reuse it: run the TS-hull Gaussian-CMI coupling (coupleMesh) beside the R effective-TE
    // (couple_r serve-op) over the SAME signals and diff the directed edges. The daemon is the one seat
    // that reaches both hulls, so the diff lands here and nowhere else.
    const computeMismatch = async (samples: number[][], namesIn: string[] | undefined, root?: string): Promise<Record<string, unknown>> => {
      const width = samples[0]?.length ?? 0;
      const names: string[] = namesIn && namesIn.length === width
        ? namesIn : Array.from({ length: width }, (_, i) => `s${i}`);
      // TS side: each column is a child's univariate signal (T×1).
      const tsCoupling = coupleMesh(names.map((name, i) => ({ name, signal: samples.map((r) => [r[i]!]) })));
      // R side: the py/R serve-op (graceful skip when R absent).
      const r = await captureFor(root).coupleR({ samples, names });
      const rAvailable = r["r_available"] !== false;
      if (!rAvailable) {
        return { agree: null, rAvailable, note: "R unavailable — cannot compare (couple-r skipped)", edges: [] };
      }
      const rEdges = Array.isArray(r["edges"]) ? (r["edges"] as Array<Record<string, unknown>>) : [];
      const rHas = (from: string, to: string): boolean => rEdges.some((e) => e["from"] === from && e["to"] === to);
      const edges: Array<Record<string, unknown>> = [];
      let agree = true;
      for (let i = 0; i < names.length; i++) for (let j = 0; j < names.length; j++) {
        if (i === j) continue;
        const tsCoupled = (tsCoupling.te[i]?.[j] ?? 0) > 0;
        const rCoupled = rHas(names[i]!, names[j]!);
        const edgeAgree = tsCoupled === rCoupled;
        if (!edgeAgree) agree = false;
        if (tsCoupled || rCoupled) {
          edges.push({ from: names[i], to: names[j], ki: tsCoupled, r: rCoupled, agree: edgeAgree,
                       kiTe: tsCoupling.te[i]?.[j] ?? 0 });
        }
      }
      const disagreements = edges.filter((e) => e["agree"] === false).length;
      return {
        agree, rAvailable, edges, disagreements,
        note: agree
          ? `ki (Gaussian-CMI) and R (effective-TE) AGREE on all ${edges.length} directed edge(s) — the coupling reads honest`
          : `MISMATCH — ki and R disagree on ${disagreements} of ${edges.length} directed edge(s); the vessel's local read parts ways from the R reference`,
      } as unknown as Record<string, unknown>;
    };

    // The TS-hull coupleMesh capstone over an N-signal matrix (each column a child's univariate signal) —
    // whiten→couple→gate in one call. The `flow` couple cap-step reads it; the reading zeroes non-significant
    // edges (so a surviving `te[i][j] > 0` names a directed, significance-clean coupling).
    const coupleSignal = (samples: number[][], names: string[]): Record<string, unknown> => {
      const c = coupleMesh(names.map((name, i) => ({ name, signal: samples.map((r) => [r[i]!]) })));
      return c as unknown as Record<string, unknown>;
    };

    // The crystallize cap-step over an explicit signal: fold the matrix into occurrences — each cell a
    // (stratum=column, ordinal=sample, strength=value) attestation — and read whether the pattern FIXES into
    // shared grammar (born ACROSS the columns/strata ⊕ its recurrence rhythm re-locks). A lone column never
    // crystallizes (single-stratum → zero cross-stratum drive), the honest floor.
    const crystallizeSignal = (samples: number[][], names: string[]): Record<string, unknown> => {
      type Occ = { stratum: string; ordinal: number; strength: number };
      const occ: Occ[] = [];
      for (let t = 0; t < samples.length; t++) {
        for (let i = 0; i < names.length; i++) occ.push({ stratum: names[i]!, ordinal: t, strength: samples[t]![i]! });
      }
      const verdict = crystallize<Occ>(occ, {
        stratumOf:  (o) => o.stratum,
        ordinalOf:  (o) => o.ordinal,
        strengthOf: (o) => o.strength,
      });
      return verdict as unknown as Record<string, unknown>;
    };

    // AUTO-EXTRACTION (feature-gated): when a coupling verb rides a target sensorium but no explicit signal,
    // project the target's child streams into a matrix (extractSignalFromTarget). Empty today on every real
    // sensorium (no child lands a signal.json until the re-pour) → the verb sees empty samples and answers its
    // own honest no-signal, never fabricating a matrix. An explicit signal always wins (never overridden).
    const signalOrExtract = (samples: number[][], names: string[] | undefined, root?: string): { samples: number[][]; names?: string[] } => {
      if (samples.length > 0 || !root) return { samples, ...(names ? { names } : {}) };
      const ex = extractSignalFromTarget(root);
      return { samples: ex.samples, ...(ex.names.length ? { names: ex.names } : {}) };
    };

    const daemonImpl: DaemonVerbProvider = {
      captureSource: async (input) => {
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).capture(req);
      },
      sweep: async (input) => {
        // BULK backfill through the holder that owns the store — it discovers EVERY transcript and captures
        // each on its ONE warm stream (never a second holder). The routed sweep spine.
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).sweep(req);
      },
      analyze: async (input) => {
        // DETECT-ONLY change-point arms over the poured stream, through the holder that owns the store
        // (reuses its ONE content handle; blind to any ground-truth — the wall stays uncrossed).
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).analyze(req);
      },
      coupleR: async (input) => {
        // The R effective-TE coupling reference (coupling.R RTransferEntropy::calc_ete) over the passed
        // signal matrix — the py/R twin of `ki`, computed py-side behind the causal-island boundary.
        // Stateless: it couples `samples`, not any store, so the holder is only the pipe to the py serve-op.
        // AUTO-EXTRACT when a target rides without a signal (feature-gated; empty until the re-pour lands it).
        const { sensoriumRoot, samples, names, ...req } = input;
        const src = signalOrExtract(Array.isArray(samples) ? samples : [], names, sensoriumRoot);
        return await captureFor(sensoriumRoot).coupleR({ ...req, samples: src.samples, ...(src.names ? { names: src.names } : {}) });
      },
      forecast: async (input) => {
        // The R early-warning plane (ews.R critical-slowing-down forecast) over the passed signal matrix —
        // computed py-side behind the causal-island boundary; the holder is only the pipe to the serve-op.
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).forecast(req);
      },
      mismatch: async (input) => {
        // The ki↔R comparator — the ONE place that reaches both hulls (extracted to computeMismatch so the
        // `flow` runner reuses the same diff). A disagreement means the vessel's local read and the R
        // reference part ways on whether streams couple.
        // AUTO-EXTRACT when a target rides without a signal (feature-gated; empty until the re-pour lands it).
        const samples: number[][] = Array.isArray(input.samples) ? input.samples : [];
        const names = Array.isArray(input.names) ? input.names : undefined;
        const src = signalOrExtract(samples, names, input.sensoriumRoot);
        return await computeMismatch(src.samples, src.names, input.sensoriumRoot);
      },
      flow: async (input) => {
        // THE FLOW RUNNER — look the pet-named cap-stack up (flowSeedByPetname) and run each step routed by
        // hull. The daemon is the one seat that reaches both hulls, so it wires every instrument's handle:
        // crystallize + the coupleMesh capstone (TS), phase (the py rhythm serve-op), mismatch (the ki↔R
        // comparator), and the auto-extraction projector (a target's child streams → a signal-matrix,
        // feature-gated: empty until the re-pour lands child signals).
        const root = typeof input.sensoriumRoot === "string" ? input.sensoriumRoot : undefined;
        return await runFlow(
          {
            crystallize: (samples, names) => crystallizeSignal(samples, names),
            couple:      (samples, names) => coupleSignal(samples, names),
            phase:       (samples, names, r) => captureFor(r).phase({ samples, names }),
            mismatch:    (samples, names, r) => computeMismatch(samples, names, r),
            extractSignal: (r) => { const ex = extractSignalFromTarget(r); return { samples: ex.samples, names: ex.names, note: ex.note }; },
          },
          {
            ...(typeof input.petname === "string" ? { petname: input.petname } : {}),
            ...(Array.isArray(input.samples) ? { samples: input.samples } : {}),
            ...(Array.isArray(input.names) ? { names: input.names } : {}),
            ...(Array.isArray(input.targets) ? { targets: input.targets } : {}),
            ...(root ? { sensoriumRoot: root } : {}),
          },
        );
      },
      ki: async (input) => {
        // The Ki (氣) coupling verdict computed HERE in TS — the H¹-gated fuse over the ADDRESSED sensorium's
        // coupling cap (general: any sensorium that #has coupling.children answers; memory carries none). The
        // MCP `ki` tool reaches this daemon verb (routed-only; no python standalone computes the cohomology).
        const root = input?.sensoriumRoot ?? memorySensoriumDir();
        return readCoupling(root) as unknown as Record<string, unknown>;
      },
      li: async (input) => {
        // The Li (理) gluing verdict computed HERE in TS — the Robinson li-radius + H¹-gated fuse over the
        // ADDRESSED sensorium's OWN sheaf planes (general: any sensorium with ≥2 sheaf planes answers). The
        // default single-stream cover glues a nested-cover PLUMBING witness (flagged), never a health verdict.
        const root = input?.sensoriumRoot ?? memorySensoriumDir();
        return readCohere(root) as unknown as Record<string, unknown>;
      },
      jing: async (input) => {
        // The Jing (勁) coherence verdict computed HERE in TS — the li∘ki square over the ADDRESSED
        // child-host's lobes: EXTEND them to a reconciled self (ki fuse), RESTRICT back (li), read the
        // round-trip. Bare reads the MESH (who/authority/flow — the DreamNet-serving load-bearing host).
        const root = input?.sensoriumRoot ?? meshSensoriumDir();
        return readJing(root) as unknown as Record<string, unknown>;
      },
      refreshDerived: async (input) => {
        // RE-DERIVE the whole derived layer through the holder that owns the store — one command, serialized
        // on the capture pipe (queues between passes, never races the writer). `which` narrows to one.
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).refresh(req);
      },
      readRejim: async (input) => {
        // Read the landed rejim (rhythm/geology) plane through the holder that owns the store.
        const { sensoriumRoot } = input;
        return await captureFor(sensoriumRoot).readRejim({});
      },
      status: async (input) => {
        // The taxonomy over the holder's content store — reads the ONE handle the holder owns (no second client).
        const { sensoriumRoot } = input;
        return await captureFor(sensoriumRoot).status({});
      },
      worldline: async (input) => {
        // The fork-DAG rhizome read through the holder that owns the store (fresh worldline handle per-op).
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).worldlineDag(req);
      },
      kapae: async (input) => {
        // Mute a worldline branch + cascade across the content store, through the holder — serialized with
        // capture so the mutation never races the live writer (the one-owner discipline).
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).cascadeKapae(req);
      },
      unKapae: async (input) => {
        // Restore a muted worldline branch across the content store — the reverse of kapae, through the holder.
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).cascadeUnKapae(req);
      },
      planeRecord: async (input) => {
        // The cross-plane witness through the holder that owns the store (read-only, shared plane-query impl).
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).planeRecord(req);
      },
      placeStructurepalaceKapae: (turnKey, ended) => daemonVm.placeStructurepalaceKapae(turnKey, ended),
      subagentEdges: async (input) => {
        // The subagent edge CRUNCH moved to python (beside the transcript data) — route to the holder's
        // `subagent-edges` serve-op through the SAME sensorium-addressed capture pipe the other verbs use.
        const { sensoriumRoot, ...req } = input;
        return await captureFor(sensoriumRoot).subagentEdges(req);
      },
      worldlineCompare: (input) => daemonVm.worldlineCompare(input),
      worldlineTrajectory: (input) => daemonVm.worldlineTrajectory(input),
      // ── the DURABLE sensorium-lifecycle executors ─────────────────────────────────────────────────
      // These route over manifest.json alone (no store holder, no captureFor) — the SAME pure verb
      // functions the CLI-direct door drives, reachable over the daemon wire, where the reads answer the
      // MCP seat and the hand verbs answer a terminal's ask alone: they run only where the reactor (main, over the
      // delegate route) read the booked asker as a terminal (`cli`) and handed `hand: "hand"` on; each store
      // function re-reads that value itself, and no caller's approval value reaches this far (hitl-reads-a-hand).
      senseRoster: async () => ({ sensoria: rosterSensoria() }),
      senseInspect: async (input) => {
        const insp = inspectSensorium(input.name);
        if (!insp) throw new Error(`no sensorium named '${input.name}'`);
        return insp as unknown as Record<string, unknown>;
      },
      senseBuild: async (input) => buildEphemeralSensorium(
        input.name, input.halfLife !== undefined ? { halfLife: input.halfLife } : {},
      ) as unknown as Record<string, unknown>,
      senseReconcile: async (input) => {
        // --all re-settles every sensorium; else one by name (the pure reducer writes only on change).
        if (input.all) return { all: reconcileAllSensoria() } as unknown as Record<string, unknown>;
        if (!input.name) throw new Error("reconcile wants a sensorium name (or all)");
        return reconcileSensorium(sensoriumDir(input.name)) as unknown as Record<string, unknown>;
      },
      sensePromote: async (input) => {
        // in-loop human graduation — one-way by intent → a hand verb; the store function re-reads the hand itself.
        return promoteSensorium(
          input.name, input.hand, input.storeSwap ? { storeSwapTarget: input.storeSwap } : {},
        ) as unknown as Record<string, unknown>;
      },
      senseRetire: async (input) => {
        // a JUDGED deaccession (grounds required; move-not-delete) → a hand verb.
        return retireSensorium(input.name, input.grounds, input.hand) as unknown as Record<string, unknown>;
      },
      senseUnRetire: async (input) => {
        // a restore re-lights what the house treats as live → a hand verb, as its retire.
        return unRetireSensorium(input.name, input.hand) as unknown as Record<string, unknown>;
      },
      sensePurge: async (input) => {
        // the irreversible byte GC → a hand verb. purgeSensorium ITSELF guardHitls (defense-in-depth) and refuses
        // a live sensorium (only a tombstone GCs), so the hand rides through as the reclaim authority.
        return purgeSensorium(input.name, input.hand) as unknown as Record<string, unknown>;
      },
    };
    const telemetryImpl: TelemetryProvider = {
      writeback: (wing, opts) => {
        try {
          const r = writebackWing(wing, opts);
          return { wing, ...r };
        } catch (err) {
          if (err instanceof TelemetryUnavailable) throw new Error(`lar-telemetry unavailable: ${err.message}`);
          throw err;
        }
      },
    };
    pendingVerbContribution = await composeVerbPlane([
      mempalaceProviderCap(mempalaceImpl),
      formPalaceProviderCap(formImpl),
      daemonVerbProviderCap(daemonImpl),
      telemetryProviderCap(telemetryImpl),
      recallVerbCap(),
      telemetryVerbCap(),
      captureVerbCap(),
      worldlineVerbCap(),
    ]);

    return { workerEa: daemonVm.workerEa, mountMainVerbs: daemonVm.mountMainVerbs, resolveBinding: daemonVm, answers: daemonVm.answers };
  };

  // Thin main verb plane. Every daemon verb that touches the catalog / recipe /
  // residency lives in the worker (wireWorkerVerbs) — the daemon holds ACCESS to
  // all bags there and writes-then-syncs, never reaching into a mounted wiki. Main
  // keeps only what rests on main itself: acts placed in a wiki's island, and residency
  // stats (a read of the main-resident manager).
  /** Every standing wiki whose recipe grants a disk mirror. */
  const mirroredWikis = (): string[] => (vmManager?.inspect() ?? []).map(({ wikiId }) => wikiId).filter((wikiId) => (vmManager.mirrorBagsOf(wikiId) ?? []).length > 0);
  const wireVerbs: VesselOrchestration<VesselIslandPool>["wireVerbs"] = (registry, assembly) => {
    seedVesselDefaults(registry);
    // The verbs stand once and each call reads the worn hat's own handlers.
    promoteVerbsStand = promoteHandlers !== null;
    for (const name of Object.keys(promoteHandlers ?? {})) registry.register(name, (args) => {
      const handler = promoteHandlers?.[name];
      if (!handler) throw new PromoteRefused("no-face-worn", "no face's promote panel stands here now; wear a face, then ask again");
      return handler(args);
    }, { summary: name, surfaces: [] });
    // THE SHORE'S ROSTER: every island that mounts a disk shore, so a count over the shore asks them all. The daemon island
    // leads; each standing wiki whose recipe grants a mirror follows, under the name its flush part wears. `hats` names each lit hat's
    // island by its handle index, for a caller that holds only the number.
    registry.register("shore-islands", async () => ({ islands: ["daemon", ...mirroredWikis().map((wikiId) => `wiki:${wikiId}`)], hats: Object.fromEntries([...hatKeyIds].map(([n, keyId]) => [n, `wiki:${hatWikiId(keyId)}`])) }));
    // wiki-act places slot-targeted residency verbs in the slot's wiki.
    // Promotion from a working slot stays in that slot's wiki island.
    registry.register("wiki-act", async (args, ctx) => {
      // THE INNER VERB ROUTES AS A STRING OR REFUSES, never coerced: the socket's per-op hand gate reads the same field strictly.
      const verb = routingString(args, "verb", "wiki-act");
      if (verb === "") throw new VerbRefusal(ROUTING_ARG_MALFORMED, `${ROUTING_ARG_MALFORMED}: wiki-act names the verb it carries (\`verb\`)`);
      // NO NESTING: a wiki-act carries a wiki's verb, never another wiki-act, so no envelope wraps one past a gate that reads one level.
      if (verb.toLowerCase() === "wiki-act") throw new VerbRefusal(ROUTING_ARG_MALFORMED, `${ROUTING_ARG_MALFORMED}: wiki-act carries a wiki's verb, never another wiki-act`);
      const innerArgs = routingObject(args, "args", "wiki-act");
      const destination = innerArgs["to-bag"] ?? innerArgs["bag"];
      // The daemon wiki stands on the daemon's own reach, never a wiki island, so its slots route nowhere.
      const slot = (bag: string): boolean => /^lar:\/\/\/ha\.ka\.ba\/wikis\/[^/]+\/(?:temp|draft|personal|working)$/.test(bag) && wikiSlugOfBag(bag) !== "daemon";
      const wikiVerb = verb === "LOAD" || verb === "MOVE" || verb === "COPY" || verb === "ADD";
      const destinationWiki = wikiVerb && typeof destination === "string" && slot(destination)
        ? wikiSlugOfBag(destination) : null;
      const source = innerArgs["from-bag"];
      const sourceWiki = verb === "MOVE" && typeof source === "string" && slot(source)
        ? wikiSlugOfBag(source) : null;
      const target = typeof args["wiki"] === "string" && args["wiki"]
        ? args["wiki"] : sourceWiki ?? destinationWiki;
      // NO WIKI STANDS FOR THE WHOLE VESSEL: each terminal and tab reads its own, so an act that names none refuses here.
      if (target === null) throw new VerbRefusal(ROUTING_ARG_MALFORMED, `${ROUTING_ARG_MALFORMED}: wiki-act names the wiki it acts in (\`wiki\`), or a bag that belongs to one`);
      // THE TW5 DOCS LIBRARY TAKES NO WRITE: neither as the wiki an act lands in, nor as its destination or source bag.
      for (const name of [target, destination, source]) refuseTw5DocsWrite(typeof name === "string" ? name : null, "wiki-act");
      // An unworn hat's daemon wiki answers its own face, at the door that reads who asks. This road names no face, so it carries the shore alone.
      if (hatOfWikiId(target) !== null && verb !== SHORE_VERB) throw new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: ${verb}: ${target} takes this act from its own face; wear that face first`);
      const activation = await wikiActivation.ensureActive(target);
      if (!activation.ok) throw new Error(`wiki-act: ${activation.cause}: ${activation.detail}`);
      return vmManager.placeWikiVerb(target, {
        verb,
        args: innerArgs,
        requestedBy: ctx.invocation.requestedBy,
        // The asker this vessel's door read rides into the island (the shore's hand acts read it there).
        ...(ctx.asker ? { asker: ctx.asker } : {}),
      });
    });
    registry.register("wiki-render-out", async (args, ctx) => {
      const recipe = args["recipe"];
      if (typeof recipe !== "string" || recipe === "default") throw new Error("render-workspace-unbound: name a selected wiki with a disk workspace");
      if (args["target"] !== undefined) throw new Error("render-output-visit-refused: output cannot visit another face");
      // The island's reader and output grant answer first: nothing on disk resolves, mints or lays before the cap check passes.
      const prepared = await islandAsk(daemonHolder)((ports) => askIslandVerb({
        ...ports, verb: "wiki-render-out-prepare", args: args as Record<string, unknown>, requestedBy: ctx.invocation.requestedBy, requestId: newRequestId(),
      })).answer;
      const files = prepared["files"];
      if (!Array.isArray(files)) throw new Error("render-output-substrate-refused: the island answered no prepared files");
      const workspace = await renderWorkspaceOf(recipe);
      if (!workspace) throw new Error(`render-workspace-unbound: wiki ${recipe} holds no bound workspace`);
      return { ...publishWikiRender({ workspace, hearth: larHearthHome(), tracked: trackedTreeRoots(daemonBagsDir(), dirname(larHearthHome())), files: files as RenderFile[],
        skipped: Array.isArray(prepared["skipped"]) ? prepared["skipped"] as string[] : [], overwrite: args["overwrite"] === true }) };
    }, { summary: "Publish native wiki render output inside the selected wiki's bound workspace.", surfaces: ["cli"] });
    registry.register("residency", makeResidencyStatsReactor({ residency }));
    // THE STORE'S DOOR TABLE — `lares nexus kapae/posture/admit-take`, and every other store-touching verb run
    // here while this vessel stands, against the Repo its peers sync, so no second Repo ever writes beside this
    // one. (`lares host` and `lares walk` ride the custody door: their entries rest sealed, and their acts read the
    // store and the dial this composition lends them, so a roll still reaches its walkers with no restart.) `afterRoll`
    // (above) serves as the one after-write hook every entry that lands a board or a practice joint fires; the
    // entries reach the refold, and no standalone CLI-dialed verb does.
    // THE HOUSE'S FLOOR MOVED (a checkout re-cut that moved, or an accept): the vessel rewrites the entry naming the floor each
    // recipe mounts (the daemon and every island the pool holds) in the floor document every island syncs, and each island
    // swaps itself on that document's change (`publishFloorMounts`). An entry whose floor moves the code its island booted
    // mounts at the next boot: that island carries the reboot alert, and the herm wiki keeps one durable proposal (F8).
    // SUPERSEDED FLOORS LEAVE ON THE FLOOR'S OWN EVENT (lar:///floor.indexes.leave-when-superseded; kīnā cas-sweep-never-paced):
    // once the floor moves (the boot's cut stands, a re-cut or an accept publishes), every floor member (manifest, offering and
    // its plugin blobs, record index, envelope) no held floor reaches leaves the runtime CAS, on the house's own roll and never
    // on a realm feed. The held floors: each mount entry, each accept with its base and prior, and the house pointer; genesis
    // and every member this life staged stay through the protect set, a standing pin holds its own, and a record reference
    // holds its cid. A torn genesis withholds the collect.
    // THE DOORS OPEN FIRST: the collect reads git and the whole cache on the thread every door answers on, so it begins once the
    // vessel serves its callers, and it breathes between one floor's hold and the next.
    let floorReach: ReadonlySet<string> = new Set();
    const canonBases = async (): Promise<Map<string, string> | null> => hermEditBases(repo, (await readDaemonDoc()).doc());
    let floorCollect: Promise<void> = opts.doorsOpen ?? Promise.resolve();
    const collectFloors = (): Promise<void> => {
      floorCollect = floorCollect.then(async () => {
        // EVERY HELD FLOOR RESTS IN GIT BEFORE THE COLLECT READS THE CACHE (held-git.ts): each accept's manifest, its local base and
        // the prior it keeps for a red revert, with their closures, under `refs/held/floor/<manifest>`. A miss names class and cid.
        const floorsOf = (stateDoc: LarDoc | undefined): string[] => { const houseCid = house.cid(); return [...new Set([...floorsHeldOf(assembly.islandHandle.doc(), stateDoc), ...drawnOver, ...(houseCid ? [houseCid] : [])])]; };
        const census = heldCensus(), holds = new Map<string, HoldReading>();
        // THE CANON A FOLDER WAS DRAWN OVER STAYS while the folder's closing line names it: a house founded again reads the herm's edits
        // back in against it. A floor no home holds whole keeps nothing here and never stalls the collect.
        const drawnOver = wikiLeavesOf(larHouseRoot(), null).filter((l) => l.slug === HERM_WIKI_SLUG).flatMap((l) => canonDrawnOver(l.dir, CANON_EDITS) ?? [])
          .filter((m) => { const short = holdNamed("floor", m, [m], heldHomes, undefined, census).missing.length; if (short > 0) console.warn(`[floor] the herm's folder lay over canon ${m.slice(0, 12)}…, whose ${short} member(s) rest in no home here`); return short === 0; });
        const hold = (m: string): void => { if (!holds.has(m)) holds.set(m, holdNamed("floor", m, [m], heldHomes, undefined, census)); };
        for (const m of floorsOf((await readDaemonDoc()).doc())) { hold(m); await new Promise<void>((next) => { setImmediate(next); }); }
        // Every await comes first, so the held floors, the protect set and the walk read one moment the JS turn holds whole; a
        // floor that came to be held while the holds above breathed takes its hold here.
        const references = casReferences([...(await assembly.composite.entries())]);
        const bases = await canonBases();
        if (bases === null) { console.warn("[floor] the herm's edits will not read: superseded floor members stay"); return; }
        const stateDoc = (await readDaemonDoc()).doc();
        const genesisHeld = genesisProtectSet(genesisDir, assembly.islandHandle.doc());
        if (genesisHeld === "unreadable") { console.warn("[floor] the genesis protect set will not derive: superseded floor members stay"); return; }
        const floors = floorsOf(stateDoc);
        for (const m of floors) hold(m);
        // A CANON VERSION A LIVE EDIT NAMES STAYS (`refs/held/base/<cid>`): the edit meets the moved canon against it, here or on a device
        // that asks for it later. It leaves once no edit names it. Edits this vessel cannot read keep every member.
        for (const cid of bases.keys()) holds.set(cid, holdNamed("base", cid, [cid], heldHomes, undefined, census));
        releaseHeld(heldHomes.realmRoot, "base", bases.keys());
        const held = floors.map((m) => holds.get(m)!);
        const refusal = heldCensusRefusal(held, heldHomes);
        if (refusal !== null) console.warn(`[floor] ${refusal}`);
        // RELEASE FOLLOWS THE PIN (held-git.ts `settleFloorHolds`): the live set reads whole here (the floor document, the
        // daemon's accepts with base and prior, the house pointer, the genesis floor, and every release the publication board
        // carries); each staged floor it names carries to its floor ref, and each floor ref outside it leaves, with no clock asked.
        // A floor staged and still unpinned rests under its staging ref while a stager it names stands, and leaves once the
        // kernel witnesses every one gone (exited, recycled, another boot, or another pid namespace: the container a raise
        // replaced), so the boot's own collect sweeps what older raises staged; no await parts this read from the settle, so a pin
        // a gone stager wrote reads here. An unread board or a missed census settles nothing.
        const genesisFloor = genesisFloorCidOf(assembly.islandHandle.doc());
        const board = publicationHandle?.doc();
        if (refusal === null && board !== undefined) {
          const { released, abandoned } = settleFloorHolds(heldHomes.realmRoot, [...floors, ...(genesisFloor ? [genesisFloor] : []), ...boardReleaseManifests(board)]);
          if (released.length > 0) console.log(`[floor] ${released.length} superseded floor ref(s) left the holding realm's git`);
          if (abandoned.length > 0) console.log(`[floor] ${abandoned.length} staged floor ref(s) whose stager left unpinned left the holding realm's git`);
        }
        const r = collectSupersededFloors({ casDir: cidDir, floors, protect: new Set([...genesisHeld, ...sweepProtect, ...bases.keys()]), references, pins: readCasPins(cidDir), currentLife: storeClaim.life });
        floorReach = r.reach;
        if (r.withheld) console.warn(`[floor] superseded floor members stay: ${r.withheld}`);
        else if (r.collected.length > 0) console.log(`[floor] ${r.collected.length} superseded floor member(s) left the CAS · ${r.kept.length} held`);
      }).catch((e: unknown) => { console.warn(`[floor] the superseded floor collect faulted: ${(e as Error)?.message ?? e}`); });
      return floorCollect;
    };
    const publishHouseFloor = async (): Promise<FloorMountMove[]> => {
      const slugs = [DAEMON_WIKI_SLUG, ...vmManager.inspect().map((w) => w.wikiId)];
      const moves = await publishFloorMounts(assembly.islandHandle, slugs, (slug) => {
        const { attempt: _attempt, ...args } = floorArgsFor(slug, () => assembly.islandHandle.doc());
        return vesselFloorCid(args);
      });
      const read = async (cid: string): Promise<Uint8Array | null> => readVerifiedCasBlobFromFs(cid, cidDir);
      const codeMoved = moves.find((m) => m.from !== null) ? await Promise.all(moves.map((m) => floorCodeMoved(m.from, m.to, read))) : [];
      const moved = moves.find((_m, i) => codeMoved[i] === true);
      if (moved) {
        const remount = floorRemountDecision({ floorSwap: false }, moved.to) as Extract<FloorRemount, { act: "alert" }>;
        await proposeRestand(hermDoors.restand, remount, (line) => console.warn(line));
      }
      void collectFloors();
      return moves;
    };
    houseFloorEntries = publishHouseFloor;
    // THE LIBRARY TENDS ITSELF AT EACH STAND, once the house answers (no island waits on it; the pools' heal founded its tree before
    // any mount): every shelf scanned, each line pinned to the commit carrying its body and verified against git, a lost projection
    // written back, one commit where a byte moved (lar:///library.tends.its-shelves).
    const tendShelves = (): void => {
      try {
        const tended = tendLibrary();
        if (tended.why) console.log(`[library] ${tended.why}`);
        if (tended.committed) {
          console.log(`[library] the tend committed ${tended.committed.slice(0, 12)}`);
          // A BAG'S FREEZE IS KAIROS: the tend froze shelf bodies into the library realm's git, so the realm names a `freeze` and
          // kilo's `offering` pass asks the fold over every body offered since (the fact lands once the herm door binds).
          void offering.kairos(RECEIVING_REALM, "freeze", tended.committed);
        }
        for (const k of tended.kinds) {
          const named = ([["pinned", k.pinned], ["bodied", k.bodied], ["projected", k.projected], ["drift", k.drift], ["unindexed", k.unindexed], ["orphans", k.orphans], ["unpinned", k.unpinned]] as const)
            .filter(([, l]) => l.length > 0).map(([w, l]) => `${w} ${l.join(", ")}`);
          for (const b of k.broken) named.push(`broken ${b.name}: ${b.why}`);
          if (named.length > 0) console.log(`[library] ${k.kind}: ${named.join(" · ")}`);
        }
      } catch (e) { console.warn(`[library] the tend faulted: ${e instanceof Error ? e.message : String(e)}`); }
    };
    // THE HOUSE ANSWERS, THEN CLEANS: nothing in the start reads what the floors older lives cut leave behind, so they leave once
    // the daemon island answers verbs. A composition that never gets there cleans nothing; the next one does.
    void islandAnswers().then(async () => { await collectFloors(); tendShelves(); }, () => {});
    // THE LOAD BILL LANDS IN THE HERM through the herm's write door (`hermDoors.loadBill`: the daemon's `tiddler-put`, `recipe: "herm"`;
    // the herm wiki island holds no such verb), once the pools stand armed (progress, never a clock): every fact the boot meter
    // holds, then each new one.
    void poolsArmedNow.then(() => loadBill.bind(hermDoors.loadBill));
    // THE OFFERED RECORDS LAND through the same door once the pools stand armed; then the stand's ONE offering act, the recovery
    // read: each offering no fold carries whose record a crash dropped takes its record again, so the next kairos folds it. The
    // stand folds nothing itself (lar:///offering.folds.at-kairos).
    void poolsArmedNow.then(() => offering.bind()).then(() => offering.recover()).then((laid) => {
      if (laid.length > 0) console.log(`[offerings] the stand recovered ${laid.length} offered record(s) a crash dropped`);
    }, (e: unknown) => { console.warn(`[offerings] the recovery read faulted: ${e instanceof Error ? e.message : String(e)}`); });
    const doors = storeDoorReactors({
      storageDir, sealHome, repo, catalogUrl: assembly.catalogHandle.url,
      casDir: cidDir, restartWiki: reloadWikiAfterVerb, placeDoc: async () => (await readDaemonDoc()).doc(),
      onRolled: afterRoll,
      // A FLOOR ACCEPT REACHES EVERY ISLAND BY ITS ENTRY (floor-design §4, §14 Q2), as the checkout re-cut does: the vessel
      // rewrites the floor each recipe mounts now (`vesselFloorCid`: a checkout house keeps its checkout floor), and the daemon
      // island and every live wiki swap on the floor document's change. No vessel restarts itself.
      floorSwap: async () => publishHouseFloor(),
      // THE SETTLE DOOR (step-5b §N): a checkout write reads as followed once the daemon's floor entry names a floor whose index
      // carries the record; the entry's change event decides, and the caller's leaving ends the hold.
      floorSettle: (ask, signal) => holdFloorSettle({
        handle: assembly.islandHandle, slug: ask.recipe, title: ask.title, cid: ask.cid,
        resolveByCid: async (cid) => readVerifiedCasBlobFromFs(cid, cidDir), ...(signal ? { signal } : {}),
      }),
      // Every accept write passes this composition's floor key: a locked hearth reads its accepts and writes none; a herm writes none.
      floorKey: floorKeyRefusal,
      // The hand's store records rest in the vessel's sealed custody entry (`hand-store-wiki`), never in a document.
      handStoreWiki: custodyHandStoreWiki(),
      // PŪLAMA HEARS THE LEI: each lei act's face board lands in the herm's state layer through the herm's write door, as the
      // restand proposal rides (kilo's pulama pass).
      leiBoard: hermDoors.leiBoard,
      // A KEEP THAT BEGAN names the keep as kairos for each realm holding a git store, so kilo's `offering` pass asks the fold.
      keepBegun: (cut) => {
        let pets: string[] = [];
        try { pets = readdirSync(larRealmsHome()).sort(); } catch { /* no realm stands yet */ }
        for (const pet of pets) void offering.kairos(pet, "keep", cut);
      },
      // The key side of a removal answers a SOVEREIGN vessel alone: the facts read the sealed roster, and a
      // floor's island holds no veil.
      ...(sovereign ? { seatDuties: (facts) => askSeatDutiesAsVessel(facts).answer } : {}),
      // The operator's road reads the fleet this vessel wears, as the fold's settle does (road `T34`).
      wornFleet: () => wornFleetOf().worn,
      // The face this composition wears (lit and proved): a stage read answers `worn` off it.
      mountFace: () => mountFace,
      // The relation each lit face stands proved under (the worn face's and every lit sibling's): a stage read names it, so a
      // lit face whose stage will not read here still names the relation its root carries.
      // It reads the composed set's own test (`composedOrdinals`): the actor reads lit, and a sibling's own place session stands.
      composedRelation: (ordinal: number) => provedComposedRelation(ordinal, {
        mount: mountFace, wornRelation: wornLit()?.proof?.relation ?? null, composed: (o) => faceLife.state(o).kind === "lit",
        siblings: [...siblingFaces].map(([group, f]) => ({ ordinal: f.ordinal, relation: f.relation, session: siblingSessions.get(group)?.cell.session() != null })),
      }),
      // A face's local canon `bags/daemon-<F>`, named by the vessel's fixed-title state: a kahua lift reads its staged entry there.
      faceCanon: faceCanonThroughState(repo, readStateDoc),
      // A face founded on this standing composition lights beside the worn one at its birth.
      ...(sovereign ? { lightFace: async (handleIndex: number) => { await lightFace(handleIndex); } } : {}),
      // The floor cut and the offer's retire read canon as the daemon island mounts it.
      canon: (args) => {
        if (!daemonVm) throw new Error("the daemon island does not stand yet");
        return islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb: "canon-layer", args: { ...args }, requestedBy: `0x${wornAtomKey()}`, requestId: newRequestId() })).answer as unknown as Promise<CanonLayerAnswer>;
      },
      // A feed asks the island's `realm-feed` as the face, from this thread, over the host channel.
      askIsland: (verb, args, requestedBy, requestId) => {
        if (!daemonVm) throw new Error("the daemon island does not stand yet");
        return islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb, args, requestedBy, requestId })).answer;
      },
    });
    registerStoreDoorReactors(registry, doors);

    // realm-bag — REGISTER a bag this vessel's steward keeps on the realm's shared CRDT (realm-bag-brief): the
    // record `{ bagUri, docUrl, keptBy, readTier }` sealed by the key the acting face (`face`, else the one face standing open) presents to the
    // realm's Nexus, landed on the realm doc, and announced on the realm-announce board as `{ bagUri, keptBy }` alone. The
    // steward door holds the whole verb (`realm-steward`): it picks the signer, and it never reaches a root.
    // The verb names its realm (`args.realm`); an act in a cabal realm stands the vessel there.
    registry.register("realm-bag", (args) => runRealmBag({
      plane: realmPlane, args,
      registryDocs: () => [assembly.islandHandle.doc(), assembly.catalogHandle.doc()],
      reverdict,   // the realm gate's standing set grew — a member peer's cached verdict on that bag's doc moves
    }));
    // realm-bags — the STANDING registrations a realm carries (counted and folded; an equivocal bag never
    // lists): the realm the verb names, or the charter-derived realm with none named. Verdict-free: it reads
    // the realm doc as-of-last-sync, and a read never enters a realm.
    registry.register("realm-bags", (args) => runRealmBags({ plane: realmPlane, args }));

    // nexus-rekey — the resource's own charter quorum signs its lease advance under its verified seal
    // lineage. The vessel's atom signs nothing here; each held seat signs only through its custody door.
    registry.register("nexus-rekey", async (args) => {
      const resource = typeof args["resource"] === "string" ? (args["resource"] as string) : "";
      if (!resource) throw new Error("nexus-rekey: `resource` required (the lease resource id to roll)");
      const named = typeof args["nexus"] === "string" ? args["nexus"] as string : undefined;
      const atom = hats.worn()?.atom;
      if (!atom) throw new Error("face-not-named: nexus-rekey needs a selected face atom");
      const charter = await leaseCharterOf({ repo, vesselKey: atom.key, sealHome, resource,
        ...(named ? { named } : {}) });
      const held = await selectHeldQuorumSigners(charter.roster, (count, threshold) =>
        new Error(`nexus-rekey: seats-not-held: ${count} of ${threshold} charter seats held`));
      const r = await rollQuorumLeaseOnBoard(await readStateDoc(), resource,
        { lineage: charter.lineage, signers: held.map((s) => ({ key: s.verifyingKey, sign: s.sign })) });
      return { verb: "nexus-rekey", nexus: charter.nexus, ...r };
    });

    // THE ISLAND'S DOOR TO ITS SEALED VALUES: the `cad/` tier rests beneath the island's rest grant, its one owner, so the
    // vessel reads a sealed value or the held set by asking the island (`sealed-value`, `sealed-held`), never the tier's files.
    const askSealedTier = (verb: "sealed-value" | "sealed-held", args: Record<string, unknown>): Promise<Record<string, unknown>> =>
      islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb, args, requestedBy: `0x${wornAtomKey()}`, requestId: newRequestId() })).answer;

    // nexus-reshare — the immune keel's RE-SHARE tooth: the sealed bodies this hearth HOLDS (the island's cad tier, named
    // through its door). The vessel holds no carriage channel to announce `cas-have` over: the herm relay
    // carries drops alone (lar:///ha.ka.ba/lararium/node/carry-bundle), so the tooth names the held set and
    // announces nothing. The PUBLIC FLOOR re-announce rides the read-face's own Ea breath (the signed monotone
    // pointer re-issues each TTL/2), so a static floor never reads stale.
    registry.register("nexus-reshare", async () => {
      const held = (await askSealedTier("sealed-held", {}))["cids"];
      return { verb: "nexus-reshare", held: Array.isArray(held) ? held.length : 0, announced: 0 };
    });

    // cas-sweep + the sweep's WAKE — the ONE production caller of `casSweep` (node-cas): the reference count derives
    // off this composite, the cadence off the realm's OWN pace (the mesh-cabal feed on the daemon board), never a calendar.
    // THE PROTECT SET GOVERNS A DELETION, so a torn manifest must not read as an absent one. An empty set
    // says "nothing here needs protecting" and the sweep acts on it — folding an unreadable manifest into
    // one would strip the engine and plugin blobs of their only guard and let the vessel eat its own
    // genesis. A manifest that stands and will not read withholds the sweep entirely; an ABSENT manifest
    // keeps its empty set, because a vessel holding no manifest holds no genesis blobs to lose.
    // The STORED oracle island joins the set: the vessel reloads it under its fixed doc id and serves grammar and
    // floor from the blobs it names, blobs a rebuilt image's seed need not name. The set reads the union.
    const genesisProtect = genesisProtectSet(genesisDir, assembly.islandHandle.doc());
    if (genesisProtect === "unreadable") {
      console.warn("[cas-sweep] the genesis seed or the stored floor island stands but will not derive — withholding the sweep. Nothing sweeps until both read, so no genesis blob can age out unprotected. Repair or remove the malformed seed.");
    } else {
      // `storeClaim.life` stands on every vessel-held claim: the life THIS vessel's claim minted (step 0, above).
      // Each sweep takes it, so a `held=true` pin reads against the life that stands, never a re-read of disk.
      const life = storeClaim.life;
      // THE REALM'S CLOCK RIDES THE DAEMON DOCUMENT (its board): each change of that document wakes one read of the pace.
      const sweep = installCasSweep({ registry, casDir: cidDir, paceCell: realmPaceCell, onRealmChange: (wake) => { let off = (): void => {}; let left = false; void readDaemonDoc().then((h) => { if (left) return; h.on("change", wake); off = () => { h.off("change", wake); }; wake(); }, () => {}); return () => { left = true; off(); }; }, references: () => assembly.composite.entries(), protect: (() => { for (const cid of genesisProtect) sweepProtect.add(cid); return sweepProtect; })(), pins: () => readCasPins(cidDir), currentLife: () => life, realmClock: async () => { const doc = (await readDaemonDoc()).doc(); const realm = hats.worn()?.mount.meshCabalDocIdHex ?? null; return realm && doc ? realmMaintenanceFromBoard(doc, realm) : null; }, log: (line) => console.log(line),
        // THE STAND PACES ONE SHED (kīnā cas-sweep-never-paced), after the census's held-refs ingest above: a blob that rested
        // before this life leaves the replica cache only where git re-derives it (the census's own homes ~ held refs, the shipped
        // genesis, the checkout's genesis history ~ then offerings and the library's heads) and no live record, genesis cid or pin
        // names it; a blob git cannot re-derive stays. The floors' own collect runs first, so every member a held floor reaches stays too.
        stand: { rested: restedBeforeLife, after: islandAnswers().then(() => floorCollect), keeps: () => floorReach, rederives: (() => {
          const census = heldRederives(heldHomes), offered = offeredBlobReader(larRealmsHome()), library = libraryBlobReader(larRealmsHome());
          return (cid: string): boolean => census(cid) || offered(cid) !== null || library(cid) !== null;
        })() } });
      stood.push({ what: "the CAS sweep's realm subscription", down: () => sweep.stop() });
    }

    // cas-fetch — the fetch door's explicit READ: resolve a cid through the vessel's door (local `cid/` first,
    // then the Herm's public shore, verified, write-through). The verb IS a read, so fetch-on-read holds
    // it; it fabricates nothing — a miss everywhere answers `held:false` and the pointer stays PENDING.
    registry.register("cas-fetch", async (args) => {
      const cid = typeof args["cid"] === "string" ? (args["cid"] as string) : "";
      if (!cid) throw new Error("cas-fetch: `cid` required");
      const reading = await casFetchReading(cid, { cidDir, corpusCasDir }, resolveCid);
      return { verb: "cas-fetch", cid, ...reading, door: hermShore ? "herm-shore" : "local-only" };
    });

    // cad-seal — REGISTER a carrier body the content-key holder sealed. The holder lives in the daemon island,
    // beside this vessel's key seat (lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store): the island's
    // `sealed-seal` verb seals a body under its BAG's content key and rests the ciphertext in the island's `cad/` tier, so
    // no bare key crosses the island's port. This verb then takes the sealed ADDRESS, reads its bytes through the island's
    // door (`sealed-value`) and registers it: the
    // sealed set, its scope sidecar and the discovery announce. The charter names only the SCOPE the sealed block
    // registers under, which the carry lane's own gates read. FAIL-CLOSED: at the floor, with no seated charter,
    // or for an address whose bytes do not rest sealed in the tier, the act refuses by name and registers nothing.
    // A caller runs the two verbs in turn, as `lares edge settle` runs its three.
    registry.register("cad-seal", async (args) => {
      if (!sovereign) throw new Error("cad-seal: this vessel rests at the floor, so no content key opens — unlock it with `lares wear` (nothing registered)");
      // The scope comes off the VERIFIED lineage (`foundingRoster`): a charter whose chain does not verify, or
      // whose head does not bind its seated keys, names no head, so no scope stands and nothing registers.
      const charter = readNexusDoc(sealHome);
      const nexusAid = nexusAidOf(charter);
      const headEpochCid = foundingRoster(charter).sealEpochCid || null;
      if (!nexusAid || !headEpochCid) throw new Error("cad-seal: no verified charter epoch stands here, so no Nexus names the sealed block's scope — seat one with `lares nexus seal seat` (nothing registered)");
      const cid = typeof args["cid"] === "string" ? (args["cid"] as string) : "";
      if (!cid) throw new Error("cad-seal: `cid` required — the `blake3:` address the island's `sealed-seal` verb answered");
      const value = await askSealedTier("sealed-value", { cid });
      const registered = registerSealedCarrier({
        registry: sealRegistry,
        sealed:   value["held"] === true && typeof value["sealed"] === "string" ? new Uint8Array(Buffer.from(value["sealed"], "base64")) : null,
        cid,
        scope:    { nexusAid, epochCid: headEpochCid },
        tracker:  casBagTracker,
        self:     vesselIdentity.verifyingKey,
      });
      // Every field may cross this boundary: the address, the docId and the scope. No key rides the answer.
      return { verb: "cad-seal", cid: registered.cid, docId: registered.docId, nexusAid: registered.nexusAid, epochCid: registered.epochCid, sealed: sealRegistry.seal.isSealedPlane(registered.docId) };
    });

    // ── The wiki-SWITCHER surface (the FACE over the activation cap) ──────────────
    // The LIVE chokepoint (the boot reads a face's home preference at light): a reference ACTIVATES
    // the grain (resolveWikiSpec wakes ANY registered wiki cold, single-flight). node is
    // headless — no #projection surface to flip — so a switch here is pure activation.
    registry.register("wiki-switch", (args) => wikiSwitchVerb(args, { activation: wikiActivation, pool: vmManager, holder: () => litHolder() }));
    // wiki-hold / wiki-release — the worn face's HOLD LIST over the vessel's one hold budget. The face's own record
    // (`$:/config/lares/hold` in its daemon wiki) names what it holds; a full budget refuses `hold-full` and drops no hold.
    // A hold exempts the wiki GRAIN from cooling in the collector.
    // The holder rides the lit worn face's own group, never a shared ordinal; the anon floor holds none and refuses by name.
    const litHolder = (): string | null => { const hat = wornLit(); return hat ? `face-${hat.group}` : null; };
    const wikiHolder = (verb: string): string => {
      const holder = litHolder();
      if (holder === null) throw new VerbRefusal("hold-floor-refused", `hold-floor-refused: ${verb} needs a lit face; the anon floor carries no wiki holds, so wear a face and ask again`);
      return holder;
    };
    // The record's read-modify-write rides one queue, so two racing holds each read the other's landing before they write.
    let holdWrites: Promise<void> = Promise.resolve();
    const writeHoldList = (change: (slugs: readonly string[]) => readonly string[]): Promise<void> => {
      const run = holdWrites.then(async () => {
        const slugs = change(readHoldList(await faceRecords.read(HOLD_LIST_TITLE)));
        await faceRecords.write(HOLD_LIST_TITLE, holdListFilter(slugs));
      });
      holdWrites = run.catch(() => {});
      return run;
    };
    registry.register("wiki-hold", async (args) => {
      const slug = routingString(args, "slug", "wiki-hold");
      if (!slug) throw new Error("wiki-hold: `slug` required");
      const holder = wikiHolder("wiki-hold");
      await holdBudgetCell.refresh();   // the herm's word first, so a budget it moved grants this hold
      const held = await wikiActivation.hold(slug, holder);
      if (held.ok) await writeHoldList((slugs) => holdListWith(slugs, slug));
      return { verb: "wiki-hold", slug, held: held.ok, ...(held.ok ? {} : { cause: held.cause, detail: held.detail }), holds: [...wikiActivation.held(holder)], budget: wikiActivation.grant.holdBudget };
    });
    registry.register("wiki-release", async (args) => {
      const slug = routingString(args, "slug", "wiki-release");
      if (!slug) throw new Error("wiki-release: `slug` required");
      const holder = wikiHolder("wiki-release");
      wikiActivation.release(slug, holder);
      await writeHoldList((slugs) => holdListWithout(slugs, slug));
      return { verb: "wiki-release", slug, holds: [...wikiActivation.held(holder)] };
    });
    // THE WAIT BOARD (lar:///waits.stand-on-one-board): every wait a person may end in this vessel stands on one board, each
    // wiki island through the pool's road (`wiki/<wikiId>`), the pooled mempalace holder (`mempalace`) and each named job a
    // python holder runs (`job/<name>`, an Rscript leg or a mine, read off the holder's own NDJSON road). `vessel-end` reads
    // it bare and ends the wait it names by the person's word, each by its own end (an island's teardown answers unacked, the
    // holder dies and never retries as a death, a late answer lands nowhere); no clock ends any of them.
    const waits = waitBoard((err) => console.error("[vessel] a wait road failed", err));
    waits.stand(() => vmManager?.waitRoad() ?? []);
    waits.stand(mempalaceWaitRoad);
    waits.stand(holderJobWaitRoad);
    // A face plane no source has synced yet (`plane/<bag>`, open-vessel-core `mountUnsynced`).
    waits.stand(() => [...assembly.planeWaits()]);
    registry.register("vessel-end", async (args) => {
      const named = typeof args["wait"] === "string" ? args["wait"].trim() : "";
      if (named === "") return { verb: "vessel-end", waits: waits.standing() };
      const ended = waits.end(named, `a person ended ${named} at the vessel's end door`);
      if (!ended) return { verb: "vessel-end", ok: false, refusal: "wait-not-standing", why: `no wait named ${named} stands on the board`, waits: waits.standing() };
      return { verb: "vessel-end", ok: true, ended: ended.wait, waitsOn: ended.waitsOn, blocker: ended.blocker, ends: ended.ends, outcome: ended.outcome };
    }, { summary: "Read the waits a person may end in this vessel, or end the one named by the person's word.", surfaces: ["cli"] });

    // wiki-active — the live switcher state: which wikis run now + which are held.
    registry.register("wiki-active", async () => {
      const budget = await holdBudgetCell.refresh();
      const active = vmManager.inspect().filter((s) => s.temperature === "wela").map((s) => s.wikiId);
      return {
        verb: "wiki-active", active, held: [...(litHolder() === null ? [] : wikiActivation.held(litHolder()!))],
        activationCap: wikiActivation.grant.activationCap, holdBudget: wikiActivation.grant.holdBudget,
        holdBudgetSource: budget.source, ...(budget.note !== null ? { holdBudgetNote: budget.note } : {}),
      };
    });

    // The four provider-heavy verb groups (recall · lar-telemetry · capture · worldline-compare/-trajectory)
    // lifted into the NESTED #has-cap-stack (verb-caps.ts) — composed at the END of openDaemon (where the
    // daemonVm + the node helpers are live) and stashed in `pendingVerbContribution`. Apply it here,
    // synchronously: a verb a missing provider would have refused never reaches this point. openDaemon runs
    // (awaited) inside daemonCap.build BEFORE this un-awaited wireVerbs, so the contribution is always ready.
    if (!pendingVerbContribution) {
      throw new Error("[openNodeVessel] verb plane not composed — wireVerbs ran before openDaemon stashed the contribution");
    }
    pendingVerbContribution(registry);
  };

  const holdHatWarm = (): void => {
    // THE LIT SET HOLDS WHAT IT NEEDS WARM: the system bags and the lit face's own planes stay warm because a face stands
    // lit, and the hold ends with that face's close (`endLitLife`). The anon floor stands no face, so it holds none.
    const lit = wornLit();
    if (lit) {
      const pinFace = bootstrap.personaBagId ? personaSiblingBagIds(bootstrap.personaBagId) : null;
      void residency.holdLit(`face-${lit.group}`, [
        BAG_IDS.catalog, BAG_IDS.floor, BAG_IDS.lararium,
        ...(pinFace ? [pinFace.identities, pinFace.circles, pinFace.sessions, pinFace.intents] : []),
        DAEMON_BAG_ID,
      ]);
    }
  };
  // After the daemon VM lives: the lit face's holds + sweeper, arm the inbound gate, refresh oracles.
  const afterDaemon: VesselOrchestration<VesselIslandPool>["afterDaemon"] = (_daemon, assembly) => {
    holdHatWarm();
    assembly.composite.attachResidency(residency);

    // THE SYNC GATES stand once the island answers: one sovereign gate per Nexus, under the custody root, each
    // signing its own verdict. The walkers' session verbs (the blind mint, the sealed carriage) stand nowhere: the
    // walker arms ship SHUT by name, so no session ever sorts as a walker.
    if (!gatesArmed) {
      gatesArmed = true;
      // The custody root answers a sovereign composition alone.
      if (!sovereign) console.log("[lar-gate] this vessel rests at its floor: it stands no sync gate until a person unlocks it (`lares wear`)");
      void gateSweepOwner.refold().catch((err: unknown) => console.warn(`[lar-gate] the sync gates did not stand: ${err instanceof Error ? err.message : String(err)}`));
    }
    // THE HOSTING DOC RE-DERIVES FROM THE SEALED STATE. A roll commits at its state entry; an act that sealed there
    // and never reached the doc lands as this sovereign composition stands, so its walkers can read the epoch.
    // A floor reads no hosting entry and lands nothing.
    if (sovereign && landOwedHostingActs === null) {
      let owed = true;
      landOwedHostingActs = async (): Promise<void> => {
        if (!owed) return;
        try {
          const landed = await landEveryHostingAct({ sealHome, repo });
          owed = false;
          if (landed > 0) console.log(`[hosting] landed ${landed} hosting act(s) the sealed state held and the hosting doc lacked`);
        } catch (err) {
          console.warn(`[hosting] the sealed hosting state did not land on its doc, and stays owed to the next refold: ${err instanceof Error ? err.message : String(err)}`);
        }
      };
      // Started here and settled on its own: the landing catches its own fault and stays owed to the next refold.
      void landOwedHostingActs();
    }

    // A raise this vessel counted before it last stopped still owes its roll: once the island answers verbs, the
    // settler reads the fold that landed at boot.
    const answering = islandAnswers();
    if (seatSettler) void answering.then(() => seatSettler.onFold(), () => undefined);
    // THE LIVE SETTINGS FOLLOW THE WIKI FROM HERE: once the island answers verbs each reads its record once, and every later
    // change of its title in the composition wakes one more read. The change only wakes; the door's bagstack answers.
    const offLiveSettings = assembly.composite.subscribe((change) => { if (change.title === CARRIAGE_RADIUS_TITLE || change.title === SIBLING_HERMS_TITLE) wakeLiveSettings(change.title); });
    stood.push({ what: "the live settings' wiki subscription", down: () => { offLiveSettings(); } });
    void answering.then(() => wakeLiveSettings(), () => undefined);
  };

  // A FOLDER THE HOUSE LAYS TAKES ITS WATCH AS IT LANDS: a projecting island names each folder its first file made, and the worn
  // face's pour arms the watch no start could, since the folder stood nowhere then. Folders named ahead of the pour's arm wait here.
  const laidFolders = new Set<string>();
  let folderLaid: () => void = () => {};
  const subscribeWorkerEventsToDaemon = (): void => {
    eventBus.subscribe<{ wikiId: string; listenable: string; payload: Record<string, string | number | boolean> }>(
      "worker.event",
      ({ listenable, payload }) => {
        // THE FOLD ASK kilo's `offering` pass fires from the herm island reaches the vessel's fold hand, never a daemon verb.
        if (listenable === OFFERING_FOLD_EVENT) { answerFold(foldRealmOf(String(payload["uri"] ?? ""))); return; }
        if (listenable === BAG_PROJECTED_LISTENABLE) { const path = projectedFolderOf(payload); if (path !== null) { laidFolders.add(resolvePath(path)); folderLaid(); } }
        // NOI PRESENTS AS THE WORN FACE: a crossing's one `tiddler-put` from a pool island's kilo pass carries the house that
        // hosts it (`noiAsk`); every other event rides as the island named it.
        const ask = islandEventPlaced(listenable, payload, hats.worn()?.atom?.key ?? null);
        if (ask) {
          try { daemonVm.placeVerb(ask); } catch (err) { if (!(err instanceof DaemonRestarting)) throw err; console.log("[daemon] a worker event dropped: the island restarts"); }
        }
      },
    );
  };

  // Island pool (worker_threads) + the event bus + the sovereign-worker command bindings.
  const makePool: VesselOrchestration<VesselIslandPool>["makePool"] = async (assembly) => {
    await standPluginReader(assembly);
    // ── Durable mailbox (lane law §7) — keel mechanism (vessel-mailbox.ts,
    // substrate-agnostic); this vessel supplies only its live-delivery path. Assigned to the
    // forward-declared ref so the shared residency wiring's undeliverable-alert hook parks here.
    mailbox = makeDurableMailbox(
      // Delivery activates on reference: a drain to a cold grain re-mounts it first
      // (on `ea` the grain is already live → a cheap no-op; this covers a drain raced
      // ahead of the breath). A grain that cannot activate rejects → stays parked.
      async (wikiId, v) => {
        const activation = await wikiActivation.ensureActive(wikiId);
        if (!activation.ok) throw new Error(`[mailbox] ${wikiId} ${activation.cause}: ${activation.detail} — kept parked`);
        return vmManager.placeWikiVerb(wikiId, v);
      },
      (line) => console.log(line),
    );
    eventBus = new LarEventBusImpl();
    for (const ring of DEFAULT_RINGS) eventBus.registerRing(ring);
    eventBus.start();
    subscribeWorkerEventsToDaemon();

    // THE MIRROR ROOT SPLITS BY ORIGIN (`projectionRoots`): a bag whose source stands under the canon source projects back
    // there (and its wiki beside it), for source control; every house-minted or private layer projects under the house's
    // owner roots (`faces/<pet>` and `realms/<pet>`), outside the hearth a re-founding clears.
    const projectionRoot = larHouseRoot();
    const projection = projectionRoots({ projectionRoot, canonBags: daemonBagsDir() });
    // THE WORKSPACES the share entries name (`$LAR_ROOT/config/share.tid`): each bound dir under `<root>/workspaces`, one inside the
    // checkout included (the cabal's working surface); one inside the hearth, or for a checkout-sourced slug, refuses by name
    // and its working layer projects under its owner root.
    const shareEntries = (() => {
      const path = join(larConfigHome(), SHARE_CONFIG_FILE);
      try { return existsSync(path) ? parseShareFile(readFileSync(path, "utf8")) : []; } catch (err) { console.warn(`[workspaces] the share file reads as none: ${String(err)}`); return [] as ShareEntry[]; }
    })();
    const workspaces = (() => {
      const entries: ShareEntry[] = shareEntries;
      const read = workspaceRootsOf({ entries, workspacesHome: larWorkspacesHome(), hearth: larHearthHome(), sourcedSlugs: projection.sourcedWikis() });
      for (const line of read.refused) console.warn(`[workspaces] refused: ${line}`);
      for (const line of read.unbound) console.warn(`[workspaces] ${line}`);
      return read;
    })();
    // EVERY REALM CARRIES A PET NAME (operator ruling 2026-11-19): a wiki's working layer and its canon bag lay under the realm that
    // holds the slug (`realms/<realm pet name>/`, `realm-labels.ts`), and a realm standing with no label takes one on first read,
    // under its default pet name (the slug; a collision takes the shortest prefix of its canon realm id), written once and named
    // in the log. Nothing waits and no plaintext mirror goes dark.
    const realmIdOf = (slug: string): string | null => { const ids = ledgerWorkingLayerRealms(workingLayerLedger?.doc(), slug); return ids.length === 1 ? ids[0]! : null; };
    const ensureRealm = (slug: string): boolean => {
      try { const e = ensureRealmLabel(projectionRoot, slug, realmIdOf(slug)); if (e.line !== undefined) console.log(`[realms] ${e.line}`); return true; }
      catch (err) { console.warn(`[realms] ${slug}: ${err instanceof Error ? err.message : String(err)}`); return false; }
    };
    // THE QUIET POINT AT THE RE-STAND: a rename or regroup the operator made while a watch held the folders moves them now, before
    // any mount reads them (`settleRealmMoves`, never half-moved); the last workspace watch's lock settles the same way.
    const settleRealms = (): void => {
      const r = settleRealmMoves(projectionRoot);
      for (const m of r.moved) console.log(`[realms] moved ${m.from} -> ${m.to}`);
      for (const h of r.held) console.warn(`[realms] held: ${h}`);
    };
    settleRealms();
    // FIRST READ AT BOOT: each realm standing on this house (a working layer the ledger binds, a wiki a share entry names) takes its
    // label now if it holds none, so an existing house lays its folders at once with no step.
    const sourced = projection.sourcedWikis();
    const standingRealms = new Set([CROSSROADS_WIKI_SLUG, ...ledgerWorkingLayers(workingLayerLedger?.doc()).map((b) => b.slug), ...shareEntries.filter((r) => r.kind === "wiki").map((r) => r.slug)]);
    for (const slug of [...standingRealms].sort()) if (!sourced.includes(slug) && slug !== "daemon" && slug !== "kahua" && faceLeafShelf(projectionRoot, slug, "wikis") === null) ensureRealm(slug);
    // The realm folder a face's private layers rest under: the wiki's realm, its default label minted on first read; `daemon` where
    // the wiki rests beside its canon source and no realm holds it.
    const faceRealm = (slug: string): string => {
      if (!sourced.includes(slug) && slug !== "daemon" && slug !== "kahua" && faceLeafShelf(projectionRoot, slug, "wikis") === null) ensureRealm(slug);
      return faceRealmOf(projectionRoot, slug) ?? "daemon";
    };
    // EVERY FACE'S PRIVATE LAYERS STAND UNDER THEIR REALM before any mount reads them, once each realm holds its label.
    const settleFaces = (): void => {
      const f = settleFaceFolders(projectionRoot, openSyncedTree(), faceRealm);
      for (const m of f.moved) console.log(`[faces] moved ${m.from} -> ${m.to} (${m.bases} agreement(s) with it)`);
      for (const h of f.held) console.warn(`[faces] held: ${h}`);
    };
    settleFaces();
    faceRealmAt = (slug) => faceRealmOf(projectionRoot, slug) ?? (sourced.includes(slug) ? "daemon" : null);
    settleRealmFolders = (): void => { settleRealms(); settleFaces(); };
    // ONE TREE PER ENTITY, HEALED AT THE RE-STAND: each face root and each realm root standing on disk takes its git tree where
    // none stands (the pools' one init, no remote), and a realm root lifts each tree nested below it with its history kept, so a
    // root laid before this step stood heals with no hand act; a standing tree's author, exclude and history stay as they stand.
    healPoolTrees(projectionRoot, (line) => console.log(`[pools] ${line}`));
    readWorkspaces = () => workspaceFolders({ projectionRoot, workspaces, sourcedSlugs: projection.sourcedWikis(), realms: realmPlacement(projectionRoot).realms() });
    // A realm root takes its one tree where the mount lays a wiki or bag folder in it (a wiki minted, moved into a realm, or shared
    // in since the re-stand); each realm root is read once a boot.
    const poolsLaid = new Set<string>();
    // A WIKI THE DISK DECLARES UNDER A FACE (`faces/<pet>/wikis/<slug>/`) roots its mirrors in that face's own shelves, the
    // folder that declared it, whichever face wears; every other wiki lays under the realm its label names.
    const realmBaseOf = (plane: "wikis" | "bags") => (slug: string): string | null => {
      const faceShelf = faceLeafShelf(projectionRoot, slug, plane);
      if (faceShelf !== null) return faceShelf;
      if (!ensureRealm(slug)) return null;
      const placement = realmPlacement(projectionRoot);
      const base = plane === "wikis" ? placement.wikisBase(slug) : placement.bagsBase(slug);
      const realm = base === null ? null : dirname(base);
      if (realm !== null && !poolsLaid.has(realm)) {
        poolsLaid.add(realm);
        try { const founded = poolTreeLine(ensurePoolTree(realm, { realm: basename(realm) })); if (founded !== null) console.log(`[pools] ${founded}`); }
        catch (e) { console.warn(`[pools] the realm root ${realm} took no git tree: ${e instanceof Error ? e.message : String(e)}`); }
      }
      return base;
    };
    // THE HERM'S DRAFT AND PERSONAL LAYERS BELONG TO THE PLACE, so they project beside its wiki folder in the herm's realm.
    const hermRoot = (slug: string): string | null => {
      const base = isHermWiki(slug) ? realmBaseOf("wikis")(slug) : null;
      return base === null ? null : dirname(base);
    };
    const diskMirrorGrant: DiskMirrorGrant = [
      // `bags/` PROJECTS ON THE KAHU'S VESSEL ALONE: a vessel the cabal did not admit holds no live document, so it
      // grants no mirror and writes nothing under `bags/lararium`.
      ...(kahuCanon.lararium ? [{ bagId: LARARIUM_DOC_URI, mirrorRoot: projection.bagRoot("lararium"), scope: "lararium" }] : []),
      // VIRTUAL BAGS. `working` (and `self` below) name LAYER COORDINATES, never bags on disk — a write
      // layer and a per-wiki canon authority the mount expands from the slug. They carry no `@` for the
      // same reason a bag does not: the SEGMENT and the FLAGS say what a name is, so the name says only
      // which one. `resolveDiskMirrors` branches on `selfCanon`/`wikiSlot`, never on any marker in the
      // string — a marker here would decorate a decision two booleans already carry.
      //
      // working = the live write layer; projects per-wiki to realms/<realm pet name>/wikis/{slug} (BOTH
      // the bag `wikis/{slug}/working` and the leaf fill from the slug at mount —
      // wikiSlot). The authority (the realms base) stays static here; designation
      // rides the recipe's mirrorBags.
      // A wiki's working slot rests in its realm working layer (cabal-realm#/the-working-layer); a share entry may root its mirror in an
      // operator workspace (`/lar/workspaces/<name>`), the checkout included and never inside the hearth (`workspaceRootsOf`).
      // ONE FOLDER ANSWERS A WORKSPACE, whichever seated writer wears: `<root>/realms/<realm pet name>/wikis/<slug>` (the
      // realm label that holds the slug, `realmBase`), and a sourced slug's beside its canon source (`<source>/../wikis/<slug>`,
      // the repo workspace: git tracks it). No face relation enters that path; a slug with no label takes its default one.
      { bagId: "working",        mirrorRoot: join(projectionRoot, REALMS_PROJECTION_DIR), scope: "working",  wikiSlot: "working", sourcedRoots: projection.sourcedRoots("wikis"), workspaceRoots: workspaces.roots, realmBase: realmBaseOf("wikis") },
      // THE FACE-ROOTED GRANTS (face-pools #/shape): each holds one face's hand, so each rests in the wearing face's root
      // (`<root>/faces/<pet name>/`), never under the shared `wikis/<slug>/` and never beside a canon source: nothing
      // face-private lands in a checkout or a realm pool. No face worn (or one whose pet name makes no folder): none stands.
      // A wiki's personal slot holds the daemon mount's own overlay over the working layer: `<realm>/wikis/<slug>/personal`.
      { bagId: "personal",       mirrorRoot: join(projectionRoot, FACES_PROJECTION_DIR), scope: "personal", wikiSlot: "personal", faceFolder: wornFolder, faceRealm, placeRoot: hermRoot },
      // A wiki's draft layer projects as a layer of its own, each draft its own file under the face's `<realm>/wikis/<slug>/draft`: a
      // draft holds one face's unsaved hand, and drafts stand apart as their own tiddlers.
      { bagId: "draft",          mirrorRoot: join(projectionRoot, FACES_PROJECTION_DIR), scope: "draft", wikiSlot: "draft", faceFolder: wornFolder, faceRealm, placeRoot: hermRoot },
      // The USER temp layer projects to `temp/<slug>` beside recovery, and only for a slug the operator's consent entry names
      // (`projection.temp.<slug>`); absent, nothing lands.
      { bagId: "temp",           mirrorRoot: join(projectionRoot, FACES_PROJECTION_DIR), scope: "temp", wikiSlot: "temp", consentSlugs: tempConsentedSlugs(loadLaresConfig()), faceFolder: wornFolder, faceRealm },
      // self-canon = the per-wiki CANON authority: a minted user wiki's own
      // @{slug} bag projects to realms/<realm pet name>/bags/{slug} (both bagId and leaf fill from the
      // slug at mount), in the realm that holds it (its default label minted on first read). The system wiki (lararium) carries literal grants
      // above, so resolveDiskMirrors skips this for them — no double-project.
      { bagId: "self",          mirrorRoot: join(projectionRoot, REALMS_PROJECTION_DIR), scope: "self",    perWikiSlug: true, selfCanon: true, sourcedRoots: projection.sourcedRoots("bags"), realmBase: realmBaseOf("bags") },
    ];
    // THE RENDER WORKSPACE reads the wiki's own recipe placement (the mirror bags it designates), as its mount does; a slug whose
    // named workspace refused or stands unbound takes no fallback folder for derived bytes.
    renderWorkspaceOf = async (slug) => {
      if (workspaces.closed.includes(slug)) return null;
      if (!vmManager.knowsSpec(slug)) {
        const activation = await wikiActivation.ensureActive(slug);
        if (!activation.ok) return null;
      }
      const working = wikiSlotUri(slug, "working");
      const designated = vmManager.mirrorBagsOf(slug) ?? [];
      if (!designated.includes(working)) return null;
      return resolveDiskMirrors(diskMirrorGrant, designated, slug).find((entry) => entry.bagId === working)?.mirrorRoot ?? null;
    };
    vmManager = new VesselIslandPool({
      caps:        islandCaps,
      mainRepo:    repo,
      // D4 lends the actor grant; this vessel opens a read-only port until then.
      portPolicy: opts.portPolicy ?? ((binding, islandKey) => ({ faceId: mountGateFace()?.personaGroup ?? islandKey, actor: binding, edits: false, bags: [], admin: false })),
      ...(opts.onPortMessage ? { onPortMessage: opts.onPortMessage } : {}),
      storageRoot: storageDir,
      cidDir:      cidDir,
      corpusCasDir: casData.corpusCasDir,
      // THE FLOOR THE PLACE ACCEPTED (`floor-pin`): each mount reads its own recipe's Nexus's accept afresh; none mounts genesis.
      floorCid: (recipe) => followImageSeed().then(() => vesselFloorCid(floorArgsFor(recipe.wikiSlug, () => assembly.islandHandle.doc())))
        .then((floor) => recordFloorMount(assembly.islandHandle, recipe.wikiSlug, floor)),
      foundingRecord: () => assembly.islandHandle.doc(), // the floor shadow read: each mount reads its floor beside the founding record, serving unchanged
      // The shadow checks a floor's plugins against the boot set the IMAGE ships: a followed floor offers the image seed's bytes,
      // which the founding record lacks, so the founding record's own blobs would read every followed floor as drift.
      imageSeedBlobs: () => readGenesisSeed(genesisDir)?.blobs ?? null,
      resolvePluginCids: (recipe) => recipePlugins(recipe),
      diskMirrorGrant,
      hearth: () => { const atom = hats.worn()?.atom; return atom ? hearthName(atom.key) : null; },
      onWorkerEvent: (wikiId, msg) => {
        if (msg.type !== "event") return;   // a camera's frame or answer from an island outside any session has no ring to ride on this vessel
        eventBus.enqueueToRing("vm-ring", "worker.event", { wikiId, listenable: msg.listenable, payload: msg.payload });
      },
      // breath → parked verbs deliver. A locked custody refuses the mailbox entry by name: its parked verbs wait for the
      // unlocked composition, and the refusal says so once rather than rejecting unheard.
      onEa: (wikiId) => { void mailbox.drain(wikiId).catch((e: unknown) => { console.log(`[mailbox] ${wikiId} drains nothing: ${e instanceof Error ? e.message : String(e)}`); }); },
    });

    // Wire the pool through the SHARED residency factory: resolveWikiSpec (the UNKNOWN-grain
    // branch of the true multi-wiki swap) + the activation-on-reference cap (node's full grant)
    // + the sovereign-worker residency binding (daemon evict routes THROUGH the ONE collector) +
    // wiki-alert delivery (the resolver-as-activator single-flight orchestration; node's hook
    // parks an undeliverable alert durably). The pool + the mailbox drain key a slot by its BARE
    // SLUG (`slotActiveWikiId = sel.slug`; `onEa(wikiId) → mailbox.drain`), and the shared wiring
    // keys the alert on that same bare slug — never `${hostId}:${wikiSlug}`, which would fork the
    // keyspace and silently lose every alert.
    wikiActivation = residencyWiring.wireToPool({
      daemon:        daemonVmStood.then(() => daemonVm),
      hermLayers:    async () => standHermLayers(repo, await readDaemonDoc(), vesselIdentity.verifyingKey),
      onDaemonRestarted: (fn) => { void daemonVmStood.then(() => { daemonHolder.onRestarted(fn); }); },
      ...(opts.onHermStands ? { onHermStands: opts.onHermStands } : {}),
      pool:          vmManager,
      coreHash:      serving.coreHash(assembly.coreHash),
      islandUrl:     assembly.islandHandle.url,
      catalogHandle: assembly.catalogHandle,
    });
    for (const ordinal of faceLife.lit()) { const entry = faceEntries.get(ordinal); if (entry) markHat(entry); }
    return vmManager;
  };

  // After live: settle boot pinning after every island has reached live.
  /**
   * THE SHORE'S FLUSH, ASKED OF EVERY ISLAND THAT MOUNTS A DISK SHORE (`shore` op `flush`). The daemon island answers on the
   * island-ask road, through the answer store; each resident wiki island whose recipe grants a mirror answers on the
   * pool's direct verb road (`placeWikiVerb`), which crosses no main-thread document. So after the main engine falls the wiki
   * islands still flush, and the daemon island's part names `engine-terminated` (its answer rides the document the fallen
   * engine holds). A flush places no record: it writes what an island already holds to its mirrors.
   */
  /** `leaving`: which islands go down behind this flush, so each drops the looks its next start makes again (`shedLooks`). `hat`: the
   *  worn hat's alone; an unworn hat's own island stands on and keeps its looks. */
  const flushShores = (leaving: "none" | "hat" | "all" = "none"): Promise<ShoreFlushReading> => {
    const requestedBy = `0x${wornAtomKey()}`;
    const asks: ShoreIslandAsk[] = [];
    // EACH ISLAND NAMES THE HEADS IT HOLDS FIRST (`heads`), and each flush waits until its view landed every writer's: a put
    // lands through the daemon island's engine and reaches a wiki island's projector only by sync.
    if (daemonHolder) {
      const daemonShore = (args: Record<string, unknown>) => islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb: "shore", args, requestedBy, requestId: newRequestId() })).answer;
      asks.push({ island: "daemon", heads: () => daemonShore({ op: "heads" }), ask: (holds) => daemonShore({ op: "flush", holds, leaving: leaving !== "none" }) });
    }
    for (const wikiId of mirroredWikis()) {
      const wikiShore = (args: Record<string, unknown>) => vmManager.placeWikiVerb(wikiId, { verb: "shore", args, requestedBy });
      asks.push({ island: `wiki:${wikiId}`, heads: () => wikiShore({ op: "heads" }), ask: (holds) => wikiShore({ op: "flush", holds, leaving: leaving === "all" || (leaving === "hat" && hatOfWikiId(wikiId) === null) }) });
    }
    return flushEveryShore(asks);
  };

  /** What the closing flush settled: each commit seam names its own bags from here. */
  let settledAtClose: readonly SettledMark[] = [];
  const sealFacePool = async (): Promise<void> => {
    const watch = facePoolWatch;
    if (watch === null) return;
    await watch.down("lock");
    if (facePoolWatch === watch) facePoolWatch = null;
  };
  const sealWorkspaces = async (): Promise<void> => {
    const watches = [...workspaceWatches];
    if (watches.length === 0) return;
    await Promise.all(watches.map(async (w) => { await w.down("lock"); workspaceWatches.delete(w); }));
    if (workspaceWatches.size === 0) settleRealmFolders();
  };
  /** The checkout floor's catch-up cut, once its hints stand: one watch for the vessel's life, whichever face pours behind it. */
  let checkoutFloorLands: Promise<unknown> | null = null;
  const afterLive: VesselOrchestration<VesselIslandPool>["afterLive"] = ({ wikiHandle: _wikiHandle }) => {
    // The daemon island stays always-live on its own (never pooled, never collected: the "daemon bag always
    // there"). Every other wiki activates on reference through the cap, and a lit face's hold list holds up to
    // holdBudget of them, exempt from cooling.
    // mountPrimaryWiki already mounted + spec-retained the home wiki, so onHydrate → ensureWiki
    // sees it live and no-ops (idempotent).
    // THE SITTING SEALS AFTER THE SHORE WROTE IT: pushed ahead of the shore's flush, this entry runs after it (the registry stands
    // down in reverse), so the face pool's commit seam takes every record the sitting made, the flush's last writes included. The
    // watch already hushed in the producers phase, so the flush's own writes wake no wave. A seam that ran ahead of the flush
    // missed its writes and left the sitting's last edit for the next sitting's close to commit.
    stood.push({ what: "the face pool's sitting seam", phase: "flush", down: sealFacePool });
    // EACH SHARED WIKI'S WORKSPACE SEALS THE SAME WAY: a wiki island's flush writes that wiki's working layer into its workspace
    // folder, so each workspace's commit seam runs here, after the flush, its watch hushed in the producers phase. A watch armed
    // after the teardown took its registry seals here too. The last seam marks the quiet point: a rename or regroup the operator
    // made while the watches held the folders moves now.
    stood.push({ what: "the workspaces' sitting seams", phase: "flush", down: sealWorkspaces });
    // THE TEARDOWN'S FLUSH PHASE ASKS EVERY SHORE FIRST: pushed after the Repo's own flush entries, it runs ahead of them (the
    // registry stands down in reverse), so what the islands hold reaches the mirrors while the islands still stand. It seals
    // first: the shore's last pins reach each Synced tree's directory only once their heads rest sealed.
    stood.push(shoreFlushStandDown(() => flushShores("all"), { seal: sealedRestDown, settled: (marks) => { settledAtClose = marks; } }));
    liveHat();
  };
  /** What the worn hat stands once its islands live: the lit hats' own islands, its promote watch, its pours, its holds and its home. */
  const liveHat = (): void => {
    // THE HATS THAT LIT WITH THE COMPOSITION take their own islands here, behind the open door.
    for (const ordinal of faceLife.lit()) { const entry = faceEntries.get(ordinal); if (entry) standHat(entry); }
    void pushPromoteSnapshot?.().catch(console.warn);
    const stopPromoteWatch = promoteWiringRef?.watch(bootedEarly);
    if (stopPromoteWatch) standForHat({ what: "the promote watcher", phase: "producers", down: stopPromoteWatch });
    // THE WATCH OVER THE WORN FACE'S POOL (face-pools W1, W2): armed here, off the boot path (the arm hands back at once), over
    // `faces/<pet name>/`. It names the wake's stage edits, catches up once, and lands each settled wave by itself
    // (`poolIngestPorts`): an UNATTENDED INGEST wave per plane on the daemon island (`islandIngestSubmit`), the working layer
    // under `wikis/daemon/`, the face's daemon canon under `bags/daemon/`, the kahua stage under `bags/kahua/`, each where the island grants
    // its mirror. A conflict (both moved, or no base over records that say something else), a vanish and a personal-layer file go to the
    // island's disk shore (`shore` op `sense`). A teardown (a lock, or a wear that moves the mount) sets the face down: the
    // final wave, then the pool's commit seam; the stand-down runs the same as a down (`facePoolStandDown`).
    // Where no synced base stands (a re-found cleared the tree), the pool's HEAD names the base (`poolHeads`, face-pools A5).
    pourOutcome = async () => ({ leaves: [] });
    // THE POOL BELONGS TO ONE HAT: its folder, its canon bag and the name its waves land under read once here, and the pour and
    // the watch keep them.
    const poolHat = hats.worn(), poolFolder = poolHat?.folder ?? null;
    if (poolHat === null || poolFolder === null) poolsArmed();
    else {
      const pool = faceRoot(larHouseRoot(), poolFolder);
      const requestedBy = `0x${poolHat.atom?.key ?? ""}`;
      const sense = (uris?: readonly string[]): Promise<unknown> => islandAsk(daemonHolder)((ports) => askIslandVerb({
        ...ports, verb: "shore", args: { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) },
        requestedBy, requestId: newRequestId(),
      })).answer;
      const submit = islandIngestSubmit((verb, args, requestId) => islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb, args, requestedBy, requestId })).answer);
      const log = (line: string): void => console.log(`[faces] ${line}`);
      const bags = { wiki: DAEMON_WORKING_SLOT, stage: KAHUA_BAG, ...(poolHat.docs.canonBag !== null ? { canon: poolHat.docs.canonBag } : {}) };
      // ONE OWNER OF PENDING STATE: each island's own Synced tree holds its projector's pending pins, so a wave's bases land
      // through the shore (`base`) of the island that PROJECTS their bag, and this thread lands none itself. The roads for a
      // bag: each resident wiki island whose recipe grants that bag a mirror, and the daemon island, the wave's own island
      // first. An island that holds no mirror of the bag passes the ask on (`bag-unprojected`).
      const daemonRoad: BaseRoad = (args) => islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb: "shore", args, requestedBy, requestId: newRequestId() })).answer;
      const wikiRoads = (bag: string, first?: string): BaseRoad[] => (vmManager?.inspect() ?? [])
        .map(({ wikiId }) => wikiId)
        .filter((wikiId) => wikiId !== first && (vmManager.mirrorBagsOf(wikiId) ?? []).includes(bag))
        .map((wikiId): BaseRoad => (args) => vmManager.placeWikiVerb(wikiId, { verb: "shore", args, requestedBy }));
      const base = (tree: ReturnType<typeof openSyncedTree>) => islandBaseDoor((bag) => [daemonRoad, ...wikiRoads(bag)], tree);
      // THE FLOOR STANDS BEFORE A POUR COMPARES AGAINST IT: where the canon source stands in a checkout, its hints re-cut the house
      // floor (no canon lands live from the disk; the floor carries it by content address), and the face pool and every workspace
      // pour behind that watch's catch-up cut (`pourBehindFloor`), so a file equal to the canon beneath it finds that canon
      // standing and writes nothing. With no checkout, the pours wait on nothing.
      const canonSource = daemonBagsDir();
      const checkout = canonSourceStandsInCheckout(canonSource) ? dirname(resolvePath(canonSource)) : null;
      const ckLog = (line: string): void => console.log(`[checkout] ${line}`);
      const holdings = (): string[] => projectionRoots({ projectionRoot: larHouseRoot(), canonBags: canonSource }).sourcedWikis().filter((slug) => !namesTw5Docs(slug));
      // THE CHECKOUT'S HINTS RE-CUT THE HOUSE FLOOR (floor-design §4, §14 Q2): each settle re-cuts and the hash decides. A moved
      // floor mounts under every island that boots after it, and the daemon island and every live wiki swap to it now
      // (`publishHouseFloor`, each recipe's entry in the floor document): each island mounts the new floor on that change, adoption reads each moved title, the daemon's wiki engines re-read
      // theirs, and a withdrawal raises its alert. A wiki that cannot swap carries the reboot alert instead.
      if (houseCodeStood && checkoutFloorLands === null) {
        // A PAGE SAVED IN THE CHECKOUT NEVER WAITS UNSAID: the herm answers for canon, so its wiki shows why the checkout's canon waits
        // (`lares floor` says the same), and the alert leaves once a pass finds that canon in the floor.
        let waitSaid: string | null = null;
        const canonWaits = (why: string | null): void => {
          if (why === waitSaid) return;
          waitSaid = why;
          const cid = house.cid();
          checkoutFloorStanding = why === null ? `verified checkout floor ${cid} stands` : `last verified checkout floor ${cid} stands; ${why}`;
          void vmManager.placeWikiVerb(HERM_WIKI_SLUG, { verb: "system-alert", requestedBy: "checkout-floor",
            args: { kind: "canon-waits", key: "ca9091a5", cause: "checkout-floor", ...(why === null ? { clear: true, message: "" } : { message: `Canon saved in the checkout waits: ${why}.` }) },
          }).catch((e: unknown) => ckLog(`the herm wiki heard no word of it: ${e instanceof Error ? e.message : String(e)}`));
        };
        const floorPorts = checkoutFloorPorts({
          waits: canonWaits,
          cut: house.recut, stands: house.stands, log: ckLog, ...(house.paths() ? { known: house.paths()! } : {}),
          moved: async (cut) => {
            house.moved(cut);
            checkoutFloorStanding = `verified checkout floor ${cut.manifestCid} stands`;
            ckLog(`the checkout floor moved to ${cut.manifestCid.slice(0, 12)}… (${cut.written} member(s) written)`);
            const moves = await (houseFloorEntries?.() ?? Promise.resolve([])).catch(() => []);
            ckLog(`${moves.length} island floor entry(s) moved; each island swaps on the floor document's change`);
          },
        });
        recutAsked = () => { void floorPorts.catchUp(); };
        const floorWatch = armCheckoutWatch({ bags: canonSource, log: ckLog, ports: floorPorts });
        stood.push({ what: "the checkout floor's hints", phase: "producers", down: async () => { await floorWatch.down("lock"); } });
        checkoutFloorLands = floorWatch.caughtUp;
      }
      const floorLanded = checkoutFloorLands ?? Promise.resolve();
      const inWiki = async (slug: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
        // The same gate as the socket and `askIslandVerb`: a fallen engine or an overweight wave places nothing.
        const gated = islandAskRefusal(verb, args);
        if (gated !== null) throw new IslandVerbRefused(verb, gated.message, gated.refusal);
        const activation = await wikiActivation.ensureActive(slug);
        if (!activation.ok) throw new Error(`wiki-act: ${activation.cause}: ${activation.detail}`);
        return vmManager.placeWikiVerb(slug, { verb, args, requestedBy });
      };
      // THE WORN FACE'S PERSONAL LAYERS ride its pool's watch: `<realm>/wikis/<slug>/personal/` pours into that wiki's personal layer, in the
      // wiki's own island, where the vessel grants the worn face's root that mirror (the `personal` grant names it alone).
      const personal = (slug: string) => ({
        submit: islandIngestSubmit((_verb, args) => inWiki(slug, routingString(args, "verb", "wiki-act"), routingObject(args, "args", "wiki-act"))),
        sense: (uris?: readonly string[]): Promise<unknown> => inWiki(slug, "shore", { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) }),
        base: (synced: ReturnType<typeof openSyncedTree>) => islandBaseDoor((bag) => [(args) => inWiki(slug, "shore", args), daemonRoad, ...wikiRoads(bag, slug)], synced),
      });
      const watch = armFacePoolWatch({ settled: () => settledAtClose, pool, owner: poolFolder, ports: pourBehindFloor(poolIngestPorts({ pool, bags, submit, sense, base, did: requestedBy, heads: poolHeads(pool), personal, realmOf: (slug) => faceRealmAt(slug), log }), floorLanded), log });
      facePoolWatch = watch;
      // The producers phase hushes the watch; its commit seam waits for the shore's flush (`the face pool's sitting seam`).
      standForHat({ what: "the face pool's watch", phase: "producers", down: () => watch.hush() });
      // THE WATCH OVER EACH SHARED WIKI'S WORKSPACE (a workspace serves as a pool): a wiki's one disk copy whichever face wears,
      // `<root>/realms/<realm pet name>/wikis/<slug>` or the workspace its share entry names (`workspaceFolders`, read afresh here). The same seat
      // stands over it, off the boot path: each settle lands as ONE unattended INGEST wave in that wiki's working layer, run in the
      // wiki's own island (activated on reference, as `wiki-act` does) under the WORN face's actor, and a conflict goes to that
      // wiki's shore. A lock or a wear downs it with the final wave and the commit seam (naming no face, the folder's own paths
      // alone) into the one tree of the entity root holding it (a realm wiki folder's realm root, founded at the lay and the
      // re-stand's heal; a bound workspace's own top, by `lares surface init`; the seat founds none, and a folder whose root holds
      // none serves as a plain mirror); the
      // stand-down hushes it first and seals it after the shore's flush (`the workspaces' sitting seams`). A face that holds no writer's seat in the working layer lands nothing: the island refuses
      // the wave by name and the shore weighs its carriers.
      const houseRoot = larHouseRoot();
      const leafOf = (dir: string): string => relative(houseRoot, dir).split(sep).join("/");
      const armWorkspace = (slug: string, dir: string, name: string, tree: string, layer: { readonly bag?: string; readonly behind?: Promise<unknown> } = {}): FacePoolWatch => {
        const wsLog = (line: string): void => console.log(`[workspaces] ${line}`);
        // The submit port's `wiki-act` carries the INGEST and names this wiki: it places in that wiki's island alone.
        const wsSubmit = islandIngestSubmit((_verb, args) => inWiki(slug, routingString(args, "verb", "wiki-act"), routingObject(args, "args", "wiki-act")));
        const wsSense = (uris?: readonly string[]): Promise<unknown> => inWiki(slug, "shore", { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) });
        // The workspace's bases land in that wiki island's own tree, through its shore, as the pool's do in the daemon island's.
        const wsBase = (synced: ReturnType<typeof openSyncedTree>) => islandBaseDoor((bag) => [(args) => inWiki(slug, "shore", args), daemonRoad, ...wikiRoads(bag, slug)], synced);
        const behind = layer.behind === undefined ? floorLanded : Promise.all([floorLanded, layer.behind.catch(() => undefined)]);
        const wsWatch = armWorkspaceWatch({ settled: () => settledAtClose, workspace: dir, tree, name, ports: pourBehindFloor(workspaceIngestPorts({ workspace: dir, slug, submit: wsSubmit, sense: wsSense, base: wsBase, did: requestedBy, heads: poolHeads(tree), ...(layer.bag !== undefined ? { bag: layer.bag } : {}), log: wsLog }), behind), log: wsLog });
        workspaceWatches.add(wsWatch);
        // The producers phase hushes the watch; its commit seam waits for the shore's flush (`the workspaces' sitting seams`).
        standForHat({ what: `the workspace ${name}'s watch`, phase: "producers", down: () => wsWatch.hush() });
        return wsWatch;
      };
      // EVERY WIKI LEAF POURS (reorg §0, "Sub-roots own many"): the disk names the leaves, never a label a fresh house has yet to
      // write. A realm leaf no label holds takes its place in the realm whose folder holds it (the folder's pet name, named now
      // where no label wears it), so its working layer lays where it stands and no quiet point moves it; the workspace folders
      // then read it as they read every labelled realm wiki. A face leaf beside the daemon wiki takes its own watch over the face
      // root's one tree. A leaf no road reaches (another realm holds its slug, its slug's working layer rests elsewhere, its folder
      // names no slug) names itself in the pour's outcome and takes no watch.
      const leaves = wikiLeavesOf(houseRoot, poolFolder);
      // EVERY REALM BAG LEAF POURS TOO (`realms/<pet>/bags/<slug>/`): a wiki's canon as its realm holds it on disk, into the wiki's
      // canon bag, before that wiki's working layer pours (a working copy forks its override base off the canon beneath it).
      const bagLeaves = bagLeavesOf(houseRoot);
      const sourcedSlugs = new Set(projectionRoots({ projectionRoot: houseRoot, canonBags: daemonBagsDir() }).sourcedWikis());
      const named: LeafPour[] = [];
      const placement = realmPlacement(houseRoot);
      // A realm bag leaf with no wiki leaf beside it declares its wiki too: its realm takes it as it takes a wiki leaf.
      const bagOnly = bagLeaves.filter((b) => b.malformed !== true && !leaves.some((l) => l.slug === b.slug));
      for (const leaf of [...leaves, ...bagOnly]) {
        if (leaf.malformed === true) { named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `its folder name "${leaf.slug}" names no wiki slug (lower-case letters, digits, '.', '_' and '-'), so no wiki mints for it` }); continue; }
        if (leaf.owner !== "realm" || sourcedSlugs.has(leaf.slug) || isPrivateProjectionSlug(leaf.slug) || placement.petNameOf(leaf.slug) !== null) continue;
        try {
          if (nameRealm(houseRoot, leaf.pet).did === "named") console.log(`[realms] ${leaf.pet}: the realm takes the pet name its folder carries (realms/${leaf.pet}/)`);
          placeInRealm(houseRoot, leaf.pet, { slug: leaf.slug, id: null });
          console.log(`[realms] ${leaf.slug}: placed in the realm ${leaf.pet}, whose folder holds it`);
        } catch (e) { named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `its realm took no placement (${e instanceof Error ? e.message : String(e)})` }); }
      }
      const pouring: Array<{ readonly leaf: string; readonly slug?: string; readonly watch: FacePoolWatch }> = [{ leaf: `${leafOf(pool)}/`, watch }];
      const isNamed = (leaf: WikiLeaf): boolean => named.some((n) => n.leaf === leafOf(leaf.dir));
      // HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): every face of the one human seats in every household realm, so a
      // realm leaf pours under each face; a share entry stands only as an exception that narrows it (`realmLeafOutside`). The PLACE holds
      // the herm's and the crossroads' working layers under every face (`isPlaceWiki`), so each leaf pours under each, entry or none.
      const readLedger = (): LarDoc | undefined => { try { return workingLayerLedger?.doc(); } catch { return undefined; } };
      const askDaemon = (verb: string, args: Record<string, unknown>): Promise<unknown> =>
        islandAsk(daemonHolder)((ports) => askIslandVerb({ ...ports, verb, args, requestedBy, requestId: newRequestId() })).answer;
      let downed = false;
      // THE DOWN AWAITS THE MINTS IT CUTS: the producer runs beside the boot, and the teardown flags it and waits its answer, so no
      // mint outlives the composition that asked it.
      let minting: Promise<void> = Promise.resolve();
      standForHat({ what: "the disk's declared mints", phase: "producers", down: async () => { downed = true; folderLaid = () => {}; await minting; } });
      minting = (async () => {
        try {
          // THE DISK DECLARES (operator ruling 2026-12-09, by the disk-as-replica ruling): a leaf whose slug names no wiki this
          // house holds (no catalog entry the worn face reads, no working layer the ledger binds) mints here by the one road
          // `wiki init` walks, the island's `init-wiki` under the worn face, before its watch arms. A realm leaf's label then
          // records the realm id the mint bound. A mint the island refuses names the leaf torn by the island's own words.
          const listed = new Set<string>(await askDaemon("list-wikis", {}).then(
            (a) => { const w = (a as { wikis?: unknown } | null)?.wikis; return Array.isArray(w) ? w.flatMap((x) => (typeof (x as { slug?: unknown })?.slug === "string" ? [(x as { slug: string }).slug] : [])) : []; },
            (e: unknown) => { console.warn(`[faces] the catalog read before the mints answered no list (${e instanceof Error ? e.message : String(e)}); each leaf's mint reads its own answer`); return []; }));
          for (const leaf of [...leaves, ...bagOnly]) {
            if (downed) return;
            if (isNamed(leaf) || sourcedSlugs.has(leaf.slug) || isPrivateProjectionSlug(leaf.slug)) continue;
            const label = readRealmLabels(houseRoot).flatMap((l) => l.realms.filter((r) => r.slug === leaf.slug).map((r) => ({ petName: l.petName, id: r.id })))[0] ?? null;
            if (!mintsAtPour({ owner: leaf.owner, pet: leaf.pet, slug: leaf.slug, listed: listed.has(leaf.slug), bound: ledgerWorkingLayerRealms(readLedger(), leaf.slug), label })) continue;
            try {
              const minted = await askDaemon("init-wiki", { slug: leaf.slug }) as { status?: unknown } | null;
              console.log(`[faces] ${leafOf(leaf.dir)}: the disk declares "${leaf.slug}", and the pour minted it (${String(minted?.status ?? "minted")})`);
              const bound = ledgerWorkingLayerRealms(readLedger(), leaf.slug);
              if (leaf.owner === "realm" && bound.length === 1) placeInRealm(houseRoot, leaf.pet, { slug: leaf.slug, id: bound[0]! });
            } catch (e) {
              const why = e instanceof Error ? e.message : String(e);
              named.push({ leaf: leafOf(leaf.dir), slug: leaf.slug, failed: `the disk declares "${leaf.slug}" and its mint refused (${why})` });
              console.warn(`[faces] ${leafOf(leaf.dir)}: the mint refused (${why})`);
            }
          }
          if (downed) return;
          // A REALM ALWAYS HOLDS A WIKI OF ITS OWN NAME: each label whose own-named wiki stands missing mints it by the same `init-wiki`, under the worn face.
          // The worn face's list names only what it reaches; the vessel's ledger names each wiki any face founded, so the two together decide.
          try {
            const now = new Set<string>(await askDaemon("list-wikis", {}).then((a) => { const w = (a as { wikis?: unknown } | null)?.wikis; return Array.isArray(w) ? w.flatMap((x) => (typeof (x as { slug?: unknown })?.slug === "string" ? [(x as { slug: string }).slug] : [])) : []; }));
            for (const held of ledgerWorkingLayers(readLedger())) now.add(held.slug);
            const healed = await healOwnWikis(houseRoot, now, async (slug) => { await askDaemon("init-wiki", { slug }); const bound = ledgerWorkingLayerRealms(readLedger(), slug); return { id: bound.length === 1 ? bound[0]! : null }; });
            for (const line of healed.lines) console.log(`[realms] ${line}`);
          } catch (e) { console.warn(`[realms] the own-named wikis wait (${e instanceof Error ? e.message : String(e)})`); }
          if (downed) return;
          const folders = readWorkspaces();
          const covered = new Map(folders.map((f) => [resolvePath(f.dir), f.slug] as const));
          // THE EXCEPTIONS the share config's file names (`$LAR_ROOT/config/share.tid`, the file wins at each boot): only an entry narrows.
          const exceptions = (() => {
            const path = join(larConfigHome(), SHARE_CONFIG_FILE);
            try { return existsSync(path) ? parseShareFile(readFileSync(path, "utf8")).filter((r) => r.kind === "wiki") : []; }
            catch (err) { console.warn(`[workspaces] the share file reads as none: ${String(err)}`); return [] as ShareEntry[]; }
          })();
          const handleIndex = poolHat.ordinal;
          const petname = (await (await makeNodePersonaPetnameStore()).get(handleIndex).catch(() => undefined)) ?? poolFolder;
          const ledger = readLedger();
          const outsideOf = (leaf: WikiLeaf): LeafPour | null => leaf.owner !== "realm" || isPlaceWiki(leaf.slug) ? null
            : realmLeafOutside(leafOf(leaf.dir), leaf.slug, exceptions.find((r) => r.slug === leaf.slug), { handleIndex, petname },
              poolHat.session !== null && ledgerWorkingLayerRealms(ledger, leaf.slug).includes(privateCabalRealmId(poolHat.group, leaf.slug)));
          // EACH REALM BAG LEAF POURS where the vessel grants its realm's `bags/` shelf the slug's canon mirror (the realm label
          // that holds the slug, `placement.bagsBase`); a leaf no grant reaches names itself and takes no watch.
          const canonPoured = new Map<string, Promise<unknown>>();
          const bagPlacement = realmPlacement(houseRoot);
          for (const leaf of bagLeaves) {
            const at = leafOf(leaf.dir);
            if (leaf.malformed === true) { named.push({ leaf: at, slug: leaf.slug, failed: `its folder name "${leaf.slug}" names no wiki slug (lower-case letters, digits, '.', '_' and '-'), so no canon pours from it` }); continue; }
            const granted = bagPlacement.bagsBase(leaf.slug);
            const elsewhere = sourcedSlugs.has(leaf.slug) ? "its canon rests in the checkout, which the floor carries"
              : isPrivateProjectionSlug(leaf.slug) ? "that slug holds one face's memory, which rests in the face's own root"
              : faceLeafShelf(houseRoot, leaf.slug, "bags") !== null ? "a face leaf declares that wiki, so its canon rests on that face's own shelf"
              : granted === null || resolvePath(granted) !== resolvePath(dirname(leaf.dir)) ? `the realm ${bagPlacement.petNameOf(leaf.slug) ?? "(none)"} holds that slug's canon, not ${leaf.pet}` : null;
            if (elsewhere !== null) { named.push({ leaf: at, slug: leaf.slug, failed: `no road pours it: ${elsewhere}` }); console.warn(`[workspaces] ${at}: no road pours it: ${elsewhere}`); continue; }
            const outside = outsideOf(leaf);
            if (outside !== null) { named.push(outside); console.log(`[workspaces] ${at}: ${outside.outside}`); continue; }
            const canonWatch = armWorkspace(leaf.slug, leaf.dir, at, join(houseRoot, REALMS_PROJECTION_DIR, leaf.pet), { bag: wikiBagUri(leaf.slug) });
            canonPoured.set(leaf.slug, canonWatch.caughtUp);
            pouring.push({ leaf: at, slug: leaf.slug, watch: canonWatch });
          }
          for (const { slug, dir, name, tree } of folders) {
            const leaf = leaves.find((l) => l.dir === resolvePath(dir));
            if (leaf !== undefined && isNamed(leaf)) continue;
            const outside = leaf !== undefined ? outsideOf(leaf) : null;
            if (outside !== null) { named.push(outside); console.log(`[workspaces] ${outside.leaf}: ${outside.outside}`); continue; }
            const canon = canonPoured.get(slug);
            pouring.push({ leaf: leafOf(dir), slug, watch: armWorkspace(slug, dir, name, tree, canon !== undefined ? { behind: canon } : {}) });
          }
          const slugsCovered = new Set(folders.map((f) => f.slug));
          for (const leaf of leaves) {
            if (covered.has(leaf.dir) || isNamed(leaf)) continue;
            const at = leafOf(leaf.dir);
            const elsewhere = sourcedSlugs.has(leaf.slug) ? "its working layer rests beside its canon source in the checkout"
              : isPrivateProjectionSlug(leaf.slug) ? "that slug holds one face's memory, which rests in the face's own root"
              : slugsCovered.has(leaf.slug) ? `its working layer rests at ${leafOf(folders.find((f) => f.slug === leaf.slug)!.dir)}, so a second folder would split it`
              : leaf.owner === "realm" ? `the realm ${placement.petNameOf(leaf.slug) ?? "(none)"} holds that slug, not ${leaf.pet}` : null;
            if (elsewhere !== null) { named.push({ leaf: at, slug: leaf.slug, failed: `no road pours it: ${elsewhere}` }); console.warn(`[workspaces] ${at}: no road pours it: ${elsewhere}`); continue; }
            const outside = outsideOf(leaf);
            if (outside !== null) { named.push(outside); console.log(`[workspaces] ${at}: ${outside.outside}`); continue; }
            const canon = canonPoured.get(leaf.slug);
            pouring.push({ leaf: at, slug: leaf.slug, watch: armWorkspace(leaf.slug, leaf.dir, at, pool, canon !== undefined ? { behind: canon } : {}) });
          }
          const watched = new Set([...folders.map((f) => resolvePath(f.dir)), ...leaves.map((l) => l.dir)]);
          folderLaid = (): void => {
            if (downed) return;
            for (const { slug, dir, name, tree } of readWorkspaces()) {
              const at = resolvePath(dir);
              if (!laidFolders.has(at) || watched.has(at)) continue;
              watched.add(at);
              pouring.push({ leaf: leafOf(dir), slug, watch: armWorkspace(slug, dir, name, tree) });
            }
          };
          folderLaid();
        } catch (e) {
          named.push({ leaf: `${leafOf(pool)}/`, failed: `the leaves took no arm (${e instanceof Error ? e.message : String(e)})` });
          console.warn(`[faces] the wiki leaves took no arm: ${e instanceof Error ? e.message : String(e)}`);
        } finally { poolsArmed(); }
      })();
      // A LEAF THE ARM COULD NOT POUR POURS AGAIN AT THE SETTLE: a wiki minted on this worn face after the arm, or a seat a share
      // landing granted since (the wear lands the household shares, then asks the settle again), reads as it stands at the ask,
      // never as the arm found it. A leaf that poured keeps its arm's reading.
      pourOutcome = async () => ({
        leaves: [...named, ...await Promise.all(pouring.map(async (p) => {
          const first = leafPourOf(p.leaf, p.slug, await p.watch.caughtUp);
          return first.unheld === undefined && first.failed === undefined && first.outside === undefined ? first : leafPourOf(p.leaf, p.slug, await p.watch.pourAgain());
        }))],
      });
      // Beside the checkout floor's hints (armed above, ahead of the face pool), each sourced wiki's working layer in the checkout
      // (`wikis/<slug>`, which `workspaceFolders` leaves to the checkout) takes the working layer seat: its waves land in that
      // wiki's working layer, behind the floor's catch-up cut. Neither seam commits: the checkout keeps its own history (`CHECKOUT_SEAM`).
      if (checkout !== null) {
        const benches = new Set(readWorkspaces().map((w) => resolvePath(w.dir)));
        for (const slug of holdings()) {
          const dir = join(checkout, "wikis", slug);
          if (!existsSync(dir) || benches.has(resolvePath(dir))) continue;
          const wsSubmit = islandIngestSubmit((_verb, args) => inWiki(slug, routingString(args, "verb", "wiki-act"), routingObject(args, "args", "wiki-act")));
          const wsSense = (uris?: readonly string[]): Promise<unknown> => inWiki(slug, "shore", { op: "sense", ...(uris !== undefined ? { uris: [...uris] } : {}) });
          const wsBase = (synced: ReturnType<typeof openSyncedTree>) => islandBaseDoor((bag) => [(args) => inWiki(slug, "shore", args), daemonRoad, ...wikiRoads(bag, slug)], synced);
          const ports = { ...pourBehindFloor(workspaceIngestPorts({ workspace: dir, slug, submit: wsSubmit, sense: wsSense, base: wsBase, did: requestedBy, heads: poolHeads(checkout), log: ckLog }), floorLanded), commit: async () => CHECKOUT_SEAM };
          const benchWatch = armWorkspaceWatch({ workspace: dir, tree: checkout, name: `wikis/${slug}`, ports, log: ckLog });
          standForHat({ what: `the checkout workspace ${slug}'s watch`, phase: "producers", down: async () => { await benchWatch.down("lock"); } });
        }
      }
    }
    // A FACE'S HOME WIKI IS ITS OWN PREFERENCE, READ AT LIGHT (research/pin-mu#S2): the record sits in the lit face's own daemon
    // wiki's working layer, so only a face that stands lit reads it, and no boot pin names a wiki for the vessel.
    // A preference whose wiki refuses activation leaves the boot's wiki standing and says why. The record rests in the
    // daemon wiki's working layer, which the daemon island holds: the read crosses the island's record door
    // (`faceRecords`), waits there on the island answering, and refuses by name where the island cannot read it, so a
    // failed read never stands for a face with no preference. The same light read seats the face's hold list: each wiki
    // it names takes a hold where the cap grants one, and a refusal names its cause.
    const homeHat = wornLit();
    if (homeHat) homeWikiRead = (async () => {
      const holder = `face-${homeHat.group}`;
      // A fault in the hold list costs the face its holds, never its home: the home read runs either way.
      try {
        await holdBudgetCell.refresh();   // the herm's budget stands before the hold list seats against it
        for (const slug of readHoldList(await faceRecords.read(HOLD_LIST_TITLE))) {
          const held = await wikiActivation.hold(slug, holder);
          if (!held.ok) console.warn(`[hold-list] the face's hold of ${slug} refused: ${held.cause}: ${held.detail}`);
        }
      } catch (e: unknown) { console.warn(`[hold-list] the face's hold list did not seat: ${e instanceof Error ? e.message : String(e)}`); }
      const home = readHomeWikiSlug(await faceRecords.read(HOME_WIKI_TITLE));
      if (home === null || home === slotActiveWikiId) return;
      const activation = await wikiActivation.ensureActive(home);
      if (!activation.ok) { console.warn(`[home-wiki] the lit face's home preference names ${home}, which did not open (${activation.cause}: ${activation.detail}); ${slotActiveWikiId} stays active`); return; }
      slotActiveWikiId = home;
      activeWikiSource = "home-preference";
    })().catch((e: unknown) => console.warn(`[home-wiki] the lit face's home preference did not open: ${e instanceof Error ? e.message : String(e)}`));
  };

  // ── A WEAR (`hat-turn`): the pointer moves over this standing composition. The Repo, the engine, the corpus, the herm, the pool and
  // the front stay up; the worn hat comes off, the next goes on, and the daemon island opens again under it.
  let turnLift: (face: string | null) => Promise<void> = async () => {};
  /** The face a turn puts on next: its own lit life beside the worn face ends as the worn one's does, since it stands as the mount after. */
  let dressing: number | null = null;
  /** The herm's stand on its place between two hats: a hat dresses beside it, and each opening ends on its answer. */
  let hermAlone: Promise<void> = Promise.resolve();
  const endLife = async (ordinal: number): Promise<void> => {
    if (faceLife.state(ordinal).kind !== "dark") await faceLife.close(ordinal, "the vessel turns to another face");
    await faceLife.dark(ordinal);
  };
  const refoldGates = async (): Promise<void> => {
    await gateSweepOwner.refold();
    floorGatesMoved();
  };
  /** NO PEER READS THROUGH THE WORN HAT FROM HERE: its gates, their sessions, the relay, its siblings, its grants and its dial. */
  const endHatReach = async (): Promise<void> => {
    // A face reaching dark replays no light while the hat turns.
    replayLight = () => {};
    replayLightNow = async () => {};
    gatesArmed = false;
    syncSessions.drop(() => true);
    intentRelay?.close();
    intentRelay = null;
    restandSiblings = null;
    registerRelayPlanes = null;
    siblings?.disconnect();
    siblings = null;
    siblingGate = null;
    faceGrantRing = null;
    if (ringlessGate !== null) { selfSlotFedGate = ringlessGate; ringlessGate = null; }
    dropHatDial();
    reverdict();
    await refoldGates();
    syncSessions.drop(() => true);   // a session that opened while the gates stood down
  };
  /** WHAT THE WORN HAT ALONE OWNS in this Repo: its planes, its catalog, its selves record, its daemon slots and canon, and its private
   *  layers of other wikis. A realm's layer and a Nexus board belong to no one face, so neither reads here. */
  const wornDocuments = (): string[] => {
    const worn = hats.worn();
    if (worn === null) return [];
    const { identitiesUrl, circlesUrl, sessionsUrl, intentsUrl, personaUrl } = bootstrap;
    const urls = [identitiesUrl, circlesUrl, sessionsUrl, intentsUrl, personaUrl, selvesRecordOf(worn.group).url].map((url) => url ? documentIdOfUrl(url) : null);
    const relation = worn.proof?.relation ?? null;
    const device = deviceDocs.ids().filter((id) => deviceDocs.bagOf(id, [{ group: worn.group, relation, face: worn.group }])?.face === worn.group);
    const layers = [...slotDocsNamed].flatMap(([bagId, ids]) => isFaceSlotBag(bagId) ? [...ids] : []);
    return [...new Set([...urls, faceCatalogDocId, ...device, ...layers])].filter((id): id is string => id !== null && id !== undefined);
  };
  /** The hat's documents leave the Repo with it, each saved first: the next wear reads them from rest. */
  const leaveDocuments = async (ids: readonly string[]): Promise<void> => {
    const held = ids.filter((id) => Object.hasOwn(repo.handles, id));
    await repo.flush(held as never);
    for (const id of held) await repo.removeFromCache(id as never);
  };
  const undressHat = async (): Promise<void> => {
    const leaving = mountFace;
    await hermAlone.catch(() => {});   // a dress that failed may leave the herm still waking
    await undressPhases("producers");
    if (composed !== null && hats.worn() !== null && vmManager !== undefined) {
      // The seams below commit what THIS flush settled: a put that landed after the wear's own flush rides it, and an unlock turns with no other.
      const reading = await flushShores("hat");
      settledAtClose = reading.islands.flatMap((part) => (part.answered ? part.settled ?? [] : []));
      await sealWorkspaces();
      await sealFacePool();
      settledAtClose = [];
      await wikiActivation.worn.rest();
    }
    // THE ACTORS CLOSE EACH LIFE: work in hand ends, the saves seal under the face's own session, and nothing more admits.
    if (leaving !== null) await endLife(leaving);
    if (dressing !== null && dressing !== leaving) await endLife(dressing);
    await turnLift(null);
    islandHat.leave();
    await undressPhases("flush", "signers", "islands", "resources");
    catalogViewOf(composed?.assembly.catalogHandle)?.bindFace(null);
    faceBasesKeeper?.stop();
    faceBasesKeeper = null;
    for (const holder of kelHolders.splice(0)) holder.dispose();
    promoteWiringRef = null; promoteHandlers = null; pushPromoteSnapshot = null; setupPromotePanel = null; rebuildPromoteWiring = () => {};
    selvesCatalogEntry = null;
    personaSelves = null;
    const owned = wornDocuments();
    // Each name the hat's islands gave files under the face worn as it is read, so none outlasts this one.
    slotDocsNamed.clear();
    faceCatalogDocId = null;
    sealedCells.bags = () => [];
    awaitPools();
    pourOutcome = async () => ({ leaves: [] });
    if (composed !== null) await composed.assembly.turnFace({});
    await leaveDocuments(owned);
    turnBootstrap(null);
    mountFace = null;
    const worn = hats.worn();
    hats.wear(null);
    if (worn !== null) hats.leave(worn.group);
    mapMoved();
    reverdict();
    // Nothing of the hat stands bound now, so the herm wakes on its place while the next hat dresses.
    hermAlone = wikiActivation.worn.placeAlone();
    hermAlone.catch(() => {});   // `openOver` reads its answer
  };
  /** The bootstrap names the planes of the face worn now; the place's own document never moves. */
  const turnBootstrap = (group: string | null): FacePlaneUrls => {
    const planes = group === null || faceBootTiddlers === null ? null : bootFacePlanes(faceBootTiddlers, group);
    const face: FacePlaneUrls = planes === null ? {} : facePlanesWhole(planes);
    bootstrap = { daemonUrl: bootstrap.daemonUrl, personaPlanes: planes?.personaPlanes ?? bootstrap.personaPlanes, ...face };
    return face;
  };
  /** Open whichever hat the pointer names (or none) over the standing composition, and wait on its island's word. */
  const openOver = async (): Promise<void> => {
    if (composed === null) throw new Error("no composition stands to wear a face over");
    await openHat({ ...composed, first: false });
    await daemonVm.workerEa;
    await hermAlone;
    wikiActivation.worn.stand();
  };
  const dressHat = async (mount: FaceMount): Promise<void> => {
    faceBootTiddlers = readBootTiddlers(bootstrapPath) ?? {};
    hats.stand(hatOfMount(mount));
    hats.wear(mount.personaGroupId);
    const seed = await loadFaceAtomOfGroup(mount.personaGroupId);
    if (!seed) throw new Error("this face holds no atom; re-found or re-admit it");
    try { hats.dress(mount.personaGroupId, { atom: faceAtomKeyFromSeed(seed, mount.personaGroupId) }); } finally { seed.fill(0); }
    await composed!.assembly.turnFace(turnBootstrap(mount.personaGroupId));
    await turnLift(mount.personaGroupId);
    await openOver();
    await watchWornKahu();
    await recountKahuProtected();
    holdHatWarm();
    slotActiveWikiId = wikiId;
    activeWikiSource = "boot-arg";
    liveHat();
    gatesArmed = true;
    reverdict();
    await refoldGates();
    if (seatSettler) void islandAnswers().then(() => seatSettler.onFold(), () => undefined);
  };
  const standBare = async (): Promise<void> => {
    await faceLife.closeAll("the vessel stands on the herm alone");
    await turnLift("place");
    await openOver();
    liveHat();
  };
  const turnHat = hatTurn<FaceMount>({ endReach: endHatReach, undress: undressHat, dress: dressHat, bare: standBare, worn: wornGroup });
  /** Whether the house canon reads the same documents for `mount`'s face: the composition holds that canon as its own layers. */
  const canonHolds = async (mount: FaceMount): Promise<boolean> => {
    const seed = await loadFaceAtomOfGroup(mount.personaGroupId);
    if (!seed) return true;   // the dress names it
    let vesselKey: string;
    try { vesselKey = faceAtomKeyFromSeed(seed, mount.personaGroupId).key; } finally { seed.fill(0); }
    const theirs = await standKahuCanon({ repo, sealHome, vesselKey, personaGroupId: mount.personaGroupId });
    const line = (docs: KahuCanonDocs): string => JSON.stringify(Object.entries(docs).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    return line(theirs) === line(kahuCanon);
  };
  const wearMounted = async (ward?: WardCredential): Promise<WearAnswer> => {
    if (!sovereign || composed === null || placeClass === "herm") return { whole: "this composition holds no sovereign readers" };
    const mount = await sovereign.faceMount(storageDir);
    if (mount === null) return { whole: "the mount names no face" };
    if (mount.personaGroupId === wornGroup()) return { turned: true };
    if (!promoteVerbsStand) return { whole: "this composition stood with no face's verbs" };
    if (!await canonHolds(mount)) return { whole: "the house canon reads other documents for this face" };
    // A SAVE THAT CANNOT SEAL REFUSES THE TURN BEFORE ANYTHING MOVES.
    if (mountFace !== null) {
      try { await drainFaceSaves(mountFace); } catch (error) { return { turned: false, refused: error instanceof Error ? error.message : String(error) }; }
    }
    bootWard = ward;
    dressing = mount.handleIndex;
    try { return await turnHat(mount); }
    catch (error) { return { whole: error instanceof Error ? error.message : String(error) }; }
    finally { bootWard = undefined; dressing = null; }
  };

  const orchestration: VesselOrchestration<VesselIslandPool> = {
    keel, wikiSlot,
    // The shared cap composer resolves the slot first → it calls openDaemon with slot PRESENT; the
    // wrapper bridges the required-slot field to the optional-slot impl the herm caps share.
    openDaemon: ({ assembly, slot }) => openDaemon({ assembly, slot }),
    wireVerbs, afterDaemon, makePool, servedCore: serving.coreHash, afterLive,
  };

  return {
    islandCaps, islandVessel,
    disposeIslandFloor: () => islandFloor.dispose(),
    // A sovereign composition lifts its mounted face (by its PersonaGroup, else the place it stands as); the floor lifts none.
    liftFace: sovereign ? (wornGroup() ?? "place") : null,
    onShutdown: (entry) => { stood.push(entry); },
    dropCompositionSessions, dropHatSessions, wearMounted,
    standingParts: () => stood.map((entry) => entry.what),
    onLiftTurn: (turn) => { turnLift = turn; },
    cidDir,
    ...(liveMeshSelf ? { meshSelf: liveMeshSelf } : {}),
    repo, storeClaim, catalogHandle, placeSigner, nexusPubkey, floorGates, carriagePull, mountFace: mountGateFace,
    restartWiki: reloadWikiAfterVerb, promoteActs,
    vesselGateKey:   vesselIdentity.verifyingKey,
    daemonDocUrl:    () => bootstrap?.daemonUrl ?? "",
    hearthDaemonUrl: () => (bootstrap as { hearthDaemonUrl?: string | null } | undefined)?.hearthDaemonUrl ?? null,
    // EVERY carried face's own selves record, each reached by the group that face's sealed anchors name: a name of one
    // face lands in that face's record and in no other's. Each record answers the rest the bag map files it under, read
    // live: sealed under its lit face, shut until its face lifts, clear where nothing maps it.
    personaSelves:   () => (personaSelves ??= provenPlanes.size > 0
      ? repoPersonaSelvesPlane(repo, [...provenPlanes].map(([personaGroupId, url]) => ({ personaGroupId, url })), async () => {
          const faces: { handleIndex: number; personaGroupId: string }[] = [];
          for (const handleIndex of await listAnchoredPersonas()) {
            const anchors = await loadIdentityAnchors(handleIndex);
            if (anchors) faces.push({ handleIndex, personaGroupId: anchors.personaGroupId });
          }
          return faces;
        }, {
          restOf: (documentId) => selvesRestOf(sealedBagOf(documentId)),
          opened: (record) => { selvesCatalogEntry?.(record); },
        })
      : null),
    // A thunk: the dial's gate key settles before any act runs. No walk dial re-presents in the daemon, so a taken
    // walk dials at the next stand.
    walkDial: { dialGate: () => joinGatePubKey?.toLowerCase() ?? null, represent: null },
    // A roll lands on THIS Repo, the replica this hearth's walkers sync, and the refold serves the hosting doc it opened.
    hostingDoor: { withRepo: (act) => act(repo), rolled: async (nexusAid) => { await awaitOnRolled(afterRoll(nexusAid)); } },
    // THE CUT'S FOUR READS (custody#/the-cut). Each reads live when a cut asks: the face this composition mounts
    // lit, this vessel's own edge on that face's fleet board (the reading the dyad door serves the island), the
    // island's memory section under the vessel's own signed ask, and the face's key history off the local board.
    sessionDoor: nodeSessionDoor({ pin: dialAnchor.pin, sealHome, onLog: (line) => console.log(`[session] ${line}`) }),
    liftSessionSign,
    // T3: the lock seals, under the leaving session, every waiting save of its face before the flush, so a stand-down
    // (each session's close) and a lock land the same way.
    sealedRestLock: async (signer) => {
      const session = sessionIds.get(signer);
      if (session) { try { await sealedRest.rebook(session); } catch { /* it keeps waiting */ } }
      await sealedRest.lock(session?.id ?? "no-session-booked-here");
    },
    restOwed: {
      mark: () => owedWatch.mark(),
      // THE CALL'S OWN CHANGES (`call-touches`): each document waits until this replica holds the heads the call reached
      // (an island's change crosses its sync leg first), then those documents alone flush. No clock decides the change
      // absent: a change whose leg went (the daemon island restarted, the engine fell) before it arrived, and a flush that
      // fails, answer owed by name, never sealed; a leg still syncing keeps the door waiting.
      owed: async (since, touches) => {
        const ids = Object.keys(touches ?? {});
        if (ids.length === 0) return null;
        const legGone: HeadsEnded = (fire) => {
          if (ISOLATE_ENGINE.fallen()) { queueMicrotask(fire); return () => {}; }
          const offFall = ISOLATE_ENGINE.onFall(() => fire());
          const offRestart = daemonHolder ? daemonHolder.onRestarted(() => fire()) : () => {};
          return () => { offFall(); offRestart(); };
        };
        const unsynced = await awaitCallHeads(repo, touches!, legGone);
        try { await repo.flush(ids.filter((id) => !unsynced.includes(id)) as never); }
        catch (error) { return owedWatch.owed(since, ids, { flushError: error instanceof Error ? error.message : String(error), unsynced }); }
        return owedWatch.owed(since, ids, { unsynced });
      },
    },
    sealedRestStandDown: () => standSealedRestDown(),
    facePoolStandDown: async () => { await facePoolWatch?.down("down"); await Promise.all([...workspaceWatches].map((w) => w.down("down"))); },
    heldSaves: () => sealedRest.store.held(),
    shoreFlush: () => flushShores(),
    // THE DOCUMENT CENSUS reads this vessel's own stores, read-only: the pointers this composition reads back, the roles
    // it knows its documents by, and the sealed rest under the worn session for a sealed document no handle holds.
    docCensus: () => {
      const idOf = (url: string | null | undefined): string | null => documentIdOfUrl(url);
      const daemonId = idOf(bootstrap?.daemonUrl);
      const roles = new Map<string, string>();
      const catalogId = idOf(catalogHandle.url)!;
      const pointers: Array<{ id: string } & DocRef> = [{ id: catalogId, kind: "catalog", by: "the catalog pointer" }];
      roles.set(catalogId, "catalog");
      if (faceCatalogDocId !== null) { roles.set(faceCatalogDocId, "catalog"); pointers.push({ id: faceCatalogDocId, kind: "catalog", by: "the face's catalog" }); }
      if (daemonId !== null) { roles.set(daemonId, "daemon"); pointers.push({ id: daemonId, kind: "pointer", by: "the bootstrap's daemon document" }); }
      return readDocCensus({
        storageDir, repo: repo as unknown as DocCensusDoor["repo"], roles: () => roles, pointers: () => pointers,
        openSealed: async (id) => (await sealedRest.store.loadRange([id])).flatMap((c) => (c.data !== undefined ? [c.data] : [])),
      });
    },
    floorStanding: () => checkoutFloorStanding,
    get floorKey() { return floorKeyGrant; },
    backupDoor: {
      mountFace: () => mountFace,
      ownEdgeShadowed: async () => {
        const fleetRoot = fleetRootOf(hats.worn());
        if (!fleetRoot) return false;
        for (let tries = 0; tries < 3 && !shadowRing.fold(); tries++) {
          try { await shadowRing.refold(); } catch { return true; }
        }
        const standing = shadowRing.deviceStanding(fleetRoot, wornAtomKey());
        return standing === "aside" || standing === "unknown";
      },
      // Null while no daemon island stands, so a cut there refuses `memory-unavailable` by name.
      get cutMemory() {
        if (!daemonVm) return null;
        return async (to: Uint8Array) => {
          // The cut read this vessel's shadow at its entry; the ask says so, and the holder reads none of its own.
          const out = await islandAsk(daemonHolder)((ports) => askIslandMemory({
            ...ports, act: "cut",
            facts: { to: Buffer.from(to).toString("hex"), shadow: MEMORY_CUT_SHADOW_READ },
            vesselKey: wornAtomKey(), sign: (image) => wornAtom().sign(image),
          })).answer;
          const holds = Array.isArray(out["holds"]) ? out["holds"] as Array<{ bagId: string; founding: string; keyVersion: string }> : [];
          if (typeof out["section"] !== "string") throw new Error("the island answered no memory section");
          return { section: out["section"], holds };
        };
      },
      kel: (prefix) => readLocalPersonaKelChain(repo, prefix),
      // THE IMPORT'S TWO ASKS (custody#/the-restore), each signed as the vessel: the island names a door for one
      // import, then takes the section beside its pair's secret half sealed to that door.
      get memoryDoor() {
        if (!daemonVm) return null;
        return async () => {
          const out = await islandAsk(daemonHolder)((ports) => askIslandMemory({
            ...ports, act: "door", facts: {},
            vesselKey: wornAtomKey(), sign: (image) => wornAtom().sign(image),
          })).answer;
          if (typeof out["door"] !== "string" || !/^[0-9a-f]{64}$/.test(out["door"])) throw new Error("the island named no door");
          return Uint8Array.from(Buffer.from(out["door"], "hex"));
        };
      },
      get importMemory() {
        if (!daemonVm) return null;
        return async (section: string, sealedSecret: string) => {
          const out = await islandAsk(daemonHolder)((ports) => askIslandMemory({
            ...ports, act: "import", facts: { section, secret: sealedSecret },
            vesselKey: wornAtomKey(), sign: (image) => wornAtom().sign(image),
          })).answer;
          return Array.isArray(out["results"]) ? out["results"] as Array<{ bagId: string; keyVersion: string; outcome: string; cause?: string }> : [];
        };
      },
    },
    residency, carriageRelay, nexusDial, bulb, emit, orchestration,
    siblingChannel:   () => siblings?.status() ?? null,
    openDaemon, wireVerbs, afterDaemon,
    realmStanding:    async () => (realmPlane ? await realmPlane.standing() : new Map()),
    lightFace: (ordinal) => lightFace(ordinal), dropFace, mountOrdinal: () => mountFace,
    // A lit sibling counts once its actor reads lit and its own place session stands: its lane books under its own chain, or not at all.
    composedOrdinals: () => [...siblingFaces].filter(([group, f]) => faceLife.state(f.ordinal).kind === "lit" && siblingSessions.get(group)?.cell.session() != null).map(([, f]) => f.ordinal),
    faceLife,
    // Every face closes held: none lights again on this composition, whose key drops or which stands down next. A whole lock
    // closes strict: a face whose saves did not seal rejects, and its key stays open.
    closeFaces: (reason, options) => { recardArmed.clearAll(); return faceLife.closeAll(reason, { hold: true, ...(options?.strict === true ? { strict: true } : {}), ...(options?.stop === true ? { stop: true } : {}) }); },
    releaseFace,
    releaseFaces: () => { for (const ordinal of faceLife.ordinals()) releaseFace(ordinal); },
    // A REFUSED FACE'S HELD SAVES HOLD THE VESSEL KEY OPEN: a dark face reads past CLOSED, and its saves still wait unsealed
    // here, so no whole lock lands over them (the custody door names the refusal and its cures first; `holdFaces` answers no behind it).
    // ONE FACE'S OWN LOCK composes nothing unless it is the mount (the door gates that): an unmounted refused face may shut for
    // itself, its saves staying held in this composition's memory, so its hold reads the actor alone.
    holdFace: (ordinal) => { recardArmed.clear(ordinal); return faceLife.hold(ordinal); },
    // Every face reads, none skipped: each past CLOSED takes its hold, and one standing lit answers no.
    holdFaces: () => { recardArmed.clearAll(); return faceLife.ordinals().map((ordinal) => faceLife.hold(ordinal) && heldSavesOf(ordinal) === 0).every(Boolean); },
    // EACH REFUSED FACE THAT HOLDS SAVES, whether or not a lock holds it: the gate every composition-ending act reads.
    refusedHolds: () => refusedHoldEntries(refusedHeldDocs.keys(), heldSavesOf, (ordinal) => faceLife.refusedCause(ordinal) ?? refusedHeldCause.get(ordinal) ?? null),
    // EACH DARK ENTRY COUNTS ITS HELD SAVES: what a refused face's teardown kept in memory for its next light.
    refusedLights: () => faceLife.refusedLights().map((r) => ({ ...r, heldSaves: heldSavesOf(r.ordinal) })),
    refusedCloses: () => faceLife.refusedCloses(),
    replayLight: () => replayLightNow(),
    poolSettled: async () => { await poolsArmedNow; await facePoolWatch?.armed; await Promise.all([...workspaceWatches].map((w) => w.armed)); return pourOutcome(); },
    armRecard: (ordinal) => { recardArmed.arm(ordinal); },
    disarmRecard: (ordinal) => { const left = recardArmed.armed(ordinal); recardArmed.clear(ordinal); return left; },
    onMountClosed: (listener) => { mountClosedListeners.add(listener); return () => { mountClosedListeners.delete(listener); }; },
    siblingFaceOf: (presenter) => { const key = bareFaceKey(presenter); return siblingOfFace(key) !== null ? key : undefined; },
    daemonVm:         () => daemonVm,
    islandAnswers: () => islandAnswers(),
    restartDaemonIsland: (reason) => daemonHolder.restart(reason),
    daemonIslandState: async () => ({ restarts: daemonHolder.restarts, leg: await daemonVm.syncLegReady() }),
    eventBus:         () => eventBus,
    slotActiveWikiId: () => slotActiveWikiId,
    activeWikiSource: () => activeWikiSource,
    homeWikiSettled:  () => homeWikiRead,
    wikiAwaitsFace:   () => wikiAwaitsFace,
    teardown,
  };
}

/**
 * Open the FULL node Lararium — composeLararium's #has-cap-stack runs the shared keel sequence
 * (substrate → wiki-slot → daemon → verbs → wiki → pool → daemon-first ea-gate → primary-wiki mount
 * → live). Behaviour stays identical to the pre-cap-stack boot; the only change is the composed wrap.
 */
export async function openNodeVessel(opts: NodeVesselOptions): Promise<NodeVesselResult> {
  const p = await prepareNodeBoot(opts, "lararium");
  // A composition that refuses past its prep stands down whole, so its store name and its listeners never outlive it.
  try {
    return await composeNodeVesselOn(opts, p);
  } catch (e) {
    return closeRefusedComposition(e, p.teardown);
  }
}

/** One session sign lift: the book the UDS seat books session calls into, and the door the daemon island signs through. */
export interface SessionSignLift {
  readonly book: SessionSignBook;
  readonly door: SessionSignDoor;
  /** The lift seated the door on the record: every session seated before it rebooks its waiting saves now. */
  readonly seated: () => void;
}

/** The canon versions the herm's live edits name, read off the place's working layer; empty where none stands, null where it will not read. */
async function hermEditBases(repo: Repo, place: LarDoc | undefined): Promise<Map<string, string> | null> {
  const url = tiddlerText(ownEntry(place?.tiddlers, floorSlotTitle(HERM_WIKI_SLUG, "working")));
  if (!url) return new Map();
  const edits = await repo.find<LarDoc>(url as AutomergeUrl).then((h) => h.doc(), () => undefined);
  return edits ? editBases(Object.values(edits.tiddlers ?? {}).map((entry) => plainValue(entry) as LarTiddlerRecord)) : null;
}

/**
 * The composition's own unbound line, beside the daemon island's (which reads binding mints over its own Repo): each
 * document a cap created on this vessel's Repo while it built and named under no pointer (`capMintsUnpointed`).
 */
function sayCapMints(repo: Repo, say: (line: string) => void): void {
  const loose = capMintsUnpointed(repo);
  const caps = [...new Set(loose.map((m) => m.cap))];
  say(`unbound documents a cap minted at compose: ${loose.length}${caps.length > 0 ? ` (${caps.join(", ")})` : ""}`);
}

async function composeNodeVesselOn(opts: NodeVesselOptions, p: NodeBootPrep): Promise<NodeVesselResult> {
  // A Lararium is a hearth that is ALSO a first-class mesh-node: when self-announce params are supplied,
  // it composes the carriage (meshpalace + carriage) ALONGSIDE the wiki-full core — it carries + navigates
  // the FLOW-map for its own routing (carry-without-reserve; no second read-face, no conflict over the oracle doc).
  const carriageCaps = opts.meshSelf ? carriageStack({
    repo:        p.repo,
    vesselKey:   p.vesselGateKey,
    self:        { ...(p.meshSelf ?? opts.meshSelf), gatePubKey: p.vesselGateKey },
    pullFlow:  p.carriagePull,
    onLog: (l) => console.log(`[lararium] ${l}`),
  }) : [];

  // ── The WHO plane at the ANCHOR — resolve this island's own board; announce NOTHING ──
  // The identity twin of the browser leaf's whoFaceCap, the SAME cap composed by the SAME contract: the node
  // anchors the confederation, so its gate key scopes the board its leaves resolve, and both vessels layer the
  // one crossroads-advertised doc. The node already REGISTERS the crossroads plane into the oracle plane for its leaves to find;
  // composing here makes it RESOLVE that board too, so a hearth RECOGNISES the peers it federates with instead
  // of carrying a WHO plane it can only advertise. Unconditional — an anchor always holds its own island key
  // (unlike a leaf, which needs a relay + gate before any board can sync).
  //
  // NO BOOT-TIME FACE: the cap takes no card and publishes nothing. Binding the vessel never announces the
  // identity; disclosure rides the component's deliberate `announce`, and the only key at boot would be this
  // vessel's substrate key — the one co-surface the two-key atom forbids on a social board.
  const crossroadsHandle = await materializeSharedLarDoc(p.repo, crossroadsDocUrl(p.nexusPubkey), "board:crossroads");
  // The prep owns each role cap's disposer and drains them after the final sealed flush, before its islands close.
  const roleCaps: Array<() => void | Promise<void>> = [];
  p.onShutdown({ what: "the role caps", phase: "signers", down: async () => {
    await shutdownComposition(roleCaps.splice(0).map((down) => ({ what: "a role cap", down })));
  } });
  const extraCaps = [
    ...carriageCaps,
    whoFaceCap({ repo: p.repo, crossroadsHandle, nexusPubkey: p.nexusPubkey }),
  ].map((cap) => ({
    ...cap,
    build: async (resolve: Parameters<typeof cap.build>[0]) => {
      const component = await cap.build(resolve);
      if (cap.dispose) roleCaps.push(() => (cap.dispose as (c: unknown) => void | Promise<void>)(component));
      return component;
    },
  }));
  // THE LIFT COMPOSES before the keel (slice 5b): a nested stack over the floor's record (`islandLiftStack`), seating
  // `sessionSign` only on a sovereign composition; every island reads `islandCaps` by reference at ask
  // time, so a daemon island that stands inside the compose reaches it. The book stands either way (the UDS seat books
  // into it); at the floor no door reaches the record, and an island's `session:sign` answers `signer-unavailable`.
  // The lift's dispose drops the composition's session owners. The prep owns that dispose on both a live stop and a
  // refused compose, after draining producers and flushing while the lift and daemon still answer.
  // THE LIFT TURNS WITH THE WORN FACE: a wear locks it and lifts the next face over a fresh book, so a sign one face's call still
  // holds refuses `lift-locked`, and no session of it stands booked under the next.
  let sessionSign = p.liftSessionSign();
  let lifted: { dispose(): void | Promise<void> } | null = null;
  const liftFace = async (face: string): Promise<void> => {
    lifted = await composeVessel(islandLiftStack(p.islandVessel, { face, sessionSign: sessionSign.door, drop: p.dropHatSessions }));
    sessionSign.seated();
  };
  if (p.liftFace !== null) {
    roleCaps.push(async () => { await lifted?.dispose(); p.dropCompositionSessions(); });
    await liftFace(p.liftFace);
  }
  p.onLiftTurn(async (face) => {
    await lifted?.dispose();
    lifted = null;
    if (face === null) return;
    sessionSign = p.liftSessionSign();
    await liftFace(face);
  });
  // The prep owns every role cap, including a partially built composition's lift.
  const result = await composeLararium<VesselIslandPool>(p.orchestration, extraCaps);
  // THE PORCH ANSWERS FOR THE FLOOR: `/floor/<AID>` hands a stranger the release entries this board carries (each with its lineage),
  // and `/cas/<cid>` the blobs the head release names. A hearth with neither a dispatcher nor a server answers no porch.
  if (opts.httpServer || opts.dispatcher) {
    const porch = mountFloorPorch({
      ...(opts.httpServer ? { httpServer: opts.httpServer } : {}), ...(opts.dispatcher ? { dispatcher: opts.dispatcher } : {}), repo: p.repo,
      nexusPubkey: p.nexusPubkey, casDir: p.cidDir, serveCas: true,
      bases: async () => (await hermEditBases(p.repo, (await p.repo.find<LarDoc>(p.daemonDocUrl() as AutomergeUrl)).doc())) ?? new Map<string, string>(),
      onLog: (line) => console.log(`[lararium] ${line}`),
    });
    roleCaps.push(() => porch.dispose());
  }

  // NO EARLY READY: the composition returns once its daemon island answers verbs.
  await p.islandAnswers();
  sayCapMints(p.repo, (line) => console.log(`[lararium] ${line}`));
  let down: Promise<FacesClosed> | null = null;
  return {
    islandCaps: p.islandCaps,
    // Read live: the lit face's home preference may move the active wiki after the composition returns.
    get activeWikiId() { return p.slotActiveWikiId(); },
    get activeWikiSource() { return p.activeWikiSource(); },
    homeWikiSettled: () => p.homeWikiSettled(),
    wikiAwaitsFace: p.wikiAwaitsFace(),
    pool: result.pool, repo: p.repo,
    ports: {
      place: (surface, binding, msg) => surface === "daemon" || !result.pool.has(surface)
        ? { ok: false, reason: "surface-unknown" } : result.pool.placePort(surface, binding, msg),
      close: (binding) => result.pool.closePortBinding(binding),
    },
    store: result.assembly.composite,
    daemon: p.daemonVm(),
    restartDaemonIsland: p.restartDaemonIsland,
    daemonIslandState: p.daemonIslandState,
    lightFace: p.lightFace, dropFace: p.dropFace, mountOrdinal: p.mountOrdinal, composedOrdinals: p.composedOrdinals, faceLife: p.faceLife, closeFaces: p.closeFaces, releaseFace: p.releaseFace, releaseFaces: p.releaseFaces, holdFace: p.holdFace, holdFaces: p.holdFaces, refusedLights: p.refusedLights, refusedCloses: p.refusedCloses, refusedHolds: p.refusedHolds, replayLight: p.replayLight, poolSettled: p.poolSettled, armRecard: p.armRecard, disarmRecard: p.disarmRecard, onMountClosed: p.onMountClosed, siblingFaceOf: p.siblingFaceOf, restartWiki: p.restartWiki, promoteActs: p.promoteActs,
    wikiDocUrl:       result.wikiHandle?.url ?? null,
    catalogHandleUrl: p.catalogHandle.url,
    daemonDocUrl:     p.daemonDocUrl(),
    // A node hearth carries and serves its own face; when it was ADMITTED instead, its bootstrap names the
    // hearth it asks. Null here reads "this vessel IS the hearth", never "unknown".
    hearthDaemonUrl:  p.hearthDaemonUrl(),
    get personaSelves() { return p.personaSelves(); },   // a wear proves planes the last hat did not
    walkDial:         p.walkDial,
    hostingDoor:      p.hostingDoor,
    sessionDoor:     p.sessionDoor,
    get sessionSigns() { return sessionSign.book; },
    wearMounted:     p.wearMounted,
    standingParts:   p.standingParts,
    sealedRestLock:  p.sealedRestLock,
    restOwed:        p.restOwed,
    sealedRestStandDown: p.sealedRestStandDown,
    facePoolStandDown: p.facePoolStandDown,
    heldSaves:       p.heldSaves,
    docCensus:       p.docCensus,
    shoreFlush:      p.shoreFlush,
    floorKey:        p.floorKey,
    floorStanding:   p.floorStanding,
    backupDoor:      p.backupDoor,
    floorDocUrl:     result.assembly.islandHandle.url,
    larariumDocUrl:   result.assembly.larariumHandle?.url ?? null,
    phase: "live",
    eventBus: p.eventBus(),
    // Graceful shutdown tears the pool down AND closes the crossroads + stops the client dial-out (Socket A), each a
    // no-op when none stood, so no timer / client socket leaks past close.
    stopTick: () => { void result.pool.disposeAll(); void p.carriageRelay?.close(); p.nexusDial?.stop(); },
    teardown: (closeSessions) => (down ??= (async () => {
      // EVERY FACE CLOSES THROUGH ITS ACTOR FIRST (a stop, a slide, a wear change): its visits refuse, its work settles and its
      // saves drain before anything below flushes or tears down, and before any next composition lights a face.
      const closed = await p.closeFaces("the composition stands down", { stop: true });
      if (closeSessions) p.onShutdown({ what: "the external sessions", phase: "flush", down: closeSessions });
      await p.teardown();
      return closed;
    })()),
    floorGates: p.floorGates,
    siblingChannel: p.siblingChannel,
    storeClaim: p.storeClaim,
    mountManifest: result.assembly.mountManifest,
  };
}

/**
 * Open a node Herm (Lares Viales) — composeHerm's public #has-cap-stack: substrate + the daemon
 * immune core + the pool that stands the herm wiki + a writable meshpalace FLOW-map + the read-face that serves it.
 * The daemon boots WITHOUT a user wiki (its own bag = bootstrap.daemonUrl); registerBags omits the
 * absent wiki bags. Requires an HTTP server for the FLOW-map read-face.
 */
export async function openNodeHerm(opts: NodeVesselOptions): Promise<NodeHermResult> {
  if (!opts.httpServer) {
    throw new Error("[lararium] openNodeHerm requires opts.httpServer (the FLOW-map read-face serves over it)");
  }
  const p = await prepareNodeBoot(opts, "herm");
  try {
    return await composeNodeHermOn(opts as NodeVesselOptions & { httpServer: NonNullable<NodeVesselOptions["httpServer"]> }, p);
  } catch (e) {
    return closeRefusedComposition(e, p.teardown);
  }
}

async function composeNodeHermOn(
  opts: NodeVesselOptions & { httpServer: NonNullable<NodeVesselOptions["httpServer"]> }, p: NodeBootPrep,
): Promise<NodeHermResult> {
  // ── The WHO plane at a WAYFARER — recognition for a vessel that holds no face to lose ──
  // A Herm carries a Place DID and NO persona: there are no local human keys to steal at a crossroads. That
  // makes it the vessel with the least to risk and the most to gain from the board — it already recognises
  // BANS (the antigen ring rides its carriage), so reading the WHO plane completes the pair: it recognises
  // the presenters those bans name. The cap cannot betray the asymmetry, because it holds no card to publish.
  const hermCrossroads = await materializeSharedLarDoc(p.repo, crossroadsDocUrl(p.nexusPubkey), "board:crossroads");
  // The realm-announce board the herm folds its carriable PUBLIC books from: a public board apart from the crossroads bag.
  const hermAnnounces = await materializeSharedLarDoc(p.repo, realmAnnounceDocUrl(p.nexusPubkey), "board:realm-announce");
  // A HERM SIGNS NOTHING AND SEATS NO LIFT: each face's veil rests in its island's own custody, so no member rides a lift here.
  const herm = await composeHerm({
    extraCaps: [whoFaceCap({
      repo: p.repo, crossroadsHandle: hermCrossroads, nexusPubkey: p.nexusPubkey,
    })],
    keel:        p.orchestration.keel,
    openDaemon:  p.openDaemon,
    makePool:    p.orchestration.makePool,
    wireVerbs:   p.wireVerbs,
    afterDaemon: p.afterDaemon,
    repo:        p.repo,
    vesselKey:   p.vesselGateKey,
    httpServer:  opts.httpServer,
    ...(opts.dispatcher ? { dispatcher: opts.dispatcher } : {}),
    signer:      p.placeSigner,
    storageDir:  opts.storageDir,
    flowGates: p.floorGates,
    pullFlow:  p.carriagePull,
    ...(opts.meshSelf ? { meshSelf: { ...(p.meshSelf ?? opts.meshSelf), gatePubKey: p.vesselGateKey } } : {}),
    // Serve the HELD bulb by cid over the public floor (the OPEN path) — present only when the genesis stands.
    ...(p.bulb ? { bulb: p.bulb } : {}),
    // THE HERM RE-SHARE: `/cas/<cid>` serves a fleet peer's PUBLIC blob (landed write-through in its `cid/`) IFF the crossroads board — the public plane by construction — names the cid.
    publicCas: publicCasShore({
      casDir: p.cidDir,
      references: () => Object.entries(hermCrossroads.doc()?.tiddlers ?? {}).map(([title, record]) => ({ title, bagId: CROSSROADS_DOC_URI, record: plainRecord(record) })),
      bagTier: (bagUrl) => (bagUrl === CROSSROADS_DOC_URI ? "public" : null),
      // Public realm references and announced public books reach this shore by hash. Private, missing,
      // and undeclared references answer the same named refusal as an unknown CID.
      releasedFloor: () => releasedFloorCids({ board: hermCrossroads.doc(), nexus: p.nexusPubkey, casDir: p.cidDir }),
      realmReferences: () => hermRealmShoreBooks({
        realmStanding: () => p.realmStanding(),
        findDoc:       async (docUrl) => (await p.repo.find<LarDoc>(docUrl as AutomergeUrl).catch(() => null))?.doc() ?? null,
        announceDoc:   () => hermAnnounces.doc(),
        onLog:         (line) => console.log(`[herm] ${line}`),
      }),
    }),
    onLog:       (line) => console.log(`[herm] ${line}`),
  });
  // A HERM CARRIES THE ANSWER AND SIGNS NOTHING: the same `/floor/<AID>` the hearth answers, from the board it replicates; its bulb
  // face already carries `/cas`, and the released-floor lane above lends it the head's blobs.
  const porch = mountFloorPorch({
    httpServer: opts.httpServer, ...(opts.dispatcher ? { dispatcher: opts.dispatcher } : {}), repo: p.repo,
    nexusPubkey: p.nexusPubkey, casDir: p.cidDir, serveCas: false,
    onLog: (line) => console.log(`[herm] ${line}`),
  });
  // NO EARLY READY: the herm reports live only once its daemon island answers verbs; the porch stands down if it refuses.
  try { await p.islandAnswers(); } catch (e) { porch.dispose(); await herm.vessel.dispose(); throw e; }
  sayCapMints(p.repo, (line) => console.log(`[herm] ${line}`));
  p.emit("vessel-ready");
  p.emit("live");

  const dispose = async (): Promise<void> => {
    porch.dispose();
    await p.carriageRelay?.close();  // tear the crossroads down first (a no-op when none stood) — no WS server leak
    p.nexusDial?.stop();            // stop the client dial-out (Socket A) — a no-op when none stood
    // THE FLOOR OUTLASTS ITS ISLAND (T27, as the hearth's teardown runs): the daemon island's settlement round asks receipts
    // through the floor while it shuts, so the floor closes only after the island acked. A late worker ask then reads a miss.
    await herm.pool.disposeAll();   // the herm wiki rests its last words while the daemon still answers
    await p.daemonVm().shutdown();
    await p.disposeIslandFloor();
    await herm.vessel.dispose();   // reverse build order → read-face disposes (clears the HTTP handler)
  };
  return {
    islandCaps:       p.islandCaps,
    repo:             p.repo,
    store:            herm.assembly.composite,
    daemon:           p.daemonVm(),
    restartDaemonIsland: p.restartDaemonIsland,
    daemonIslandState: p.daemonIslandState,
    lightFace: p.lightFace, dropFace: p.dropFace,
    floorDocUrl:     herm.assembly.islandHandle.url,
    catalogHandleUrl: p.catalogHandle.url,
    larariumDocUrl:   herm.assembly.larariumHandle?.url ?? null,
    phase:            "live",
    carriageRelayPort:       p.carriageRelay?.port ?? null,
    carriageRelayGatePubKey: p.carriageRelay?.gatePubKey ?? null,
    floorGates:       p.floorGates,
    storeClaim:       p.storeClaim,
    personaSelves:    p.personaSelves(),
    walkDial:         p.walkDial,
    hostingDoor:      p.hostingDoor,
    backupDoor:      p.backupDoor,
    heldSaves:        p.heldSaves,
    docCensus:        p.docCensus,
    floorKey:         p.floorKey,
    floorStanding:    p.floorStanding,
    mountManifest:    herm.assembly.mountManifest,
    dispose,
    teardown: async () => {
      try { await dispose(); } catch (e) { console.log(`[herm] teardown: ${e instanceof Error ? e.message : String(e)}`); }
      await p.teardown();
    },
  };
}
