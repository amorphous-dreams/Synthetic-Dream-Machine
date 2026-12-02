/**
 * memory-ash.test — the host tool's drill over a fixture pool (working-memory-stage#/ash, wave memory-stage-ash-restore): the
 * drill reads the ash back from its rooted revision and restores it into an isolated target; an unrooted slug refuses by name.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOOL = join(ROOT, "tools/memory-ash.mjs");
const ash = await import(join(ROOT, "packages/lararium-node/dist/src/memory-ash.js"));

function pool() {
  const dir = mkdtempSync(join(tmpdir(), "memory-ash-tool-"));
  for (const args of [["init", "-q"], ["config", "user.email", "ash@lararium.test"], ["config", "user.name", "ash drill"], ["commit", "-q", "--allow-empty", "-m", "seed"]]) {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  }
  return dir;
}

test("the drill restores the fixture's ash into an isolated target and names the revision", () => {
  const dir = pool();
  const title = "lar:///ha.ka.ba/kahua/memory/work/tool-drill";
  const pinned = ash.pinAsh(dir, ash.ashManifest("tool-drill", [{ title, fields: { title, text: "! Drill\n" } }, { title: `${title}#/open`, fields: { title: `${title}#/open`, text: "!! Open\n" } }], ["tools/memory-ash.test.mjs"]));
  assert.equal(pinned.ok, true);
  const run = spawnSync(process.execPath, [TOOL, "drill", "slug=tool-drill", `pool=${dir}`], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, new RegExp(`2 record\\(s\\) restored and verified from ${pinned.sha}`));
});

test("a slug no tag roots refuses ash-unreachable, naming its cure", () => {
  const run = spawnSync(process.execPath, [TOOL, "drill", "slug=never", `pool=${pool()}`], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /ash-unreachable/);
  assert.match(run.stderr, /cure: git -C .* tag -l/);
});
