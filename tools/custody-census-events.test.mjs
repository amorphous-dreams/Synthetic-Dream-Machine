// custody-census-events — the census witness reads its daemon's standing from the daemon's own output and exit, never
// from a paced look: a silent, live daemon stays pending, a chunk that completes the standing line settles it, and an
// exit before the line refuses with the log's tail.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mock, test } from "node:test";
import { daemonReads } from "./custody-census-witness.mjs";

const turns = async (n = 50) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const stood = (log) => log.includes("phase → live");
const child = (code) => {
  const c = spawn(process.execPath, ["-e", code], { stdio: ["pipe", "pipe", "pipe"] });
  let log = "";
  c.stdout.on("data", (d) => { log += String(d); });
  c.stderr.on("data", (d) => { log += String(d); });
  return { c, read: () => log, exited: new Promise((r) => c.once("exit", r)) };
};

test("RED no interval and no timer arms; a silent daemon stays pending; the standing line split over two chunks settles it", async () => {
  const timers = mock.method(globalThis, "setTimeout");
  const intervals = mock.method(globalThis, "setInterval");
  try {
    // The daemon writes one half of its line per byte it reads on stdin, so the test alone decides when each lands.
    const d = child("const parts=['boot\\nphase → ','live\\n']; process.stdin.on('data', () => { process.stdout.write(parts.shift() ?? ''); });");
    let settled = false;
    const wait = daemonReads(d.c, d.read, stood).then(() => { settled = true; });
    await turns();
    assert.equal(settled, false, "silence settles nothing");
    d.c.stdin.write("1");
    while (!d.read().includes("phase → ")) await turns(5);
    await turns();
    assert.equal(settled, false, "half a line settles nothing");
    d.c.stdin.write("2");
    await wait;
    assert.equal(settled, true);
    assert.equal(timers.mock.callCount(), 0);
    assert.equal(intervals.mock.callCount(), 0);
    d.c.kill("SIGKILL"); await d.exited;
  } finally { timers.mock.restore(); intervals.mock.restore(); }
});

test("a daemon that leaves before it stands refuses, carrying its exit and its log's tail", async () => {
  const d = child("console.error('the store claim refused'); process.exit(7)");
  await assert.rejects(daemonReads(d.c, d.read, stood), /daemon exited 7 before live:[\s\S]*the store claim refused/);
});

test("a daemon that already left when the wait begins still refuses; one that never starts names why", async () => {
  const d = child("process.exit(3)");
  await d.exited;
  await assert.rejects(daemonReads(d.c, d.read, stood), /daemon exited 3 before live/);
  const none = spawn("/nonexistent/lares-daemon", []);
  await assert.rejects(daemonReads(none, () => "", stood), /never started|exited/);
});
