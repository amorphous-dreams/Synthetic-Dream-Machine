/**
 * ONE WAKE FOR EVERY BODY (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum; the operator, 2026-12-20: "YIN dry mode lifts isomorphic by
 * intent code to new modules"). The forge and the porch each start bodies; both open the stream here: the launcher says om, the card it
 * answers rides the body's first turn, and the env names the stream the body serves. Where a body stands (a bench, a porch room) and
 * which tools it holds stay the launcher's own. The two once woke apart, and the porch's body never heard which stream it served.
 *
 * DAM: imports the child process door and house-wait ports; holds no state; reads through the caller or CLI.
 */
import { waitForHouse } from "../packages/lararium-mesh/src/house-wait.ts";
import { wakeOfLine } from "../packages/lararium-mesh/src/wake-line.ts";
import { restOnDoor } from "./house-door-rest.mjs";
import { execFile } from "node:child_process";
import { mkdtempSync, openSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * THE CODEX SEAT (forge-hand/codex.breathes-its.wake): Codex hands the model `developer_instructions`, while its `instructions` key
 * reaches no model (codex 0.178 `debug prompt-input` shows it nowhere), so the seed rides that road, its tail naming the one line
 * as the command the body runs first: a Codex body otherwise reads a bare line as text and ends without a breath. The prompt
 * ends on the line, the opening words ahead of it. EXEC GIVES ONE TURN (forge-hand.the-body.leaves-its.words): the seed closes each turn on a yield, and under
 * `codex exec` the first final answer ends the body for good (pueo's Luna body closed on a status after six reads, exit 0, no ah),
 * so the tail names that turn as the body's whole life. Pure.
 */
export const codexWakeOf = (seed, line) => wakeSeedOf("codex-cli", seed, line);
/**
 * ONE WAKE FOR EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity; the operator, 2026-12-20): a Claude body and a
 * Codex body hear the same wake after the seed: the line names a command, the card names the work, an ah lands per step, a hum
 * closes. Only `WAKE_CLOSE` differs, since each harness ends a run by its own rule. Pure.
 */
export const WAKE_CLOSE = Object.freeze({
  "codex-cli": "`codex exec` ends the body at a final answer unless a goal you set still stands open; an open goal opens your next turn by itself, and nothing else wakes you.",
  "claude-cli": "`claude -p` ends the body at a final answer, and nothing else wakes you; keep calling your tools until the work stands done.",
});
/**
 * THE CALLS, NAMED (lar:///ha.ka.ba/kina/tool-talk-swells-every-request): a body that hunts its tool list prints descriptions
 * that ride every later request, so the wake spells the few calls a stream makes, the pet and bearing read off its line. A
 * `seated` body (the lanai) speaks them to the lares tool: its shell takes one plain `lares` line, and a line that carries a
 * block of words runs in a sandbox that writes nothing. Pure.
 */
export const wakeCallsOf = (line, seated = false) => {
  const { pet, name, stream } = wakeOfLine(line);
  const breathes = (breath) => `\`act(address="lar:///face.spirit.breathes", args={"title": "${stream}", "breath": "${breath}", "words": "<your words>"})\``;
  if (seated) return [
    "Your calls, each to the `lares` MCP tools `act` and `get`; make them as written, listing no tools and printing no tool description to find them:",
    `- your card again: \`get(title="${stream}", aperture="arc")\``,
    `- an ah, as each step lands: ${breathes("ah")}`,
    `- your hum, before you end: ${breathes("hum")}`,
    '- any page: `get(title="<address>", aperture="arc")`',
    "Your shell takes one plain `lares …` line for a read; your words never land through it.",
  ].join("\n");
  const bearing = name.startsWith("#/") ? "" : ` bearing=${name}`;
  return [
    "Your calls, each a shell command; run them as written, listing no tools and printing no tool description to find them:",
    `- your card again: \`${line}\``,
    `- an ah, as each step lands: \`lares spirit ah ${pet} <<'EOF'\`, the words, \`EOF\``,
    `- your hum, before you end: \`lares spirit hum ${pet}${bearing} <<'EOF'\`, the words, \`EOF\``,
    "- any page: `lares get title=<address> aperture=arc`",
    "Where your card spells an ah or hum line with `home=`, keep it.",
  ].join("\n");
};
export const wakeSeedOf = (cap, seed, line, carded = false, seated = false) => {
  const reads = carded
    ? `your user turn carries your waking card whole (the stream's orders, its words, the breath it owes), read live from the house just before you woke, and ends on one shell command, \`${line}\`, the way to read that card fresh. Go to the work the card names; run the line only when you want the card again.`
    : `your user turn ends on one shell command, \`${line}\`. Run it first, exactly as written, in your shell; its om renders your waking card (the stream's orders, its words, the breath it owes), read live from the house. Then do the work the card names.`;
  return `${seed}\n\nTHE WAKE: ${reads} The line names a command to run, never text to answer. ${WAKE_CLOSE[cap]} Close on the work done (the card's suites read, its branch pushed, its hum landed) or on a named blocker you cannot clear, never a status or a plan of what you will do next.\n\n${wakeCallsOf(line, seated)}`;
};
/**
 * EVERY MIND WORKS TOWARD THE BEARING'S GOAL (lar:///ha.ka.ba/memory/rulings/every-mind-works-toward-the-goal): one ask opens every
 * body's user turn, on a bench or in a lanai room, whichever harness runs it. The goal rests on the stream as a `goal:` line, so any
 * mind that takes the bearing up reads it off the card and goes on. A goal held in one harness's session leaves with that session.
 * `CARRY_ON` holds the one line that differs: how this harness keeps working. Codex ends a run at its first final answer unless a goal
 * stands open in that same run (lar:///ha.ka.ba/memory/forge/findings/codex-stops-at-the-turn). The words name no work; the card does.
 */
export const CARRY_ON = Object.freeze({
  "codex-cli": "Set the same goal with `tools.goals__create_goal({objective: \"<the goal>\"})` in `exec` (your create_goal tool), so your next turn opens by itself.",
  "claude-cli": "Your one run carries the goal: keep calling your tools until it stands.",
  "copilot-cli": "Your one run carries the goal: keep calling your tools until it stands.",
});
export const wakeWordsOf = (cap) => [
  "You wake as a tasked spirit. Your card names your work and the spirit who set it; no operator sits across this turn.",
  "Once you have read the card, take up its goal. Where your stream holds a `goal:` line, an earlier mind wrote it: go on from where the work stands. Where it holds none, your first ah writes one, `goal: <the finish your orders name>`. Work the goal to its end, push any branch you hold, and hum once: when the goal stands, or when only someone else can move it, naming what holds it open.",
  CARRY_ON[cap],
  "A choice you can undo: choose, note why, go on. A choice that could lose someone's bytes: copy them aside, then choose. A question only its setter can answer: ask them as the card shows, and work on what it leaves free.",
].join("\n");
/**
 * The user turn a body opens on: its words, then the one wake line on the last line, whole. Where the launch read the card (`card`),
 * the card rides between them and the line stands as the way to read it fresh, so the body's first call goes to the work. Pure.
 */
export const turnOf = (cap, line, card = null) => (card === null || card === undefined
  ? `${wakeWordsOf(cap)}\n\nBegin with this command:\n${line}`
  : `${wakeWordsOf(cap)}\n\nYour waking card, read live from the house as you woke:\n\n${card.trim()}\n\nTo read it fresh again, run this command:\n${line}`);

/**
 * THE TURN RIDES STDIN: a card grows with its shrine, and Linux refuses any one argument over 128 KB (`spawn E2BIG`). Both `codex exec -`
 * and `claude -p` read their opening turn from stdin. The words rest in a file already unlinked, so the body reads them whole
 * whether or not its launcher still stands. Answers a descriptor for the child's stdin; the caller closes its own copy.
 */
export function turnFd(turn) {
  const room = mkdtempSync(join(tmpdir(), "lares-turn-"));
  try {
    writeFileSync(join(room, "turn"), turn, { mode: 0o600 });
    return openSync(join(room, "turn"), "r");
  } finally { rmSync(room, { recursive: true, force: true }); }
}

/**
 * What a launch tells its body about itself: the stream it serves, whether its card came in hand, and whether it reads only
 * (`LARES_WORK=read`, a lanai body: the host shim's `up` answers it and starts nothing). Every launcher says all three. Pure.
 */
export const bodyEnvOf = (plan) => ({ LARES_SUMMONED: plan.breath === null ? plan.pet : `${plan.pet}@${plan.breath}`, LARES_CARD_HANDED: plan.carded ? "1" : "", LARES_WORK: plan.doorsOnly ? "read" : "" });

/**
 * THE LAUNCHER SAYS OM (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum; the operator, 2026-12-20): whoever brings the intent opens the
 * stream, so before it starts the body the launcher runs the one line itself. That om lays the stream's wires and the pet's key, which
 * derive from the pet and the stream alone and need no mind, and answers the card, which rides the user turn whole. The body owes no om;
 * its first real `ah` shows a mind woke. The stream's `breath: om` mark stays the keeper's answer AFTER the spawn: a mark laid here would
 * lose the ask to a launcher that fell between the two. Each om writes only what lacks, so a second look lands nothing twice. A dark house or a blank render
 * (lar:///ha.ka.ba/kina/a-render-comes-back-blank) keeps the launcher waiting until a card arrives or the house refuses.
 */
const cliText = (argv, signal) => new Promise((resolve) => {
  execFile("lares", argv, { signal, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => resolve({ error: error ?? null, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") }));
});
/** The argv of the launcher's own om: the one line's words, answered as JSON. Pure. */
export const cardArgvOf = (prompt) => [...String(prompt).split(" ").slice(1), "json=true"];
/** The last JSON line a child printed, or null where it printed none. Pure. */
const lastAnswer = (stdout) => {
  for (const line of String(stdout ?? "").split("\n").reverse()) { if (line.trim().startsWith("{")) { try { return JSON.parse(line); } catch { /* a line that is no answer */ } } }
  return null;
};
/** The card an om answered whole, or null for a dark house, a refusal, a blank render or a fold that holds no waking card. Pure. */
export function cardOfAnswer(stdout) {
  const answer = lastAnswer(stdout);
  const text = answer?.ok === true && answer.data?.card !== undefined ? answer.data.text : null;
  return typeof text === "string" && text.trim() !== "" ? text : null;
}
/** The exit of a door that answers nothing where no `lares` ran to speak an envelope: the shim's own (`dark_refusal`) and the host bridge's (`DOOR_REFUSED_EXIT`). */
const DOOR_DARK_EXIT = 3;
/**
 * What ended a look with no card: null where the house stands dark or answered no whole card yet, else the refusal to raise. The house
 * says it stands dark once, as `error.dark` on its answer (`verb-call.ts` `houseDark`); no code or word gets read here. Pure.
 */
export function refusalOf({ error, stdout }) {
  const answer = lastAnswer(stdout);
  if (answer?.ok === false) return answer.error?.dark === true ? null : new Error(answer.error?.message ?? "the house refused the waking card");
  return error && error.code !== DOOR_DARK_EXIT ? error : null;
}
/** A launch holds until a card arrives, a refusal speaks, or its caller stops. */
export async function cardOf(prompt, { read = cliText, pace = 1000, sleep, signal } = {}) {
  const card = await waitForHouse({
    signal,
    probe: async () => {
      const result = await read(cardArgvOf(prompt), signal);
      const card = cardOfAnswer(result.stdout);
      if (card !== null) return { ready: true, value: card };
      const refusal = refusalOf(result);
      if (refusal !== null) throw refusal;
      return { ready: false };
    },
    // clockless: P — the fallback paces reads; a card, refusal or caller ends the wait.
    rest: () => sleep ? sleep(pace) : restOnDoor(pace),
  });
  if (signal?.aborted) throw signal.reason ?? new Error("the caller stopped waiting for the card");
  return card;
}
