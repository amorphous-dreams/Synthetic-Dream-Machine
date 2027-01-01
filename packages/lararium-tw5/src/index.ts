/**
 * @lararium/tw5 — TW5 as the active isomorphic render engine for Lararium.
 *
 * Primary exports:
 *   TW5Engine               — clean isomorphic TW5 VM (boot/render/tiddler mutation)
 *   IslandAdaptor           — causal-island↔TW5 wiki bridge; inbound buffer/flush + outbound writes
 *   MemoryTiddlerStore      — in-memory LarTiddlerStore (tests / fixtures)
 *
 * Widget tree ownership:
 *   The active TW5Engine builds the widgetTree and fakeDOM on each render call; the
 *   tree keeps TW5's own upward bubbling (dispatchEvent climbs parentWidget to the root).
 *   No messaging widget stands. A papalohe wire travels branch to branch as record +
 *   nalu: the reaction router (modules/reaction-router) hears a source's change, writes
 *   one msg record under the target instance's address, and fires tm-verse-event at
 *   wiki scope, outside the tree; the target's branch redraws on its msg's change.
 */

export {
  WikiStoreAdapter,
  projectWikiSensorium,
  buildFixtureIsland,
  runWikiConsistencyWitness,
  GLUE_SEEDS,
  OBSTRUCT_SEEDS,
} from "./wiki-store-adapter.js";
export type {
  WikiTiddlerReading,
  WikiSensoriumSnapshot,
  FixtureTiddler,
  WikiConsistencyWitness,
} from "./wiki-store-adapter.js";
export { TW5Engine } from "./tw5-vm.js";
export { stackOf } from "./has-stack.js";
export type { StackEntry } from "./has-stack.js";
export type { TW5CoreBootBlob } from "./tw5-vm.js";
export { HOME_WIKI_TITLE, HOME_WIKI_DEFAULT, homeWikiFilter, readHomeWikiSlug, selectHomeWikiSlug } from "./home-wiki.js";
export type { HomeWikiSelectionSource } from "./home-wiki.js";
export { HOLD_BUDGET_TITLE, HOLD_BUDGET_DEFAULT, readHoldBudget, type HoldBudgetReading, type HoldBudgetSource } from "./hold-budget.js";
export type { CameraMount } from "./tw5-camera.js";
export { mountCamera } from "./tw5-camera.js";
export { makeGlassPortAdaptor } from "./glass-port-adaptor.js";
export { preloadsFromCasBlob } from "./cas-preloads.js";
export { BLOB_PIN_MISMATCH, casBlobPreloads } from "./module-pins.js";
export { browserWikiIslandOnBoot } from "./browser-island-boot.js";
export {
  mountCoherenceProjection,
  wireCoherenceProjection,
  projectCoherenceIndicator,
  COHERENCE_FRAME,
} from "./wiki-coherence-projection.js";
export type {
  CoherenceIndicatorFrame,
  CoherenceStatus,
  CoherenceProjector,
  CoherenceProjectionShores,
} from "./wiki-coherence-projection.js";
export {
  createWikiSensorium,
  createWikiSensoriumOverReader,
  compositeCorpusReader,
  hasWikiSensorium,
  runWikiSensoriumWitness,
  letterFrequencyEmbedder,
  SENSORIUM_FRAME,
  SENSORIUM_SIGNAL,
  RECALL_LIMIT,
} from "./wiki-sensorium-cap.js";
export type {
  TextEmbedder,
  WikiSensorium,
  WikiSensoriumHandle,
  WikiSensoriumOptions,
  WikiCoherenceVerdict,
  WikiCorpusReader,
  WikiRecallQuery,
  WikiRecallHit,
  WikiRecallResult,
  WikiCouplingRead,
  WikiCouplingUnbuilt,
  WikiSensoriumWitness,
} from "./wiki-sensorium-cap.js";
export { summarizeCoherence, shingles, structureSalience, FORM_SHINGLE_K } from "./wiki-sense-fold.js";
export type { WikiSenseDoc, WikiCoherenceSummary, WikiSenseUniverse } from "./wiki-sense-fold.js";
export {
  createWikiSenseSupervisor,
  registerWikiSenseVerbs,
  buildProofRecordTiddler,
  parseProofRecord,
  proofLedgerPrefix,
  proofRecordUri,
  isProofRecordUri,
  WIKI_SENSE_VERB,
  LARES_PROOF_RECORD_TAG,
} from "./wiki-sense-supervision.js";
export type {
  WikiSenseShores,
  WikiSenseSupervisor,
  WikiSenseSupervisorOptions,
  WikiSenseCohereReading,
  WikiSenseProofRecord,
  WikiSenseFederateRefusal,
} from "./wiki-sense-supervision.js";
export type {
  TW5Wiki,
  TW5Tiddler,
  TW5TiddlerFields,
} from "./types/tiddlywiki.d.ts";

export { IslandAdaptor, HAND_ACT, PARALLEL_DRAFT_ACT, shoreRecordHash, shoreRecordHashRuns } from "./island-adaptor.js";
export type { ShoreReceipt } from "./island-adaptor.js";
export { layIslandComposition, standLayersOf, mountIslandShore, wikiLandedCovers, wikiLandedHeads, wikiLandsAt, wikiSeatsFileReader, wikiCollectReceipts, wikiCollectsAct, wikiWearsFace, wikiStampsReceipt, seatShore } from "./island-recipe.js";
export type { LayIslandCompositionInput, RecipeReadyBinding } from "./island-recipe.js";
export { composeCrossFaceView, composeFaceEngine, crossFaceViewSource, enginePool } from "./face-engine.js";
export { composeWikiEngine, composeWikiEngineSource, wikiEngines } from "./wiki-engine.js";
export type { WikiEngine, WikiEngineDeps, WikiEngineSource, WikiEngines } from "./wiki-engine.js";
export { CATALOG_SLUG } from "./catalog-wiki.js";
export { TW5_DEV_BAG, TW5_DOCS_BAG, tw5DocsRecords } from "./tw5-docs-library.js";
export { islandShore, wordsOwed, WORDS_OWED_VERB } from "./words-owed.js";
export { askHeldWords, wordsHoldTheTurn, wordsLeftWaiting, type ClosingIsland, type HeldWords } from "./seat-words.js";
export type { OwedWords, OwingShore } from "./words-owed.js";
export type { CrossFaceViewGuard, CrossFaceViewSource, EnginePool, FaceBoot, FaceEngine, FaceEngineSource, SeedFor } from "./face-engine.js";
export { writeOutcome, dispatchVerb, boundOutcomeOutput } from "./verb-vm.js";
export type { VerbPlacement } from "./verb-vm.js";
export { MemoryTiddlerStore } from "./memory-store.js";
export { registerActionReactors, makeActionReactorFor, isFaceOwnedLayer, makeTw5Deserializer, makeOverrideBasesReactor, carrierPour, type CarrierPour } from "./action-handler.js";
export { CANON_LAYER_PAGE, makeCanonLayerReactor, CANON_OFFER_VERBS, registerOfferReads, offerCanonOf, makeOfferMakeReactor, makeOfferListReactor, makeOfferShowReactor, type CanonOfferReads, type CanonOfferVerbOptions } from "./canon-offer-verbs.js";
export type { FaceTargetResolver, IngestAlert } from "./action-handler.js";
export { fresherThanBase, fresherAfterChange, fresherOfLayers, seatFresher, type FresherCanon, type FresherOf, type FresherWord } from "./override-bases.js";
export type { Tw5Deserializer } from "./action-handler.js";
export { makeWikiBehavior } from "./wiki-behavior.js";
export { hasPortLease } from "./record-port-lease.js";
export type { WikiBehaviorOptions } from "./wiki-behavior.js";
export { startEngineWatch, ENGINE_WAITING_ALERT_TITLE } from "./engine-watch.js";
export { startPluginWatch, PLUGIN_WAITING_ALERT_PREFIX, PLUGIN_LEFT_ALERT_PREFIX, PLUGIN_LEFT_MARK_PREFIX, PLUGINS_RIDING_CANON_PREFIX, pluginLeftAlertTitle, pluginLeftMarkTitle } from "./plugin-watch.js";
export { startRecipeWatch } from "./recipe-watch.js";
export type { ActionHandlerOptions } from "./action-handler.js";

export { exportMemeText, exportCarrierFile, exportRecordCarrierFile, composedCarrierFile, type ComposedCarrier } from "./meme-write.js";
export { armRenderedTiddlers, hasRenderedTiddlers, marksRendered, renderedTitleOf, renderTypeOf, RENDER_TYPE_FIELD, RENDER_TITLE_FIELD, RENDERED_TITLE_SUFFIX, type RenderedTiddlerPorts } from "./rendered-tiddler.js";
export {
  familyRefsOf, familyViewOf, wikiFamilyView, removeMeme, surfaceOrphanAlert, retitleSlotsInWiki,
  type FamilyRenameWiki, type MemeAlertWiki,
} from "./place-meme.js";
export type { CarrierFile } from "./meme-write.js";


export { TW5_VERSION, TW5_CORE_SCRIPT_FILENAME, TW5_CORE_DIR, TW5_CORE_SHA256 } from "./generated-tw5-version.js";

export { parseTaploFields, patchTomlKey, lintToml } from "./toml-ast.js";

export { recipeUri } from "@lararium/mesh/lar-uris";

export type { IslandContext, ComposedIslandContext, IslandBehavior, WritableOutcome } from "./island-context.js";
export { answersOf, vesselStateOf } from "./island-context.js";
export { composeIsland } from "./island-caps.js";
export type { IslandCap, CapTeardown } from "./island-caps.js";
export { hasCapture, TELEMETRY_FRAME } from "./capture/has-capture.js";
export type { CaptureCapOptions } from "./capture/has-capture.js";
export { VERB_SURFACE, projectOntoSurface, type SurfaceDeclared } from "./verb-surface.js";
export { VerbDispatcher, VerbTable, makeCallReactor, runPlan, signerFor, speaksFrom, type CallSource } from "./verb-dispatcher.js";
// The one call (comms-ux-enacts landing 4): a verb and named params, resolved, bound and dispatched by one rule.
export { planCall, resolveCall, bindCall, stampAnswer, callReaderOf, callOfSigil, callTreeFromSigil, callTreeToSigil, callTreeFromJson, callTreeToJson, callTreeFromArgv, callTreeToArgv, type CallNode, type CallJsonValue, evaluatorOf, cureCall, CallRefusal, type CallPlan, type CallReader, type CallReceipt, type CallSeat, type MacroCallParse, type CallEvaluator, type EvaluatorWiki } from "./modules/call.js";
// The two dials (the keyword head): mu names the lens (the seed's tool-carries), aperture the range (N/rank).
export { readMu, isMuFault, muWordsOf, canonicalCarry, MU_CARRIES, MU_CARRY_ORDER, MU_TOOLS, type MuCarry, type MuFault } from "./modules/mu.js";
export { readAperture, isApertureFault, apertureWords, reachesWhole, APERTURE_RANKS, APERTURE_BANDS, type Aperture, type ApertureFault, type ApertureRank } from "./modules/aperture.js";
export type { VerbContext, VerbReactor, VerbDispatcherOptions, VerbSpec, VerbFence, SessionWorn, LeaveInput, LeaveAnswer } from "./verb-dispatcher.js";
export { runLocalVerb, makeCapVerify, gateRoutedVerb, refuseSeatCanonRouted, routedAddressesWiki } from "./verb-local-dispatch.js";
export type { CapVerify, RunLocalVerbOptions } from "./verb-local-dispatch.js";
export { makeDaemonBehavior } from "./daemon-behavior.js";
export type { DaemonBehaviorOptions } from "./daemon-behavior.js";
export { seedDaemonUiTiddlers, makeSwitcherStateReactor, DAEMON_UI_TIDDLERS, SWITCHER_STATE_TITLE, LARES_SURFACE_STATE, LARES_SURFACE_TAG } from "./daemon-ui-tiddlers.js";
export { liveFace, type LiveFace, type WornFace } from "./live-face.js";
export { makeHandStateReactor, HAND_STATE_PREFIX, HAND_STATES, type HandState } from "./daemon-hand-tiddlers.js";
export { seedDaemonPersonaTiddlers, makePersonaStateReactor, DAEMON_PERSONA_TIDDLERS, PERSONA_STATE_TITLE } from "./daemon-persona-tiddlers.js";
export { seedDaemonCircleTiddlers, DAEMON_CIRCLE_TIDDLERS, CIRCLE_STATE_TITLE } from "./daemon-circle-tiddlers.js";
export { seedDaemonFlowTiddlers } from "./daemon-flow-tiddlers.js";
export { seedDaemonProtocol } from "./daemon-protocol-seed.js";
export { seatPagePanels } from "./page-panels.js";
export { FACE_NAMES_VERB, NAME_SAID_VERB, PEOPLE_HEARD_VERB, hearClaims, hearPeople, type NameActSaid } from "./claims-board-cap.js";
export { UNRESTED_TITLE, UNRESTED_VERB } from "./page-unrested.js";
export { seedDaemonRosterTiddlers, DAEMON_ROSTER_TIDDLERS, ROSTER_STATE_TITLE } from "./daemon-roster-tiddlers.js";
export { seedDaemonIntentTiddlers, DAEMON_INTENT_TIDDLERS, makeIntentViewReactor, paintIntents, type IntentSeat, INTENT_VIEW_CAP, INTENT_STATE_TITLE, INTENT_PANE_TITLE } from "./daemon-intent-tiddlers.js";
export { seedShadows, DAEMON_SEED_PLUGIN_PREFIX } from "./daemon-ui-tiddlers.js";

export { IslandKernel } from "./island-kernel.js";
export { runSovereignKernel } from "./sovereign-kernel.js";
export type { IslandHostShore } from "./sovereign-kernel.js";
export { addSubstrateLayer, addReadOnlyLayer, seedVesselDefaults, mountPrimaryWiki, buildWikiMountSpec, rebindWikiSpec, resolveSlotDocs } from "./vessel-steps.js";
export type { ResolveBagHandle, PrimaryMountPool, BindingResolver, SlotBindings, PrimaryMountInputs } from "./vessel-steps.js";
export {
  makeVesselResidency,
} from "./vessel-residency-wiring.js";
export type {
  HatIslands, WornWikis, VesselResidency, VesselResidencyPool, VesselResidencyConfig, VesselResidencyHooks,
  VesselAlertVerbOpts, WireToPoolArgs, WiredDaemon, PlaceInHerm,
} from "./vessel-residency-wiring.js";
export { loadCatalogCorpora } from "./load-corpora.js";
export type { CorpusLoaderDeps } from "./load-corpora.js";
export {
  makeWhereReactor, makeListWikisReactor,
  makeWardAlertReactor, fileWardRefusal, makeIngestAlertRail,
} from "./worker-data-verbs.js";
export type { ResidencyOpPost } from "./worker-data-verbs.js";
// The FOLLOW-GRAPH verbs over the sovereign circles-plane doc (source of truth; PRIVATE, fleet-synced
// same-operator, NEVER federated). Both vessels register them through keyhive's `house-verbs`.
export {
  makeCircleReactors, makeCircleAddReactor, makeCircleRemoveReactor, makeCircleListReactor, paintCircle,
} from "./circle-verbs.js";
export type { CircleVerbOptions, ResolveCirclesStore } from "./circle-verbs.js";
// The OWN-PERSONA names on the persona plane — the fleet-riding pet-name + declared Handle (the `seat` claim
// stays local to whichever node holds it). Store-level moves alone: no verb answers them, and the vessel's main
// thread calls them from its custody door.
export { readPersonaSelf, writePersonaSelfName } from "./persona-selves-plane.js";
// The CABAL-REALM verbs over daemon-plane — the OFFERING that feeds a realm, and the verdict-free capture-clock.
export { makeCabalRealmReactors, makeRealmFeedReactor, makeRealmClockReactor } from "./cabal-realm-verbs.js";
export type { CabalRealmVerbOptions, ResolveDaemonStore } from "./cabal-realm-verbs.js";
// Verb-plane reactors (composite/repo-only — pono home is tw5, not node; both vessels hold them).
export { makeInitWikiReactor, makeRetireWikiReactor, WikiRetireRefusal } from "./wiki-mint-handlers.js";
export { makeDraftReactor }    from "./wiki-draft-handlers.js";
export { bagUriOf, makeMemeListReactor, makeMemeProjectReactor, memeVerbOptions, readContainer } from "./meme-verbs.js";
export { READ_PAGE_BYTES, rankAsked, hasLine, param, pagePlaneEntries, tagTokens, carrierSlots, carrierSlotText, pageCarrier, memeGradient, slotHasLines, type ApertureEcho, type CarrierSlot, type MemeGradient } from "./read-gradient.js";
export type { MemeVerbOptions } from "./meme-verbs.js";
// The tiddler door: every TiddlyWiki act over one record or one wiki's engine, on the anchor (wiki-surface-scout, lane 1).
export {
  makeWikiFilterReactor, canonFromTheHerm, drawnInTheHerm, makeTiddlerGetReactor, makeWikiRenderReactor, makeWikiParseReactor, makeWikiRenderOutReactor, makeTiddlerPutReactor, makeTiddlerDeleteReactor, makeTiddlerRenameReactor, makeWikiStatusReactor, makeWikiActionReactor, makeCarrierActReactor, makeEwerPourReactor, CARRIER_ACT_VERB, WRITING_MESSAGES, HAND_MESSAGES, RENDERING_MESSAGES,
  makeFilterWatchReactor,
  TIDDLER_CALL_SEATS, addressBookFor, asksAVisit, askedAtDoor, asksForCards, tiddlerCallSource, foldedDoorArgs, statusByAddress, renderByAddress,
} from "./tiddler-verbs.js";
export { makeCourseLeaveReactor } from "./course-leave-verb.js";
// The grant that crosses to a wiki's own island: the daemon wiki computes it, the island serves under it.
export { pageBagsOf, type PortShown } from "./fenced-port.js";
export { groundOfRecipe, wikiGrantOf } from "./wiki-grant.js";
export { callReaderOfPack, type CallPack } from "./modules/call.js";
export { keepPacks } from "./kept-packs.js";
export { crossGranted, type GrantedRoads, type WikiCrossing } from "./verb-dispatcher.js";
export type { WikiGrantAsk, WikiGrantFaceInput, WikiGrantInput, WikiGround } from "./wiki-grant.js";
export { WatchBook, watchBookOf, WATCH_PREFIX } from "./modules/watch.js";
export type { NamedWikiEngine, TiddlerVerbOptions, VisitedEngine } from "./tiddler-verbs.js";
// The msg door: one entry lands in its stream; the inbox reads and a retract withdraws (comms-ux-enacts landings 14 and 15).
export { makeMsgReactor, MSG_CALL_SEATS, MSG_ADDRESS, coveredMsgOf } from "./msg-verbs.js";
export { ASH_READY, STREAM_STAGE, streamRootOf, entryOf, settledOf } from "./msg-log.js";
// The oracle cast: one I Ching cast written as one tiddler through the tiddler door's own put.
export { makeOracleCastReactor, ORACLE_CALL_SEATS } from "./oracle-cast-verb.js";
export { ddateVerb } from "./ddate-verb.js";
// The forge's caretaker laws: read-only carriers over the shard records.
export { makeForgeAshListReactor, FORGE_CALL_SEATS, FORGE_ASH_LIST_ADDRESS } from "./forge-ash-list-verb.js";
// The projection law behind `--render`, the Export dropdown, `$tw.lares.meme.project` and `meme-project`.
export { projectMeme, projectCarrierText, projectTargetOf, recomposeMeme, wikiResolver, PROJECT_TARGETS, MEME_TEMPLATE } from "./meme-project.js";
export type { ProjectTarget, ProjectRoute, MemeProjection } from "./meme-project.js";
export type { LaresMemeFace, MemeCheck } from "./types/lares-globals.js";
export { storeMemeSink, compositeMemeSink } from "./meme-sinks.js";
export { makeAddBagReactor, makeRemoveBagReactor } from "./wiki-compose-handlers.js";
export type {
  WikiMintHandlerOptions, WikiRetireOptions, WikiShellPorts, WikiShellCounts, RetiredShellCarry, WikiComposeOptions, DraftHandlerOptions,
} from "./wiki-handler-options.js";
export { joinAtMeeting, type MeetingBook, type TwinPorts } from "./join-twin.js";
export { earlierCanonUri, joinCanonChains, retiredWikis, standNextCanon, standRetiredWiki, type CanonHome, type RetiredWiki } from "./canon-home.js";
export { makeRotateRecipeReactor } from "./rotate-recipe.js";
export { makeBagCensusReactor, admitCensus, censusDocUrl, CENSUS_UNRESOLVED, CENSUS_UNOPENED, type BagCensusAnswer, type BagCensusOptions } from "./bag-census-handler.js";
export { makeRestampBagTierReactor } from "./bag-tier-restamp.js";
export type { RestampBagTierOptions } from "./bag-tier-restamp.js";
export type { RotateRecipeOptions } from "./rotate-recipe.js";
export { makeResidencyStatsReactor } from "./residency-handlers.js";
export type { ResidencyHandlerOptions } from "./residency-handlers.js";
export { makeCatalogAccessor, makeCatalogAccessorOver, findOrThrow, catalogCanonAddress } from "./catalog-accessor.js";
export type { CatalogAccessor } from "./catalog-accessor.js";
export { RECIPE_PLANES, effectiveRecipe, effectiveRecipeOf } from "./recipe-planes.js";
export { nameWikis, recipeSlugsOf, type FaceWikis } from "./island-book-cap.js";
export { reachSent, type ReachedWiki, type WikiDirectory } from "./wiki-directory.js";
export type { RecipePlane, EffectiveRecipe } from "./recipe-planes.js";
export {
  composeCoreVessel,
  substrateCap, daemonCap, wikiSlotCap, wikiCap, poolCap, mountCap,
  CORE_CAP,
} from "./core-caps.js";
export type {
  VesselOrchestration, VesselCoreResult, VesselDaemonSeat, VesselDaemonVm, VesselWikiSlot,
  WikiSlotComponent, DaemonCapDeps,
} from "./core-caps.js";
export { openDaemonVmCore } from "./daemon-vm-core.js";
export { holdDaemonVm, placeOrDrop, DaemonRestarting, KAPAE_EMERGENCY_REASON, PROMOTE_RESTART_REASON } from "./daemon-vm-holder.js";
export type { DaemonVmHolder } from "./daemon-vm-holder.js";
export type {
  DaemonVmHost,
  GrantedVerbRoad,
  DaemonVmCore,
  DaemonVmCoreOptions,
  VesselPlaceVerbRequest,
} from "./daemon-vm-core.js";
export {
  composeVerbPlane,
  mempalaceProviderCap, formPalaceProviderCap, daemonVerbProviderCap, telemetryProviderCap,
  recallVerbCap, telemetryVerbCap, captureVerbCap, worldlineVerbCap,
  VERB_PROVIDER, VERB_GROUP, VERB_GROUP_PREFIX,
} from "./verb-caps.js";
export type {
  VerbContribution,
  MempalaceProvider, FormPalaceProvider, DaemonVerbProvider, TelemetryProvider,
  RecallClient, RecalledTrajectoryStub, SpiritEdges, SpiritFeed,
} from "./verb-caps.js";

export * from "./memetic-wikitext-sensorium.js";
export { readCarrierShape } from "./carrier-shape.js";
export { memeticVerdict, metaParityFaults } from "./meta-parity.js";
// THE ONE ROOT-META LOCATOR — every reader composes onto this, so semantics agree by construction.
export { metaFenceAt, rootMetaFence, rootMetaFields, metaValueRaw } from "./root-meta.js";
export type { MetaFenceSpan } from "./root-meta.js";
// THE FRAME IS ITS OWN PACKAGE. The head reader, the meta opener, the span reader and the block check
// live in `@lararium/memetic-frame`; a consumer imports them from there, never through this barrel.
// THE ONE FINDER of the corpus. Twenty-two readers enumerated it by hardcoded glob, in three
// disagreeing answers, and the disagreement hid a real carrier from every gate. Read the DECLARATION,
// never the path — see carrier-files.ts.
export {
  carrierFiles, readCarrierFiles, forgetCarrierFiles,
  declaresCarrier, inSubmodule, inFrozenSpecimen, outsideCorpus,
  SUBMODULES, FROZEN_SPECIMENS,
} from "./carrier-files.js";
export type { CarrierDeclaration, CarrierDeclarationForm, CarrierFile as DeclaredCarrierFile } from "./carrier-files.js";
// The carrier reader the genesis floor cut shares with every door that reads a carrier (`genesis-floor.ts`).
export { deserializeCarrier, type CarrierReading } from "./deserializer.js";
export { canonBodyReader, type CanonFileAt } from "./canon-from-files.js";
// THE ONE READER of WHICH HEADS THE GRAMMAR KNOWS. Four readers rebuilt it from four artifacts, two
// of them off filenames — and a filename names a tiddler, never a head a call can wear. The VM answers
// wherever a wiki holds the grammar; ONE fallback reads the packed plugin for a reader whose wiki does
// not, and fails gracefully so a capture still records its turn.
export { grammarHeads, grammarHeadsFromPlugin, GRAMMAR_TAG } from "./grammar-heads.js";
export type { HeadWiki } from "./grammar-heads.js";
export { getGrammar, resetGrammar } from "./grammar-cache.js";

// THE ONE READER of a sigil's parameters — the names it binds, the SLOTS it fills, and the
// positionals a scheme would steal.
export {
  readSigilAttrs, sigilAttr, sigilAttrValue, quotableAttrs,
  schemeShapedPositionals, lostPositionals,
} from "./sigil-attrs.js";
export type { SigilAttr, SigilValueKind, LostPositional } from "./sigil-attrs.js";
export type { CarrierShape, CarrierMarks } from "./carrier-shape.js";
export { homedInTheKahuWorkingLayer, readCarrierEdges } from "./carrier-edges.js";
export type { CarrierEdge, EdgeForm } from "./carrier-edges.js";
// THE STAGE A GOVERNED CARRIER STANDS IN — read off `tags`, so a filter answers it in the wiki.
export {
  LIFECYCLE_STAGES,
  readCarrierTags,
  readCarrierLifecycle,
  checkCarrierLifecycle,
} from "./carrier-lifecycle.js";
export type { CarrierLifecycle, LifecycleStage } from "./carrier-lifecycle.js";

export { DAEMON_HAND_ONLY_CODES, placedAskIsLocal } from "./daemon-behavior.js";
export { HOUSE_CALL_SEATS, LEAVE_FOR_FACE, grantedReads, needsGrant } from "./wiki-granted-verbs.js";

export { makePromoteStateReactor, seedPromoteUiTiddlers, PROMOTE_PANEL_TITLE, PROMOTE_STATE_TITLE } from "./promote-ui-tiddlers.js";
export { makeShareSetReactor, makeShareListReactor, readShareEntries } from "./share-verbs.js";
// The ONE spelling of a person's view-state set: the shared working layer's admit filter reads it (cabal-realm#/the-working-layer).
export { isPersonalTitle } from "./filters/lar-kind.js";
export { HOUSE_FILTERS_FLOOR, HOUSE_FILTERS_TITLE, HOUSE_FUNCTION_STEM, HOUSE_OPERATOR_NAMES, HOUSE_SKIN_CURE, filtersText, filtersTextOfWiki, functionPragmasOf, houseNamesOf, houseWidgetOf, registeredHouseOperatorsOf } from "./house-filters.js";
export { startKairosBridge } from "./kairos-bridge.js";
export { seatHouseCards, type HouseAsk } from "./house-card-seat.js";
