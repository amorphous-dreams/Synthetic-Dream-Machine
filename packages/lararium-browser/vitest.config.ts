import { defineConfig, type TestProjectConfiguration } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";
import wasm from "vite-plugin-wasm";
import { stillRunning } from "../../tools/vitest-still-running.mjs";
// Browsers this run starts inherit the one-byte core limit: a crashed engine leaves no dump on the Windows side.
import "../../tools/core-ward.mjs";
import { srcAliases } from "../../tools/vitest-src-aliases.mjs";
import { BROWSER_HELD, BROWSER_LIT } from "../../tools/ci-cells.mjs";
import path from "path";

const root = new URL(".", import.meta.url).pathname;
const tools = path.resolve(root, "../../tools") + path.sep;

/**
 * Stub Node's `crypto` for the code under test (tw5-host-bridge reaches for createHash), and for nothing the runner
 * loads from `tools/`. The dist guard runs as a global setup through this same resolver; a global alias handed it the
 * stub's FNV digest, so every stamp read stale and the suite refused a fresh tree.
 */
const cryptoStubForCodeUnderTest = {
  name: "lararium-browser:crypto-stub",
  enforce: "pre" as const,
  resolveId(id: string, importer?: string) {
    if (!/^(node:)?crypto$/.test(id)) return null;
    if (importer && path.resolve(importer).startsWith(tools)) return null;
    return path.resolve(root, "src/__stubs__/crypto-stub.ts");
  },
};

/**
 * THE BROWSER RUN STANDS BEHIND ONE FLAG. The default run is `browser-node` alone: the files below run green in Node
 * (isomorphic-by-intent code needs no real browser). `LAR_BROWSER=1` joins `chromium` (browserProjects) to the
 * run, whole; `LAR_BROWSER=lit` and `LAR_BROWSER=held` join it over one list each, the per-push and the held-out
 * cloud runs (tools/ci-cells.mjs BROWSER_LIT, BROWSER_HELD).
 */
const browserNode = {
  extends: true as const,
  test: {
    name: "browser-node",
    setupFiles: ["../../tools/vitest-silence-guard.mjs"],
    environment: "node" as const,
    include: [
      "tests/opfs-hold.test.ts",
      "tests/a-refused-build-names-itself.test.ts",
      "tests/page-ward.test.ts",
      "tests/face-pet-name.test.ts",
      "tests/face-surfaces.test.ts",
      "tests/one-engine.test.ts", "tests/unseated-pages.test.ts",
      "tests/kept-spec-follows-seat.test.ts",
      "tests/page-notices.test.ts", "tests/names-on-pages.test.ts",
      "tests/address-in-vessel.test.ts",
      "tests/browser-canon-floor.test.ts",
      "tests/browser-connection-state.test.ts",
      "tests/browser-device-daemon-seal.test.ts",
      "tests/browser-docstore-crash.test.ts",
      "tests/browser-dyad-refusal.test.ts",
      "tests/browser-face-join.test.ts",
      "tests/browser-face-lives.test.ts",
      "tests/sealed-overflow.test.ts", "tests/a-dropped-commit-rejects.test.ts",
      "tests/browser-cid-shore.test.ts",
      "tests/browser-bundle-closure.test.ts",
      "tests/browser-invite-seed.test.ts",
      "tests/browser-floor-pin.test.ts",
      "tests/browser-engine-serving.test.ts",
      "tests/return-visit-survives-a-raise.test.ts",
      "tests/house-gone-opens-on-the-founding-record.test.ts",
      "tests/dropped-plugin-survives-a-raise.test.ts",
      "tests/browser-floor-read.test.ts",
      "tests/browser-flow-nexus.test.ts",
      "tests/browser-gate-pins.test.ts",
      "tests/browser-home-dials.test.ts",
      "tests/a-guest-from-a-browser.test.ts",
      "tests/browser-home-dials-place.test.ts",
      "tests/browser-home-dials-seek.test.ts",
      "tests/browser-island-receipt.test.ts",
      "tests/browser-wiki-grant.test.ts",
      "tests/browser-session-island-reaches-no-face.test.ts",
      "tests/strict-idb-adapter.test.ts",
      "tests/browser-own-hearth-pins.test.ts",
      "tests/browser-share-config.test.ts",
      "tests/face-daemon-canon.test.ts",
      "tests/guarded-boot.test.ts",
      "tests/hearth-canon.test.ts",
      "tests/hearth-daemon-crossing.test.ts",
      "tests/intent-agent-verify.test.ts",
      "tests/nexus-board-climb-at-leaf.test.ts",
      "tests/page-port-grant.test.ts",
      "tests/place-claim-storm.test.ts",
      "tests/secure-context-gate.test.ts",
      "tests/seed-wrap-prf.test.ts",
      "tests/vessel-lock.test.ts",
      "tests/vessel-lock-names.test.ts",
      "tests/ward-attempts-five.test.ts",
      "tests/ask-routes-five.test.ts",
      "tests/ward-cosign-refold-browser.test.ts",
      "tests/wiki-sensorium-cap.test.ts",
      "tests/wiki-sensorium-consistency.test.ts",
      "tests/working-mount-island-stood.test.ts",
    ],
  },
};

/** The list `LAR_BROWSER` names, where it names one. */
const LISTED = ({ lit: BROWSER_LIT, held: BROWSER_HELD } as const)[process.env.LAR_BROWSER as "lit" | "held"];

/** The browser-run projects (Chromium for every file, or for one named list), dark by default. */
export const browserProjects: TestProjectConfiguration[] = [
      {
        extends: true,
        test: {
          name: "chromium",
          include: LISTED ? [...LISTED] : ["tests/**/*.test.ts"],
          browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: "chromium" }] },
        },
      },
];

export default defineConfig({
  plugins: [stillRunning(), cryptoStubForCodeUnderTest, wasm()],
  resolve: {
    alias: [
      // NO `fs`/`path` stub rides here, and none may. The isomorphic `@lararium/mesh` barrel carries no
      // host code — its four transcript adapters sit behind `@lararium/mesh/node` — so the browser hull
      // needs no patch to stay whole. A stub added back here would let a `node:fs` import cross into the
      // hull and pass the suite, which is the leak this configuration exists to keep out.
      // Keyhive subpaths derive from its exports map too (`@lararium/keyhive/operator-daemon-behavior`, the daemon island's).
      ...srcAliases(path.resolve(root, "../lararium-keyhive"), "@lararium/keyhive"),
      // Mesh subpaths derive from the package exports map (tools/vitest-src-aliases.mjs); the bare
      // barrel anchors with ^$ so it swallows none.
      ...srcAliases(path.resolve(root, "../lararium-mesh"), "@lararium/mesh"),
      { find: "@lararium/tw5",                   replacement: path.resolve(root, "../lararium-tw5/src/index.ts") },
    ],
  },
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
    // Chromium runs every test under LAR_BROWSER=1, and one list alone under LAR_BROWSER=lit or =held.
    projects: [browserNode, ...(LISTED || process.env.LAR_BROWSER === "1" ? browserProjects : [])],
  },
});
