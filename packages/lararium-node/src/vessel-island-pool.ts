/**
 * VesselIslandPool — node host construction over the shared VesselIslandPoolCore.
 *
 * The pool logic (residency wela/anu + pin, LRU, placeWikiVerb, diskMirror,
 * handshakes) lives once in @lararium/mesh `VesselIslandPoolCore`. This file
 * supplies only the node platform host: worker_threads worker spawn and a
 * worker_threads MessageChannel. No island it spawns keeps a store: the vessel's
 * Repo rests every document once, and each island relays through it. The TW5Engine
 * lives inside the Worker thread; the vessel holds no engine reference
 * (no-VM-on-main-thread).
 *
 * Meme: lar:///ha.ka.ba/lararium/node/vessel-island-pool
 */

import type { VesselDocBooks } from "@lararium/mesh/wiki-island-reach";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import { houseCanonIsHousehold, houseCanonSlugsSeated } from "@lararium/mesh/kahu-canon-reach";
import { type Repo } from "@lararium/mesh/automerge";
import type { IslandDocs } from "@lararium/mesh/island-repo-door";
import { answerWikiIslandAsks } from "@lararium/mesh/repo-wear";
import { type IslandMsg_Event } from "@lararium/mesh/island-protocol";
import { type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { type PortHolderMsg } from "@lararium/mesh/record-port";
import { type CapabilityRecord } from "@lararium/mesh/capability-record";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { floorShadowFileStore } from "./floor-shadow-file.js";
import type { PortPolicy } from "@lararium/mesh/port-lease";
import { nodeNewDocsChannel, nodeSpawnSessionWorker, nodeSpawnWikiWorker } from "./worker-handle.js";
import { readCasBlobFromFs, type IslandCasData } from "./node-cas.js";
import { breathDirFromEnv } from "./island-breath.js";

/**
 * The vessel's content store, as a session island's scoped view reads it: the vessel's one runtime `cid/` dir
 * (`cidDir`, handed at construction), then the vessel's `cas` capability, read off the record at ask time (absent, or
 * faulting, reads a miss; the corpus store rides inside that capability as its second tier). A session island holds no
 * store of its own, so every content read it makes arrives here, after its view has passed the address. No env read.
 */
export function nodeContentReader(cidDir: string | null, caps: CapabilityRecord): (cid: string) => Promise<Uint8Array | null> {
  return async (cid) =>
    (cidDir ? readCasBlobFromFs(cid, cidDir) : null)
      ?? (caps.cas ? caps.cas(cid).catch(() => null) : null);
}

/** Node's default live-wiki activation cap — the vessel advertises this as the
 *  `wiki` typeCap on the ONE residency collector (the collector, not the pool, now
 *  bounds live wikis). A resource-rich vessel; the browser advertises a smaller grant. Twelve holds room above the ten
 *  wikis the default hold budget holds: ten held grains, the surface wiki and the daemon's own slot. Each live wiki is one
 *  worker island with its own TiddlyWiki engine, so a full hold list costs several such engines of resident memory. */
export const NODE_WIKI_ACTIVATION_CAP = 12;
const DEFAULT_WORKER_URL = new URL("./node-wiki-island.js", import.meta.url);

export interface VesselIslandPoolOptions {
  /**
   * THE CAPABILITY RECORD the vessel hands every island this pool spawns. A wiki island reaches its `cas` alone (its
   * receipt, custody and dyad asks refuse by name); a session island reaches none. The members read at ask time.
   */
  caps: CapabilityRecord;
  /** Compiled island entry script. Defaults to node-wiki-island.js alongside this module. */
  workerScriptUrl?: URL;
  /** Called when an island outside any session emits a verse-event reaction; a session island's traffic reaches its own surface door instead. */
  onWorkerEvent?: (wikiId: string, msg: IslandMsg_Event) => void;
  /** Called when the island's ea declaration lands — the mailbox drain rides the breath. */
  onEa?: (wikiId: string) => void;
  /** Called when an island faulted before its ea: the wiki and the fault's words, on the road `onEa` takes. */
  onIslandFault?: (wikiId: string, error: string) => void;
  /** The vessel's Repo: each island's port reaches the documents beneath it. */
  mainRepo?: Repo;
  /** The documents as the face behind one wiki's island reads them; unsaid, every island reads the main Repo's. */
  docsOf?: (wikiId: string) => IslandDocs | Promise<IslandDocs>;
  /** What this vessel knows of a document, for each wiki island's reach (`wiki-island-reach`). */
  docBooks?: VesselDocBooks;
  portPolicy?: PortPolicy;
  onPortMessage?: (binding: string, islandKey: string, msg: PortHolderMsg) => void;
  onPortDrop?: (islandKey: string, type: string, reason: "no-port-lease") => void;
  /** The vessel's store dir: the floor shadow tally rests beside it. No island this pool spawns keeps a store there. */
  storageRoot?: string;
  /** The vessel's ONE runtime `cid/` dir, handed at construction: the pool's content reader and every island it spawns read it. */
  cidDir?: string;
  /** The CORPUS CAS dir the vessel resolved at construction, handed to each WIKI island it spawns (the islands read no env; a session island gets no dir, it reads through its view). */
  corpusCasDir?: string | null;
  /** R3/M6 — resolve a mount's OWN recipe into its final pluginCids (the boot-set floor UNION its
   *  verified offering selection). REQUIRED — no flat vessel-wide `pluginCids` floor stands (every island
   *  getting the SAME list); `open-node-vessel.ts` always supplies
   *  `islandPluginReader` (`island-plugins`) at both its call sites, and
   *  `VesselIslandPoolCore`'s own constructor refuses to build a pool with no resolver at all
   *  (`VesselIslandPoolCoreOptions.resolvePluginCids`, M6). See that module's docblock. */
  resolvePluginCids: (recipe: WikiRecipe, island: string) => Promise<
    | { readonly ok: true; readonly pluginCids: readonly string[]; readonly aside?: readonly string[] }
    | { readonly ok: false; readonly error: string }
  >;
  /** The floor each mount stands on: the recipe's Nexus's accept (`@lararium/mesh` `vesselFloorCid`); null mounts genesis. */
  floorCid?: (recipe: WikiRecipe) => string | null | Promise<string | null>;
  /** The founding record (the genesis island document): each wiki mount shadow-reads its floor beside it (`floor-shadow`). */
  foundingRecord?: () => LarDoc | null | undefined;
  /** The blob tiddlers the image's genesis seed ships: the shadow read checks a floor's plugins against these (`floor-shadow`). */
  imageSeedBlobs?: () => LarDoc["blobs"] | null | undefined;
  /** Held disk-write capability: canon bag → mirror configs this pool MAY project. */
  diskMirrorGrant?: readonly { bagId: string; mirrorRoot: string; scope: string; perWikiSlug?: boolean; selfCanon?: boolean }[];
  /** This hearth's short name under the worn face, read at each mount (`VesselIslandPoolCoreOptions.hearth`). */
  hearth?: () => string | null;
  /** Mount failures tolerated per wiki in a tiddler before the cap trips. */
  maxMountFailures?: number;
}

/** Node island pool: VesselIslandPoolCore configured with a worker_threads host. */
export class VesselIslandPool extends VesselIslandPoolCore {
  constructor(options: VesselIslandPoolOptions) {
    const workerUrl   = options.workerScriptUrl ?? DEFAULT_WORKER_URL;
    const storageRoot = options.storageRoot ?? null;
    const casData: IslandCasData = { cidDir: options.cidDir ?? null, corpusCasDir: options.corpusCasDir ?? null, houseCanon: houseCanonSlugsSeated(), household: houseCanonIsHousehold(), breathDir: breathDirFromEnv() };
    super({
      host: {
        spawnWorker: (spawn) => {
          const handle = spawn?.session ? nodeSpawnSessionWorker(workerUrl, options.caps) : nodeSpawnWikiWorker(workerUrl, options.caps, casData, spawn?.name);
          const detach = answerWikiIslandAsks(handle, spawn?.session ? null : options.mainRepo ?? null);
          return { ...handle, terminate: () => { detach(); handle.terminate(); } };
        },
        newDocsChannel: nodeNewDocsChannel,
      },
      mainRepo: options.mainRepo ?? null,
      ...(options.docBooks ? { docBooks: options.docBooks } : {}),
      ...(options.docsOf ? { docsOf: options.docsOf } : {}),
      readContent: nodeContentReader(options.cidDir ?? null, options.caps),
      diskMirrorGrant: options.diskMirrorGrant ?? [],
      ...(options.hearth ? { hearth: options.hearth } : {}),
      resolvePluginCids: options.resolvePluginCids,
      ...(options.floorCid ? { floorCid: options.floorCid } : {}),
      // The shadow tally rests beside the vessel store, where `lares vessel read` prints it.
      ...(options.foundingRecord ? { foundingRecord: options.foundingRecord } : {}),
      ...(options.imageSeedBlobs ? { imageSeedBlobs: options.imageSeedBlobs } : {}),
      ...(storageRoot ? { floorShadow: floorShadowFileStore(storageRoot) } : {}),
      ...(options.onWorkerEvent ? { onWorkerEvent: options.onWorkerEvent } : {}),
      ...(options.portPolicy ? { portPolicy: options.portPolicy } : {}),
      ...(options.onPortMessage ? { onPortMessage: options.onPortMessage } : {}),
      ...(options.onPortDrop ? { onPortDrop: options.onPortDrop } : {}),
      ...(options.onEa ? { onEa: options.onEa } : {}),
      ...(options.onIslandFault ? { onIslandFault: options.onIslandFault } : {}),
      ...(options.maxMountFailures     !== undefined ? { maxMountFailures:     options.maxMountFailures }     : {}),
    });
  }
}

