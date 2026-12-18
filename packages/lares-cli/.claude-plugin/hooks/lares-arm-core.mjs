/*
 * lares-arm-core — AN ARM BREATHES ON ITS OWN (lar:///iris.arm.breathes; lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 * Claude Code hands a subagent (an Agent-tool arm) its tool hooks but no SessionStart or SessionEnd, so the session's own om and
 * hum never reach it. Two events do: `SubagentStart` (input `agent_id`, `agent_type`, `transcript_path` naming the PARENT's
 * transcript; no prompt) and `SubagentStop` (`agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message`,
 * `stop_hook_active`). The checkout's `claude.om-arm` and `claude.hum-arm` seat `lares-arm-hook.mjs` under them.
 *
 * WHO BREATHES reads off the arm's BRIEF, its first user message (the arm's own transcript, `<session>/subagents/agent-<id>.jsonl`
 * beside the parent's, else the parent's Agent call its `.meta.json` `toolUseId` names): the brief's own breath line
 * (`lares spirit om|hum <pet> bearing=<ha.ka.ba>`) first, so the hook's breath and the arm's hand breath meet on one stream, else
 * its `Branch: bench/<pet>/<bearing>` or `stream <pet>/<bearing>` line where that bearing holds three terms (the hum door keys a
 * return on a three-term root). Where none names them, the arm stays unbreathed and the hook says so in one line.
 *
 * om at start, the card handed back as the arm's context; hum at stop, the arm's report on stdin (its last message, else its
 * SubagentHandback's `message`, else its transcript's last words), unless the arm hummed by hand (its transcript shows the call):
 * a hum never lands twice. Pure over the texts it is handed; the hook reads the files and runs the plan.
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

/** Whether the arm hummed by hand: a tool call of its own names `spirit hum <pet>` (the pet whole). Pure. */
export function armHummed(transcript, pet) {
  const hum = new RegExp(`spirit hum ${pet}(?![a-z0-9-])`);
  return toolUses(transcript).some((c) => hum.test(JSON.stringify(c.input ?? {})));
}

/**
 * The breath an arm's event asks: `{act: "om", pet, argv}` at SubagentStart, `{act: "hum", pet, argv, words}` at SubagentStop
 * (the words ride stdin), `{act: "none", line}` where it stays unbreathed, or null for any other event. Pure.
 */
export function armPlan(event, input, { brief = null, transcript = "" } = {}) {
  if (event !== "SubagentStart" && event !== "SubagentStop") return null;
  const who = armBrief(brief);
  const arm = typeof input?.agent_type === "string" && input.agent_type !== "" ? input.agent_type : "arm";
  if (who.pet === null) return { act: "none", line: `Lares arm · ${arm}: unbreathed, ${who.why}.` };
  const bearing = `bearing=${who.bearing}`;
  if (event === "SubagentStart") return { act: "om", pet: who.pet, argv: ["spirit", "om", who.pet, bearing, "json=true"] };
  if (armHummed(transcript, who.pet)) return { act: "none", line: `Lares arm · ${who.pet}: hummed by hand; the hook hums nothing twice.` };
  const report = armReport(input, transcript);
  const words = report === null ? `hum · stop: the arm ended with no report the hook could read; its ahs stand as its carry.` : report.replace(/\s+$/, "");
  return { act: "hum", pet: who.pet, argv: ["spirit", "hum", who.pet, bearing], words: `${words}\n` };
}
