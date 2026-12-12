#!/usr/bin/env node
/*
 * SessionEnd hums: the breath's closing. Where a familiar wears this session (its counter names the pet, or the seated default
 * stands), inside the house, the hook STARTS `lares spirit hum <pet>` and leaves: a SessionEnd hook holds a short budget and a
 * hum folds a lane, so the hum runs on in its own session and its lines land in the state home's log
 * (`$XDG_STATE_HOME/lares/hum-hook.log`, the last run alone). Whatever om opened, this hum closes or names why it held:
 * the hum folds the pet's talk, the over-budget slots' settled lines, and refuses by name where it cannot tell gem from trace.
 * Any fault exits 0: a session's end never stops for the house (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hookInput, houseSession, petOf, readState, sessionCounter, sessionPet, spiritArgv } from "./lares-spirit-core.mjs";

let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input hums nothing. */ }
const input = hookInput(raw);
try {
  const pet = sessionPet(readState(sessionCounter(input)), petOf(process.argv));
  if (pet !== null && houseSession(input, import.meta.url)) {
    const laresBin = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "bin", "lares.mjs");
    const stateHome = process.env.XDG_STATE_HOME?.trim() || join(process.env.HOME?.trim() || homedir(), ".local", "state");
    const logPath = join(stateHome, "lares", "hum-hook.log");
    mkdirSync(dirname(logPath), { recursive: true });
    const log = openSync(logPath, "w");
    try {
      if (!existsSync(laresBin)) writeSync(log, `hum hook: ${laresBin} stands absent; nothing hummed\n`);
      else {
        const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
        const argv = spiritArgv("hum", pet, ...instance).filter((a) => a !== "json=true");
        writeSync(log, `hum hook: session end; lares ${argv.join(" ")}\n`);
        spawn(process.execPath, [laresBin, ...argv], { detached: true, stdio: ["ignore", log, log] }).unref();
      }
    } finally { closeSync(log); }
  }
} catch { /* No log, no hum: `lares spirit hum <pet>` hums by hand, and the next wake reads the record as it stands. */ }
process.exit(0);
