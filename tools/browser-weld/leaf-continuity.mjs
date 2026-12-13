/**
 * browser leaf continuity — C4's held-out live walk.
 *
 * A real Chromium profile runs the web surface as a leaf: it founds offline, then reloads. A fresh browser boots as an unbound
 * veil that holds no place KEL and runs no Binding Gate (the-veil-ladder ruling U3); a person founds a face of its own through
 * the identity panel's door (`#found-face`, a one-boot ask), the founding arms the face's KEL, and the gate walks it from that
 * boot on. So each walk founds through that door first, as a person does. A leaf names no anchor (a
 * device crosses by the floor card or the root-signed pin its fleet join carries), so it stands on its own island at
 * every boot, and the carry up the gradient finds nothing below to move. The browser's IndexedDB survives document
 * replacement, which makes this the ordinary field walk rather than a synthetic Repo exercise.
 *
 * It then repeats the reload with the Binding Gate's chain read emptied in the fetched module. That fault must make
 * the gate refuse the boot; otherwise a green ordinary walk could be reading a path that never reached the gate.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../../packages/lararium-node/dist/probes/browser-test-custody.js";

const WEB = process.env.WELD_WEB_URL ?? "http://localhost:5173";
const BOOT_TRACE = process.env.LEAF_BOOT_TRACE === "1";
const pageDiagnostics = new WeakMap();
const pageBootTrace = new WeakMap();

const say = (kind, text) => console.log(`  ${kind.padEnd(8)} ${text}`);

function webUrl() {
  return new URL(WEB).href;
}

// The page reads its trace switch off this tab's sessionStorage (its address stays TW5's own): raise it before the page loads.
async function raiseBootTrace(context) {
  if (BOOT_TRACE) await context.addInitScript(() => { try { sessionStorage.setItem("lares:c4trace", "1"); } catch { /* the page then boots untraced */ } });
}

/**
 * Wait on the page's own word: the predicate's first truthy answer ends the wait, and so does the page ending (a page
 * error, a crash, a close), which throws by name. A page alive and silent leaves the wait pending until the runner cancels.
 */
export async function waitFor(page, predicate, what) {
  let onError, onCrash, onClose;
  const ended = new Promise((_, reject) => {
    onError = (error) => reject(new Error(`${what} never arrived: pageerror: ${error?.message ?? String(error)}`));
    onCrash = () => reject(new Error(`${what} never arrived: the page crashed`));
    onClose = () => reject(new Error(`${what} never arrived: the page closed`));
    page.on("pageerror", onError); page.on("crash", onCrash); page.on("close", onClose);
  });
  ended.catch(() => {});
  try {
    return await Promise.race([ended, page.waitForFunction(predicate, null, { timeout: 0 }).then((handle) => handle.jsonValue())]);
  } finally {
    page.off("pageerror", onError); page.off("crash", onCrash); page.off("close", onClose);
  }
}

async function liveReading(page) {
  let state;
  try {
    state = await waitFor(page, () => {
      const status = document.getElementById("status")?.textContent ?? "";
      if (status.includes("boot failed:")) return { kind: "failed", status };
      if (document.getElementById("vessel")?.textContent?.includes("live — sovereign local island")) return { kind: "live" };
      return null;
    }, "live vessel");
  } catch (error) {
    const surface = await page.evaluate(() => ({
      status: document.getElementById("status")?.textContent ?? "",
      vessel: document.getElementById("vessel")?.textContent ?? "",
      body: document.body?.textContent?.trim().slice(0, 500) ?? "",
    })).catch(() => ({ status: "<unreadable>", vessel: "", body: "" }));
    const diagnosticTail = (pageDiagnostics.get(page) ?? []).slice(-12);
    const trace = pageBootTrace.get(page) ?? [];
    const traceSummary = trace.length <= 24
      ? trace
      : [...trace.slice(0, 12), `[C4 boot] … ${trace.length - 24} marker(s) omitted …`, ...trace.slice(-12)];
    throw new Error(`${error.message}; last rendered surface: ${JSON.stringify(surface)}; browser tail: ${JSON.stringify(diagnosticTail)}` +
      (BOOT_TRACE ? `; C4 boot trace: ${JSON.stringify(traceSummary)}` : ""));
  }
  if (state.kind === "failed") throw new Error(`browser vessel boot refused: ${state.status}`);
  const surface = await page.evaluate(() => {
    const lines = [...document.querySelectorAll("#vessel .line")];
    const did = lines.find((line) => line.querySelector(".k")?.textContent === "did")?.querySelector(".v")?.textContent ?? "";
    return { did, vessel: document.getElementById("vessel")?.textContent ?? "" };
  });
  return { ...surface, kel: await readKelObservation(page) };
}

/**
 * The Binding Gate's KEL observation, read where the gate ran: the leading tab's vessel worker since b1-lift (the observation route
 * writes it beside the gate's read, on that realm's globalThis), the page's own realm first.
 */
async function readKelObservation(page) {
  const read = () => globalThis.__laresC4PersonaKel;
  const own = await page.evaluate(read);
  if (own) return own;
  for (const worker of page.workers()) {
    const seen = await worker.evaluate(read).catch(() => undefined);
    if (seen) return seen;
  }
  return undefined;
}

/** Keep a small terminal tail: a boot that ends must expose a concrete browser cause. */
function watchPage(context, page) {
  const diagnostics = [];
  const bootTrace = [];
  pageDiagnostics.set(page, diagnostics);
  pageBootTrace.set(page, bootTrace);
  page.on("console", (message) => {
    const text = message.text();
    diagnostics.push(`console/${message.type()}: ${text}`);
    if (BOOT_TRACE && text.startsWith("[C4 boot]")) bootTrace.push(text);
  });
  page.on("pageerror", (error) => diagnostics.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => diagnostics.push(`requestfailed: ${request.url()} — ${request.failure()?.errorText ?? "unknown"}`));
  // Worker module fetches belong to the context rather than the document page.
  // Keep failed and non-success script receipts beside the page's terminal tail.
  context.on("requestfailed", (request) => {
    if (request.resourceType() === "script") diagnostics.push(`context-script-failed: ${request.url()} — ${request.failure()?.errorText ?? "unknown"}`);
  });
  context.on("response", (response) => {
    if (response.request().resourceType() === "script" && response.status() >= 400) {
      diagnostics.push(`context-script-response: ${response.status()} ${response.url()}`);
    }
  });
  if (BOOT_TRACE) {
    page.on("worker", (worker) => {
      const marker = `worker:spawn ${worker.url()}`;
      diagnostics.push(marker);
      bootTrace.push(`[C4 boot] ${marker}`);
    });
  }
}

/**
 * Test-only boot trace. It instruments fetched development JavaScript only when LEAF_BOOT_TRACE=1;
 * the default path returns every response byte-for-byte unchanged. Markers observe ordering across
 * the host/worker boundary; they do not retry, gate, or alter any readiness decision.
 */
function instrumentBootSource(source) {
  if (!BOOT_TRACE || source.includes("__laresC4BootTrace")) return source;
  let body = source;

  // Worker-side manifest boundary. This source transform stays inside the test route: it reports only
  // the protocol type/version summary, never the manifest body or its transferred port.
  if (body.includes("function runSovereignKernel") && body.includes("host.ready")) {
    body = body.replace(
      /host\.listen\(\(raw(?:\s*:\s*unknown)?\) => \{/,
      (match) => `${match}\n    if (raw?.type === "manifest") { try { self.postMessage({ __laresC4BootTrace: "worker:manifest-received", detail: JSON.stringify({ type: raw?.type ?? null }) }); } catch {} }`,
    );
    body = body.replace(
      /if \(!isVesselToIslandMsg\(raw\)\) return;/,
      `const __laresC4Accepted = isVesselToIslandMsg(raw);
    if (!__laresC4Accepted) { if (raw?.type === "manifest") { try { self.postMessage({ __laresC4BootTrace: "worker:manifest-rejected", detail: JSON.stringify({ type: raw?.type ?? null }) }); } catch {} } return; }
    if (raw.type === "manifest") { try { self.postMessage({ __laresC4BootTrace: "worker:manifest-accepted", detail: JSON.stringify({ type: raw.type }) }); } catch {} }`,
    );
    body = body.replace(
      /const breathe = \(\) => \{/,
      `let __laresC4FirstBreath = true;
    const breathe = () => {
      if (__laresC4FirstBreath) { __laresC4FirstBreath = false; try { self.postMessage({ __laresC4BootTrace: "worker:pre-first-breath" }); } catch {} }`,
    );
    body = body.replace(
      /handler\.sendEa\(msg\.wikiUri\);/,
      `try { self.postMessage({ __laresC4BootTrace: "worker:pre-ea" }); } catch {}
    handler.sendEa(msg.wikiUri);`,
    );
  }

  // Host-side waits before the worker exists. The exact call text also anchors the trace to the
  // production await chain rather than a DOM phase inferred by the witness.
  body = body.replace(
    /emit\("corpus-ready"\);/,
    `emit("corpus-ready"); console.log("[C4 boot] host:corpus-ready");`,
  );
  body = body.replace(
    /await carryPersonaKelUpTheGradient\(\{\s*repo,\s*nexusPubkey,\s*prefix: personaKelPrefix,\s*priorIslands: nexusIslandsBelow\(nexusStandsAt\),\s*\}\);/,
    (match) => `console.log("[C4 boot] host:kel-carry:start");\n      ${match}\n      console.log("[C4 boot] host:kel-carry:done");`,
  );
  body = body.replace(
    /const kelBoard = await materializeSharedLarDoc\(repo, personaKelBoardDocUrl\(nexusPubkey\), "board:persona-kel"\);/,
    (match) => `console.log("[C4 boot] host:kel-board:start");\n    ${match}\n    console.log("[C4 boot] host:kel-board:done");`,
  );
  body = body.replace(
    /daemonHolder = holdDaemonVm\(\{ vm: await openOnce\(/,
    (match) => `console.log("[C4 boot] host:daemon-vm:start");\n      ${match}`,
  );

  // Core-side worker and manifest boundaries. These markers remain observational; the original
  // expressions stay in place and keep their original ordering/arguments.
  body = body.replace(
    /const worker = host\.spawnWorker\(workerScriptUrl\);/,
    (match) => `console.log("[C4 boot] host:worker-spawn");\n  ${match}`,
  );
  body = body.replace(
    /if \(isIslandToVesselMsg\(raw\) && raw\.type === "ready"\) resolve\(\);/,
    `if (isIslandToVesselMsg(raw) && raw.type === "ready") { console.log("[C4 boot] worker:ready"); resolve(); }`,
  );
  body = body.replace(
    /worker\.post\(initialPost\.msg, initialPost\.transfer\);/,
    (match) => `console.log("[C4 boot] host:manifest-post"); ${match}`,
  );

  // Post-ea host-chain receipts. These replacements are test-route observations only: they leave
  // the production promises, capability order, phase names and error paths intact.
  body = body.replace(
    /workerEa\.catch\(\(\) => \{\}\);/,
    `workerEa.then(() => console.log("[C4 boot] host:workerEa-resolved"), () => console.log("[C4 boot] host:workerEa-rejected"));\n  workerEa.catch(() => {});`,
  );
  let workerEaGate = 0;
  body = body.replace(/await daemon\.workerEa;/g, () => {
    workerEaGate++;
    const stem = workerEaGate === 1 ? "wiki" : "mount";
    return `console.log("[C4 boot] host:${stem}-workerEa-pre");\n      await daemon.workerEa;\n      console.log("[C4 boot] host:${stem}-workerEa-post");`;
  });
  body = body.replace(
    /const \{ wikiHandle, draftHandle \} = await mountWikiSlot\(/,
    `console.log("[C4 boot] host:wiki-mount-pre");\n      const { wikiHandle, draftHandle } = await mountWikiSlot(`,
  );
  body = body.replace(
    /emit\("wiki-ready"\);/,
    `console.log("[C4 boot] host:wiki-mount-post");\n      emit("wiki-ready");`,
  );
  body = body.replace(
    /await mountPrimaryWiki\(pool, daemon\.resolveBinding, \{/,
    `console.log("[C4 boot] host:primary-mount-pre");\n      await mountPrimaryWiki(pool, daemon.resolveBinding, {`,
  );
  body = body.replace(
    /\n      \}\);\n      emit\("tw5-booted"\);/,
    `\n      });\n      console.log("[C4 boot] host:primary-mount-post");\n      emit("tw5-booted");`,
  );
  body = body.replace(
    /const emit = \(p: LarOpenPhase\) => onPhase\?\.\(p\);/g,
    `const emit = (p: LarOpenPhase) => { console.log("[C4 boot] host:phase " + String(p)); onPhase?.(p); };`,
  );
  body = body.replace(
    /const result = await openBrowserVessel\(\{/,
    `console.log("[C4 boot] host:open-browser-vessel-start");\n    const result = await openBrowserVessel({`,
  );
  body = body.replace(
    /\n    _sendDomEvent = result\.sendDomEvent;/,
    `\n    console.log("[C4 boot] host:open-browser-vessel-settled");\n    _sendDomEvent = result.sendDomEvent;`,
  );
  body = body.replace(
    /line\(vesselEl, "status", "live — sovereign local island", "ok"\);/,
    `console.log("[C4 boot] host:paint-live");\n    line(vesselEl, "status", "live — sovereign local island", "ok");`,
  );

  // The generic daemon listener receives protocol breaths/ea/fault and the test-only worker markers.
  // The guard stays intact; the trace simply makes otherwise private worker progress visible in the
  // page's existing diagnostic tail.
  if (!body.includes("function awaitIslandMsg")) body = body.replace(
    /if \(!isIslandToVesselMsg\(raw\)\) return;/,
    `if (raw && typeof raw === "object" && raw.__laresC4BootTrace) {\n` +
      `      console.log("[C4 boot] " + String(raw.__laresC4BootTrace) + (raw.detail ? " " + String(raw.detail).slice(0, 240) : ""));\n` +
      `    }\n` +
      `    if (isIslandToVesselMsg(raw) && (raw.type === "ready" || raw.type === "breath" || raw.type === "ea" || raw.type === "fault")) {\n` +
      `      console.log("[C4 boot] worker:" + raw.type);\n` +
      `    }\n` +
      `    if (!isIslandToVesselMsg(raw)) return;`,
  );

  // The workerEa subscriber lives in the separately served mesh module. Keep this anchor explicit:
  // a host-side cap receipt cannot prove that awaitIslandMsg saw or accepted the same message.
  if (/function\s+awaitIslandMsg\s*\(/.test(body) && body.includes("isIslandToVesselMsg(raw)")) {
    body = body.replace(
      /if\s*\(!isIslandToVesselMsg\(raw\)\)\s*return;/,
      `const __laresC4Watched = raw && (raw.type === "ea" || raw.type === "breath" || raw.type === "fault");
      const __laresC4Guard = isIslandToVesselMsg(raw);
      if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-raw " + JSON.stringify({ type: raw.type, guard: __laresC4Guard, expected: opts.expectedType }));
      if (!__laresC4Guard) { if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-guard-rejected"); return; }
      if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-guard-accepted");`,
    );
    body = body.replace(
      /if \(opts\.rejectOnTypes\?\.includes\(raw\.type\)\) \{/,
      `if (opts.rejectOnTypes?.includes(raw.type)) { if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-reject-branch");`,
    );
    body = body.replace(
      /if \(opts\.resetOnTypes\?\.includes\(raw\.type\)\) \{/,
      `if (opts.resetOnTypes?.includes(raw.type)) { if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-breath-reset");`,
    );
    body = body.replace(
      /if\s*\(raw\.type !== opts\.expectedType\)\s*return;/,
      `if (raw.type !== opts.expectedType) return;
      if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-expected-match");`,
    );
    body = body.replace(
      /cleanup\(\);\s*resolve\(raw(?: as T)?\);/,
      `cleanup();
      if (__laresC4Watched) console.log("[C4 boot] host:awaitIslandMsg-resolve");
      resolve(raw);`,
    );
  }

  // Fan-out witness: browserWorkerHandle owns the native Worker listener registrations. Number each
  // registration and report only protocol type/version at dispatch; the callback remains unchanged.
  if (body.includes("function browserWorkerHandle") && body.includes("w.addEventListener(\"message\", fn)")) {
    body = body.replace(
      /post: \(msg, transfer\) => w\.postMessage\(msg, \(transfer \?\? \[\]\)\),/,
      `post: (msg, transfer) => {
        const result = w.postMessage(msg, (transfer ?? []));
        if (msg && msg.type === "manifest") console.log("[C4 boot] host:worker-handle-manifest-dispatch");
        return result;
      },`,
    );
    body = body.replace(
      /listen: \(cb\) => \{/,
      `listen: (cb) => {
      const __laresC4ListenId = ((globalThis.__laresC4ListenId ??= 0) + 1);
      console.log("[C4 boot] host:worker-handle-listen " + __laresC4ListenId);`,
    );
    body = body.replace(
      /const fn = \(e(?:: MessageEvent)?\)(?:: void)? => cb\(e\.data\);/,
      `const fn = (e) => {
        const raw = e.data;
        if (raw && (raw.type === "ea" || raw.type === "breath" || raw.type === "fault" || raw.type === "ready")) console.log("[C4 boot] host:worker-handle-dispatch " + JSON.stringify({ listen: __laresC4ListenId, type: raw.type }));
        cb(raw);
      };`,
    );
  }

  // Name the daemon-core workerEa subscriber before it hands the raw value into awaitIslandMsg.
  if ((body.includes("const workerEa: Promise<void>") || body.includes("const workerEa = awaitIslandMsg")) && body.includes("subscribe: (h) => worker.listen(h)")) {
    body = body.replace(
      /subscribe:\s*\(h\) => worker\.listen\(h\),/,
      `subscribe:       (h) => worker.listen((raw) => {
        if (raw && (raw.type === "ea" || raw.type === "breath" || raw.type === "fault")) console.log("[C4 boot] host:daemon-workerEa-callback " + JSON.stringify({ type: raw.type }));
        h(raw);
      }),`,
    );
  }

  // Worker-shore receipt: this is immediately before the browser host shore forwards an
  // inbound Worker message into the kernel's host.listen callback. It distinguishes a
  // successful native handle post from a message that actually reaches the Worker shore.
  body = body.replace(
    /listen: \(onMessage\) => self\.addEventListener\("message", \(e\) => onMessage\(e\.data\)\),/,
    `listen: (onMessage) => {
      try { self.postMessage({ __laresC4BootTrace: "worker:shore-listener-register" }); } catch {}
      return self.addEventListener("message", (e) => {
      if (e.data && e.data.type === "manifest") { try { self.postMessage({ __laresC4BootTrace: "worker:shore-manifest-inbound" }); } catch {} }
      onMessage(e.data);
      });
    },`,
  );

  // The worker's caught startup rejection normally stays in the worker console. A test-only marker
  // crosses the same worker message boundary, so the host can distinguish it from pre-worker silence.
  if (body.includes('registerWorkerErrorRelay("daemon-worker");')) {
    body = body.replace(
      'registerWorkerErrorRelay("daemon-worker");',
      'registerWorkerErrorRelay("daemon-worker");\n' +
      'const __laresC4Trace = (phase, detail = "") => { try { self.postMessage({ __laresC4BootTrace: phase, ...(detail ? { detail } : {}) }); } catch {} };\n' +
      '__laresC4Trace("worker:entry");\n' +
      'const __laresC4ConsoleError = console.error;\n' +
      'console.error = (...args) => { if (String(args[0] ?? "").includes("[daemon-worker] run-threw")) __laresC4Trace("worker:startup-error", String(args[1] ?? "")); __laresC4ConsoleError(...args); };',
    );
    body = body.replace("await initKeyhiveWasm();", '__laresC4Trace("worker:wasm-start");\n  await initKeyhiveWasm();\n  __laresC4Trace("worker:wasm-ready");');
    body = body.replace('await import("@lararium/browser/browser-daemon-island");', '__laresC4Trace("worker:kernel-import-start");\n  await import("@lararium/browser/browser-daemon-island");\n  __laresC4Trace("worker:kernel-imported");');
  }
  return body;
}

async function refusedReading(page) {
  return await waitFor(page, () => {
    const status = document.getElementById("status")?.textContent ?? "";
    return status.includes("boot failed:") ? status : null;
  }, "Binding Gate refusal");
}

async function withProfile(run) {
  const profile = await mkdtemp(join(tmpdir(), "lares-c4-leaf-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, { headless: true, args: ["--no-sandbox"] });
    await armTestCustody(context, "leaf-continuity");
    await raiseBootTrace(context);
    return await run(context);
  } finally {
    await context?.close();
    await rm(profile, { recursive: true, force: true });
  }
}

/**
 * The application deliberately keeps its Repo private. This test-only response
 * transform observes the chain at the same line the Binding Gate reads it: no
 * production debug hook and no synthetic replacement Repo. The record is the
 * prefix plus event CIDs, so a green reload proves the exact copied events,
 * rather than merely a carry-shaped console receipt.
 */
async function observeKelRead(context, page) {
  let observations = 0;
  // The daemon starts in a Worker. Context routing reaches its module requests;
  // page routing observes the document graph but can leave that island opaque.
  await context.route(/\.(?:[cm]?[jt]sx?)(?:\?.*)?$/, async (route) => {
    // A torn connection (the dev server's dependency optimizer reloads and drops in-flight requests) is fetched
    // again; only a reset that outlasts the retries aborts THIS route, and the vector's own waitFor decides.
    let response;
    for (let attempt = 1; !response; attempt++) {
      try { response = await route.fetch(); } catch (error) {
        if (attempt >= 6) return route.abort("connectionreset").catch(() => {});
        // clockless: S — the dev server's optimizer drops requests; the backoff spaces re-fetches and the attempt count, never a clock, bounds them.
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
      }
    }
    // The handler outlives its context: the walk closes the profile while module requests are in flight, and a
    // disposed response then rejects here. An unhandled rejection would end the whole driver after every vector
    // read ok, so the one route aborts and the walk's own waitFor keeps the verdict.
    try {
      const type = response.headers()["content-type"] ?? "";
      if (!/javascript/.test(type)) return await route.fulfill({ response });
      const source = await response.text();
      const read = /const personaKelChain = personaKelChainForPrefix\(kelBoard\.doc\(\), personaKelPrefix\);/;
      const traced = instrumentBootSource(source);
      if (!read.test(source)) return await route.fulfill({ response, body: traced });
      observations += 1;
      const body = traced.replace(read, `$&\n      globalThis.__laresC4PersonaKel = { prefix: personaKelPrefix, eventCids: personaKelChain?.map((event) => event.eventCid) ?? [] };`);
      return await route.fulfill({ response, body });
    } catch {
      return route.abort("connectionreset").catch(() => {});
    }
  });
  return () => {
    if (observations < 1) throw new Error("C4 observation route never reached the Binding Gate KEL read");
  };
}

/**
 * THE FOUNDING DOOR, driven as a person drives it: the veil stands live, the identity panel's button stashes the founding ask for
 * one boot and the page boots again, and the vessel's custody asks answer through the published test route (`armTestCustody`).
 * No URL selects a founding, so the address bar stays the wiki's own.
 */
async function foundThroughTheDoor(page) {
  const veil = await liveReading(page);
  if (veil.kel) throw new Error("a fresh veil boot ran the Binding Gate before any face was founded");
  await Promise.all([page.waitForEvent("load", { timeout: 0 }), page.locator("#found-face").click()]);
  if (new URL(page.url()).search !== new URL(webUrl()).search) throw new Error("the founding act moved the address bar");
  return await liveReading(page);
}

function assertKel(label, reading, expected) {
  const kel = reading.kel;
  if (!kel || typeof kel.prefix !== "string" || !Array.isArray(kel.eventCids) || kel.eventCids.length === 0) {
    throw new Error(`${label} did not expose a non-empty KEL chain at the Binding Gate`);
  }
  if (kel.eventCids.some((cid) => typeof cid !== "string" || cid.length === 0)) {
    throw new Error(`${label} exposed a malformed KEL event CID`);
  }
  if (expected && (kel.prefix !== expected.prefix || JSON.stringify(kel.eventCids) !== JSON.stringify(expected.eventCids))) {
    throw new Error(`${label} changed the Binding Gate KEL continuity record`);
  }
  return { prefix: kel.prefix, eventCids: [...kel.eventCids] };
}

async function ordinaryWalk() {
  return withProfile(async (context) => {
    const page = await context.newPage();
    watchPage(context, page);
    const logs = [];
    page.on("console", (message) => logs.push(message.text()));
    page.on("pageerror", (error) => logs.push(`pageerror: ${error.message}`));
    const finishObservation = await observeKelRead(context, page);

    await page.goto(webUrl(), { waitUntil: "domcontentloaded" });
    const offline = await foundThroughTheDoor(page);
    if (!/^0x[0-9a-f]{64}$/i.test(offline.did)) throw new Error(`offline boot reported no vessel key: ${offline.did || "empty"}`);
    const offlineKel = assertKel("offline founding", offline);
    say("ok", "C4.1 offline leaf founded with a persistent browser identity");

    const reloadAt = logs.length;
    await page.reload({ waitUntil: "domcontentloaded" });
    const reloaded = await liveReading(page);
    const reloadLogs = logs.slice(reloadAt).join("\n");
    if (reloaded.did !== offline.did) throw new Error("reload changed the browser vessel identity");
    assertKel("reload", reloaded, offlineKel);
    if (reloadLogs.includes("[persona-kel] carried")) throw new Error("a leaf on its own island carried its KEL on reload");
    finishObservation();
    say("ok", "C4.2 reload preserved identity and the KEL, and carried nothing");
  });
}

// THE FAULT EMPTIES THE BINDING GATE'S BOOT READ ALONE: the anchor the observation route reads. The co-sign port's per-act
// `liveKelChain` closure reads the same chain later in the same module and stays untouched, so the fault reaches the gate.
const BOOT_CHAIN_READ = /const personaKelChain = personaKelChainForPrefix\(kelBoard\.doc\(\), personaKelPrefix\);/g;

function emptyBootChainRead(source) {
  const count = source.match(BOOT_CHAIN_READ)?.length ?? 0;
  return { count, body: count === 1 ? source.replace(BOOT_CHAIN_READ, "const personaKelChain = null;") : source };
}

async function faultWalk() {
  return withProfile(async (context) => {
    const page = await context.newPage();
    watchPage(context, page);
    let replacements = 0;
    await page.goto(webUrl(), { waitUntil: "domcontentloaded" });
    // The gate runs only over a founded face: a veil's reload would never reach the emptied read.
    await foundThroughTheDoor(page);

    // The gate's read runs in the vessel worker: context routing reaches its modules, as the observation route's does.
    await context.route("**/*.js*", async (route) => {
      const response = await route.fetch();
      const type = response.headers()["content-type"] ?? "";
      if (!/javascript/.test(type)) return route.fulfill({ response });
      const source = instrumentBootSource(await response.text());
      const { count, body } = emptyBootChainRead(source);
      if (count === 0) return route.fulfill({ response, body: source });
      if (count !== 1) throw new Error(`C4 fault route found ${count} chain reads in one fetched module`);
      replacements += 1;
      if (replacements > 1) throw new Error("C4 fault route found more than one chain read");
      return route.fulfill({ response, body });
    });

    await page.reload({ waitUntil: "domcontentloaded" });
    const refusal = await refusedReading(page);
    if (replacements !== 1) throw new Error(`C4 fault route replaced ${replacements} chain reads, expected one`);
    if (!/persona-KEL chain.*absent.*Binding Gate/i.test(refusal)) {
      throw new Error(`an emptied chain read did not produce the expected Binding Gate refusal: ${refusal}`);
    }
    say("ok", "C4.3 emptying the one chain read makes the Binding Gate refuse the reload");
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await ordinaryWalk();
  await faultWalk();
}

export { emptyBootChainRead, instrumentBootSource, observeKelRead, readKelObservation };
