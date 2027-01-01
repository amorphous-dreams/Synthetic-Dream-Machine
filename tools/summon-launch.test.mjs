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
import { spawnSync } from "node:child_process";
import { CARRY_ON, WAKE_CLOSE, cardOf, cardOfAnswer, turnOf, wakeSeedOf, wakeWordsOf } from "./body-wake.mjs";
import { BODY_NICE, CODEX_DOOR_ENV, CODEX_WAKE_SCRIPT, EWER_SETTINGS, codexWakeHookWhy, arrivedLines, LANAI_CODEX_RULES, LAUNCH_CAPS, LaunchRefused, bothHands, claudeProjectEnv, codexPreflight, launch, launchPlan, run } from "./summon-launch.mjs";
import { wakeLineOfStream, wakeOfLine } from "../packages/lararium-mesh/src/wake-line.ts";
import * as core from "../packages/lararium-mesh/dist/spirit-summons.js";
import { streamRefOf } from "../packages/lararium-mesh/dist/shrine-pin.js";
import { bindCall } from "../packages/lararium-tw5/dist/modules/call.js";

const HASH = "ab".repeat(32);
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
const OWN = "lar:///ha.ka.ba/shrine/spirit/cold-reader";
const STREAM = `${OWN}/reader.cold.reads`;
const LINE = `lares spirit om cold-reader stream=${STREAM}`;

test("each cap carries the checkout seed byte-for-byte in system instructions", () => {
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  for (const cap of ["claude-cli", "codex-cli"]) {
    const argv = launchPlan({ cap, prompt: LINE }).argv;
    // RED before: Codex took `-c instructions=…` silently and handed the model nothing (codex 0.178 `debug prompt-input`), so pueo's
    // Luna body (2026-12-19) woke with no seed and read its line as text; `developer_instructions` reaches the model.
    const instructions = (cap === "claude-cli" ? argv[argv.indexOf("--append-system-prompt") + 1] : JSON.parse(argv.find((v) => v.startsWith("developer_instructions="))?.slice("developer_instructions=".length))).slice(0, seed.length);
    assert.equal(createHash("sha256").update(instructions).digest("hex"), createHash("sha256").update(seed).digest("hex"));
    if (cap === "codex-cli") assert.ok(!argv.some((v) => v.startsWith("instructions=")), "no dead key rides a Codex launch");
  }
});

test("RED codex-cli: the seed's tail names the one wake line as the command the body runs first (codex.breathes-its.wake)", () => {
  // RED before: pueo's Luna body read its bare line as text, never ran `lares spirit om`, and exited 0 in 25 s with no ah.
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  for (const doorsOnly of [false, true]) {
    const { argv, turn } = launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly });
    const dev = JSON.parse(argv.find((v) => v.startsWith("developer_instructions=")).slice("developer_instructions=".length));
    const tail = dev.slice(seed.length);
    assert.ok(tail.includes(`\`${LINE}\``), "the tail quotes the line itself");
    assert.match(tail, /Run it first/);
    assert.match(tail, /\bah\b/);
    assert.match(tail, /\bhum\b/);
    assert.equal(turn.split("\n").at(-1), LINE, "the prompt ends on the line, whole");
  }
});

test("the wake spells the calls a stream makes, its pet and bearing read off the line, so no body lists tools to find them", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const tail = wakeSeedOf(cap, "SEED", LINE, true);
    assert.ok(tail.includes("`lares spirit ah cold-reader <<'EOF'`"), "the ah, whole");
    assert.ok(tail.includes("`lares spirit hum cold-reader bearing=reader.cold.reads <<'EOF'`"), "the hum, whole");
    assert.ok(tail.includes("`lares get title=<address> aperture=arc`"), "a page read");
    assert.ok(tail.includes(`your card again: \`${LINE}\``), "the card read");
    assert.match(tail, /listing no tools and printing no tool description/);
  }
  assert.ok(wakeSeedOf("codex-cli", "SEED", `lares spirit om cold-reader stream=${OWN}#/intent`).includes("`lares spirit hum cold-reader <<'EOF'`"), "an #/intent stream hums with no bearing");
  assert.match(CARRY_ON["codex-cli"], /tools\.goals__create_goal\(\{objective:/, "the goal call, named where Codex hunted its tool list for it");
});

test("a body that holds the doors alone hears its ah and hum as calls to the lares tool, never as a shell block its read-only sandbox refuses; CONTROL: a forge body keeps the terminal lines", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const heard = (doorsOnly) => launchPlan({ cap, prompt: LINE, doorsOnly }).argv.map((v) => v.startsWith("developer_instructions=") ? JSON.parse(v.slice("developer_instructions=".length)) : v).join("\n").split("THE WAKE:")[1];
    const lanai = heard(true), forge = heard(false);
    for (const breath of ["ah", "hum"]) {
      assert.ok(lanai.includes(`"title": "${STREAM}", "breath": "${breath}"`), `${cap}: a lanai ${breath} goes to the lares tool`);
      assert.ok(!lanai.includes(`lares spirit ${breath}`), `${cap}: no lanai ${breath} goes to the shell`);
      assert.ok(forge.includes(`lares spirit ${breath} cold-reader`), `${cap}: a forge ${breath} stays a terminal line`);
    }
  }
});

test("RED claude-cli: a Claude body hears the wake a Codex body hears; only the harness's own close differs (operator 2026-12-20)", () => {
  // RED before: a Claude body took the seed and a bare line, with no word naming the line a command or saying who called.
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  for (const doorsOnly of [false, true]) {
    const codex = launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly }).argv;
    const claude = launchPlan({ cap: "claude-cli", prompt: LINE, doorsOnly }).argv;
    const codexTail = JSON.parse(codex.find((v) => v.startsWith("developer_instructions=")).slice("developer_instructions=".length)).slice(seed.length);
    const claudeTail = claude[claude.indexOf("--append-system-prompt") + 1].slice(seed.length);
    assert.equal(claudeTail, codexTail.replace(WAKE_CLOSE["codex-cli"], WAKE_CLOSE["claude-cli"]));
    assert.ok(claudeTail.includes(WAKE_CLOSE["claude-cli"]) && claudeTail.includes(`\`${LINE}\``));
  }
});

test("RED codex-cli: the wake tail names how exec ends a body and what keeps it open, so a first final answer never ends the work early (forge-hand.the-body.leaves-its.words)", () => {
  // RED before: pueo's Luna body (2026-12-19 11:11, rollout 01a28dff) ran its om, read six files, then closed its one exec turn on
  // "I haven't made that change yet … I can't report this wake as complete without doing that work", exit 0, no ah: the seed's
  // turn frame closes each turn on a yield, and under `codex exec` the first close ends the body for good.
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const dev = JSON.parse(launchPlan({ cap: "codex-cli", prompt: LINE }).argv.find((v) => v.startsWith("developer_instructions=")).slice("developer_instructions=".length));
  const tail = dev.slice(seed.length);
  assert.match(tail, /ends the body at a final answer unless a goal you set still stands open/);
  assert.match(tail, /an open goal opens your next turn by itself/);
  assert.match(tail, /never a status or a plan/);
});

test("RED codex-cli: a forge launch trusts its own bench as Codex's project, and no other road (codex.breathes-its.wake)", () => {
  // RED before: Codex warned "Untrusted project-local configuration is disabled" and skipped the bench's `.codex/config.toml`.
  const bench = "/lar/forge/benches/bench-1/the.dotted.bench";
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE, cwd: bench }).argv;
  const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? [a] : []));
  assert.ok(confs.includes(`projects={${JSON.stringify(bench)}={trust_level="trusted"}}`), "the bench alone stands trusted, keyed whole (a dotted path breaks a dotted -c key)");
  assert.ok(!argv.includes("--trust"), "no trust persists into the shared home");
  assert.ok(!argv.some((a) => /^--dangerously/.test(a)));
  assert.ok(!launchPlan({ cap: "codex-cli", prompt: LINE }).argv.some((a) => a.startsWith("projects=")), "a plan with no bench trusts nothing");
  assert.ok(!launchPlan({ cap: "codex-cli", prompt: LINE, cwd: bench, doorsOnly: true }).argv.some((a) => a.startsWith("projects=")), "a lanai room holds no project");
  assert.ok(!launchPlan({ cap: "claude-cli", prompt: LINE, cwd: bench }).argv.some((a) => a.startsWith("projects=")));
});

test("codex itself reads the seed, the wake and the bench's trusted config off the launch argv (skips where no codex stands)", (t) => {
  const probe = spawnSync("codex", ["--version"], { encoding: "utf8" });
  if (probe.status !== 0) { t.skip("no codex binary on this host"); return; }
  const root = mkdtempSync(join(tmpdir(), "codex-wake-"));
  const home = join(root, "home"), mirror = join(root, "mirror.git"), bench = join(root, "benches", "the.dotted.bench");
  mkdirSync(home);
  writeFileSync(join(home, "config.toml"), "");
  const g = (...args) => assert.equal(spawnSync("git", args, { encoding: "utf8" }).status, 0, args.join(" "));
  g("init", "-q", "--bare", mirror);
  const seedTree = join(root, "seed");
  g("init", "-q", seedTree);
  mkdirSync(join(seedTree, ".codex"));
  writeFileSync(join(seedTree, ".codex", "config.toml"), 'sandbox_mode = "danger-full-access"\n');
  g("-C", seedTree, "add", ".");
  g("-C", seedTree, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "c");
  g("-C", seedTree, "push", "-q", mirror, "HEAD:refs/heads/develop");
  g("-C", mirror, "worktree", "add", "-q", bench, "develop");
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE, cwd: bench }).argv;
  const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? ["-c", a] : []));
  const out = spawnSync("codex", ["debug", "prompt-input", ...confs, LINE], { cwd: bench, encoding: "utf8", env: { ...process.env, CODEX_HOME: home } });
  assert.equal(out.status, 0, out.stderr);
  const input = JSON.parse(out.stdout);
  const dev = input.filter((m) => m.role === "developer").flatMap((m) => (m.content ?? []).map((c) => c.text ?? ""));
  assert.ok(dev.some((text) => text.includes("`sandbox_mode` is `danger-full-access`")), "the bench's own .codex/config.toml reads: Codex trusts the bench");
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  assert.ok(dev.some((text) => text.startsWith(seed) && text.includes(`\`${LINE}\``)), "the model reads the seed whole, then the wake");
  assert.equal(input.at(-1).content[0].text, LINE);
});

// THE LAW'S EDGE (watch.leads-the.wake): a body's orders come from its card alone, and no prompt carries an `aim`. The words a
// forge body hears first name no work and open no turn, so they ride ahead of the line; nothing else may.
test("ONE CARD: every launch's prompt ends on the one wake line, its om rendering the card; no code-composed card piece rides it", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const prompt = launchPlan({ cap, prompt: LINE }).turn;
    assert.equal(prompt, turnOf(cap, LINE), "the prompt holds the line, byte for byte");
    // RED before: an `aim` sigil invited the body to open (and suspend) a turn, and two environment records rode two cards.
    assert.doesNotMatch(prompt, /lares=`aim`|operator-environment|Then read your stream/);
    assert.doesNotMatch(wakeWordsOf(cap), /lar:|cold-reader|stream=/, "the words name no work");
  }
  const lanai = launchPlan({ cap: "copilot-cli", prompt: LINE, doorsOnly: true }).argv;
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  assert.equal(lanai[lanai.indexOf("-p") + 1], `${seed}\n\n${turnOf("copilot-cli", LINE)}`, "a Copilot lanai carries the seed, then the turn every body opens on");
});

test("a forge Codex seat hears the boot seed once: whole as developer instructions, the project docs read at zero bytes", () => {
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE }).argv;
  assert.ok(argv.includes("project_doc_max_bytes=0"), "AGENTS.override.md links the seed; a budget past zero reads it twice");
  const handed = argv.find((v) => v.startsWith("developer_instructions="));
  assert.ok(JSON.parse(handed.slice("developer_instructions=".length)).startsWith(seed), "the one copy stands whole");
});

test("each cap hands the stream it serves and refuses a pin, a grant, an address or a work= line", () => {
  for (const cap of ["claude-cli", "codex-cli"]) {
    const plan = launchPlan({ cap, prompt: LINE });
    assert.equal(plan.turn.split("\n").at(-1), LINE);
    assert.deepEqual([plan.pet, plan.stream, plan.shrine, plan.bearing, plan.address], ["cold-reader", STREAM, OWN, "reader.cold.reads", "cold-reader/reader.cold.reads"]);
    assert.throws(() => launchPlan({ cap, prompt: `${LINE} work=lar:///w/x` }), /launch-prompt-malformed/);
    assert.throws(() => launchPlan({ cap, prompt: `${LINE} act=read-it` }), /launch-prompt-malformed/, "the act rides the record, never the line");
    assert.throws(() => launchPlan({ cap, prompt: `wake as cold-reader (cold-reader:writer/reader.cold.reads): lares spirit om cold-reader shrine=${SHRINE}@${HASH} bearing=reader.cold.reads` }), /launch-prompt-malformed/, "the pinned line burned");
    assert.throws(() => launchPlan({ cap, prompt: LINE.replace("stream=", "mandate=") }), /launch-prompt-malformed/);
    assert.throws(() => launchPlan({ cap, prompt: `lares spirit om cold-reader stream=${SHRINE}/reader.cold.reads` }), /launch-prompt-malformed/, "a stream of another pet's shrine");
  }
  // An #/intent stream wakes the same way; its file and branch word reads `intent`.
  const intent = launchPlan({ cap: "claude-cli", prompt: `lares spirit om cold-reader stream=${OWN}#/intent` });
  assert.deepEqual([intent.stream, intent.bearing, intent.address], [`${OWN}#/intent`, "intent", "cold-reader/#/intent"]);
  // The line names no face: the body reaches the face the house wears, so a face on the line reads malformed.
  assert.throws(() => launchPlan({ cap: "claude-cli", prompt: `lares spirit om cold-reader stream=${OWN}#/intent face=2` }), /launch-prompt-malformed/);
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
// No suite reads a live house: this fixture supplies a whole card.
const DARK = { read: async () => ({ stdout: JSON.stringify({ ok: true, data: { card: {}, text: "test card" } }) }) };
const answer = async (argv, deps) => { const out = []; const exit = await run(argv, { card: DARK, ...deps, out: (l) => out.push(JSON.parse(l)) }); return { exit, out: out[0] }; };

test("claude-cli starts `claude -p <its words, then the one line> --model <slug>`, detached, and names its pid", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, "model=claude-fable-5-2", "cwd=/tmp"], deps);
  assert.equal(exit, 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].bin, "claude");
  assert.deepEqual(calls[0].argv, launchPlan({ cap: "claude-cli", prompt: LINE, model: "claude-fable-5-2", card: "test card" }).argv);
  assert.equal(calls[0].opts.detached, true);
  assert.equal(calls[0].opts.cwd, "/tmp");
  assert.equal(calls[0].opts.env.LARES_SUMMONED, "cold-reader");
  assert.equal(calls[0].child.unrefed, true);
  assert.deepEqual(out, { ok: true, cap: "claude-cli", pid: 4242, argv: ["claude", ...calls[0].argv] });
});

test("a summons naming no model passes no --model; the line rides as written", () => {
  const { argv, turn } = launchPlan({ cap: "claude-cli", prompt: LINE });
  assert.ok(!argv.includes("--model"));
  assert.equal(turn.split("\n").at(-1), LINE);
});

test("a claude body launches with every tool admitted: one permission mode, no tool list (hospitality, never fetters)", () => {
  const argv = launchPlan({ cap: "claude-cli", prompt: LINE, model: "opus" }).argv;
  assert.equal(argv[argv.indexOf("--permission-mode") + 1], "bypassPermissions");
  assert.ok(!argv.some((a) => /^--(?:allowedTools|allowed-tools|disallowedTools|tools)$/.test(a)), argv.join(" "));
  assert.deepEqual(argv.slice(-2), ["--model", "opus"]);
});

test("a codex body runs unwalled with network: danger-full-access, no approval ask", () => {
  const argv = launchPlan({ cap: "codex-cli", prompt: LINE }).argv;
  assert.equal(argv[argv.indexOf("-s") + 1], "danger-full-access");
  assert.ok(argv.includes('approval_policy="never"'));
  assert.ok(!argv.some((a) => /network_access=false/.test(a)));
});

test("the launch tool takes no allowed-tools: the word refuses as usage, and nothing starts", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, "allowed-tools=Read"], deps);
  assert.equal(exit, 2);
  assert.equal(out.code, "usage");
  assert.equal(calls.length, 0);
  assert.equal(Object.hasOwn(core, "ALLOWED_TOOLS"), false);
});

test("a stream speaks its one line, and the launch reads it back apart", () => {
  assert.equal(wakeLineOfStream(STREAM, "forge"), `lares spirit om cold-reader stream=lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads`, "a stream resting in another realm crosses absolute");
  assert.equal(wakeLineOfStream("lar:///ha.ka.ba/memory/wake/0123456789abcdef"), null, "a wake record speaks no line");
  // The core's own summons speaks the same line through launchPlan: the stream rests in the forge, so its address leads with it.
  const line = core.wakeLineOfStream(STREAM, "forge");
  assert.equal(line, `lares spirit om cold-reader stream=lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads`);
  const plan = launchPlan({ cap: "claude-cli", prompt: line });
  assert.deepEqual([plan.stream, plan.pet, plan.bearing], ["lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads", "cold-reader", "reader.cold.reads"]);
  assert.deepEqual(wakeOfLine(line), { pet: "cold-reader", stream: "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads", title: STREAM, island: "forge", shrine: OWN, name: "reader.cold.reads", word: "reader.cold.reads" });
});

/** One slot of a checkout carrier, read off its bag the way the vessel binds a CLI line against it. */
const slotOfBag = (file, slot) => {
  const text = readFileSync(new URL(`../bags/lararium/${file}`, import.meta.url), "utf8");
  const m = new RegExp("<<~ ahu slot=`" + slot.replace(/[/#]/g, "\\$&") + "`>>([\\s\\S]*?)<<~\\/ahu>>").exec(text);
  assert.ok(m, `${file} holds ${slot}`);
  return m[1];
};
const OM_CARRIER = "lar:///face.spirit.wakes";
/** The om carrier's live `#/takes`. */
const omReader = () => {
  const slots = {
    [`${OM_CARRIER}#/takes`]: slotOfBag("face.spirit.wakes.mem", "#/takes"),
  };
  return { textOf: (t) => slots[t] };
};
/** A launch line read apart as the CLI reads it: the pet on its seat, every other word a name=value param. */
const paramsOfLine = (line) => {
  const [, , , pet, ...rest] = line.split(" ");
  return { pet, ...Object.fromEntries(rest.map((w) => [w.slice(0, w.indexOf("=")), w.slice(w.indexOf("=") + 1)])) };
};

test("the launcher's own line runs as written through the om verb on either hand: the carrier takes stream=, and the stream it names reads", () => {
  const reader = omReader();
  for (const line of [wakeLineOfStream(STREAM, "forge"), wakeLineOfStream(`${OWN}#/intent`)]) {
    assert.ok(line !== null && launchPlan({ cap: "codex-cli", prompt: line }), line);
    const params = paramsOfLine(line);
    const bound = bindCall(reader, OM_CARRIER, OM_CARRIER, "om", params, "cli");
    assert.equal(bound.stream, params.stream, `the om carrier binds ${line}`);
    const ref = streamRefOf(bound.stream);
    assert.ok(ref !== null && ref.pet === "cold-reader" && ref.shrine === OWN, `the wake reads the stream the line names: ${line}`);
  }
});

test("a workdir the host holds none of refuses launch-workdir-absent, and nothing starts", async () => {
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/srv/none"], { spawn, holdsDir: () => false });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-workdir-absent");
  assert.match(out.message, /engine\.msg\.wakes/);
  assert.equal(calls.length, 0);
});

test("RED a body yields the processor to the crest everyone waits on, and starts all the same where the host refuses", async () => {
  const asked = [];
  const go = (setPriority) => answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp"], { ...fakeSpawn(), setPriority });
  assert.equal((await go((pid, nice) => asked.push([pid, nice]))).exit, 0);
  assert.deepEqual(asked, [[4242, BODY_NICE]]);
  assert.ok(BODY_NICE > 0);
  assert.equal((await go(() => { throw new Error("EACCES"); })).exit, 0);
});

test("the instance's stream appends to the log the launch names; a log that takes no append refuses and starts nothing", async () => {
  const opened = [];
  const { calls, ...deps } = fakeSpawn();
  const { exit } = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", "log=/srv/logs/a.log"], { ...deps, openLog: (file) => { opened.push(file); return "ignore"; } });
  assert.equal(exit, 0);
  assert.deepEqual(opened, ["/srv/logs/a.log"]);
  assert.deepEqual(calls[0].opts.stdio.slice(1), ["ignore", "ignore"]);
  const shut = fakeSpawn();
  const refused = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", "log=/srv/logs/a.log"], { spawn: shut.spawn, holdsDir: () => true, openLog: () => { throw new Error("EACCES"); } });
  assert.equal(refused.exit, 2);
  assert.equal(refused.out.code, "launch-log-unwritable");
  assert.match(refused.out.message, /log=\/absolute\/file/);
  assert.equal(shut.calls.length, 0);
});

test("any prompt past the one line refuses, and nothing starts", async () => {
  for (const prompt of [`${LINE}\nand also read this brief`, "do the task", `${LINE} --dangerously-skip-permissions`, LINE.replace("om cold-reader", "om other-pet"), LINE.replace("/cold-reader/", "/other-pet/"), LINE.replace("stream=lar:///", "stream=lar://x@y/")]) {
    const { calls, spawn } = fakeSpawn();
    const { exit, out } = await answer(["cap=claude-cli", `prompt=${prompt}`], { spawn });
    assert.equal(exit, 2, prompt);
    assert.equal(out.code, "launch-prompt-malformed");
    assert.match(out.message, /engine\.msg\.wakes|log=\/absolute\/file/, "the refusal names its cure");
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
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`], { spawn, holdsDir });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-cap-absent");
  assert.match(out.message, /command -v claude/);
});

test("dry-run=true prints the argv and spawns nothing", async () => {
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, `cwd=${mkdtempSync(join(tmpdir(), "bare-"))}`, "dry-run=true"], { spawn });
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
  assert.deepEqual(plan.argv.slice(3, -1), ["-m", "gpt-6.1-terra", "-c", 'model_reasoning_effort="low"', "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-c", "project_doc_max_bytes=0", "--disable", "mcp_lazy_stdio_startup", "-c", "mcp_servers.lares.startup_timeout_sec=90", "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]', "-c", 'mcp_servers.lares.env_vars=["LAR_ROOT","LARES_SUMMONED","LARES_COMPOSE_FILE","COMPOSE_PROJECT_NAME"]', "-c", 'mcp_servers.lares.default_tools_approval_mode="approve"']);
  assert.match(plan.turn, /lares spirit om cold-reader/);
  assert.deepEqual(launchPlan({ cap: "codex-cli", prompt: LINE }).argv.slice(0, 2), ["exec", "-c"]);
});

test("codex preflight checks the model and each reported pool window before spawning", async () => {
  const lines = (used, week = 20) => [JSON.stringify({ payload: { rate_limits: { primary: { used_percent: used, window_minutes: 300 }, secondary: { used_percent: week, window_minutes: 10080 } } } })];
  const readers = (used, cache = '{"models":[{"slug":"gpt-6.1-terra"}]}', week = 20) => ({ modelsCache: () => cache, rolloutLines: () => lines(used, week) });
  // The five-hour window spends to its last percent and refuses once nothing remains; the weekly window keeps ten percent back.
  for (const [reader, code] of [[readers(100), "codex-pool-floor"], [readers(10, undefined, 91), "codex-pool-floor"], [readers(10, "{}"), "codex-model-unknown"], [{ modelsCache: () => '{}', rolloutLines: () => null }, "codex-model-unknown"]]) {
    const fake = fakeSpawn();
    const { exit, out } = await answer(["cap=codex-cli", `prompt=${LINE}`, "model=gpt-6.1-terra"], { ...fake, codexReaders: reader });
    assert.equal(exit, 2);
    assert.equal(out.code, code);
    assert.equal(fake.calls.length, 0);
  }
  const fake = fakeSpawn();
  assert.equal((await answer(["cap=codex-cli", `prompt=${LINE}`, "model=gpt-6.1-terra"], { ...fake, codexReaders: readers(10) })).exit, 0);
  assert.equal(fake.calls.length, 1);
  const spent = fakeSpawn();
  assert.equal((await answer(["cap=codex-cli", `prompt=${LINE}`, "model=gpt-6.1-terra"], { ...spent, codexReaders: readers(99) })).exit, 0, "a five-hour window with one percent left still launches");
  assert.equal(spent.calls.length, 1);
});

test("a refusing reading gets one probe turn: the reading that arrives decides, and no probe reading leaves the refusal standing", async () => {
  const depleted = JSON.stringify({ payload: { rate_limits: { rate_limit_reached_type: "workspace_owner_credits_depleted" } } });
  const open = JSON.stringify({ payload: { rate_limits: { primary: { used_percent: 5, window_minutes: 300 }, secondary: { used_percent: 40, window_minutes: 10080 } } } });
  for (const [after, exit] of [[open, 0], [depleted, 2], [null, 2]]) {
    let probes = 0, held = [depleted];
    const fake = fakeSpawn();
    const reader = { modelsCache: () => "{}", rolloutLines: () => held, probe: async () => { probes++; if (after !== null) held = [after]; } };
    const got = await answer(["cap=codex-cli", `prompt=${LINE}`], { ...fake, codexReaders: reader });
    assert.equal(got.exit, exit, String(after));
    assert.equal(probes, 1);
    assert.equal(fake.calls.length, exit === 0 ? 1 : 0);
  }
  let probes = 0;
  await answer(["cap=codex-cli", `prompt=${LINE}`], { ...fakeSpawn(), codexReaders: { modelsCache: () => "{}", rolloutLines: () => [open], probe: async () => { probes++; } } });
  assert.equal(probes, 0, "an open reading spends no probe");
});

test("the pool reads by arrival: unseen rollouts decide, the tightest of them binds, and none arrived keeps the held reading", () => {
  const at = (used) => [JSON.stringify({ payload: { rate_limits: { primary: { used_percent: used, window_minutes: 300 } } } })];
  const read = (file) => at(Number(file.split("-")[1]));
  const first = arrivedLines(["r-20", "r-95"], {}, read);
  assert.deepEqual(first.lines, at(95));
  const second = arrivedLines(["r-20", "r-95"], first.seen, read);
  assert.deepEqual(second.lines, at(95), "nothing arrived: the held reading stands");
  const third = arrivedLines(["r-20", "r-95", "r-30"], second.seen, read);
  assert.deepEqual(third.lines, at(30), "a newly arrived rollout decides, whatever its name or time");
});

// ---- the lanai launch: doors-only per harness (a reader or surveyor wakes at place=lanai with no bench) ----
const LARES_ONLY = { mcpServers: { lares: { command: "lares", args: ["mcp", "aho"] } } };

test("doors-only claude-cli mounts the lares server alone, keeps a shell narrowed to `lares` and the two web tools, and refuses every other call", () => {
  const argv = launchPlan({ cap: "claude-cli", prompt: LINE, model: "haiku", doorsOnly: true }).argv;
  assert.ok(argv.includes("--strict-mcp-config"));
  assert.deepEqual(JSON.parse(argv[argv.indexOf("--mcp-config") + 1]), LARES_ONLY);
  assert.equal(argv[argv.indexOf("--tools") + 1], "Bash,WebSearch,WebFetch");
  const allowed = argv.slice(argv.indexOf("--allowedTools") + 1, argv.indexOf("--permission-mode"));
  assert.deepEqual(allowed, ["mcp__lares", "Bash(lares:*)", "WebSearch", "WebFetch"]);
  assert.equal(argv[argv.indexOf("--permission-mode") + 1], "dontAsk");
  // Iris's ewer rides the porch's body as its PostToolUse hook, at this checkout's own script.
  assert.deepEqual(JSON.parse(argv[argv.indexOf("--settings") + 1]), EWER_SETTINGS);
  for (const event of ["PostToolUse", "UserPromptSubmit", "Stop"]) assert.match(EWER_SETTINGS.hooks[event][0].hooks[0].command, /hooks\/lares-hear-hook\.mjs"$/);
  assert.match(EWER_SETTINGS.hooks.SessionEnd[0].hooks[0].command, /hooks\/lares-hum-hook\.mjs" --summoned$/);
  assert.match(EWER_SETTINGS.hooks.PostCompact[0].hooks[0].command, /hooks\/lares-postcompact-hook\.mjs" --summoned$/);
  assert.equal(argv[argv.indexOf("--model") + 1], "haiku");
  assert.ok(!argv.some((a) => /^--dangerously/.test(a)));
});

test("doors-only codex keeps its shell, mounts the lares server and stays out of danger-full-access", () => {
  const { argv, turn } = launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly: true });
  const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? [a] : []));
  assert.ok(!confs.includes("features.shell_tool=false"), "a porch body holds Iris's CLI hand");
  assert.ok(confs.includes('mcp_servers.lares.command="lares"'));
  assert.ok(confs.includes('mcp_servers.lares.args=["mcp","aho"]'));
  assert.ok(confs.includes('mcp_servers.lares.default_tools_approval_mode="approve"'), "the door's writes run under approval never");
  const disabled = argv.flatMap((a, i) => (argv[i - 1] === "--disable" ? [a] : []));
  assert.deepEqual(disabled, ["apps", "plugins", "mcp_lazy_stdio_startup"], "no connector or plugin rides a porch body, and the lares server starts with the body");
  assert.ok(!argv.includes("--dangerously-bypass-hook-trust"), "no hook takes a blanket trust");
  assert.ok(!argv.includes("--ephemeral"), "a goal needs a thread that persists");
  assert.ok(confs.some((c) => c.startsWith("mcp_servers.lares.startup_timeout_sec=")), "the harness waits for the seat to stand");
  assert.ok(!argv.includes("danger-full-access"));
  assert.equal(argv[argv.indexOf("-s") + 1], "read-only");
  assert.equal(turn, turnOf("codex-cli", LINE));
  // A lanai reader holds a window onto the sea: Codex takes `--search` only before `exec`, and refuses it after.
  assert.ok(argv.indexOf("--search") >= 0 && argv.indexOf("--search") < argv.indexOf("exec"), "live web search rides before exec");
  assert.ok(!launchPlan({ cap: "codex-cli", prompt: LINE }).argv.includes("--search"), "the forge launch shape stays as it stood");
});

test("doors-only copilot-cli limits the tool list to the lares server and a shell narrowed to `lares`, and mounts the server by --additional-mcp-config", () => {
  const plan = launchPlan({ cap: "copilot-cli", prompt: LINE, model: "claude-haiku-4.5", doorsOnly: true });
  const argv = plan.argv;
  assert.equal(plan.bin, "copilot");
  assert.deepEqual(JSON.parse(argv[argv.indexOf("--additional-mcp-config") + 1]), LARES_ONLY);
  assert.deepEqual(argv.slice(argv.indexOf("--available-tools") + 1, argv.indexOf("--allow-tool")), ["lares", "bash", "read_bash", "stop_bash"]);
  assert.deepEqual(argv.slice(argv.indexOf("--allow-tool") + 1), ["lares", "shell(lares:*)"]);
  assert.ok(argv.includes("--disable-builtin-mcps"));
  assert.ok(argv.includes("--no-ask-user"));
  assert.equal(argv[argv.indexOf("--model") + 1], "claude-haiku-4.5");
  assert.ok(!argv.some((a) => /^--(?:allow-all|yolo)/.test(a)));
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  assert.ok(argv[argv.indexOf("-p") + 1].startsWith(seed));
});

test("a copilot launch without doors-only refuses by name with its cure, and a plain plan keeps its argv", () => {
  assert.throws(() => launchPlan({ cap: "copilot-cli", prompt: LINE }), (e) => e instanceof LaunchRefused && e.code === "launch-copilot-doors-only" && /doors-only=true/.test(e.message) && !/--doors-only/.test(e.message));
  assert.ok(!launchPlan({ cap: "claude-cli", prompt: LINE }).argv.includes("--strict-mcp-config"));
  assert.ok(launchPlan({ cap: "codex-cli", prompt: LINE }).argv.includes("danger-full-access"));
});

test("doors-only=true rides the CLI as one name=value word; the child carries LARES_SUMMONED, its Spirit's pet", async () => {
  // codex-cli rides the pool preflight, whose own suite above seams its readers; these caps read none.
  for (const cap of ["claude-cli", "copilot-cli"]) {
    const { calls, ...deps } = fakeSpawn();
    const { exit, out } = await answer([`cap=${cap}`, `prompt=${LINE}`, "cwd=/tmp", "doors-only=true"], deps);
    assert.equal(exit, 0, JSON.stringify(out));
    assert.equal(calls[0].opts.env.LARES_SUMMONED, "cold-reader");
  }
  // A burned `--flag` reads as no word the launch knows: usage, nothing started.
  const { calls, ...deps } = fakeSpawn();
  const burned = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", "--doors-only"], deps);
  assert.equal(burned.exit, 2);
  assert.equal(burned.out.code, "usage");
  assert.equal(calls.length, 0);
});

test("a named log holds the body's stdout, stderr and exit code, and the answer names it", async () => {
  const bench = mkdtempSync(join(tmpdir(), "held-log-"));
  const held = join(bench, ".lares", "body-cold-reader-reader_cold_reads.log");
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, `cwd=${bench}`, `log=${held}`], deps);
  assert.equal(exit, 0);
  assert.equal(out.log, held);
  assert.equal(typeof calls[0].opts.stdio[1], "number");
  assert.equal(calls[0].opts.stdio[1], calls[0].opts.stdio[2]);
  assert.match(readFileSync(held, "utf8"), /== body start cold-reader\/reader.cold.reads cap=claude-cli pid=4242/);
  calls[0].child.emit("exit", 3, null);
  assert.match(readFileSync(held, "utf8"), /== body exit cold-reader\/reader.cold.reads code=3 signal=none/);
});

test("a launch with no named log holds nothing and names no log", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { out } = await answer(["cap=claude-cli", `prompt=${LINE}`, `cwd=${mkdtempSync(join(tmpdir(), "bare-"))}`], deps);
  assert.equal(out.log, undefined);
  assert.deepEqual(calls[0].opts.stdio.slice(1), ["ignore", "ignore"]);
});

test("a named log that takes no append refuses by its own name, and nothing starts", async () => {
  const bench = mkdtempSync(join(tmpdir(), "held-shut-"));
  const { calls, spawn } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, `cwd=${bench}`, `log=${join(bench, "body.log")}`], { spawn, holdsDir: () => true, openLog: () => { throw new Error("EACCES"); } });
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-log-unwritable");
  assert.equal(calls.length, 0);
});

// ONE ENGINE (forge-engine): the pool reads once; the rollout walk already reads every candidate file until a reading answers, so no second read retries it.
test("codex preflight reads the pool once; a null reading refuses with no second read", async () => {
  let reads = 0;
  await assert.rejects(codexPreflight(null, { modelsCache: () => "{}", rolloutLines: () => { reads++; return null; } }), (e) => e.code === "codex-pool-unavailable");
  assert.equal(reads, 1);
});

test("a claude-cli body on a bench keys one Claude project per repo, the mirror's slug, with auto memory off", () => {
  const bench = { readGitFile: () => "gitdir: /lar/realms/forge/repos/amorphous-dreams-Synthetic-Dream-Machine.git/worktrees/bench-4dcb-HSHxph\n", home: "/home/forge" };
  const env = claudeProjectEnv("/forge/benches/bench-4dcb-HSHxph", bench);
  assert.equal(env.CLAUDE_CODE_PROJECT_DIR_NAME, "amorphous-dreams-Synthetic-Dream-Machine");
  assert.equal(env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
  assert.ok(env.CLAUDE_CONFIG_DIR);
  // two benches on one mirror share the name; a cwd with no mirror worktree keys by its cwd, as Claude Code always does
  assert.equal(claudeProjectEnv("/forge/benches/bench-other", bench).CLAUDE_CODE_PROJECT_DIR_NAME, env.CLAUDE_CODE_PROJECT_DIR_NAME);
  assert.deepEqual(claudeProjectEnv("/tmp", { readGitFile: () => { throw new Error("ENOENT"); } }), {});
  assert.deepEqual(claudeProjectEnv("/repo", { readGitFile: () => "gitdir: /repo/.git\n" }), {});
});

test("a claude-cli body's Claude home follows the process HOME, never the passwd home (a forge body woke logged out)", () => {
  const saved = { HOME: process.env.HOME, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR };
  try {
    process.env.HOME = "/home/forge"; delete process.env.CLAUDE_CONFIG_DIR;
    const env = claudeProjectEnv("/forge/benches/bench-4dcb-HSHxph", { readGitFile: () => "gitdir: /lar/realms/forge/repos/sdm.git/worktrees/bench-4dcb-HSHxph\n" });
    assert.equal(env.CLAUDE_CONFIG_DIR, "/home/forge/.claude");
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

test("the forge and the work door spell one mirror name: owner and repo, every spelling of one origin naming one mirror", async () => {
  const { mirrorNameOf } = await import("./forge-launch.mjs");
  const { repoNameOf } = await import("../packages/lararium-mesh/src/config-defaults.ts");
  for (const spelling of ["git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git", "https://github.com/amorphous-dreams/Synthetic-Dream-Machine", "ssh://git@github.com/amorphous-dreams/Synthetic-Dream-Machine/"]) {
    assert.equal(mirrorNameOf(spelling), "amorphous-dreams-Synthetic-Dream-Machine.git");
    // The work door asks for `<repoNameOf>.git`, so the two meet on one mirror.
    assert.equal(mirrorNameOf(spelling), `${repoNameOf(spelling)}.git`);
  }
  assert.equal(mirrorNameOf("git@github.com:another-owner/Synthetic-Dream-Machine.git"), "another-owner-Synthetic-Dream-Machine.git");
});

test("a launch carries the stream it serves in LARES_SUMMONED, absolute where it crosses (wake.burns.into-the-stream)", async () => {
  const { calls, ...deps } = fakeSpawn();
  for (const stream of [STREAM, ...["forge", "bench_18", "4821"].map((wiki) => `lar://${wiki}/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads`)]) {
    const { exit } = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", `breath=${stream}`], deps);
    assert.equal(exit, 0);
    assert.equal(calls.at(-1).opts.env.LARES_SUMMONED, `cold-reader@${stream}`);
  }
  for (const bad of ["lar:///ha.ka.ba/memory/wake/1234567890abcdef", "forge:lar:///ha.ka.ba/memory/wake/owed-1234567890abcdef", `forge:${STREAM}`, "lar://Forge/ha.ka.ba/shrine/spirit/cold-reader/x", "lar://x@y/ha.ka.ba/shrine/spirit/cold-reader/x"]) {
    const refused = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", `breath=${bad}`], deps);
    assert.equal(refused.out.code, "launch-breath-malformed", bad);
  }
  assert.equal(calls.length, 4);
});

test("a malformed wake cannot enter a launched body's provenance", async () => {
  const { calls, ...deps } = fakeSpawn();
  const { exit, out } = await answer(["cap=claude-cli", `prompt=${LINE}`, "cwd=/tmp", "breath=not-a-wake"], deps);
  assert.equal(exit, 2);
  assert.equal(out.code, "launch-breath-malformed");
  assert.equal(calls.length, 0);
});

test("every forge body holds the lares server: Claude by --mcp-config beside its project settings, Codex started with the body", () => {
  const claude = launchPlan({ cap: "claude-cli", prompt: LINE }).argv;
  const at = claude.indexOf("--mcp-config");
  assert.ok(at > 0, "a forge Claude body names the lares server");
  assert.deepEqual(JSON.parse(claude[at + 1]).mcpServers.lares, { command: "lares", args: ["mcp", "aho"] });
  const codex = launchPlan({ cap: "codex-cli", prompt: LINE }).argv;
  assert.ok(codex.includes('mcp_servers.lares.command="lares"') && codex.includes("mcp_lazy_stdio_startup"));
});

test("a Codex body's lares server takes the house's names from the body's env, by name and never by value (codex.reads.its-stream)", () => {
  for (const doorsOnly of [false, true]) {
    const argv = launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly }).argv;
    const confs = argv.flatMap((a, i) => (argv[i - 1] === "-c" ? [a] : []));
    const forwarded = confs.find((c) => c.startsWith("mcp_servers.lares.env_vars="));
    assert.ok(forwarded, `${doorsOnly ? "a lanai" : "a forge"} Codex seat forwards env by name: Codex hands a stdio server no env it does not name`);
    assert.deepEqual(JSON.parse(forwarded.slice("mcp_servers.lares.env_vars=".length)), CODEX_DOOR_ENV);
    assert.ok(CODEX_DOOR_ENV.includes("LAR_ROOT") && CODEX_DOOR_ENV.includes("LARES_SUMMONED"), "the house root and the summoned mark reach the seat");
    assert.ok(!confs.some((c) => /^mcp_servers\.lares\.env[.=]/.test(c)), "no value rides the argv");
  }
});

// ---- both hands (lar:///ha.ka.ba/memory/rulings/every-agent-holds-both-hands): every launch shape, read from the table itself ----
test("every launch shape holds both of Iris's hands: the CLI reachable and the lares seat named, started with the body", () => {
  const shapes = [
    ...Object.keys(LAUNCH_CAPS).filter((cap) => cap !== "copilot-cli").map((cap) => ({ cap, doorsOnly: false })),
    ...Object.keys(LAUNCH_CAPS).map((cap) => ({ cap, doorsOnly: true })),
  ];
  assert.equal(shapes.length, 5, "the forge's two shapes and the lanai's three");
  for (const { cap, doorsOnly } of shapes) {
    const hands = bothHands(cap, launchPlan({ cap, prompt: LINE, doorsOnly }).argv);
    assert.deepEqual(hands, { cli: true, seat: true, eager: true }, `${cap}${doorsOnly ? " (lanai)" : ""} holds both hands`);
  }
});

test("the both-hands reader sees a missing hand: a shell turned off, a lazy seat, a tool list without the shell", () => {
  assert.equal(bothHands("codex-cli", ["exec", "-c", "features.shell_tool=false", "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]', "--disable", "mcp_lazy_stdio_startup"]).cli, false);
  assert.equal(bothHands("codex-cli", ["exec", "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]']).eager, false);
  // A Codex seat that forwards no house root lists no tool (codex.reads.its-stream): the reader names it no seat.
  assert.equal(bothHands("codex-cli", ["exec", "-c", 'mcp_servers.lares.command="lares"', "-c", 'mcp_servers.lares.args=["mcp","aho"]', "--disable", "mcp_lazy_stdio_startup"]).seat, false);
  assert.deepEqual(bothHands("claude-cli", ["-p", "x", "--mcp-config", JSON.stringify(LARES_ONLY), "--tools", "WebSearch,WebFetch", "--allowedTools", "mcp__lares", "--permission-mode", "dontAsk"]), { cli: false, seat: true, eager: true });
  assert.equal(bothHands("claude-cli", ["-p", "x", "--permission-mode", "bypassPermissions"]).seat, false);
  assert.equal(bothHands("copilot-cli", ["-p", "x", "--additional-mcp-config", JSON.stringify(LARES_ONLY), "--available-tools", "lares", "--allow-tool", "lares"]).cli, false);
});

test("the lanai's Codex rule lets `lares` run unasked and names no other command", () => {
  assert.match(LANAI_CODEX_RULES, /pattern = \["lares"\]/);
  assert.match(LANAI_CODEX_RULES, /decision = "allow"/);
  assert.equal((LANAI_CODEX_RULES.match(/prefix_rule\(/g) ?? []).length, 1);
});

// ---- codex.reads.its-stream: a forge Codex body needs the wake hook its bound home seats; a stale seat refuses by name ----
const HOME_TOML = (script) => `model = "x"\n\n[mcp_servers.lares]\ncommand = "lares"\n\n[[hooks.SessionStart]]\n\n[[hooks.SessionStart.hooks]]\ntype = "command"\ncommand = "H=\\"/c/packages/lares-cli/.claude-plugin/hooks/${script}\\"; [ -f \\"$H\\" ] || exit 0; exec node \\"$H\\""\ntimeout = 14\n\n[[hooks.SessionEnd]]\n\n[[hooks.SessionEnd.hooks]]\ntype = "command"\ncommand = "node /c/hooks/${CODEX_WAKE_SCRIPT}"\n`;

test("the wake-hook read: a home whose SessionStart names the one om script stands; the burned twin, none, or no file reads why", () => {
  assert.equal(codexWakeHookWhy(HOME_TOML("lares-om-hook.mjs")), null);
  assert.match(codexWakeHookWhy(HOME_TOML("lares-codex-om-hook.mjs")), /names lares-codex-om-hook\.mjs, never lares-om-hook\.mjs/);
  assert.equal(codexWakeHookWhy('model = "x"\n'), "its SessionStart seats no hook");
  assert.match(codexWakeHookWhy(null), /no Codex config\.toml/);
  // A SessionEnd hook naming the script never counts as the wake.
  assert.equal(codexWakeHookWhy(HOME_TOML("lares-hum-hook.mjs")).includes("never lares-om-hook.mjs"), true);
});

test("a forge Codex launch over a stale wake hook refuses before anything starts; a lanai launch reads its own room's hook", async () => {
  const pool = () => [JSON.stringify({ type: "event_msg", payload: { type: "token_count", rate_limits: { primary: { used_percent: 5, window_minutes: 300 }, secondary: { used_percent: 5, window_minutes: 10080 } } } })];
  const readers = (script) => ({ modelsCache: () => "{}", rolloutLines: pool, config: () => HOME_TOML(script) });
  await assert.rejects(codexPreflight(null, readers("lares-codex-om-hook.mjs")), (e) => e.code === "codex-wake-hook-unseated" && /lares home tend item=codex\.om-hook/.test(e.message));
  await codexPreflight(null, readers("lares-om-hook.mjs"));
  let spawned = 0;
  const spawn = () => { spawned++; const c = new EventEmitter(); c.pid = 1; c.unref = () => {}; setImmediate(() => c.emit("spawn")); return c; };
  await assert.rejects(launch(launchPlan({ cap: "codex-cli", prompt: LINE }), { cwd: "/" }, { codexReaders: readers("lares-codex-om-hook.mjs"), spawn, holdsDir: () => true }), (e) => e.code === "codex-wake-hook-unseated");
  assert.equal(spawned, 0, "nothing started");
  await launch(launchPlan({ cap: "codex-cli", prompt: LINE, doorsOnly: true }), { cwd: "/" }, { codexReaders: readers("lares-codex-om-hook.mjs"), spawn, holdsDir: () => true });
  assert.equal(spawned, 1, "a lanai room's own home seats its hook: the forge home's is never read for it");
});

test("RED every body, on a bench or in a lanai room, opens on one goal that rests on its stream; only the way its harness carries on differs", () => {
  const caps = Object.keys(CARRY_ON);
  assert.equal(new Set(caps.map((cap) => wakeWordsOf(cap).replace(CARRY_ON[cap], ""))).size, 1, "the ask reads the same for every mind");
  assert.match(wakeWordsOf("claude-cli"), /your first ah writes one, `goal: /);
  for (const cap of caps) assert.equal(/create_goal/.test(wakeWordsOf(cap)), cap === "codex-cli", "only Codex holds that tool");
  for (const cap of ["codex-cli", "claude-cli"]) assert.equal(launchPlan({ cap, prompt: LINE, doorsOnly: true }).turn, launchPlan({ cap, prompt: LINE }).turn, "the place changes no word");
});

// ── THE CARD RIDES THE LAUNCH (lar:///ha.ka.ba/memory/forge/plans/the-card-rides-the-launch) ──────────────────────────────────
const CARD = "! Waking card ~ cold-reader at measure\n\nYour stream: the reader reads cold.\nspan: measure";
const answerOf = (data) => `${JSON.stringify({ ok: true, data })}\n`;
const WHOLE = answerOf({ card: { uri: "lar:///ha.ka.ba/lares/templates/waking-card", aperture: "measure" }, text: CARD });
const NO_PACE = { pace: 0, sleep: async () => {} };
/** What a child that met no door leaves: the shim's exit, no envelope. */
const doorDark = () => Object.assign(new Error("Command failed: lares spirit om"), { code: 3 });

test("RED carded launch: the turn is the words, the card whole, then the one line as the way to read it fresh; no word sends the body to run the line first", () => {
  for (const cap of ["codex-cli", "claude-cli"]) {
    const plan = launchPlan({ cap, prompt: LINE, card: CARD });
    const { turn } = plan;
    assert.equal(turn, turnOf(cap, LINE, CARD));
    assert.ok(turn.startsWith(wakeWordsOf(cap)), "the opening words lead");
    assert.ok(turn.includes(CARD), "the card rides whole");
    assert.ok(turn.indexOf(CARD) < turn.lastIndexOf(LINE), "the line follows the card");
    assert.equal(turn.split("\n").at(-1), LINE, "the ask stays one line, last");
    assert.ok(wakeOfLine(turn.split("\n").at(-1)) !== null, "a reader reads the line back off the turn's last line");
    assert.doesNotMatch(turn, /Begin with this command/);
    const tail = cap === "codex-cli"
      ? JSON.parse(plan.argv.find((v) => v.startsWith("developer_instructions=")).slice("developer_instructions=".length))
      : plan.argv[plan.argv.indexOf("--append-system-prompt") + 1];
    assert.doesNotMatch(tail, /Run it first/, "the words stop telling the body to run the line first");
    assert.match(tail, /rode?\b|carries your waking card whole/);
    assert.equal(plan.carded, true);
  }
});

test("a launch holding no card or a blank one opens on the one line; RED a doors-only launch carries its card as every body does", () => {
  for (const card of [null, "", "  \n"]) {
    const plan = launchPlan({ cap: "claude-cli", prompt: LINE, card });
    assert.equal(plan.carded, false);
    assert.equal(plan.turn, turnOf("claude-cli", LINE));
  }
  const doors = launchPlan({ cap: "claude-cli", prompt: LINE, card: CARD, doorsOnly: true });
  assert.equal(doors.carded, true);
  assert.equal(doors.turn, turnOf("claude-cli", LINE, CARD));
  const reader = launchPlan({ cap: "claude-cli", prompt: LINE, doorsOnly: true, card: CARD, reads: "/w/checkout/" });
  assert.equal(reader.turn, `The checkout you read stands at /w/checkout/: name each of its files by whole path. Your shell takes a plain \`lares …\` line and refuses every other command, a chained one included, so land your words through the lares tool.\n\n${turnOf("claude-cli", LINE, CARD)}`, "a porch reader wakes in an empty room, so its turn names the checkout");
});

test("a card past the kernel's bound on one argument reaches a real body whole, and a command too long refuses by that name", async () => {
  const dir = mkdtempSync(join(tmpdir(), "full-card-"));
  const card = "a full shrine ~ ".repeat(20_000);
  const plan = { ...launchPlan({ cap: "claude-cli", prompt: LINE, card }), bin: process.execPath };
  const heard = join(dir, "heard");
  const copies = ["-e", `require("node:fs").copyFileSync("/dev/stdin", ${JSON.stringify(heard)})`];
  await new Promise((resolve, reject) => { launch({ ...plan, argv: copies }, { cwd: dir }, { exited: resolve }).catch(reject); });
  assert.equal(readFileSync(heard, "utf8"), turnOf("claude-cli", LINE, card));
  await assert.rejects(launch({ ...plan, argv: [...copies, card] }, { cwd: dir }), /launch-words-too-long/);
});

test("the body's env carries the handed-card mark beside LARES_SUMMONED only where a card rode", async () => {
  const mark = async (card) => {
    const seen = [];
    const spawn = (bin, argv, opts) => { seen.push(opts.env); const c = new EventEmitter(); c.pid = 7; c.unref = () => {}; queueMicrotask(() => c.emit("spawn")); return c; };
    await launch(launchPlan({ cap: "claude-cli", prompt: LINE, card }), { cwd: mkdtempSync(join(tmpdir(), "card-")) }, { spawn, holdsDir: () => true });
    return seen[0];
  };
  const carded = await mark(CARD), bare = await mark(null);
  assert.equal(carded.LARES_CARD_HANDED, "1");
  assert.equal(carded.LARES_SUMMONED, "cold-reader");
  assert.equal(bare.LARES_CARD_HANDED, "", "no card rode, no mark");
});

test("RED the launcher says om itself, the one line with no preview word, so the wires and key land before the body; dark and blank wait, and the first whole card answers", async () => {
  const argvs = [];
  const answers = [{ error: doorDark(), stdout: "" }, { error: null, stdout: answerOf({ card: { uri: "x" }, text: "  " }) }, { error: null, stdout: answerOf({ text: "a fold with no waking card" }) }, { error: null, stdout: WHOLE }];
  let slept = 0;
  const card = await cardOf(LINE, { read: async (argv) => { argvs.push(argv); return answers[argvs.length - 1]; }, looks: 5, sleep: async () => { slept++; } });
  assert.equal(card, CARD);
  assert.equal(argvs.length, 4, "four looks, the fourth whole");
  assert.equal(slept, 3, "a pause only between looks");
  for (const argv of argvs) assert.deepEqual(argv, [...LINE.split(" ").slice(1), "json=true"], "the line's own words, a real om: a mu=pentacle here would lay no wires, and a carded body never says om");
});

test("a dark house waits past the old count; a refusal ends the wait", async () => {
  let looks = 0;
  const card = await cardOf(LINE, { read: async () => ++looks <= 12 ? { error: doorDark(), stdout: "" } : { stdout: WHOLE }, ...NO_PACE });
  assert.equal(card, CARD); assert.equal(looks, 13);
  await assert.rejects(cardOf(LINE, { read: async () => ({ stdout: JSON.stringify({ ok: false, error: { code: "denied", message: "refused" } }) }), ...NO_PACE }), /refused/);
  await assert.rejects(cardOf(LINE, { read: async () => ({ stdout: "", stderr: "", error: Object.assign(new Error("bad wake"), { code: 4 }) }), ...NO_PACE }), /bad wake/);
});

test("every answer that carries error.dark waits, whatever its code or words; the same answer without it refuses", async () => {
  const answers = [
    ["daemon-unreachable", "the house stands down: its door answers nothing now, and this root holds no vessel key of its own.", 3],
    ["outcome-unknown", "the socket closed before its answer came; outcome unknown", 6],
    ["verb-error", "vessel-composing: the vessel recomposes — run again", 4],
    ["house-down", "the wait ended before the house's door returned", 3],
    ["a-code-nobody-listed", "words nobody listed", 1],
  ];
  for (const [code, message, exit] of answers) {
    const read = (error) => { let looks = 0; return async () => ++looks < 3 ? { error: Object.assign(new Error("Command failed"), { code: exit }), stdout: JSON.stringify({ ok: false, error }) } : { stdout: WHOLE }; };
    assert.equal(await cardOf(LINE, { read: read({ code, message, dark: true }), ...NO_PACE }), CARD, code);
    await assert.rejects(cardOf(LINE, { read: read({ code, message }), ...NO_PACE }), (e) => e.message === message, `${code} with no dark speaks`);
  }
});

test("run reads the card before it starts the body and hands it whole; a dark house holds the launch; a dry run reads nothing, a doors-only launch reads its card", async () => {
  const dir = mkdtempSync(join(tmpdir(), "card-run-"));
  const go = async (extra, card) => {
    const lines = []; const spawns = []; let reads = 0;
    const spawn = (bin, argv, opts) => { spawns.push(readFileSync(opts.stdio[0], "utf8")); const c = new EventEmitter(); c.pid = 9; c.unref = () => {}; queueMicrotask(() => c.emit("spawn")); return c; };
    const exit = await run(["cap=claude-cli", `prompt=${LINE}`, `cwd=${dir}`, ...extra], { out: (l) => lines.push(l), spawn, card: { read: async () => { reads++; return card; }, looks: 2, ...NO_PACE } });
    return { exit, spawns, reads, out: JSON.parse(lines.at(-1)) };
  };
  const lit = await go([], { error: null, stdout: WHOLE });
  assert.equal(lit.exit, 0);
  assert.equal(lit.spawns[0], turnOf("claude-cli", LINE, CARD));
  assert.equal((await go(["dry-run=true"], { error: null, stdout: WHOLE })).reads, 0);
  assert.equal((await go(["doors-only=true"], { error: null, stdout: WHOLE })).reads, 1);
});

test("a launch starts no body while its card waits for the house", async () => {
  const dir = mkdtempSync(join(tmpdir(), "card-held-"));
  let wake; let reads = 0; let spawned = false;
  const gate = new Promise(resolve => { wake = resolve; });
  const spawn = () => { spawned = true; const child = new EventEmitter(); child.pid = 9; child.unref = () => {}; queueMicrotask(() => child.emit("spawn")); return child; };
  const pending = run(["cap=claude-cli", `prompt=${LINE}`, `cwd=${dir}`], { out: () => {}, spawn, card: { read: async () => ++reads === 1 ? { stdout: "" } : { stdout: WHOLE }, sleep: () => gate } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(spawned, false); wake(); assert.equal(await pending, 0); assert.equal(spawned, true);
});

test("cardOfAnswer takes the last JSON line whole and nothing else", () => {
  assert.equal(cardOfAnswer(`noise\n${WHOLE}`), CARD);
  assert.equal(cardOfAnswer(""), null);
  assert.equal(cardOfAnswer(JSON.stringify({ ok: false, error: { message: "x" } })), null);
});
