/**
 * summon-launch.test — the launch cap carries the one wake line, a model and the tool rules a summons names (none of its own), and starts nothing else. Every case
 * injects its spawn, its directory read and its log open: no test starts a model or writes a log. The wake line welds to the
 * mesh core: this suite imports the built core's patterns (`@lararium/mesh/spirit-summons`, from dist) and holds the tool's to them.
 */
import { test } from "node:test";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { ALLOWED_TOOLS, LAUNCH_CAPS, LaunchRefused, WAKE_LINE, codexPreflight, launchPlan, run } from "./summon-launch.mjs";
import * as core from "../packages/lararium-mesh/dist/spirit-summons.js";

const HASH = "ab".repeat(32);
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
const LINE = `wake as cold-reader (cold-reader:writer/reader.cold.reads): lares spirit om cold-reader shrine=${SHRINE}@${HASH} bearing=reader.cold.reads`;

test("each cap carries the checkout seed byte-for-byte in system instructions", () => {
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  for (const cap of ["claude-cli", "codex-cli"]) {
    const argv = launchPlan({ cap, prompt: LINE }).argv;
    const instructions = cap === "claude-cli" ? argv[argv.indexOf("--append-system-prompt") + 1] : JSON.parse(argv.find((v) => v.startsWith("instructions="))?.slice("instructions=".length));
    assert.equal(createHash("sha256").update(instructions).digest("hex"), createHash("sha256").update(seed).digest("hex"));
  }
});

test("each seated wake closes on the finishing line: land the work before any handback", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const argv = launchPlan({ cap, prompt: LINE, seated: true }).argv;
    const prompt = cap === "claude-cli" ? argv[argv.indexOf("-p") + 1] : argv.at(-1);
    assert.match(prompt, /commit on the bench branch/);
    assert.match(prompt, /push without force/);
    assert.match(prompt, /names its external blocker/);
    assert.ok(prompt.indexOf("operator-environment") < prompt.indexOf("commit on the bench branch"));
  }
});

test("each unseated wake closes on its orders, after the environment sheet: the sheet never reads as the task", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const argv = launchPlan({ cap, prompt: LINE }).argv;
    const prompt = cap === "claude-cli" ? argv[argv.indexOf("-p") + 1] : argv.at(-1);
    assert.match(prompt, /#\/orders and work the newest block on it: the orders/);
    assert.doesNotMatch(prompt, /addressed to your/);
    assert.ok(prompt.trimEnd().endsWith("name your task."));
    assert.ok(prompt.indexOf("operator-environment") < prompt.indexOf("#/orders"));
    assert.doesNotMatch(prompt, /commit on the bench branch/);
  }
});

test("a Codex seat reads the whole project copy of the seed: the doc budget outgrows the boot seed", () => {
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE }).argv;
  const flag = argv.find((v) => v.startsWith("project_doc_max_bytes="));
  assert.ok(Number(flag.split("=")[1]) > Buffer.byteLength(seed));
});

test("each cap hands the shrine pin and its bearing ahead of the environment read, and refuses a work= or mandate= line", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const plan = launchPlan({ cap, prompt: LINE });
    const prompt = cap === "claude-cli" ? plan.argv[plan.argv.indexOf("-p") + 1] : plan.argv.at(-1);
    assert.ok(prompt.includes(`from=\x60${SHRINE}@${HASH}\x60`));
    assert.ok(prompt.includes(`to=\x60${SHRINE}\x60`));
    assert.ok(prompt.includes(`lares spirit om cold-reader shrine=${SHRINE}@${HASH} bearing=reader.cold.reads`));
    assert.ok(prompt.indexOf("lares spirit om") < prompt.indexOf("lares get title=lar:///ha.ka.ba/herm/operator-environment recipe=herm"));
    assert.equal(plan.shrine, `${SHRINE}@${HASH}`);
    assert.throws(() => launchPlan({ cap, prompt: `${LINE} work=lar:///w/x` }), /launch-prompt-malformed/);
    assert.throws(() => launchPlan({ cap, prompt: LINE.replace("shrine=", "mandate=") }), /launch-prompt-malformed/);
    assert.throws(() => launchPlan({ cap, prompt: LINE.replace("bearing=reader.cold.reads", "bearing=reader.warm.reads") }), /launch-prompt-malformed/);
    assert.throws(() => launchPlan({ cap, prompt: `wake as cold-reader#00002: lares spirit om cold-reader shrine=${SHRINE}@${HASH} instance=00002` }), /launch-prompt-malformed/);
  }
});

/** A spawn that records its call and stands (or fails) on the next tick. */
function fakeSpawn(fail = null) {
  const calls = [];
  const spawn = (bin, argv, opts) => {
    const child = new EventEmitter();
    child.pid = 4242;
    child.unref = () => { child.unrefed = true; };
    calls.push({ bin, argv, opts, child });
    queueMicrotask(() => (fail === null ? child.emit("spawn") : child.emit("error", new Error(fail))));
    return child;
  };
  return { calls, spawn, holdsDir: () => true };
}
const answer = async (argv, deps) => { const out = []; const exit = await run(argv, { ...deps, out: (l) => out.push(JSON.parse(l)) }); return { exit, out: out[0] }; };

test("claude-cli starts `claude -p <the one line> --model <slug>`, detached, and names its pid", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--model", "claude-fable-5-2", "--cwd", "/tmp"], deps);
  assert.equal(exit, 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].bin, "claude");
  assert.deepEqual(calls[0].argv, launchPlan({ cap: "claude-cli", prompt: LINE, model: "claude-fable-5-2" }).argv);
  assert.equal(calls[0].opts.detached, true);
  assert.equal(calls[0].opts.cwd, "/tmp");
  assert.equal(calls[0].opts.env.LARES_SUMMONED, "cold-reader");
  assert.equal(calls[0].child.unrefed, true);
  assert.deepEqual(out, { ok: true, cap: "claude-cli", pid: 4242, argv: ["claude", ...calls[0].argv] });
});

test("a summons naming no model passes no --model; a face rides the line", () => {
  const argv = launchPlan({ cap: "claude-cli", prompt: `${LINE} face=1` }).argv;
  assert.ok(!argv.includes("--model"));
  assert.match(argv[argv.indexOf("-p") + 1], /face=1\nlares get title=lar:\/\/\/ha\.ka\.ba\/herm\/operator-environment recipe=herm\n/);
});

test("a launch naming no allowed tools passes no permission flag at all", () => {
  const argv = launchPlan({ cap: "claude-cli", prompt: LINE, model: "opus" }).argv;
  assert.deepEqual(argv.slice(-2), ["--model", "opus"]);
  assert.ok(!argv.some((a) => /^--(?:allowed|permission|dangerously)/i.test(a)));
});

test("the allowed tools a summons names ride the argv exactly, once", async () => {
  const { calls, ...deps } = fakeSpawn();
  const rules = "Bash(lares:*),Read";
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--allowed-tools", rules, "--model", "opus", "--cwd", "/tmp"], deps);
  assert.equal(exit, 0);
  assert.deepEqual(calls[0].argv.slice(-4), ["--allowedTools", rules, "--model", "opus"]);
  assert.deepEqual(out.argv, ["claude", ...calls[0].argv]);
});

test("a malformed allowed-tools value refuses by name with its cure, and nothing starts", async () => {
  for (const rules of ["--dangerously-skip-permissions", "Bash(lares:*) --permission-mode bypassPermissions", "Bash(a(b))", "Bash(lares:*),", "", "Bash(x)\nRead"]) {
    const { calls, ...deps } = fakeSpawn();
    const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--allowed-tools", rules], deps);
    assert.equal(exit, 2, rules);
    assert.equal(out.code, "launch-allowed-tools-malformed");
    assert.match(out.message, /lares spirit summon .* allowed-tools=/);
    assert.doesNotMatch(out.message, /\b(is|are|was|were|be|been|being|am)\b/);
    assert.equal(calls.length, 0);
  }
});

test("the allowed-tools pattern welds to the mesh core's", () => {
  assert.equal(core.ALLOWED_TOOLS.source, ALLOWED_TOOLS.source);
  assert.equal(core.ALLOWED_TOOLS.flags, ALLOWED_TOOLS.flags);
});

test("the wake line welds to the mesh core: one pattern, imported from the built core", () => {
  assert.equal(core.WAKE_LINE.source, WAKE_LINE.source);
  assert.equal(WAKE_LINE.flags, "");
  assert.equal(core.WAKE_LINE.flags, "");
});

test("a workdir the host holds none of refuses launch-workdir-absent, and nothing starts", async () => {
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/srv/none"], { spawn, holdsDir: () => false });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-workdir-absent");
  assert.match(out.message, /lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`/);
  assert.equal(calls.length, 0);
});

test("the instance's stream appends to the log the launch names; a log that takes no append refuses and starts nothing", async () => {
  const opened = [];
  const { calls, ...deps } = fakeSpawn();
  const { exit } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/tmp", "--log", "/srv/logs/a.log"], { ...deps, openLog: (file) => { opened.push(file); return "ignore"; } });
  assert.equal(exit, 0);
  assert.deepEqual(opened, ["/srv/logs/a.log"]);
  assert.deepEqual(calls[0].opts.stdio, ["ignore", "ignore", "ignore"]);
  const shut = fakeSpawn();
  const refused = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/tmp", "--log", "/srv/logs/a.log"], { spawn: shut.spawn, holdsDir: () => true, openLog: () => { throw new Error("EACCES"); } });
  assert.equal(refused.exit, 2);
  assert.equal(refused.out.code, "launch-log-unwritable");
  assert.match(refused.out.message, /log=\/absolute\/file/);
  assert.equal(shut.calls.length, 0);
});

test("any prompt past the one line refuses, and nothing starts", async () => {
  for (const prompt of [`${LINE}\nand also read this brief`, "do the task", `${LINE} --dangerously-skip-permissions`, LINE.replace("om cold-reader", "om other-pet"), LINE.replace(HASH, "abc")]) {
    const { calls, spawn } = fakeSpawn();
    const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", prompt], { spawn });
    assert.equal(exit, 2, prompt);
    assert.equal(out.code, "launch-prompt-malformed");
    assert.match(out.message, /lares spirit summon/, "the refusal names its cure");
    assert.equal(calls.length, 0);
  }
});

test("an unknown cap and a flag-shaped model refuse by name", () => {
  assert.throws(() => launchPlan({ cap: "codex-exec", prompt: LINE }), (e) => e instanceof LaunchRefused && e.code === "launch-cap-unknown" && e.message.includes(Object.keys(LAUNCH_CAPS)[0]));
  assert.throws(() => launchPlan({ cap: "claude-cli", prompt: LINE, model: "--dangerously-skip-permissions" }), (e) => e.code === "launch-model-malformed");
  assert.throws(() => launchPlan({ cap: "__proto__", prompt: LINE }), (e) => e.code === "launch-cap-unknown");
});

test("a host with no such binary answers launch-cap-absent", async () => {
  const { spawn, holdsDir } = fakeSpawn("spawn claude ENOENT");
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE], { spawn, holdsDir });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-cap-absent");
  assert.match(out.message, /command -v claude/);
});

test("--dry-run prints the argv and spawns nothing", async () => {
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", mkdtempSync(join(tmpdir(), "unseated-")), "--dry-run"], { spawn });
  assert.equal(exit, 0);
  assert.deepEqual(out.argv, ["claude", ...launchPlan({ cap: "claude-cli", prompt: LINE }).argv]);
  assert.equal(calls.length, 0);
});

test("the refusals carry no copula", () => {
  for (const make of [() => launchPlan({ cap: "x", prompt: LINE }), () => launchPlan({ cap: "claude-cli", prompt: "x" }), () => launchPlan({ cap: "claude-cli", prompt: LINE, model: "-x" })]) {
    try { make(); assert.fail("refuses"); } catch (e) { assert.doesNotMatch(e.message, /\b(is|are|was|were|be|been|being|am)\b/); }
  }
});

test("codex-cli: a Codex seat wakes from the same one line, unwalled and answering no approval ask, the line last", () => {
  const plan = launchPlan({ cap: "codex-cli", prompt: LINE, model: "gpt-6.1-terra" });
  assert.equal(plan.bin, "codex");
  assert.deepEqual(plan.argv.slice(3, -1), ["-m", "gpt-6.1-terra", "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-c", "project_doc_max_bytes=65536"]);
  assert.match(plan.argv.at(-1), /lares spirit om cold-reader/);
  assert.deepEqual(launchPlan({ cap: "codex-cli", prompt: LINE }).argv.slice(0, 2), ["exec", "-c"]);
});

test("codex preflight checks the model and each reported pool window before spawning", async () => {
  const lines = (used) => [JSON.stringify({ payload: { rate_limits: { primary: { used_percent: used, window_minutes: 300 }, secondary: { used_percent: 20, window_minutes: 10080 } } } })];
  const readers = (used, cache = '{"models":[{"slug":"gpt-6.1-terra"}]}') => ({ modelsCache: () => cache, rolloutLines: () => lines(used) });
  for (const [reader, code] of [[readers(91), "codex-pool-floor"], [readers(10, "{}"), "codex-model-unknown"], [{ modelsCache: () => '{}', rolloutLines: () => null }, "codex-model-unknown"]]) {
    const fake = fakeSpawn();
    const { exit, out } = await answer(["--cap", "codex-cli", "--prompt", LINE, "--model", "gpt-6.1-terra"], { ...fake, codexReaders: reader });
    assert.equal(exit, 2);
    assert.equal(out.code, code);
    assert.equal(fake.calls.length, 0);
  }
  const fake = fakeSpawn();
  assert.equal((await answer(["--cap", "codex-cli", "--prompt", LINE, "--model", "gpt-6.1-terra"], { ...fake, codexReaders: readers(10) })).exit, 0);
  assert.equal(fake.calls.length, 1);
});

test("a bench holding its seat card starts its body with LARES_SEAT_CARD naming it; CONTROL: a cwd with no card carries none", async () => {
  const bench = mkdtempSync(join(tmpdir(), "seat-env-"));
  mkdirSync(join(bench, ".lares")); writeFileSync(join(bench, ".lares", "seat"), "pet: x\n");
  const seated = fakeSpawn();
  assert.equal((await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", bench], seated)).exit, 0);
  assert.equal(seated.calls[0].opts.env.LARES_SEAT_CARD, join(bench, ".lares", "seat"));
  const bare = fakeSpawn();
  await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", mkdtempSync(join(tmpdir(), "seat-env-"))], bare);
  assert.equal(bare.calls[0].opts.env.LARES_SEAT_CARD, undefined);
});

// ---- the lanai launch: doors-only per harness (a reader or surveyor seats at place=lanai with no bench) ----
const LARES_ONLY = { mcpServers: { lares: { command: "lares", args: ["mcp", "aho"] } } };

test("doors-only claude-cli mounts the lares server alone and drops every built-in tool", () => {
  const argv = launchPlan({ cap: "claude-cli", prompt: LINE, model: "haiku", doorsOnly: true }).argv;
  assert.ok(argv.includes("--strict-mcp-config"));
  assert.deepEqual(JSON.parse(argv[argv.indexOf("--mcp-config") + 1]), LARES_ONLY);
  assert.equal(argv[argv.indexOf("--tools") + 1], "");
  assert.equal(argv[argv.indexOf("--allowedTools") + 1], "mcp__lares");
  assert.equal(argv[argv.indexOf("--model") + 1], "haiku");
  assert.ok(!argv.some((a) => /^--(?:dangerously|permission-mode)/.test(a)));
});

test("doors-only codex turns the shell tool off, mounts the lares server and stays out of danger-full-access", () => {
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly: true }).argv;
  const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? [a] : []));
  assert.ok(confs.includes("features.shell_tool=false"));
  assert.ok(confs.includes('mcp_servers.lares.command="lares"'));
  assert.ok(confs.includes('mcp_servers.lares.args=["mcp","aho"]'));
  assert.ok(!argv.includes("danger-full-access"));
  assert.equal(argv[argv.indexOf("-s") + 1], "read-only");
  assert.equal(argv.at(-1).startsWith("<<~ set lares=`aim`"), true);
});

test("doors-only copilot-cli limits the tool list to the lares server and mounts it by --additional-mcp-config", () => {
  const plan = launchPlan({ cap: "copilot-cli", prompt: LINE, model: "claude-haiku-4.5", doorsOnly: true });
  const argv = plan.argv;
  assert.equal(plan.bin, "copilot");
  assert.deepEqual(JSON.parse(argv[argv.indexOf("--additional-mcp-config") + 1]), LARES_ONLY);
  assert.equal(argv[argv.indexOf("--available-tools") + 1], "lares");
  assert.ok(argv.includes("--disable-builtin-mcps"));
  assert.ok(argv.includes("--no-ask-user"));
  assert.equal(argv[argv.indexOf("--model") + 1], "claude-haiku-4.5");
  assert.ok(!argv.some((a) => /^--(?:allow-all|yolo)/.test(a)));
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  assert.ok(argv[argv.indexOf("-p") + 1].startsWith(seed));
});

test("a copilot launch without doors-only refuses by name with its cure, and a plain plan keeps its argv", () => {
  assert.throws(() => launchPlan({ cap: "copilot-cli", prompt: LINE }), (e) => e instanceof LaunchRefused && e.code === "launch-copilot-doors-only" && /--doors-only/.test(e.message));
  assert.ok(!launchPlan({ cap: "claude-cli", prompt: LINE }).argv.includes("--strict-mcp-config"));
  assert.ok(launchPlan({ cap: "codex-cli", prompt: LINE }).argv.includes("danger-full-access"));
});

test("--doors-only and --seat-card ride the CLI; the child carries LARES_SEAT_CARD from the named card", async () => {
  const card = join(mkdtempSync(join(tmpdir(), "lanai-")), ".lares", "seat");
  mkdirSync(join(card, ".."), { recursive: true });
  for (const cap of ["claude-cli", "codex-cli", "copilot-cli"]) {
    const { calls, ...deps } = fakeSpawn();
    const { exit, out } = await answer(["--cap", cap, "--prompt", LINE, "--cwd", "/tmp", "--doors-only", "--seat-card", card], deps);
    assert.equal(exit, 0, JSON.stringify(out));
    assert.equal(calls[0].opts.env.LARES_SEAT_CARD, card);
    assert.equal(calls[0].opts.env.LARES_SUMMONED, "cold-reader");
  }
});

test("a seat-card that names no absolute path refuses launch-seat-card-malformed, and nothing starts", async () => {
  for (const card of ["relative/seat", "--x", "/a b/seat\nx"]) {
    const { calls, ...deps } = fakeSpawn();
    const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/tmp", "--seat-card", card], deps);
    assert.equal(exit, 2, card);
    assert.equal(out.code, "launch-seat-card-malformed");
    assert.equal(calls.length, 0);
  }
});

test("--seat-card-text lands the card at the --seat-card path before the child starts; a card that cannot land refuses and starts nothing", async () => {
  const dir = mkdtempSync(join(tmpdir(), "seat-card-"));
  const at = join(dir, "place", ".lares", "seat");
  const text = "bench: " + join(dir, "place") + "\n";
  const { calls, ...deps } = fakeSpawn();
  const { exit } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/tmp", "--doors-only", "--seat-card", at, "--seat-card-text", Buffer.from(text).toString("base64url")], deps);
  assert.equal(exit, 0);
  assert.equal(readFileSync(at, "utf8"), text);
  assert.equal(calls[0].opts.env.LARES_SEAT_CARD, at);
  const blocked = fakeSpawn();
  writeFileSync(join(dir, "file"), "x");
  const refused = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", "/tmp", "--seat-card", join(dir, "file", ".lares", "seat"), "--seat-card-text", Buffer.from(text).toString("base64url")], { spawn: blocked.spawn, holdsDir: () => true });
  assert.equal(refused.out.code, "launch-seat-card-unwritable");
  assert.equal(blocked.calls.length, 0);
});

test("a seated launch holds the body's stdout, stderr and exit code in a log beside its seat, and names that log in the answer", async () => {
  const bench = mkdtempSync(join(tmpdir(), "held-log-"));
  mkdirSync(join(bench, ".lares"), { recursive: true });
  writeFileSync(join(bench, ".lares", "seat"), `bench: ${bench}\n`);
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", bench], deps);
  const held = join(bench, ".lares", "body-cold-reader-reader_cold_reads.log");
  assert.equal(exit, 0);
  assert.equal(out.log, held);
  assert.equal(typeof calls[0].opts.stdio[1], "number");
  assert.equal(calls[0].opts.stdio[1], calls[0].opts.stdio[2]);
  assert.match(readFileSync(held, "utf8"), /== body start cold-reader:writer\/reader.cold.reads cap=claude-cli pid=4242/);
  calls[0].child.emit("exit", 3, null);
  assert.match(readFileSync(held, "utf8"), /== body exit cold-reader:writer\/reader.cold.reads code=3 signal=none/);
});

test("a launch with no seat and no named log holds nothing and names no log", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", mkdtempSync(join(tmpdir(), "unseated-"))], deps);
  assert.equal(out.log, undefined);
  assert.deepEqual(calls[0].opts.stdio, ["ignore", "ignore", "ignore"]);
});

test("a seated body reads its card before the slow wake read, so a tool that yields early still knows its seat", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const argv = launchPlan({ cap, prompt: LINE, seated: true }).argv;
    const prompt = cap === "claude-cli" ? argv[argv.indexOf("-p") + 1] : argv.at(-1);
    assert.ok(prompt.includes('cat "$LARES_SEAT_CARD"'));
    assert.ok(prompt.indexOf('cat "$LARES_SEAT_CARD"') < prompt.indexOf("lares spirit om"));
    const bare = launchPlan({ cap, prompt: LINE }).argv;
    assert.ok(!(cap === "claude-cli" ? bare[bare.indexOf("-p") + 1] : bare.at(-1)).includes("LARES_SEAT_CARD"));
  }
});

test("a held log that takes no append refuses by its own name, and nothing starts", async () => {
  const bench = mkdtempSync(join(tmpdir(), "held-shut-"));
  mkdirSync(join(bench, ".lares"), { recursive: true });
  writeFileSync(join(bench, ".lares", "seat"), `bench: ${bench}\n`);
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["--cap", "claude-cli", "--prompt", LINE, "--cwd", bench], { spawn, holdsDir: () => true, openLog: () => { throw new Error("EACCES"); } });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-held-log-unwritable");
  assert.equal(calls.length, 0);
});

// ONE ENGINE (forge-engine): the pool reads once; the rollout walk already reads every candidate file until a reading answers, so no second read retries it.
test("codex preflight reads the pool once; a null reading refuses with no second read", () => {
  let reads = 0;
  assert.throws(() => codexPreflight(null, { modelsCache: () => "{}", rolloutLines: () => { reads++; return null; } }), (e) => e.code === "codex-pool-unavailable");
  assert.equal(reads, 1);
});
