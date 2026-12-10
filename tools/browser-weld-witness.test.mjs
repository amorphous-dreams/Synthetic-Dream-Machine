/**
 * Process-boundary checks for browser-weld-witness.sh.
 *
 * The PATH tools below stand in for Vite, curl, and the browser drivers.  They
 * let this test prove runner ownership and result handling without starting an
 * web surface, Chromium, or Docker.
 */
import assert from "node:assert/strict";
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { runInNewContext } from "node:vm";

const REPO = resolve(new URL(".", import.meta.url).pathname, "..");
const RUNNER = join(REPO, "tools/browser-weld-witness.sh");
const LEAF = join(REPO, "tools/browser-weld/leaf-continuity.mjs");
const OPEN_VESSEL = join(REPO, "packages/lararium-browser/src/open-browser-vessel.ts");
const OPEN_CORE = join(REPO, "packages/lararium-mesh/src/open-vessel-core.ts");
const DAEMON_CORE = join(REPO, "packages/lararium-tw5/src/daemon-vm-core.ts");
const DAEMON_WORKER = join(REPO, "packages/lararium-web/src/workers/daemon.worker.ts");
const WEB_MAIN = join(REPO, "packages/lararium-web/src/main.ts");

process.env.LEAF_BOOT_TRACE = "1";
const { emptyBootChainRead, instrumentBootSource, observeKelRead, readKelObservation } = await import("./browser-weld/leaf-continuity.mjs");
const { summarizeWireMessage, workerTraceInitScript } = await import("./browser-weld/worker-trace.mjs");
const { awaitPage, waitForWitness } = await import("./browser-weld/page-wait.mjs");
const { waitFor: leafWaitFor } = await import("./browser-weld/leaf-continuity.mjs");
const VESSEL_PROTOCOL = join(REPO, "packages/lararium-web/src/vessel-protocol.ts");

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function run(command, args, options) {
  const child = spawn(command, args, options);
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (status, signal) => resolve({ status, signal, output }));
  });
  return { child, done };
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function eventually(predicate, description) {
  const until = Date.now() + 2_000;
  while (Date.now() < until) {
    if (await predicate()) return;
    await sleep(20);
  }
  throw new Error(`${description} did not arrive within 2000ms`);
}

async function makeHarness(mode, extra = {}) {
  const root = await mkdtemp(join(tmpdir(), "browser-weld-runner-"));
  const bin = join(root, "bin");
  const artifacts = join(root, "artifacts");
  const calls = join(root, "calls");
  const curlCalls = join(root, "curl-calls");
  const pids = join(root, "vite-pids");
  await mkdir(bin);

  const tools = {
    npx: `#!/bin/sh
case "$FAKE_MODE" in
  collision)
    echo "error when starting dev server: Error: Port is already in use"
    exit 1
    ;;
  collision-delayed)
    /bin/sleep 1
    echo "error when starting dev server: Error: Port is already in use"
    exit 1
    ;;
  ready-slow)
    /bin/sleep 0.3
    ;;
esac
if [ "$FAKE_MODE" = "ready-coloured" ]; then
  # The line a hosted runner's Vite writes: the port alone rides inside its own SGR pair.
  printf '  \\033[32m➜\\033[39m  \\033[1mLocal\\033[22m:   \\033[36mhttp://localhost:\\033[1m%s\\033[22m/\\033[39m\\n' "$WELD_PORT"
else
  echo "  ➜  Local:   http://localhost:$WELD_PORT/"
fi
printf '%s\\n' "$$" > "$FAKE_VITE_PIDS"
(
  trap 'exit 0' TERM INT
  while :; do /bin/sleep 1; done
) &
worker=$!
printf '%s\\n' "$worker" >> "$FAKE_VITE_PIDS"
trap 'exit 0' TERM INT
while :; do /bin/sleep 1; done
`,
    curl: `#!/bin/sh
printf 'curl %s\\n' "$*" >> "$FAKE_CURL_CALLS"
[ "$FAKE_MODE" = "never-ready" ] && exit 1
exit 0
`,
    node: `#!/bin/sh
case "$*" in
  *leaf-continuity.mjs*) echo c4 >> "$FAKE_CALLS"; echo C4-SENTINEL; exit "\${FAKE_C4_STATUS:-0}" ;;
  *) echo weld >> "$FAKE_CALLS"; echo WELD-SENTINEL; [ "\${FAKE_BLOCK_WELD:-0}" = 1 ] && while :; do /bin/sleep 1; done; exit "\${FAKE_WELD_STATUS:-0}" ;;
esac
`,
  };
  await Promise.all(Object.entries(tools).map(async ([name, source]) => {
    const path = join(bin, name);
    await writeFile(path, source);
    await chmod(path, 0o755);
  }));

  return {
    root,
    artifacts,
    calls,
    curlCalls,
    pids,
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      ARTIFACT_DIR: artifacts,
      WELD_PORT: "56991",
      // A READINESS WINDOW SIZED FOR THE SLOWEST MACHINE THAT RUNS THIS. The fake announces at once, so a
      // fast desk crosses on the first probe; a loaded runner can schedule the fake's startup after a
      // near-zero window closes, and the drivers then never run. Ten seconds of 50ms probes costs a fast
      // desk nothing. A case that needs the window to CLOSE first names its own, shorter one.
      WELD_READY_ATTEMPTS: "200",
      WELD_READY_INTERVAL: "0.05",
      WELD_READY_SETTLE_SECONDS: "0.05",
      FAKE_MODE: mode,
      FAKE_VITE_PIDS: pids,
      FAKE_CALLS: calls,
      FAKE_CURL_CALLS: curlCalls,
      ...extra,
    },
    async dispose() { await rm(root, { recursive: true, force: true }); },
  };
}

async function readLines(path) {
  return (await readFile(path, "utf8")).trim().split("\n").filter(Boolean);
}

async function testC4TraceHookIsOptIn() {
  const source = await readFile(LEAF, "utf8");
  assert.match(source, /const BOOT_TRACE = process\.env\.LEAF_BOOT_TRACE === "1"/);
  assert.match(source, /async function observeKelRead\(context, page\)/);
  assert.match(source, /function watchPage\(context, page\)/);
  assert.match(source, /context\.on\("requestfailed"/);
  assert.match(source, /context\.on\("response"/);
  assert.match(source, /await context\.route\(\/\\\.\(\?:\[cm\]\?\[jt\]sx\?\)\(\?:\\\?\.\*\)\?\$\//);
  assert.match(source, /if \(!BOOT_TRACE \|\| source\.includes\("__laresC4BootTrace"\)\) return source/);
  for (const marker of [
    "host:corpus-ready", "host:kel-carry:start", "host:kel-board:start", "host:daemon-vm:start",
    "host:worker-spawn", "worker:ready", "host:manifest-post",
    "raw.type === \"breath\"", "raw.type === \"ea\"", "worker:startup-error",
    "worker:manifest-received", "worker:manifest-rejected", "worker:manifest-accepted",
    "worker:shore-manifest-inbound",
    "worker:shore-listener-register",
    "worker:pre-first-breath", "worker:pre-ea",
    "host:awaitIslandMsg-raw", "host:awaitIslandMsg-guard-accepted",
    "host:awaitIslandMsg-guard-rejected", "host:awaitIslandMsg-expected-match",
    "host:awaitIslandMsg-resolve",
    "host:worker-handle-listen", "host:worker-handle-dispatch",
    "host:worker-handle-manifest-dispatch",
    "host:daemon-workerEa-callback",
  ]) {
    assert.match(source, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing C4 marker ${marker}`);
  }
}

async function testC4TraceAnchorsStillStand() {
  const [vessel, openCore, daemon, worker, webMain] = await Promise.all([
    readFile(OPEN_VESSEL, "utf8"),
    readFile(OPEN_CORE, "utf8"),
    readFile(DAEMON_CORE, "utf8"),
    readFile(DAEMON_WORKER, "utf8"),
    readFile(WEB_MAIN, "utf8"),
  ]);
  for (const [label, source, pattern] of [
    ["corpus-ready", openCore, /emit\("corpus-ready"\);/g],
    ["KEL carry", vessel, /await carryPersonaKelUpTheGradient\(\{/g],
    ["daemon VM", vessel, /daemonHolder = holdDaemonVm\(\{ vm: await openOnce\(/g],
    ["worker spawn", daemon, /const worker = host\.spawnWorker\(workerScriptUrl\);/g],
    ["ready gate", daemon, /if \(isIslandToVesselMsg\(raw\) && raw\.type === "ready"\) resolve\(\);/g],
    ["manifest post", daemon, /worker\.post\(initialPost\.msg, initialPost\.transfer\);/g],
    ["worker WASM init", worker, /await initKeyhiveWasm\(\);/g],
    ["worker kernel import", worker, /await import\("@lararium\/browser\/browser-daemon-island"\);/g],
    ["worker trace gate", worker, /searchParams\.get\("c4trace"\) !== "1"/g],
    ["worker trace route", webMain, /daemonWorkerUrl\.searchParams\.set\("c4trace", "1"\);/g],
  ]) {
    assert.equal(source.match(pattern)?.length ?? 0, 1, `${label} trace anchor drifted`);
  }
}

async function testC4TraceMarksRealManifestPost() {
  const source = await readFile(DAEMON_CORE, "utf8");
  const traced = instrumentBootSource(source);
  assert.equal(traced.match(/\[C4 boot\] host:manifest-post/g)?.length ?? 0, 1,
    "the real daemon boot post carries exactly one manifest trace marker");
}

async function testC4TraceInstrumentsCompiledAwaitIslandMsg() {
  const source = `export function awaitIslandMsg(opts) {
  return new Promise((resolve) => {
    opts.subscribe((raw) => {
      if (!isIslandToVesselMsg(raw))
        return;
      if (raw.type !== opts.expectedType)
        return;
      cleanup();
      resolve(raw);
    });
  });
}`;
  const transformed = instrumentBootSource(source);
  assert.match(transformed, /host:awaitIslandMsg-raw/);
  assert.match(transformed, /host:awaitIslandMsg-guard-accepted/);
  assert.match(transformed, /host:awaitIslandMsg-expected-match/);
  assert.match(transformed, /host:awaitIslandMsg-resolve/);

  const weakened = instrumentBootSource(source.replaceAll("isIslandToVesselMsg(raw)", "isIslandToVesselMsg(other)"));
  assert.doesNotMatch(weakened, /host:awaitIslandMsg-(?:raw|resolve)/);
}

async function testC4TraceInstrumentsManifestHandleDispatch() {
  const source = `function browserWorkerHandle(w) {
  return {
    post: (msg, transfer) => w.postMessage(msg, (transfer ?? [])),
    listen: (cb) => { const fn = (e) => cb(e.data); w.addEventListener("message", fn); return () => w.removeEventListener("message", fn); },
  };
}`;
  const transformed = instrumentBootSource(source);
  assert.match(transformed, /host:worker-handle-manifest-dispatch/);

  const weakened = instrumentBootSource(source.replace('post: (msg, transfer) => w.postMessage(msg, (transfer ?? [])),', 'post: (msg, transfer) => w.send(msg, (transfer ?? [])),'));
  assert.doesNotMatch(weakened, /host:worker-handle-manifest-dispatch/);
}

async function testC4TraceInstrumentsWorkerShoreInbound() {
  const source = `const host = {
  listen: (onMessage) => self.addEventListener("message", (e) => onMessage(e.data)),
};`;
  const transformed = instrumentBootSource(source);
  assert.match(transformed, /worker:shore-manifest-inbound/);

  const weakened = instrumentBootSource(source.replace("onMessage(e.data)", "onMessage(e.other)"));
  assert.doesNotMatch(weakened, /worker:shore-manifest-inbound/);
}

async function testC4TraceInstrumentsWorkerShoreRegistration() {
  const source = `const host = {
  listen: (onMessage) => self.addEventListener("message", (e) => onMessage(e.data)),
};`;
  const transformed = instrumentBootSource(source);
  assert.match(transformed, /worker:shore-listener-register/);

  const weakened = instrumentBootSource(source.replace('self.addEventListener("message"', 'self.addEventListener("other"'));
  assert.doesNotMatch(weakened, /worker:shore-listener-register/);
}

async function testIndependentDriversAndArtifacts() {
  for (const testCase of [
    { env: { FAKE_WELD_STATUS: "1" }, expectedStatus: 1, weldStatus: 1, c4Status: 0 },
    { env: { FAKE_C4_STATUS: "1" }, expectedStatus: 1, weldStatus: 0, c4Status: 1 },
    { env: {}, expectedStatus: 0, weldStatus: 0, c4Status: 0 },
  ]) {
    const harness = await makeHarness("ready", testCase.env);
    try {
      const { done } = run("bash", [RUNNER], { cwd: REPO, env: harness.env });
      const result = await done;
      // The drivers' own record comes first: a runner that refused before them can exit 1 too, and
      // that exit would otherwise match the red case's expected status while hiding why.
      assert.equal(await exists(harness.calls), true, result.output);
      assert.equal(result.status, testCase.expectedStatus, result.output);
      assert.deepEqual(await readLines(harness.calls), ["weld", "c4"]);
      // L-Prime receipt boundary: driver output stays visible beside the Vite artifact.
      assert.match(result.output, /WELD-SENTINEL/);
      assert.match(result.output, /C4-SENTINEL/);
      assert.match(result.output, /starting Weld driver/);
      assert.match(result.output, /starting C4 leaf driver/);
      assert.match(result.output, new RegExp(`Weld driver exited ${testCase.weldStatus}`));
      assert.match(result.output, new RegExp(`C4 leaf driver exited ${testCase.c4Status}`));
      assert.ok(result.output.indexOf("starting Weld driver") < result.output.indexOf("starting C4 leaf driver"));
      const probe = await readFile(harness.curlCalls, "utf8");
      assert.match(probe, /--connect-timeout 1/);
      assert.match(probe, /--max-time 2/);
      const viteLog = await readFile(join(harness.artifacts, "vite.log"), "utf8");
      assert.match(viteLog, /Local:/);
      assert.doesNotMatch(viteLog, /(?:WELD|C4)-SENTINEL|browser-weld: starting/);
      const weldLog = await readFile(join(harness.artifacts, "weld.log"), "utf8");
      const c4Log = await readFile(join(harness.artifacts, "c4.log"), "utf8");
      assert.match(weldLog, /WELD-SENTINEL/);
      assert.doesNotMatch(weldLog, /C4-SENTINEL/);
      assert.match(c4Log, /C4-SENTINEL/);
      assert.doesNotMatch(c4Log, /WELD-SENTINEL/);
    } finally {
      await harness.dispose();
    }
  }
}

// A runner under load starts the surface late. The window waits for the announcement, so a slow
// start reads as slow, never as a surface that refused.
async function testSlowSurfaceStillReachesTheDrivers() {
  const harness = await makeHarness("ready-slow");
  try {
    const { done } = run("bash", [RUNNER], { cwd: REPO, env: harness.env });
    const result = await done;
    assert.equal(await exists(harness.calls), true, result.output);
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(await readLines(harness.calls), ["weld", "c4"]);
  } finally {
    await harness.dispose();
  }
}

async function testForeignPortCannotPassReadiness() {
  const harness = await makeHarness("collision");
  try {
    const { done } = run("bash", [RUNNER], { cwd: REPO, env: harness.env });
    const result = await done;
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /web process exited before readiness/i);
    assert.equal(await exists(harness.calls), false, result.output);
  } finally {
    await harness.dispose();
  }
}

async function testDelayedForeignPortCannotPassViteReadiness() {
  // This fake announces a collision only after a second, so the window must close before it does.
  const harness = await makeHarness("collision-delayed", { WELD_READY_ATTEMPTS: "3", WELD_READY_INTERVAL: "0" });
  try {
    const { done } = run("bash", [RUNNER], { cwd: REPO, env: harness.env });
    const result = await done;
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /web surface never answered/i);
    assert.equal(await exists(harness.curlCalls), false, result.output);
    assert.equal(await exists(harness.calls), false, result.output);
  } finally {
    await harness.dispose();
  }
}

/**
 * A hosted runner sets `CI`, and Vite then colours its banner with the port inside its own SGR pair. The
 * readiness reader must take that line as the announcement: read raw, every hosted run ends "never answered"
 * over a server that stands.
 */
async function testAColouredAnnouncementStillReadsReady() {
  const harness = await makeHarness("ready-coloured");
  try {
    const result = await run("bash", [RUNNER], { cwd: REPO, env: harness.env }).done;
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(await readLines(harness.calls), ["weld", "c4"]);
    // The fake wrote the escaped form, so the vector exercised the strip and never a plain line.
    assert.match(await readFile(join(harness.artifacts, "vite.log"), "utf8"), /localhost:\x1b\[1m56991\x1b\[22m\//);
  } finally {
    await harness.dispose();
  }
}

async function testSignalReapsTheViteProcessGroup() {
  const harness = await makeHarness("ready", { FAKE_BLOCK_WELD: "1" });
  try {
    const { child, done } = run("bash", [RUNNER], { cwd: REPO, env: harness.env, detached: true });
    await eventually(() => exists(harness.pids), "fake Vite pid record");
    const pids = (await readLines(harness.pids)).map(Number);
    process.kill(-child.pid, "SIGTERM");
    const result = await done;
    assert.equal(result.status, 143, result.output);
    await eventually(async () => {
      for (const pid of pids) {
        try {
          process.kill(pid, 0);
          return false;
        } catch (error) {
          if (error.code !== "ESRCH") throw error;
        }
      }
      return true;
    }, "Vite session reaping after SIGTERM");
  } finally {
    await harness.dispose();
  }
}

/**
 * A route handler outlives the context it serves: the walk closes its profile while module requests are still
 * in flight, and Playwright then disposes their responses. A read of a disposed response rejects the HANDLER, and
 * a rejected handler is an unhandled rejection that ends the whole driver with rc 1 after every vector read ok.
 * The handler aborts that one route and lets the walk's own waitFor decide the verdict. Ordering is injected
 * through the fake route (no browser, no timer).
 */
async function testObservationRouteSurvivesADisposedResponse() {
  let handler;
  await observeKelRead({ route: async (_pattern, fn) => { handler = fn; } }, {});
  const disposed = () => Promise.reject(new Error("apiResponse.text: Response has been disposed"));
  const aborted = [];
  const route = {
    fetch: async () => ({ headers: () => ({ "content-type": "text/javascript" }), text: disposed }),
    fulfill: async () => { throw new Error("fulfilled a disposed response"); },
    abort: async (code) => { aborted.push(code); },
  };
  await handler(route);
  assert.deepEqual(aborted, ["connectionreset"], "the disposed route aborts and does not reject the handler");

  // CONTROL: a live response is still read, fulfilled and left unaborted.
  const fulfilled = [];
  const live = {
    fetch: async () => ({ headers: () => ({ "content-type": "text/javascript" }), text: async () => "export {};" }),
    fulfill: async (arg) => { fulfilled.push(arg); },
    abort: async () => { throw new Error("aborted a live route"); },
  };
  await handler(live);
  assert.equal(fulfilled.length, 1, "a live response is fulfilled");
}

/**
 * RED (held-out run 42244363320): the C4 fault route emptied every `personaKelChainForPrefix(kelBoard.doc(),
 * personaKelPrefix)` it met, and the co-sign port's per-act `liveKelChain` closure (616e7053a) now stands beside
 * the Binding Gate's boot read in the same module, so the route counted two and threw. The fault empties the
 * Binding Gate's one boot read alone, the anchor the observation route already reads; the live closure stays.
 */
async function testC4FaultEmptiesTheBootReadAlone() {
  const source = await readFile(OPEN_VESSEL, "utf8");
  const { count, body } = emptyBootChainRead(source);
  assert.equal(count, 1, "the real vessel module holds exactly one Binding Gate boot read");
  assert.match(body, /const personaKelChain = null;/, "the boot read empties");
  assert.match(body, /const liveKelChain = \(\) => personaKelChainForPrefix\(kelBoard\.doc\(\), personaKelPrefix\);/,
    "the co-sign port's per-act read stands untouched");
  // CONTROL: a module with no boot read passes unchanged; one with two counts two, so the route still refuses it.
  assert.deepEqual(emptyBootChainRead("export {};"), { count: 0, body: "export {};" });
  const boot = "const personaKelChain = personaKelChainForPrefix(kelBoard.doc(), personaKelPrefix);";
  assert.equal(emptyBootChainRead(`${boot}\n${boot}`).count, 2);
}

/**
 * RED (held-out run 42283933052, W3/W4): since the browser vessel lift the page's one Worker stands the vessel, and
 * every act crosses it wrapped (`{ t: "control-event", surface, ev }`), every frame back as `{ t: "frame", frame }`
 * (vessel-protocol.ts). The trace read only a bare `type` at the top, so no control event, no sense and no frame
 * ever showed, and the drop control never dropped. The trace reads the vessel's envelope and names its surface.
 */
/**
 * RED (held-out run 42295872052, C4.1): since b1-lift the Binding Gate's boot read runs in the vessel Worker
 * (open-browser-vessel.ts, served by lararium-web/src/workers/vessel-host.ts), so the observation the route writes beside
 * it lands on the worker's globalThis, and the driver read the page's alone ("offline founding did not expose a non-empty
 * KEL chain at the Binding Gate"). The reading looks in the page's realm and then each worker the page runs.
 * CONTROL: an observation in the page's own realm still reads; with none anywhere the reading stays empty. The fault
 * route (C4.3) empties that same read in that same worker, so it routes on the context as the observation route does.
 */
async function testC4KelObservationReadsTheVesselWorker() {
  const kel = { prefix: "E-prefix", eventCids: ["bafy-one"] };
  const realm = (value) => ({ evaluate: async (fn) => { const globalThis = { __laresC4PersonaKel: value }; return new Function("globalThis", `return (${fn.toString()})();`)(globalThis); } });
  const inWorker = { evaluate: realm(undefined).evaluate, workers: () => [realm(undefined), realm(kel)] };
  assert.equal(typeof readKelObservation, "function", "the driver reads the observation through one reading");
  assert.deepEqual(await readKelObservation(inWorker), kel, "the vessel worker's observation reads");
  const inPage = { evaluate: realm(kel).evaluate, workers: () => [] };
  assert.deepEqual(await readKelObservation(inPage), kel, "CONTROL: the page's own observation reads");
  const none = { evaluate: realm(undefined).evaluate, workers: () => [realm(undefined)] };
  assert.equal(await readKelObservation(none), undefined, "CONTROL: no observation anywhere reads empty");
  // The fault route empties the same read in the same worker: it routes on the context, which reaches worker modules.
  const source = await readFile(LEAF, "utf8");
  const fault = source.slice(source.indexOf("async function faultWalk"));
  assert.match(fault, /await context\.route\(/, "the fault route reaches the vessel worker's modules");
  assert.doesNotMatch(fault, /await page\.route\(/, "the fault route never rides the page's document graph alone");
}

async function testWorkerTraceReadsTheVesselEnvelope() {
  const protocol = await readFile(VESSEL_PROTOCOL, "utf8");
  assert.match(protocol, /\{ readonly t: "control-event"; readonly surface: string; readonly ev: LarMsg_ControlEvent \}/,
    "the page sends each act wrapped with its surface");
  assert.match(protocol, /\{ readonly t: "frame"; readonly frame: ProjectionSurfaceFrame \}/, "the vessel sends each frame wrapped");

  const ev = { type: "lar:control-event", eventId: "e1", cameraId: "story", mountEpoch: 3, kind: "lar:sense", renderId: "r7", action: "lar:sense", wholeValue: "secret" };
  const up = summarizeWireMessage({ t: "control-event", surface: "lar:///s/lares", ev });
  assert.equal(up.type, "lar:control-event");
  assert.equal(up.renderId, "r7");
  assert.equal(up.action, "lar:sense");
  assert.equal(up.surface, "lar:///s/lares");
  assert.equal(up.mountEpoch, 3);
  assert.ok(!Object.values(up).includes("secret"), "the trace never carries an input value");
  const down = summarizeWireMessage({ t: "frame", frame: { type: "lar:frame", wikiUri: "lar:///w/lares", surface: "lar:///s/lares", mountEpoch: 3, keys: [] } });
  assert.equal(down.type, "lar:frame");
  assert.equal(down.wikiUri, "lar:///w/lares");
  assert.equal(down.surface, "lar:///s/lares");
  // CONTROL: a vessel envelope that carries no wire message reads by its envelope name alone.
  const phase = summarizeWireMessage({ t: "phase", phase: "live" });
  assert.equal(phase.type, "");
  assert.equal(phase.envelope, "phase");

  // The init script, run against a stand-in Worker: the drop control drops exactly the named act's envelope.
  const sent = [];
  class FakeWorker { constructor(url) { this.url = url; } addEventListener() {} postMessage(data) { sent.push(data); } }
  const window = { Worker: FakeWorker };
  runInNewContext(workerTraceInitScript(), { window });
  const worker = new window.Worker("vessel.worker.js");
  window.__weldWorkerTrace.dropDomEventRenderId = "r7";
  worker.postMessage({ t: "control-event", surface: "lar:///s/lares", ev });
  worker.postMessage({ t: "control-event", surface: "lar:///s/lares", ev: { ...ev, renderId: "r8" } });
  worker.postMessage({ t: "set-surface", surface: "lar:///s/lares" });
  assert.deepEqual(sent.map((m) => m.ev?.renderId ?? m.t), ["r8", "set-surface"], "only the named act drops");
  assert.ok(window.__weldWorkerTrace.events.some((e) => e.direction === "dropped-to-worker" && e.renderId === "r7"));
}

/** A page that answers its waits by hand: no browser, no clock. */
function fakePage() {
  const listeners = new Map();
  const waits = [];
  return {
    waits,
    on(name, fn) { (listeners.get(name) ?? listeners.set(name, new Set()).get(name)).add(fn); },
    off(name, fn) { listeners.get(name)?.delete(fn); },
    emit(name, value) { for (const fn of [...(listeners.get(name) ?? [])]) fn(value); },
    listening() { return [...listeners.values()].reduce((n, set) => n + set.size, 0); },
    waitForFunction(_fn, _arg, options) {
      return new Promise((resolve, reject) => { waits.push({ options, answer: (value) => resolve({ jsonValue: async () => value }), close: (why) => reject(new Error(why)) }); });
    },
  };
}
const turns = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((resolve) => setImmediate(resolve)); };

async function testPageWaitsEndOnPageEventsAlone() {
  // RED before the liveness bounds left: `awaitPage` handed Playwright a `livenessMs` timeout and named silence a refusal.
  const page = fakePage();
  let settled = null;
  const waiting = awaitPage(page, () => false, undefined, { what: "the vessel boot" }).then((r) => { settled = r; return r; });
  await turns();
  assert.equal(page.waits.length, 1);
  assert.deepEqual(page.waits[0].options, { timeout: 0 }, "the product wait carries no bound");
  assert.equal(settled, null, "a page alive and silent stays pending");
  page.waits[0].answer({ done: "live" });   // a delayed arrival still arrives
  assert.deepEqual(await waiting, { value: "live" });
  assert.equal(page.listening(), 0, "the wait leaves no callback on the page");

  for (const [event, value, words] of [["pageerror", new Error("boom"), /the vessel boot — pageerror: boom/], ["crash", undefined, /page crashed/], ["close", undefined, /page closed/]]) {
    const ended = fakePage();
    const wait = awaitPage(ended, () => false, undefined, { what: "the vessel boot" });
    await turns(2);
    ended.emit(event, value);
    assert.match((await wait).refused, words);
    assert.equal(ended.listening(), 0);
  }
}

async function testWitnessSilenceStaysPendingAndRefusalsEnd() {
  const timers = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (...args) => { timers.push(args); return realSetTimeout(...args); };
  try {
    // RED before: an 8 s timer answered false (or threw LIVENESS for the unknown probe) over a silent page.
    const page = fakePage();
    let settled = "pending";
    const waiting = waitForWitness(page, "unknown", 0, "rid-1").then((r) => { settled = r; return r; });
    await turns();
    assert.equal(timers.length, 0, "the witness arms no timer");
    assert.equal(settled, "pending");
    assert.deepEqual(page.waits[0].options, { timeout: 0 });
    page.waits[0].answer({ arrived: true });
    assert.equal(await waiting, true);
    assert.equal(page.listening(), 0);

    const refused = fakePage();
    const refusal = waitForWitness(refused, "recent", 0, "rid-2", null);
    await turns(2);
    refused.emit("console", { text: () => "[mirror] stand refused: none" });
    assert.equal(await refusal, false, "a named refusal ends the wait");
    const closed = fakePage();
    const closing = waitForWitness(closed, "input", 0, null, "typed");
    await turns(2);
    closed.emit("close");
    assert.equal(await closing, false);
    assert.equal(closed.listening(), 0, "a close removes every callback");
  } finally { globalThis.setTimeout = realSetTimeout; }
}

async function testLeafWaitEndsOnThePageNotAClock() {
  const page = fakePage();
  const waiting = leafWaitFor(page, () => null, "live vessel");
  await turns();
  assert.deepEqual(page.waits[0].options, { timeout: 0 });
  page.waits[0].answer({ kind: "live" });
  assert.deepEqual(await waiting, { kind: "live" });
  const ended = fakePage();
  const wait = leafWaitFor(ended, () => null, "live vessel");
  await turns(2);
  ended.emit("close");
  await assert.rejects(wait, /live vessel never arrived: the page closed/);
  assert.equal(ended.listening(), 0);
}

async function testWeldClockNamesLeft() {
  const { readdir } = await import("node:fs/promises");
  const dir = join(REPO, "tools/browser-weld");
  const sources = [RUNNER, ...(await readdir(dir)).map((name) => join(dir, name))];
  for (const file of sources) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, /C4_[A-Z_]*CONTROL_MS|LEAF_BOOT_MS|WITNESS_LIVENESS_MS|livenessMs|CONTROL_TIMEOUT_MS/, `${file} still names a weld clock`);
  }
}

await testPageWaitsEndOnPageEventsAlone();
await testWitnessSilenceStaysPendingAndRefusalsEnd();
await testLeafWaitEndsOnThePageNotAClock();
await testWeldClockNamesLeft();
await testWorkerTraceReadsTheVesselEnvelope();
await testC4KelObservationReadsTheVesselWorker();
await testObservationRouteSurvivesADisposedResponse();
await testC4FaultEmptiesTheBootReadAlone();
await testC4TraceHookIsOptIn();
await testC4TraceAnchorsStillStand();
await testC4TraceMarksRealManifestPost();
await testC4TraceInstrumentsCompiledAwaitIslandMsg();
await testC4TraceInstrumentsManifestHandleDispatch();
await testC4TraceInstrumentsWorkerShoreInbound();
await testC4TraceInstrumentsWorkerShoreRegistration();
await testIndependentDriversAndArtifacts();
await testSlowSurfaceStillReachesTheDrivers();
await testAColouredAnnouncementStillReadsReady();
await testForeignPortCannotPassReadiness();
await testDelayedForeignPortCannotPassViteReadiness();
await testSignalReapsTheViteProcessGroup();
console.log("browser-weld-witness runner controls: ok");
