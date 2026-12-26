/**
 * openBrowserDaemonVm — browser host wrapper over the shared daemon-VM core.
 *
 * The lifecycle lives in @lararium/tw5 `openDaemonVmCore` — ONE core both
 * vessels compose. This file supplies the browser platform pieces:
 *   - spawnWorker  : Web Worker (type: module) (.addEventListener / .postMessage)
 *   - newDocsChannel: global MessageChannel
 *   - daemonHandle  : find-or-create strategy
 *
 * The browser vessel does not yet wire the node-ahead capability proxies
 * (authShore, resolveBinding); when it needs them they compose the same way —
 * a second listener on the core's exposed worker handle.
 *
 * Boot ordering: workerEa resolves only after the daemon island sends "ea".
 * openBrowserVessel awaits it before emitting "live".
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/open-browser-daemon-vm
 */

import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { daemonFaceCanonBag, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { vesselStandingOf, type VesselDoor } from "@lararium/mesh/answer-home";
import { type Repo, type AutomergeUrl } from "@lararium/mesh/automerge";
import { type IslandMsg_Manifest, type IslandGrants } from "@lararium/mesh/island-protocol";
import { type VesselWorkerHandle } from "@lararium/mesh/vessel-host";
import { type CapabilityRecord, answerIslandAsks } from "@lararium/mesh/capability-record";
import { hearSlotNotices, type SlotNoticeMark } from "@lararium/mesh/slot-notice";
import {
  openDaemonVmCore,
  VerbTable,
  type DaemonVmHost,
  type DaemonVmCore, type DaemonVmCoreOptions,
} from "@lararium/tw5";
import { browserNewDocsChannel, browserSpawnWorker } from "./worker-handle.js";

export interface BrowserDaemonVmOptions {
  repo:             Repo;
  /** The custody door this composition reads the vessel's standing through (`vesselStandingOf`). Absent: nothing rests
   *  behind a key, and the composition stands open. */
  vesselDoor?:       VesselDoor;
  daemonUrl:         string;
  /** The persona plane's doc URL (the PersonaGroup veiled identity) — resolved alongside the daemon doc. */
  /** ABSENT on a place that never grew a face. */
  personaUrl?:       string;
  /** The mounted plane's bag id, resolved once at the boot path — carried, never re-derived here. */
  personaBagId?:     string;
  /** SHA-256 hex of TW5 core blob. null = pre-CAS path. */
  coreHash:         string | null;
  /** CIDs of the engine's plugin-tiddler blobs — the worker pulls them by CID from OPFS. */
  pluginCids?:      readonly string[];
  /** Canonical one-recipe model for the daemon island. */
  recipe:           WikiRecipe;
  faceRelation?:    string | null;
  /** Typed structural capabilities (engine doc, daemon bag, the lararium bag, catalog registry access). */
  grants:           IslandGrants;
  /**
   * Operator authn/z material delivered to the daemon island for in-worker
   * keyhive boot (Stage 1) — seed + sentinel hexes + bags to register.
   */
  daemonAuth?:       IslandMsg_Manifest["daemonAuth"];
  /** The floor the daemon recipe's accept names at the home charter (`vesselFloorCid`, read by the host); absent or null, genesis mounts. */
  floorCid?:        string | null;
  /** URL of the compiled browser daemon island Worker script. */
  /** This page's road to the daemon's own wiki (`DaemonVmCoreOptions.ports`). */
  ports?:           DaemonVmCoreOptions["ports"];
  workerScriptUrl:  URL;
  /** The island's end of its hive's port (`DaemonVmCoreOptions.hivePort`). */
  hivePort?:        DaemonVmCoreOptions["hivePort"];
  /** The spawn seam. ABSENT → a dedicated module Worker at `workerScriptUrl`. PRESENT → the handle it returns (a witness's fake). */
  spawnWorker?:     (url: URL) => VesselWorkerHandle;
  /** THE CAPABILITY RECORD this vessel hands its daemon island (`browser-island-caps.ts`): the vessel worker answers the
   *  island's `cas:want`, `dyad:ask` and `session:sign` through it, read at ask time. */
  caps:             CapabilityRecord;
  /** The vessel files each slot document the island names (`slot-notice`). */
  onSlot?:          (bagId: string, documentId: string, mark: SlotNoticeMark) => void;
}

export { VerbTable };
export type { VerbTable as BrowserVerbTable };
export type { VerbReactor } from "@lararium/tw5";

export interface BrowserVerbPlacementRequest {
  verb:         string;
  args:         Record<string, unknown>;
  requestedBy?: string;
  requestId?:   string;
  fromUri?:     string;
  listenable?:  string;
}

/**
 * A spawned daemon island asks through the record (`answerIslandAsks`), and its answers, the document store's door
 * among them, leave with the island. A browser Worker gives no exit event, so the island's leaving reads off every event
 * it does give, the way the daemon VM core ends its own asks: its `fault` frame, its error (a crash), its exit (the
 * handle's own terminate). Each detaches the door's cell, so every seal or open still waiting refuses by name at once,
 * and a later one refuses at once (no island answers the door).
 */
export function islandAskingThroughRecord(handle: VesselWorkerHandle, caps: CapabilityRecord): VesselWorkerHandle {
  const stop = answerIslandAsks(handle, caps);
  let ended = false;
  const offs: Array<() => void> = [];
  const end = (): void => {
    if (ended) return;
    ended = true;
    for (const off of offs.splice(0)) off();
    stop();
  };
  offs.push(handle.onError(() => end()));
  if (handle.onExit) offs.push(handle.onExit(() => end()));
  offs.push(handle.listen((raw) => { if ((raw as { type?: unknown } | null)?.type === "fault") end(); }));
  return { ...handle, terminate: () => { end(); handle.terminate(); } };
}

export async function openBrowserDaemonVm(
  opts: BrowserDaemonVmOptions,
): Promise<DaemonVmCore> {
  const { repo, daemonUrl, personaUrl, personaBagId, coreHash, pluginCids, recipe, grants, daemonAuth, workerScriptUrl, spawnWorker, caps } = opts;
  const canonBag = opts.faceRelation && grants.canonUrl ? daemonFaceCanonBag(opts.faceRelation) : undefined;
  const daemonRecipe: WikiRecipe = { ...recipe, ...(canonBag ? { canonBag } : {}) };

  // ── Daemon doc handle (browser strategy: find-or-create) ────────────────────
  const daemonHandle = await (async () => {
    try {
      // automerge-repo 2.6: find() rejects on unavailable → caught below.
      return await repo.find<LarDoc>(daemonUrl as AutomergeUrl);
    } catch {
      return repo.create<LarDoc>(emptyLarDoc());
    }
  })();
  // ── The vessel's standing (`answer-home`): open, locked or faceless, read once for this composition ──
  const standing = await vesselStandingOf(opts.vesselDoor ?? null);
  // ── Persona doc handle (same find-or-create) — the one VM tends both bags ────
  const personaHandle = await (async () => {
    try {
      return personaUrl ? await repo.find<LarDoc>(personaUrl as AutomergeUrl) : undefined;
    } catch {
      return repo.create<LarDoc>(emptyLarDoc());
    }
  })();

  const host: DaemonVmHost = {
    newDocsChannel: browserNewDocsChannel,
    // Each island this VM spawns asks through the record, and its answers leave with the worker.
    spawnWorker:    (url) => {
      const handle = islandAskingThroughRecord(spawnWorker ? spawnWorker(url) : browserSpawnWorker(url, "daemon"), caps);
      if (opts.onSlot) hearSlotNotices(handle, opts.onSlot);
      return handle;
    },
    awaitReady:     true,
  };

  // The wrapper IS the shore — host pieces + find-or-create daemonHandle; the lifecycle and the
  // whole result surface (DaemonVmCore) live once in the core. Return it directly, no re-spread.
  return openDaemonVmCore(host, {
    repo, daemonHandle, standing, recipe: daemonRecipe, grants, coreHash,
    ...(personaHandle ? { personaHandle } : {}),
    ...(personaBagId  ? { personaBagId }  : {}),
    ...(pluginCids?.length ? { pluginCids } : {}),
    ...(daemonAuth ? { daemonAuth } : {}),
    // THE PLACE'S FLOOR ACCEPT for the daemon recipe (one shape with the node host): the host reads it before the open; none
    // names genesis, and the island reads its genesis seed's floor.
    ...(opts.floorCid ? { floorCid: opts.floorCid } : {}),
    ...(opts.ports ? { ports: opts.ports } : {}),
    ...(opts.hivePort ? { hivePort: opts.hivePort } : {}),
    workerScriptUrl,
  });
}
