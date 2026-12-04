// lares-call-count.test — the counter logs each call and every call the CLI spawns through itself; a fake CLI stands in.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { lineOf, tallyOf } from "./lares-call-count.mjs";

const COUNT = fileURLToPath(new URL("./lares-call-count.mjs", import.meta.url));

test("a line names the pid and the head words", () => {
  assert.equal(lineOf(["get", "title=x", "face=1"], 7), "7 get");
  assert.equal(lineOf(["floor", "run", "holder=a", "--", "sleep", "1"], 7), "7 floor run");
  assert.equal(lineOf([], 7), "7 (bare)");
});

test("a call the CLI spawns through its own argv[1] counts too", () => {
  const dir = mkdtempSync(join(tmpdir(), "call-count-"));
  const log = join(dir, "calls");
  const fake = join(dir, "fake-cli.mjs");
  // The fake CLI spawns itself twice (as the floor gate does through process.argv[1]) on `floor`, and answers anything else.
  writeFileSync(fake, `import { spawnSync } from "node:child_process";
if (process.argv[2] === "floor") { for (const v of ["put", "watch"]) spawnSync(process.execPath, [process.argv[1], v, "title=x"], { stdio: "inherit" }); }
`);
  const r = spawnSync(process.execPath, [COUNT, "floor", "run", "--", "true"], { env: { ...process.env, LARES_CALL_LOG: log, LARES_CALL_REAL: fake }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const { per, total } = tallyOf(readFileSync(log, "utf8"));
  assert.equal(total, 3);
  assert.deepEqual(Object.fromEntries(per), { "floor run": 1, put: 1, watch: 1 });
});
