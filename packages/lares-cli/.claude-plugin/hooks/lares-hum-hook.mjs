#!/usr/bin/env node
/*
 * SessionEnd hums: the breath's closing. Where a familiar wears this session (its counter names the pet, or the seated default
 * stands), inside the house, the hook STARTS `lares spirit hum <pet>` and leaves: a SessionEnd hook holds a short budget and a
 * hum folds a lane, so the hum runs on in its own session and its lines land in the house root's log
 * (`<root>/run/hooks/hum-hook.log`, the last run alone; no root named, they go nowhere: `lares-house-root.mjs`). Whatever om opened, this hum closes or names why it held:
 * the hum folds the pet's talk, the over-budget slots' settled lines, and refuses by name where it cannot tell gem from trace.
 *
 * A SUMMONED BODY (`--summoned` as the first argument, never a pet name, the seat a checkout's repo item names: `claude.hum-exit`) hums its own stream
 * instead (`lares-hum-core.mjs`): where its stream holds no `returned`, the hook lands the return through the body's own CLI hand,
 * detached. An arm (SubagentStop, `claude.hum-arm`) hums by this same road, its wake read off the record its start laid
 * (lar:///iris.arm.wakes), its report the return's words. The plugin's and the home's seats (no argument, or the familiar's pet) keep the familiar's road alone, so a familiar
 * session in a checkout hums once.
 * Any fault exits 0: a session's end never stops for the house (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { armWakePath, burnArmWake, endSession, hookInput, houseSession, liveArmWake, petOf, readState, sessionCounter, sessionPet, spiritArgv, summonedEnv } from "./lares-spirit-core.mjs";
import { summonedHumDeps } from "./lares-hum-run.mjs";
import { humSummoned } from "./lares-hum-core.mjs";
import { familiarMark } from "./lares-hear-core.mjs";
import { dropLate } from "./lares-iris-holds.mjs";
import { eventOf } from "./lares-host-core.mjs";
import { hookRunPath } from "./lares-house-root.mjs";

let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input hums nothing. */ }
const input = hookInput(raw);
dropLate(input);
if (process.argv[2] === "--summoned") {
  // The event: the host's own name (Claude, Codex), else the argv's after `--summoned` (Copilot hands none: `sessionEnd`).
  // AN ARM HUMS HERE TOO (`claude.hum-arm`, SubagentStop): its wake reads off the record its start laid, which burns once it hums.
  const event = eventOf(input, process.argv[3] ?? "SessionEnd") ?? "SessionEnd";
  try { humSummoned(input, summonedEnv(input, process.env, liveArmWake()), event, summonedHumDeps(event === "SubagentStop" ? "hum-arm" : "hum-exit")); } catch { /* the stream reads as it stands */ }
  if (event === "SubagentStop") burnArmWake(armWakePath(input.agent_id));
  process.exit(0);
}
try {
  const counter = sessionCounter(input);
  const state = readState(counter);
  const pet = sessionPet(state, petOf(process.argv));
  // The session's end takes its own counter, keyed on its id.
  if (houseSession(input, import.meta.url)) endSession(counter);
  if (pet !== null && houseSession(input, import.meta.url)) {
    const laresBin = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "bin", "lares.mjs");
    const logPath = hookRunPath(process.env, "hooks", "hum-hook.log");
    if (logPath !== null) mkdirSync(dirname(logPath), { recursive: true });
    const log = logPath === null ? "ignore" : openSync(logPath, "w");
    const say = (line) => { if (log !== "ignore") writeSync(log, line); };
    try {
      if (!existsSync(laresBin)) say(`hum hook: ${laresBin} stands absent; nothing hummed\n`);
      else {
        const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
        const argv = spiritArgv("hum", pet, ...instance).filter((a) => a !== "json=true");
        say(`hum hook: session end; lares ${argv.join(" ")}\n`);
        spawn(process.execPath, [laresBin, ...argv], { detached: true, stdio: ["ignore", log, log] }).unref();
        // ITS STREAM RESTS TOO (spirit-streams-hold-parity): this script again under the mark its title names, on the road a summoned
        // body's exit takes, detached past this short budget. That road reads the stream first, so one already hummed hums nothing twice.
        const mark = familiarMark(input.session_title) ?? familiarMark(state.title);
        if (mark !== null && mark.startsWith(`${pet}@`)) {
          const rests = spawn(process.execPath, [fileURLToPath(import.meta.url), "--summoned"], { detached: true, stdio: ["pipe", log, log], env: { ...process.env, LARES_SUMMONED: mark } });
          await new Promise((done) => { rests.on("error", done); rests.stdin.on("error", done); rests.stdin.end(raw, done); });
          rests.unref();
        }
      }
    } finally { if (log !== "ignore") closeSync(log); }
  }
} catch { /* No log, no hum: `lares spirit hum <pet>` hums by hand, and the next wake reads the record as it stands. */ }
process.exit(0);
