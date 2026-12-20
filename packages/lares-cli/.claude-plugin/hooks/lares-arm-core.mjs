/*
 * lares-arm-core — AN ARM WAKES AS A BODY (lar:///iris.arm.wakes; lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum). Claude
 * Code hands a subagent (an Agent-tool arm) its tool hooks but no SessionStart or SessionEnd. `SubagentStart` (input `agent_id`,
 * `agent_type`, `transcript_path` naming the PARENT's transcript; no prompt) and `SubagentStop` (`agent_id`, `agent_type`,
 * `agent_transcript_path`, `last_assistant_message`, `stop_hook_active`) reach it, and its PostToolUse inputs carry its `agent_id`.
 *
 * ONE ROAD WITH A SUMMONED BODY. At start (`claude.om-arm`, `lares-arm-hook.mjs`) the arm's brief names its pet and bearing; the
 * hook opens its stream at home the way a summons opens one (`summoned by <offerer> · claude-arm <type>` appended, an old
 * `returned` lifted, so this breath may return), records `agent_id -> <pet>@<stream address>` (`lares-spirit-core.mjs`
 * `writeArmWake`) and wakes it through the summoned fold, as `LARES_SUMMONED` wakes a body. From there the arm IS a summoned body:
 * the hear hook hears its stream at each tool call and the hum hook (`claude.hum-arm`, `lares-hum-hook.mjs --summoned`) hums it at
 * SubagentStop, both resolving the wake off that record (`summonedEnv`), the arm's report as its return's words.
 *
 * WHO BREATHES reads off the arm's BRIEF, its first user message (the arm's own transcript, `<session>/subagents/agent-<id>.jsonl`
 * beside the parent's, else the parent's Agent call its `.meta.json` `toolUseId` names): the brief's own breath line
 * (`lares spirit om|hum <pet> bearing=<ha.ka.ba>`) first, so the hook's breath and the arm's hand breath meet on one stream, else
 * its `Branch: bench/<pet>/<bearing>` or `stream <pet>/<bearing>` line where that bearing holds three terms (the hum door keys a
 * return on a three-term root). Where none names them, the arm stays unbreathed and the hook says so in one line. Pure over the
 * texts it is handed; the hooks read the files and run the plan.
 */
import { basename, dirname, join } from "node:path";
import { lastWords } from "./lares-hum-core.mjs";

const PET = "[a-z0-9][a-z0-9-]{0,62}";
const TERM = "[a-z0-9]+(?:-[a-z0-9]+)*";
const BEARING = new RegExp(`^${TERM}\\.${TERM}\\.${TERM}$`);
const BREATH_LINE = new RegExp(`lares spirit (?:om|hum) (${PET}) bearing=([a-z0-9][a-z0-9.-]*[a-z0-9])`);
const BRANCH_LINE = new RegExp(`(?:Branch: bench/|\\bstream )(${PET})/([a-z0-9][a-z0-9.-]*[a-z0-9])`);

/** The arm's `{pet, bearing}` its brief names, else `{pet: null, why}`. Pure. */
export function armBrief(text) {
  if (typeof text !== "string" || text.trim() === "") return { pet: null, bearing: null, why: "no brief reads" };
  const breath = BREATH_LINE.exec(text);
  if (breath !== null && BEARING.test(breath[2])) return { pet: breath[1], bearing: breath[2] };
  const branch = BRANCH_LINE.exec(text);
  if (branch !== null && BEARING.test(branch[2])) return { pet: branch[1], bearing: branch[2] };
  if (branch !== null) return { pet: null, bearing: null, why: `its brief names ${branch[1]}/${branch[2]}, no three-term bearing (name one: \`lares spirit om ${branch[1]} bearing=<ha.ka.ba>\`)` };
  return { pet: null, bearing: null, why: "its brief names no `Branch: bench/<pet>/<bearing>`, `stream <pet>/<bearing>` or breath line" };
}

const records = (text) => (typeof text !== "string" ? [] : text.split("\n").flatMap((l) => { try { return l.trim() === "" ? [] : [JSON.parse(l)]; } catch { return []; } }));
const textOf = (content) => (typeof content === "string" ? content : Array.isArray(content) ? content.map((c) => (typeof c?.text === "string" ? c.text : "")).join("") : "");
const toolUses = (text) => records(text).flatMap((r) => (r?.type === "assistant" && Array.isArray(r.message?.content) ? r.message.content.filter((c) => c?.type === "tool_use") : []));

/** The brief: an arm transcript's first user message, or null. Pure. */
export function briefOf(text) {
  const first = records(text).find((r) => r?.type === "user");
  const said = first === undefined ? "" : textOf(first.message?.content);
  return said.trim() === "" ? null : said;
}

/** The brief off the parent's transcript: the Agent call `toolUseId` names, its `prompt`, or null. Pure. */
export function briefFromParent(text, toolUseId) {
  const call = toolUses(text).find((c) => c.id === toolUseId);
  return typeof call?.input?.prompt === "string" && call.input.prompt.trim() !== "" ? call.input.prompt : null;
}

/** The arm's own transcript: SubagentStop names it; SubagentStart's lies beside the parent's, under its session. Null where neither reads. */
export function armTranscriptOf(input) {
  if (typeof input?.agent_transcript_path === "string" && input.agent_transcript_path !== "") return input.agent_transcript_path;
  const parent = input?.transcript_path, id = input?.agent_id;
  if (typeof parent !== "string" || parent === "" || typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  return join(dirname(parent), basename(parent, ".jsonl"), "subagents", `agent-${id}.jsonl`);
}

/** The arm's report: its last message, else its last SubagentHandback's `message`, else its transcript's last words; null where none. Pure. */
export function armReport(input, transcript) {
  if (typeof input?.last_assistant_message === "string" && input.last_assistant_message.trim() !== "") return input.last_assistant_message;
  const back = toolUses(transcript).filter((c) => c.name === "SubagentHandback" && typeof c.input?.message === "string" && c.input.message.trim() !== "").pop();
  if (back !== undefined) return back.input.message;
  return lastWords(transcript);
}

/** The arm's stream: its pet's shrine on its bearing, at home (where a hand's `lares spirit ah <pet> bearing=<b>` lands). Pure. */
export const armStreamOf = (pet, bearing) => `lar:///ha.ka.ba/shrine/spirit/${pet}/${bearing}`;

const AGENT_ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * The wake an arm's start asks: `{act: "om", word, wake, mint}` (the `LARES_SUMMONED` word its record keeps, the wake the summoned
 * fold reads, keyed by the arm's id, and the two puts that open its stream), `{act: "none", line}` where it stays unbreathed, or
 * null for any other event (the stop hums through the hum hook). `env` names the parent's own summons, which offers the arm. Pure.
 */
export function armPlan(event, input, { brief = null, env = {} } = {}) {
  if (event !== "SubagentStart") return null;
  const arm = typeof input?.agent_type === "string" && input.agent_type !== "" ? input.agent_type : "arm";
  const id = typeof input?.agent_id === "string" && AGENT_ID.test(input.agent_id) ? input.agent_id : null;
  const who = id === null ? { pet: null, why: "the start names no agent_id to key its stream by" } : armBrief(brief);
  if (who.pet === null) return { act: "none", line: `Lares arm · ${arm}: unbreathed, ${who.why}.` };
  const stream = armStreamOf(who.pet, who.bearing);
  const offerer = /^([a-z0-9][a-z0-9-]{0,62})@/.exec(String(env?.LARES_SUMMONED ?? "").trim())?.[1] ?? "hand";
  return {
    act: "om", word: `${who.pet}@${stream}`, wake: { pet: who.pet, stream, instance: id },
    mint: [
      ["put", `title=${stream}`, `append=summoned by ${offerer} · claude-arm ${arm}`, "create=true", "json=true"],
      ["put", `title=${stream}`, "unset=returned", "json=true"],
    ],
  };
}

/**
 * AN ARM WHOSE START CAME BEFORE ITS BRIEF: SubagentStart can fire ahead of the transcript that carries the brief, so the start
 * reads nothing and records nothing. The arm's first tool call finds the brief on disk and records its stream then, once:
 * `stands(id)` reads whether a record lies there, `brief()` reads the arm's own transcript, `lay(id, word)` lays the record (a
 * blank word for a brief that names no stream, so no later call reads again).
 */
export function lateArmWake(input, { stands, brief, lay }) {
  const id = input?.agent_id;
  if (typeof id !== "string" || !AGENT_ID.test(id) || stands(id)) return;
  const said = brief();
  if (said === null) return;
  const who = armBrief(said);
  lay(id, who.pet === null ? "" : `${who.pet}@${armStreamOf(who.pet, who.bearing)}`);
}
