/**
 * browser-wiki-worker — browser Web Worker entry point for wiki authorities.
 *
 * Composition only: the browser sovereign kernel + the shared, isomorphic
 * makeWikiBehavior (@lararium/tw5) — the SAME behavior the node wiki island runs
 * (ACTION verb registry + wiki:place-verb dispatch). The browser supplies no
 * onBoot capability; disk projection is a node-held capability (fs), absent here
 * by composition, not by a fork. The browser inherits the full dispatch path.
 *
 * DOM types do not appear in this file (BA-1). `self` is the sole platform surface.
 *
 * (Filename kept as browser-wiki-worker for the web surface's external spawn URL; the
 * browser-wiki-island suffix-rename awaits web-side coordination.)
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-wiki-worker
 */

import { runBrowserSovereignWorker } from "./browser-sovereign-island-model.js";
import { makeWikiBehavior, browserWikiIslandOnBoot, hasWikiSensorium } from "@lararium/tw5";

// onBoot = the coherence projection alone (`browserWikiIslandOnBoot`): it reads the wiki's OWN consistency radius and emits
// `coherence:frame`. The island renders no page: the page boots its own engine over a real document, and a worker's fake
// document carries no DOM for page-chrome widgets.
// caps = the wiki-sensorium perceiver cap — the wiki island answers the daemon's supervision reads
// (sensorium:cohere/recall signals in, SENSORIUM_FRAME events back) over its OWN composite.
runBrowserSovereignWorker(makeWikiBehavior({
  onBoot: browserWikiIslandOnBoot,
  caps: [hasWikiSensorium()],
}), undefined, { caps: { receipt: true } });
