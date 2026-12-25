#!/usr/bin/env node
/*
 * UserPromptSubmit · THE TICK RENDERS FROM THE WIKI (lar:///ink-clerk.the-tick.renders-from-the-wiki): a prompt that opens on
 * ``<<~ tick title=`<title>`>>`` (a session cron's tick, any hand's) hears that title rendered through the wiki render door
 * (`lares wiki render '<title>' form=text`, through the checkout's shim), so the tick's notes ride the turn as a
 * transclusion of the daemon wiki's record, its own transclusions (the dials, the rulings) carried whole. Generic: each tick
 * renders its own title, and a prompt that opens on anything else hears nothing from this hook.
 *
 * THE RENDER'S OWN ANSWER DECIDES (lar:///ink-clerk.the-render-answers-in-time): one read, no observation before it. A house
 * standing down refuses the render by name, so a render that refuses, answers no JSON, or lands no text hands ONE line naming
 * the render owed, its reason, and the door to take it by hand. A slow render outlives the hook (`lares-iris-holds.mjs`) and reaches
 * the turn with its next hearing. The text cuts at a bound that names the cut, and any fault exits 0 in silence: the
 * tick never blocks the prompt.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf } from "./lares-host-core.mjs";
import { askPast, lay } from "./lares-iris-holds.mjs";
import { hookInput, landingStarts, parseAnswer, shimRun } from "./lares-spirit-core.mjs";

/** The tick sigil a prompt opens on: its title rides one backtick span. */
export const TICK = /^\s*<<~\s*tick\s+title=`([^`\n]+)`\s*>>/;
/** The harness's timeout for this hook, in ms: the seat's `timeout` (.claude/settings.json, `claude.tick-prompt`). */
export const TICK_HARNESS_MS = 25_000;
/** The hook leaves here; the render it asked for comes on by itself. */
export const TICK_LEAVE_MS = TICK_HARNESS_MS - 3_000;
/** The rendered text's bound in characters: the harness reads a hook's context whole only under 10,000. */
export const TICK_CHARS = 9_000;

/** The title a tick prompt names, or null where the prompt opens on no tick. */
export function tickTitleOf(prompt) {
  const m = TICK.exec(typeof prompt === "string" ? prompt : "");
  return m === null ? null : m[1].trim() || null;
}

/** The shim's argv for one render of `title`, answering JSON. */
export const renderArgv = (title) => ["wiki", "render", title, "form=text", "json=true"];

/** The door a hand takes where the render stays owed. */
export const renderByHand = (title) => `lares wiki render '${title.replace(/'/g, `'\\''`)}' form=text`;

/** The one line a tick hears where its render stays owed (`why` names the reason). */
export const owedLine = (title, why) => `Tick · ${title}: ${why}, so its render stays owed; take it by hand: \`${renderByHand(title)}\``;

/** The context a rendered tick hands: headed by its title, the text cut at `TICK_CHARS` with the cut named. */
export function tickContext(title, text) {
  const body = String(text ?? "").trim();
  const cut = body.length > TICK_CHARS ? `${body.slice(0, TICK_CHARS)}\n… (cut at ${TICK_CHARS} of ${body.length} chars; the rest: \`${renderByHand(title)}\`)` : body;
  return `Tick · ${title} (rendered from the daemon wiki: \`${renderByHand(title)}\`)\n\n${cut}`;
}

/** The rendered text a door's answer carries, or the reason it carries none. */
export function renderedOf(result) {
  const answer = parseAnswer(result.stdout);
  if (answer === null) return { why: `the render's answer did not parse (exit ${result.code ?? result.signal})` };
  if (answer.ok !== true) return { why: `the render refused (${String(answer.error?.message ?? answer.error?.code ?? "no reason").split("\n")[0]})` };
  const text = answer.data?.text;
  return typeof text === "string" && text.trim() !== "" ? { text } : { why: "the render landed no text" };
}

/** The title this input's prompt asks for, or null. */
export const tickOf = (input, argv) => (eventOf(input, argv[2] ?? null) === "UserPromptSubmit" ? tickTitleOf(input?.prompt) : null);

/** One tick's words: the render, or the line naming it owed. `run` rides the checkout's shim; a test hands its own. */
export async function tick(title, run) {
  const rendered = renderedOf(await run(renderArgv(title)).done);
  return rendered.text !== undefined ? tickContext(title, rendered.text) : owedLine(title, rendered.why);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    let raw = "";
    try { raw = readFileSync(0, "utf8"); } catch { /* no input */ }
    const input = hookInput(raw), landing = landingStarts(process.argv), title = tickOf(input, process.argv);
    if (title !== null && landing) lay(await tick(title, shimRun(import.meta.url)));
    else if (title !== null) await askPast(import.meta.url, "tick", { input, raw, leaveMs: TICK_LEAVE_MS, late: (said) => said ?? owedLine(title, "the house still renders it, and it reaches you with a later tool call"), say: (words) => contextAnswer(hostOf(input, process.env), "UserPromptSubmit", words) });
  } catch { /* silent */ }
  process.exitCode = 0;
}
