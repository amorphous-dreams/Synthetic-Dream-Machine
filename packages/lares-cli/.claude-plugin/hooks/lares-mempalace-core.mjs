/*
 * The guest MemPalace's live acquisition: one Claude hook event, handed to upstream's own `mempalace hook run`
 * (lar:///ha.ka.ba/lararium/api/mempalace-integration). The wrapper adds two quiet exits and nothing else:
 *   - `~/.mempalace/config.json` stands absent: the operator has raised no guest, so the hook stays silent;
 *   - the hook lever stands (`<root>/run/hooks.paused`, under LAR_ROOT or the shim's LARES_HOUSE): a rite holds the guest.
 * Otherwise stdin, stdout and stderr pass through to upstream, whose own config says what gets saved and how quietly.
 * Every variable that would aim upstream away from `~/.mempalace` or the local model leaves the child's environment, so a
 * session started inside such an environment still files here:
 *   - config and palace: MEMPALACE_CONFIG_DIR, MEMPALACE_PALACE_PATH, MEMPALACE_PALACE, MEMPAL_PALACE_PATH;
 *   - embedding: MEMPALACE_EMBEDDING_API_URL and MEMPALACE_EMBEDDING_API_MODEL (an HTTP endpoint and its model),
 *     MEMPALACE_EMBEDDING_MODEL (chooses that endpoint over the local model);
 *   - mining: MEMPAL_DIR (adds a project folder to every mine);
 *   - storage: MEMPALACE_BACKEND, MEMPALACE_BACKEND_EXPLICIT (a server store), MEMPALACE_QDRANT_URL, MEMPALACE_MILVUS_URI,
 *     MEMPALACE_PGVECTOR_DSN, MEMPALACE_PGVECTOR_DSN_FILE (where that server stands);
 *   - daemon: MEMPALACE_DAEMON_STATE_ROOT (queued hook work rests outside `~/.mempalace`).
 * A child that fails answers 1, never 2: a Claude Stop hook reads 2 as a block on the turn.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { hookHouseRoot, surfaceText } from "./lares-house-root.mjs";

export const PALACE_ENV = ["MEMPALACE_CONFIG_DIR", "MEMPALACE_PALACE_PATH", "MEMPALACE_PALACE", "MEMPAL_PALACE_PATH"];
export const AIM_ENV = [
  "MEMPALACE_EMBEDDING_API_URL", "MEMPALACE_EMBEDDING_API_MODEL", "MEMPALACE_EMBEDDING_MODEL", "MEMPAL_DIR",
  "MEMPALACE_BACKEND", "MEMPALACE_BACKEND_EXPLICIT", "MEMPALACE_QDRANT_URL", "MEMPALACE_MILVUS_URI",
  "MEMPALACE_PGVECTOR_DSN", "MEMPALACE_PGVECTOR_DSN_FILE", "MEMPALACE_DAEMON_STATE_ROOT",
];

/** `~/.local/bin/mempalace` where it stands, else the one on PATH (the resolver `resolveMempalaceExe` reads the same way). */
const exeOf = (home) => {
  const name = process.platform === "win32" ? "mempalace.exe" : "mempalace";
  const local = join(home, ".local", "bin", name);
  return existsSync(local) ? local : name;
};

/** Whether the lever stands under any root this session names. */
const paused = (env) => [String(env.LAR_ROOT ?? "").trim(), hookHouseRoot(env, surfaceText(env))]
  .some((root) => root && isAbsolute(root) && existsSync(join(root, "run", "hooks.paused")));

/** Run upstream's hook for `event` (stop, session-end, precompact) and answer the exit code this hook leaves with. */
export function acquire(event, env = process.env) {
  const home = env.HOME || homedir();
  if (!existsSync(join(home, ".mempalace", "config.json")) || paused(env)) return 0;
  const childEnv = { ...env };
  for (const name of [...PALACE_ENV, ...AIM_ENV]) delete childEnv[name];
  // clockless: H — the harness holds each hook under its own `timeout`, and upstream detaches its long mines.
  const r = spawnSync(exeOf(home), ["hook", "run", "--hook", event, "--harness", "claude-code"], { stdio: "inherit", env: childEnv });
  if (r.error) { process.stderr.write(`mempalace ${event} hook: upstream could not start: ${r.error.message}; cure: lares rite mempalace\n`); return 1; }
  return r.status === 0 ? 0 : 1;
}
