/**
 * BrowserVesselIslandPool — browser host construction over VesselIslandPoolCore.
 *
 * The pool logic (residency, mount/unmount handshakes, placeWikiVerb, event
 * routing) lives once in @lararium/mesh `VesselIslandPoolCore`. This file
 * supplies only the browser platform host: Web Worker spawn, a global
 * MessageChannel, and the ES-module worker's "ready" (WASM-load) handshake.
 * Browser inherits the residency model by subtraction; `pinned` is honored the
 * moment a finite hotCap creates eviction pressure.
 *
 * No island the pool spawns keeps a store: the vessel's Repo rests every
 * document once, and each island relays through it. The daemon island's own
 * store rides its own explicit manifest capability.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-vessel-island-pool
 */

import type { VesselDocBooks } from "@lararium/mesh/wiki-island-reach";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import { type Repo } from "@lararium/mesh/automerge";
import type { IslandDocs } from "@lararium/mesh/island-repo-door";
import { answerWikiIslandAsks } from "@lararium/mesh/repo-wear";
import { type IslandMsg_Event } from "@lararium/mesh/island-protocol";
import { type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { type PortHolderMsg } from "@lararium/mesh/record-port";
import { type LarDoc } from "@lararium/mesh/base-doc";
import type { PortPolicy } from "@lararium/mesh/port-lease";
import { browserNewDocsChannel, browserSpawnWorker } from "./worker-handle.js";
import { refuseBrowserDyadAsks } from "./browser-dyad-refusal.js";
import { readCasBlobFromOpfs } from "./browser-genesis.js";

/** A page life signal the page feeds the vessel: the page went hidden, or the page is leaving. */
export type PageLife = "hidden" | "visible" | "pagehide";

/**
 * The page's life signals as the vessel reads them: the page subscribes the listener to its own events and returns the
 * unsubscribe. A vessel thread reads no page object; the page feeds each signal over the vessel port as `page:life`.
 */
export type PageLifeFeed = (listener: (life: PageLife) => void) => () => void;

export interface BrowserVesselIslandPoolOptions {
  /**
   * URL of the compiled browser-wiki-worker entry script. Optional at
   * construction; required before mountWiki (a placeholder pool may stand ahead of the
   * genesis island that supplies TW5 core bytes).
   */
  workerScriptUrl?: URL;
  /** Vessel Automerge Repo — each island's mainPort reaches the documents beneath it. */
  mainRepo?: Repo;
  /** The documents as the face behind one wiki's island reads them; unsaid, every island reads the main Repo's. */
  docsOf?: (wikiId: string) => IslandDocs | Promise<IslandDocs>;
  portPolicy?: PortPolicy;
  onPortMessage?: (binding: string, islandKey: string, msg: PortHolderMsg) => void;
  onPortDrop?: (islandKey: string, type: string, reason: "no-port-lease") => void;
  /** What this vessel knows of a document, for each wiki island's reach (`wiki-island-reach`). */
  docBooks?: VesselDocBooks;
  /** This device's short name, which a kept copy's badge shows beside it. */
  hearth?: () => string | null;
  /** Called when an island outside any session emits a verse-event reaction; a session island's traffic reaches its own surface door instead. */
  onWorkerEvent?: (id: string, msg: IslandMsg_Event) => void;
  /** Called when a session's own island emits one (a page's press): the surface names the session that holds it. */
  onSurfaceEvent?: (surface: { readonly sessionId: string }, msg: IslandMsg_Event) => void;
  /** Called when an island faulted before its ea: the wiki and the fault's words, on the road the ready word takes. */
  onIslandFault?: (id: string, error: string) => void;
  /** An island breathed: its wiki runs now. */
  onEa?: (id: string) => void;
  /** R4 — resolve ONE mount's own `recipe` into the CIDs its manifest should carry (the fixed
   *  boot-set floor UNION its verified, byte-checked offering selection). REQUIRED: no flat
   *  vessel-wide `pluginCids` floor stands — `VesselIslandPoolCore` itself refuses to
   *  construct without this, so the browser can supply no blanket list even by omission. See
   *  `@lararium/mesh` `island-plugins`. */
  resolvePluginCids: (recipe: WikiRecipe, island: string) => Promise<
    | { readonly ok: true; readonly pluginCids: readonly string[]; readonly aside?: readonly string[] }
    | { readonly ok: false; readonly error: string }
  >;
  /** The floor each mount stands on: the recipe's Nexus's accept (`@lararium/mesh` `vesselFloorCid`); null mounts genesis. */
  floorCid?: (recipe: WikiRecipe) => string | null | Promise<string | null>;
  /** The founding record (the genesis island document): each wiki mount shadow-reads its floor beside it (`floor-shadow`).
   *  The browser keeps the tally for this pool's life alone; it prints each reading and the count to the vessel log. */
  foundingRecord?: () => LarDoc | null | undefined;
}

/** Browser island pool: VesselIslandPoolCore configured with a Web Worker host. */
export class BrowserVesselIslandPool extends VesselIslandPoolCore {
  constructor(opts: BrowserVesselIslandPoolOptions) {
    const workerUrl = opts.workerScriptUrl ?? null;
    super({
      resolvePluginCids: opts.resolvePluginCids,
      ...(opts.floorCid ? { floorCid: opts.floorCid } : {}),
      ...(opts.foundingRecord ? { foundingRecord: opts.foundingRecord } : {}),
      host: {
        spawnWorker: (spawn) => {
          if (!workerUrl) {
            throw new Error(
              "[browser-vessel-island-pool] cannot mountWiki — no workerScriptUrl set. " +
              "Pass workerScriptUrl when constructing the pool (requires genesis island for TW5 core bytes).",
            );
          }
          // A wiki island reaches no dyad capability: its ask draws `aside` and one named warning.
          const handle = browserSpawnWorker(workerUrl, spawn?.name);
          refuseBrowserDyadAsks(handle);
          const detach = answerWikiIslandAsks(handle, spawn?.session ? null : opts.mainRepo ?? null);
          // The browser vessel's lift stands its main Repo beside the pool, and that Repo is the browser's receipt
          // capability: a wiki island's receipt ask draws the pool's answer (the one answerer) exactly where the pool holds
          // one, since the page carries no record a worker could refuse from. A pool built with no Repo grants none.
          return { ...handle, terminate: () => { detach(); handle.terminate(); }, grants: () => ({ receipt: opts.mainRepo != null }) };
        },
        newDocsChannel: browserNewDocsChannel,
        awaitReady: true,
      },
      mainRepo: opts.mainRepo ?? null,
      ...(opts.docBooks ? { docBooks: opts.docBooks } : {}),
      ...(opts.docsOf ? { docsOf: opts.docsOf } : {}),
      // The vessel's content store, as a session island's scoped view reads it: the origin's OPFS plane.
      readContent: (cid) => readCasBlobFromOpfs(cid),
      ...(opts.onWorkerEvent ? { onWorkerEvent: opts.onWorkerEvent } : {}),
      ...(opts.onSurfaceEvent ? { onSurfaceEvent: opts.onSurfaceEvent } : {}),
      ...(opts.onIslandFault ? { onIslandFault: opts.onIslandFault } : {}),
      ...(opts.onEa ? { onEa: opts.onEa } : {}),
      ...(opts.portPolicy ? { portPolicy: opts.portPolicy } : {}),
      ...(opts.onPortMessage ? { onPortMessage: opts.onPortMessage } : {}),
      ...(opts.onPortDrop ? { onPortDrop: opts.onPortDrop } : {}),
      ...(opts.hearth ? { hearth: opts.hearth } : {}),
    });
  }
}
