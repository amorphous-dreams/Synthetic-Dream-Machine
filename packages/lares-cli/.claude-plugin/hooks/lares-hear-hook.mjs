#!/usr/bin/env node
/*
 * PostToolUse · UserPromptSubmit · Stop, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity):
 * the house's one hearing hook for Claude, Codex and Copilot alike, the host read off its stdin's shape and answered in its
 * own (`lares-host-core.mjs`), the event off the input (Copilot hands none, so its seat names it as the first argument).
 *
 *   PostToolUse       the body HEARS: it asks its seat (`lares-ear-seat.mjs`, the one standing connection `lares mcp aho` holds
 *                     to the house) over the seat's local socket, and hands what moved on its stream, its sibling streams, its
 *                     shrine's #/intent and #/kulana and its inbox as ONE block; nothing moved, nothing handed; the call's own
 *                     words keep its own ah from echoing back. Post, never Pre: Pre reads as a gate on every call.
 *   UserPromptSubmit  the same hearing, for the gap between turns.
 *   Stop              a pending count alone (`systemMessage`), the cursor unmoved; it never blocks the stop.
 *
 * A familiar's own session (no summons, a title that names its stream) hears the same way once its bell rings
 * (`lares-hear-bell.mjs`). Any other body no summons names hears nothing; an arm (its input names `agent_id`) hears the stream its
 * start recorded (lar:///iris.arm.wakes), and nothing where none stands. The hook spawns nothing and reads no house: no seat standing,
 * it says so in one line and hands nothing, and no clock decides. Any fault leaves the hook silent and exits 0.
 */
import { closeSync, existsSync, openSync, readFileSync, readSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf, noticeAnswer, sessionOf } from "./lares-host-core.mjs";
import { askSeat, earSocketPath } from "./lares-ear-seat.mjs";
import { pendingLine, saidOf, summonedOf } from "./lares-hear-core.mjs";
import { armTranscriptOf, briefOf, lateArmWake } from "./lares-arm-core.mjs";
import { familiarMark, keepBell, readBell, rings, shrineDigest } from "./lares-hear-bell.mjs";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";
import { armWakePath, hookInput, liveArmWake, readState, stateDirOf, statePathOf, summonedEnv, writeArmWake } from "./lares-spirit-core.mjs";

/** The live ask: the seat standing for this stream under the house root, or null where none answers (or no root stands named). */
function seatAsk(at, ask) {
  const root = hookHouseRoot(process.env, surfaceText(process.env));
  return root === null ? Promise.resolve(null) : askSeat(earSocketPath(root, at.address), ask);
}

/** The one line a body hears where no seat stands for its stream. */
export const unseatedLine = (at) => `Iris: no seat stands for ${at.title} (\`lares mcp aho\` holds the ear); nothing heard.`;

/** An arm's brief off its own transcript: the first user message, inside the transcript's head. */
function armBriefOf(input) {
  const path = armTranscriptOf(input);
  if (path === null || !existsSync(path)) return null;
  const fd = openSync(path, "r");
  try { const head = Buffer.alloc(1024 * 1024); return briefOf(head.toString("utf8", 0, readSync(fd, head, 0, head.length, 0))); } finally { closeSync(fd); }
}

/** One run: the answer line to print, or null for silence. `ask` lets a test stand in for the seat. */
export async function hear(input, env, argv, ask = seatAsk) {
  const at = summonedOf(env);
  if (at === null) return null;
  const host = hostOf(input, env);
  const event = eventOf(input, argv[2] ?? null);
  if (event !== "Stop" && event !== "PostToolUse" && event !== "UserPromptSubmit") return null;
  // THE CALL'S OWN WORDS: a line this very call landed in the stream reads as this body's own ah, never heard back.
  const answer = await ask(at, { event, said: event === "PostToolUse" ? saidOf(input) : "" });
  if (event === "Stop") return answer !== null && answer.pending > 0 ? noticeAnswer(host, pendingLine(at, answer.pending)) : null;
  if (answer === null) return contextAnswer(host, event, unseatedLine(at));
  return answer.block === null ? null : contextAnswer(host, event, answer.block);
}

/** The stream a main session's title names, as a summons spells it; null for an arm, a summoned body or any other session. */
export function familiarOf(input, env, dir) {
  if ((typeof input?.agent_id === "string" && input.agent_id !== "") || String(env?.LARES_SUMMONED ?? "").trim() !== "") return null;
  return familiarMark(input?.session_title) ?? familiarMark(readState(statePathOf(dir, sessionOf(input))).title);
}

/** A familiar's hearing: its bell first, then the one road (`hear`) where it rings. */
export async function hearFamiliar(input, env, argv, root, mark, ask = seatAsk) {
  const path = statePathOf(stateDirOf({ LAR_ROOT: root }, null), sessionOf(input))?.replace(/stop-([^/]*)$/, "bell-$1") ?? null;
  if (path === null) return null;
  const event = eventOf(input, argv[2] ?? null);
  const digest = shrineDigest(root, mark.slice(0, mark.indexOf("@")));
  const bell = readBell(path);
  if (!rings(bell, digest, event)) return null;
  let answered = true;
  const line = await hear(input, { ...env, LARES_SUMMONED: mark }, argv, async (at, a) => { const got = await ask(at, a); answered = got !== null; return got; });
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
