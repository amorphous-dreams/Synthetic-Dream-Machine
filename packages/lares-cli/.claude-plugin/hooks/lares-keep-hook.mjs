#!/usr/bin/env node
/*
 * SessionEnd keeps the house: each Claude Code session's end runs `lares rite keep if-due=true`, the keep that carries the house
 * and this device's sessions into the operator's repo under a keep lei.
 *
 * A SessionEnd hook holds a short budget and a keep commits and pushes, so the hook STARTS the keep and leaves: a detached
 * runner runs the keep on in its own session, then lands the keep's lines as the tiddler `$:/status/lares/keep-last` through
 * the CLI's own `lares put` under the house root (`LAR_ROOT`, else the LARES_HOUSE the shim binds: `lares-house-root.mjs`).
 * The house standing dark, that put rests whole in the one outbox (iris#/outbox) and pours at the next lares call: the hook
 * keeps no drawer of its own under run/. No root named, the keep still starts and its lines go nowhere: the hook writes
 * nothing outside the house. A keep that refuses (no return left on the lei, the vessel down, a tree's push refused) leaves its
 * reading there, and the next wake names the lei's count. `if-due=true` keeps nothing where neither the house nor the sessions
 * moved, and where the house config names no keep workspace. A fault exits 0: a session's end never stops for the house.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";

let reason = "";
try { reason = String(JSON.parse(readFileSync(0, "utf8")).reason ?? ""); } catch { /* An empty input changes nothing here. */ }

const laresBin = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "bin", "lares.mjs");
const root = hookHouseRoot(process.env, surfaceText(process.env));

// THE RUNNER: the keep to its end, then its lines through the CLI's put (the outbox holds them while the house stands dark).
const RUNNER = `
const { spawnSync } = require("node:child_process");
const [bin, reason, root] = process.argv.slice(1);
const keep = spawnSync(process.execPath, [bin, "rite", "keep", "if-due=true", "json=false"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
if (root) {
  const words = "keep hook: session end" + (reason ? " (" + reason + ")" : "") + "; lares rite keep if-due=true\\n" + (keep.stdout || "") + (keep.stderr || "") + (keep.error ? "keep hook: the keep could not start: " + keep.error.message + "\\n" : "");
  spawnSync(process.execPath, [bin, "put", "title=$:/status/lares/keep-last", "file=-", "recipe=default"], { input: words, stdio: ["pipe", "ignore", "ignore"], env: { ...process.env, LARES_HOUSE: root } });
}
`;

try {
  // No CLI standing, nothing keeps and nothing can carry the words: `lares rite keep` keeps by hand.
  if (existsSync(laresBin)) spawn(process.execPath, ["-e", RUNNER, laresBin, reason, root ?? ""], { detached: true, stdio: "ignore" }).unref();
} catch { /* No keep: `lares rite keep` keeps by hand, and the wake names what the lei holds. */ }
process.exit(0);
