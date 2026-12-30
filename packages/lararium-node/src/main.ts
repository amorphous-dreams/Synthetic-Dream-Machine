import { lineWaits } from "./line-waits.js";
import { onlyWaits, restsOrWaits } from "@lararium/mesh/document-backend";
import { speakFacesFromShelf } from "./face-labels.js";
import { landHiveWaits } from "@lararium/keyhive/hive-waits";
import { CompositionShutdownError, shutdownExitCode } from "./composition-shutdown.js";
/**
 * Lararium Node Vessel — local-first relay + TW5 engine entrypoint.
 *
 * Composes an island record for each configured wiki, wires a WebSocket relay for
 * browser vessels to sync through, and attaches a LarDiskProjector so
 * the bags/ tree stays in sync with the Automerge store.
 *
 * Three surfaces mount here, not one:
 *   ws://localhost:{port}/ws     → Automerge sync protocol (browser + remote mesh peers)
 *   /tmp/lares-<uid>/<digest>.sock → UDS verb channel (the rendezvous; co-located CLI fast path)
 *   http://localhost:{port}/…    → the porch (bulb, cas, floor release); the herm's flow-map read-face rides the gated socket
 *
 * Usage:
 *   node dist/main.js [--port 8080] [--wiki <slug>] [--root /alt/root]
 *
 * Environment:
 *   LAR_PORT     — server port (default 8080; docker-compose.yml overrides to 4321)
 *   LAR_CATALOG  — existing catalog automerge URL to join (optional)
 *   LAR_ROOT     — alternate repo root for all mirror paths (default: monorepo root).
 *                  Set to an isolated test dir so promote/sync writes never touch
 *                  canonical packages/ or wikis/ paths.
 *   LAR_PUBLIC_URL   — explicit relay reach face only; never promoted to Web/flow.
 *   LAR_WEB_ORIGIN   — explicit Web-surface origin (or set origins.web in config.json); a lararium's alone.
 *   LAR_FLOW_ORIGIN — explicit flow/read-face origin (or set origins.flow in config.json).
 *   LAR_SAME_ORIGIN  — true/false explicit declaration that every surface the standing has shares the
 *                      relay face's origin: relay = read for a herm, relay = read = Web for a lararium.
 *   LAR_LAN_DISCOVERY — `announce` answers mDNS questions for `_lararium._tcp` with a bare service and port
 *                      (candidates only; lar:///ha.ka.ba/lararium/mesh/harbor#/lan-discovery); unset or empty keeps it off.
 *   LAR_PULAMA_SOCKET — the unix socket a pūlama answers at: set, this vessel keeps no key and asks the pūlama for its
 *                      sealed records (`pulama-seat`); unset or empty, it builds the in-process custody holder.
 *   LAR_KUKULU_OFFER — the file holding the lei and the vouch this kūkulu offers the pūlama (`pulama-seat`).
 *
 * Bootstrap:
 *   The boot prints the catalog Automerge URL to stdout.
 *   Browser vessels read it from location.hash on first visit, cache to
 *   localStorage for offline return visits.
 */

import type { WardCredential } from "./ward-credential.js";
import type { PourOutcome } from "./founding-pour.js";
import { isPromoteAct, promoteActEdge } from "./promote-act-gate.js";
import { createServer }  from "http";
import { networkInterfaces }             from "os";
import { resolve }                       from "path";
import { deriveReachFaces, wsUrlForOrigin, crossingBannerLines, floorCarriageBannerLines, originCompositionForFace, assertWaystoneCustody, OriginCustodyRefusal, type ExplicitOriginComposition, type InterfaceTable } from "./lan-address.js";
import { openNodeVessel, openNodeHerm, standNodeFloor, seatedSovereignReaders, type AskedStanding, type NodeFloor, type SovereignReaders } from "./open-node-vessel.js";
import type { DocCensusReading } from "@lararium/mesh/doc-census";
import { bootFaultReport }                 from "./boot-fault.js";
import { standAs } from "@lararium/mesh/vessel-standing";
import { FLOOR_WIKI } from "@lararium/mesh/catalog-view";
import { FLOW_SOCKET_ROUTE } from "@lararium/mesh/flow-read-client";
import { HEARTH_FLOOR_CARD_ROUTE, hearthFloorCardText, floorCardCarriageText } from "@lararium/mesh/hearth-floor-pins";
import { hearthFloorProof } from "./hearth-floor-claims.js";
import { randomBytes } from "node:crypto";
import {
  standRaiseDoor, leaseEpochOnBoard, verifyNymSignature, placeCarriedNexuses, unionReadings,
} from "./vessel-raise.js";
import { readCarriedNexuses, type BoardOpener } from "./nexus-carriage.js";
import { larSealHome } from "./vessel-paths.js";
import { leaseLineageOfNexus } from "./lease-charter.js";
import { openVesselSecretHome } from "./secret-home-store.js";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { loadVesselVerifyingKey } from "./node-vessel-identity.js";
import { faceStands } from "./commands/init.js";
import { deriveMeshSelf } from "./node-caps.js";
import { parseMeshPeer } from "@lararium/mesh/carriage-caps";
import type { PlaceInHerm } from "@lararium/tw5";
import { hermDoor, makeUdsSeat, serveUdsFront, type UdsChannelOptions, type UdsFront, type UdsSeat } from "./uds-channel.js";
import { hearthPlanesOver, readHearthPlane } from "./hearth-roster-read.js";
import { floorVerbsFor } from "./floor-verbs.js";
import { nodeSwitchActLog } from "./switch-act-log.js";
import { STORE_DOOR_HAND_CODES, STORE_DOOR_HAND_ONLY_ACTS, REALM_KEY_VERBS, REALM_SESSION_ACTS, STORE_DOOR_FACE_VERBS, faceEntryAnswer } from "./store-door-verbs.js";
import { makeCustodyHolder } from "./custody-holder.js";
import { isTestScratchRoot, testScratchNotice } from "./test-scratch-notice.js";
import { bannerMemo, foldedBanner } from "./boot-banner.js";
import { seatCustody, unlockedFaceOrdinals } from "./custody-seat.js";
import { custodyFrameHandler, doorDarkLine, type CustodyDoor } from "./custody-frames.js";
import { SESSION_ACTS, runSealedAct, SEATED_ACTS, type PersonaSelvesPlane, type SealedActContext } from "./sealed-acts.js";
import { cutFaceBundle, cutFaceBundleBody, type BackupDoor } from "./face-bundle-cut.js";
import { makeLocalPersonaKelHeadAndSeqResolver } from "./local-persona-kel.js";
import { FsCustodyIo } from "./custody-io.js";
import { custodyTreeStands } from "./custody-session.js";
import { vesselCustodyHomes } from "./vault-carriers.js";
import { rendezvousDir, standingPath, markerIsOurs } from "@lararium/mesh/rendezvous-path";
import { readVesselDid } from "./door.js";
import { loadVesselIdentity, vesselFloorKeyDoor, sovereignStands, mountedFaceOrdinal, setMountedFace } from "./node-vessel-identity.js";
import { pourReturnsTo } from "./pour-mount.js";
import { KUKULU_OFFER_ENV, cleanGoodbye, dialOrHeld, lifeCloses, namesPulama, pulamaStandBy, watchPulamaSocket, PULAMA_SOCKET_ENV, readHouseWornFace, standFirstByPulama, vesselPulamaHolder } from "./pulama-seat.js";
import { consumeKukuluOffer } from "./kukulu-offer.js";
import { NoStoodNexus, stoodFloorPins } from "./hearth-sovereign-pin.js";
import { getMempalaceClient }           from "@lararium/mempalace";
import { larConfigHome, larDataDir, larRuntimeHome } from "./vessel-paths.js";
import { readHouseConfig } from "./house-config-read.js";
import { holdProcessOpen } from "./process-hold.js";
import { CARRIAGE_RADIUS_TITLE, MEMORY_PREWARM_TITLE, configNumber, configOn } from "@lararium/mesh/config-defaults";
import { openVesselLogSink, tapProcessStreams, VESSEL_LIVE_LOG, type VesselLogSink } from "./vessel-log-sink.js";
import { mkdirSync, writeFileSync, rmSync, readFileSync } from "fs";
import { REPO_ROOT }   from "./node-host.js";
import { checkGenesisPin } from "./genesis-resolve.js";
import { resolveGenesis, type GenesisResolution } from "./genesis-site.js";
import { mountReachFaceWatch, reachFaceBootNotice } from "./reach-face-watch.js";
import { loadLaresConfig, originDeclaration, hermWaymarkDeclared } from "./lares-config.js";
import { composePronaosFromEnv, pronaosShoreBootNotice } from "./pronaos-composition.js";
import { houseOriginsOf } from "./pronaos-adapter.js";
import { mountHermWaymark } from "./bulb-read-face.js";
import { readBulbArtifact } from "./bulb.js";
import { genesisSeedCid } from "./genesis-artifact.js";
import { createReadinessState, heldPlaneLines, mountReadinessFace, markReadyOnceStanding } from "./readiness-face.js";
import { ISOLATE_ENGINE, tapRepoLogs } from "./engine-watch.js";
import { createEngineMeter, islandHeaps, readProcessWasm, ENGINE_METER_TICK_MS, type EngineMeter } from "./engine-meter.js";
import { armFallKeeper, clearEngineFalls, keepFallDown, readEngineFalls, type FallKeeper } from "./engine-fall.js";
import { readVesselLife } from "./vessel-life.js";
import { shoreHandCode, stampUnattendedIngest, type ShoreFlushReading } from "./shore-verb.js";
import { setLoggerFactory } from "@lararium/mesh/automerge-repo";
import { mountHttpFaceDispatcher } from "./http-face-dispatcher.js";
import { createLanAnnouncement, createLanAnnouncer, dgramLanSocket, type LanDatagramSocket } from "./lan-discovery.js";


// ---------------------------------------------------------------------------
// CLI / env config
// ---------------------------------------------------------------------------

function parseArgs(): { port: number; storageDir: string; genesisDir: string; genesis: GenesisResolution; wikiId: string; rootDir: string; catalogUrl: string | null; askedStanding: AskedStanding; origins: ExplicitOriginComposition } {
  const args = process.argv.slice(2);
  const named = new Set<string>();
  const get  = (flag: string, env: string | null, fallback: string) => {
    named.add(flag);
    const joined = args.find((a) => a.startsWith(`${flag}=`));          // `--k=v` reads as `--k v`
    const i = args.indexOf(flag);
    const spaced = i !== -1 && !(args[i + 1] ?? "--").startsWith("--") ? args[i + 1] : undefined;
    return (joined !== undefined ? joined.slice(flag.length + 1) : spaced) ?? (env === null ? undefined : process.env[env]) ?? fallback;
  };
  const cfg        = loadLaresConfig();   // per-daemon resource overrides (<root>/config/config.json)
  const rootDir    = resolve(get("--root", "LAR_ROOT", REPO_ROOT));   // corpus root (genesis)
  // ONE SUBSTRATE DIR, DERIVED THE SAME WAY ON BOTH SIDES. An override here moved the daemon's dir and
  // not its client's — and since the rendezvous derives FROM this dir, a caller who used it stranded the
  // daemon at a socket the CLI could not compute. `LAR_ROOT` remains the way to move a whole vessel,
  // because it moves BOTH sides at once.
  const storageDir = larDataDir();   // the vessel substrate → <root>/hearth/vessel
  // The composable genesis cap: --genesis flag → LAR_GENESIS env → <root>/config/config.json → repo-relative
  // <rootDir>/genesis. Genesis stays checked-in by default, so a no-config boot lands on the repo's
  // tracked seed exactly as before; an operator sites it under ~ via config.resources.genesis.
  const genesis = resolveGenesis({
    explicit: get("--genesis", "LAR_GENESIS", "") || undefined, configured: cfg.resources?.genesis,
    corpusRoot: rootDir, shippedRoot: REPO_ROOT,
  });
  const genesisDir = resolve(genesis.dir);
  // `--recipe` names the operator-facing flag; what it carries is a STANDING this vessel asks to
  // stand as, never a kind it is. "Recipe" belongs to the pinned wiki's composition alone.
  const askedStanding = (get("--recipe", "LAR_RECIPE", "lararium") === "herm" ? "herm" : "lararium") as AskedStanding;
  const port   = Number(get("--port", "LAR_PORT", "8080"));
  const wikiId = get("--wiki", null, FLOOR_WIKI);
  // Refuse any flag the parser did not register before booting the vessel.
  const stray = args.find((a) => a.startsWith("--") && !named.has(a.split("=", 1)[0] as string));
  if (stray !== undefined) {
    console.error(`lararium-node: unknown flag ${stray.split("=", 1)[0]} (reads ${[...named].sort().join(" ")})`);
    process.exit(2);
  }
  return {
    port,
    storageDir,
    genesisDir,
    genesis,
    wikiId,
    rootDir,
    catalogUrl: process.env["LAR_CATALOG"] ?? null,
    askedStanding,
    origins: originDeclaration(cfg),
  };
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

/**
 * Publish this vessel's standing beside its socket, and clear it when the vessel goes.
 *
 * The file carries the standing, whether a face was lit at boot, and the pid that wrote it — so a
 * reader can tell a live marker from one a killed process left behind. Best-effort throughout: a
 * vessel that cannot write this still serves, and a caller that finds nothing simply learns nothing.
 */
const standingDropArmed = new Set<string>();
/** This process ends: the sealed files a full disk refused try once more, and whoever's still wait gets named, since they end with it. */
async function sayWhatWaits(): Promise<void> {
  for (const { who, files } of await landHiveWaits()) console.error(`[lararium] ending now loses words of ${who}: the disk still refuses ${files} sealed file(s) that waited here since a lock`);
}
function publishStanding(storageDir: string, standing: string, faceLit: boolean): void {
  const uid = process.getuid?.() ?? 0;
  const at = standingPath({ root: storageDir, uid });
  try {
    mkdirSync(rendezvousDir(uid), { recursive: true, mode: 0o700 });
    // THE PLACE'S PUBLIC NAME rides beside the standing, so a process that shares the door and no hearth (the forge) presents it.
    let place: string | null = null;
    try { place = readVesselDid(); } catch { /* a vessel with no key names no place */ }
    writeFileSync(at, JSON.stringify({ standing, faceLit, pid: process.pid, ...(place === null ? {} : { place }) }) + "\n", "utf8");
    // DROP ONLY WHAT IS STILL OURS. The path derives from the ROOT, so a successor standing at the
    // same root writes this very file — and an unconditional delete on the way out removes the
    // standing of a vessel that has already replaced us. Measured on the founding rehearsal: the
    // outgoing daemon's exit landed after the incoming one had published, the next lift read an
    // absent standing, correctly declined to disturb an unknown state, and left the vessel at the
    // waking floor with every sovereign act refusing beneath a step that reported success.
    const drop = (): void => {
      try {
        if (markerIsOurs(readFileSync(at, "utf8"), process.pid)) rmSync(at, { force: true });
      } catch { /* absent or unreadable — nothing of ours to drop */ }
    };
    // One vessel publishes many standings over its life (each composition publishes its own); the drop arms once.
    if (!standingDropArmed.has(at)) {
      standingDropArmed.add(at);
      process.once("exit", drop);
      process.once("SIGTERM", drop);
      process.once("SIGINT", drop);
    }
  } catch { /* a vessel that cannot publish still stands */ }
}

/**
 * ONE ENGINE PER ISOLATE, ONE WATCH (`engine-watch`): this process's Automerge wasm instance backs every document its Repo
 * holds, so one watch stands for all of them. Health, the verb channel and the Repo's own logger read it; `main` answers its
 * fall (`engine-fall`): flush, then exit once, or stay down past the house's restart count.
 */
const engineWatch = ISOLATE_ENGINE;
/**
 * THE ENGINE METER (`engine-meter`), armed at the top of `main` while the heap stays small (its one inspector walk finds the
 * engine's memory then): health reads it as `engine`, and it logs a line as the engine crosses each mark of its ceiling.
 */
let engineMeter: EngineMeter | null = null;
/** The fall's keeper, armed at the top of `main`; the boot's own rejection asks it first. */
let fallKeeper: FallKeeper | null = null;
/** THE BOOT'S LOG SINK (`vessel-log-sink`), opened at the top of `main`: every line the process writes folds into one record per
 *  event, flushed to `run/vessel-live.log` and, once the daemon island stands, into the worn face's daemon temp layer. */
let shoreLog: VesselLogSink | null = null;

async function main(): Promise<void> {
  speakFacesFromShelf();
  // THE LOG FOLDS AT THE SOURCE from the first line on; a run dir that refuses keeps the records for the island alone.
  try {
    let runDir: string | null = null;
    try { runDir = larRuntimeHome(); } catch { runDir = null; }
    shoreLog = openVesselLogSink({ runDir });
    tapProcessStreams(shoreLog);
    console.log(`[shore-log] boot ${shoreLog.boot}: each distinct event folds into one record${runDir !== null ? ` (${resolve(runDir, VESSEL_LIVE_LOG)})` : ""}; \`lares shore log\` reads them`);
  } catch (err) {
    console.warn(`[shore-log] the sink stands not (${err instanceof Error ? err.message : String(err)}); the console stays the flat log alone`);
  }
  // The Repo catches an inbound message's throw and logs it; the tap hands that error to the watch (the network path).
  setLoggerFactory(tapRepoLogs(engineWatch));
  engineMeter = createEngineMeter({ isolate: "main", processWasm: readProcessWasm, log: (line) => console.warn(`[lararium] ${line}`) }).arm();
  // The islands answer on the meter's own tick, so a read finds a recent heap, never the boot's.
  // clockless: T — the island heap read rides the meter's tick across the shore; it decides no house state.
  setInterval(islandHeaps, ENGINE_METER_TICK_MS).unref();
  const { port, storageDir, genesisDir, genesis, wikiId, rootDir, catalogUrl, askedStanding, origins } = parseArgs();
  // A FALLEN ENGINE FLUSHES, STOPS AND RISES ONCE (`engine-fall`), armed before anything loads a document: every island that
  // mounts a disk shore flushes, then the process exits `ENGINE_FALL_EXIT` so the supervisor raises a fresh engine; past the
  // house's restart count it stays down. The life reads at the fall (the store claim mints it), and the flush reaches the
  // composition standing then (none before the first one stands).
  // STAY DOWN MEANS STAY DOWN (`keepFallDown`): from the fall on, a throw the dead module raises anywhere (an uncaught
  // exception or rejection) ends nothing; the fall's own answer exits once, or the hold keeps the vessel up, down.
  let flushOnFall: () => Promise<ShoreFlushReading | null> = () => Promise.resolve(null);
  fallKeeper = keepFallDown(engineWatch, {
    storageDir, life: () => readVesselLife(storageDir),
    flush: () => flushOnFall(),
    exit: (code) => process.exit(code),
    hold: () => { holdProcessOpen(); },
    log: (line) => console.error(`[lararium] ${line}`),
  });
  // THE STOP SIGNALS ARM HERE TOO, before any composition stands: the hand's stop of a fallen vessel clears the count and
  // exits 0 even when the fall came during boot. Before a fall a signal passes to `onStop`: until a composition stands, it
  // ends the boot as the signal itself would; once one stands, the composition's own graceful shutdown answers it.
  let onStop: (sig: "SIGINT" | "SIGTERM") => void = (sig) => process.exit(sig === "SIGINT" ? 130 : 143);
  armFallKeeper(fallKeeper, process, (sig) => onStop(sig));
  // The seed witness names this boot's seed beside the founding seed: a differing seed reads as an offer, never a refusal (genesis-resolve).
  console.log(checkGenesisPin(storageDir, genesis));
  // LAN discovery stays OFF unless the operator turns it. An empty value reads as unset, so a compose file may
  // pass the variable through; any other word refuses by name before a face listens.
  const lanDiscoveryMode = process.env["LAR_LAN_DISCOVERY"] || undefined;
  if (lanDiscoveryMode !== undefined && lanDiscoveryMode !== "announce") {
    throw new Error(`[lararium] LAR_LAN_DISCOVERY refuses value ${JSON.stringify(lanDiscoveryMode)}; supported value: announce`);
  }
  // ORIGIN CUSTODY STAYS WITH A PRESENT KEEPER. A herm is a waystone: it carries for peers, informs
  // readers, and serves no arrival page, so a Web origin or a Pronaos input handed to it refuses here,
  // before any face listens.
  assertWaystoneCustody(askedStanding, origins, process.env);

  // Mesh standing — derived ONCE for either cap-stack, shared by the herm + lararium
  // branches. Every vessel stands a node on the routing chart: LAR_PUBLIC_URL = its REACHABLE http
  // read-face (the self-peering key, advertised in its dial), LAR_PEERS = bootstrap peers (`<url>#<gate key>`),
  // LAR_SEED = its dial label (else hash-derived). Its carriage standing r rides the house's
  // `$:/config/lares/carriage/radius` setting.
  const publicUrl = process.env["LAR_PUBLIC_URL"] ?? `http://localhost:${port}`;
  // Each bootstrap peer names its PUBLISHER key — `<http read-face>#<vessel verifying key hex>` — the key a pulled
  // FLOW-map pointer verifies under (`carriage-caps`); the knock rides a held floor pin, never this key. An entry with
  // no key names no publisher: refused here, said aloud, and never dialed.
  const peerEntries = (process.env["LAR_PEERS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const peers = peerEntries.flatMap((entry) => {
    const peer = parseMeshPeer(entry);
    if (!peer) console.log(`[lararium] LAR_PEERS entry refused — no gate key to pin (write <url>#<gate key hex>): ${entry}`);
    return peer ? [peer] : [];
  });
  const seedLabel = process.env["LAR_SEED"];
  // The radius reads from the house's config home HERE, before any wiki stands. Passing it inward keeps the
  // mesh module isomorphic — it can hold no opinion about which platform it woke on.
  const radiusRead = readHouseConfig(CARRIAGE_RADIUS_TITLE);
  if (radiusRead.note !== null) console.log(`[lararium] ${radiusRead.note}`);
  const radius = configNumber(radiusRead) ?? 1;
  const meshSelf = deriveMeshSelf(publicUrl, peers, { radius, ...(seedLabel ? { label: seedLabel } : {}) });

  // The reach-faces this vessel answers on. The listen below binds 0.0.0.0, so the vessel answers on
  // every interface the host holds; the banner names them all. A phone on the house network reads a
  // LAN line and types it; `localhost` on that phone names the phone. Web/flow reach are explicit
  // composition inputs; the relay declaration never promotes itself to either surface.
  const reachFaces = deriveReachFaces({
    port,
    declaredUrl: process.env["LAR_PUBLIC_URL"] ?? null,
    interfaces:  networkInterfaces() as unknown as InterfaceTable,
  });
  // Marked scratch roots need no notice about optional reach; malformed declarations still warn.
  const testScratch = isTestScratchRoot(rootDir);
  const reachNotice = reachFaceBootNotice(process.env["LAR_PUBLIC_URL"], `http://localhost:${port}`, testScratch);
  if (reachNotice !== null) console.log(`[lararium] ${reachNotice}`);
  // The composition reads the asked standing, so it runs only where its origins are read. A lararium
  // composes relay + read + Web per face before listen, because its crossing banner speaks all three.
  // A herm's boot reads no composed origin (it serves no Web surface and prints no crossing), so it
  // composes none here and an undeclared read origin cannot hold a waystone off its listen.
  const originCompositions = askedStanding !== "lararium" ? null : reachFaces.map((face) => {
    try {
      return originCompositionForFace(face, origins, askedStanding);
    } catch (err) {
      throw new Error(`[lararium] origin composition refused for ${face.origin}: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  // WS server — path-scoped to /ws. The dispatcher routes each upgrade to the one socket face that claims
  // its path and destroys the rest. Catalog URL advertised via stdout.
  const httpServer = createServer();
  let lanSocket: LanDatagramSocket | null = null;
  const dispatcher = mountHttpFaceDispatcher(httpServer);
  // A MISMATCH LOGS ONCE. The watch observes each request and each upgrade and answers neither: nothing a
  // request says names the vessel, and the first one that arrives under another host earns one line per boot.
  mountReachFaceWatch({ httpServer, declaredUrl: process.env["LAR_PUBLIC_URL"], log: (line) => console.log(`[lararium] ${line}`) });
  // Health names only the local boot posture. It carries no peer, document,
  // Oracle, Pronaos, or causal truth and begins unavailable until setup stands.
  // It binds on a lararium alone; a herm describes nothing to a stranger.
  const readinessState = createReadinessState(engineWatch, () => (engineMeter ? { ...engineMeter.read(), islands: islandHeaps() } : null));
  const readinessFace = mountReadinessFace({ httpServer, state: readinessState, standing: askedStanding, dispatcher });
  // The Pronaos lights only from two explicit operator inputs, and only on a lararium. No build-dir
  // discovery occurs; absent inputs leave the existing Node faces unchanged.
  //
  // THE FIRST ARRIVAL ANSWERS BEFORE THE ARCHIVE IS READ (pronaos#/the-first-arrival, waking-floor#/the-arrival-page).
  // The composition runs here, before `standAs` below, and reads only the public genesis
  // dir and the prepared Web artifact — no key, no archive, no face. So a lararium at its waking floor serves its
  // arrival page, worker, seed, seed-named CAS members and the `/.well-known/lar` descriptor exactly as a raised
  // hearth does: liveness ⊥ readiness. Every origin this house answers on is handed in — each reach face on every
  // standing — so the descriptor refuses a mirror that would share an origin with the house.
  const houseOrigins = houseOriginsOf(reachFaces, originCompositions);
  const pronaos = composePronaosFromEnv({ httpServer, genesisDir, dispatcher, standing: askedStanding, houseOrigins });
  // A vessel claiming external reach names a missing Web shore.
  const shoreNotice = pronaosShoreBootNotice(askedStanding, pronaos, testScratch);
  if (shoreNotice !== null) console.log(`[lararium] ${shoreNotice}`);
  // THE RUNG LADDER (pronaos#/the-rung-ladder). A herm stands SILENT by default: it hands over its bulb by CID and
  // describes nothing. `herm.waymark` in the node config lifts it to the WAYMARK rung — one unsigned descriptor at
  // `/.well-known/lar` naming its bulb CID. The temple's descriptor is the lararium's own Pronaos, so a lararium
  // handed the waymark refuses here, before any face listens.
  if (hermWaymarkDeclared(loadLaresConfig())) {
    if (askedStanding !== "herm") throw new Error("[lararium] herm.waymark names a herm's rung — a lararium's arrival rides its own Pronaos");
    const bulb = readBulbArtifact(genesisDir);
    if (!bulb) throw new Error(`[lararium] herm.waymark declared and no genesis bulb at ${genesisDir} — a waymark names a bulb this herm serves`);
    mountHermWaymark({ httpServer, dispatcher, bulbCid: genesisSeedCid(bulb.seedBytes) });
  }

  // The relay socket rides the dispatcher's one upgrade listener on the KNOCK its gate key derives — the vessel
  // registers that path when its gate arms. An upgrade no socket face claims is destroyed before any HTTP 101.

  // Fail-fast on a busy port — the supervised vessel never manages its siblings
  // (12-factor / island sovereignty). A clean message, not an unhandled 'error'
  // crash; `lares vessel stand restart=true` stops the incumbent.
  httpServer.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`[lararium] port ${port} is already in use — a vessel is already running. Use \`lares vessel stand restart=true\` to restart it, or free the port.`);
      process.exit(1);
    }
    throw err;
  });
  httpServer.listen(port, () => {
    console.log(`[lararium] WS relay on :${port} — every interface answers:`);
    for (const f of reachFaces) console.log(`[lararium]   ${wsUrlForOrigin(f.origin)}   (${f.kind})`);
    if (lanDiscoveryMode === "announce") {
      try {
        lanSocket = dgramLanSocket();
        lanSocket.onError((error) => console.log(`[lararium] LAN discovery socket error: ${error.message}`));
        const announcer = createLanAnnouncer({ socket: lanSocket, announcement: createLanAnnouncement(port) });
        announcer.announce();
        console.log(`[lararium] LAN discovery: announcing _lararium._tcp on :${port} (candidates only; a pinned admission alone grants authority)`);
      } catch (error) {
        lanSocket?.close();
        lanSocket = null;
        console.log(`[lararium] LAN discovery socket error: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  });

  // ── THE FLOOR: the store's claim, the verb socket's front, and the custody door ahead of every verb ──────────
  // The holder starts empty: a boot holds no vessel key. The custody door stands on the front from the first
  // caller on, so an unlock frame never reaches a verb seat (its credential would ride a receipt digest there).
  // THE RESTING FALLS: only a clean stop or the hand's act clears the count; no run clears it by itself.
  const fallsAtBoot = readEngineFalls(storageDir);
  if (fallsAtBoot.length > 0) {
    console.error(`[lararium] ${fallsAtBoot.length} engine fall(s) rest uncleared at ${storageDir}; the next fall stays down until a clean stop or the hand clears them`);
  }
  const floor = await standNodeFloor(storageDir);
  const custodyHomes = vesselCustodyHomes();
  // WHO HOLDS CUSTODY FOR THIS VESSEL: a pūlama, where the environment names one (the vessel then keeps no key and asks
  // it for records and derivations), else the holder this process builds. Every caller reaches either through the one seat.
  // Each hello names this vessel's life by the id its store claim minted, so the pūlama ties a reconnect to its drop.
  const pulama = vesselPulamaHolder(custodyHomes, process.env, { id: floor.storeClaim.life });
  const holder = pulama ?? makeCustodyHolder({ io: new FsCustodyIo(custodyHomes), homes: custodyHomes });
  // THE ONE SEAT. Every sealed record this process reads or writes reaches the holder through it, and the seat
  // carries no opener: the key arrives on the custody door alone, and a record asked for at the floor refuses.
  seatCustody(holder);
  const scratchNotice = testScratchNotice(rootDir);
  if (scratchNotice) console.log(scratchNotice);
  // Late-bound: the door's acts recompose, and the recomposition closes over what `main` builds below.
  let custodyDoor: CustodyDoor | null = null;
  const front = serveUdsFront({ claim: floor.storeClaim, onFrame: (parsed, sock) => custodyDoor?.(parsed, sock) ?? false });

  // ── THE BASE COURSE — every vessel stands as a Herm, and the hearth is what it LIFTS to ──────────────
  // The Herm cap-stack (daemon immune core + a served meshpalace FLOW-map, no wiki, no pool) is the FLOOR
  // of this stack rather than a sibling of it. A lararium is a herm with its hearth fire lit, so the lift
  // reads off what actually stands here, and every vessel reaches `live` through the floor first.
  //
  // TWO FACTS LIFT IT, and they answer different questions. A FACE lit — `lares persona new 0` landed a
  // PersonaGroup onto this place — names what the vessel HOLDS; a place founded and no face yet holds a
  // crossroads, and composing a hearth over it reaches for a face during boot and takes its own standing
  // with it. The VESSEL KEY held names what the vessel can OPEN right now; a hearth holding no key
  // carries, serves the public shelf, and holds every sovereign act closed until the key arrives.
  //
  // `--recipe herm` DECLINES the lift — a public crossroads an operator means to keep faceless — rather
  // than selecting a different kind of thing. Nothing is ever lowered here: a vessel that cannot open
  // simply never rose (canon: lar:///ha.ka.ba/lares/api/pono/waking-floor).
  //
  // The class stays orthogonal to the CEILING. `personaSlotCeiling("herm") === 0` bars a SEATED persona
  // root on a crossroads; standing at the floor for want of a face bars nothing — `lares persona new`
  // reads its own ceiling and lights the face that lifts the next boot. MAY-HOLD-A-FACE ⊥ HOLDS-ONE-NOW.
  // EVERY BOOT RESTS AT THE FLOOR. A vessel's private records rest sealed under its vessel key, and a boot holds no
  // key: nothing stored lifts it, so the first composition stands faceless and carrying whatever this place
  // holds. `lares wear` hands the key in on the custody door, and the vessel composes again as what it
  // then opens. A vessel standing by a lit pūlama rests at the floor too (its claim, its front, its custody door), and
  // dials before it composes: a session the pūlama serves composes the vessel once, and no session leaves the floor's
  // composition (`standFirstByPulama`).
  const faceLit  = faceStands();
  if (askedStanding !== "herm" && !faceLit) {
    console.log("[lararium] the PLACE stands and no face is lit — standing at the WAKING FLOOR.");
    console.log("[lararium]   carrying and serving the public shelf; every sovereign act waits.");
    console.log("[lararium]   light the hearth fire:  lares persona new 0 name='<label>'   (then stand again)");
  }


  // ── THE COMPOSITION STANDS ON THE FLOOR ─────────────────────────────────────────────────────────
  // The floor (the store's claim and the verb socket's front) outlives a composition; everything else a boot
  // builds stands as ONE composition that tears down whole. What a composition stands AS reads off what holds
  // at the moment it composes: the face lit then, and whether it was handed the sovereign records.
  const ctx: BootContext = {
    askedStanding, wikiId, storageDir, genesisDir, rootDir, catalogUrl, httpServer, dispatcher, meshSelf,
    reachFaces, originCompositions, readinessState, readinessFace, pronaos, floor, front,
    lanSocket: () => lanSocket,
    // THE CLEAN GOODBYE rides the stand-by, so the session it ends composes no floor after it.
    // Every teardown of this life notes its answer (`lifeClosed`), so a recomposition that left a face unsealed keeps the goodbye unsent.
    goodbye: async (closed) => {
      lifeClosed.note(closed);
      if (standBy === null) return false;
      return cleanGoodbye({ whole: lifeClosed.whole() }, () => standBy.goodbye(), (line) => console.log(`[lararium] ${line}`));
    },
    // THE ACTS THAT ACT AS A FACE ride a session and run on the custody door's one chain (`session:act`).
    seatWorn: (act, waits) => seatWorn(act, waits),
    sessionActs: { names: SESSION_ACTS, run: async (act, args) => custodyDoor
      ? { ...(await custodyDoor.act(act, args)) }
      : { op: "act", status: "error", errorMessage: "this vessel's custody door runs no acts", refusal: { reason: "acts-unavailable" } } },
  };
  const composeStanding = (sovereign: SovereignReaders | null, ward?: WardCredential): Promise<StandingComposition> => {
    const lit = faceStands();
    const as  = standAs(askedStanding !== "herm" && lit ? "hearth" : "herm", sovereign !== null);
    return as === "herm"
      ? composeHermStanding({ ...ctx, standing: as, faceLit: lit }, sovereign)
      : composeHearthStanding({ ...ctx, standing: as, faceLit: lit }, sovereign, ward);
  };
  // A REFUSED BOOT FREES ITS STORE: the front stops answering and the floor releases the name before the fault
  // prints, so the next boot never waits on a composition that never stood.
  //
  // A REFUSAL ABOVE THE FLOOR LEAVES THE FLOOR STANDING. A composition handed the sovereign records that refuses
  // (a face it cannot prove, a record it cannot read) tears itself down whole; the vessel then composes at the floor
  // and names the fault ONCE, so a supervisor that restarts on exit never loops on a fault no restart cures. Only
  // a floor that itself refuses ends the process.
  let composition: StandingComposition | null = null;
  // The fall's flush reaches whichever composition stands when the engine falls (`engine-fall`, armed at the top of `main`).
  flushOnFall = () => composition?.shoreFlush?.() ?? Promise.resolve(null);
  /** A floor that itself refuses ends the process: nothing lower stands to fall back to. */
  let floorFell = false;
  const floorRefused = async (err: unknown): Promise<never> => {
    floorFell = true;
    await front.close();
    if (!(err instanceof CompositionShutdownError) || err.storeClosed) await floor.release();
    throw err;
  };
  /** Compose with the sovereign records; a refusal there names itself once and the floor stands instead. */
  const composeOrFloor = async (readers: SovereignReaders | null, ward?: WardCredential): Promise<{ stood: StandingComposition; refused?: string }> => {
    if (readers === null) return { stood: await composeStanding(null).catch(floorRefused) };
    try {
      return { stood: await composeStanding(readers, ward) };
    } catch (err) {
      if (err instanceof CompositionShutdownError && !err.storeClosed) throw err;
      const refused = err instanceof Error ? err.message : String(err);
      console.error(`[lararium] the sovereign composition refused: ${refused}`);
      console.error("[lararium]   standing at the WAKING FLOOR instead — carrying and serving the public shelf; every sovereign act waits.");
      console.error("[lararium]   cure the fault named above, then stand again; a restart alone changes nothing.");
      return { stood: await composeStanding(null).catch(floorRefused), refused };
    }
  };

  // ── THE CUSTODY DOOR'S RECOMPOSITION ────────────────────────────────────────────────────────────
  // An unlock stands a FRESH sovereign composition: the standing one tears down whole, the front holds every
  // caller meanwhile, and the next composition reads the private records the vessel can open. A lock tears it down
  // and composes at the floor. A signal that lands between two compositions waits for the next one to stand.
  let firstStood: () => void = () => {};
  const first = new Promise<void>((resolve) => { firstStood = resolve; });
  let signalHeld: string | null = null;
  // ONE RECOMPOSITION AT A TIME: the custody door and a pūlama session's drop both ask for one, and each waits its turn.
  let recomposing: Promise<unknown> = Promise.resolve();
  /** How many compositions this life asked of the chain: the first stand reads whether one holds it already. */
  let composeAsks = 0;
  const recompose = (sovereign: boolean, ward?: WardCredential): Promise<{ standing: string; refused?: string }> => {
    composeAsks += 1;
    const run = recomposing.then(() => composeAgain(sovereign, ward));
    recomposing = run.catch(() => undefined);
    return run;
  };
  /**
   * A WEAR MOVES THE POINTER over the standing composition, on the same chain: nothing is torn down and the front stays open. A face no
   * wear ever seated here takes the seat instead. Only a composition that cannot turn (it stands at the floor, or a hat did not come off
   * whole) stands again whole.
   */
  const wear = (ward?: WardCredential): Promise<{ standing: string; refused?: string }> => {
    const run = recomposing.then(async () => {
      await first;
      const standing = composition;
      if (standing?.wearMounted && sovereignStands() && mountedFaceOrdinal() !== undefined) {
        const turned = await standing.wearMounted(ward);
        if (!("whole" in turned)) return { standing: standing.standing, ...(turned.turned ? {} : { refused: turned.refused }) };
        console.log(`[lararium] the vessel composes whole for this face: ${turned.whole}`);
      }
      return composeAgain(true, ward);
    });
    recomposing = run.catch(() => undefined);
    return run;
  };
  /**
   * THE SEAT FOLLOWS THE POINTER, on the same chain, for an act only the seated hat carries. A seat that will not move refuses the act by
   * its own word and stays where it stood; the worn face stays worn. `waits` marks a caller that holds no line of the composition open (a
   * wear at the custody door), so it may wait while the vessel composes whole; every other wait ends as a composition begins (`line-waits`).
   */
  const lines = lineWaits();
  const seatWorn = (act: string, waits = false): Promise<void> => waits ? seatTurn(act, true) : lines.hold(() => seatTurn(act, false));
  const seatTurn = (act: string, waits: boolean): Promise<void> => {
    const run = recomposing.then(async () => {
      if (!waits && lines.falling()) return;   // its caller has its answer already
      const standing = composition;
      if (!standing?.seatWorn || standing.wornOrdinal?.() === standing.mountOrdinal?.()) return;
      const startedAt = performance.now();
      const seated = await standing.seatWorn();
      if ("whole" in seated) {
        // The vessel composes behind the refusal an ask on an open line hears, and that ask comes again.
        console.log(`[lararium] the vessel composes whole to seat the worn face: ${seated.whole}`);
        if (waits) {
          const stood = await composeAgain(true);
          if (stood.refused !== undefined) throw new Error(`face-not-seated: ${stood.refused}`);
          return;
        }
        lines.falls();
        void recompose(true).catch((err: unknown) => console.error(`[lararium] the vessel did not stand again: ${err instanceof Error ? err.message : String(err)}`));
        return;
      }
      if (!seated.turned) throw new Error(`face-not-seated: the worn face did not take the seat (${seated.refused}); nothing ran`);
      console.log(`[wear] the seat followed the worn face in ${Math.round(performance.now() - startedAt)} ms, for ${act}: its own daemon wiki does not carry it`);
    });
    recomposing = run.catch(() => undefined);
    return run;
  };
  /** THE MOUNT CLOSED AT ITS CUSTODY'S WORD (a pūlama's close, a forced lock): the vessel stands again, once, by the same road
   *  a lock takes; the standing composition's own teardown closes every other face through its actor first. */
  const standAgainOnMountClose = (stood: StandingComposition): void => {
    stood.onMountClosed?.(() => {
      if (composition !== stood) return;
      // THE PŪLAMA DARKENED THE WORN FACE (the hand's `pulama lock <face…>`, or a forced lock): under a pūlama the mount closes at
      // its word alone. The vessel names why, and the mount falls to the lowest face the pūlama still holds lit, never to the floor
      // over a face it darkens.
      // A WORN FACE THAT STOOD BESIDE THE SEAT stays worn: the vessel stands again under it.
      const wore = mountedFaceOrdinal();
      if (pulama !== null && wore !== undefined && (stood.wornOrdinal?.() ?? wore) === (stood.mountOrdinal?.() ?? wore)) {
        console.warn(`[lit-set] the pūlama darkened h${wore}, the face this vessel wore: its wikis leave every seat's reach, and the mount falls to the lowest face the pūlama holds lit`);
        setMountedFace(undefined);
      }
      void recompose(true).catch((err: unknown) => console.error(`[lararium] the vessel did not stand again after its mount closed: ${err instanceof Error ? err.message : String(err)}`));
    });
  };
  /** Whether every teardown and stand-down this vessel life ran closed each face whole: the clean goodbye reads it at the exit. */
  const lifeClosed = lifeCloses();
  const composeAgain = async (sovereign: boolean, ward?: WardCredential): Promise<{ standing: string; refused?: string }> => {
    await first;
    lines.falls();
    const prior = composition;
    composition = null;
    // THE LIFE REMEMBERS: a teardown here that left a face unsealed, or threw, keeps this life's goodbye unsent at its exit.
    if (prior !== null) await lifeClosed.noteTeardown(() => prior.teardown());
    const out = await composeOrFloor(sovereign && sovereignStands() ? seatedSovereignReaders() : null, ward);
    composition = out.stood;
    lines.stands();
    standAgainOnMountClose(out.stood);
    if (signalHeld !== null) composition.onSignal(signalHeld);
    return { standing: out.stood.standing, ...(out.refused !== undefined ? { refused: out.refused } : {}) };
  };
  // A KŪKULU STANDS BY ITS PŪLAMA: one dial path, run once at boot and again whenever the custody door hears `unlock`.
  const standBy = pulama === null ? null : pulamaStandBy({
    onEdge: listener => watchPulamaSocket(process.env[PULAMA_SOCKET_ENV]!, listener),
    holder: pulama, recompose: (sovereign) => recompose(sovereign), onLog: (line) => console.log(`[pulama] ${line}`),
    consumeOffer: () => consumeKukuluOffer(process.env[KUKULU_OFFER_ENV]),
    houseWorn: () => readHouseWornFace(larConfigHome),
  });
  custodyDoor = custodyFrameHandler({
    holder, recompose, wear, testScratch,
    settled: async () => {
      await first;
      for (;;) { const current = recomposing; await current; if (current === recomposing) return; }
    },
    ...(pulama !== null && standBy !== null ? { pulama: { standing: () => ({ session: pulama.isUnlocked(), waits: pulama.isUnlocked() ? pulama.awaited() : (standBy.waits() ?? pulama.waits()) }), dial: () => dialOrHeld(standBy), litSet: () => pulama.litSet(), tellWorn: (o) => pulama.tellWorn(o), takeRecard: (o) => pulama.takeRecard(o), backupSeal: (o, b) => pulama.backupSeal(o, b) } } : {}),
    lightFace: async (ordinal) => { if (!composition) throw new Error("composition unavailable"); return await composition.lightFace(ordinal); },
    // THE SEAT LEAVES A FACE BEFORE IT CLOSES where another face wears: the closing one then goes as any lit face does.
    dropFace: async (ordinal) => {
      const waits = await composition?.sealForLock?.(ordinal) ?? null;
      if (composition?.mountOrdinal?.() === ordinal && composition.wornOrdinal?.() !== ordinal) await seatWorn("the close of the seated face", true);
      if (!composition) throw new Error("composition unavailable");
      return await composition.dropFace(ordinal) ?? waits;
    },
    wearsInPlace: async (ordinal) => await composition?.wearsInPlace?.(ordinal) ?? false, seatWorn: () => seatWorn("a pour", true),
    seatedBeside: () => { const seat = composition?.mountOrdinal?.() ?? null; return seat !== null && composition?.wornOrdinal?.() !== seat ? seat : null; },
    releaseFace: (ordinal) => { composition?.releaseFace?.(ordinal); },
    releaseFaces: () => { composition?.releaseFaces?.(); },
    // At the floor no face lights, so nothing holds and the lock may land.
    holdFace: (ordinal) => composition?.holdFace?.(ordinal) ?? true,
    holdFaces: () => composition?.holdFaces?.() ?? true,
    refusedLights: () => composition?.refusedLights?.() ?? [],
    refusedCloses: () => composition?.refusedCloses?.() ?? [],
    replayLight: async () => { await composition?.replayLight?.(); },
    poolSettled: async () => composition?.poolSettled?.(),
    // A RECARD ARMS THE FACE'S NEXT LIGHT in the standing composition; the door then replays the lit set (`face-recard`).
    armRecard: (ordinal) => { if (!composition?.armRecard) throw new Error("composition unavailable"); composition.armRecard(ordinal); },
    disarmRecard: (ordinal) => composition?.disarmRecard?.(ordinal),
    // A WHOLE LOCK CLOSES EVERY FACE THROUGH ITS ACTOR before its key drops: a face whose saves did not seal rejects, and the key stays open.
    closeFaces: async () => (await composition?.closeFaces?.())?.waits ?? null,
    // A SEALED RECORD'S ACT RUNS HERE, on the main thread, against the one seated holder: the act table decides
    // what it reads and answers, and the standing composition lends it the board it may read a KEL head from.
    runAct: async (act, args) => { if (typeof act === "string" && SEATED_ACTS.has(act)) await seatWorn(act); return runSealedAct(act, args, {
      kelHead: composition?.kelHead ?? null, personaSelves: composition?.personaSelves ?? null, walk: composition?.walk ?? null,
      hosting: composition?.hosting ?? null, backup: composition?.backup ?? null, island: composition?.island ?? null,
    }); },
    // A BACKUP'S CUT RUNS HERE TOO, against the same seated holder, once the frame's own route proves: the
    // standing composition lends it the mounted face, its own edge's shadow, the face's circle and the
    // board's key history (custody#/the-cut).
    backup: async (face, bundleKey, ward) => { await seatWorn("a backup"); return cutFaceBundle({ face, bundleKey, door: composition?.backup ?? null, ward }); },
    backupBody: async (face) => { await seatWorn("a backup"); return cutFaceBundleBody({ face, door: composition?.backup ?? null, rootAtThePulama: true }); },
    standing: () => composition?.standing ?? "recomposing",
    floorStanding: () => composition?.floorStanding() ?? null,
    wikiAwaits: () => composition?.wikiAwaits ?? null,
    // THE DOCUMENT CENSUS of the standing composition's stores: null while none sits, so a read never names an empty house.
    docCensus: () => composition?.docCensus?.() ?? null,
    // THE SHORE'S FLUSH a wear asks before it turns the face: the standing composition's whole-island flush, in this process.
    shoreFlush: () => composition?.shoreFlush?.() ?? null,
    onLog: (line) => console.log(`[custody] ${line}`),
  });

  let byPulama = false;
  if (standBy === null) {
    composition = (await composeOrFloor(null)).stood;
    standAgainOnMountClose(composition);
    firstStood();
  } else {
    // THE DIAL BEFORE ANY COMPOSITION: a session the pūlama serves composes this vessel ONCE, sovereign, mounted on its own
    // daemon mount among the faces lit, so no floor composition opens the Repo, the catalog, the Nexus island and the genesis
    // only to tear down for the composition that opens them again. Every composition of this path runs on the one
    // recomposition chain, so the chain's gate opens here; a dial that serves no session, or one the pūlama holds open while it
    // rests unlit (`pending`), composes the floor (`standFirstByPulama`).
    firstStood();
    byPulama = (await standFirstByPulama({
      dial: (held) => standBy.dial(held),
      floor: () => recompose(false),
      asked: () => composeAsks > 0,
      stands: () => composition !== null,
      onLog: (line) => console.log(`[pulama] ${line}`),
    })).session;
  }
  // A vessel stands holding no vessel key, whatever it composed over: say so once, with the one verb that opens it.
  if (!byPulama && await custodyTreeStands(new FsCustodyIo(custodyHomes), custodyHomes)) {
    console.log("[custody] this vessel stands holding no vessel key — dial its pūlama: lares wear");
  }
  // ONE pair of handlers for the process (armed with the keeper): a signal reaches whichever composition stands when it
  // lands. A signal reaching a fallen engine never arrives here: the keeper reads it as the hand's stop (`handStop`).
  // Once the floor itself refused, no composition comes to hear the signal, so it ends the process here.
  onStop = (sig) => { if (composition) composition.onSignal(sig); else if (floorFell) void sayWhatWaits().finally(() => process.exit(1)); else signalHeld = sig; };
}


/** What `main` holds for the process's life and hands to every composition it stands. */
interface BootContext {
  readonly askedStanding: AskedStanding;
  readonly wikiId: string;
  readonly storageDir: string;
  readonly genesisDir: string;
  readonly rootDir: string;
  readonly catalogUrl: string | null;
  readonly httpServer: ReturnType<typeof createServer>;
  readonly dispatcher: ReturnType<typeof mountHttpFaceDispatcher>;
  readonly meshSelf: ReturnType<typeof deriveMeshSelf>;
  readonly reachFaces: ReturnType<typeof deriveReachFaces>;
  readonly originCompositions: ReturnType<typeof originCompositionForFace>[] | null;
  readonly readinessState: ReturnType<typeof createReadinessState>;
  readonly readinessFace: ReturnType<typeof mountReadinessFace>;
  readonly pronaos: ReturnType<typeof composePronaosFromEnv>;
  /** The store's claim, held for the process's life. */
  readonly floor: NodeFloor;
  /** The verb socket's front: it holds callers while no composition sits. */
  readonly front: UdsFront;
  readonly lanSocket: () => LanDatagramSocket | null;
  /** The sealed acts that ride a session, and the custody door's chain that runs one. */
  readonly sessionActs: NonNullable<UdsChannelOptions["sessionActs"]>;
  /** THE CLEAN GOODBYE to the pūlama, once every save drained at a clean exit: answers whether it was heard. With no pūlama, none. */
  readonly goodbye: (closed: unknown) => Promise<boolean>;
  /** Bring the seat to the worn face for an act only the seated hat carries (one turn at a time, on the recomposition chain). */
  readonly seatWorn: (act: string, waits?: boolean) => Promise<void>;
}

/** One composition's own reading of what it stands as, taken when it composes. */
interface ComposedAs { readonly standing: ReturnType<typeof standAs>; readonly faceLit: boolean; }

/** A composition standing on the floor: everything a boot builds past the store's claim and the listening faces. */
interface StandingComposition {
  readonly floorStanding: () => string | null;
  readonly standing: "herm" | "hearth";
  readonly island: NonNullable<SealedActContext["island"]>;
  readonly lightFace: (ordinal: number) => Promise<"lit" | "refused" | void>;
  /** Wear the face the mount selects now. Absent at the floor. */
  readonly wearMounted?: Awaited<ReturnType<typeof openNodeVessel>>["wearMounted"];
  /** The pointer beside the seat, and the seat's own turn to it. Absent at the floor. */
  readonly seatWorn?: Awaited<ReturnType<typeof openNodeVessel>>["seatWorn"];
  readonly wearsInPlace?: (ordinal: number) => Promise<boolean>;
  readonly mountOrdinal?: () => number | null;
  readonly wornOrdinal?: () => number | null;
  readonly dropFace: (ordinal: number) => Promise<string | null>;
  readonly sealForLock?: (ordinal: number | null) => Promise<string | null>;
  /** Lift the hold a lock's close set on a face. Absent at the floor. */
  readonly releaseFace?: (ordinal: number) => void;
  /** Lift every hold (a whole lock that did not lock its key). Absent at the floor. */
  readonly releaseFaces?: () => void;
  /** Hold a face past CLOSED right before its key locks; false where it lit again. Absent at the floor. */
  readonly holdFace?: (ordinal: number) => boolean;
  /** Hold every face past CLOSED right before the vessel key locks; false where any stands lit. Absent at the floor. */
  readonly holdFaces?: () => boolean;
  /** Each face dark here because its last light refused, with its cause. Absent at the floor. */
  readonly refusedLights?: () => Array<{ readonly ordinal: number; readonly cause: string }>;
  /** Each face the island's open refused that still holds closing over unsealed saves, with its cause. Absent at the floor. */
  readonly refusedCloses?: () => Array<{ readonly ordinal: number; readonly cause: string }>;
  /** Replay the lit set now, awaited. Absent at the floor. */
  readonly replayLight?: () => Promise<void>;
  readonly poolSettled?: () => Promise<PourOutcome>;
  /** Arm a face's next light as a recard. Absent at the floor. */
  readonly armRecard?: (ordinal: number) => void;
  /** Clear a face's recard arm (the door's finally, once its awaited light settled). Absent at the floor. */
  readonly disarmRecard?: (ordinal: number) => boolean;
  /** Close every face through its actor, holding each dark (a whole lock, ahead of the key); rejects where a face did not close
   *  whole. Absent at the floor. */
  readonly closeFaces?: () => Promise<{ readonly waits?: string }>;
  /** Hear the mounted face close at its custody's word: the vessel stands again. Absent at the floor. */
  readonly onMountClosed?: (listener: () => void) => () => void;
  /** Ask every island that mounts a disk shore to flush (`shore` op `flush`). Absent where the composition mounts none. */
  readonly shoreFlush?: () => Promise<ShoreFlushReading>;
  /** Stop the PROCESS gracefully: flush, tear down, exit. */
  readonly onSignal: (sig: string) => void;
  /** Tear this composition down and leave the process and its floor standing. */
  readonly teardown: () => Promise<unknown>;
  /**
   * One read of a persona KEL's head off this composition's board, for a custody act that checks a grant against
   * it. Absent where no board stands (the herm floor).
   */
  readonly kelHead?: (prefix: string) => Promise<{ readonly head: string | null; readonly seq: number | null }>;
  /**
   * Each carried face's own persona plane off this composition's Repo, for a custody act that carries one of a
   * face's own names to its fleet. Absent where no face stands lit.
   */
  readonly personaSelves?: PersonaSelvesPlane | null;
  /** The hearth dial this composition stands, for a custody act that keeps a carried invite. */
  readonly walk?: SealedActContext["walk"];
  /** The store this composition lends a hosting roll, and the refold a landed roll owes. */
  readonly hosting?: SealedActContext["hosting"];
  /** What this composition lends a backup bundle's cut. */
  readonly backup?: BackupDoor;
  /** The document census of this composition's stores, read-only (the custody door's `doc-census`). */
  readonly docCensus?: () => Promise<DocCensusReading>;
  /** The wiki this composition stands in for on its floor wiki, waiting on a face (its `wiki-awaits-face` line); absent or null where none waits. */
  readonly wikiAwaits?: string | null;
}

/** What this process's compositions printed of their address records: a later composition folds the records it would repeat. */
const processBanner = bannerMemo();

/** The floor every vessel stands on: the daemon immune core and a served FLOW-map, no wiki, no pool. */
async function composeHermStanding(ctx: BootContext & ComposedAs, sovereign: SovereignReaders | null): Promise<StandingComposition> {
  const { askedStanding, wikiId, storageDir, genesisDir, rootDir, catalogUrl, httpServer, dispatcher, meshSelf,
          reachFaces, readinessState, readinessFace, pronaos, floor, front, lanSocket, standing, faceLit } = ctx;

  // A HOUSE WITH NO KEY STILL READS OUT ITS SHARED HERM, saved pages with canon
  // (lar:///ha.ka.ba/memory/rulings/the-crossroads-stands-in-the-herm-realm); each face's own wiki stays shut.
  let hermPlace: PlaceInHerm | null = null;
  const herm = await openNodeHerm({
    onHermStands: (place) => { hermPlace = place; },
    // The name follows what STANDS, never which branch reached here. A vessel the operator asked to keep
    // faceless IS Lares Viales, gods of the crossroads; a hearth waiting on its face stands on the same
    // floor under its own name, and calling it a wayfarer would tell its operator they built the wrong thing.
    hostId:     askedStanding === "herm" ? "lares-viales" : "lararium-node",
    floor,
    askedHerm:  askedStanding === "herm",
    sovereign,
    wikiId,
    storageDir,
    genesisDir,
    rootDir,
    catalogUrl,
    httpServer,
    dispatcher,
    meshSelf,
    // THE BOOT NAMES ITSELF: its first line carries this process's pid, so a reader binds the log to the vessel it holds by identity, never by a file's time.
    onPhase:    (phase) => { if (phase === "boot") console.log(`[herm] boot pid ${process.pid}`); console.log(`[herm] phase → ${phase}`); },
  });
  console.log(`[herm] live — wayfarer, the herm wiki alone | storage: ${storageDir}`);
  for (const line of foldedBanner(processBanner, "[herm]", [
    ["catalog:   ", `${herm.catalogHandleUrl}`],
    ["floor:     ", `${herm.floorDocUrl}`],
    ["daemon:    ", `${herm.daemon.daemonHandle.url}`],
  ], process.pid)) console.log(line);
  console.log(`[herm] FLOW-map read-face: proven peers only, over the gated ${FLOW_SOCKET_ROUTE} socket`);
  for (const line of heldPlaneLines("[herm]", herm.mountManifest)) console.log(line);

  // ── THE RAISE DOOR — the third path onto caps, beside the archive and the asked standing ────────
  // `standAs` above answers what this vessel stands as ALONE. A recognised operator may raise it for the
  // length of their visit, and those caps ride THEIR key: nothing seats a persona root here, and
  // `personaSlotCeiling("herm") === 0` keeps that true whatever stands.
  //
  // It stands HERE rather than beside `standAs` because the fence lives on a board, and the board opens
  // with the vessel. The door reads the lease epoch off the live daemon doc every time it is asked —
  // a remembered epoch would hold a vessel raised past the roll that should have dropped it.
  //
  // Nothing here touches disk. A reboot drops this vessel back to its floor with nothing to resume,
  // which is what keeps SEATED ⊥ RAISED true at rest (waking-floor#the-raise-is-a-vessel-layer-act).
  // RECOGNITION IS THE VERIFIER'S (O9). A grant carries its recogniser's presented admit, signed by that
  // admit's LEAF; every answer re-reads the Nexuses this vessel carries off its OWN replica and raises only
  // on a `held` admit for the Nexus the challenge names. Carried here means either way a vessel carries:
  // a persona's consent or seated chair (`readCarriedNexuses`, empty on a persona-less herm by class), or
  // this PLACE's own counted carrier seal on a held charter's board (`placeCarriedNexuses`).
  //
  // THE CHALLENGE NAMES A NEXUS BY ITS AID — the first carried at boot, primary charter first. The vessel's
  // own key names only the vessel a grant must answer for. A vessel that carries no Nexus emits no challenge:
  // no admit could count, so there is nothing to invite.
  //
  // THE RAISE FENCE reads the challenge Nexus's lease through that charter's verified seal lineage.
  // Every ask re-reads the charter and daemon board; an unreadable lineage leaves no standing raise.
  const selfKey  = await loadVesselVerifyingKey();
  const sealHome = larSealHome();
  const openRaiseBoard: BoardOpener = async (url, label) =>
    (await materializeSharedLarDoc(herm.repo, url, label).catch(() => null))?.doc();
  const raiseReadings = async () => unionReadings(
    await readCarriedNexuses({ sealHome, ownVesselKey: selfKey, open: openRaiseBoard }),
    await placeCarriedNexuses({ sealHome, ownVesselKey: selfKey, open: openRaiseBoard }),
  );
  const raiseNexus = (await raiseReadings())[0]?.aid ?? null;
  // The lease slots rest in the vessel's fixed-title state (its secret home); a herm whose state does not open reads none.
  const raiseState = raiseNexus ? await openVesselSecretHome(herm.repo).then((home) => home.handle, () => null) : null;
  const raiseDoor = standRaiseDoor({
    vesselId:   selfKey,
    nexus:      raiseNexus ?? "",
    floor:      standing,
    leaseEpoch: () => (raiseNexus ? leaseEpochOnBoard(raiseState, raiseNexus, leaseLineageOfNexus(sealHome, raiseNexus)) : null),
    readings:   raiseReadings,
    verify:     verifyNymSignature,
    nonce:      () => randomBytes(32).toString("hex"),
  });
  console.log(`[herm] standing:  ${await raiseDoor.standing()} — the raise door answers at the crossroads`);

  // THE VESSEL EMITS ITS OWN CHALLENGE, and emitting it costs nothing. It names what is being raised —
  // vessel, Nexus, epoch, nonce — and carries nothing of what this vessel holds. A forged challenge buys
  // an attacker nothing either: a grant answers only the exact nonce the asking vessel still holds, and
  // an attacker holds no such vessel. One boot, one nonce, until the ask/answer verbs stand.
  if (raiseNexus) {
    const invitation = await raiseDoor.ask();
    console.log(`[herm] raise challenge (hand to a recognised operator; they run \`lares persona raise-sign\`):`);
    console.log(`[herm]   ${JSON.stringify(invitation)}`);
  } else {
    console.log(`[herm] raise door: this vessel carries no Nexus — no admit could count, so no challenge stands`);
  }
  for (const f of reachFaces) console.log(`[herm] ws:        ${wsUrlForOrigin(f.origin)}   (${f.kind})`);

  // THE HERM RELAY PORT — announced when a relay port rode the config (LAR_HERM_RELAY_PORT). Siblings of a PersonaGroup
  // pin it as `ws://<host>:<port>#<gate key>` and leave persona-KEL drops there over plain HTTP; every WebSocket upgrade
  // meets silence. Absent → no line. The port is its OWN (SEPARATE from the /ws read-face port) on the same host every face names.
  if (herm.carriageRelayPort !== null) {
    const relayPort = herm.carriageRelayPort;
    console.log(`[herm] relay port — siblings leave persona-KEL drops here:`);
    console.log(`[herm]   gate key: ${herm.carriageRelayGatePubKey}`);
    for (const f of reachFaces) {
      const scheme = f.origin.startsWith("https") ? "wss" : "ws";
      const bareHost = f.host.replace(/:\d+$/, "");
      console.log(`[herm]   dial → ${scheme}://${bareHost}:${relayPort}   (${f.kind})`);
    }
  }

  // Co-located UDS verb-channel for the local `lares` CLI (the daemon answers).
  // THE RENDEZVOUS SITS APART FROM THE DATA. A socket answers "where do two processes meet" under a
  // ~104-byte cap the data home has never heard of; siting it beside the substrate made it inherit the
  // substrate's depth, and a deep root then refused to bind while everything else stood. Both sides
  // derive from the SAME resolved dir, so the client finds what this bound.
  // The socket is the vessel's own claim on its store, bound before its Repo opened; the channel serves it.
  // THE DISPATCHER STANDS BEFORE THE CHANNEL SERVES. The herm branch mounts no wiki, so nothing else
  // awaits the daemon island's `ea`; a verb placed ahead of it commits and no dispatcher runs it.
  // The composition returned standing on its working layer (open-node-vessel's composer mounts it, slice 5b).
  // A BOOT MILESTONE the supervisor reads (`stand-socket-wait.ts` BOOT_MILESTONES): the daemon island's `ea` stands (the composer
  // awaited it before it returned).
  console.log(`[herm] phase → daemon-ea`);
  publishStanding(storageDir, standing, faceLit);
  const refusedAs = herm.daemon.standing?.refusal;
  front.attach(makeUdsSeat({
    standing:     herm.daemon.standing,
    refusedReads: (parsed) => hermPlace && refusedAs ? hermDoor(hermPlace, refusedAs)(parsed) : null,
    answers:      herm.daemon.answers,
    // A veil floor (its rest key stands) also answers the wiki-minting and composing verbs, as the veil.
    floorVerbs:   floorVerbsFor(herm.floorKey === "stands"),
    placeVerb:    (o) => herm.daemon.placeVerb(o),
    claim:        floor.storeClaim,
    repo:         herm.repo,
    engine:       engineWatch,
    onLog: (line) => console.log(`[herm] ${line}`),
  }));
  console.log(`[herm] uds verb-channel on ${floor.storeClaim.socketPath} (perms 0600)`);
  console.log(`[herm] phase → verb-seat`);
  await markReadyOnceStanding(readinessState, herm.daemon.workerEa);

  let hermShuttingDown = false;
  const hermShutdown = async (sig: string): Promise<void> => {
    if (hermShuttingDown) return;
    hermShuttingDown = true;
    console.log(`[herm] ${sig} — graceful shutdown`);
    try {
      readinessFace.dispose();
      pronaos?.dispose();
      front.close();
      lanSocket()?.close();
      httpServer.close();
      dispatcher.dispose();
      await herm.dispose();          // read-face + daemon island flush, then the composed vessel
      await herm.repo.flush();
      clearEngineFalls(storageDir);
      console.log("[herm] shutdown complete — state flushed durably");
    } catch (e) {
      console.error("[herm] shutdown error:", e instanceof Error ? e.message : String(e));
    } finally {
      await sayWhatWaits();
      process.exit(0);
    }
  };
  return {
    standing: "herm",
    floorStanding: herm.floorStanding,
    island: { state: herm.daemonIslandState, restart: herm.restartDaemonIsland },
    lightFace: herm.lightFace, dropFace: herm.dropFace, sealForLock: herm.sealForLock,
    onSignal: (sig) => void hermShutdown(sig),
    teardown: async () => { await front.detach(); await herm.teardown(); },
    personaSelves: herm.personaSelves,
    walk: herm.walkDial,
    hosting: herm.hostingDoor,
    backup: herm.backupDoor,
    docCensus: herm.docCensus,
  };
}

/** The hearth: the floor's caps with the wiki, the pool and the porch lit over them. */
async function composeHearthStanding(ctx: BootContext & ComposedAs, sovereign: SovereignReaders | null, ward?: WardCredential): Promise<StandingComposition> {
  const { wikiId, storageDir, genesisDir, rootDir, catalogUrl, httpServer, dispatcher, meshSelf,
          reachFaces, originCompositions, readinessState, readinessFace, pronaos, floor, front, lanSocket,
          standing, faceLit, sessionActs, goodbye, seatWorn } = ctx;

  // Only an asked lararium lifts to the hearth, and an asked lararium composed its origins before listen.
  if (originCompositions === null) throw new Error("[lararium] a hearth stood without its composed origins");

  // A Lararium also stands a first-class mesh-node: it carries the FLOW-map (meshpalace+carriage) from the SAME
  // derived meshSelf — a hearth that navigates the mesh, not a destination beside the roads.
  let openDoors!: () => void;
  const doorsOpen = new Promise<void>((resolve) => { openDoors = resolve; });
  const result = await openNodeVessel({
    hostId:     "lararium-node",
    doorsOpen,
    onHermStands: (place, edits) => { if (edits) front.early(hermDoor(place)); },
    seatAsked: (act) => { void seatWorn(act, true).catch((e: unknown) => console.warn(`[wear] the seat stays where it stands, so ${act} waits on the disk: ${e instanceof Error ? e.message : String(e)}`)); },
    ...(shoreLog ? { shoreLog } : {}),
    floor,
    sovereign,
    ...(ward ? { bootWard: ward } : {}),
    wikiId,
    storageDir,
    genesisDir,
    rootDir,
    dispatcher,
    catalogUrl,
    meshSelf,
    onPhase: (phase) => {
      // THE BOOT NAMES ITSELF: its first line carries this process's pid, so a reader binds the log to the vessel it holds by identity, never by a file's time.
      if (phase === "boot") console.log(`[lararium] boot pid ${process.pid}`);
      console.log(`[lararium] phase → ${phase}`);
    },
  });
  // The home preference reads once the daemon's working layer mounts; the line reads the settled slot, and the boot
  // never waits on it (the socket and the standing record go up while the home wiki activates).
  void result.homeWikiSettled().then(() => {
    if (result.activeWikiSource === "home-preference" && result.activeWikiId !== wikiId) {
      console.log(`[lararium] home wiki preference: ${wikiId} → ${result.activeWikiId}`);
    }
  });
  console.log(`[lararium] live — wiki: ${result.activeWikiId} | storage: ${storageDir} | root: ${rootDir}`);
  for (const line of foldedBanner(processBanner, "[lararium]", [
    ["catalog:  ", result.catalogHandleUrl ?? "(none)"],
    ["floor:    ", result.floorDocUrl ?? "(none)"],
    ["lararium: ", result.larariumDocUrl ?? "(none)"],
    ["daemon:   ", `${result.daemon.daemonHandle.url}`],
  ], process.pid)) console.log(line);
  for (const line of heldPlaneLines("[lararium]", result.mountManifest)) console.log(line);
  readinessState.notePlanes(result.mountManifest);
  const bootDocFragment = result.floorDocUrl ?? result.catalogHandleUrl ?? "";
  for (const [i, f] of reachFaces.entries()) console.log(`[lararium] ws:       ${wsUrlForOrigin(originCompositions[i]!.relayOrigin)}#${bootDocFragment}   (${f.kind})`);

  // The CLIENT dial-out (Socket A) is read inside the vessel, from the hearth pin its admit carries and the pair index
  // of gate pins, never from the env; the vessel logs it as `[nexus-join]`.

  // Co-located fast path: a Unix-domain verb-channel for the local `lares` CLI —
  // no per-command leaf replica / WS handshake. The WS relay above stays the path
  // for remote mesh peers. (lar:///…/api/lares-lararium-binding)
  // Same rendezvous law as the herm branch above: derived from the resolved substrate dir, sited where a
  // logout cannot reach it (operator ruling — a lararium serves as civic infrastructure).
  // The socket is the vessel's own claim on its store (`claimStore`), bound before its Repo opened; the channel serves it.
  // The daemon island's working layer stands before the channel serves. The composer mounted it before
  // `openNodeVessel` returned (slice 5b), so the channel serves on it.
  // A BOOT MILESTONE the supervisor reads (`stand-socket-wait.ts` BOOT_MILESTONES): the daemon island's `ea` stands (the composer
  // awaited it before it returned).
  console.log(`[lararium] phase → daemon-ea`);
  // WHAT THIS VESSEL STANDS AS, published beside the socket that serves it. A standing is decided at
  // boot from the face found then, so a caller holding a face lit AFTERWARD has no way to see the
  // mismatch — and `stand` attaches to a floor and a hearth alike. Written here, once the channel
  // answers: a marker that outlives what it names repeats the fault this vessel already met.
  publishStanding(storageDir, standing, faceLit);
  const seat: UdsSeat = makeUdsSeat({
    askAgain:     (parsed, sock) => front.again(seat, parsed, sock),
    standing:     result.daemon.standing,
    answers:      result.daemon.answers,
    // One reading on every composition: where the vessel stands refused and the floor's rest key stands, the veil's four verbs pass.
    floorVerbs:   floorVerbsFor(result.floorKey === "stands"),
    placeVerb:    (o) => result.daemon.placeVerb(o),
    retireAsk:    (requestId) => result.daemon.retireAsk(requestId),
    withdrawAsk:  (requestId) => result.daemon.withdrawAsk(requestId),
    claim:        floor.storeClaim,
    repo:         result.repo,
    engine:       engineWatch,
    sessions:     result.sessionDoor,
    // THE HEARTH ROSTER reads each worn face's intent plane through the intent door's own fold, over this vessel's Repo.
    hearthPlanes: hearthPlanesOver((face) => readHearthPlane(result.repo, result.catalogHandleUrl, face)),
    // THE AI SEAT ACTS INSIDE THE LIT SET (`seat-hand`): a call marked `seat: "ai"` naming a face outside it refuses.
    mountOrdinal:  () => result.mountOrdinal(),
    waits:         () => result.waits(),
    // THE WORN FACE BESIDE THE SEAT: an ask that names none acts as it, and an act only the seat carries brings the seat to it first.
    wornOrdinal:   () => result.wornOrdinal(),
    wornBeside:    () => result.wornBeside(),
    wornCarries:   (slug) => result.wornCarries(slug),
    seatWorn,
    pourReturns:   pourReturnsTo,
    litOrdinals: () => unlockedFaceOrdinals(),
    // EACH HAT REACHED BY NAME: a lit sibling's session carries its own lane's chores as itself and books its own face key.
    composedOrdinals:  () => result.composedOrdinals(),
    // EACH FACE LIVES ONE LIFE: each session verb and act admits on its face's actor, so a face closing takes no new work.
    faceLife:     result.faceLife,
    // A FACE DARK BECAUSE ITS LIGHT REFUSED ANSWERS BY NAME: the door's `face-not-open` carries the cause and the act that
    // lights it again (a recard, for a face that holds no prekey secret), so no verb or act waits on a face the island never held.
    faceDark:     doorDarkLine(() => result.refusedLights(), namesPulama(), () => result.refusedCloses()),
    siblingFaceOf: (presenter) => result.siblingFaceOf(presenter),
    get signers() { return result.sessionSigns; },   // a wear lifts the next face over a fresh book
    // A leaving signer's words rest before its key drops.
    beforeSignerDrops: () => restsOrWaits(result.repo.flush()),
    switchActs:   nodeSwitchActLog,
    sessionVerbs: STORE_DOOR_FACE_VERBS,
    handOnlyActs: STORE_DOOR_HAND_ONLY_ACTS,
    handOnlyCodes: STORE_DOOR_HAND_CODES,
    // A PENDING REMOVAL SETTLES BY A PERSON: a seat's restore, remove or base refuses `hand-act-only`, per op (`shoreHandCode`).
    handOnlyOp:   shoreHandCode,
    // AN INGEST NO PERSON ASKED RIDES UNATTENDED (`stampUnattendedIngest`): a seat's or an unread peer's wave adopts no file over records that say otherwise.
    unattendedIngest: stampUnattendedIngest,
    socketVerbs:  new Set([...STORE_DOOR_FACE_VERBS, ...REALM_KEY_VERBS]),
    // A FACE RECORD ANSWERS ON THE SOCKET ALONE (K20): the store door's face records, and the realm verbs a session runs that
    // name a face's key (`REALM_SESSION_ACTS`), ride `session:act` beside the sealed acts, main's handler running as the
    // face the session wears once the keyholder island clears it, so no outcome body pairs the face with the key it
    // answers in the daemon document its fleet syncs.
    sessionActs: {
      names: new Set([...sessionActs.names, ...STORE_DOOR_FACE_VERBS, ...REALM_SESSION_ACTS]),
      run: (act, args, worn) => (STORE_DOOR_FACE_VERBS as ReadonlySet<string>).has(act) || REALM_SESSION_ACTS.has(act)
        ? (isPromoteAct(act) && result.promoteActs.begin(args, act, promoteActEdge(args)), faceEntryAnswer(() => result.daemon.runAsFace({ verb: act, args, worn }), (line) => console.log(`[lararium] ${act}: ${line}`)))
        : sessionActs.run(act, args, worn),
      settled: (act, args) => { if (isPromoteAct(act)) result.promoteActs.end(args); },
    },
    onLog: (line) => console.log(`[lararium] ${line}`),
  });
  front.attach(seat);
  console.log(`[lararium] uds verb-channel on ${floor.storeClaim.socketPath} (perms 0600)`);
  console.log(`[lararium] phase → verb-seat`);
  // The housekeeping and the banner wait behind the door: no caller reads either.
  openDoors();
  await markReadyOnceStanding(readinessState, result.daemon.workerEa);

  // THE CROSSING, spoken aloud. Each line names a URL a fresh device opens and stands at the floor with: the relay, and
  // the hearth's flow floor card in the fragment (the flow's floor pin beside the key its snapshot is signed under,
  // carried by the person's own hand: `hearthFloorCardText`). No line names a gate key. A face crosses the sovereign gate
  // only under the full pin its fleet join carries inside the root's signature (house ruling "The admit's gate pin"), so
  // the banner names the fleet-join door beside the URLs. The `gate key:` line names this vessel's verifying key, so a
  // person sees which hearth the page names; it opens no gate by itself. A vessel that keeps no charter stands no floor
  // gate at a Nexus, so its URLs carry no card.
  const gateIdentity = await loadVesselIdentity();
  console.log(`[lararium] gate key: ${gateIdentity.verifyingKey}`);
  // THE CARD carries the place's signed floor pin claim at the head of its own KEL, and the KEL records that fold to that head. The
  // card never anchors itself: the place AID prints on its own line, to hand across apart from the URL (a deliberate transfer).
  const floorCardPack = await (async (): Promise<{ text: string; aid: string } | null> => {
    try {
      const pin = stoodFloorPins(larSealHome(), await vesselFloorKeyDoor()).find((p) => p.route === HEARTH_FLOOR_CARD_ROUTE);
      if (!pin) return null;
      const proof = await hearthFloorProof([pin]);
      return proof ? { text: hearthFloorCardText({ claim: proof.claims[0]!, kel: [...proof.kel] }), aid: proof.claims[0]!.aid } : null;
    } catch (err) {
      if (!(err instanceof NoStoodNexus)) console.log(`[lararium] floor card: none (${err instanceof Error ? err.message : String(err)})`);
      return null;
    }
  })();
  console.log("[lararium] browser crossing — open one of these on the device that crosses; it stands at the floor:");
  const crossings = reachFaces.map((face, i) => ({ face, composition: originCompositions[i]! }));
  for (const line of crossingBannerLines("lararium", crossings)) console.log(`[lararium]   ${line}`);
  for (const line of floorCarriageBannerLines(floorCardPack ? { cardFile: floorCardCarriageText(floorCardPack.text), aid: floorCardPack.aid } : null)) console.log(`[lararium] ${line}`);
  console.log("[lararium]   (a leaf joins a face by the fleet-join door: `lares fleet join offer` here, the offer pasted on the leaf's page)");

  // The house switch `$:/config/lares/sensorium/memory-prewarm` reads `on` alone to pre-warm the mempalace read holder,
  // so the FIRST recall / recall-into-wake skips the ~8s cold chromadb start (the pool then stays warm for the daemon's
  // life). It ships off while the memory sensorium stands deferred: a cold holder starts at the first recall instead.
  // Background + best-effort: never blocks boot, never fails it when mempalace stands absent.
  const prewarmRead = readHouseConfig(MEMORY_PREWARM_TITLE);
  if (prewarmRead.note !== null) console.log(`[lararium] ${prewarmRead.note}`);
  if (configOn(prewarmRead)) {
    void getMempalaceClient().then(
      () => console.log("[lararium] mempalace holder pre-warmed"),
      (e) => console.log(`[lararium] mempalace pre-warm skipped: ${e instanceof Error ? e.message : String(e)}`),
    );
  } else console.log(`[lararium] mempalace pre-warm off (${MEMORY_PREWARM_TITLE} reads "${prewarmRead.text}")`);

  // Signals and recomposition close the same composition: producers, sealed flush, signers, islands,
  // Repo, then the process floor's claim. A second signal cuts the pending stop with a distinct exit.
  // A signal flushes the main replica FIRST, before any producer drains: a stop right after a LOAD meets islands busy
  // with the load's after-waves, and a supervisor's kill past its own grace must still find every record that reached
  // the main replica on disk. Its own line prints the instant that flush resolves; the composition's flush and Repo
  // phases flush it again for whatever lands during the drain.
  let shuttingDown  = false;
  let cutRequested  = false;
  let currentStep   = "start";
  const spans: string[] = [];
  const running = new Set<string>();
  const shutdown = async (sig: string): Promise<void> => {
    if (shuttingDown) {
      if (cutRequested) {
        console.log(`[lararium] ${sig} — a cut is already underway; not re-entered`);
        return;
      }
      cutRequested = true;
      console.error(`[lararium] ${sig} — operator's SECOND signal: cutting the hung step "${currentStep}" now (done so far: ${spans.join(" · ") || "(none)"})`);
      console.error(`[lararium] cut: composition shutdown still awaits ${currentStep}`);
      console.error(`[lararium] cut by operator — exiting 75 (never a clean shutdown's 0, never a flush error's 1)`);
      process.exit(75);
    }
    shuttingDown = true;
    console.log(`[lararium] ${sig} — graceful shutdown (durable flush; each step names itself as it opens; a second ${sig} or \`lares vessel stop cut=true\` cuts a hung one — exit 75)`);
    const step = async <T>(name: string, run: () => Promise<T>): Promise<T> => {
      const t0 = performance.now();
      currentStep = name;
      running.add(name);
      console.log(`[lararium] shutdown: awaiting ${name}${spans.length > 0 ? ` (done: ${spans.join(" · ")})` : ""}`);
      try { return await run(); } finally {
        running.delete(name);
        spans.push(`${name} ${Math.round(performance.now() - t0)}ms`);
      }
    };
    try {
      readinessFace.dispose();
      pronaos?.dispose();
      dispatcher.dispose();
      lanSocket()?.close();
      httpServer.close();
      // Durable says durable: words a full disk turned down wait sealed, the stop goes on, and the line says they wait.
      const rests = await step("main-flush", () => result.repo.flush().then(() => true, (error: unknown) => { if (onlyWaits(error)) return false; throw error; }));
      console.log(rests ? `[lararium] main replica flushed durably (${spans.at(-1)})` : `[lararium] main replica holds words the disk did not take; they wait sealed (${spans.at(-1)})`);
      const closed = await step("composition", () => result.teardown(() => front.close()));
      // THE CLEAN GOODBYE (sealed-store#/the-lit-set): only where every face closed whole through its actor (its saves drained)
      // and the composition closed durably does this life tell its pūlama it leaves, naming itself. A face that did not close
      // whole says no goodbye, and a goodbye unheard changes nothing: either leaving reads as a drop.
      await step("goodbye", () => goodbye(closed));
      await floor.release();
      await sayWhatWaits();
      // A CLEAN STOP CLEARS THE RESTART COUNT (`engine-fall`): this life ran and closed whole.
      clearEngineFalls(storageDir);
      console.log(`[lararium] shutdown complete — composition closed durably (${spans.join(" · ")})`);
      shoreLog?.close();
      process.exit(0);
    } catch (e) {
      console.error("[lararium] shutdown error:", e instanceof Error ? e.message : String(e));
      await sayWhatWaits();
      shoreLog?.close();
      process.exit(shutdownExitCode(e));
    }
  };
  return {
    standing: "hearth",
    wearMounted: result.wearMounted, seatWorn: result.seatWorn, wearsInPlace: result.wearsInPlace, mountOrdinal: result.mountOrdinal, wornOrdinal: result.wornOrdinal,
    floorStanding: result.floorStanding,
    island: { state: result.daemonIslandState, restart: result.restartDaemonIsland },
    lightFace: result.lightFace, dropFace: result.dropFace, sealForLock: result.sealForLock,
    releaseFace: result.releaseFace, releaseFaces: result.releaseFaces, holdFace: result.holdFace, holdFaces: result.holdFaces, refusedLights: result.refusedLights, refusedCloses: result.refusedCloses, replayLight: result.replayLight, poolSettled: result.poolSettled, armRecard: result.armRecard, disarmRecard: result.disarmRecard,
    closeFaces: () => result.closeFaces("a whole lock closes every face", { strict: true }), onMountClosed: result.onMountClosed,
    onSignal: (sig) => void shutdown(sig),
    teardown: () => result.teardown(() => front.detach()),
    kelHead: async (prefix) => (await makeLocalPersonaKelHeadAndSeqResolver(result.repo))(prefix),
    get personaSelves() { return result.personaSelves; },
    walk: result.walkDial,
    hosting: result.hostingDoor,
    backup: result.backupDoor,
    docCensus: result.docCensus,
    shoreFlush: result.shoreFlush,
    wikiAwaits: result.wikiAwaitsFace?.message ?? null,
  };
}

main().catch((err) => {
  // A boot that rejects after the engine fell (the dead module threw into the composition) ends nothing: the fall's answer
  // owns the process's end.
  if (fallKeeper?.absorbs(err)) return;
  if (err instanceof OriginCustodyRefusal) {
    // The refusal still carries the `fatal:` marker: a supervisor reading the boot log (`lares herm`) attests a
    // fault on it, and a refusal without it reads as a stall.
    console.error(`[lararium] fatal: ${err.message}`);
    process.exit(1);
  }
  // Every other fault leads with ONE `fatal:` line naming it (a serde skew names its cure there); detail and the
  // stack ride below.
  const report = bootFaultReport(err);
  for (const line of report.lines) console.error(line);
  process.exit(report.code);
});
