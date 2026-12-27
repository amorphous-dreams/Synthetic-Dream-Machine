#!/usr/bin/env node
/*
 * SubagentStart: AN ARM WAKES AS A BODY (lar:///iris.arm.wakes). The checkout seats this script under SubagentStart
 * (`claude.om-arm`); the plan reads in `lares-arm-core.mjs`. The arm's brief names its pet and bearing; the hook opens its stream
 * at home as a summons opens one (one soft put: the `summoned-by` field, an old `returned` lifted), records
 * `agent_id -> <pet>@<stream address>` beside the session counters and wakes the arm through the summoned fold
 * (`lares-spirit-core.mjs` `summonedFold`), handing the card back as its context. From there its tool calls hear that stream
 * (`lares-hear-hook.mjs`) and its SubagentStop hums it (`claude.hum-arm`: `lares-hum-hook.mjs --summoned`), as a summoned
 * body's do. An arm whose brief names neither stays unbreathed, in silence. Any fault exits 0.
 */
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { armPlan, armTranscriptOf, briefFromParent, briefOf } from "./lares-arm-core.mjs";
import { contextAnswer, eventOf } from "./lares-host-core.mjs";
import { askPast, lay } from "./lares-iris-holds.mjs";
import { armWakePath, landingStarts, omLateLine, summonedFold, writeArmWake } from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** The hook leaves here, inside the item's 30 s; the arm's card comes on by itself (`askPast`). */
const LEAVE_MS = 27_000;
/** A transcript's head or tail this many bytes: the brief stands first. */
const SPAN = 4 * 1024 * 1024;

const readSpan = (path, tail) => {
  const fd = openSync(path, "r");
  try {
    const size = fstatSync(fd).size, len = Math.min(size, SPAN), buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, tail ? size - len : 0);
    return buf.toString("utf8");
  } finally { closeSync(fd); }
};
const soft = (read) => { try { return read(); } catch { return null; } };

/** The brief: the arm's own transcript's first user message, else the parent's Agent call its `.meta.json` names. */
function briefFor(input, armPath) {
  const own = armPath === null ? null : soft(() => briefOf(readSpan(armPath, false)));
  if (own !== null) return own;
  if (armPath === null || typeof input.transcript_path !== "string") return null;
  const meta = soft(() => JSON.parse(readFileSync(armPath.replace(/\.jsonl$/, ".meta.json"), "utf8")));
  return typeof meta?.toolUseId === "string" ? soft(() => briefFromParent(readSpan(input.transcript_path, true), meta.toolUseId)) : null;
}

const cli = (argv) => (process.env.LARES_BIN ? [process.execPath, [process.env.LARES_BIN, ...argv]] : ["lares", argv]);

const landing = landingStarts(process.argv);
try {
  let raw = "";
  try { raw = readFileSync(0, "utf8"); } catch { /* An empty input breathes nothing. */ }
  let input = {};
  try { input = JSON.parse(raw) ?? {}; } catch { input = {}; }
  const event = eventOf(input);
  const plan = event === "SubagentStart" ? armPlan(event, input, { brief: briefFor(input, armTranscriptOf(input)), env: process.env }) : null;
  if (plan !== null && !landing) {
    const say = (card) => contextAnswer("claude", event, card);
    // An arm whose brief names no stream breathes nothing and hears nothing.
    if (plan.act === "om") await askPast(import.meta.url, "arm", { input, raw, leaveMs: LEAVE_MS, late: (said) => said ?? omLateLine(plan.wake.pet), say });
  } else if (plan?.act === "om") {
    // The record leads: from here the arm's tool calls hear its stream. THE STREAM OPENS AS A SUMMONS OPENS IT, softly: a put the
    // door refuses still wakes the arm on its bearing.
    writeArmWake(armWakePath(input.agent_id), plan.word);
    for (const argv of plan.mint) await spawnRead(...cli(argv)).done;
    lay(await summonedFold(plan.wake, input, (argv) => spawnRead(...cli(argv))));
  }
} catch { /* An arm that cannot breathe runs on; its hand breathes it. */ }
process.exit(0);
