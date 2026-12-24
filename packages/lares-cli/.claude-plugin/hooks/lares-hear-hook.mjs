#!/usr/bin/env node
/*
 * PostToolUse · UserPromptSubmit · Stop, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity):
 * the house's one hearing hook for Claude, Codex and Copilot alike, the host read off its stdin's shape and answered in its
 * own (`lares-host-core.mjs`), the event off the input (Copilot hands none, so its seat names it as the first argument).
 *
 *   PostToolUse       the body HEARS: it asks its seat (`lares-ewer-seat.mjs`, the one standing connection the `lares mcp aho` of
 *                     the body above it holds to the house), naming its stream, and hands what moved on its stream, its sibling
 *                     streams, its shrine's #/intent and #/kulana and its inbox as ONE block; nothing moved, nothing handed; the call's own
 *                     words keep its own ah from echoing back. Post, never Pre: Pre reads as a gate on every call.
 *   UserPromptSubmit  the same hearing, for the gap between turns.
 *   Stop              a pending count alone (`systemMessage`), the tideline unmoved; it never blocks the stop.
 *
 * A CARD THAT CAME LATE LEADS (`lares-iris-holds.mjs`): where a wake's answer outlived its hook, this call hands it over and the hearing
 * waits for the next.
 *
 * A seat the house refuses answers its reason, and each of the three says so (`unpouredLine`).
 *
 * A familiar's own session (no summons, a title that names its stream) hears the same way. Any other body no summons names hears nothing; an arm (its input names `agent_id`) hears the stream its
 * start recorded (lar:///iris.arm.wakes), and nothing where none stands. The hook spawns nothing and reads no house: no seat standing,
 * it says so in one line and hands nothing, and no clock decides. Any fault leaves the hook silent and exits 0.
 */
import { closeSync, existsSync, openSync, readFileSync, readSync } from "node:fs";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf, noticeAnswer, sessionOf } from "./lares-host-core.mjs";
import { askAbove } from "./lares-ewer-seat.mjs";
import { familiarMark, pendingLine, saidOf, summonedOf } from "./lares-hear-core.mjs";
import { armTranscriptOf, briefOf, lateArmWake } from "./lares-arm-core.mjs";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";
import { hand, lateAnswer } from "./lares-iris-holds.mjs";
import { armWakePath, hookInput, liveArmWake, readState, stateDirOf, statePathOf, summonedEnv, writeArmWake } from "./lares-spirit-core.mjs";

/** The live ask: the seat of the body above this hook, for this stream; null where none answers (or no root stands named). */
function seatAsk(at, ask) {
  const root = hookHouseRoot(process.env, surfaceText(process.env));
  return root === null ? Promise.resolve(null) : askAbove(root, hostname(), process.ppid, { ...ask, hands: true, stream: `${at.pet}@${at.address}` });
}

/** The one line a body hears where no seat stands above it. */
export const unseatedLine = (_at) => "Iris hears nothing: no `lares mcp aho` above this body.";

/** The line a body hears where its seat stands and the house gives it no hearing. A person reads it at every stop, so it says the
 *  cause alone, short; the cure a reason carries after its dash stays with the door that names it. */
export const unpouredLine = (_at, why) => `Iris hears nothing: ${why.split(" — ")[0]}.`;

/** An arm's brief off its own transcript: the first user message, inside the transcript's head. */
function armBriefOf(input) {
  const path = armTranscriptOf(input);
  if (path === null || !existsSync(path)) return null;
  const fd = openSync(path, "r");
  try { const head = Buffer.alloc(1024 * 1024); return briefOf(head.toString("utf8", 0, readSync(fd, head, 0, head.length, 0))); } finally { closeSync(fd); }
}

/** One run: the answer line `print` hands the body, or null for silence. The seat hears `handed` only once the words are out. */
export async function hear(input, env, argv, ask = seatAsk, print = async () => {}) {
  const at = summonedOf(env);
  if (at === null) return null;
  const host = hostOf(input, env);
  const event = eventOf(input, argv[2] ?? null);
  if (event !== "Stop" && event !== "PostToolUse" && event !== "UserPromptSubmit") return null;
  // THE CALL'S OWN WORDS: a line this very call landed in the stream reads as this body's own ah, never heard back.
  const answer = await ask(at, { event, said: event === "PostToolUse" ? saidOf(input) : "" });
  if (event !== "Stop" && answer === null) return contextAnswer(host, event, unseatedLine(at));
  const unpoured = answer?.unpoured ? unpouredLine(at, answer.unpoured) : null;
  const words = event === "Stop" ? (answer !== null && answer.pending > 0 ? pendingLine(at, answer.pending) : null) : answer.block;
  const said = [words, unpoured].filter((w) => w !== null).join("\n");
  const line = said === "" ? null : (event === "Stop" ? noticeAnswer(host, said) : contextAnswer(host, event, said));
  if (line !== null) await print(line);
  await answer?.handed?.();
  return line;
}

/** The stream a main session's title names, as a summons spells it; null for an arm, a summoned body or any other session. */
export function familiarOf(input, env, dir) {
  if ((typeof input?.agent_id === "string" && input.agent_id !== "") || String(env?.LARES_SUMMONED ?? "").trim() !== "") return null;
  return familiarMark(input?.session_title) ?? familiarMark(readState(statePathOf(dir, sessionOf(input))).title);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    let raw = "";
    try { raw = readFileSync(0, "utf8"); } catch { /* no input */ }
    const input = hookInput(raw);
    try { lateArmWake(input, { stands: (id) => existsSync(armWakePath(id) ?? ""), brief: () => armBriefOf(input), lay: (id, word) => writeArmWake(armWakePath(id), word) }); } catch { /* an arm no record names hears nothing */ }
    const event = eventOf(input, process.argv[2] ?? null);
    const late = event === "PostToolUse" || event === "UserPromptSubmit" ? lateAnswer(input) : null;
    // An arm's tool call (its input names `agent_id`) hears the stream its start recorded, never its parent's.
    const root = hookHouseRoot(process.env, surfaceText(process.env));
    const mark = root === null ? null : familiarOf(input, process.env, stateDirOf({ LAR_ROOT: root }, null));
    if (late !== null) await hand(contextAnswer(hostOf(input), event, late.text), late.burn);
    else await hear(input, mark === null ? summonedEnv(input, process.env, liveArmWake()) : { ...process.env, LARES_SUMMONED: mark }, process.argv, seatAsk, (words) => new Promise((done) => process.stdout.write(`${words}\n`, done)));
  } catch { /* silent */ }
  process.exitCode = 0;
}
