// Talos's first cut over real git: an origin, the forge's bare mirror, an arm's pushed branch. The build and the suites ride ports.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { land, gatesOf, headOf, verdictLine, talosWalk, forgeHands } from "./talos-land.mjs";
import { askOf } from "./forge-launch.mjs";

const g = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();

async function world() {
  const root = await mkdtemp(join(tmpdir(), "talos-"));
  const origin = join(root, "origin.git"), work = join(root, "work"), mirror = join(root, "mirror.git"), benches = join(root, "benches");
  await mkdir(benches);
  g(root, "init", "--bare", "-b", "develop", origin);
  g(root, "clone", origin, work);
  g(work, "checkout", "-b", "develop");
  await mkdir(join(work, "packages/alpha/src"), { recursive: true });
  await writeFile(join(work, "packages/alpha/src/a.ts"), "export const a = 1;\n");
  await writeFile(join(work, "README"), "one\n");
  g(work, "add", "-A"); g(work, "commit", "-m", "base"); g(work, "push", "origin", "develop");
  g(root, "init", "--bare", mirror); g(mirror, "remote", "add", "origin", origin);
  // The forge's mirror carries the forge's committer; a runner with no git identity of its own (CI) would refuse the pick.
  g(mirror, "config", "user.name", "talos"); g(mirror, "config", "user.email", "talos@forge");
  const arm = async (branch, files, message = "work") => {
    g(work, "checkout", "-B", branch, "origin/develop");
    for (const [path, text] of Object.entries(files)) { await mkdir(join(work, path, ".."), { recursive: true }); await writeFile(join(work, path), text); }
    g(work, "add", "-A"); g(work, "commit", "-m", message); g(work, "push", "-f", "origin", branch);
    return g(work, "rev-parse", "HEAD");
  };
  const fetch = () => g(mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*");
  return { root, origin, work, mirror, benches, arm, fetch };
}

function hands(w, { red = null } = {}) {
  const real = forgeHands({ mirror: w.mirror, benches: w.benches, provision: async () => {}, refresh: async () => w.fetch(), claim: () => {}, release: () => {} });
  const puts = [], appends = [], ran = [];
  return {
    ...real, puts, appends, ran,
    put: async (title, fields) => { puts.push({ title, fields }); },
    append: async (title, text) => { appends.push({ title, text }); },
    run: async (cmd, args, opts) => { ran.push([cmd, ...args].join(" ")); if (red && [cmd, ...args].join(" ").includes(red)) throw Object.assign(new Error("red"), { stderr: "1 failed" }); },
    scratch: async () => w.root,
    now: () => new Date("2026-12-15T06:30:00Z"),
  };
}
const ask = (about, shrine = "lar:///ha.ka.ba/shrine/spirit/uluwehi") => ({ title: "lar:///ha.ka.ba/memory/land/uluwehi-fold", asked: "x", kind: "land", ask: { about, shrine } });

test("a land ask reads off its record's tag, and a wake still reads as a launch", () => {
  assert.deepEqual(askOf({ title: "t", breath: "ask", asked: "m", tags: "land", about: "bench/p/a.b.c@abc1234", shrine: "s" }), { title: "t", asked: "m", kind: "land", ask: { about: "bench/p/a.b.c@abc1234", shrine: "s" } });
  assert.equal(askOf({ title: "t", breath: "landed", tags: "land" }), null);
  assert.equal(askOf({ title: "t", breath: "ask", tags: "wake", place: "forge-node", cap: "c", prompt: "p", cwd: "/" }).kind, "launch");
});

test("gates follow the paths: touched packages run their suites, witnesses always, tools/ owes a host gate", () => {
  assert.deepEqual(gatesOf(["packages/b/x.ts", "packages/a/y.ts", "packages/a/z.ts", "bags/m.mem"]).packages, ["a", "b"]);
  assert.deepEqual(gatesOf(["bags/m.mem"]).host, []);
  assert.deepEqual(gatesOf(["tools/x.mjs"]).host, ["tools/*.test.mjs"]);
  assert.equal(headOf("bench/p/a.b.c@0123abc").sha, "0123abc");
  assert.equal(headOf("no-sha"), null);
});

test("a green head lands on the trunk, and the verdict lands on the record and in the shrine's talos stream", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/uluwehi/fold.sends.a-double", { "packages/alpha/src/a.ts": "export const a = 2;\n" }, "fold");
    const h = hands(w);
    const v = await land(ask(`bench/uluwehi/fold.sends.a-double@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "develop"), "fold", "the arm's commit stands on the trunk");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed });
    assert.equal(h.appends[0].title, "lar:///ha.ka.ba/shrine/spirit/uluwehi/talos", "the verdict lands in a stream tiddler, never the #/streams view");
    assert.match(h.appends[0].text, /\[06:30\] Talos: landed bench\/uluwehi\/fold\.sends\.a-double@[0-9a-f]+ on develop as [0-9a-f]+ \(gates: alpha suite, witnesses\)/);
    assert.ok(h.ran.includes("npx vitest run") && h.ran.includes("bash tools/witness-all.sh --except-apart"));
    assert.equal(g(w.mirror, "worktree", "list").split("\n").length, 1, "the land bench leaves");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a red suite refuses: nothing reaches the trunk, and the verdict names the suite", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const sha = await w.arm("bench/p/x.y.z", { "packages/alpha/src/a.ts": "export const a = 3;\n" });
    const h = hands(w, { red: "vitest" });
    const v = await land(ask(`bench/p/x.y.z@${sha}`), h);
    assert.equal(v.outcome, "refused");
    assert.equal(g(w.origin, "rev-parse", "develop"), before);
    assert.match(h.appends[0].text, /Talos: refused .*the alpha suite reads red/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a change under tools/ holds for the host seat instead of landing on a skipped gate", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const sha = await w.arm("bench/p/t.o.ol", { "tools/x.mjs": "1\n" });
    const h = hands(w);
    const v = await land(ask(`bench/p/t.o.ol@${sha}`), h);
    assert.equal(v.outcome, "held");
    assert.equal(g(w.origin, "rev-parse", "develop"), before);
    assert.match(h.appends[0].text, /held .*tools\/\*\.test\.mjs owed to the host/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a pick that conflicts with the trunk refuses and names the file", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/p/c.o.n", { README: "arm\n" });
    g(w.work, "checkout", "develop"); await writeFile(join(w.work, "README"), "trunk\n"); g(w.work, "commit", "-am", "trunk moves"); g(w.work, "push", "origin", "develop");
    const h = hands(w);
    const v = await land(ask(`bench/p/c.o.n@${sha}`), h);
    assert.equal(v.outcome, "refused");
    assert.match(v.why, /conflicts in README/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a head already on the trunk refuses as nothing to land, and a malformed ask refuses by name", async () => {
  const w = await world();
  try {
    w.fetch();
    const h = hands(w);
    assert.match((await land(ask(`bench/p/n.o.ne@${g(w.origin, "rev-parse", "develop")}`), h)).why, /nothing to land/);
    assert.match((await land(ask("nonsense"), h)).why, /land-ask-malformed/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("Talos walks one landing at a time", async () => {
  const order = [];
  let release;
  const first = new Promise((r) => { release = r; });
  const walk = talosWalk(async (open) => { order.push(`start ${open}`); if (open === "a") await first; order.push(`end ${open}`); });
  const a = walk("a"), b = walk("b");
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(order, ["start a"]);
  release(); await Promise.all([a, b]);
  assert.deepEqual(order, ["start a", "end a", "start b", "end b"]);
});

test("the verdict line reads plain", () => {
  assert.equal(verdictLine({ at: "06:30", about: "b@1234567", outcome: "refused", why: "w" }), "[06:30] Talos: refused b@1234567: w. Cure it on your bench, push, and ask again.");
});
