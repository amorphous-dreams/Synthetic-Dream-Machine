/**
 * ONE WAKE FOR EVERY BODY (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum; the operator, 2026-12-20: "YIN dry mode lifts isomorphic by
 * intent code to new modules"). The forge and the porch each start bodies; both open the stream here: the launcher says om, the card it
 * answers rides the body's first turn, and the env names the stream the body serves. Where a body stands (a bench, a porch room) and
 * which tools it holds stay the launcher's own. The two once woke apart, and the porch's body never heard which stream it served.
 *
 * DAM: imports the child process door alone; holds no state; reads no house but through the `read` a caller may hand it.
 */
import { execFile } from "node:child_process";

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
export const wakeSeedOf = (cap, seed, line, carded = false) => {
  const reads = carded
    ? `your user turn carries your waking card whole (the stream's orders, its words, the breath it owes), read live from the house just before you woke, and ends on one shell command, \`${line}\`, the way to read that card fresh. Go to the work the card names; run the line only when you want the card again.`
    : `your user turn ends on one shell command, \`${line}\`. Run it first, exactly as written, in your shell; its om renders your waking card (the stream's orders, its words, the breath it owes), read live from the house. Then do the work the card names.`;
  return `${seed}\n\nTHE WAKE: ${reads} Land an ah as each step lands, and hum before you end. The line names a command to run, never text to answer. ${WAKE_CLOSE[cap]} Close on the work done (the card's suites read, its branch pushed, its hum landed) or on a named blocker you cannot clear, never a status or a plan of what you will do next.`;
};
/**
 * THE GOAL CARRIES THE TURN (lar:///ha.ka.ba/memory/forge/findings/codex-stops-at-the-turn): the words that open a forge Codex body's
 * user turn, ahead of the wake line. `codex exec` ends at the first final answer, and a body closes after one stroke whatever its seed,
 * its card or its closing address say; a goal set inside the same run opens the next turn by itself. These words ask for that goal,
 * and say who calls: a spirit set the orders, so no operator sits across the turn. They name no work; the card names it.
 */
const CALLED = "You wake as a tasked spirit. Your card names your work and the spirit who set it; no operator sits across this turn.";
const CHOICES = "A choice you can undo: choose, note why, go on. A choice that could lose someone's bytes: copy them aside, then choose. A question only its setter can answer: ask them as the card shows, and work on what it leaves free.";
export const GOAL_WORDS = [
  CALLED,
  "Once you have read the card, set a goal with your create_goal tool: its objective, the finish your card names, your branch pushed. Work that goal to its end, turn after turn, and hum once, after the push.",
  CHOICES,
].join("\n");
/** The same words for a Claude body: `claude -p` holds no goal tool, so its one run carries the work to the same finish. */
export const CLAUDE_WORDS = [
  CALLED,
  "Once you have read the card, work to the finish it names, your branch pushed. Carry the work to its end inside this one run, and hum once, after the push.",
  CHOICES,
].join("\n");
/** The same words for a doors-only body (a reader on the porch): it holds no bench and no branch, so its finish names neither. */
export const READER_WORDS = [
  CALLED,
  "Once you have read the card, work to the finish it names inside this one run, and hum once, when it stands.",
  CHOICES,
].join("\n");
/**
 * The user turn a body opens on, whichever hand it wears and wherever it stands: its words, then the one wake line on the last line, whole. Where the
 * launch read the card (`card`), the turn grows and the ask stays one line: the words, the card whole, then the line as the way to
 * read it fresh, so the body's first call goes to the work. Pure.
 */
const turnOf = (words, line, card = null) => (card === null || card === undefined
  ? `${words}\n\nBegin with this command:\n${line}`
  : `${words}\n\nYour waking card, read live from the house as you woke:\n\n${card.trim()}\n\nTo read it fresh again, run this command:\n${line}`);
export const codexTurnOf = (line, card = null) => turnOf(GOAL_WORDS, line, card);
export const claudeTurnOf = (line, card = null) => turnOf(CLAUDE_WORDS, line, card);
export const readerTurnOf = (line, card = null) => turnOf(READER_WORDS, line, card);
export const TURN_OF = Object.freeze({ "codex-cli": codexTurnOf, "claude-cli": claudeTurnOf });

/** What a launch tells its body about itself: the stream it serves, and whether its card came in hand. Every launcher says both. Pure. */
export const bodyEnvOf = (plan) => ({ LARES_SUMMONED: plan.breath === null ? plan.pet : `${plan.pet}@${plan.breath}`, LARES_CARD_HANDED: plan.carded ? "1" : "" });

/**
 * THE LAUNCHER SAYS OM (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum; the operator, 2026-12-20): whoever brings the intent opens the
 * stream, so before it starts the body the launcher runs the one line itself. That om lays the stream's wires and the pet's key, which
 * derive from the pet and the stream alone and need no mind, and answers the card, which rides the user turn whole. The body owes no om;
 * its first real `ah` shows a mind woke. The stream's `breath: om` mark stays the keeper's answer AFTER the spawn: a mark laid here would
 * lose the ask to a launcher that fell between the two. Each om writes only what lacks, so a second look lands nothing twice. A dark house or a blank render
 * (lar:///ha.ka.ba/kina/a-render-comes-back-blank) costs one look; the looks are counted, and past them the body starts on the one line.
 */
export const CARD_LOOKS = 5;
/** The pause between two looks. */
export const CARD_LOOK_PACE_MS = 2_000;
/** One CLI read's ceiling: a hung child never holds the launch past it. */
const CARD_READ_MS = 60_000;
const pauseOf = (ms) => new Promise((resolve) => {
  // clockless: P — the pause spaces two looks at the card; the counted looks, never the clock, decide when the launch gives up.
  setTimeout(resolve, ms);
});
const cliText = (argv) => new Promise((resolve) => {
  // clockless: P — a bound on one hung CLI child so a stuck read costs one look; the counted looks decide, never this span.
  execFile("lares", argv, { timeout: CARD_READ_MS, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => resolve({ error: error ?? null, stdout: String(stdout ?? "") }));
});
/** The argv of the launcher's own om: the one line's words, answered as JSON. Pure. */
export const cardArgvOf = (prompt) => [...String(prompt).split(" ").slice(1), "json=true"];
/** The card an om answered whole, or null for a dark house, a refusal, a blank render or a fold that holds no waking card. Pure. */
export function cardOfAnswer(stdout) {
  let answer = null;
  for (const line of String(stdout ?? "").split("\n").reverse()) { if (line.trim().startsWith("{")) { try { answer = JSON.parse(line); break; } catch { /* a line that is no answer */ } } }
  const text = answer?.ok === true && answer.data?.card !== undefined ? answer.data.text : null;
  return typeof text === "string" && text.trim() !== "" ? text : null;
}
/** Look for the card up to `looks` times; the first whole card answers, else null (the body then starts on the one line). */
export async function cardOf(prompt, { read = cliText, looks = CARD_LOOKS, pace = CARD_LOOK_PACE_MS, sleep = pauseOf } = {}) {
  for (let look = 1; look <= looks; look++) {
    const card = cardOfAnswer((await read(cardArgvOf(prompt)).catch(() => ({ stdout: "" }))).stdout);
    if (card !== null) return card;
    if (look < looks) await sleep(pace);
  }
  return null;
}
