#!/usr/bin/env node
/*
 * PostToolUse · UserPromptSubmit · Stop, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity):
 * the house's one hearing hook for Claude, Codex and Copilot alike, the host read off its stdin's shape and answered in its
 * own (`lares-host-core.mjs`), the event off the input (Copilot hands none, so its seat names it as the first argument).
 *
 *   PostToolUse       the ewer pours (`tools/ewer-pour.mjs`, where the checkout carries it) and the body HEARS
 *                     (`lares-hear-core.mjs`): what moved on its stream, its sibling streams, its shrine's #/intent and
 *                     #/kulana and its inbox (the one msg shape), handed as ONE block beside the pour; nothing moved, nothing
 *                     handed; the call's own words keep its own ah from echoing back. Post, never Pre: Pre runs before a
 *                     call the model already chose and reads as a gate on every call; Post lands where the next choice forms.
 *   UserPromptSubmit  the same hearing, for the gap between turns.
 *   Stop              a pending count alone (`systemMessage`), the cursor unmoved; it never blocks the stop.
 *
 * A familiar's own session (no summons, a title that names its stream) hears the same way once its bell rings
 * (`lares-hear-bell.mjs`). Any other body no summons names hears nothing; an arm (its input names `agent_id`) hears the stream its
 * start recorded (lar:///iris.arm.wakes), and nothing where none stands. Every read rides the body's own CLI hand (`lares get …
 * json=true`, or LARES_BIN's script); any fault leaves the hook silent and exits 0: hearing never stops a tool call.
 */
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync, readSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf, noticeAnswer, sessionOf } from "./lares-host-core.mjs";
import { hearOnce, pendingLine, saidOf, summonedOf } from "./lares-hear-core.mjs";
import { armTranscriptOf, briefOf, lateArmWake } from "./lares-arm-core.mjs";
import { familiarMark, keepBell, readBell, rings, shrineDigest } from "./lares-hear-bell.mjs";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";
import { armWakePath, hookInput, liveArmWake, readState, stateDirOf, statePathOf, summonedEnv, writeArmWake } from "./lares-spirit-core.mjs";

/** One door call's ceiling; the item's timeout (20 s) holds the reads, the write and the ewer's pour. */
const DOOR_MS = 6_000;

function door(argv) {
  const bin = process.env.LARES_BIN;
  const out = spawnSync(bin ? process.execPath : "lares", bin ? [bin, ...argv] : argv, { encoding: "utf8", timeout: DOOR_MS });
  if (out.status !== 0 || typeof out.stdout !== "string") return null;
  try { const answer = JSON.parse(out.stdout); return answer?.ok === true ? answer.data : null; } catch { return null; }
}

/** The fields a hearing reads beside each record's text: the one msg shape's. */
const READ_FIELDS = "msg-to,msg-from,listenable,subscribable,caused-by,place,note";

/** The live doors hearing reads and writes through. */
export const liveDoors = {
  // A filter read carries the text at arc and only the fields it names: the msg shape's fields ride named.
  read: (filter, recipe) => {
    const data = door(["get", `title=lar://${recipe ?? ""}/`, `filter=${filter}`, "aperture=arc", `fields=${READ_FIELDS}`, "json=true"]);
    return data === null ? null : Object.fromEntries((data.entries ?? []).map((e) => [e.title, { ...(e.fields ?? {}), text: String(e.fields?.text ?? "") }]));
  },
  write: (title, text) => { door(["put", `title=${title}`, `text=${text}`, "json=true"]); },
};

/** The ewer's pour, where this checkout carries it (a hook beside a bare `lares` install carries no ewer). */
async function ewerPour(_session, env = process.env) {
  const at = new URL("../../../../tools/ewer-pour.mjs", import.meta.url);
  if (!existsSync(fileURLToPath(at))) return null;
  try {
    const ewer = await import(at.href);
    const text = await ewer.pour({ env });
    return text === null ? null : ewer.ewerText(text);
  } catch { return null; }
}

/**
 * The pour this very call's answer already carried: the MCP seat lays it as one text block of its own, leading with the ewer's
 * head, and both seats share the pour's cursor. So the hearing hands none of its pins again. Blank where the answer carried none.
 */
export function carriedPour(input) {
  const found = [];
  const walk = (v, depth) => {
    if (depth > 6 || v === null || v === undefined) return;
    if (typeof v === "string") {
      if (v.startsWith("Iris's ewer pours ")) found.push(v);
      else if (/^\s*[{[]/.test(v)) { try { walk(JSON.parse(v), depth + 1); } catch { /* words alone */ } }
    } else if (typeof v === "object") for (const x of Object.values(v)) walk(x, depth + 1);
  };
  walk(input?.tool_response ?? input?.tool_result ?? input?.toolResult ?? null, 0);
  return found.join("\n");
}

/** An arm's brief off its own transcript: the first user message, inside the transcript's head. */
function armBriefOf(input) {
  const path = armTranscriptOf(input);
  if (path === null || !existsSync(path)) return null;
  const fd = openSync(path, "r");
  try { const head = Buffer.alloc(1024 * 1024); return briefOf(head.toString("utf8", 0, readSync(fd, head, 0, head.length, 0))); } finally { closeSync(fd); }
}

/** One run: the answer line to print, or null for silence. `deps` lets a test hand its own doors and ewer. */
export async function hear(input, env, argv, deps = { doors: liveDoors, ewer: ewerPour }) {
  const at = summonedOf(env);
  if (at === null) return null;
  const host = hostOf(input, env);
  const event = eventOf(input, argv[2] ?? null);
  if (event === "Stop") {
    const { pending } = hearOnce(at, deps.doors, { move: false });
    return pending > 0 ? noticeAnswer(host, pendingLine(at, pending)) : null;
  }
  if (event !== "PostToolUse" && event !== "UserPromptSubmit") return null;
  const poured = event === "PostToolUse" ? await deps.ewer(sessionOf(input), env) : null;
  // THE CALL'S OWN WORDS: a line this very call landed in the stream reads as this body's own ah, never heard back.
  const said = event === "PostToolUse" ? saidOf(input) : "";
  const carried = event === "PostToolUse" ? carriedPour(input) : "";
  const skip = (title) => (poured !== null && poured.includes(title)) || carried.includes(`name=\`${title}\``);
  const { block } = hearOnce(at, deps.doors, { said, skip });
  const parts = [poured, block].filter((p) => p !== null);
  return parts.length === 0 ? null : contextAnswer(host, event, parts.join("\n\n"));
}

/** The stream a main session's title names, as a summons spells it; null for an arm, a summoned body or any other session. */
export function familiarOf(input, env, dir) {
  if ((typeof input?.agent_id === "string" && input.agent_id !== "") || String(env?.LARES_SUMMONED ?? "").trim() !== "") return null;
  return familiarMark(input?.session_title) ?? familiarMark(readState(statePathOf(dir, sessionOf(input))).title);
}

/** A familiar's hearing: its bell first, then the one road (`hear`) where it rings. */
export async function hearFamiliar(input, env, argv, root, mark, deps = { doors: liveDoors, ewer: ewerPour }) {
  const path = statePathOf(stateDirOf({ LAR_ROOT: root }, null), sessionOf(input))?.replace(/stop-([^/]*)$/, "bell-$1") ?? null;
  if (path === null) return null;
  const event = eventOf(input, argv[2] ?? null);
  const digest = shrineDigest(root, mark.slice(0, mark.indexOf("@")));
  const bell = readBell(path);
  if (!rings(bell, digest, event)) return null;
  let answered = true;
  const read = (filter, recipe) => { const got = deps.doors.read(filter, recipe); if (got === null) answered = false; return got; };
  const line = await hear(input, { ...env, LARES_SUMMONED: mark }, argv, { ...deps, doors: { ...deps.doors, read } });
  // A Stop counts and moves nothing, so its ring stays for the next call to hand.
  if (event !== "Stop") keepBell(path, bell, digest, answered);
  return line;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    let raw = "";
    try { raw = readFileSync(0, "utf8"); } catch { /* no input */ }
    const input = hookInput(raw);
    try { lateArmWake(input, { stands: (id) => existsSync(armWakePath(id) ?? ""), brief: () => armBriefOf(input), lay: (id, word) => writeArmWake(armWakePath(id), word) }); } catch { /* an arm no record names hears nothing */ }
    // An arm's tool call (its input names `agent_id`) hears the stream its start recorded, never its parent's.
    const root = hookHouseRoot(process.env, surfaceText(process.env));
    const mark = root === null ? null : familiarOf(input, process.env, stateDirOf({ LAR_ROOT: root }, null));
    const line = mark === null
      ? await hear(input, summonedEnv(input, process.env, liveArmWake()), process.argv)
      : await hearFamiliar(input, process.env, process.argv, root, mark);
    if (line !== null) process.stdout.write(`${line}\n`);
  } catch { /* silent */ }
  process.exitCode = 0;
}
