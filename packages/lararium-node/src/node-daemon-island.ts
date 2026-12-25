/** Node daemon-island entry point.
 *
 * The node vessel contributes transport and custody only.  Session capture lives in the
 * Python source-stream service; this worker deliberately receives no capture sink, payload,
 * spool, or vector-store configuration.
 */

import { parentPort } from "worker_threads";
import { seatNodeCallScope } from "./node-call-scope.js";
// A verb's changes tag its call across every await (`call-touches`): the seat owes that call's writes alone.
seatNodeCallScope();
import { vesselRestAsker } from "@lararium/mesh/sealed-rest";
import { islandPluginsAsker } from "@lararium/mesh/capability-record";
import { runSovereignWorker, vesselReceiptAsker, vesselDyadAsker, vesselSessionDoor } from "./sovereign-island-model.js";
import { makeOperatorDaemonBehavior } from "@lararium/keyhive/operator-daemon-behavior";
import { litFaceProjector, litFaceProjectorFaces, mountDiskProjection, mountLitFaceProjection, mountedDiskProjector } from "./island-behaviors.js";
import { answerShoreSeats } from "./shore-verb.js";
import type { IslandContext } from "@lararium/tw5";
import { makeBagTierReader } from "./vessel-bag-tier.js";
import { HULLS_FULL } from "@lararium/mesh/flow";
import { freshBasePort } from "@lararium/mesh/sealed-doc-store";
import { islandLiveDocDoor } from "@lararium/mesh/sealed-rest";
import { type JournalCursor, type JournalEntry, type JournalKind } from "@lararium/mesh/vessel-journal";
import { runReconcileCadence } from "./sensorium-lifecycle-verbs.js";
import { islandRestDirOf, nodeSealedStoreShore } from "./sealed-store-island.js";
import { fileJournal } from "./vessel-journal-file.js";
import { admitJournalAppend } from "./journal-append-gate.js";
import { larDataDir, larSealHome } from "./vessel-paths.js";
import { houseFaceRealms } from "./face-realms.js";
import { houseRealmLabels } from "./realm-wiki-labels.js";
import { readKahuCabalBoard } from "./commands/nexus-cabal.js";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { automergeFree, automergeInit } from "@lararium/mesh/automerge";
import { seatEngineStepWatch } from "@lararium/mesh/engine-raise-ledger";
import { makeThreadShare, seatThreadShare } from "@lararium/mesh/thread-share";
import { createEngineMeter } from "./engine-meter.js";

// THE ISLAND'S OWN ENGINE METER (`engine-meter`): this worker runs its own isolate and so its own Automerge engine, the one
// INGEST lands every wave in. Armed here, at load, while the heap stays small, it logs a line as that engine crosses each mark
// of its ceiling; the vessel's health reads the main isolate's meter and every process wasm memory beside it.
createEngineMeter({ isolate: "daemon island", log: (line) => console.warn(`[daemon] ${line}`) }).arm();
// Every door of the house waits on this thread, so the jobs that hold it name themselves; the ledger sits before any engine boots.
seatThreadShare(makeThreadShare({ log: (line) => console.warn(`[daemon] ${line}`) }));
// No door reads this isolate's raise ledger, so each engine call that grows its memory logs its own name and callers.
const stepProbe = automergeInit<unknown>();
seatEngineStepWatch(stepProbe, (line) => console.warn(`[daemon] ${line}`));
automergeFree(stepProbe);

// THE VEIL ARCHIVE RESTS IN THIS ISLAND'S OWN CUSTODY (custody follows the keys): keyhive seals each face's Archive under
// the key its atom seed derives here and rests it beneath the island's rest grant (`sealedStore`), so no Archive crosses
// to the vessel and none crosses back.
// THE RECEIPT CAPABILITY: this island's Repo keeps no store for the slot documents it mints, so each mint asks the
// vessel for a durability receipt over the new document and records its binding only on the vessel's acknowledgment.
const receiptFromVessel = parentPort ? vesselReceiptAsker(parentPort) : null;
// The vessel keeps the live fleet reading on its main thread and answers the daemon through its dyad capability.
// THE VESSEL'S MAP, ASKED BEFORE A VISIT OPENS A DOCUMENT: does the vessel's own map name it, sealed or clear (`SealedDocumentStore.namesDocument`)?
const mapAtVessel = parentPort
  ? vesselRestAsker({ post: (msg) => parentPort!.postMessage(msg), listen: (cb) => { parentPort!.on("message", cb); return () => { parentPort!.off("message", cb); }; } }, { idPrefix: `visit-map-${process.pid}`, reads: "named" })
  : null;
const dyadOnVessel = parentPort ? vesselDyadAsker(parentPort) : null;
// THE SESSION SIGN DOOR: this island holds no session key. It names the invocation a session placed, and the vessel's
// main thread answers from that session: its certificate, its proof subject, the vessel's own chain, each signature.
const sessionsOnVessel = parentPort ? vesselSessionDoor(parentPort) : null;
// THE DOCUMENT STORE'S DOOR (sealed-store#/owed): the vessel's Repo seals each save through the holder here, under the
// session that booked the change, and opens each value it hydrates. The island asks the vessel for a bag's live
// document across the same port to cut a from-now admission's fresh base.
const vesselPort = parentPort
  ? { post: (msg: unknown) => parentPort!.postMessage(msg), listen: (cb: (msg: unknown) => void) => { parentPort!.on("message", cb); return () => { parentPort!.off("message", cb); }; } }
  : null;
const pluginsOnVessel = vesselPort ? islandPluginsAsker(vesselPort, { idPrefix: `plugins-${process.pid}` }) : null;
const liveOnVessel = vesselPort ? islandLiveDocDoor(vesselPort, { idPrefix: `docstore-live-${process.pid}` }) : null;

const JOURNAL_KINDS: ReadonlySet<JournalKind> = new Set(["bag-projected"]);

function asCursor(raw: unknown): JournalCursor | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const item = raw as Record<string, unknown>;
  const epoch = item["epoch"];
  const writer = item["writer"];
  const seq = item["seq"];
  if (typeof epoch !== "string" || epoch.length === 0) return undefined;
  if (typeof writer !== "string" || writer.length === 0) return undefined;
  if (!Number.isInteger(seq) || (seq as number) < 1) return undefined;
  return { epoch, writer, seq: seq as number };
}

function byKind(kind: JournalKind | undefined): (entry: JournalEntry) => boolean {
  if (!kind) return () => true;
  return (entry) => entry.kind === kind;
}

runSovereignWorker((manifest) => {
  const journalEpoch = `boot-${randomUUID()}`;
  const journal = fileJournal(join(larDataDir(), "journal.jsonl"), journalEpoch, "node-daemon");
  const projectedBags = new Set<string>();
  for (const entry of journal.since()) {
    if (entry.kind !== "bag-projected") continue;
    projectedBags.add((entry.data as { bagId: string }).bagId);
  }
  const islandRestDir = islandRestDirOf(manifest);
  // THE ISOMORPHIC SEED LIFT: a NODE vessel reaches py/R, so it passes HULLS_FULL — makeDaemonBehavior's
  // ONE cap-gated seedDaemonProtocol (onEa) then seeds this vessel's FULL enactable flow-set (all three)
  // plus the Ui/Persona/Circle seeds, from the single site, into the daemon wiki's shadow layer. This entry seeds nothing of its own.
  const base = makeOperatorDaemonBehavior(manifest, {
    // The daemon wiki projects to `<root>/faces/<pet name>/wikis/daemon/` through the same projector a wiki island mounts: its working
    // layer's records reach disk, and the control document, which no recipe composes and no mirror names, never does; the
    // option also lights the daemon's projection cap.
    onBoot:         (ctx: IslandContext) => mountDiskProjection(manifest, ctx, { journal }),
    // EVERY LIT FACE PROJECTS ITS OWN WRITES: a sibling lit beside the worn face projects through its own engine into its own
    // root (`faces/<its pet name>/`), under the grants the vessel named for it, from its light to its drop.
    projectLitFace: (ctx: IslandContext) => (face, engine) => mountLitFaceProjection(manifest, face, engine, ctx, { journal, log: (line) => console.log(`[faces] ${line}`) }),
    // EACH LIT FACE'S REALM names its daemon wiki: the call verb's address fold reads the pet names off the label shelf at each call.
    faceRealms:     houseFaceRealms,
    realmLabels:    houseRealmLabels,
    ...(receiptFromVessel ? { askReceipt: receiptFromVessel } : {}),
    ...(pluginsOnVessel ? { recipePlugins: pluginsOnVessel } : {}),
    ...(mapAtVessel ? { restsAtVessel: mapAtVessel } : {}),
    ...(dyadOnVessel ? { dyadReading: dyadOnVessel } : {}),
    // THE KAHU PREDICATE'S BOARD: this vessel's charter and the admission acts its carriage board carries, read at
    // ACCESS through the island's own repo. Every write door into house canon asks it (kahu-canon-reach).
    kahuCabal:      (ctx: IslandContext) => () => readKahuCabalBoard(ctx.repo, larSealHome(), manifest.daemonAuth?.placeVerifyingKey),
    // THE SEALED STORE'S SHORE: the content-key holder stands in this island, beside its Keyhive identities, over
    // the `sealed/`, `cad/` and cleartext-local tiers beneath its rest grant. An island granted no rest gets none, and its
    // `sealed-*` verbs refuse by name.
    ...(islandRestDir !== null ? { sealedStore: nodeSealedStoreShore(islandRestDir) } : {}),
    ...(sessionsOnVessel ? { sessionProof: sessionsOnVessel } : {}),
    ...(vesselPort ? { docStoreDoor: vesselPort } : {}),
    ...(liveOnVessel ? { freshBase: freshBasePort(liveOnVessel) } : {}),
    // A person's answers at this island's disk shore: the same door a wiki island stands (`claimShoreVerb`),
    // answered from the projector this island mounts. `lares shore` reaches it by this verb, beside the
    // `wiki-act` line into the active wiki's island (`shore-core.ts`).
    // A LIT SIBLING'S SHORE ANSWERS BY ITS FACE (`answerShoreSeats`): an act naming `face` reaches that face's projector, so its
    // shore reads and answers without wearing it; a flush naming no face reaches the worn projector and every lit sibling's.
    shore:          async (args, asker) => answerShoreSeats({
      own: mountedDiskProjector(), worn: manifest.daemonAuth?.handleIndex ?? null,
      lit: litFaceProjector, litFaces: litFaceProjectorFaces,
    }, args, asker),
    events:         async (args, signal) => {
      const kindRaw = args["kind"];
      const wait = args["wait"] === true;
      const kind = typeof kindRaw === "string" && JOURNAL_KINDS.has(kindRaw as JournalKind)
        ? kindRaw as JournalKind
        : undefined;
      const cursor = asCursor(args["since"]);
      const match = byKind(kind);
      if (wait) {
        const waitOptions = {
          ...(cursor ? { cursor } : {}),
          ...(signal ? { signal } : {}),
        };
        const entry = await journal.waitFor(match, waitOptions);
        return { entries: [entry] };
      }
      return { entries: journal.since(cursor).filter(match) };
    },
    journalAppend:  async (args, invocation) => {
      const verdict = admitJournalAppend(invocation, args);
      if (!verdict.ok) {
        console.warn(`[journal-append] refused ${verdict.refusal}: ${verdict.why}`);
        return { ok: false, refusal: verdict.refusal, why: verdict.why };
      }
      if (projectedBags.has(verdict.append.data.bagId)) return { ok: true, deduped: true };
      const entry = journal.append(verdict.append.kind, verdict.append.data);
      projectedBags.add(verdict.append.data.bagId);
      return { ok: true, entry };
    },
    // The crossing gate reads each bag's declared cap-tier off this vessel's hearth manifests,
    // so an outward transfer (veil-ward -> public-ward) refuses without the kahu-cabal.
    bagTier:        makeBagTierReader(),
    runnableHulls:  HULLS_FULL,
  });
  return {
    onEa:     (ctx) => base.onEa(ctx),
    onSignal: (type, raw, ctx) => base.onSignal(type, raw, ctx),
    // The daemon-loop reconcile CADENCE at its real hook (F5), FEATURE-GATED OFF: runReconcileCadence()
    // reads LIFECYCLE_GATES_DEFAULT → daemonLoopReconcile:false → a no-op ({ran:false}). There and unused;
    // flipping the gate ON turns onHooAnu into the k8s-style continuous reconcile over every sensorium.
    onHooAnu: (ctx) => { runReconcileCadence(); return base.onHooAnu(ctx); },
  };
});
