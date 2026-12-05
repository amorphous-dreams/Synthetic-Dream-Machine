// landing-laws — the laws a landing learned, each proved here (the merge doors' own tests prove how they call them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { resolveByStage, takeGenesisWhole, takeLanding } from "./landing-laws.mjs";

test("takeGenesisWhole: genesis paths ride one checkout of the side's tree, and the rest comes back", () => {
  const calls = [];
  const rest = takeGenesisWhole((a) => { calls.push(a.join(" ")); return { status: 0 }; }, ["genesis/a", "tools/x"], "HEAD");
  assert.deepEqual(rest, ["tools/x"]);
  assert.deepEqual(calls, ["checkout HEAD -- genesis", "add -A genesis"]);
  assert.deepEqual(takeGenesisWhole(() => { throw new Error("no spawn"); }, ["tools/x"], "HEAD"), ["tools/x"]);
  assert.equal(takeGenesisWhole(() => ({ status: 1 }), ["genesis/a"], "HEAD"), null);
});

test("resolveByStage over a real merge: theirs wins, ours-only stands", () => {
  const dir = mkdtempSync(join(tmpdir(), "stage-law-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe" }).toString();
  const put = (f, t) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); };
  const g = (args) => { try { git(...args); return { status: 0 }; } catch { return { status: 1 }; } };
  try {
    git("init", "-q", "-b", "main"); git("config", "user.name", "t"); git("config", "user.email", "t@x.test");
    put("both.json", "base\n"); put("oursonly.json", "base\n");
    git("add", "."); git("commit", "-qm", "base"); git("checkout", "-qb", "other");
    put("both.json", "theirs\n"); git("rm", "-q", "oursonly.json"); git("commit", "-qam", "other");
    git("checkout", "-q", "main"); put("both.json", "ours\n"); put("oursonly.json", "ours edit\n"); git("commit", "-qam", "ours");
    assert.throws(() => git("-c", "merge.renames=false", "merge", "other"));
    const conflicted = git("diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean).sort();
    assert.deepEqual(conflicted, ["both.json", "oursonly.json"]);
    assert.equal(resolveByStage(g, conflicted), null);
    assert.equal(readFileSync(join(dir, "both.json"), "utf8"), "theirs\n");
    assert.equal(readFileSync(join(dir, "oursonly.json"), "utf8"), "ours edit\n");
    assert.equal(git("diff", "--name-only", "--diff-filter=U").trim(), "");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("resolveByStage: a path no side holds leaves by rm; a refusal names its command and stops", () => {
  const calls = [];
  const git = (a) => { calls.push(a.join(" ")); return { status: a[0] === "cat-file" ? 1 : 0 }; };
  assert.equal(resolveByStage(git, ["gone.json"]), null);
  assert.deepEqual(calls, ["cat-file -e :3:gone.json", "cat-file -e :2:gone.json", "rm -q -- gone.json"]);
  const refuses = (a) => ({ status: a[0] === "checkout" ? 1 : 0 });
  assert.match(resolveByStage(refuses, ["a", "b"]), /checkout --theirs -- a refused over a/);
});

test("takeLanding: one landing holds the file; a second waits for the release, and a dead holder forfeits", () => {
  const dir = mkdtempSync(join(tmpdir(), "landing-lock-"));
  const file = join(dir, "sub", "wave-landing.lock");
  try {
    const release = takeLanding(file, "wave/aaa-1");
    let t = 0, slept = 0;
    const waiter = { alive: () => true, now: () => t, sleep: (ms) => { t += ms; slept++; if (slept === 2) release(); }, pollMs: 1000 };
    const second = takeLanding(file, "wave/bbb-1", waiter);
    assert.equal(slept, 2, "the second landing waited until the first released");
    assert.equal(JSON.parse(readFileSync(file, "utf8")).holder, "wave/bbb-1");
    second();
    assert.ok(!existsSync(file));
    writeFileSync(file, JSON.stringify({ pid: 2 ** 22 + 7, holder: "dead/1" }));
    takeLanding(file, "wave/ccc-1", { alive: () => false })();
    assert.ok(!existsSync(file));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("takeLanding: a living holder keeps the lock across any number of polls; its death frees it", () => {
  const dir = mkdtempSync(join(tmpdir(), "landing-lock-"));
  const file = join(dir, "wave-landing.lock");
  try {
    takeLanding(file, "wave/aaa-1");
    let polls = 0;
    const release = takeLanding(file, "wave/bbb-1", { alive: () => polls < 500, sleep: () => { polls++; }, pollMs: 1000 });
    assert.equal(polls, 500, "the waiter polled while the holder lived, with no deadline");
    assert.match(readFileSync(file, "utf8"), /wave\/bbb-1/);
    release();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the merge doors load with no build: the laws' core rides in as source, never through a dist", () => {
  const root = new URL("..", import.meta.url).pathname;
  for (const f of ["tools/door.mjs", "tools/bench-hand.mjs", "tools/wave.mjs", "tools/landing-laws.mjs"]) {
    assert.ok(!/dist\/landing-laws/.test(readFileSync(join(root, f), "utf8")), `${f} reads the core through a dist`);
  }
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", 'await import("./tools/door.mjs"); await import("./tools/bench-hand.mjs"); const m = await import("./tools/landing-laws.mjs"); if (typeof m.takeLanding !== "function") process.exit(2);'], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
