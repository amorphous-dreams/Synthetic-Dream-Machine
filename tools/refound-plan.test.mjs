// refound-plan.test — the re-founding's disk plan over scratch houses: the read-only plan names every class, the dirty
// authored root and the ambiguous extras; apply (through the `.lar-test-scratch` seam) makes a prior copy holding every
// byte and clears only the listed paths; an escaping path, a standing lares container and a missing terminal each refuse
// with nothing moved. Every house rests under a mktemp dir, and a stub `docker` on PATH answers each `docker ps`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, lstatSync, symlinkSync, existsSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOOL = join(ROOT, "tools/refound-plan.sh");

function put(path, text = "x") {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
function git(dir, ...args) {
  execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { stdio: "pipe" });
}
function gitTree(dir) {
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "--allow-empty", "-m", "seed");
}
/** A stub docker whose `ps` names `names`, on a PATH ahead of the real one. */
function stubDocker(scratch, names = []) {
  const bin = join(scratch, "bin");
  mkdirSync(bin, { recursive: true });
  const body = names.map((n) => `echo ${n}`).join("\n");
  writeFileSync(join(bin, "docker"), `#!/bin/sh\n[ "$1" = ps ] || exit 9\n${body}\nexit 0\n`);
  chmodSync(join(bin, "docker"), 0o755);
  return `${bin}:${process.env.PATH}`;
}

/** Every class the plan reads, plus ambiguous extras; `dirty` leaves one authored file uncommitted. */
function buildHouse(scratch, { dirty = false, marker = false } = {}) {
  const H = join(scratch, "house");
  put(join(H, "hearth/vessel/custody/seal"), "sealed");
  put(join(H, "hearth/pulama/records/a"), "keeper");
  put(join(H, "run/familiar/stop.json"), "{}");
  put(join(H, "lock/floor.lock"), "");
  put(join(H, "sensoriums/face/talk.jsonl"), "said");
  for (const f of ["standing-report.0abc", "last-worn-face", "kukulu-permanent.json", "keep-seat.json", "kahua-index.toml"]) put(join(H, "config", f), f);
  put(join(H, "config/face-labels/alpha.json"), "{}");
  put(join(H, "config/realm-labels/herm.json"), "{}");
  put(join(H, "config/settings.json"), "{\"keep\":true}");
  put(join(H, "faces/alpha/wikis/daemon/a.tid"), "title: a");
  put(join(H, "faces/alpha/recovery/r.json"), "r");
  put(join(H, "faces/alpha-engineer/wikis/daemon/b.tid"), "title: b");
  put(join(H, "faces/alpha-engineer/ash/old.tid"), "ash");
  put(join(H, "faces/beta/wikis/daemon/c.tid"), "title: c");
  put(join(H, "faces/beta/ash/stray.tid"), "ash");
  mkdirSync(join(H, "realms/notes"), { recursive: true });
  put(join(H, "realms/works/draft.txt"), "draft");
  put(join(H, "realms/herm/wikis/herm/ha.ka.ba/herm/floor/verdict/v.tid"), "verdict");
  put(join(H, "realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge/named.tid"), "named gauge");
  for (const r of ["faces/alpha", "faces/alpha-engineer", "faces/beta", "realms/herm"]) gitTree(join(H, r));
  put(join(H, "realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge/4058296-11395621.tid"), "pid gauge");
  put(join(H, "library/shelf/book"), "book");
  put(join(H, "forge/bench/x"), "bench");
  put(join(H, "workspaces/w/file"), "ws");
  put(join(H, "cache/c"), "c");
  put(join(H, "cli/current"), "cli");
  put(join(H, "lares-surface.env"), "LARES_HOUSE=x");
  put(join(H, "stray/thing"), "unknown");
  if (dirty) put(join(H, "faces/alpha/wikis/daemon/unsaved.tid"), "unsaved");
  if (marker) put(join(H, ".lar-test-scratch"), "");
  return H;
}

const CLEARED = [
  "hearth/vessel", "hearth/pulama", "run/familiar", "lock/floor.lock", "sensoriums/face",
  "config/standing-report.0abc", "config/last-worn-face", "config/kukulu-permanent.json", "config/keep-seat.json",
  "config/kahua-index.toml", "config/face-labels", "config/realm-labels",
  "faces/alpha/recovery", "faces/alpha-engineer/ash", "realms/notes",
  "realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge/4058296-11395621.tid",
];
const AMBIGUOUS = ["faces/beta/ash", "realms/works", "realms/herm/wikis/herm/ha.ka.ba/herm/floor/gauge/named.tid", "stray"];

/** rel path -> bytes (files) or "->target" (links), every entry under `dir`. */
function snapshot(dir) {
  const out = new Map();
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      const st = lstatSync(p);
      const rel = relative(dir, p);
      if (st.isDirectory()) { out.set(rel + "/", "dir"); walk(p); }
      else if (st.isSymbolicLink()) out.set(rel, "link");
      else out.set(rel, readFileSync(p).toString("base64"));
    }
  };
  walk(dir);
  return out;
}

function run(H, path, ...extra) {
  return spawnSync("bash", [TOOL, `home=${H}`, ...extra], { encoding: "utf8", env: { ...process.env, PATH: path }, stdio: ["pipe", "pipe", "pipe"] });
}

test("the read-only plan names every class, the dirty root, and the ambiguous extras", () => {
  const scratch = mkdtempSync(join(tmpdir(), "refound-plan-"));
  try {
    const H = buildHouse(scratch, { dirty: true });
    const before = snapshot(H);
    const r = run(H, stubDocker(scratch));
    assert.equal(r.status, 0, r.stderr);
    const [cleared, rest] = r.stdout.split("\n(4) kept:");
    const [kept, ambiguous] = rest.split("ambiguous, left alone:");
    for (const c of CLEARED) assert.match(cleared, new RegExp(`  ${join(H, c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\n`), c);
    for (const a of AMBIGUOUS) assert.ok(ambiguous.includes(join(H, a) + " ~"), a);
    for (const k of ["faces", "realms", "library", "config", "forge", "workspaces", "cache", "cli", "lares-surface.env"]) assert.ok(kept.includes(join(H, k) + " ~"), k);
    assert.match(r.stdout, new RegExp(`DIRTY ${join(H, "faces/alpha")}: 1 path\\(s\\), first wikis/daemon/unsaved.tid`));
    assert.doesNotMatch(r.stdout, /DIRTY .*realms\/herm/, "the herm gauges the clear takes never read as dirt");
    assert.match(r.stdout, new RegExp(`dated prior copy: ${scratch}/house-prior-\\d{4}-\\d{2}-\\d{2}`));
    assert.deepEqual(snapshot(H), before, "the plan moves nothing");
    assert.deepEqual(readdirSync(scratch).sort(), ["bin", "house"]);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});

test("apply through the scratch seam: the prior copy holds every byte, and only the listed paths clear", () => {
  const scratch = mkdtempSync(join(tmpdir(), "refound-plan-"));
  try {
    const H = buildHouse(scratch, { marker: true });
    const before = snapshot(H);
    const r = run(H, stubDocker(scratch, ["lares-scratch-lares-1"]), "apply=true");
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const prior = readdirSync(scratch).filter((n) => n.startsWith("house-prior-"));
    assert.equal(prior.length, 1);
    assert.deepEqual(snapshot(join(scratch, prior[0])), before, "the prior copy holds every entry and byte");
    const after = snapshot(H);
    const gone = (rel) => CLEARED.some((c) => rel === c || rel === c + "/" || rel.startsWith(c + "/"));
    const expected = new Map([...before].filter(([rel]) => !gone(rel)));
    assert.deepEqual(after, expected, "only the listed paths cleared");
    for (const d of ["hearth/", "run/", "lock/", "sensoriums/"]) assert.ok(after.has(d), `${d} stands empty`);
    assert.match(r.stdout, /what remains in/);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});

test("a clear path that resolves outside the house refuses the whole plan", () => {
  const scratch = mkdtempSync(join(tmpdir(), "refound-plan-"));
  try {
    const H = buildHouse(scratch, { marker: true });
    const outside = join(scratch, "outside");
    put(join(outside, "precious"), "keep me");
    rmSync(join(H, "run"), { recursive: true });
    symlinkSync(outside, join(H, "run"));
    const before = snapshot(H);
    const r = run(H, stubDocker(scratch), "apply=true");
    assert.equal(r.status, 2);
    assert.match(r.stderr, /REFUSED: these clear paths resolve outside/);
    assert.equal(readFileSync(join(outside, "precious"), "utf8"), "keep me");
    assert.deepEqual(snapshot(H), before);
    assert.ok(!readdirSync(scratch).some((n) => n.startsWith("house-prior-")), "no prior copy");
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});

test("a standing lares-surface container refuses apply with nothing moved", () => {
  const scratch = mkdtempSync(join(tmpdir(), "refound-plan-"));
  try {
    const H = buildHouse(scratch, { marker: true });
    const before = snapshot(H);
    const r = run(H, stubDocker(scratch, ["lares-surface-lares-1"]), "apply=true");
    assert.equal(r.status, 2);
    assert.match(r.stderr, /a lares container stands \(lares-surface-lares-1/);
    assert.deepEqual(snapshot(H), before);
    assert.ok(!readdirSync(scratch).some((n) => n.startsWith("house-prior-")));
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});

test("apply with no terminal and no scratch marker refuses; a dirty authored root refuses too", () => {
  const scratch = mkdtempSync(join(tmpdir(), "refound-plan-"));
  try {
    const H = buildHouse(scratch, { dirty: true });
    const before = snapshot(H);
    const r = run(H, stubDocker(scratch), "apply=true");
    assert.equal(r.status, 2);
    assert.match(r.stderr, /apply wants a terminal attached; nothing moved/);
    put(join(H, ".lar-test-scratch"), "");
    const d = run(H, stubDocker(scratch), "apply=true");
    assert.equal(d.status, 2);
    assert.match(d.stderr, /1 authored root\(s\) hold uncommitted work/);
    before.set(".lar-test-scratch", "");
    assert.deepEqual(snapshot(H), before);
    assert.ok(!existsSync(join(scratch, "outside")));
    assert.ok(!readdirSync(scratch).some((n) => n.startsWith("house-prior-")));
  } finally { rmSync(scratch, { recursive: true, force: true }); }
});
