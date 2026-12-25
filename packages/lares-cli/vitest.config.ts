import { defineConfig } from "vitest/config";
import { stillRunning } from "../../tools/vitest-still-running.mjs";
import { alias, aliasesFor } from "../lararium-node/vitest.alias";

export default defineConfig({
  plugins: [stillRunning()],
  resolve: { alias: [
    ...alias,
    ...aliasesFor("node", "lararium-node"),
    ...aliasesFor("mempalace", "lararium-mempalace"),
    ...aliasesFor("sensorium", "lararium-sensorium"),
    ...aliasesFor("memetic-frame", "lararium-memetic-frame"),
  ] },
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    // STATED, not inherited. `isolate: true` is vitest's default, and suites here depend on it:
    // several modules hold process-global registries (a Map of holders, memo caches) that no reset
    // clears, so a fresh module registry per file is the only thing returning them to zero. Left
    // implicit, the property disappears the day someone reaches for `isolate: false` for speed —
    // a change that reads as a tuning knob and lands as a correctness change. Written down, it has
    // to be turned off on purpose.
    isolate: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["../../tools/vitest-scratch-house.mjs", "tests/support/harness-mark-cleared.ts", "tests/support/found-route.ts", "tests/support/scratch-custody-setup.ts", "tests/laws/fixed-seed.ts", "tests/support/help-asks-no-house.ts", "../../tools/vitest-silence-guard.mjs"],
  },
});
