/**
 * browser-verb-breathing.test.ts — the noi browser transport.
 *
 * "A system is what it does." Browser parallel to node/m3-breathing.test.ts, but
 * scoped to the platform-honest part the browser uniquely owns: the worker↔pool
 * transport of a verb event.
 *
 *   wiki doc tiddler { verb:"MOVE", listenable:"InteractedWithEvent" }
 *     → CRDT-synced into a real Chromium Web Worker island (browser-verb-island.mjs)
 *     → island emits IslandMsg_Event{ verb, listenable, fromUri }   (stands in for
 *        the reaction-router step — that LOGIC is covered e2e by node m3-breathing)
 *     → BrowserVesselIslandPool.onWorkerEvent receives it at the vessel boundary
 *
 * The test uses the lightweight hand-written-worker fixture pattern (sibling of
 * browser-repo-in-island-echo.mjs). No build step, no checked-in bundle.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-verb-breathing
 */

import { describe, test, expect } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, mutableLarRecord } from "@lararium/mesh/base-doc";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { IslandMsg_Event } from "@lararium/mesh/island-protocol";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import {
  findVerbBreathingEvent,
  assertVerbBreathingEvent,
  dispatchTiddlerFields,
  type VerbBreathingContract,
} from "@lararium/mesh/conformance-verb-breathing";
import { BrowserVesselIslandPool }   from "../src/browser-vessel-island-pool.js";

const OPEN_BOOKS = { bagOf: () => null, vesselOnly: () => false };
const FIXTURE_WORKER_URL = new URL("./fixtures/browser-verb-island.mjs", import.meta.url);

const WIKI_ID    = "lar:///ha.ka.ba/bags/test/browser-verb-breathing";
const BUTTON_URI = "lar:///test/instances/move-button-1";

// The shared verb→event contract — the SAME battery the node real-TW5 island runs.
const CONTRACT = {
  wikiUri:    WIKI_ID,
  buttonUri:  BUTTON_URI,
  verb:       "MOVE",
  listenable: "InteractedWithEvent",
  // Same #48 args-payload exercise as the node platform — the `arg-target` field the
  // island lifts into the flat-wire `verb-args` JSON.
  args:       { target: "hearth" },
} satisfies VerbBreathingContract;

function waitFor<T>(check: () => T | null | undefined, timeoutMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const interval = setInterval(() => {
      const result = check();
      if (result != null) { clearInterval(interval); resolve(result); return; }
      if (Date.now() - start > timeoutMs) {
        clearInterval(interval);
        reject(new Error(`timeout (${timeoutMs}ms) waiting for: ${label}`));
      }
    }, 50);
  });
}

describe("browser verb breathing — verb tiddler surfaces as IslandMsg_Event via the pool", () => {
  test("a verb:MOVE tiddler synced into a browser island reaches the vessel boundary", async () => {
    // ── Vessel repo + wiki doc carrying the move-button verb tiddler ──────────
    const vesselRepo = openRepo({ backend: new MemoryBackend() });
    const wikiHandle = await vesselRepo.create<LarDoc>(emptyLarDoc());
    await wikiHandle.change((d) => {
              // Seed via the SHARED dispatch-field battery (verb + listenable + `lares-dispatch`
        // marker + `arg-*` fields) — identical to the node platform (#48).
        d.tiddlers[BUTTON_URI] = mutableLarRecord(BUTTON_URI, dispatchTiddlerFields(CONTRACT), "browser-verb-test") as LarTiddlerRecord;
    });

    // ── Pool — captures IslandMsg_Event from the browser Worker ───────────────
    const events: IslandMsg_Event[] = [];
    const pool = new BrowserVesselIslandPool({
      workerScriptUrl: FIXTURE_WORKER_URL,
      mainRepo:        vesselRepo,
      docBooks: OPEN_BOOKS,
      resolvePluginCids: async () => ({ ok: true, pluginCids: [] }),
      onWorkerEvent:   (_id, msg) => { if (msg.type === "event") events.push(msg); },
    });

    try {
      // mountWiki transfers the docsPort + manifest and awaits the island's `ea`.
      await pool.mountWiki(WIKI_ID, {
        coreHash: null,
        recipe:   { wikiSlug: "test" },
        grants: { islandUrl: "automerge:fixture-lararium-url", wikiUrl: (wikiHandle as unknown as { url: string }).url },
      });

      const hit = await waitFor(
        () => findVerbBreathingEvent(events, CONTRACT),
        8_000,
        `IslandMsg_Event { verb:"MOVE", listenable:"InteractedWithEvent" } from ${WIKI_ID}`,
      );

      // Shared conformance battery — identical contract on both platforms.
      assertVerbBreathingEvent(hit, CONTRACT, (a, e, l) => expect(a, l as string).toBe(e));
    } finally {
      await pool.disposeAll();
      await vesselRepo.shutdown();
    }
  });
});
