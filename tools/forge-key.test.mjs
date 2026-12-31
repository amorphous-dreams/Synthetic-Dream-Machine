import { test } from "node:test";
import { equal, match, ok } from "node:assert";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keyLine, keyState, keyWatch, recordKeyState } from "./forge-key.mjs";

test("key state reads ssh-add's exit status without exposing its output", async () => {
  for (const [code, expected] of [[0, "ready"], [1, "empty"], [2, "none"]]) {
    const state = await keyState({ env: { SSH_AUTH_SOCK: "/agent.sock" }, run: async () => ({ code, stdout: "SECRET KEY MATERIAL", stderr: "private output" }) });
    equal(state, expected);
    ok(!JSON.stringify(state).includes("SECRET"));
  }
});

test("a missing ssh-add program means no key", async () => {
  const run = async () => { const error = new Error("missing"); error.code = "ENOENT"; throw error; };
  equal(await keyState({ env: { SSH_AUTH_SOCK: "/agent.sock" }, run }), "none");
});

test("an unset SSH_AUTH_SOCK needs no program call", async () => {
  let called = false;
  equal(await keyState({ env: {}, run: async () => { called = true; return { code: 0 }; } }), "unset");
  equal(called, false);
});

test("empty and absent key states offer the host command", () => {
  for (const state of ["none", "empty"]) {
    match(keyLine(state), /^no login key yet: fetch and benches go on, pushes and landings wait; on the host run SSH_AUTH_SOCK=<house>\/run\/ssh\/agent\.sock ssh-add$/);
  }
  equal(keyLine("ready"), "login key stands");
  equal(keyLine("unset"), "no login key configured");
});

test("health checks never depend on login key state", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  const checks = src.slice(src.indexOf("const checks = {"), src.indexOf("export function readiness("));
  ok(!checks.includes("keyState"));
});

test("a changed health-check key reading writes its signal file once", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "forge-key-state-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "forge-login-key");
  equal(await recordKeyState("empty", file), true);
  equal(await readFile(file, "utf8"), "empty\n");
  equal(await recordKeyState("empty", file), false);
  equal(await recordKeyState("ready", file), true);
  equal(await readFile(file, "utf8"), "ready\n");
});

test("the key's last word: one reading at a time, each new word told once, nothing pushed before the first", async () => {
  const words = ["empty", "empty", "ready"], told = [];
  let reads = 0;
  const key = keyWatch({ read: async () => words[reads++], changed: (word) => told.push(word) });
  equal(key.pushes(), false);
  key.look(); key.look();
  await new Promise(setImmediate);
  equal(reads, 1);
  equal(key.pushes(), false);
  key.look(); await new Promise(setImmediate);
  key.look(); await new Promise(setImmediate);
  equal(told.join(" "), "empty ready");
  equal(key.pushes(), true);
});
