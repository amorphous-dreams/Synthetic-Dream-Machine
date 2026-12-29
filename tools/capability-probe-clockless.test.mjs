// capability-probe-clockless.test.mjs — the capability probe's page (app.js) and SharedWorker (sw.js) wait on no clock.
// Both scripts run in vm contexts whose setTimeout and setInterval THROW (the worker's `ticks` interval stays as a
// recorded pacing stub: a counter a person reads, deciding nothing). The harness fakes only what the waits cross: Web
// Locks (granted in queue order, released when an agent ends), BroadcastChannel, SharedWorker ports (deliverable one
// host turn later, held while the worker freezes) and an in-memory owner-epoch counter. Each red names the wait it burns:
// the 1500 ms ownerEpoch race, the 20 s probe bound, the BroadcastChannel poll, the 100 ms event-log sleep, the 3 s
// lifecycle race and its 50 ms poll, and the owner-death reconnect ladder (3 s ping bound, 250 ms sleeps, 15 tries).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { webcrypto } from "node:crypto";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "capability-probe");
const src = (f) => readFileSync(join(DIR, f), "utf8");
const turn = () => new Promise((res) => setImmediate(res));
const EMPTY_WASM = new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]);
/** One step of a wait: a trip through the helper threads that carry the probe's digests and compiles, so a loaded host slows the step and the work alike. */
const step = async () => { await Promise.all([webcrypto.subtle.digest("SHA-256", EMPTY_WASM), WebAssembly.compile(EMPTY_WASM)]); await turn(); };
/** Steps pass until the reading holds; a count of steps, never a clock, bounds the harness itself. */
async function until(pred, what, steps = 4000) {
  for (let i = 0; i < steps; i++) { if (pred()) return; await step(); }
  assert.fail(`never held: ${what}`);
}

function house() {
  const clockCalls = [];
  const spy = (name) => () => { clockCalls.push(name); throw new Error(`clock decides: ${name}`); };

  // ---- Web Locks, one manager for the origin ----
  const held = new Map(), queue = new Map();
  const grant = (name, req) => {
    const h = { agent: req.agent }; held.set(name, h);
    Promise.resolve().then(() => req.cb({ name })).then((v) => { release(name, h); req.resolve(v); }, (e) => { release(name, h); req.reject(e); });
  };
  const release = (name, h) => {
    if (held.get(name) !== h) return;
    held.delete(name);
    const q = queue.get(name); if (q?.length) grant(name, q.shift());
  };
  const endAgent = (agent) => {
    for (const [name, q] of queue) queue.set(name, q.filter((r) => r.agent !== agent));
    for (const [name, h] of [...held]) if (h.agent === agent) release(name, h);
  };
  const locksFor = (agent) => ({
    request(name, a, b) {
      const opts = typeof a === "function" ? {} : a, cb = typeof a === "function" ? a : b;
      return new Promise((resolve, reject) => {
        const req = { agent, cb, resolve, reject };
        if (!held.has(name)) return grant(name, req);
        if (opts.ifAvailable) return void Promise.resolve().then(() => cb(null)).then(resolve, reject);
        const q = queue.get(name) ?? []; q.push(req); queue.set(name, q);
      });
    },
    query: async () => ({ held: [...held.keys()].map((name) => ({ name })), pending: [...queue].flatMap(([name, q]) => q.map(() => ({ name }))) }),
  });

  // ---- BroadcastChannel across every agent ----
  const channels = new Set();
  const bcClass = (agent) => class {
    constructor(name) { this.name = name; this.agent = agent; this.onmessage = null; channels.add(this); }
    postMessage(data) { for (const c of channels) if (c !== this && c.name === this.name) setImmediate(() => { if (c.agent.alive !== false) c.onmessage?.({ data }); }); }
    close() { channels.delete(this); }
  };

  // ---- SharedWorker instances by name ----
  const epochs = new Map();
  const instances = new Map();
  const deliver = (port, data) => {
    const a = port.agent; if (!a.alive) return;
    if (a.frozen) { a.frozenQ.push(() => deliver(port, data)); return; }
    port.onmessage?.({ data });
  };
  const mkPort = (agent) => { const p = { agent, onmessage: null, other: null, postMessage(data) { const o = p.other; setImmediate(() => deliver(o, data)); }, start() {}, addEventListener() {} }; return p; };
  function spawnWorker(name) {
    const agent = { alive: true, frozen: false, frozenQ: [], name: `sw:${name}` };
    const ctx = {
      crypto: webcrypto, console, WebAssembly,
      navigator: { locks: locksFor(agent) },
      BroadcastChannel: bcClass(agent),
      setTimeout: spy("worker setTimeout"),
      setInterval: () => 0, // PACING kept: `ticks` counts for a person; this stub never fires
      close() { agent.alive = false; instances.delete(name); endAgent(agent); },
    };
    ctx.self = ctx;
    vm.createContext(ctx);
    ctx.importScripts = (f) => {
      vm.runInContext(src(f), ctx, { filename: f });
      ctx.PC.bumpCounter = async (key) => { const v = (epochs.get(key) ?? 0) + 1; epochs.set(key, v); return { detail: `${key} = ${v}`, evidence: { value: v } }; };
    };
    vm.runInContext(src("sw.js"), ctx, { filename: "sw.js" });
    const w = { agent, ctx, freeze() { agent.frozen = true; }, thaw() { agent.frozen = false; const q = agent.frozenQ.splice(0); q.forEach((f) => f()); } };
    instances.set(name, w);
    return w;
  }

  // ---- a page (tab) ----
  function openTab(search = "") {
    const agent = { alive: true, frozen: false, frozenQ: [], name: "tab" };
    const els = {};
    const el = (id) => ({ id, textContent: "", value: "", disabled: false, dataset: {}, className: "", handlers: {}, firstChild: null,
      addEventListener(t, f) { (this.handlers[t] ??= []).push(f); }, append() {}, remove() {}, select() {} });
    const posted = [];
    const ctx = {
      console, crypto: webcrypto, performance, URLSearchParams, TextEncoder, TextDecoder, WebAssembly, btoa, isSecureContext: true,
      location: { search, origin: "http://probe", host: "probe" },
      navigator: { userAgent: "harness", locks: locksFor(agent) },
      document: { getElementById: (id) => (els[id] ??= el(id)), createElement: (t) => el(t), addEventListener() {}, visibilityState: "visible", wasDiscarded: false },
      matchMedia: () => ({ matches: false }),
      indexedDB: { open() { throw Object.assign(new Error("no IndexedDB in the harness"), { name: "NotSupported" }); } },
      fetch: async (_u, init) => { posted.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ file: `${posted.length}.json` }) }; },
      BroadcastChannel: bcClass(agent),
      Worker: class { constructor() { throw Object.assign(new Error("no dedicated worker in the harness"), { name: "NotSupported" }); } },
      SharedWorker: class {
        constructor(url, opts) {
          if (url !== "sw.js") throw Object.assign(new Error(`${url} not in the harness`), { name: "NotSupported" });
          const w = instances.get(opts.name) ?? spawnWorker(opts.name);
          const page = mkPort(agent), worker = mkPort(w.agent); page.other = worker; worker.other = page;
          this.port = page;
          setImmediate(() => { if (w.agent.alive) w.ctx.onconnect({ ports: [worker] }); });
        }
        addEventListener() {}
      },
      setTimeout: spy("page setTimeout"), setInterval: spy("page setInterval"), clearInterval() {},
      addEventListener() {},
    };
    ctx.window = ctx; ctx.self = ctx;
    vm.createContext(ctx);
    vm.runInContext(src("worker-common.js"), ctx, { filename: "worker-common.js" });
    vm.runInContext(src("app.js"), ctx, { filename: "app.js" });
    const click = (id) => (els[id]?.handlers.click ?? []).forEach((f) => f());
    return { ctx, els, posted, click, report: () => ctx.__probe.report };
  }

  return { clockCalls, openTab, instances, holdLock: (name) => { let free; const agent = { name: "outside" }; locksFor(agent).request(name, () => new Promise((r) => { free = r; })); return () => free(); } };
}

test("RED: the SharedWorker answers ping while the epoch waits on a prior owner's lock, and `epoch` holds until the count lands (no 1500 ms race)", async () => {
  const h = house();
  const free = h.holdLock("probe-owner-lifetime");
  const tab = h.openTab();
  // A bare ping through the tab's own endpoint: the record says pending; no timer guesses a null.
  let pong = null, counted = null;
  const sw = new tab.ctx.SharedWorker("sw.js", { name: "probe-shared" });
  const ask = (cmd, set) => { const id = Math.random(); sw.port.onmessage = (e) => { if (e.data.id === id) set(e.data); }; sw.port.postMessage({ cmd, id }); };
  ask("ping", (r) => { pong = r; });
  await until(() => pong !== null, "a ping reply while the owner-lifetime lock stands held");
  assert.equal(pong.epochState, "pending");
  assert.equal(pong.ownerEpoch, null);
  ask("epoch", (r) => { counted = r; });
  for (let i = 0; i < 50; i++) await turn();
  assert.equal(counted, null, "epoch holds while the prior owner keeps the lock");
  free();
  await until(() => counted !== null, "the epoch reply once the prior owner lets go");
  assert.equal(counted.epochState, "counted");
  assert.equal(typeof counted.ownerEpoch, "number");
  assert.deepEqual(h.clockCalls, []);
});

test("RED: a whole run reads granted where the old bounds and polls stood (probe bound, BroadcastChannel poll, event-log sleep)", async () => {
  const h = house();
  const tab = h.openTab();
  tab.click("run");
  await until(() => tab.report()?.kind === "probe" && tab.report().partial === false, "the final probe report");
  const byId = Object.fromEntries(Object.values(tab.report().groups).flat().map((p) => [p.id, p]));
  for (const id of ["session.sharedworker", "session.broadcastchannel", "session.locks-sharedworker", "lifecycle.sharedworker-event-log"]) {
    assert.equal(byId[id]?.verdict, "granted", `${id}: ${byId[id]?.detail}`);
  }
  assert.equal(byId["session.sharedworker"].evidence.epochState, "counted");
  assert.ok(byId["lifecycle.sharedworker-event-log"].evidence.events >= 2, "the run event landed before the read");
  assert.deepEqual(h.clockCalls, []);
});

test("RED: the lifecycle check reports on the worker's answers, holds while the worker freezes, and the next tap ends it; a late reply lands nowhere", async () => {
  const h = house();
  const tab = h.openTab();
  tab.click("lifecycle");
  await until(() => tab.report()?.kind === "lifecycle" && tab.report().pending === false, "a settled lifecycle report");
  assert.equal(tab.report().nonces.at(-1).final, "replied");
  assert.equal(tab.posted.filter((r) => r.kind === "lifecycle").length, 1);

  const w = h.instances.get("probe-shared");
  w.freeze();
  tab.click("lifecycle");
  await until(() => tab.report()?.pending === true, "the pending report while the worker freezes");
  for (let i = 0; i < 50; i++) await turn();
  assert.equal(tab.report().pending, true, "no clock ends the hold");
  assert.match(tab.els.waits.textContent, /lifecycle answers/, "the wait names what it awaits");
  const frozenNonce = tab.report().nonces.at(-1).nonce;

  tab.click("lifecycle"); // the next tap ends the held check
  await until(() => tab.posted.filter((r) => r.kind === "lifecycle").length === 2, "the ended check posts without its answers");
  const ended = tab.posted.filter((r) => r.kind === "lifecycle")[1];
  assert.match(ended.sharedWorkerError, /^EndedByPerson/);
  w.thaw();
  await until(() => tab.posted.filter((r) => r.kind === "lifecycle").length === 3, "the third check settles once the worker thaws");
  const last = tab.posted.filter((r) => r.kind === "lifecycle")[2];
  assert.equal(last.nonces.find((n) => n.nonce === frozenNonce).final, "no-reply-before-next-check", "the late reply lands nowhere");
  assert.equal(last.nonces.at(-1).final, "replied");
  assert.deepEqual(h.clockCalls, []);
});

test("RED: owner death holds on the old instance's lock, then compares instance and epoch records once (no reconnect ladder); the other tab follows", async () => {
  const h = house();
  const a = h.openTab(), b = h.openTab();
  a.click("run");
  await until(() => a.report()?.partial === false, "tab A's run");
  a.click("kill");
  await until(() => a.report()?.kind === "owner-death", "the owner-death report");
  const d = a.report();
  assert.equal(d.instanceChanged, true, JSON.stringify(d.after));
  assert.equal(d.epochAdvanced, true, `${d.before.ownerEpoch} -> ${d.after.ownerEpoch}`);
  b.click("lifecycle");
  await until(() => b.report()?.kind === "lifecycle" && b.report().pending === false, "tab B's lifecycle report");
  assert.equal(b.report().ownerChanges.some((c) => c.replaced), true, "tab B reconnected to the new owner by itself");
  assert.equal(b.report().instanceId, d.after.instanceId);
  assert.deepEqual(h.clockCalls, []);
});
