/**
 * forge-compose-binds — the forge service in `docker-compose.surface.yml` keeps its two chatter binds: the operator's
 * `~/.claude` and `~/.codex` ride into `/home/forge/`, so the forge's agents read and write the same session homes the keep mirrors.
 * The compose text reads as plain lines (no YAML parser): the forge service's block, then each bind's source and target.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const compose = readFileSync(join(import.meta.dirname, "..", "..", "..", "docker-compose.surface.yml"), "utf8");

/** The lines of one top-level service under `services:`, up to the next service at the same indent. */
function serviceBlock(text: string, name: string): string {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => l === `  ${name}:`);
  if (at < 0) return "";
  let end = lines.length;
  for (let k = at + 1; k < lines.length; k++) if (/^ {0,2}\S/.test(lines[k]!) && !lines[k]!.startsWith("   ")) { end = k; break; }
  return lines.slice(at, end).join("\n");
}

describe("the forge service's chatter binds", () => {
  const forge = serviceBlock(compose, "forge-node");
  test("FC1 the forge service stands in the compose file", () => { expect(forge).toContain("Dockerfile.forge"); });
  for (const home of [".claude", ".codex"]) {
    test(`FC2 the forge binds \${HOME}/${home} to /home/forge/${home}, writable`, () => {
      const m = new RegExp(`- type: bind\\n\\s+source: \\$\\{HOME\\}/\\${home}\\n\\s+target: /home/forge/\\${home}\\n(\\s+read_only: true\\n)?`).exec(forge);
      expect(m, `the forge service names the ${home} bind`).not.toBeNull();
      expect(m![1], `${home} stays writable`).toBeUndefined();
    });
  }
});
