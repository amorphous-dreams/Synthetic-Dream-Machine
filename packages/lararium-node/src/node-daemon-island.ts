/** Node daemon-island entry point.
 *
 * The node vessel contributes transport and custody only.  Session capture lives in the
 * Python source-stream service; this worker deliberately receives no capture sink, payload,
 * spool, or vector-store configuration.
 */

import { speakFacesFromShelf } from "./face-labels.js";
import { parentPort } from "worker_threads";
import { seatNodeCallScope } from "./node-call-scope.js";
// A verb's changes tag its call across every await (`call-touches`): the seat owes that call's writes alone.
seatNodeCallScope();
import { islandPluginsAsker } from "@lararium/mesh/capability-record";
import { runSovereignWorker, vesselDyadAsker } from "./sovereign-island-model.js";
import { makeOperatorDaemonBehavior } from "@lararium/keyhive/operator-daemon-behavior";
import { mountDiskProjection, mountedDiskProjector } from "./island-behaviors.js";
import { answerWornShore } from "./shore-verb.js";
import { shoreListAnswer } from "./shore-walk.js";
import type { IslandContext } from "@lararium/tw5";
import { makeBagTierReader } from "./vessel-bag-tier.js";
import { HULLS_FULL } from "@lararium/mesh/flow";
import { journalAsk, type JournalEntry, type JournalKind } from "@lararium/mesh/vessel-journal";
import { runReconcileCadence } from "./sensorium-lifecycle-verbs.js";
import { fileJournal } from "./vessel-journal-file.js";
import { admitJournalAppend } from "./journal-append-gate.js";
import { larDataDir, larSealHome } from "./vessel-paths.js";
import { houseFaceRealms } from "./face-realms.js";
import { houseRealmLabels } from "./realm-wiki-labels.js";
import { kahuCabalBoardReader } from "./commands/nexus-cabal.js";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createEngineMeter } from "./engine-meter.js";

// THE ISLAND'S OWN ENGINE METER (`engine-meter`): this worker runs its own isolate and so its own Automerge engine, the one
// INGEST lands every wave in. Armed here, at load, while the heap stays small, it logs a line as that engine crosses each mark
// of its ceiling; the vessel's health reads the main isolate's meter and every process wasm memory beside it.
createEngineMeter({ isolate: "daemon island", log: (line) => console.warn(`[daemon] ${line}`) }).arm();

const dyadOnVessel = parentPort ? vesselDyadAsker(parentPort) : null;
const vesselPort = parentPort
  ? { post: (msg: unknown) => parentPort!.postMessage(msg), listen: (cb: (msg: unknown) => void) => { parentPort!.on("message", cb); return () => { parentPort!.off("message", cb); }; } }
  : null;
const pluginsOnVessel = vesselPort ? islandPluginsAsker(vesselPort, { idPrefix: `plugins-${process.pid}` }) : null;

speakFacesFromShelf();
// THE VESSEL'S BASES KEEPER ASKS THIS ISLAND: a face's working document rests here, so its bases read here and cross by name.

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
  // THE ISOMORPHIC SEED LIFT: a NODE vessel reaches py/R, so it passes HULLS_FULL — makeDaemonBehavior's
  // ONE cap-gated seedDaemonProtocol (onEa) then seeds this vessel's FULL enactable flow-set (all three)
  // plus the Ui/Persona/Circle seeds, from the single site, into the daemon wiki's shadow layer. This entry seeds nothing of its own.
  // One board reader serves the island, so its charter reading rests across every ask.
  let cabalBoard: ReturnType<typeof kahuCabalBoardReader> | undefined;
  const base = makeOperatorDaemonBehavior(manifest, {
    // The daemon wiki projects to `<root>/faces/<pet name>/wikis/daemon/` through the same projector a wiki island mounts: its working
    // layer's records reach disk, and the control document, which no recipe composes and no mirror names, never does; the
    // option also lights the daemon's projection cap.
    onBoot:         (ctx: IslandContext) => mountDiskProjection(manifest, ctx, { journal }),
    // EACH LIT FACE'S REALM names its daemon wiki: the call verb's address fold reads the pet names off the label shelf at each call.
    faceRealms:     houseFaceRealms,
    realmLabels:    houseRealmLabels,
    ...(pluginsOnVessel ? { recipePlugins: pluginsOnVessel } : {}),
    ...(dyadOnVessel ? { dyadReading: dyadOnVessel } : {}),
    // Each slot document this island opens gets named to the vessel ahead of its first byte.
    ...(vesselPort ? { slotNotices: vesselPort } : {}),
    // THE KAHU PREDICATE'S BOARD: this vessel's charter and the admission acts its carriage board carries, read at
    // ACCESS through the island's own repo. Every write door into house canon asks it (kahu-canon-reach).
    kahuCabal:      (ctx: IslandContext) => cabalBoard ??= kahuCabalBoardReader(ctx.repo, larSealHome(), manifest.daemonAuth?.placeVerifyingKey),
    hivePort: (manifest as typeof manifest & { hivePort: MessagePort }).hivePort,
    // A person's answers at this island's disk shore: the same door a wiki island stands (`claimShoreVerb`),
    // answered from the projector this island mounts. `lares shore` reaches it by this verb, beside the
    // `wiki-act` line into the active wiki's island (`shore-core.ts`).
    // An act naming the worn face answers here, and one naming a lit hat answers in that hat's own island.
    shore:          async (args, asker) => answerWornShore({ own: mountedDiskProjector(), worn: manifest.daemonAuth?.handleIndex ?? null }, args, asker),
    shoreList:      shoreListAnswer,
    events:         async (args, signal) => {
      const { kind, cursor, wait } = journalAsk(args);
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
