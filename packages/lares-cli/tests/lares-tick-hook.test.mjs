/**
 * lares-tick-hook — THE TICK RENDERS FROM THE WIKI: a prompt opening on ``<<~ tick title=`…`>>`` hears that title rendered
 * through the wiki render door, headed by the title; any other prompt hears nothing; a house that answers no up, or a render
 * that lands no text, hands one line naming the render owed. The shim's runs ride injected, so no CLI runs.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { TICK_CHARS, renderArgv, tick, tickContext, tickTitleOf } from "../.claude-plugin/hooks/lares-tick-hook.mjs";

const TITLE = "lar:///ha.ka.ba/memory/state/familiar-tick";
const PROMPT = `<<~ tick title=\`${TITLE}\`>> FAMILIAR TICK … render it with \`lares wiki render '<title>' recipe=default form=text\``;
const INPUT = { hook_event_name: "UserPromptSubmit", permission_mode: "default", prompt: PROMPT };
const HOOK = fileURLToPath(new URL("../.claude-plugin/hooks/lares-tick-hook.mjs", import.meta.url));

const done = (stdout, code = 0) => ({ done: Promise.resolve({ stdout, code, signal: null }), kill() {} });
const UP = JSON.stringify({ ok: true, data: { node: { up: true } } });
const DOWN = JSON.stringify({ ok: true, data: { node: { up: false } } });

/** A shim that answers the observation with `observe` and each render with `render`, recording every argv. */
function shim({ observe = UP, render = JSON.stringify({ ok: true, data: { text: "Familiar tick ~ the dials ride here" } }) } = {}) {
  const calls = [];
  const run = (argv) => { calls.push(argv); return argv[0] === "vessel" ? done(observe) : done(render); };
  return { run, calls };
}
const contextOf = (line) => JSON.parse(line).hookSpecificOutput.additionalContext;

test("a tick prompt names its title; any other prompt names none", () => {
  assert.equal(tickTitleOf(PROMPT), TITLE);
  assert.equal(tickTitleOf(`  <<~ tick title=\`lar:///ha.ka.ba/memory/state/other\`>>`), "lar:///ha.ka.ba/memory/state/other");
  assert.equal(tickTitleOf("hello <<~ tick title=`x`>>"), null);
  assert.equal(tickTitleOf("<<~ set lares=`aim`>>"), null);
  assert.equal(tickTitleOf(undefined), null);
});

test("an online tick renders its own title through the render door, headed by the title", async () => {
  const s = shim();
  const line = await tick(INPUT, {}, [], s.run);
  assert.deepEqual(s.calls.map((a) => a[0]), ["vessel", "wiki"]);
  assert.deepEqual(s.calls[1], renderArgv(TITLE));
  assert.deepEqual(renderArgv(TITLE), ["wiki", "render", TITLE, "recipe=default", "form=text", "json=true"]);
  const parsed = JSON.parse(line);
  assert.equal(parsed.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  const ctx = contextOf(line);
  assert.ok(ctx.startsWith(`Tick · ${TITLE}`), ctx);
  assert.match(ctx, /Familiar tick ~ the dials ride here/);
});

test("a prompt with no tick, or another event, hears nothing and asks no door", async () => {
  const s = shim();
  assert.equal(await tick({ ...INPUT, prompt: "carry on" }, {}, [], s.run), null);
  assert.equal(await tick({ ...INPUT, hook_event_name: "PostToolUse" }, {}, [], s.run), null);
  assert.deepEqual(s.calls, []);
});

test("a dark house hands one line naming the render owed, and renders nothing", async () => {
  const s = shim({ observe: DOWN });
  const ctx = contextOf(await tick(INPUT, {}, [], s.run));
  assert.equal(ctx.split("\n").length, 1);
  assert.match(ctx, /render stays owed/);
  assert.match(ctx, /lares wiki render 'lar:\/\/\/ha\.ka\.ba\/memory\/state\/familiar-tick' recipe=default form=text/);
  assert.deepEqual(s.calls.map((a) => a[0]), ["vessel"]);
  const silent = shim({ observe: "" });
  assert.match(contextOf(await tick(INPUT, {}, [], silent.run)), /observation stayed owed/);
});

test("a refused render hands the owed line with the door's reason", async () => {
  const s = shim({ render: JSON.stringify({ ok: false, error: { code: "verb-error", message: "tiddler-absent: no tiddler stands" } }) });
  const ctx = contextOf(await tick(INPUT, {}, [], s.run));
  assert.match(ctx, /tiddler-absent/);
  assert.match(ctx, /render stays owed/);
});

test("the rendered text cuts at its bound and names the cut", () => {
  const ctx = tickContext(TITLE, "x".repeat(TICK_CHARS + 500));
  assert.match(ctx, new RegExp(`cut at ${TICK_CHARS} of ${TICK_CHARS + 500} chars`));
  assert.ok(ctx.length < 10_000);
});

test("the script exits 0 and stays silent on input it cannot read", () => {
  for (const stdin of ["", "not json", JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt: "plain" })]) {
    const out = spawnSync(process.execPath, [HOOK], { input: stdin, encoding: "utf8", timeout: 10_000 });
    assert.equal(out.status, 0);
    assert.equal(out.stdout, "");
  }
});

test("the checkout seats the tick hook under UserPromptSubmit, beside the hearing hook", () => {
  const settings = JSON.parse(readFileSync(fileURLToPath(new URL("../../../.claude/settings.json", import.meta.url)), "utf8"));
  const commands = settings.hooks.UserPromptSubmit.flatMap((g) => g.hooks.map((h) => h.command));
  assert.ok(commands.some((c) => c.endsWith('/packages/lares-cli/.claude-plugin/hooks/lares-tick-hook.mjs"')), commands.join("\n"));
  assert.ok(commands.some((c) => c.includes("lares-hear-hook.mjs")));
});
