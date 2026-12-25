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
      ...srcAliases(path.resolve(root, "../lararium-mempalace"), "@lararium/mempalace"),
    ],
  },
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    // A worker that inherits no house root names a scratch one (the resolvers refuse an unnamed root).
    setupFiles: ["../../tools/vitest-scratch-house.mjs", "../../tools/vitest-silence-guard.mjs"],
    // STATED, not inherited — the shape every sibling package writes down.
    //
    // `include` fences the run to `tests/`. Left to vitest's default glob, a stray `*.test.ts` dropped
    // anywhere under the package joins the run, and one under `scripts/` (which holds the PYTHON holders
    // this package drives) would join it from a directory no reader thinks of as a suite.
    //
    // `isolate: true` reads as vitest's default and gets written because suites here depend on it: this
    // package memoizes python resolution and holder state at module scope, and a fresh module registry
    // per file is the only thing returning those to zero. Left implicit, the property disappears the day
    // someone reaches for `isolate: false` for speed — a change that reads as a tuning knob and lands as
    // a correctness change. Written down, it has to be turned off on purpose.
    isolate: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
