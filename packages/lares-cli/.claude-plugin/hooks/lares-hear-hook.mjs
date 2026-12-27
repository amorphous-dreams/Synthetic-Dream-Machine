#!/usr/bin/env node
/*
 * PostToolUse · UserPromptSubmit, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity): the house's one hearing
 * hook for Claude, Codex and Copilot alike, the host read off its stdin's shape and answered in its own (`lares-host-core.mjs`),
 * the event off the input (Copilot hands none, so its seat names it as the first argument).
 *
 * It asks the seat above it (`lares-ewer-seat.mjs`), which answers at once from what it already holds, and hands those lines on.
 * PostToolUse carries the msgs sent to this stream; a prompt carries everything else that moved. NO NEWS PRINTS NOTHING, and so
 * does a house asleep, slow, refusing or unseated: the words stay unheard in the wiki and pour once it answers.
 *
 * A CARD THAT CAME LATE LEADS (`lares-iris-holds.mjs`): where a wake's answer outlived its hook, this call hands it over and the hearing
 * waits for the next.
 *
 * A familiar's own session (no summons, a title that names its stream) hears the same way. Any other body no summons names hears
 * nothing; an arm (its input names `agent_id`) hears the stream its start recorded (lar:///iris.arm.wakes). Any fault exits 0.
 */
import { closeSync, existsSync, openSync, readFileSync, readSync } from "node:fs";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { contextAnswer, eventOf, hostOf, sessionOf } from "./lares-host-core.mjs";
import { askAbove } from "./lares-ewer-seat.mjs";
import { familiarMark, summonedOf } from "./lares-hear-core.mjs";
import { armTranscriptOf, briefOf, lateArmWake } from "./lares-arm-core.mjs";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";
import { hand, lateAnswer } from "./lares-iris-holds.mjs";
import { armWakePath, hookInput, liveArmWake, readState, stateDirOf, statePathOf, summonedEnv, writeArmWake } from "./lares-spirit-core.mjs";

/** The live ask: the seat of the body above this hook, for this stream; null where none answers (or no root stands named). */
function seatAsk(at, ask) {
  const root = hookHouseRoot(process.env, surfaceText(process.env));
  return root === null ? Promise.resolve(null) : askAbove(root, hostname(), process.ppid, { ...ask, hands: true, stream: `${at.pet}@${at.address}` });
}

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
  const event = eventOf(input, argv[2] ?? null);
  if (event !== "PostToolUse" && event !== "UserPromptSubmit") return null;
  const answer = await ask(at, { event });
  const line = answer?.block ? contextAnswer(hostOf(input, env), event, answer.block) : null;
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
