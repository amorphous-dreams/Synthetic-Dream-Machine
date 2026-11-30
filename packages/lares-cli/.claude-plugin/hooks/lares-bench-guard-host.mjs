/**
 * lares-bench-guard-host — the one adapter beneath the Codex and Copilot bench-guard hooks (`lares-bench-guard-codex-hook.mjs`,
 * `lares-bench-guard-copilot-hook.mjs`; the reality tunnel's `codex.bench-guard-hook` and `copilot.bench-guard-hook` rows).
 *
 * The guard (`tools/bench-guard.mjs`) reads Claude's PreToolUse shape: `{cwd, tool_input:{command}, agent_id}` and refuses only a
 * sub-agent's heavy call. Neither Codex nor Copilot marks a sub-agent in its hook input, so this adapter reads a TASKED SEAT off
 * the house's own marks. The seat mark decides first: the launcher (`tools/launch-codex.mjs`) sets `LARES_SEAT=<pet>#<n>` in the
 * environment an unwalled Codex seat runs in, which the hook inherits from its host, so a marked call carries a synthetic
 * `agent_id` whatever its cwd. Where no mark rides (a Copilot session, a seat the launcher never started), a call whose `cwd`
 * stands under the passwd home's `.lares-scratch/` (a lane's bench and a launched seat's directory) reads as a seat; any other
 * unmarked cwd (the familiar's own checkout) passes, as the main thread does under Claude. The guard's own table decides the
 * rest, and a call the adapter cannot read passes.
 */
import { spawnSync } from "node:child_process";
import { userInfo } from "node:os";
import { join, resolve, sep } from "node:path";
import { guardFor } from "./lares-bench-guard-hook.mjs";

const SHELL_TOOLS = /^(bash|shell|local_shell|exec_command|run_shell_command)$/i;

/** True where `cwd` stands under the lane scratch (the passwd home's, never `$HOME`, since a lead runs under a scratch HOME). */
export function inScratch(cwd, home = userInfo().homedir) {
  if (!cwd) return false;
  const scratch = join(home, ".lares-scratch") + sep;
  return (resolve(cwd) + sep).startsWith(scratch);
}

/** The seat the launcher marked this process with (`LARES_SEAT`, non-empty), or null where none rides. */
export function seatMark(env = process.env) {
  const seat = (env.LARES_SEAT ?? "").trim();
  return seat === "" ? null : seat;
}

/** Claude's PreToolUse shape for one host call, or null where the call runs no shell command. `tool` and `command` come from the host's own fields; `env` carries the seat mark. */
export function claudeShape(host, tool, command, cwd, env = process.env) {
  if (typeof tool !== "string" || !SHELL_TOOLS.test(tool)) return null;
  const text = Array.isArray(command) ? command.join(" ") : command;
  if (typeof text !== "string" || text === "") return null;
  const seat = seatMark(env);
  const tasked = seat !== null || inScratch(cwd);
  return { cwd: cwd || process.cwd(), tool_name: "Bash", tool_input: { command: text }, ...(tasked ? { agent_id: seat ? `${host}-seat:${seat}` : `${host}-seat` } : {}) };
}

/** Runs the guard over a normalized call: `{ refused: false }` or `{ refused: true, reason }`. A guard that never ran passes. */
export function ask(input, project = "") {
  const guard = guardFor(project, input.cwd);
  if (guard === null) return { refused: false };
  // LIVENESS: the guard reads one command and answers at once; the host's own hook timeout bounds a hung one too.
  const r = spawnSync(process.execPath, [guard], { input: JSON.stringify(input), encoding: "utf8", timeout: 8000 });
  if (r.status === 2) return { refused: true, reason: String(r.stderr ?? "").trim() };
  return { refused: false };
}

/** Reads the host's hook JSON on stdin, hands it to `normalize`, and answers through `deny` (which exits). */
export function run(normalize, deny) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => { raw += c; });
  process.stdin.on("end", () => {
    let input = null;
    try { input = normalize(JSON.parse(raw || "{}")); } catch { /* an unreadable call passes */ }
    if (input === null) process.exit(0);
    const verdict = ask(input);
    if (verdict.refused) deny(verdict.reason);
    process.exit(0);
  });
}
