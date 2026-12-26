/**
 * m3-breathing.test.ts — the noi breathing gate.
 *
 * "A system is what it does."
 *
 * Proves the full nalu pipeline end-to-end without fixture injection:
 *
 *   wiki doc tiddler { verb: "MOVE", listenable: "InteractedWithEvent" }
 *     → seeded into real TW5 island via CRDT bagBinding
 *     → reaction-router.ts startup module (the summons standing at the load, `fireStanding`)
 *     → fireReactionsForUri → wiki.dispatchEvent("tm-verse-event", { verb, listenable, fromUri })
 *     → IslandKernel.onVerseEvent consumer
 *     → IslandMsg_Event { verb: "MOVE", listenable: "InteractedWithEvent", fromUri }
 *     → vessel VesselIslandPool.onWorkerEvent
 *
 * Uses the real compiled node-wiki-island.js + the seed.json reconstruction witness.
 * Failures are pono alignment intent vectors — they name the exact broken link
 * in the pipeline above.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/m3-breathing
 */

import { describe, test, expect } from "vitest";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ENGINE_CORE_ID, mutableLarRecord } from "@lararium/mesh/base-doc";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { IslandMsg_Event } from "@lararium/mesh/island-protocol";
import {
  findVerbBreathingEvent,
  assertVerbBreathingEvent,
  dispatchTiddlerFields,
  type VerbBreathingContract,
} from "@lararium/mesh/conformance-verb-breathing";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import { setupCasFromGenesis } from "./cas-test-setup.js";
import { GENESIS_SEED, loadGenesisBytes } from "./genesis-test-source.js";

// ── Artifact gates ─────────────────────────────────────────────────────────

const ISLAND_JS   = new URL("../dist/src/node-wiki-island.js", import.meta.url);

const missingGenesis = !existsSync(GENESIS_SEED);
const missingIsland  = !existsSync(fileURLToPath(ISLAND_JS));
const skipReason =
  missingGenesis ? "genesis/seed.json absent — run: pnpm --filter lararium/node build:genesis" :
  missingIsland  ? "dist/src/node-wiki-island.js absent — run: pnpm --filter lararium/node build"  :
  false;

// ── Helpers ────────────────────────────────────────────────────────────────

/** Poll until predicate passes or timeout. Returns the matched value. */
function waitFor<T>(
  check:     () => T | null | undefined,
  timeoutMs: number,
  label:     string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const start    = Date.now();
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

// ── Constants ──────────────────────────────────────────────────────────────

const WIKI_ID    = "lar:///ha.ka.ba/bags/test/m3-breathing";
const BUTTON_URI = "lar:///test/instances/move-button-1";

// The shared verb→event contract (same battery the browser island must satisfy).
const CONTRACT = {
  wikiUri:    WIKI_ID,
  buttonUri:  BUTTON_URI,
  verb:       "MOVE",
  listenable: "InteractedWithEvent",
  // Exercise the #48 args-payload path: an `arg-target` field the router lifts into the
  // structured `verb-args` JSON on the flat wire.
  args:       { target: "hearth" },
} satisfies VerbBreathingContract;

// ── Suite ──────────────────────────────────────────────────────────────────

/** This vessel files none of these documents under a bag and keeps none for itself. */
const OPEN_BOOKS = { bagOf: () => null, vesselOnly: () => false };

describe.skipIf(skipReason)(
  `M.3 breathing gate — move-button nalu end-to-end${skipReason ? ` [SKIPPED: ${skipReason}]` : ""}`,
  () => {
    test(
      "wiki tiddler verb:MOVE fires IslandMsg_Event via real TW5 reaction-router — no fixture injection",
      async () => {
        // ── Load genesis ──────────────────────────────────────────────────
        const genesisBytes = loadGenesisBytes();
        const genesisDoc   = automergeLoad<LarDoc>(genesisBytes);
        const coreHash     = (genesisDoc.blobs?.[ENGINE_CORE_ID]?.sha256 as string | undefined) ?? null;

        expect(coreHash, "genesis must carry ENGINE_CORE_ID coreHash").not.toBeNull();

        // ── Vessel repo — imports genesis so island can sync lararium ────
        const vesselRepo    = openRepo({ backend: new MemoryBackend() });
        const laraiumHandle = await vesselRepo.import<LarDoc>(genesisBytes);

        // ── Wiki doc — carries the move-button instance tiddler ────────
        // verb + listenable fields are the exact contract fireReactionsForUri reads.
        // No papalohe edge wiring needed — direct field dispatch (M.2 architecture).
        const wikiHandle = await vesselRepo.create<LarDoc>();
        wikiHandle.change((d) => {
          (d as unknown as Record<string, unknown>)["tiddlers"] = {
            // Seed the summon via the SHARED dispatch-field battery (verb + listenable +
            // the `lares-dispatch` marker + `arg-*` fields) — the same fields both platforms
            // must carry for the reaction-router to fire (#48).
            [BUTTON_URI]: mutableLarRecord(BUTTON_URI, dispatchTiddlerFields(CONTRACT), "m3-test"),
          };
        });

        // ── Pool — captures IslandMsg_Event from island ───────────────────
        const events: IslandMsg_Event[] = [];

        const cas = setupCasFromGenesis(genesisDoc);
        const pool = new VesselIslandPool({ caps: {},
          workerScriptUrl: ISLAND_JS,
          mainRepo:        vesselRepo,
      docBooks:        OPEN_BOOKS,
          storageRoot:     cas.storageDir, cidDir:     cas.cidDir,
          resolvePluginCids: async () => ({ ok: true as const, pluginCids: cas.pluginCids }),
          onWorkerEvent:   (_id, msg) => { if (msg.type === "event") events.push(msg); },
        });

        try {
          // Caller hands typed grants (isomorphic with the browser vessel):
          // lararium (TW5 core bytes) + the wiki doc. mountWiki awaits ea.
          await pool.mountWiki(WIKI_ID, {
            coreHash,
            recipe:   { wikiSlug: "test" },
            grants:   { islandUrl: laraiumHandle.url, wikiUrl: wikiHandle.url },
          });

          // ── Gate — verb event arrives at vessel boundary ───────────────
          // The load raises no change; the router fires the summons it finds standing, once.
          // The drain loop then carries it to IslandMsg_Event after ea.
          const hit = await waitFor(
            () => findVerbBreathingEvent(events, CONTRACT),
            5_000,
            `IslandMsg_Event { verb:"MOVE", listenable:"InteractedWithEvent" } from ${WIKI_ID}`,
          );

          // Shared conformance battery — identical contract on both platforms.
          assertVerbBreathingEvent(hit, CONTRACT, (a, e, l) => expect(a, l as string).toBe(e));

          // A later summons lands behind the first; its event says every earlier change has drained.
          const later = { ...CONTRACT, buttonUri: "lar:///test/instances/drain-button", verb: "DRAIN" } satisfies VerbBreathingContract;
          wikiHandle.change((d) => {
            (d as unknown as { tiddlers: Record<string, unknown> }).tiddlers[later.buttonUri] = mutableLarRecord(later.buttonUri, dispatchTiddlerFields(later), "m3-test");
          });
          await waitFor(() => findVerbBreathingEvent(events, later), 5_000, "the drain summons");
          expect(events.filter((e) => e.payload["verb"] === CONTRACT.verb), "the stored summons fires once").toHaveLength(1);

        } finally {
          await pool.disposeAll();
          await vesselRepo.shutdown();
          cas.cleanup();
        }
      },
    );
  },
);
