import { test } from "node:test";
import { equal, match, ok } from "node:assert";
import { readFileSync } from "node:fs";
import { keyLine, keyState } from "./forge-key.mjs";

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
