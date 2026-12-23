// shell-receipt-events — the shell witnesses wait on events through tools/await-event.mjs, and none of them counts tries.
//
// The household HTTPS, harbor walk and contract witnesses and the container boot each once looped `tries`/`sleep` until a
// file, a log line or a daemon's socket showed. Each now waits on the thing itself: a watched path, a followed log, a
// change in the rendezvous directory. These cases drive the waiter with no clock deciding (each asserts no timer armed
// inside the waiter), then read the four scripts for the loops that left.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Refusal, lineArrives, main, pathStands, retryOnChange } from "./await-event.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const scratch = () => mkdtempSync(join(tmpdir(), "await-event-"));
const turn = () => new Promise((res) => setImmediate(res));

test("RED a file published after the watch stands wakes the wait; directories beneath `under` may arrive later", async () => {
  const root = scratch();
  try {
    const target = join(root, "bags", "crossroads", "docs", "probe.mem");
    let stood = false;
    const waiting = pathStands(target, { under: root }).then(() => { stood = true; });
    for (let i = 0; i < 10; i++) await turn();
    assert.equal(stood, false, "nothing stands yet, and no clock ends the wait");
    mkdirSync(join(root, "bags"));
    for (let i = 0; i < 10; i++) await turn();
    mkdirSync(dirname(target), { recursive: true });
    for (let i = 0; i < 10; i++) await turn();
    assert.equal(stood, false);
    writeFileSync(target, "x");
    await waiting;
    assert.equal(stood, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a file that already stands answers at once", async () => {
  const root = scratch();
  try {
    writeFileSync(join(root, "there"), "x");
    await pathStands(join(root, "there"));
    assert.equal(await main([`file=${join(root, "there")}`]), 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a watched directory that stands absent refuses by name, and the door exits 2", async () => {
  const root = scratch();
  try {
    await assert.rejects(pathStands(join(root, "gone", "x")), (e) => e instanceof Refusal && /the directory .*gone stands absent/.test(e.message));
    await assert.rejects(pathStands(join(root, "x"), { under: join(root, "elsewhere") }), Refusal);
    const run = spawnSync(process.execPath, [join(TOOLS, "await-event.mjs"), `file=${join(root, "gone", "x")}`], { encoding: "utf8" });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /stands absent/);
    assert.equal(spawnSync(process.execPath, [join(TOOLS, "await-event.mjs")], { encoding: "utf8" }).status, 2);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an aborted wait ends with a rejection and leaves no watch standing", async () => {
  const root = scratch();
  try {
    const stop = new AbortController();
    const waiting = pathStands(join(root, "never"), { stop: stop.signal });
    stop.abort();
    await assert.rejects(waiting, /ended before the path stood/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("RED a followed log answers at the line and ends its follower; a follower that closes without the line reads false", async () => {
  // The follower prints one line, then holds its stdin open forever: only the waiter's own end closes it.
  const follower = [process.execPath, "-e", "console.log('boot'); console.error('[lar-gate] the sync gate for Nexus 0xabc stands on /ws/knock'); setInterval(() => {}, 1 << 30);"];
  assert.equal(await lineArrives("the sync gate for Nexus", follower), true);
  assert.equal(await lineArrives("never said", [process.execPath, "-e", "console.log('ACME directory available')"]), false);
  assert.equal(await lineArrives("ACME directory available", [process.execPath, "-e", "process.stdout.write('ACME directory available')"]), true, "a last line without a newline still reads");
  const door = spawnSync(process.execPath, [join(TOOLS, "await-event.mjs"), "line=never said", "--", process.execPath, "-e", "console.log('x')"], { encoding: "utf8" });
  assert.equal(door.status, 1);
  assert.match(door.stderr, /never said/);
});

test("RED a door that answers `nothing stands yet` runs again only on a change in its directory, and its other code ends the wait", async () => {
  const root = scratch();
  try {
    const dir = join(root, "lares-1000");
    const runs = join(root, "runs");
    writeFileSync(runs, "");
    // The door: exit 3 until the socket's name stands, then exit 0. Each run reads the name, then leaves one mark, so a mark says the read is over.
    const door = [process.execPath, "-e", `const fs=require('fs');const stands=fs.existsSync(${JSON.stringify(join(dir, "x.sock"))});fs.appendFileSync(${JSON.stringify(runs)},'r');process.exit(stands?0:3)`];
    let code = null;
    const waiting = retryOnChange(3, dir, door, { under: root }).then((c) => { code = c; });
    const marks = () => readFileSync(runs, "utf8").length;
    const settle = async (n) => { while (marks() < n) await turn(); for (let i = 0; i < 30; i++) await turn(); };
    for (let i = 0; i < 30; i++) await turn();
    assert.equal(marks(), 0, "the directory stands absent: the door has not run and nothing spins");
    mkdirSync(dir);
    await settle(1);
    assert.equal(marks(), 1, "one ask, then a held wait: no change, no second ask");
    assert.equal(code, null);
    writeFileSync(join(dir, "x.sock"), "");
    await waiting;
    assert.equal(code, 0);
    assert.ok(marks() >= 2 && marks() <= 3, `the change earned the next ask (${marks()} runs)`);
    assert.equal(await retryOnChange(3, dir, [process.execPath, "-e", "process.exit(1)"]), 1, "any other code ends the wait at once");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the waiter arms no timer", () => {
  const src = readFileSync(join(TOOLS, "await-event.mjs"), "utf8");
  assert.doesNotMatch(src, /setTimeout|setInterval|Date\.now|performance\.now/);
});

test("RED the four scripts wait on events: no counted tries loop and no sleep paces a wait", () => {
  for (const name of ["household-https-witness.sh", "harbor-walk-witness.sh", "contract-witness.sh", "lararium-container-boot.sh"]) {
    const text = readFileSync(join(TOOLS, name), "utf8");
    assert.doesNotMatch(text, /\btries=/, `${name} counts tries`);
    assert.doesNotMatch(text, /^\s*[^#\n]*\bsleep [0-9.]+/m, `${name} sleeps`);
    assert.match(text, /await-event\.mjs/, `${name} waits through await-event`);
    assert.equal(spawnSync(name === "contract-witness.sh" ? "bash" : "sh", ["-n", join(TOOLS, name)]).status, 0, `${name} parses`);
  }
  assert.ok(existsSync(join(TOOLS, "await-event.mjs")));
});
