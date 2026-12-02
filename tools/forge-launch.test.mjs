import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { run } from "./summon-launch.mjs";
import { deepStrictEqual, equal } from "node:assert";
import { answer, handler } from "./forge-launch.mjs";

test("the forge answers its own health probe without launching", () => {
  let status, body;
  handler({ method: "GET", url: "/health" }, { writeHead: (s) => { status = s; }, end: (s) => { body = JSON.parse(s); } });
  equal(status, 200);
  deepStrictEqual(body, { ok: true });
});

const ask = { cap: "claude-cli", prompt: "wake line", cwd: "/forge/benches/a", model: "model", allowedTools: "Bash", log: null };
test("forge forwards a summon through the seeded cap", async () => {
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const prompt = `wake as test#1: lares spirit om test mandate=lar:///ha.ka.ba/kahua/memory/mandate/test@${"a".repeat(64)}`;
  const receipt = await answer({ ...ask, prompt }, async (args, deps) => run([...args, "--dry-run"], deps));
  const i = receipt.argv.indexOf("--append-system-prompt");
  equal(createHash("sha256").update(receipt.argv[i + 1]).digest("hex"), createHash("sha256").update(seed).digest("hex"));
});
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

test("branch benches stay under their root and reject traversal or invalid refs", async () => {
  const { benchPrefix } = await import("./forge-launch.mjs");
  const { throws, notEqual, match } = await import("node:assert/strict");
  match(benchPrefix("spirit/alpha", "/forge/benches"), /^\/forge\/benches\/bench-[0-9a-f]{16}-$/);
  notEqual(benchPrefix("spirit/a-b"), benchPrefix("spirit/a/b"));
  for (const branch of ["develop", "spirit/../escape", "spirit/a//b", "spirit/a.lock", "spirit/-x"]) throws(() => benchPrefix(branch));
});

test("a branch provisions before launch and uses the resulting cwd; refusal starts nothing", async () => {
  const provision = async (branch) => { equal(branch, "spirit/a"); return "/forge/benches/bench-a"; };
  const result = await answer({ ...ask, branch: "spirit/a" }, async (args, deps) => {
    equal(args[args.indexOf("--cwd") + 1], "/forge/benches/bench-a");
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  }, provision);
  equal(result.ok, true);
  let called = false;
  const refused = await answer({ ...ask, branch: "spirit/a" }, async () => { called = true; }, async () => { throw new Error("no bench"); });
  equal(refused.code, "launch-bench-refused");
  equal(called, false);
});
