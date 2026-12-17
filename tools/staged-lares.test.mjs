import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// staged-lares.sh resolves the CLI a commit hook drives. A candidate that cannot start names WHY in one line; a node
// MODULE_NOT_FOUND stack never reaches the committing hand (a dist-less bench, a bare common dir, a host LARES_BIN).
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RESOLVER = join(ROOT, "tools/staged-lares.sh");
const REAL_BIN = join(ROOT, "packages/lares-cli/bin/lares.mjs");

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), "staged-lares-"));
  spawnSync("git", ["init", "-q", "--bare", join(dir, "common.git")]);
  return dir;
}

function resolve(dir, { here, laresBin }) {
  const script = `HERE=${JSON.stringify(here)}; GATE=witness; source ${JSON.stringify(RESOLVER)}; resolve_staged_lares; rc=$?; echo "rc=$rc LARES=\${LARES:-}"`;
  return spawnSync("bash", ["-c", script], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, GIT_DIR: join(dir, "common.git"), LARES_BIN: laresBin ?? "" },
  });
}

test("RED: an absent candidate and a dist-less bin each speak one named line, never a node stack", () => {
  const dir = scratch();
  try {
    const bench = join(dir, "bench");
    mkdirSync(join(bench, "packages/lares-cli/bin"), { recursive: true });
    copyFileSync(REAL_BIN, join(bench, "packages/lares-cli/bin/lares.mjs"));
    const r = resolve(dir, { here: bench, laresBin: "/home/nobody/checkout/packages/lares-cli/bin/lares.mjs" });
    assert.match(r.stdout, /rc=1 LARES=$/m, r.stdout + r.stderr);
    assert.doesNotMatch(r.stderr, /MODULE_NOT_FOUND|at Module\.|node:internal/, r.stderr);
    assert.match(r.stderr, /no CLI at \/home\/nobody\/checkout\/packages\/lares-cli\/bin\/lares\.mjs — absent/);
    assert.match(r.stderr, new RegExp(`no CLI at ${bench.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/packages/lares-cli/bin/lares\\.mjs — unbuilt`));
    assert.match(r.stderr, /REFUSED — no CLI could start/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CONTROL: a candidate that starts wins after the absent ones, which still name themselves in one line", () => {
  const dir = scratch();
  try {
    const good = join(dir, "good/packages/lares-cli/bin/lares.mjs");
    mkdirSync(dirname(good), { recursive: true });
    writeFileSync(good, "process.exit(0);\n");
    const r = resolve(dir, { here: join(dir, "good"), laresBin: join(dir, "missing/lares.mjs") });
    assert.match(r.stdout, new RegExp(`rc=0 LARES=${good.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m"), r.stdout + r.stderr);
    assert.doesNotMatch(r.stderr, /MODULE_NOT_FOUND|node:internal/, r.stderr);
    assert.match(r.stderr, /missing\/lares\.mjs — absent/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
