/**
 * openDaemonVm — node host wrapper over the shared daemon-VM core.
 *
 * The lifecycle lives in @lararium/tw5 `openDaemonVmCore` — ONE core both
 * vessels compose. This file supplies the node platform pieces:
 *   - spawnWorker  : worker_threads Worker (.on / .postMessage)
 *   - newDocsChannel: worker_threads MessageChannel
 *   - daemonHandle  : waitHandle (merge-on-late-arrival strategy)
 *   - recipe       : built here from libraryBags; storage = nodefs dir
 *
 * Node-ahead capability proxies (authShore verify-proxy, resolveBinding) compose
 * on top via a second listener on the core's exposed worker handle — they are
 * node-only surface the browser has not built yet, not duplication.
 *
 * Boot ordering: `workerEa` resolves only after the daemon island sends `ea`.
 * `openNodeVessel` awaits it before emitting `"live"`.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/open-daemon-vm
 */

import { hearSlotNotices, type SlotNoticeMark } from "@lararium/mesh/slot-notice";
import { daemonDiskMirrors } from "./bag-paths.js";
import { loadLaresConfig, tempProjectionConsented } from "./lares-config.js";
import { parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { type Repo, type AutomergeUrl, type DocHandle } from "@lararium/mesh/automerge";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type WikiRecipe, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type IslandMsg_Manifest, type IslandGrants } from "@lararium/mesh/island-protocol";
import {
  openDaemonVmCore,
  type DaemonVmHost,
  type DaemonVmCore,
  type DaemonVmCoreOptions,
} from "@lararium/tw5";
import { isStillJoining, resolveBootDoc } from "./repo-helpers.js";
import { nodeNewDocsChannel, nodeSpawnDaemonWorker } from "./worker-handle.js";
import type { IslandCasData } from "./node-cas.js";
import { PLANE_LABELS } from "@lararium/mesh/plane-labels";
import { vesselStandingOf, type VesselDoor } from "@lararium/mesh/answer-home";
import type { IslandDocs } from "@lararium/mesh/island-repo-door";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { type CapabilityRecord } from "@lararium/mesh/capability-record";

const DEFAULT_ADMIN_WORKER_URL = new URL("./node-daemon-island.js", import.meta.url);

export interface DaemonVmOptions {
  /** The custody door this composition reads the vessel's standing through (`vesselStandingOf`). Absent: nothing rests
   *  behind a key, and the composition stands open. */
  vesselDoor?: VesselDoor;
  repo:              Repo;
  /** The documents as the seated face reads them (`DaemonVmCoreOptions.docs`). */
  docs?:             IslandDocs;
  /** The vessel's answer store, held across every re-open (`DaemonVmCoreOptions.answers`). */
  answers?:          CompositeStore;
  /** The PersonaGroup a session's ordinal maps to (`DaemonVmCoreOptions.wornGroupOf`). */
  wornGroupOf?:      (ordinal: number) => string | null;
  /** A manifest face the island's open refused, by its atom key and the island's reason (`DaemonVmCoreOptions.onFaceRefused`). */
  onFaceRefused?:    (atomKey: string, reason: string) => void;
  /** A manifest face stands lit in the island, by its atom key (`DaemonVmCoreOptions.onFaceLit`). */
  onFaceLit?:        (atomKey: string) => void;
  /**
   * THE CAPABILITY RECORD the vessel hands its daemon island at the spawn (`receipt`, `cas`, `dyad`).
   * The island reads each member from this record at ask time, so the vessel may stand a member after the spawn; a
   * member it never stands answers absent. One record per vessel: no process-global stands behind it.
   */
  caps:              CapabilityRecord;
  daemonUrl:          string;
  /** The persona plane's doc URL (the PersonaGroup veiled identity) — resolved alongside the daemon doc.
   *  ABSENT on a PLACE that never grew a face: there is no persona doc to resolve, and the VM
   *  stands without one rather than reaching for a document nobody founded. */
  personaUrl?:        string;
  /** The mounted plane's bag id, resolved once at the boot path — carried, never re-derived here.
   *  Absent with `personaUrl`; the two stand or fall together. */
  personaBagId?:      string;
  faceRelation?: string | null;
  /** THE FACE ROOT'S FOLDER the worn face's private mirrors rest under (`faces/<pet name>`, `faceSiteOf`); absent or null with a
   *  relation standing: the face makes no folder (no pet name, or one the segment rule refuses), so no private mirror stands. */
  faceSegment?: string | null;
  faceGroup?: string;
  /**
   * THE PERSONA PLANE ARRIVES LATE: this composition holds no vessel key, so the sealed dial that carries a joinee's
   * persona plane from its hearth cannot present, and the plane may stand on the hearth alone. The VM then asks for it
   * on the mesh-shared tideline at the vessel's own patience: a plane the store holds mounts at once, and one it does
   * not stands StillJoining (the VM stands without it) until the sovereign composition the unlock stands dials and
   * the plane arrives. Absent (the default), the plane reads hearth-private and its absence is fatal, as for a founder.
   */
  personaLate?:       boolean;
  /**
   * SHA-256 hex (the CID) of the TW5 core blob — the daemon island pulls the engine
   * bytes by this CID from the local CAS (the CID plane).
   */
  coreHash:          string | null;
  /** The engine's plugin-tiddler CIDs — the daemon island pulls them by CID from the local
   *  CAS (the breath path), never CRDT-syncing the bytes over the port. */
  pluginCids?:       readonly string[];
  /** The digests set aside for the daemon wiki: its boot holds them back. */
  aside?:            readonly string[];
  /** Typed structural capabilities: the lararium engine doc, daemon bag, the lararium bag,
   *  catalog registry access. Library bags resolve island-side from the catalog registry. */
  grants:            IslandGrants;
  /**
   * THE FLOOR KEY, READ WHERE THE VESSEL'S STANDING READS: asked once the standing read, so the island's floor gate and the
   * host's working layer read the key this composition reads (a custody that opened at the standing's read stands the
   * floor key too). Absent, `grants.floorKey` rides as handed.
   */
  floorKey?:         () => NonNullable<IslandGrants["floorKey"]>;
  /** The floor the daemon recipe's accept names at the home charter (`vesselFloorCid`), or null: genesis. */
  floorCid?:         string | null;
  /** Optional canon bag URIs for the daemon recipe. Empty by default. */
  libraryBags?:        readonly string[];
  /**
   * Operator authn/z material delivered to the daemon island so it boots keyhive
   * in-worker (Stage 1). Seed + sentinel hexes + the bags to register. The seed
   * crossing the worker boundary is the deliberate custody boundary.
   */
  daemonAuth?:        IslandMsg_Manifest["daemonAuth"];
  /** The vessel's storage root, granted to the daemon island as its rest (`IslandRestGrant`): its holder's `sealed/`, `cad/`
   *  and `cas/` stand beneath it. Absent: the island stands no holder rest. No document rests under it from the island. */
  storageDir?:       string;
  /** The CAS dirs the vessel resolved at construction, handed to the daemon island as its `workerData` (the island reads no env). */
  casData?:          IslandCasData;
  /** The house's projections root (`<root>/projections`): `faces/<pet name>/wikis/daemon/` receives the daemon wiki's working layer. */
  projectionRoot?:   string;
  /** The island's end of its hive's port (`DaemonVmCoreOptions.hivePort`). */
  hivePort?:          DaemonVmCoreOptions["hivePort"];
  /** The island named a slot's document, before that document's first byte (`slot-notice`). */
  onSlot?:            (bagId: string, documentId: string, mark: SlotNoticeMark) => void;
  /** Override the daemon island script URL (tests). */
  workerScriptUrl?:  URL;
}

/**
 * THE FACE'S FOLDER STANCE. `faceRelation` (F) reads from the face's VERIFIED founding record alone, and the vessel names the
 * daemon mount (`faceGroup`) only after that proof. So: no persona plane -> `no-face`; a plane with no proof yet (a locked key, a
 * joinee still syncing) -> `unproven`, mirroring no private layer until the unlocked composition proves it; a proven face
 * -> `worn`. A proven face carrying no F refuses by name: the founding act pins F, and no path derives it.
 */
export function faceRelationStance(input: { personaBagId?: string | null | undefined; faceGroup?: string | null | undefined; faceRelation?: string | null | undefined }): "no-face" | "unproven" | "worn" {
  if (input.faceGroup && !input.faceRelation) throw new Error("openDaemonVm: worn face requires faceRelation");
  if (input.faceRelation && input.faceGroup) return "worn";
  return input.personaBagId ? "unproven" : "no-face";
}

export async function openDaemonVm(opts: DaemonVmOptions): Promise<DaemonVmCore> {
  const { repo, caps, daemonUrl, personaUrl, personaBagId, faceRelation, faceSegment, faceGroup, personaLate = false, coreHash, pluginCids, aside, libraryBags, daemonAuth, storageDir, projectionRoot, workerScriptUrl, casData } = opts;

  // An explicitly supplied empty path names no rest: omit `storageDir` where the island stands no holder rest.
  if (storageDir !== undefined && storageDir.trim() === "") {
    throw new Error("openDaemonVm: storageDir must be omitted where the island stands no rest, not empty");
  }

  // ── Daemon doc handle (node strategy: merge-on-late-arrival) ────────────────
  const daemonHandle = await resolveBootDoc<LarDoc>(
    repo, daemonUrl as AutomergeUrl,
    // A caller reaching daemon-plane by url holds it from the bootstrap, so absence reads as a flush in
    // flight rather than as an absent doc, and earns the grace before it gets believed.
    { tideline: "hearth-private", label: PLANE_LABELS.daemon, settled: () => repo.flush() },
  );
  // ── The vessel's standing (`answer-home`): open, locked or faceless, read once for this composition ──
  const standing = await vesselStandingOf(opts.vesselDoor ?? null);
  // ONE READING: the floor's key reads after the vessel's standing read (a custody that opens there stands the key too).
  const grants: IslandGrants = opts.floorKey ? { ...opts.grants, floorKey: opts.floorKey() } : opts.grants;
  // ── Persona doc handle (same strategy) — the one VM tends both bags ──────────
  // A plane this replica already HOLDS (a joinee's admit landed it, or a sync delivered it) is read where it stands: the
  // library's boot query can answer `unavailable` for a document its own handle table already holds ready, and a held
  // plane never needs the hearth-private tideline to believe it.
  const heldPersona = personaUrl ? repo.handles[parseAutomergeUrl(personaUrl as AutomergeUrl).documentId] : undefined;
  const personaRead = personaUrl
    ? (heldPersona?.isReady() ? heldPersona as DocHandle<LarDoc> : personaLate
        ? await resolveBootDoc<LarDoc>(repo, personaUrl as AutomergeUrl, { tideline: "mesh-shared", label: PLANE_LABELS.persona, scale: "vessel" })
        : await resolveBootDoc<LarDoc>(repo, personaUrl as AutomergeUrl, { tideline: "hearth-private", label: PLANE_LABELS.persona }))
    : undefined;
  const personaHandle = personaRead && !isStillJoining(personaRead) ? personaRead : undefined;
  if (personaRead && isStillJoining(personaRead)) {
    console.log(`[daemon] ${PLANE_LABELS.persona} still joining — this composition holds no vessel key, so the plane stands on the hearth until the unlocked composition dials it`);
  }

  const stance = faceRelationStance({ personaBagId, faceGroup, faceRelation });
  if (projectionRoot && stance === "no-face") console.log("[faces] no face worn; no private mirrors");
  if (projectionRoot && stance === "worn" && !faceSegment) console.log("[faces] the worn face makes no folder under faces/ (no pet name, or one the segment rule refuses); no private mirrors until it names one");
  if (projectionRoot && stance === "unproven") console.log("[faces] the face's founding record stands unproven in this composition (the key rests locked or the face is still joining); no private mirrors until the unlocked composition proves it");

  // The daemon holds NO standing system-bag mount: it reaches a deep target bag
  // by ACCESS per residency action (ephemeral mount, released after — the
  // edit/action split, wiki-layer-ontology#write-law). The daemon's own composite
  // stays its recipe alone — it mounts no standing write facet.
  // The recipe designates the daemon wiki's temp layer for mirroring; the mirror stands only where the operator's consent
  // entry names the `daemon` slug (`projection.temp.daemon`).
  // THE DAEMON WIKI'S CANON FOLLOWS THE WORN FACE: `bags/daemon-<F>`, the document the face's catalog names (`grants.canonUrl`).
  // At the floor, or before the face proves, the daemon wiki reads no canon, and the daemon document keeps no canon role.
  const canonBag = faceRelation && grants.canonUrl ? daemonFaceCanonBag(faceRelation) : undefined;
  const recipe: WikiRecipe = {
    wikiSlug: "daemon",
    ...(canonBag ? { canonBag } : {}),
    ...(libraryBags?.length ? { libraryBags } : {}),
    mirrorBags: [wikiSlotUri("daemon", "temp")],
  };
  const daemonConfig = loadLaresConfig();
  const tempMirror = Boolean(recipe.mirrorBags?.includes(wikiSlotUri("daemon", "temp"))) && tempProjectionConsented(daemonConfig, "daemon");
  // THE ISLAND'S REST GRANT (custody follows the keys): the vessel's own storage root, where the holder's `sealed/`, `cad/` and
  // `cas/` have always stood, so an existing hearth's lockboxes and Keyhive chunks stay where they rest.
  const rest = storageDir ? { type: "nodefs" as const, dir: storageDir } : undefined;

  const host: DaemonVmHost = {
    newDocsChannel: nodeNewDocsChannel,
    spawnWorker:    (url) => {
      const handle = nodeSpawnDaemonWorker(url, caps, casData);
      if (opts.onSlot) hearSlotNotices(handle, opts.onSlot);
      return handle;
    },
  };

  // The wrapper IS the shore — host pieces + recipe/storage + merge-on-arrival daemonHandle;
  // the lifecycle and the whole result surface (DaemonVmCore) live once in the core.
  return openDaemonVmCore(host, {
    repo, daemonHandle, standing, recipe, grants, coreHash,
    ...(opts.hivePort ? { hivePort: opts.hivePort } : {}),
    ...(opts.docs ? { docs: opts.docs } : {}),
    ...(opts.answers ? { answers: opts.answers } : {}),
    ...(personaHandle ? { personaHandle } : {}),
    ...(personaBagId  ? { personaBagId }  : {}),
    ...(pluginCids?.length ? { pluginCids } : {}),
    ...(aside?.length ? { aside } : {}),
    ...(daemonAuth ? { daemonAuth } : {}),
    ...(rest ? { rest } : {}),
    // The daemon VM's mirrors, one list (`daemonDiskMirrors`): the worn face's root `<root>/faces/<pet name>/` (its daemon
    // working top under `wikis/daemon/`, its daemon canon under `bags/daemon/`); the
    // daemon document holds none. The pet name names the folder (it carries
    // across a re-found), the verified founding relation the bags; no daemon mount projects no private layer.
    ...(projectionRoot ? { diskMirrors: daemonDiskMirrors({ projectionRoot, face: faceRelation && faceSegment ? { relation: faceRelation, segment: faceSegment } : null, canon: canonBag !== undefined, temp: tempMirror }) } : {}),
    // THE PLACE'S FLOOR ACCEPT for the daemon recipe at the home charter, read by the host before the open (`vesselFloorCid`): the
    // daemon island mounts the accepted floor, so every face's meme reads over `bag=<house canon>` answer the released canon from
    // its next composition on. None names genesis, and the island reads its genesis seed's floor.
    ...(opts.floorCid ? { floorCid: opts.floorCid } : {}),
    workerScriptUrl: workerScriptUrl ?? DEFAULT_ADMIN_WORKER_URL,
    ...(opts.wornGroupOf ? { wornGroupOf: opts.wornGroupOf } : {}),
    ...(opts.onFaceRefused ? { onFaceRefused: opts.onFaceRefused } : {}),
    ...(opts.onFaceLit ? { onFaceLit: opts.onFaceLit } : {}),
  });
}
