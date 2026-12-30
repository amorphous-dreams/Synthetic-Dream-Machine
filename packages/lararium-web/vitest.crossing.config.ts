import { defineConfig } from "vitest/config";
import { stillRunning } from "../../tools/vitest-still-running.mjs";

/**
 * The floor crossing: a real Chromium on the page a staged hearth serves, crossing that hearth's gates
 * (`tests/e2e/floor-crossing.e2e.test.ts`). Each stands a node vessel and a browser together, so it rides its own config
 * and no suite collects it: `vitest run --config vitest.crossing.config.ts`, under a scratch `HOME` and `LAR_STAGE_DIR`.
 * `LAR_CHROMIUM` names a Chromium binary where Playwright's own install stands absent.
 */
export default defineConfig({
  plugins: [stillRunning()],
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    name: "floor-crossing-e2e",
    include: ["tests/e2e/floor-crossing.e2e.test.ts", "tests/e2e/genesis-anchor.e2e.test.ts", "tests/e2e/node-and-page.e2e.test.ts", "tests/e2e/a-guest-joins.e2e.test.ts", "tests/e2e/short-seed-page.e2e.test.ts"],
    environment: "node",
    browser: { enabled: false },
    isolate: true,
    fileParallelism: false,
    // Every staged vessel declares its origins: the hearth serves its page, its relay and its oracle on one origin.
    env: { LAR_SAME_ORIGIN: "true" },
  },
});
