#!/usr/bin/env node
/**
 * floor-held — THE TOOLS' READING OF THE WORK FLOOR (lar:///engine.floor.paces). `lares floor run` hands its command its own key (`LARES_FLOOR_KEY`,
 * `<pid>-<starttime>`, the kernel's identity for the gate process); a heavy tool beneath it reads that key and counts itself
 * inside only where the key names a live ancestor with the same start tick, so a marker a stray child inherits past its gate,
 * or one a caller forges, never admits. The tools enter the floor through `floorRunArgv`, one spelling for every caller.
 *
 * THE TOOL WALL (it stood beside the battery's lock files until the battery burned): a heavy tool calls
 * `enterFloor` first; inside a held run it runs at once, and outside one it re-enters itself through `lares floor run`, so
 * it never churns the disk unpaced. The wall stands against accident and habit, never against a hostile process.
 *
 *   node tools/floor-held.mjs     prints the held run's key and exits 0 inside a `lares floor run`; exits 1 outside
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { houseRoot } from "./cli-release.mjs";

export const FLOOR_KEY_ENV = "LARES_FLOOR_KEY";
const CHECKOUT_BIN = fileURLToPath(new URL("../packages/lares-cli/bin/lares.mjs", import.meta.url));

/** `/proc/<pid>/stat`'s ppid and start tick, read past a comm that may hold spaces and parens; null where none stands. */
function statOf(pid, proc) {
  let raw;
  try { raw = readFileSync(join(proc, String(pid), "stat"), "utf8"); } catch { return null; }
  const rest = raw.slice(raw.lastIndexOf(")") + 2).split(" ");
  const ppid = Number(rest[1]);
  return Number.isInteger(ppid) && rest[19] !== undefined ? { ppid, start: rest[19] } : null;
}

/** The held run this process rides inside (its key), or null: the key the environment names must stand among this
 *  process's ancestors (its parent first, walked to pid 1) with the same start tick. */
export function floorHeld({ env = process.env, pid = process.pid, proc = "/proc" } = {}) {
  const key = env[FLOOR_KEY_ENV]?.trim();
  if (!key) return null;
  const seen = new Set();
  let at = statOf(pid, proc)?.ppid ?? 0;
  while (at > 1 && !seen.has(at)) {
    seen.add(at);
    const s = statOf(at, proc);
    if (!s) return null;
    if (`${at}-${s.start}` === key) return key;
    at = s.ppid;
  }
  return null;
}

/** The main checkout's own bin, read off a linked worktree's `.git` file (`gitdir: <common>/worktrees/<name>`); null where this tree stands alone. */
function mainCheckoutBin(root = fileURLToPath(new URL("..", import.meta.url))) {
  try {
    const m = /^gitdir:\s*(.+?)\s*$/m.exec(readFileSync(join(root, ".git"), "utf8"));
    if (!m) return null;
    return join(dirname(dirname(dirname(m[1]))), "packages/lares-cli/bin/lares.mjs");
  } catch { return null; }
}

/** The house's cut release of `lares` (`$LARES_HOUSE/cli/current`, tools/cli-release.mjs), or null where no host house stands named. */
function releaseBin(env) {
  const house = houseRoot(env);
  return house ? join(house, "cli", "current", "packages/lares-cli/bin/lares.mjs") : null;
}

/** The `lares` a tool enters the floor through: LARES_BIN where named, else the house's cut release, else this checkout's own
 *  bin once it stands built. THE GATE RUNS FROM BYTES NO BUILD REWRITES: a build under the floor clears each dist it rebuilds
 *  (tools/build-cache.mjs), so a second heavy tool entering through that same tree's bin dies at import (exit 1, a dist file
 *  missing) and never reaches the lock it would wait on; a release lands whole beside the others and moves `current` by one
 *  rename. A fresh branch worktree holds no dist, so its bin answers "not built yet" and the floor never opens (the very bench
 *  `provision-worktree.mjs --existing` builds); there the main checkout's built bin stands in. */
export function laresBin(env = process.env, { built = (bin) => existsSync(join(dirname(bin), "../dist/src/bin/lares.js")), main = mainCheckoutBin, release = () => releaseBin(env) } = {}) {
  if (env.LARES_BIN?.trim()) return env.LARES_BIN.trim();
  const cut = release();
  if (cut && built(cut)) return cut;
  if (built(CHECKOUT_BIN)) return CHECKOUT_BIN;
  const other = main();
  return other && built(other) ? other : CHECKOUT_BIN;
}

/** The argv (after node) that asks the floor for a run: `lares floor run holder=… [ref=…] [budget=…] -- <command…>`. */
export function floorRunArgv({ holder, ref = "", budgetGb = 0, command }, bin = laresBin()) {
  return [bin, "floor", "run", `holder=${holder}`, ...(ref ? [`ref=${ref}`] : []), ...(budgetGb ? [`budget=${budgetGb}`] : []), "--", ...command];
}

export const HERE = dirname(fileURLToPath(import.meta.url));

/** Run the heavy tool `tool` (a file beside this one) under the floor: answers true inside a held run, and outside one
 *  re-enters it through `lares floor run holder=<tool's name>`, keeping its cwd, arguments and exit status. */
export function enterFloor(tool, argv = [], { env = process.env, held = () => floorHeld({ env }), run = spawnSync, exit = (code) => process.exit(code) } = {}) {
  if (held()) return true;
  const command = [process.execPath, join(HERE, tool), ...argv];
  const result = run(process.execPath, floorRunArgv({ holder: basename(tool).replace(/\.m?js$/, ""), command }, laresBin(env)), { cwd: process.cwd(), env, stdio: "inherit" });
  if (result.error) console.error(`floor: cannot enter (${result.error.message})`);
  return exit(result.status ?? (result.signal ? 128 : 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const key = floorHeld();
  if (key) console.log(key);
  process.exit(key ? 0 : 1);
}
