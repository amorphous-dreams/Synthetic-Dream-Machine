// restamp-staged.test — a commit seals its own memes, and draws again what a staged source draws. Each case commits through the real
// hooks in a throwaway repo. The CLI here answers the three calls the step makes and seals by a mark a test can read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

const SEED = "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", SCOUT = ".claude/agents/Explore.md", MEME = "bags/t/a.mem";
const SHELF = "bags/lararium/ha.ka.ba/lares/api/pono/submissions", SPEC = "bags/lararium/ha.ka.ba/lares/api/pono/lar-uri.mem";
const CLI = `
import { readFileSync, writeFileSync } from "node:fs";
const [, , noun, verb, ...rest] = process.argv, seal = (t) => t.replace(/\\nseal .*\\n$/, "\\n") + "seal " + t.split("\\n")[0] + "\\n";
const of = (k) => rest.find((a) => a.startsWith(k + "="))?.slice(k.length + 1);
if (noun === "meme" && verb === "normalize") { for (const f of rest) { const t = readFileSync(f, "utf8"); if (t.includes("BROKEN")) process.exit(1); writeFileSync(f, seal(t)); } }
if (noun === "meme" && verb === "check") process.exit(rest.every((f) => { const t = readFileSync(f, "utf8"); return seal(t) === t; }) ? 0 : (console.log("would normalize: " + rest[0]), 1));
if (noun === "repo" && verb === "tend") writeFileSync(of("root") + "/${SCOUT}", "# projected by lares repo tend from ${SEED}\\n" + readFileSync(of("root") + "/${SEED}", "utf8"));
if (noun === "meme" && verb === "project" && of("out")) for (const end of ["md", "md.meta"]) writeFileSync(of("out") + "/lar-uri." + end, "source: lar:///ha.ka.ba/lares/api/pono/lar-uri\\n" + readFileSync(rest[1], "utf8"));
`;

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), "restamp-staged-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { ...process.env, LARES_BIN: join(dir, "cli.mjs") };
  for (const name of Object.keys(env)) if (name.startsWith("GIT_")) delete env[name];
  const git = (...args) => spawnSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { encoding: "utf8", env });
  const write = (path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
  const read = (path) => readFileSync(join(dir, path), "utf8"), held = (path, at = "HEAD") => git("show", `${at}:${path}`).stdout;
  git("init", "-q"); git("config", "core.hooksPath", ".githooks");
  write("cli.mjs", CLI);
  for (const path of [".githooks/pre-commit", ".githooks/post-commit", "tools/restamp-staged.sh", "tools/meme-check-staged.sh", "tools/staged-lares.sh"]) { mkdirSync(dirname(join(dir, path)), { recursive: true }); cpSync(path, join(dir, path)); }
  // The two other gates read a whole house; each stands here as a file that passes.
  for (const gate of ["submission-currency-staged.sh", "repo-tunnel-staged.sh"]) { write(`tools/${gate}`, "#!/bin/sh\nexit 0\n"); chmodSync(join(dir, "tools", gate), 0o755); }
  write(MEME, "one\nseal one\n"); write(SEED, "seed\nseal seed\n"); write(SPEC, "spec\nseal spec\n");
  write("bags/lararium/ha.ka.ba/lares/cli/reality-tunnel.mem", `seed = "${SEED}"\nseal seed = "${SEED}"\n`);
  write(SCOUT, `# projected by lares repo tend from ${SEED}\nseed\nseal seed\n`);
  for (const end of ["md", "md.meta"]) write(`${SHELF}/lar-uri.${end}`, "source: lar:///ha.ka.ba/lares/api/pono/lar-uri\nspec\nseal spec\n");
  git("add", "-A");
  const commit = (...args) => { const r = git("commit", "-m", "x", ...args); return { ok: r.status === 0, said: r.stdout + r.stderr }; };
  const first = commit(); assert.ok(first.ok, first.said);
  return { git, write, read, held, commit, status: () => git("status", "--porcelain").stdout };
}

test("a staged meme with an old seal lands sealed, on disk and in the commit", (t) => {
  const r = repo(t);
  r.write(MEME, "two\nseal one\n"); r.git("add", MEME);
  const c = r.commit(); assert.ok(c.ok, c.said);
  assert.deepEqual([r.held(MEME), r.read(MEME), r.status()], ["two\nseal two\n", "two\nseal two\n", ""]);
});

test("a commit by path, and one with -a, leave the main index as clean as the commit", (t) => {
  const r = repo(t);
  for (const [word, args] of [["two", [MEME]], ["three", ["-a"]]]) {
    r.write(MEME, `${word}\nseal one\n`);
    const c = r.commit(...args); assert.ok(c.ok, c.said);
    assert.deepEqual([r.held(MEME), r.status()], [`${word}\nseal ${word}\n`, ""], word);
  }
});

test("edits a person left unstaged keep every byte", (t) => {
  const r = repo(t);
  r.write(MEME, "two\nseal one\n"); r.git("add", MEME); r.write(MEME, "two, and more to come\nseal one\n");
  const c = r.commit(); assert.ok(c.ok, c.said);
  assert.deepEqual([r.held(MEME), r.read(MEME)], ["two\nseal two\n", "two, and more to come\nseal one\n"]);
});

test("CONTROL: a meme no seal can cover still refuses at the gate, and keeps its bytes", (t) => {
  const r = repo(t);
  r.write(MEME, "BROKEN\nseal one\n"); r.git("add", MEME);
  assert.equal(r.commit().ok, false);
  assert.equal(r.read(MEME), "BROKEN\nseal one\n");
  // Beside it, a sound meme still takes its seal.
  r.write("bags/t/z.mem", "zed\nseal old\n"); r.git("add", "bags/t/z.mem");
  assert.equal(r.commit().ok, false);
  assert.equal(r.read("bags/t/z.mem"), "zed\nseal zed\n");
});

test("a staged seed and a staged spec draw their own projections into the same commit", (t) => {
  const r = repo(t);
  r.write(SEED, "sprout\nseal seed\n"); r.write(SPEC, "newer\nseal spec\n"); r.git("add", SEED, SPEC);
  const c = r.commit(); assert.ok(c.ok, c.said);
  assert.match(r.held(SCOUT), /sprout\nseal sprout\n$/);
  assert.match(r.held(`${SHELF}/lar-uri.md`), /newer\nseal newer\n$/);
  assert.equal(r.status(), "");
});

test("a projection the person edited apart stays as they left it", (t) => {
  const r = repo(t);
  r.write(SEED, "sprout\nseal seed\n"); r.git("add", SEED); r.write(SCOUT, "my own notes\n");
  const c = r.commit(); assert.ok(c.ok, c.said);
  assert.equal(r.read(SCOUT), "my own notes\n");
  assert.match(c.said, /holds edits of its own/);
});
