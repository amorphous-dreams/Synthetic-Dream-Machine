/*
 * lares-hum-core — A SUMMONED BODY HUMS AT ITS END (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 * A body's exit and a context compaction both hum: the carry rides the wiki, never a lossy hand-off summary, and the next
 * stream oms and reads it first. A body a summons started
 * (`LARES_SUMMONED=<pet>@<stream address>`) hums through its own CLI hand:
 *
 *   exit        (Claude `SessionEnd`, and an arm's `SubagentStop`: lar:///iris.arm.wakes, the arm's report its words) where its stream holds no `returned` (its own hum never landed), the hook lands the return
 *               itself: `lares spirit hum <pet> bearing=<bearing>`, its words on stdin, naming the end, what moved on its pins
 *               unheard, and that its ahs stand as its carry. A body that hummed itself hums nothing twice.
 *   compaction  (Claude `PostCompact`) the harness's summary lands as the stream's carry: `lares spirit hum <pet> end=compaction`
 *               (the summary on stdin), keyed by the session's instance.
 *
 * A CODEX BODY HUMS THE SAME, THROUGH THE SAME SCRIPTS (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity).
 * Codex 0.178 seats `SessionEnd` (input `reason` `other`) and `PostCompact` (input `trigger` `manual`|`auto` and
 * `transcript_path`, no summary) beside the five a prior read named, so `codex.hum-exit` and `codex.hum-compaction` seat these
 * two scripts with `--summoned` in its `config.toml`. Codex hands no summary: the hum reads the rollout's last `compacted`
 * record for one (`rolloutSummary`), and where it reads none (a remote compaction keeps its summary encrypted, its `message`
 * empty) the compaction still hums, its words naming the sealed summary and that the stream's ahs stand as its carry. A
 * compaction always hums: the context it ends is gone either way. Pure: the hook reads the stream's fields, the transcript's
 * tail and the ewer's count through its deps, and runs the plan.
 *
 * A COPILOT BODY HUMS THE SAME, THROUGH THE SAME SCRIPTS (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity).
 * Copilot CLI 1.0.127 hands camelCase input with no event name: `sessionEnd` (`sessionId`, `timestamp`, `cwd`, `reason`
 * `complete`|`error`|`abort`|…, `error`) and `preCompact` (`sessionId`, `timestamp`, `cwd`, `transcriptPath`, `trigger`
 * `manual`|`auto`, `customInstructions`), and offers no post-compaction event. `copilot.hum-exit` and `copilot.hum-compaction`
 * seat these two scripts with `--summoned`, the event riding the argv after it (`lares-host-core.mjs` `eventOf`). Copilot's
 * compaction hums at `preCompact`, before any summary exists: its words name the trigger and that the stream's ahs stand as
 * its carry, and no transcript is read (an earlier compaction's summary there would name the wrong breath).
 */
import { summonedOf } from "./lares-hear-core.mjs";
import { sessionOf } from "./lares-host-core.mjs";

/** How a stream ends, by the event the host names. */
export const HUM_ENDS = Object.freeze({ SessionEnd: "exit", SubagentStop: "exit", PostCompact: "compaction", PreCompact: "compaction" });

/** The session's instance (Claude and Codex `session_id`, Copilot `sessionId`), as the hum door keys a compaction's carry. */
const instanceOf = (input) => { const id = sessionOf(input); return id === null ? [] : [`instance=${id}`]; };

/** The transcript an end names (an arm's own `agent_transcript_path`, Claude and Codex `transcript_path`, Copilot `transcriptPath`), or null. */
const transcriptOf = (input) => [input?.agent_transcript_path, input?.transcript_path, input?.transcriptPath].find((t) => typeof t === "string" && t !== "") ?? null;

/** The words an exit the body never hummed lands in its stream: the end, what stays unheard, and where its carry stands. */
export function exitWords(at, { reason = null, pending = 0 } = {}) {
  const why = typeof reason === "string" && reason.trim() !== "" ? reason.trim() : "session end";
  const unheard = pending > 0 ? ` ${pending} moved on its pins unheard (its sibling streams, its shrine or its inbox).` : "";
  return `hum · exit (${why}): the hum hook lands this return, since the body ended before its own hum. Its ahs above stand as its carry; what they name open stays open for the next stream's om.${unheard}\n`;
}

/**
 * THE WAKE'S OWN STEPS (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): each ah stands as its own tiddler under its
 * stream, `<stream>/ah/<leaf>`. The hand that wakes a body writes the leaves already standing there on the stream (`stood`, the word
 * `none` where none stands), and an end reads the leaves standing now: one the wake never named got landed by it. No moment gets
 * compared. Null where the stream names no `stood` or the steps stand unread, so nothing is claimed. Pure.
 */
export const STOOD_FIELD = "stood";
export const stoodOf = (leaves) => (leaves.length === 0 ? "none" : leaves.join(" "));
export function wakeSteps(stream, leaves) {
  const stood = stream?.[STOOD_FIELD];
  if (typeof stood !== "string" || stood.trim() === "" || !Array.isArray(leaves)) return null;
  const before = new Set(stood.split(/\s+/));
  return leaves.filter((leaf) => !before.has(leaf));
}

/** The leaves of a stream's steps, off the titles a door listed. Pure. */
export const stepLeaves = (stream, titles) => titles.flatMap((title) => { const at = String(title).indexOf(`${stream}/ah/`); return at < 0 ? [] : [String(title).slice(at + stream.length + 4)]; });

/** A transcript's last words cut to one line (a body's own say, as its end reads). */
const LAST_WORDS_MAX = 400;
const oneLine = (t) => { const w = String(t).replace(/\s+/g, " ").trim(); return w.length > LAST_WORDS_MAX ? `${w.slice(0, LAST_WORDS_MAX - 1)}…` : w; };

/**
 * The last words a body said, off its transcript's tail: a Codex rollout's last `task_complete.last_agent_message` or assistant
 * `message`, a Claude transcript's last assistant text. Null where none reads. Pure over the text.
 */
export function lastWords(text) {
  if (typeof text !== "string" || text === "") return null;
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes("assistant") && !lines[i].includes("task_complete")) continue;
    try {
      const rec = JSON.parse(lines[i]);
      const p = rec?.payload;
      if (p?.type === "task_complete" && typeof p.last_agent_message === "string" && p.last_agent_message.trim() !== "") return oneLine(p.last_agent_message);
      const content = p?.type === "message" && p.role === "assistant" ? p.content : rec?.type === "assistant" ? rec.message?.content : null;
      const said = Array.isArray(content) ? content.map((c) => (typeof c?.text === "string" ? c.text : "")).join(" ").trim() : "";
      if (said !== "") return oneLine(said);
    } catch { /* a torn line: read on */ }
  }
  return null;
}

/**
 * The words an exit lands where the wake landed NOTHING (codex.reads.its-stream: two Codex bodies woke beside a seat that listed
 * no tool and ended, their streams holding no ah, and the hum hook's words said "its ahs above stand as its carry"). A body that
 * reaches the house lands its ahs through `lares spirit ah` or the lares seat, so a wake with none reads as no door reached: the
 * hum says so by name, `refused: no door`, with the body's own last words, never a silent hum.
 */
export function silentExitWords({ reason = null, said = null } = {}) {
  const why = typeof reason === "string" && reason.trim() !== "" ? reason.trim() : "session end";
  const last = typeof said === "string" && said.trim() !== "" ? ` Its last words: ${oneLine(said)}` : " Its transcript gave no last words.";
  return `hum · exit (${why}) · refused: no door: the body ended and this wake landed no ah and no return on its stream, so it reached no house door (the lares seat listed nothing, or its shell never ran \`lares\`), or it took no act. Nothing it did stands as carry; the stream's act stays open for the next stream's om.${last}\n`;
}

/** The words a compaction lands where no summary reads: the trigger, the sealed summary, and where the carry stands. */
export function compactionWords({ trigger = null, before = false } = {}) {
  const why = typeof trigger === "string" && trigger.trim() !== "" ? trigger.trim() : "compaction";
  const said = before
    ? "the host hums as it begins to compact (Copilot offers preCompact alone, no post-compaction event), so no summary exists yet and this hum names the compaction alone"
    : "the host handed no summary it could read (a Codex remote compaction keeps its summary encrypted), so this hum names the compaction alone";
  return `hum · compaction (${why}): ${said}. Its ahs above stand as its carry; what they name open stays open for the next breath.\n`;
}

/**
 * The summary a Codex rollout carries (the JSONL `transcript_path` names): the last `compacted` record's `payload.message`,
 * where it reads words; null where none does (a remote compaction's message stands empty). Pure over the text.
 */
export function rolloutSummary(text) {
  if (typeof text !== "string" || text === "") return null;
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"compacted"')) continue;
    try {
      const rec = JSON.parse(lines[i]);
      if (rec?.type !== "compacted") continue;
      const message = rec.payload?.message;
      return typeof message === "string" && message.trim() !== "" ? message : null;
    } catch { /* a torn line: read on */ }
  }
  return null;
}

/**
 * The hum a summoned body's end asks, or null where none: `{ end, argv, words }`. `event` names the host's event (the house's
 * spelling), `stream` the stream record's fields as read (null where the read failed), `steps` the leaves of its ahs, `pending` the ewer's unheard count. The
 * words ride the hum's one road, stdin (ah.lands.everywhere: a breath's words never ride a param): the run hands them on a file
 * the detached hum reads as its stdin, never a pipe the hook leaves, which may close unread.
 */
export function humPlan(input, env, event, { stream = null, steps = null, pending = 0, summary = null, said = null, report = null } = {}) {
  const at = summonedOf(env);
  const end = HUM_ENDS[event] ?? null;
  if (at === null || end === null) return null;
  if (end === "compaction") {
    // Claude hands its summary in the input; Codex leaves it in the rollout (`summary`, read by the deps); else words name it.
    const said = [input?.compact_summary, summary].find((t) => typeof t === "string" && t.trim() !== "");
    const text = said ?? compactionWords({ trigger: input?.trigger ?? null, before: event === "PreCompact" });
    return { end, argv: ["spirit", "hum", at.pet, "end=compaction", `bearing=${at.bearing}`, ...instanceOf(input)], words: text };
  }
  // A STREAM ALREADY RETURNED hums nothing twice; a stream the read never reached still hums (the door takes a second as one more entry).
  if (stream !== null && typeof stream.returned === "string" && stream.returned.trim() !== "") return null;
  // A WAKE THAT LANDED NOTHING hums so by name (`refused: no door`); a stream the read never reached claims nothing either way.
  // AN ARM'S REPORT IS ITS RETURN (`SubagentStop`, lar:///iris.arm.wakes): the words it handed its parent land in its stream.
  const landed = wakeSteps(stream, steps);
  const words = typeof report === "string" && report.trim() !== "" ? `${report.replace(/\s+$/, "")}\n`
    : landed !== null && landed.length === 0
    ? silentExitWords({ reason: input?.reason ?? null, said })
    : exitWords(at, { reason: input?.reason ?? null, pending });
  // The hum door keys a return on its BEARING (face.spirit.folds takes `bearing=`, never `stream=`): the stream's own root.
  return { end, argv: ["spirit", "hum", at.pet, `bearing=${at.bearing}`], words };
}

/**
 * One summoned hum: reads the stream's fields and the ewer's pending count (exit), or the transcript's summary where the input
 * carries none (compaction, `deps.summary(transcript_path)`), through `deps`, then hands the plan to `deps.run(argv, words)` (the
 * body's own CLI hand, detached: the hum outlives the hook's budget). Answers the plan run, or null.
 */
export function humSummoned(input, env, event, deps) {
  const at = summonedOf(env);
  if (at === null || !(event in HUM_ENDS)) return null;
  const exit = HUM_ENDS[event] === "exit";
  let stream = null, steps = null, pending = 0, summary = null, said = null, report = null;
  if (exit) {
    try { stream = deps.fields(at.title, at.recipe); } catch { stream = null; }
    if (typeof stream?.[STOOD_FIELD] === "string") try { steps = deps.steps?.(at.title, at.recipe) ?? null; } catch { steps = null; }
    try { pending = deps.pending?.(at) ?? 0; } catch { pending = 0; }
    if (event === "SubagentStop") try { report = deps.report?.(input) ?? null; } catch { report = null; }
    // A wake that landed nothing hums its body's last words: read only then, off the transcript the end names.
    if (wakeSteps(stream, steps)?.length === 0 && transcriptOf(input) !== null) {
      try { said = deps.lastWords?.(transcriptOf(input)) ?? null; } catch { said = null; }
    }
  } else if (event !== "PreCompact" && !(typeof input?.compact_summary === "string" && input.compact_summary.trim() !== "") && transcriptOf(input) !== null) {
    // Before a compaction no summary exists: a PreCompact reads no transcript.
    try { summary = deps.summary?.(transcriptOf(input)) ?? null; } catch { summary = null; }
  }
  const plan = humPlan(input, env, event, { stream, steps, pending, summary, said, report });
  if (plan !== null) deps.run(plan.argv, plan.words);
  return plan;
}
