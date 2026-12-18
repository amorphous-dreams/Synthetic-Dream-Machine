#!/usr/bin/env node
/*
 * SubagentStart and SubagentStop: AN ARM BREATHES ON ITS OWN (lar:///iris.arm.breathes). The checkout seats this one script under
 * both events (`claude.om-arm`, `claude.hum-arm`); the plan reads in `lares-arm-core.mjs`. At start the arm's brief names its pet
 * and bearing, the hook runs `lares spirit om <pet> bearing=<b>` and hands the card back as the arm's context; at stop it starts
 * `lares spirit hum <pet> bearing=<b>` detached, the arm's report on stdin, unless the arm hummed by hand. An arm whose brief
 * names neither stays unbreathed, the hook saying so in one line. It never blocks a stop (no `decision`, no context at stop:
 * either would keep the arm running), and any fault exits 0.
 */
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { armPlan, armTranscriptOf, briefFromParent, briefOf } from "./lares-arm-core.mjs";
import { contextAnswer, eventOf, noticeAnswer } from "./lares-host-core.mjs";
import { summonedHumDeps } from "./lares-hum-run.mjs";
import { omContext, settle } from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** The om's budget; with its TERM grace (2 s) it ends inside the item's 14 s. */
const ARM_OM_BUDGET_MS = 9_500;
/** A transcript's head or tail this many bytes: the brief stands first, the report and any hand hum near the end. */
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
  const armPath = armTranscriptOf(input);
  const transcript = event === "SubagentStop" && armPath !== null ? soft(() => readSpan(armPath, true)) ?? "" : "";
  const plan = armPlan(event, input, { brief: briefFor(input, armPath), transcript });
  if (plan?.act === "none") process.stdout.write(`${event === "SubagentStart" ? contextAnswer("claude", event, plan.line) : noticeAnswer("claude", plan.line)}\n`);
  else if (plan?.act === "om") {
    const by = `lares spirit om ${plan.argv.slice(2, -1).join(" ")}`;
    const result = await settle(spawnRead(...cli(plan.argv)), ARM_OM_BUDGET_MS);
    process.stdout.write(`${contextAnswer("claude", event, omContext(plan.pet, result, null).replace(`read it by hand: lares spirit om ${plan.pet}`, `read it by hand: ${by}`))}\n`);
  } else if (plan?.act === "hum") summonedHumDeps("hum-arm").run(plan.argv, plan.words);
} catch { /* An arm that cannot breathe runs on; its hand breathes it. */ }
process.exit(0);
