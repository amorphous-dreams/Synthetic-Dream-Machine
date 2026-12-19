#!/usr/bin/env node
/*
 * UserPromptSubmit · THE TICK RENDERS FROM THE WIKI (lar:///ink-clerk.the-tick.renders-from-the-wiki): a prompt that opens on
 * ``<<~ tick title=`<title>`>>`` (a session cron's tick, any hand's) hears that title rendered through the wiki render door
 * (`lares wiki render '<title>' recipe=default form=text`, through the checkout's shim), so the tick's notes ride the turn as a
 * transclusion of the daemon wiki's record, its own transclusions (the dials, the rulings) carried whole. Generic: each tick
 * renders its own title, and a prompt that opens on anything else hears nothing from this hook.
 *
 * THE RENDER'S OWN ANSWER DECIDES (lar:///ink-clerk.the-render-answers-in-time): one read, no observation before it. A house
 * standing down refuses the render by name, so a render that refuses, answers no JSON, or lands no text hands ONE line naming
 * the render owed, its reason, and the door to take it by hand. No clock decides what the render reads: the one budget only
 * paces the hook's own leave inside the harness's timeout (the seat's `timeout`), so a render still running then leaves the
 * owed line instead of a kill's silence. The text cuts at a bound that names the cut, and any fault exits 0 in silence: the
 * tick never blocks the prompt.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf } from "./lares-host-core.mjs";
import { hookInput, parseAnswer, settle, shimRun } from "./lares-spirit-core.mjs";

/** The tick sigil a prompt opens on: its title rides one backtick span. */
export const TICK = /^\s*<<~\s*tick\s+title=`([^`\n]+)`\s*>>/;
/** The harness's timeout for this hook, in ms: the seat's `timeout` (.claude/settings.json, `claude.tick-prompt`). */
export const TICK_HARNESS_MS = 25_000;
/** The hook's own leave: the harness's timeout less the stop's TERM grace and the node start, so the owed line lands. It paces, never reads. */
export const TICK_RENDER_MS = TICK_HARNESS_MS - 4_000;
/** The rendered text's bound in characters: the harness reads a hook's context whole only under 10,000. */
export const TICK_CHARS = 9_000;

/** The title a tick prompt names, or null where the prompt opens on no tick. */
export function tickTitleOf(prompt) {
  const m = TICK.exec(typeof prompt === "string" ? prompt : "");
  return m === null ? null : m[1].trim() || null;
}

/** The shim's argv for one render of `title`, answering JSON. */
export const renderArgv = (title) => ["wiki", "render", title, "recipe=default", "form=text", "json=true"];

/** The door a hand takes where the render stays owed. */
export const renderByHand = (title) => `lares wiki render '${title.replace(/'/g, `'\\''`)}' recipe=default form=text`;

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
  if (result === null) return { why: "the render still ran as the hook's time ran out" };
  const answer = parseAnswer(result.stdout);
  if (answer === null) return { why: `the render's answer did not parse (exit ${result.code ?? result.signal})` };
  if (answer.ok !== true) return { why: `the render refused (${String(answer.error?.message ?? answer.error?.code ?? "no reason").split("\n")[0]})` };
  const text = answer.data?.text;
  return typeof text === "string" && text.trim() !== "" ? { text } : { why: "the render landed no text" };
}

/** One run: the answer line to print, or null for silence. `run` rides the checkout's shim and `leaveMs` paces the leave; a test hands its own. */
export async function tick(input, env, argv, run, leaveMs = TICK_RENDER_MS) {
  const event = eventOf(input, argv[2] ?? null);
  if (event !== "UserPromptSubmit") return null;
  const title = tickTitleOf(input?.prompt);
  if (title === null) return null;
  const host = hostOf(input, env);
  const rendered = renderedOf(await settle(run(renderArgv(title)), leaveMs));
  return contextAnswer(host, event, rendered.text !== undefined ? tickContext(title, rendered.text) : owedLine(title, rendered.why));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    let raw = "";
    try { raw = readFileSync(0, "utf8"); } catch { /* no input */ }
    const line = await tick(hookInput(raw), process.env, process.argv, shimRun(import.meta.url));
    if (line !== null) process.stdout.write(`${line}\n`);
  } catch { /* silent */ }
  process.exitCode = 0;
}
