import { defineConfig } from "vitest/config";
import { stillRunning } from "../../tools/vitest-still-running.mjs";
import { srcAliases } from "../../tools/vitest-src-aliases.mjs";
import path from "path";

const root = new URL(".", import.meta.url).pathname;

export default defineConfig({
  plugins: [stillRunning()],
  resolve: {
    alias: [
      // Mesh subpaths derive from the package exports map (tools/vitest-src-aliases.mjs); the bare
      // barrel anchors with ^$ so it swallows none.
      ...srcAliases(path.resolve(root, "../lararium-mesh"), "@lararium/mesh"),
    ],
  },
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    // A worker that inherits no house root names a scratch one (the resolvers refuse an unnamed root).
    setupFiles: ["../../tools/vitest-scratch-house.mjs", "../../tools/vitest-silence-guard.mjs"],
    // STATED, not inherited. `isolate: true` is vitest's default, and suites here depend on it:
    // several modules hold process-global registries (a Map of holders, memo caches) that no reset
    // clears, so a fresh module registry per file is the only thing returning them to zero. Left
    // implicit, the property disappears the day someone reaches for `isolate: false` for speed —
    // a change that reads as a tuning knob and lands as a correctness change. Written down, it has
    // to be turned off on purpose.
    isolate: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
