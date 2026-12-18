#!/usr/bin/env node
/*
 * SubagentStart: AN ARM WAKES AS A BODY (lar:///iris.arm.wakes). The checkout seats this script under SubagentStart
 * (`claude.om-arm`); the plan reads in `lares-arm-core.mjs`. The arm's brief names its pet and bearing; the hook opens its stream
 * at home as a summons opens one (two soft puts: the `summoned by` line, an old `returned` lifted), records
 * `agent_id -> <pet>@<stream address>` beside the session counters and wakes the arm through the summoned fold
 * (`lares-spirit-core.mjs` `summonedFold`), handing the card back as its context. From there its tool calls hear that stream
 * (`lares-hear-hook.mjs`) and its SubagentStop hums it (`claude.hum-arm`: `lares-hum-hook.mjs --summoned`), as a summoned
 * body's do. An arm whose brief names neither stays unbreathed, the hook saying so in one line. Any fault exits 0.
 */
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { armPlan, armTranscriptOf, briefFromParent, briefOf } from "./lares-arm-core.mjs";
import { contextAnswer, eventOf } from "./lares-host-core.mjs";
import { armWakePath, settle, summonedFold, writeArmWake } from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** Each opening put this long at most; the om takes what stays of the wake's budget (a live om read in 8 to 11 s on 2026-12-18), which with its TERM grace (2 s) ends inside the item's 30 s. */
const ARM_MINT_BUDGET_MS = 1_500;
const ARM_WAKE_BUDGET_MS = 26_000;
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

try {
  let raw = "";
  try { raw = readFileSync(0, "utf8"); } catch { /* An empty input breathes nothing. */ }
  let input = {};
  try { input = JSON.parse(raw) ?? {}; } catch { input = {}; }
  const event = eventOf(input);
  const plan = event === "SubagentStart" ? armPlan(event, input, { brief: briefFor(input, armTranscriptOf(input)), env: process.env }) : null;
  if (plan?.act === "none") process.stdout.write(`${contextAnswer("claude", event, plan.line)}\n`);
  else if (plan?.act === "om") {
    // THE STREAM OPENS AS A SUMMONS OPENS IT, softly: a put the door refuses still wakes the arm on its bearing.
    const until = Date.now() + ARM_WAKE_BUDGET_MS;
    for (const argv of plan.mint) await settle(spawnRead(...cli(argv)), ARM_MINT_BUDGET_MS);
    writeArmWake(armWakePath(input.agent_id), plan.word);
    process.stdout.write(`${contextAnswer("claude", event, await summonedFold(plan.wake, input, (argv) => spawnRead(...cli(argv)), Math.max(until - Date.now(), 5_000)))}\n`);
  }
} catch { /* An arm that cannot breathe runs on; its hand breathes it. */ }
process.exit(0);
