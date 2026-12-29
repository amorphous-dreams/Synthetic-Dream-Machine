import { defineConfig, type TestProjectConfiguration, type TestProjectInlineConfiguration } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import wasm from "vite-plugin-wasm";
import { stillRunning } from "../../tools/vitest-still-running.mjs";
// Browsers this run starts inherit the one-byte core limit: a crashed engine leaves no dump on the Windows side.
import "../../tools/core-ward.mjs";
import { refusalIsHostDependency } from "./engine-refusal.js";

// Web-surface tests run in real Chromium, Firefox and WebKit because this shore owns the DOM adapter and the engines
// differ on exactly the seams it owns (editing stacks, focus, the accessibility tree). Pure phone-seat tests remain
// pure functions inside that browser context; no test boots a vessel here.
//
// CI installs all three engines with their system libraries and runs all three: CI never narrows. A host that lacks
// WebKit's system libraries (`playwright install-deps` needs root) cannot launch it, and an unhandled launch error
// would also fail the other two engines' runs. Off CI the config launches WebKit once, and where that refuses it
// drops the WebKit instance and says so on the console with the engine's own words. The refusal names itself on
// every run; `tests/engine-probes.page.test.ts` reads each engine that does run.
/** The probe's whole program: launch WebKit once, close it, and say the engine's own words where the launch refuses. */
const WEBKIT_PROBE = `
import { webkit } from "playwright";
try { const probe = await webkit.launch(); await probe.close(); }
catch (err) { process.stderr.write(String(err && err.message)); process.exit(1); }
`;

async function engines(): Promise<Array<{ browser: "chromium" | "firefox" | "webkit" }>> {
  const all = [{ browser: "chromium" as const }, { browser: "firefox" as const }, { browser: "webkit" as const }];
  if (process.env["CI"]) return all;
  // The probe's launch makes two temp folders before it reads the host's libraries, and a refused launch leaves both.
  // The probe launches in a process of its own, whose env alone names its temp root; this process's env stays as it
  // stands, so configs that load side by side never meet each other's root. The root leaves with the probe however
  // the launch ends.
  const root = mkdtempSync(join(tmpdir(), "web-engine-probe-"));
  try {
    await promisify(execFile)(process.execPath, ["--input-type=module", "-e", WEBKIT_PROBE], {
      cwd: dirname(fileURLToPath(import.meta.url)),
      env: { ...process.env, TMPDIR: root },
    });
    return all;
  } catch (err) {
    // A refused launch speaks on the probe's stderr; a probe that never ran speaks as the spawn's own error.
    const said = (err as { stderr?: string }).stderr;
    const text = said !== undefined && said.trim() !== "" ? said : String((err as Error).message);
    // Only the host-dependency refusal drops the instance (`engine-refusal.ts`); a missing executable or a broken install fails the run loud.
    if (!refusalIsHostDependency(text)) throw new Error(text);
    const libs = text.match(/lib[\w.-]+\.so[\d.]*/g) ?? [];
    const words = libs.length > 0
      ? `the host lacks ${libs.length} system libraries (${libs.slice(0, 3).join(", ")}, ...); a root run of "playwright install-deps webkit" cures it`
      : text.split("\n")[0]!;
    console.warn(`[web-engines] WebKit REFUSED on this host, so its instance stands out of this run (CI runs it): ${words}`);
    return all.slice(0, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/**
 * THE BROWSER RUN STANDS BEHIND ONE FLAG. The default run is `web-node` alone: the files below stand pure of the DOM and run
 * in Node. `LAR_BROWSER=1` joins every browser project below (the three-engine `web-browser` and the launched walks) to the
 * run, whole; the familiar's floor runs them by `--project`, and CI runs none until its engines return (tools/ci-cells.mjs
 * BROWSER_DIM). The floor account there records observed runs, including refusals and failures; each file remains
 * selectable by its existing project and path, and a fresh run answers for itself.
 */
const webNode = {
  plugins: [stillRunning(), wasm()],
  test: {
    name: "web-node",
    setupFiles: ["../../tools/vitest-silence-guard.mjs"],
    environment: "node" as const,
    include: [
      "tests/arrival-relay.test.ts",
      "tests/carriage-frames.test.ts",
      "tests/ceremony.test.ts",
      "tests/engine-refusal.test.ts",
      "tests/face-card.test.ts",
      "tests/floor-broker.test.ts",
      "tests/floor-tab.test.ts",
      "tests/genesis-anchor.test.ts",
      "tests/glass-hand.test.ts",
      "tests/kept-build.test.ts",
      "tests/surface-fallback.test.ts",
      "tests/seeding-peer.test.ts",
      "tests/keyhive-wasm-boot.test.ts",
      "tests/loaf-buffer.test.ts",
      "tests/page-life.test.ts",
      "tests/port-transport.test.ts",
      "tests/unsent-writes.test.ts",
      "tests/page-wiki-face.test.ts",
      "tests/faces-reading.test.ts",
      "tests/page-wiki-waits.test.ts", "tests/page-wiki-join.test.ts",
      "tests/page-wiki-links.test.ts",
      "tests/page-wiki-savers.test.ts",
      "tests/canon-standing.test.ts",
      "tests/vessel-readings-marks.test.ts",
      "tests/wikis-beside-ports.test.ts",
      "tests/vessel-port.test.ts",
      "tests/vessel-protocol-version.test.ts",
    ],
  },
};

type NamedProject = TestProjectInlineConfiguration & { test: { name: string } };

/** The three-engine project; building it probes WebKit on this host, so nothing else waits on it. */
const webBrowser = async (): Promise<NamedProject> => ({
        // Automerge and Keyhive ship their cores as .wasm: a file reaching the browser vessel's graph (the console's wait lines) loads them here as the app does.
        plugins: [stillRunning(), wasm()],
        test: {
          name: "web-browser",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/e2e/**", "tests/vessel-host-*.test.ts"],
          // Three engines beside the node e2e project starve its 20 s page waits; the engines take their files one at a time.
          fileParallelism: false,
          browser: { enabled: true, headless: true, provider: playwright(), instances: await engines() },
        },
});

/** The dark projects that probe no engine to build: the vessel host's two engines and the Playwright e2e walks. */
const launched: NamedProject[] = [
      {
        // The vessel worker's host over the real `@lararium/browser` (its Keyhive and Automerge WASM ride the wasm plugin): a
        // scratch store per case, the vessel it lights standing in, the host's own wiring read.
        plugins: [stillRunning(), wasm()],
        test: {
          name: "vessel-host",
          include: ["tests/vessel-host-*.test.ts"],
          fileParallelism: false,
          browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: "chromium" as const }, { browser: "firefox" as const }] },
        },
      },
      {
        plugins: [stillRunning()],
        test: {
          name: "shore-writes-e2e",
          include: ["tests/e2e/shore-writes.e2e.test.ts", "tests/e2e/second-boot.e2e.test.ts", "tests/e2e/house-gone.e2e.test.ts", "tests/e2e/page-stands.e2e.test.ts", "tests/e2e/house-adds.e2e.test.ts", "tests/e2e/faced-page.e2e.test.ts", "tests/e2e/faced-walk.e2e.test.ts", "tests/e2e/two-faces.e2e.test.ts", "tests/e2e/joined-face.e2e.test.ts", "tests/e2e/shelf-plugins-paint.e2e.test.ts", "tests/e2e/meme-view.e2e.test.ts", "tests/e2e/edit-box.e2e.test.ts", "tests/e2e/notes-beside.e2e.test.ts", "tests/e2e/palette-acts.e2e.test.ts", "tests/e2e/shared-keeper.e2e.test.ts", "tests/e2e/shared-keeper-doors.e2e.test.ts", "tests/e2e/pictures.e2e.test.ts", "tests/e2e/a-key-reads-as-my-name.e2e.test.ts", "tests/e2e/a-draft-meets-its-moved-page.e2e.test.ts", "tests/e2e/a-copy-hears-its-shipped-page.e2e.test.ts", "tests/e2e/a-safe-boot-keeps-the-heads.e2e.test.ts", "tests/e2e/a-wiki-beside-rests-in-one-store.e2e.test.ts"],
          environment: "node",
          browser: { enabled: false },
        },
      },
      {
        // The browser vessel re-opens its daemon island in process (red 6): this walk BUILDS a walk bundle of the Pronaos
        // (`LAR_WALK_DOOR=1 vite build` into a scratch dir, the only build that carries the restart door), serves it and the
        // default dist on two loopback ports, and drives a real Chromium. The build and two previews make it slow, and it
        // owns the host for its run.
        plugins: [stillRunning()],
        test: {
          name: "daemon-island-reopen-e2e",
          include: ["tests/e2e/daemon-island-reopen.e2e.test.ts"],
          fileParallelism: false,
          environment: "node",
          browser: { enabled: false },
        },
      },
      {
        // The unlock ceremony (slice 1b): a WALK BUILD of the Pronaos (the walk's ward act rides only that build) served on the
        // loopback, a real Chromium founding, unlocking and signing one ward act through the ceremony document.
        plugins: [stillRunning()],
        test: {
          name: "ceremony-e2e",
          include: ["tests/e2e/ceremony.e2e.test.ts"],
          fileParallelism: false,
          environment: "node",
          browser: { enabled: false },
        },
      },
      {
        // One tab, one name: a preview serves the built page, and Chromium and Firefox each reload and duplicate a tab. Each
        // walk waits on the page's hello alone.
        plugins: [stillRunning()],
        test: {
          name: "a-tab-keeps-its-name-e2e",
          include: ["tests/e2e/a-tab-keeps-its-name.e2e.test.ts"],
          fileParallelism: false,
          environment: "node",
          browser: { enabled: false },
        },
      },
      {
        // The reload walk: a preview serves the built page, and a real Chromium writes and ends the page in one turn.
        plugins: [stillRunning()],
        test: {
          name: "rest-before-reload-e2e",
          include: ["tests/e2e/rest-before-reload.e2e.test.ts"],
          fileParallelism: false,
          environment: "node",
          browser: { enabled: false },
        },
      },
];

/** The browser-run projects (real Chromium, Firefox, WebKit; the Playwright e2e walks), dark by default. */
export const browserProjects = async (): Promise<TestProjectConfiguration[]> => [await webBrowser(), ...launched];

export default defineConfig(async () => ({
  test: {
    // The box's ceiling (finding churn-read-2026-12-06): vitest's worker-per-core default plus each file's own children starved the host; four workers hold it.
    maxWorkers: 4,
    globalSetup: ["../../tools/vitest-dist-guard.mjs"],
    projects: [webNode, ...(process.env.LAR_BROWSER === "1" ? await browserProjects() : [])],
  },
}));
