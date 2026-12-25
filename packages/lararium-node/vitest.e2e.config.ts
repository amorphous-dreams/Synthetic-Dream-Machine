import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { defineConfig } from "vitest/config";
import { stillRunning } from "../../tools/vitest-still-running.mjs";
import { alias } from "./vitest.alias.js";

/** The e2e project — residency / ingest witnesses that stand real vessels.
 *
 * `vitest.config.ts` excludes `tests/e2e/**` from both its projects, so this config alone runs that
 * directory, and it reaches source through the shared alias list rather than a copy of its own.
 */
export default defineConfig({
  plugins: [stillRunning()],
  resolve: { alias },
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    environment: "node",
    // A `lares` CLI a suite spawns takes the harness's explicit ward and face routes; the product answers neither from a file.
    env: { NODE_OPTIONS: [process.env["NODE_OPTIONS"], `--import=${pathToFileURL(join(import.meta.dirname, "..", "..", "tools", "test-ward-route.mjs")).href}`].filter(Boolean).join(" ") },
    include: ["tests/e2e/**/*.test.ts"],
    testTimeout: 60_000,
    // A cleanup closes whole vessels, so it holds the ceiling a test holds (vitest's own default reads 10 s, which a slow runner crossed).
    hookTimeout: 60_000,
  },
});
