#!/usr/bin/env node
/*
 * SessionEnd keeps the house: each Claude Code session's end runs `lares rite keep if-due=true`, the keep that carries the house
 * and this device's sessions into the operator's repo under a keep lei.
 *
 * A SessionEnd hook holds a short budget and a keep commits and pushes, so the hook STARTS the keep and leaves: the
 * keep runs on in its own session, and its lines land in the house root's log (`<root>/run/hooks/keep-hook.log`, the
 * last run alone; the root `LAR_ROOT`, else the LARES_HOUSE the shim binds: `lares-house-root.mjs`). No root named, the keep
 * still starts and its lines go nowhere: the hook writes nothing outside the house. A keep that refuses (no return left on the lei, the vessel down, a tree's push refused) writes its reading
 * there, and the next wake names the lei's count. `if-due=true` keeps nothing where neither the house nor the sessions moved,
 * and where the house config names no keep workspace. A fault names its cause and exits 0: a session's end never stops for
 * the house.
 */
import { spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hookRunPath } from "./lares-house-root.mjs";

let reason = "";
try { reason = String(JSON.parse(readFileSync(0, "utf8")).reason ?? ""); } catch { /* An empty input changes nothing here. */ }

const laresBin = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "bin", "lares.mjs");
const logPath = hookRunPath(process.env, "hooks", "keep-hook.log");

try {
  if (logPath !== null) mkdirSync(dirname(logPath), { recursive: true });
  const log = logPath === null ? "ignore" : openSync(logPath, "w");
  const say = (line) => { if (log !== "ignore") writeSync(log, line); };
  try {
    if (!existsSync(laresBin)) say(`keep hook: ${laresBin} stands absent; nothing kept\n`);
    else {
      say(`keep hook: session end${reason ? ` (${reason})` : ""}; lares rite keep if-due=true\n`);
      // Its own session, its output on the log: the keep outlives this hook and the terminal that closes behind it.
      spawn(process.execPath, [laresBin, "rite", "keep", "if-due=true", "json=false"], { detached: true, stdio: ["ignore", log, log] }).unref();
    }
  } finally { if (log !== "ignore") closeSync(log); }
} catch { /* No log, no keep: `lares rite keep` keeps by hand, and the wake names what the lei holds. */ }
process.exit(0);
