/*
 * lares-hum-core — A SUMMONED BODY HUMS AT ITS END (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum;
 * lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/ewer.pours.every-breath). A body's exit and a context compaction both hum: the carry
 * rides the wiki, never a lossy hand-off summary, and the next stream oms and reads it first. A body a summons started
 * (`LARES_SUMMONED=<pet>@<stream address>`) hums through its own CLI hand:
 *
 *   exit        (Claude `SessionEnd`) where its stream holds no `returned` (its own hum never landed), the hook lands the return
 *               itself: `lares spirit hum <pet> bearing=<bearing> text=<words>`, its words naming the end, what moved on its pins
 *               unheard, and that its ahs stand as its carry. A body that hummed itself hums nothing twice.
 *   compaction  (Claude `PostCompact`) the harness's summary lands as the stream's carry: `lares spirit hum <pet> end=compaction
 *               text=<summary>`, keyed by the session's instance.
 *
 * A CODEX BODY HUMS THE SAME, THROUGH THE SAME SCRIPTS (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/codex.hears.its-hum).
 * Codex 0.178 seats `SessionEnd` (input `reason` `other`) and `PostCompact` (input `trigger` `manual`|`auto` and
 * `transcript_path`, no summary) beside the five a prior read named, so `codex.hum-exit` and `codex.hum-compaction` seat these
 * two scripts with `--summoned` in its `config.toml`. Codex hands no summary: the hum reads the rollout's last `compacted`
 * record for one (`rolloutSummary`), and where it reads none (a remote compaction keeps its summary encrypted, its `message`
 * empty) the compaction still hums, its words naming the sealed summary and that the stream's ahs stand as its carry. A
 * compaction always hums: the context it ends is gone either way. Pure: the hook reads the stream's fields, the transcript's
 * tail and the ear's count through its deps, and runs the plan.
 *
 * A COPILOT BODY HUMS THE SAME, THROUGH THE SAME SCRIPTS (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/msg.names.another-island).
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
export const HUM_ENDS = Object.freeze({ SessionEnd: "exit", PostCompact: "compaction", PreCompact: "compaction" });

/** The session's instance (Claude and Codex `session_id`, Copilot `sessionId`), as the hum door keys a compaction's carry. */
const instanceOf = (input) => { const id = sessionOf(input); return id === null ? [] : [`instance=${id}`]; };

/** The transcript a compaction's input names (Claude and Codex `transcript_path`, Copilot `transcriptPath`), or null. */
const transcriptOf = (input) => [input?.transcript_path, input?.transcriptPath].find((t) => typeof t === "string" && t !== "") ?? null;

/** The words an exit the body never hummed lands in its stream: the end, what stays unheard, and where its carry stands. */
export function exitWords(at, { reason = null, pending = 0 } = {}) {
  const why = typeof reason === "string" && reason.trim() !== "" ? reason.trim() : "session end";
  const unheard = pending > 0 ? ` ${pending} moved on its pins unheard (its sibling streams, its shrine or its inbox).` : "";
  return `hum · exit (${why}): the hum hook lands this return, since the body ended before its own hum. Its ahs above stand as its carry; what they name open stays open for the next stream's om.${unheard}\n`;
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
 * The hum a summoned body's end asks, or null where none: `{ end, argv }`. `event` names the host's event (the house's
 * spelling), `stream` the stream record's fields as read (null where the read failed), `pending` the ear's unheard count. The
 * words ride `text=` in the argv, never stdin: a detached hum outlives the hook, and a pipe the hook leaves may close unread.
 */
export function humPlan(input, env, event, { stream = null, pending = 0, summary = null } = {}) {
  const at = summonedOf(env);
  const end = HUM_ENDS[event] ?? null;
  if (at === null || end === null) return null;
  if (end === "compaction") {
    // Claude hands its summary in the input; Codex leaves it in the rollout (`summary`, read by the deps); else words name it.
    const said = [input?.compact_summary, summary].find((t) => typeof t === "string" && t.trim() !== "");
    const text = said ?? compactionWords({ trigger: input?.trigger ?? null, before: event === "PreCompact" });
    return { end, argv: ["spirit", "hum", at.pet, "end=compaction", `text=${text}`, ...instanceOf(input)] };
  }
  // A STREAM ALREADY RETURNED hums nothing twice; a stream the read never reached still hums (the door refuses a second by name).
  if (stream !== null && typeof stream.returned === "string" && stream.returned.trim() !== "") return null;
  // The hum door keys a return on its BEARING (face.spirit.folds takes `bearing=`, never `stream=`): the stream's own root.
  return { end, argv: ["spirit", "hum", at.pet, `bearing=${at.bearing}`, `text=${exitWords(at, { reason: input?.reason ?? null, pending })}`] };
}

/**
 * One summoned hum: reads the stream's fields and the ear's pending count (exit), or the transcript's summary where the input
 * carries none (compaction, `deps.summary(transcript_path)`), through `deps`, then hands the plan to `deps.run(argv)` (the
 * body's own CLI hand, detached: the hum outlives the hook's budget). Answers the plan run, or null.
 */
export function humSummoned(input, env, event, deps) {
  const at = summonedOf(env);
  if (at === null || !(event in HUM_ENDS)) return null;
  const exit = HUM_ENDS[event] === "exit";
  let stream = null, pending = 0, summary = null;
  if (exit) {
    try { stream = deps.fields(at.title, at.recipe); } catch { stream = null; }
    try { pending = deps.pending?.(at) ?? 0; } catch { pending = 0; }
  } else if (event !== "PreCompact" && !(typeof input?.compact_summary === "string" && input.compact_summary.trim() !== "") && transcriptOf(input) !== null) {
    // Before a compaction no summary exists: a PreCompact reads no transcript.
    try { summary = deps.summary?.(transcriptOf(input)) ?? null; } catch { summary = null; }
  }
  const plan = humPlan(input, env, event, { stream, pending, summary });
  if (plan !== null) deps.run(plan.argv);
  return plan;
}
