import { test } from "node:test";
import { deepStrictEqual, equal } from "node:assert";
import { answer } from "./forge-launch.mjs";

const ask = { cap: "claude-cli", prompt: "wake line", cwd: "/forge/benches/a", model: "model", allowedTools: "Bash", log: null };
test("the forge carries every launch field as an argument, and returns the cap receipt", async () => {
  const result = await answer(ask, async (args, deps) => {
    deepStrictEqual(args, ["--cap", "claude-cli", "--prompt", "wake line", "--cwd", "/forge/benches/a", "--model", "model", "--allowed-tools", "Bash"]);
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  });
  deepStrictEqual(result, { ok: true, pid: 42 });
});
test("malformed asks start nothing; a missing receipt keeps the outcome unknown", async () => {
  let called = false;
  const launch = async () => { called = true; };
  equal((await answer({}, launch)).code, "launch-ask-malformed");
  equal(called, false);
  equal((await answer(ask, launch)).code, "launch-cap-failed");
});
