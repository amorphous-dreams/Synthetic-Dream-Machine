/**
 * browser-sovereign-island-model — browser host shore for the sovereign kernel.
 *
 * The lifecycle itself lives in @lararium/tw5 `runSovereignKernel` — ONE flow
 * both vessels compose. This file supplies only the browser platform pieces:
 *   - transport : Web Worker self (self.postMessage / self.addEventListener)
 *   - storage   : none: no island owns a document, so every island relays in
 *                 memory through the vessel's Repo (custody follows the keys)
 *   - ready     : self.postMessage(mkReady()) — IoC handshake; the WASM
 *                 top-level await in this ES-module Worker completes before the
 *                 kernel fires it, so the vessel may send a manifest only after.
 *
 * Divergence is COMPOSITION (which pieces the shore resolves), not an OO
 * platform interface. See feedback_isomorphism_by_composition.
 *
 * ## VM Pool alignment
 *
 *   Browser vessel: Daemon island (sovereign island) + Pinned (primary wiki)
 *                   + N hot islands (session wikis, LRU-evicted to cold)
 *   Every hot island runs via runBrowserSovereignWorker(behavior).
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-sovereign-island-model
 */

import {
  runSovereignKernel,
  type IslandHostShore,
} from "@lararium/tw5";
import { mkReady } from "@lararium/mesh/island-protocol";
import type { IslandMsg_Manifest, IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import type { IslandBehavior } from "@lararium/tw5";
import { gatherCasToOpfs, lackedInOpfs, landCasBlobInOpfs, readCasBlobFromOpfs } from "./browser-genesis.js";
import { hearCasArrivals } from "./browser-cas-arrivals.js";
import { browserCidShore, workerHouseOrigin } from "./browser-cid-shore.js";

export interface BrowserIslandScope {
  post(msg: IslandToVesselMsg): void;
  listen(cb: (msg: unknown) => void): void;
  ready(): void;
  onStop?(cb: () => void): void;
  /** This body reads the origin's content store itself, under a view as well (`IslandHostShore.readsContent`). */
  readonly readsContent?: boolean;
  /** The one hand over this wiki, where several bodies of one browser run it (`IslandHostShore.soleHand`). */
  readonly soleHand?: IslandHostShore["soleHand"];
  /** The key of the face this body wears (`IslandHostShore.faceKey`). */
  readonly faceKey?: string;
  /** What this body adds beside the boot set (`IslandHostShore.ownPreloads`). */
  readonly ownPreloads?: readonly Record<string, unknown>[];
}

// ── runBrowserSovereignWorker — browser host shore over the shared kernel ────

export function runBrowserSovereignWorker(
  behaviorOrFactory: IslandBehavior | ((manifest: IslandMsg_Manifest) => IslandBehavior),
  scope?: BrowserIslandScope,
): void {
  const post = (msg: unknown): void => { if (scope) scope.post(msg as IslandToVesselMsg); else self.postMessage(msg); };
  // A body another realm of this origin rests reaches this island as `cas:arrived`, where a read here missed it.
  let tell: (msg: unknown) => void = () => {};
  const arrivals = hearCasArrivals(() => { tell({ type: "cas:arrived" }); });
  scope?.onStop?.(arrivals.stop);
  const host: IslandHostShore = {
    post:    (msg: IslandToVesselMsg) => post(msg),
    listen:  (onMessage) => {
      tell = onMessage;
      if (scope) scope.listen(onMessage); else self.addEventListener("message", (e: MessageEvent) => onMessage(e.data));
    },
    ...(scope?.readsContent ? { readsContent: true } : {}),
    ...(scope?.soleHand ? { soleHand: scope.soleHand } : {}),
    ...(scope?.faceKey ? { faceKey: scope.faceKey } : {}),
    ...(scope?.ownPreloads ? { ownPreloads: scope.ownPreloads } : {}),
    ready:   () => scope ? scope.ready() : self.postMessage(mkReady()),
    // The breath path: pull engine + plugin bytes by CID from the OPFS CAS the vessel populated on genesis-load, then from
    // the house that served the page (road step-5b §B), each house byte re-hashed: never CRDT-synced over the port.
    resolveByCid: arrivals.through(browserCidShore({ readLocal: readCasBlobFromOpfs, land: landCasBlobInOpfs, pack: { lacks: lackedInOpfs, bring: gatherCasToOpfs }, origin: workerHouseOrigin() })),
  };

  runSovereignKernel(host, behaviorOrFactory);
}
