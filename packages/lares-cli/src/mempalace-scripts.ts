import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "smol-toml";

/** Read the console scripts the checked-out guest declares. */
export function mempalaceScripts(repo: string): string[] | null {
  try {
    const doc = parse(readFileSync(join(repo, "mempalace", "pyproject.toml"), "utf8"));
    const project = doc["project"] as Record<string, unknown>;
    const scripts = project["scripts"];
    return scripts && typeof scripts === "object" && !Array.isArray(scripts) ? Object.keys(scripts) : null;
  } catch { return null; }
}
