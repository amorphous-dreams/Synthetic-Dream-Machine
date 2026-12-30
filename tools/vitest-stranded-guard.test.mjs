// vitest-stranded-guard.test — the guard against the real runner: a stranded test ends by name and every sound one passes, a
// live one gets witnessed until a hand ends its worker, and a vitest that moved the counted frames reads red by name.
// Each case waits on a word, a file or an exit, and none on a span of time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const HOST = at("../packages/lararium-memetic-frame");

/** Run the package's own vitest over `files`; `heard` hands each output chunk to the case as it lands. */
async function run(files, { env = {}, execArgv = [], heard = () => {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "stranded-guard-"));
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
    // The one-millisecond limits: the plugin's 0 takes their place, or every case that waits reads red.
    // The slow import: the transform answers once the worker's emptied loop has written its word.
    writeFileSync(join(root, "vitest.config.mjs"), `
      import { existsSync, watch } from "node:fs";
      import { stillRunning } from ${JSON.stringify(at("vitest-still-running.mjs"))};
      const emptied = () => new Promise((done) => {
        const file = ${JSON.stringify(join(root, "emptied"))};
        const seen = () => { if (existsSync(file)) { w.close(); done(); } };
        const w = watch(${JSON.stringify(root)}, seen); seen();
      });
      export default {
        root: ${JSON.stringify(root)}, cacheDir: ${JSON.stringify(join(root, ".cache"))}, server: { fs: { strict: false } },
        plugins: [stillRunning(), { name: "slow-import", async transform(_code, id) { if (id.includes("held-back")) await emptied(); return null; } }],
        test: { include: ["*.test.mjs"], testTimeout: 1, hookTimeout: 1, maxWorkers: 2, execArgv: ${JSON.stringify(execArgv)} },
      };`);
    const results = join(root, "results.jsonl");
    const child = spawn("pnpm", ["exec", "vitest", "run", "--config", join(root, "vitest.config.mjs"), "--reporter=verbose"], { cwd: HOST, env: { ...process.env, NO_COLOR: "1", LAR_TEST_RESULTS: results, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    for (const from of [child.stdout, child.stderr]) from.on("data", (b) => { out += b; heard(out); });
    const code = await new Promise((done) => child.on("close", done));
    const lines = readFileSync(results, "utf8").trim().split("\n").map((line) => JSON.parse(line));
    const states = Object.fromEntries(lines.filter((l) => l.at === "end").map((l) => [l.test, l.state]));
    const errors = Object.fromEntries(lines.filter((l) => l.at === "end").map((l) => [l.test, (l.errors ?? []).join("\n")]));
    return { code, out, lines, states, errors };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

const SOUND = `
import { test, expect } from "vitest";
import { spawn } from "node:child_process";
import { scrypt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { BroadcastChannel, Worker } from "node:worker_threads";
test("an import the runner answers after the loop emptied", async () => {
  const say = () => writeFileSync(new URL("./emptied", import.meta.url), "");
  process.once("beforeExit", say);
  expect((await import("./held-back.mjs")).x).toBe(3);
});
test("an unref'd timer", async () => { expect(await new Promise((r) => { setTimeout(() => r(1), 300).unref(); })).toBe(1); });
test("an unref'd child", async () => { const c = spawn(process.execPath, ["-e", "setTimeout(() => process.exit(7), 200)"], { stdio: "ignore" }); c.unref(); expect(await new Promise((r) => c.on("exit", r))).toBe(7); });
test("an unref'd worker", async () => { const w = new Worker("setTimeout(() => require('node:worker_threads').parentPort.postMessage(1), 200)", { eval: true }); const got = new Promise((r) => w.on("message", r)); w.unref(); expect(await got).toBe(1); await w.terminate(); });
test("unref'd broadcast channels", async () => { const a = new BroadcastChannel("stranded-guard"), b = new BroadcastChannel("stranded-guard"); const got = new Promise((r) => { b.onmessage = (e) => r(e.data); }); a.unref(); b.unref(); a.postMessage(7); expect(await got).toBe(7); a.close(); b.close(); });
test.extend({ lamp: async ({}, use) => { await use("lit"); } })("a file that extends test with fixtures", ({ lamp }) => { expect(lamp).toBe("lit"); });
test("a key off the thread", async () => { expect((await new Promise((r, j) => scrypt("a", "b", 32, (e, k) => (e ? j(e) : r(k))))).length).toBe(32); });
`;

const STRANDED = `
import { afterEach, describe, beforeEach, test, expect } from "vitest";
import { spawn } from "node:child_process";
let tidied = 0; afterEach(() => { tidied++; });
const never = () => new Promise(() => {});
test("stranded", async () => { await never(); });
test("its afterEach ran", () => { expect(tidied).toBe(1); });
test("stranded to a child already gone", async () => { const c = spawn(process.execPath, ["-e", ""]); await new Promise((r) => c.on("message", r)); });
test.concurrent("stranded beside a sound one", async () => { await never(); });
test.concurrent("sound beside a stranded one", async ({ expect }) => { expect(await new Promise((r) => setTimeout(() => r(1), 200))).toBe(1); });
describe("a stranded hook", () => { beforeEach(never); test("behind it", () => { expect(1).toBe(1); }); });
test("last", () => { expect(1).toBe(1); });
`;

test("a sound test passes whatever wakes it, a runner call past an emptied loop included", async () => {
  const { code, states, out } = await run({ "sound.test.mjs": SOUND, "held-back.mjs": "export const x = 3;\n" });
  assert.equal(code, 0, out);
  assert.equal(Object.keys(states).length, 7);
  assert.deepEqual(new Set(Object.values(states)), new Set(["passed"]));
});

test("a stranded test ends by name with no limit standing, and every test after it runs", async () => {
  const { states, errors, out } = await run({ "stranded.test.mjs": STRANDED });
  assert.deepEqual(states, {
    "stranded": "failed", "its afterEach ran": "passed", "stranded to a child already gone": "failed",
    "stranded beside a sound one": "failed", "sound beside a stranded one": "passed", "a stranded hook > behind it": "failed", "last": "passed",
  }, out);
  assert.match(errors["stranded"], /nothing left can wake the test "stranded"/);
  assert.match(errors["a stranded hook > behind it"], /nothing left can wake a hook around the test "behind it"/);
});

test("a stuck test that holds a live server and a child gets named with what it holds; a hand ends its worker and the rest keep their results", async () => {
  const stuck = `
    import { spawn } from "node:child_process";
    import { createServer } from "node:net";
    import { test } from "vitest";
    test("holds a port", async () => { spawn(process.execPath, ["-e", "process.stdin.resume() // ends with its parent"]); const s = createServer(); await new Promise((r) => s.listen(0, "127.0.0.1", r)); console.log("worker pid=" + process.pid); await new Promise(() => {}); });
    test("behind it", () => {});`;
  let ended = false;
  const { lines, states, out, code } = await run({ "stuck.test.mjs": stuck, "other.test.mjs": `import { test, expect } from "vitest"; test("other", () => { expect(1).toBe(1); });` }, {
    env: { LAR_TEST_LOOK_MS: "200" },
    heard(so_far) {
      const pid = /worker pid=(\d+)/.exec(so_far)?.[1];
      if (ended || !pid || !/still running: .*stuck\.test\.mjs > holds a port, since \S+Z, holds: child pid \d+ \(.*ends with its parent\), .*TCPServerWrap/.test(so_far)) return;
      ended = true;
      process.kill(Number(pid));
    },
  });
  assert.ok(ended, out);
  assert.notEqual(code, 0);
  assert.equal(states["other"], "passed", out);
  const begun = lines.filter((l) => l.at === "start").map((l) => l.test);
  assert.deepEqual(begun.filter((t) => !(t in states)), ["holds a port"], "a start with no end names the unfinished test");
});

test("a look that lands in a slow teardown turns no sound test red", async () => {
  const slow = `
    import { afterEach, test } from "vitest";
    afterEach(async () => { await new Promise((r) => setTimeout(r, 400)); });
    test("a body that ends at once", () => {});`;
  const { code, states, out } = await run({ "slow.test.mjs": slow }, { env: { LAR_TEST_LOOK_MS: "50" } });
  assert.deepEqual(states, { "a body that ends at once": "passed" }, out);
  assert.equal(code, 0, out);
});

test("a teardown that hangs on a live server gets named with what it holds", async () => {
  const stuck = `
    import { createServer } from "node:net";
    import { afterEach, test } from "vitest";
    afterEach(async () => { const s = createServer(); await new Promise((r) => s.listen(0, "127.0.0.1", r)); console.log("worker pid=" + process.pid); await new Promise(() => {}); });
    test("a body that ended", () => {});`;
  let ended = false, named = false;
  const { out } = await run({ "teardown.test.mjs": stuck }, {
    env: { LAR_TEST_LOOK_MS: "200" },
    heard(so_far) {
      const pid = /worker pid=(\d+)/.exec(so_far)?.[1];
      const looks = so_far.match(/still running: .*teardown\.test\.mjs > a body that ended, since .*/g) ?? [];
      named ||= looks.some((l) => /holds: .*TCPServerWrap/.test(l));
      // Ten looks with no word end the case red by name, or it would hang with the teardown it watches.
      if (ended || !pid || (!named && looks.length < 10)) return;
      ended = true;
      process.kill(Number(pid));
    },
  });
  assert.ok(named, out);
});

// THE PINS on what vitest promises nobody. A preload stands in for a bump.
const preload = (text) => [`--import=data:text/javascript,${encodeURIComponent(text)}`];
const ONE = { "one.test.mjs": `import { test, expect } from "vitest"; test("one", () => { expect(1).toBe(1); });` };

test("PIN: frames the count no longer reads fail the file by name", async () => {
  const { code, out } = await run(ONE, { execArgv: preload("const own = process._send; Object.defineProperty(process, '_send', { get: () => own, set() {} });") });
  assert.notEqual(code, 0);
  assert.match(out, /\[vitest-stranded-guard\] vitest moved its runner calls: 0 counted out/);
});

test("PIN: a worker with no forks channel fails the file by name", async () => {
  const { code, out } = await run(ONE, { execArgv: preload("const own = process._send; const send = process.send.bind(process); process.send = (...a) => { process._send = own; try { return send(...a); } finally { delete process._send; } }; delete process._send;") });
  assert.notEqual(code, 0);
  assert.match(out, /\[vitest-stranded-guard\] this worker carries no forks channel to count/);
});

const FALLEN = `
import { beforeAll, describe, expect, test } from "vitest";
test("counts apples", () => { expect(2, "three apples were promised").toBe(3); });
describe("a stage", () => { beforeAll(() => { throw new Error("the stage never stood"); }); test("plays on it", () => {}); });
`;

test("a red says its reason as it falls, a setup's too, before the runner's own closing list", async () => {
  const { out, code } = await run({ "fallen.test.mjs": FALLEN });
  assert.notEqual(code, 0);
  const closing = out.search(/Failed (Suites|Tests)/);
  assert.ok(closing > 0, "CONTROL: the runner closes with its own list");
  for (const said of [/fell: \S*fallen\.test\.mjs > counts apples: .*three apples were promised/, /fell: \S*fallen\.test\.mjs > a stage, its setup: the stage never stood/]) {
    const at = out.search(said);
    assert.ok(at >= 0 && at < closing, `${said} stands before the closing list:\n${out.slice(0, 3000)}`);
  }
});

test("a sound run says nothing fell", async () => {
  const { out, code } = await run({ "sound.test.mjs": `import { test } from "vitest"; test("stands", () => {});` });
  assert.equal(code, 0, out);
  assert.ok(!out.includes("fell: "), out);
});
