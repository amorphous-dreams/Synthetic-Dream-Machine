import { test } from "node:test";
import { deepStrictEqual, equal } from "node:assert";
import { answer } from "./forge-launch.mjs";

const ask = { cap: "claude-cli", prompt: "wake line", cwd: "/forge/benches/a", model: "model", allowedTools: "Bash", log: null };
test("the forge carries every launch field as an argument, and returns the cap receipt", async () => {
  const result = await answer(ask, async (args, deps) => {
    deepStrictEqual(args, ["--cap", "claude-cli", "--prompt", "wake line", "--cwd", "/forge/benches/a", "--model", "model", "--allowed-tools", "Bash"]);
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  }, async () => ({ ok: true }));
  deepStrictEqual(result, { ok: true, pid: 42 });
});
test("malformed asks start nothing; a missing receipt keeps the outcome unknown", async () => {
  let called = false;
  const launch = async () => { called = true; };
  equal((await answer({}, launch, async () => ({ ok: true }))).code, "launch-ask-malformed");
  equal(called, false);
  equal((await answer(ask, launch, async () => ({ ok: true }))).code, "launch-cap-failed");
});

test("readiness names the first broken relation and stops before launch", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  for (const broken of ["trust", "ground", "door", "launch caps"]) {
    const seen = [];
    const checks = Object.fromEntries(["trust", "ground", "door", "launch caps"].map(name => [name, async () => { seen.push(name); return name !== broken; }]));
    const result = await readiness(checks);
    equal(result.code, "forge-relation-broken");
    equal(result.relation, broken);
    equal(typeof result.cure, "string");
    deepStrictEqual(seen, ["trust", "ground", "door", "launch caps"].slice(0, seen.length));
    let launched = false;
    equal((await answer(ask, async () => { launched = true; }, async () => result)).relation, broken);
    equal(launched, false);
  }
});

test("readiness permits a launch only after all four relations answer", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const checks = Object.fromEntries(["trust", "ground", "door", "launch caps"].map(name => [name, async () => true]));
  deepStrictEqual(await readiness(checks), { ok: true });
});

test("a failed house read can identify the socket as the broken relation", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const calls = [];
  const result = await readiness({ trust: async () => true, ground: async () => "door", door: async () => { calls.push("door"); return true; }, "launch caps": async () => true });
  equal(result.relation, "door");
  equal(calls.length, 0);
});

test("a thrown probe refuses instead of launching", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const result = await readiness({ trust: async () => { throw new Error("offline"); } });
  equal(result.relation, "trust");
  equal(result.code, "forge-relation-broken");
});
