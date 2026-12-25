/**
 * lares-tick-hook — THE TICK RENDERS FROM THE WIKI: a prompt opening on ``<<~ tick title=`…`>>`` hears that title rendered
 * through the wiki render door, headed by the title; any other prompt hears nothing; the render's own answer decides (one
 * read, no observation before it), and a render that refuses, answers nothing, or lands no text hands one line naming the
 * render owed. The shim's runs ride injected, so no CLI runs.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { TICK_CHARS, TICK_HARNESS_MS, TICK_LEAVE_MS, renderArgv, tick, tickContext, tickOf, tickTitleOf } from "../.claude-plugin/hooks/lares-tick-hook.mjs";

const TITLE = "lar:///ha.ka.ba/memory/state/familiar-tick";
const PROMPT = `<<~ tick title=\`${TITLE}\`>> FAMILIAR TICK … render it with \`lares wiki render '<title>' form=text\``;
const INPUT = { hook_event_name: "UserPromptSubmit", permission_mode: "default", prompt: PROMPT };
const HOOK = fileURLToPath(new URL("../.claude-plugin/hooks/lares-tick-hook.mjs", import.meta.url));

const done = (stdout, code = 0) => ({ done: Promise.resolve({ stdout, code, signal: null }), kill() {} });

/** A shim that answers each render with `render`, recording every argv. */
function shim({ render = JSON.stringify({ ok: true, data: { text: "Familiar tick ~ the dials ride here" } }), code = 0 } = {}) {
  const calls = [];
  const run = (argv) => { calls.push(argv); return done(render, code); };
  return { run, calls };
}

test("a tick prompt names its title; any other prompt names none", () => {
  assert.equal(tickTitleOf(PROMPT), TITLE);
  assert.equal(tickTitleOf(`  <<~ tick title=\`lar:///ha.ka.ba/memory/state/other\`>>`), "lar:///ha.ka.ba/memory/state/other");
  assert.equal(tickTitleOf("hello <<~ tick title=`x`>>"), null);
  assert.equal(tickTitleOf("<<~ set lares=`aim`>>"), null);
  assert.equal(tickTitleOf(undefined), null);
});

test("a tick renders its own title in ONE read through the render door, headed by the title, no observation before it", async () => {
  const s = shim();
  const ctx = await tick(TITLE, s.run);
  assert.deepEqual(s.calls, [renderArgv(TITLE)]);
  assert.deepEqual(renderArgv(TITLE), ["wiki", "render", TITLE, "form=text", "json=true"]);
  assert.ok(ctx.startsWith(`Tick · ${TITLE}`), ctx);
  assert.match(ctx, /Familiar tick ~ the dials ride here/);
});

test("a prompt with no tick, or another event, names no tick to ask for", () => {
  assert.equal(tickOf(INPUT, []), TITLE);
  assert.equal(tickOf({ ...INPUT, prompt: "carry on" }, []), null);
  assert.equal(tickOf({ ...INPUT, hook_event_name: "PostToolUse" }, []), null);
});

test("a dark house's own refusal hands one line naming the render owed", async () => {
  const s = shim({ render: JSON.stringify({ ok: false, error: { code: "no-container", message: "no container running: lares up" } }), code: 4 });
  const ctx = await tick(TITLE, s.run);
  assert.equal(ctx.split("\n").length, 1);
  assert.match(ctx, /render stays owed/);
  assert.match(ctx, /no container running/);
  assert.match(ctx, /lares wiki render 'lar:\/\/\/ha\.ka\.ba\/memory\/state\/familiar-tick' form=text/);
  assert.deepEqual(s.calls, [renderArgv(TITLE)]);
  const silent = shim({ render: "", code: 1 });
  assert.match(await tick(TITLE, silent.run), /did not parse \(exit 1\)/);
});

test("the hook leaves inside its seat's own bound", () => {
  const settings = JSON.parse(readFileSync(fileURLToPath(new URL("../../../.claude/settings.json", import.meta.url)), "utf8"));
  const seat = settings.hooks.UserPromptSubmit.flatMap((g) => g.hooks).find((h) => h.command.includes("lares-tick-hook.mjs"));
  assert.equal(seat.timeout * 1000, TICK_HARNESS_MS);
  assert.ok(TICK_LEAVE_MS < TICK_HARNESS_MS);
});

test("a refused render hands the owed line with the door's reason", async () => {
  const s = shim({ render: JSON.stringify({ ok: false, error: { code: "verb-error", message: "tiddler-absent: no tiddler stands" } }) });
  const ctx = await tick(TITLE, s.run);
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
