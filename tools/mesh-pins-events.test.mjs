// mesh-pins-events — a pin's wait holds on the service's own log, never on an attempt count: each line the service prints
// owes one read of its founded store, the read that finds the key ends the hold, and a service that leaves ends it too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { followLogs, heldRead, waitForKey } from "./mesh-pins.mjs";

const KEY = "ab".repeat(32);
const turn = () => new Promise((r) => setImmediate(r));

/** A follow a test drives by hand: `line()` speaks one event, `end()` ends the follow. */
function handFollow() {
  let onLine = () => {}, end = () => {}, stopped = 0, stood = 0;
  const follow = (hear) => { stood += 1; onLine = hear; return { ended: new Promise((r) => { end = r; }), stop: () => { stopped += 1; } }; };
  return { follow, line: () => onLine(), end: () => end(), stopped: () => stopped, stood: () => stood };
}

test("RED: ninety silent reads once ended the wait; now a key that founds after any number of quiet turns still lands on its line", async () => {
  const f = handFollow();
  let founded = false, reads = 0;
  const waiting = waitForKey("herm-source", { follow: f.follow, keyOf: () => { reads += 1; return founded ? KEY : null; } });
  // Far more host turns than the old ninety attempts, and no timer: the hold neither reads again nor gives up.
  const timers = [];
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (...a) => { timers.push(a); return realTimeout(...a); };
  try {
    for (let i = 0; i < 200; i++) await turn();
    assert.equal(reads, 1, "one read as the follow stood, none while the service said nothing");
    assert.equal(timers.length, 0, "no timer paces the wait");
    f.line();
    await turn();
    assert.equal(reads, 2, "a line that found no key owes one read and no more");
    founded = true;
    f.line();
    assert.equal(await waiting, KEY);
    assert.equal(reads, 3);
    assert.equal(f.stopped(), 1, "the follow stops once the key reads");
  } finally { globalThis.setTimeout = realTimeout; }
});

test("the follow stands before the first read, so a key founded between them still reads", async () => {
  const order = [];
  const f = handFollow();
  const key = await waitForKey("herm-relay", { follow: (hear) => { order.push("follow"); return f.follow(hear); }, keyOf: () => { order.push("read"); return KEY; } });
  assert.equal(key, KEY);
  assert.deepEqual(order, ["follow", "read"]);
});

test("a service that leaves before it founds ends the hold by name, after one last read", async () => {
  const f = handFollow();
  let reads = 0;
  const waiting = waitForKey("lararium-a", { follow: f.follow, keyOf: () => { reads += 1; return null; } });
  await turn();
  f.end();
  await assert.rejects(waiting, /lararium-a left before it founded a vessel key/);
  assert.equal(reads, 2);
});

test("lines that land mid-read owe exactly one more read", async () => {
  const f = handFollow();
  let release = () => {}, reads = 0;
  const read = async () => { reads += 1; if (reads === 1) await new Promise((r) => { release = r; }); return reads >= 2 ? "there" : null; };
  const waiting = heldRead({ follow: f.follow, read, done: (v) => v !== null });
  await turn();
  f.line(); f.line(); f.line();
  release();
  const held = await waiting;
  assert.deepEqual({ ok: held.ok, reads: held.reads }, { ok: true, reads: 2 });
});

test("followLogs asks compose for a follow of the named services, hears both streams, and ends with the child", async () => {
  const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), kill: (sig) => { child.killed = sig; } });
  let asked = null, heard = 0;
  const sub = followLogs(["herm-relay-2"], { since: "2026-01-01T00:00:00Z", run: (args) => { asked = args; return child; } })(() => { heard += 1; });
  assert.deepEqual(asked.slice(-6), ["logs", "--follow", "--no-color", "--since", "2026-01-01T00:00:00Z", "herm-relay-2"]);
  child.stdout.emit("data", "a line\n");
  child.stderr.emit("data", "another\n");
  assert.equal(heard, 2);
  sub.stop();
  assert.equal(child.killed, "SIGTERM");
  child.emit("close", 0);
  await sub.ended;
});
