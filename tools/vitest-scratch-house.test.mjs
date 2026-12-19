// vitest-scratch-house.test — a worker never keeps a live house root it inherited: only a root carrying the scratch
// marker stays; any other (a forge body's LAR_ROOT=/lar) gives way to a fresh marked scratch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SETUP = fileURLToPath(new URL("./vitest-scratch-house.mjs", import.meta.url));
const rootAfter = (LAR_ROOT) => spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(SETUP)}); console.log(process.env.LAR_ROOT, (await import("node:fs")).existsSync(process.env.LAR_ROOT + "/.lar-test-scratch"))`],
  { env: { ...process.env, LAR_ROOT: LAR_ROOT ?? "" }, encoding: "utf8" }).stdout.trim().split(" ");

test("an inherited live root gives way to a marked scratch; a marked root stays; none names one", () => {
  const live = mkdtempSync(join(tmpdir(), "live-house-"));
  const [fromLive, marked] = rootAfter(live);
  assert.notEqual(fromLive, live);
  assert.equal(marked, "true");
  assert.equal(existsSync(join(live, ".lar-test-scratch")), false, "the live root takes no write");
  const scratch = mkdtempSync(join(tmpdir(), "own-scratch-"));
  writeFileSync(join(scratch, ".lar-test-scratch"), "staged\n");
  assert.equal(rootAfter(scratch)[0], scratch);
  const [fromNone, markedNone] = rootAfter(undefined);
  assert.ok(fromNone.includes("lar-suite-house-"));
  assert.equal(markedNone, "true");
});


test("sweeps only marked scratch folders with dead workers", () => {
  const temp = mkdtempSync(join(tmpdir(), "sweep-test-"));
  try {
    const dead = mkdtempSync(join(temp, "lar-suite-house-dead-"));
    const live = mkdtempSync(join(temp, "lar-suite-house-live-"));
    const unmarked = mkdtempSync(join(temp, "lar-suite-house-unmarked-"));
    writeFileSync(join(dead, ".lar-test-scratch"), "worker (pid 2147483647)\n");
    writeFileSync(join(live, ".lar-test-scratch"), `worker (pid ${process.pid})\n`);
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(SETUP)})`],
      { env: { ...process.env, LAR_ROOT: "", TMPDIR: temp }, encoding: "utf8" });
    assert.equal(child.status, 0, child.stderr);
    assert.equal(existsSync(dead), false);
    assert.equal(existsSync(live), true);
    assert.equal(existsSync(unmarked), true);
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
