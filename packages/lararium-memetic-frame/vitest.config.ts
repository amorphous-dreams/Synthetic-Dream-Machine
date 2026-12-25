import { defineConfig } from "vitest/config";
import { stillRunning } from "../../tools/vitest-still-running.mjs";

export default defineConfig({
  plugins: [stillRunning()],
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    // A worker that inherits no house root names a scratch one (the resolvers refuse an unnamed root).
    setupFiles: ["../../tools/vitest-scratch-house.mjs", "../../tools/vitest-silence-guard.mjs"],
    isolate: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
