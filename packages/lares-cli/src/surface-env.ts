/**
 * surface-env — the operator's container surface as the host reads it: the env file the shim and the bridge both read, the
 * value one name carries there, and the image's own marker.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The vessel image's own marker: set in the Dockerfile alone (the forge image never carries it), so a vessel never forwards to itself and only the vessel opens a stopped founding's key. */
export const VESSEL_IMAGE_ENV = "LARES_VESSEL_IMAGE";

/** The operator's container env file, or null while HOME names no home. */
export function surfaceEnvPath(env: Readonly<Record<string, string | undefined>>): string | null {
  const home = env["HOME"]?.trim();
  return home ? join(home, ".lares", "lares-surface.env") : null;
}

/** The value one name carries: the environment first, else the env file's last plain KEY=VALUE line (as the shim reads). */
export function envValue(name: string, env: Readonly<Record<string, string | undefined>>, envFileText: string | null): string {
  const set = env[name]?.trim();
  if (set) return set;
  let last = "";
  for (const line of (envFileText ?? "").split("\n")) {
    const m = new RegExp(`^\\s*${name}=(.*)$`).exec(line);
    if (m) last = m[1]!.trim();
  }
  return last;
}

/** The compose project a compose file names (`name:` at its top level), or null where it names none. */
export function composeProject(text: string): string | null {
  const m = /^name:\s*["']?([A-Za-z0-9_.-]+)["']?\s*$/m.exec(text);
  return m ? m[1]! : null;
}

/**
 * THE HOUSE THIS HOME NAMES: the compose project as docker compose and the shim read it, `COMPOSE_PROJECT_NAME` in the environment first,
 * then the home's own env file, then the compose file's `name:`. A scratch home names its own project there, so its lines
 * never reach the operator's house. Null where none answers.
 */
export function houseProject(composeFile: string, env: NodeJS.ProcessEnv): string | null {
  const read = (path: string | null): string | null => { try { return path === null ? null : readFileSync(path, "utf8"); } catch { return null; } };
  return envValue("COMPOSE_PROJECT_NAME", env, read(surfaceEnvPath(env))) || composeProject(read(composeFile) ?? "");
}
