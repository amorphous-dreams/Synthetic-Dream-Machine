/**
 * reality-tunnel/places — where each radius keeps its ledger. The tunnel's own state rests under the ONE house root: `LAR_ROOT`,
 * else on the host the LARES_HOUSE the container shim binds at /lar (the environment, else `~/.lares/lares-surface.env`).
 * Neither named refuses `HouseRootUnnamed`; no home or XDG directory stands in. By fate: the home ledger (the undo records a
 * tend writes) and the load log rest in `run/reality-tunnel/` (the house's transient spool, which no re-founding clears), and
 * the Windows profile's answer, which Windows re-derives on asking, in `cache/reality-tunnel/`. The repo ledger rests in the
 * checkout's own git dir, untracked and per worktree.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { HouseRootUnnamed } from "@lararium/node/door";
import { envValue, surfaceEnvPath } from "../surface-env.js";

/** The house root this host process reads: `LAR_ROOT`, else the shim's LARES_HOUSE; neither absolute refuses `HouseRootUnnamed`. */
export function hostHouseRoot(env: NodeJS.ProcessEnv = process.env): string {
  const lar = env["LAR_ROOT"]?.trim() ?? "";
  if (lar !== "") return lar;
  const file = surfaceEnvPath(env);
  let text: string | null = null;
  try { text = file === null ? null : readFileSync(file, "utf8"); } catch { text = null; }
  const house = envValue("LARES_HOUSE", env, text);
  if (house === "" || !isAbsolute(house)) throw new HouseRootUnnamed();
  return house;
}

/** `<root>/run/reality-tunnel/home` — the home radius's undo records. */
export const homeLedgerDir = (): string => join(hostHouseRoot(), "run", "reality-tunnel", "home");

/** `<root>/run/reality-tunnel/loads.jsonl` — the load log the `InstructionsLoaded` hook appends and verify reads. */
export const loadLogPath = (): string => join(hostHouseRoot(), "run", "reality-tunnel", "loads.jsonl");

/** `<root>/cache/reality-tunnel` — answers the tunnel re-derives on asking (the Windows profile). */
export const tunnelCacheDir = (): string => join(hostHouseRoot(), "cache", "reality-tunnel");

export const repoLedgerDir = (repo: string): string =>
  join(execFileSync("git", ["-C", repo, "rev-parse", "--absolute-git-dir"], { encoding: "utf8" }).trim(), "lares-reality-tunnel");
