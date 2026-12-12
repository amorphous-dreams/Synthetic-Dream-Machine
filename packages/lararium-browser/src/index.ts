/**
 * @lararium/browser — browser vessel for the Lararium causal-islands system.
 *
 * Island Sovereignty Law (isomorphic): each island boots a Repo-in-island via transferred
 * syncPort; derives tiddler state from its own CRDT doc; owns timing via rAF drain.
 *
 * Primary exports:
 *   BrowserVesselIslandPool — island pool (mountWiki / unmountWiki / disposeAll).
 *   browser-wiki-worker — Web Worker entry (compiled separately; not re-exported here).
 */

export { BrowserVesselIslandPool } from "./browser-vessel-island-pool.js";
export type { BrowserVesselIslandPoolOptions, PageLife, PageLifeFeed } from "./browser-vessel-island-pool.js";

export { openBrowserVessel, readBrowserVesselFaces, DAEMON_SURFACE_ID } from "./open-browser-vessel.js";
export { readHearthFloor, floorNexusOf, porchOriginOf, type HearthFloorRead } from "./browser-floor-read.js";
export { holdVesselLock, vesselLockName, vesselLeaderLockName, vesselOwnerLockName, vesselSessionLockName, ambientLocks } from "./vessel-lock.js";
export type { LockHost, VesselLockHold } from "./vessel-lock.js";
export { standVesselHouse, sessionLifetimeLock, VesselSessionRefused } from "./vessel-sessions.js";
export type { VesselHouse, VesselSession, VesselFloorState, VesselLockReport, VesselHouseCensus, LitVessel, SessionKeyHolder, VesselSessionRefusal, HouseAsk, FaceProviderDoor, FaceBooking, FaceSwitchOptions } from "./vessel-sessions.js";
export {
  FaceCustodyRefused, checkFaceName, readFaceCustody, readFaceCustodyPasskeys, bindFirstFaceSlot, unlockFaceCustody, lockFaceCustody,
  writeFaceRecord, readFaceRecord, clearFaceCustody, faceCustodyHeld, faceCustodyKeysHeld, standUnnamedFace, heldUnnamedFace,
  readFaceIndexEntries, faceGroupDigest,
} from "./browser-face-custody.js";
export { readBrowserWornRecord, writeBrowserWornRecord, BROWSER_WORN_HOME_DB, type BrowserWornRecord } from "./browser-worn-home.js";
export type { FaceCustodyStatus, FaceCustodyUnlock, FaceCustodyClear, FaceCustodyRefusalReading } from "./browser-face-custody.js";
export { mintEmber, answerEmberAsk, emberAskBytes, EmberRefused } from "./browser-ember.js";
export type { EmberExchange, EmberAsk } from "./browser-ember.js";
export { publishHandleBrowser } from "./browser-handle-publish.js";
export { burnFaceBrowser, attestFaceBrowser, resolveOwnerBurnHandBrowser } from "./browser-handle-verbs.js";
export { composeBrowser } from "./browser-caps.js";
export type { BrowserVesselOptions, BrowserVesselResult, ProjectionSurfaceFrame } from "./open-browser-vessel.js";
export { makeSurfaceReturnLeg } from "./surface-return-leg.js";
export type { SurfaceReturnLeg, ReturnLegVerdict, DaemonReturnDoor, PoolReturnDoor } from "./surface-return-leg.js";
export { HearthCanonGate, admittedCanonDocs, hearthCanonDocIds, isOwnHearthCrossing, provenCrossingPlanes, seatHearthCanon } from "./hearth-canon.js";
export type { HearthCanonDocs } from "./hearth-canon.js";

export type { CoherenceFrameWithRev } from "./wiki-coherence-frame.js";

export { createBrowserConnectionState, crossingStandingOf, observeRelayConnection } from "./browser-connection-state.js";
export type {
  BrowserConnectionSnapshot, BrowserConnectionListener, BrowserConnectionState, CrossingInputs, RelayConnectionAdapter,
} from "./browser-connection-state.js";

export {
  generateOrLoadBrowserVesselIdentity, foundBrowserPlaceKel, loadBrowserPlaceKel, readBrowserPlaceHead,
  openVesselIdb, idbGet, idbPut, idbDelete, idbKeys,
  readBrowserSeedWrap, writeBrowserSeedWrap, loadBrowserActivePersona, SEED_WRAP_STORE,
} from "./browser-vessel-identity.js";
export { browserVesselFaceTagDoor } from "./browser-face-atom.js";
// THE WARD DIALOG'S WORDS, by the ask's kind (`open`, `bind`, `retype`): a page names each ward ask truly.
export { wardAskWords, type WardAskKind } from "./browser-ward.js";
// BROWSER CUSTODY: a passphrase, paper or passkey slot (a passkey never alone) wraps the keystore's device seed and Keyhive Archives; the
// clear-password act asks through the confirm door.
export {
  sealBrowserKeystore, unlockBrowserCustody, lockBrowserCustody, readBrowserCustody, bindBrowserCustodySlot,
  unbindBrowserCustodySlot, clearBrowserCustody, BrowserCustodyRefused, CLEAR_CUSTODY_QUESTION, readBrowserCustodyPasskeys,
} from "./browser-custody.js";
export type {
  CustodyBindRoute, BrowserCustodyStatus, BrowserCustodyUnlock, BrowserCustodyClear, BrowserCustodyRefusalReading, ConfirmDoor,
} from "./browser-custody.js";
// ONE WARD ACT: the face root signs in a per-act worker, fresh from the passphrase the ceremony took for it.
export { browserWardSign, BrowserWardRefused } from "./browser-ward.js";
// THE BOOT'S CUSTODY STEP: each tab asks the person for its own unlock, or for a first slot before a face secret mints.
export { standBrowserCustody } from "./browser-boot-custody.js";
export type { CustodyAsk, CustodyAnswer, BootCustodyVerdict, StandBrowserCustodyOptions } from "./browser-boot-custody.js";
// The opt-in PRF wrap of a persona-root seed — beside the slot tree's seal, never the mint.
export { detectPrf, ambientPrfHost, wrapSeed, unwrapSeed, SeedWrapRefused, SEED_WRAP_HKDF_INFO } from "./seed-wrap-prf.js";
export type { PrfHost, PrfDetection, SeedWrapRecord, SeedWrapKeyClass } from "./seed-wrap-prf.js";
export type { BrowserVesselIdentity } from "./browser-vessel-identity.js";
// The two-layer pet-names (#64 stage 4): the PRIVATE own-persona label map (fleet-only; never PUBLICLY
// federates) + the PUBLIC own-published-face record. Browser twins of the node fs stores; distinct from the
// handle-book.
export {
  makeBrowserPersonaPetnameStore, makeBrowserPublicHandleStore, makeBrowserPersonaDeclarationStore,
} from "./browser-vessel-identity.js";

export {
  writeBlobsToCasOpfs, readCasBlobFromOpfs, readCasFileBytes, type CasFileHandleLike,
  fetchGenesisCasToOpfs,
  genesisCidFromBytes,
} from "./browser-genesis.js";

export { openBrowserDaemonVm, BROWSER_ISLAND_REST_PREFIX, VerbTable } from "./open-browser-daemon-vm.js";
export type {
  BrowserDaemonVmOptions,
  BrowserVerbTable, VerbReactor, BrowserVerbPlacementRequest,
} from "./open-browser-daemon-vm.js";
export { parseAdmitCarriage, toAdmitCarriage, ADMIT_KIND, StaleAdmitCarriage } from "./admit-carriage.js";
// THE FLEET-JOIN DOOR's joining half: this browser requests a face's fleet, then lands the answer into an admit.
export {
  browserFleetJoinRequest, browserFleetJoinLand, browserFleetJoinSettle, browserFleetJoinAbandon, browserVesselFaceKeyCustody, BrowserFleetJoinRefused,
} from "./browser-fleet-join.js";
// THE FLEET-JOIN DOOR's ROOT-HOLDER half: a face this browser founded offers and answers, with no node in the walk.
export { openBrowserSecretHome } from "./browser-secret-home.js";
// THE CARRIED SEAT: the second round of two files that seats a joined leaf with no road.
export { browserSeatRequest, browserSeatGrant, browserSeatGrantLand, browserJoinedFaces } from "./browser-fleet-seat.js";
export {
  browserFleetJoinOffer, browserFleetJoinAnswer, browserSeatDevice, browserRootFaces, browserFleetRootDoor, browserStandingFaceScopes, BrowserFleetRootRefused, issuedRecord,
  type BrowserRootFace, type BrowserSeatFace, type BrowserSeatInput,
} from "./browser-fleet-root.js";

// The mint-time context gate — refuse where a browser withholds, and name the cause and the cure.
export type {
  SecureContextVerdict, SecureContextReading, SecureContextHost, StoragePersistence, StorageReading, StorageHost,
} from "./secure-context-gate.js";
export {
  readSecureContext, assertCanMint, ambientHost, requestDurableStorage, ambientStorage, storageFloorReport,
} from "./secure-context-gate.js";
export { BROWSER_IDENTITY_CONTINUITY_DB, readBrowserIdentityContinuity } from "./browser-vessel-identity.js";
export type { BrowserIdentityContinuity } from "./browser-vessel-identity.js";
// THE FACE LABEL in this browser's origin-private file system (`face-labels/<F>.json`), the node's record by the shared seam.
export { writeBrowserFaceLabel, readBrowserFaceLabel, opfsFaceLabelShelf, browserOpfsRoot, BROWSER_LABEL_NO_OPFS, type OpfsDirectoryLike } from "./browser-face-labels.js";
export { dialBrowserKeeper, mintVesselLife, type BrowserKeeperClient, type KeeperActPort } from "./browser-keeper-client.js";
export { FLOOR_ACCEPT_ACT, VAULT_REKEY_ACT, isKeeperRoute, keeperSeatOf, type HandPass, type KeeperRoute, type KeeperSeat } from "./keeper-seat.js";
export type { WardRoute } from "./ward-core.js";
export { rekeyBrowserCustody, rekeyTreeOf, BrowserRekeyRefused, type TreeRekey, type RekeyTree } from "./browser-custody-rekey.js";
