import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

test("docker ps -q returns the container id without its service name", () => {
  const dir = mkdtempSync(join(tmpdir(), "stand-in-docker-"));
  try {
    writeFileSync(join(dir, "house.json"), JSON.stringify({ house: dir, root: dir, state: dir, checkout: dir, genesis: dir, port: 1, image: "image", closure: "closure" }));
    writeFileSync(join(dir, "forge-node.json"), JSON.stringify({ id: "abc123", service: "forge-node", pid: process.pid, log: join(dir, "log") }));
    const run = (...args) => spawnSync(process.execPath, [join(import.meta.dirname, "stand-in-docker.mjs"), ...args], { env: { ...process.env, LARES_STAND_IN: dir }, encoding: "utf8" });
    assert.equal(run("ps").stdout, "abc123 forge-node\n");
    assert.equal(run("ps", "-q").stdout, "abc123\n");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
