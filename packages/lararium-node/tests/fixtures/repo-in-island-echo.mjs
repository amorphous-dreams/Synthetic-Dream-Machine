/**
 * repo-in-island-echo.mjs — Repo-in-island gate fixture.
 *
 * Proves the CRDT sync path without TW5:
 *   manifest (docsPort transferred) → wire island-side Repo → ea
 *   [doc arrives via CRDT sync]    → handle.on("change") → event(repo:change)
 *   teardown                       → teardown:ack
 *
 * Emits `event(repo:synced)` once the change listener stands — tests await
 * this before mutating the vessel doc.
 *
 * NOT production code — gate fixture only.
 */

import { parentPort } from "node:worker_threads";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";

let wikiUri = null;
let frameCount = 0;

parentPort.on("message", (msg) => {
  if (typeof msg !== "object" || msg === null) return;

  if (msg.type === "manifest") {
    wikiUri = msg.wikiUri;
    const docsPort = msg.docsPort;

    if (docsPort) {
      const repo = makeIslandRepo({ docsPort });

      // The island's own wiki bag (grants.wikiUrl) names the document; an open answers a handle that already holds it.
      void repo.find(msg.grants.wikiUrl).then((handle) => {
        const count = () => Object.keys(handle.doc()?.tiddlers ?? {}).length;
        const say = (listenable, payload) => parentPort.postMessage({ type: "event", wikiUri, listenable, payload });
        handle.on("change", () => say("repo:change", { frameCount: ++frameCount, tiddlerCount: count() }));
        say("repo:synced", { tiddlerCount: count() });
      });
    }

    parentPort.postMessage({ type: "ea", wikiUri });
    return;
  }

  if (msg.type === "teardown" || msg.type === "hooanu") {
    parentPort.postMessage({ type: "teardown:ack" });
    wikiUri = null;
    return;
  }
});
