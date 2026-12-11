/**
 * browser-weld page waits — every weld wait ends on the page's own event and on nothing else: a page alive and silent
 * leaves the wait pending, and the page's error, crash or close ends it. No clock turns silence into a verdict.
 * A fake page stands in for Playwright's: no browser, no web surface.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { awaitPage, waitForWitness } from "./browser-weld/page-wait.mjs";
import { summarizeWireMessage } from "./browser-weld/worker-trace.mjs";

/** A fake page: `waitForFunction` answers what `answer(call)` gives (a value, or never), honouring its timeout. */
function fakePage(answer) {
  const listeners = { pageerror: new Set(), console: new Set(), crash: new Set(), close: new Set() };
  let calls = 0;
  return {
    calls: () => calls,
    on: (ev, fn) => listeners[ev].add(fn),
    off: (ev, fn) => listeners[ev].delete(fn),
    fire: (ev, arg) => { for (const fn of [...listeners[ev]]) fn(arg); },
    listening: (ev) => listeners[ev].size,
    waitForFunction: (_fn, arg, { timeout }) => new Promise((resolve, reject) => {
      const n = calls++;
      const value = answer(n, arg);
      if (value !== undefined) { setTimeout(() => resolve({ jsonValue: async () => value }), value?.delay ?? 0); return; }
      if (timeout > 0) setTimeout(() => { const e = new Error(`page.waitForFunction: Timeout ${timeout}ms exceeded.`); e.name = "TimeoutError"; reject(e); }, timeout);
    }),
  };
}
/** Whether a promise still stands pending once every queued turn has run. */
async function pending(promise) {
  const mark = Symbol("pending");
  const seen = await Promise.race([promise, new Promise((r) => setImmediate(() => r(mark)))]);
  return seen === mark;
}

test("CONTROL: the page's verdict ends the wait with its value; a page error ends it at once by name", async () => {
  assert.deepEqual(await awaitPage(fakePage(() => ({ done: "<p data-lar-rid>" })), () => false, undefined, { what: "x" }), { value: "<p data-lar-rid>" });
  const page = fakePage(() => undefined);
  const waiting = awaitPage(page, () => false, undefined, { what: "x" });
  page.fire("pageerror", new Error("boom"));
  assert.deepEqual(await waiting, { refused: "x — pageerror: boom" });
});



test("RED: the unknown probe reads the control-result alone; the worker's console line ends nothing", async () => {
  // Every refusal on the return leg reaches the page as a lar:control-result carrying its reason, so a console line
  // stands as testimony beside it, never as the W3 verdict. A page that only logs the refusal stays silent here: the
  // wait holds until the page closes, which answers false and lets every listener go.
  const page = fakePage(() => undefined);
  const waiting = waitForWitness(page, 'unknown', 0, 'ghost', undefined);
  page.fire('console', { text: () => '[wiki-worker] stale-target: ghost' });
  assert.equal(await pending(waiting), true, "a console line must not end the unknown witness");
  page.fire('close');
  assert.equal(await waiting, false);
  assert.equal(page.listening('console'), 0);
});

test('unknown probe reads the real page predicate and correlates the verdict by event id', async () => {
  const up = { ...summarizeWireMessage({ t: 'control-event', surface: 'story', ev: {
    type: 'lar:control-event', eventId: 'ask-1', renderId: 'ghost' } }), direction: 'to-worker', workerId: 'w1' };
  const result = (eventId, status) => ({ ...summarizeWireMessage({ t: 'control-result', surface: 'story', result: {
    type: 'lar:control-result', eventId, renderId: 'ghost', status } }), direction: 'from-worker', workerId: 'w1' });
  const evaluate = (events, page = fakePage(() => undefined)) => {
    page.waitForFunction = async (fn, arg) => {
      const value = runInNewContext(`(${fn.toString()})(arg)`, {
        arg, window: { __weldWorkerTrace: { events } },
        document: { querySelectorAll: () => [], querySelector: () => null },
      });
      // Playwright keeps waiting when the predicate returns false.
      return value ? { jsonValue: async () => value } : new Promise(() => {});
    };
    return waitForWitness(page, 'unknown', 0, 'ghost', undefined);
  };
  assert.equal(await evaluate([up, result('ask-1', 'stale-target')]), true);
  assert.equal(await evaluate([up, result('ask-1', 'applied')]), false, 'an unknown id must never apply');
  assert.equal(await evaluate([up, result('ask-1', 'refused')]), false, 'a refusal by another reason names a misrouted probe, not a stale target');
  const page = fakePage(() => undefined);
  const misrouted = evaluate([up, result('other-ask', 'stale-target')], page);
  assert.equal(await pending(misrouted), true, 'another request cannot answer the probe');
  page.fire('close');
  assert.equal(await misrouted, false);
});

