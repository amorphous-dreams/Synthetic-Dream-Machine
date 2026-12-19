/*
 * lares-house-root — THE ROOT A HOOK WRITES UNDER. `LAR_ROOT` (the vessel's /lar, a scratch house) leads; else the LARES_HOUSE the
 * container shim binds at /lar, read as the shim reads it (the environment, else the operator's `~/.lares/lares-surface.env`).
 * Neither naming an absolute root reads as the house's HouseRootUnnamed: the hook answers null and writes nothing, and no home or
 * XDG directory stands in. A hook's counters, records and logs rest in that root's `run/` (the transient spool and levers).
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

/** One name's value as the shim reads it: the environment first, else the env file's last plain KEY=VALUE line. */
export function envValue(name, env, text) {
  const set = String(env?.[name] ?? "").trim();
  if (set) return set;
  let last = "";
  for (const line of String(text ?? "").split("\n")) { const m = new RegExp(`^\\s*${name}=(.*)$`).exec(line); if (m) last = m[1].trim(); }
  return last;
}

/** The operator's surface env file, or null. */
export function surfaceText(env) {
  try { return readFileSync(join(env?.HOME || homedir(), ".lares", "lares-surface.env"), "utf8"); } catch { return null; }
}

/** The house root a hook reads: `LAR_ROOT`, else the shim's LARES_HOUSE; null where neither names an absolute root. */
export function hookHouseRoot(env, surface) {
  const lar = String(env?.LAR_ROOT ?? "").trim();
  if (lar !== "" && isAbsolute(lar)) return lar;
  const house = envValue("LARES_HOUSE", env, surface);
  return house !== "" && isAbsolute(house) ? house : null;
}

/** `<root>/run/<...parts>` for this process's env, or null where no house root stands named. A detached hook's `run/hooks/*.log`
 *  holds its last run alone, a debug receipt where no memory reaches (a detached process holds no stream to land in). */
export function hookRunPath(env = process.env, ...parts) {
  const root = hookHouseRoot(env, surfaceText(env));
  return root === null ? null : join(root, "run", ...parts);
}
