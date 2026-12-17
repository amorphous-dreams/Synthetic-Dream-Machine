/**
 * home-docker-rules — `lares home tend` seats the house's docker law in every body it tends: Claude's `permissions.allow` and
 * `permissions.deny` (Bash rule syntax) and Codex's execpolicy rules file, both rendered from the one list in
 * src/reality-tunnel/docker-law.ts. Every red plants against a scratch clone and a scratch HOME; nothing here reads or writes a real
 * home, and no docker runs.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Ledger, read, tend } from "../src/reality-tunnel/engine.js";
import { CARRIER, declared, homeItems } from "../src/reality-tunnel/catalog.js";
import { claudeDockerRules, dockerLaw, expand } from "../src/reality-tunnel/docker-law.js";

const REPO = join(import.meta.dirname, "..", "..", "..");
const MCP = { command: "/usr/bin/python3", args: ["/clone/lares_mcp.py"], env: { PYTHONPATH: "/clone/mp" } };
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "docker-rules-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function clone(): string {
  const root = mkdtempSync(join(dir, "clone-"));
  for (const rel of [CARRIER, declared(REPO).seed]) {
    mkdirSync(join(root, dirname(rel)), { recursive: true });
    writeFileSync(join(root, rel), readFileSync(join(REPO, rel), "utf8"));
  }
  for (const s of declared(REPO).home) {
    const script = s["script"] ?? s["target"] ?? s["tool"];
    if (typeof script === "string") { mkdirSync(join(root, dirname(script)), { recursive: true }); writeFileSync(join(root, script), "#\n"); }
  }
  execFileSync("git", ["init", "-q", root]);
  return root;
}
const scratchHome = (): string => {
  const native = mkdtempSync(join(dir, "home-"));
  for (const d of [".claude", ".codex", ".copilot", ".local/bin"]) mkdirSync(join(native, d), { recursive: true });
  return native;
};
const ledger = (): Ledger => new Ledger(mkdtempSync(join(dir, "ledger-")));

describe("the docker law rides home tend into every body", () => {
  it("Claude's settings carry the house's docker allow and deny, Codex a rules file, and a second tend reads already set", async () => {
    const root = clone();
    const native = scratchHome();
    const items = () => homeItems({ repo: root, homes: { native, windows: null }, mcp: MCP, claudeCli: false });
    const l = ledger();
    await tend(items(), l);

    const perms = JSON.parse(readFileSync(join(native, ".claude/settings.json"), "utf8")).permissions as { allow: string[]; deny: string[] };
    for (const r of ["Bash(docker ps:*)", "Bash(docker logs:*)", "Bash(docker inspect:*)", "Bash(docker stats:*)", "Bash(docker builder prune:*)", "Bash(docker image prune:*)"]) expect(perms.allow).toContain(r);
    // the house project's tending rides its project name and compose file, never a bare wildcard
    for (const r of ["Bash(docker compose -p lares-surface restart:*)", "Bash(docker compose -f docker-compose.surface.yml up:*)", `Bash(docker compose --env-file ${native}/.lares/lares-surface.env -f ${realpathSync(root)}/docker-compose.surface.yml build:*)`, "Bash(docker restart lares-surface-lares-1:*)", "Bash(docker stop lares-surface-forge-node-1:*)"]) expect(perms.allow).toContain(r);
    expect(perms.allow).not.toContain("Bash(docker:*)");
    expect(perms.allow.filter((r) => /^Bash\(docker compose (?!-p lares-surface|-f|--env-file)/.test(r))).toEqual([]);
    for (const r of ["Bash(docker system prune:*)", "Bash(docker volume prune:*)", "Bash(docker volume rm:*)", "Bash(docker image prune -a:*)", "Bash(docker image prune --all:*)", "Bash(docker compose -p lares-surface down -v:*)"]) expect(perms.deny).toContain(r);
    for (const r of ["Bash(docker compose -p lares-surface down:*)", "Bash(docker compose -p lares-surface stop:*)", "Bash(docker stop lares-surface-lares-1:*)", "Bash(docker rm -f lares-surface-pulama-1:*)"]) { expect(perms.allow).toContain(r); expect(perms.deny).not.toContain(r); };
    // the prior entries stand beside it
    expect(perms.allow).toContain("Bash(lares:*)");

    const rules = readFileSync(join(native, ".codex/rules/lares-docker.rules"), "utf8");
    expect(rules).toContain('decision = "allow"');
    expect(rules).toContain('decision = "forbidden"');
    expect(rules).toContain('"lares-surface"');
    expect(rules).toContain('"docker-compose.surface.yml"');
    expect(rules).toContain('"prune"');
    expect(rules).toContain("lares-surface-lares-1");

    expect((await tend(items(), l)).wrote).toEqual([]);
    const entries = read(items(), l).filter((r) => /docker/.test(r.id));
    expect(entries.map((r) => r.id).sort()).toEqual(["claude.docker-allow", "claude.docker-deny", "codex.docker-rules"]);
    expect(entries.every((r) => r.state === "aligned")).toBe(true);
  });

  it("an operator's own rules and a foreign Codex file stand: other allow members stay, a rules file the house never wrote refuses", async () => {
    const root = clone();
    const native = scratchHome();
    writeFileSync(join(native, ".claude/settings.json"), JSON.stringify({ permissions: { allow: ["Bash(ls:*)"] } }));
    mkdirSync(join(native, ".codex/rules"), { recursive: true });
    writeFileSync(join(native, ".codex/rules/lares-docker.rules"), "# mine\n");
    const items = homeItems({ repo: root, homes: { native, windows: null }, mcp: MCP, claudeCli: false });
    await tend(items, ledger());
    expect(JSON.parse(readFileSync(join(native, ".claude/settings.json"), "utf8")).permissions.allow[0]).toBe("Bash(ls:*)");
    expect(readFileSync(join(native, ".codex/rules/lares-docker.rules"), "utf8")).toBe("# mine\n");
  });
});

const WHERE = { home: "/h", clone: "/clone" };
/** Claude's rule match: `Bash(<prefix>:*)` reads a word-bounded prefix; deny reads before allow. */
function claudeVerdict(cmd: string): "allow" | "deny" | "none" {
  const { allow, deny } = claudeDockerRules(WHERE);
  const hit = (rules: string[]): boolean => rules.some((r) => { const p = r.slice("Bash(".length, -3); return cmd === p || cmd.startsWith(`${p} `); });
  return hit(deny) ? "deny" : hit(allow) ? "allow" : "none";
}
/** Codex's rule match: an argv prefix whose words each fit; the strictest verdict wins. */
function codexVerdict(cmd: string): "allow" | "deny" | "none" {
  const argv = cmd.split(" ");
  const hits = dockerLaw(WHERE).filter((r) => r.argv.length <= argv.length && r.argv.every((t, i) => (typeof t === "string" ? t === argv[i] : t.includes(argv[i]!))));
  return hits.some((r) => r.decision === "forbidden") ? "deny" : hits.length > 0 ? "allow" : "none";
}

describe("the argv the shim and the tools build meets the law, in both bodies", () => {
  const E = "--env-file /h/.lares/lares-surface.env -f /clone/docker-compose.surface.yml";
  const N = "--env-file /dev/null -f /clone/docker-compose.surface.yml";
  type V = "allow" | "deny" | "none";
  // One table: both bodies must give the same decision (parity).
  const cases: Array<[string, V]> = [
    [`docker compose ${E} up -d --wait lares forge-node`, "allow"],
    [`docker compose ${E} --profile pulama up -d --no-recreate pulama`, "allow"],
    [`docker compose ${E} ps -q --status running lares`, "allow"],
    [`docker compose ${N} restart lares`, "allow"],
    [`docker compose ${N} up -d --force-recreate forge-node`, "allow"],
    [`docker compose ${N} build lares`, "allow"],
    [`docker compose -f docker-compose.surface.yml config --hash lares,forge-node`, "allow"],
    [`docker compose -p lares-surface logs lares`, "allow"],
    // the vessel's custody: the familiar holds full house affordances (operator, 2026-12-17)
    [`docker compose ${E} down`, "allow"],
    [`docker compose ${N} stop lares`, "allow"],
    [`docker compose ${N} stop forge-node`, "allow"],
    [`docker compose ${E} --profile pulama rm -f pulama`, "allow"],
    [`docker compose -p lares-surface kill herm`, "allow"],
    [`docker compose ${E} stop`, "allow"],
    [`docker stop lares-surface-lares-1`, "allow"],
    [`docker stop -t 10 lares-surface-pulama-1`, "allow"],
    [`docker kill -s KILL lares-surface-lares-1`, "allow"],
    [`docker rm -f lares-surface-lares-1`, "allow"],
    [`docker rm -f -v lares-surface-pulama-b-1`, "allow"],
    [`docker rm -fv lares-surface-lares-1`, "allow"],
    // a compose down that takes the volumes takes the device key
    [`docker compose -p lares-surface down -v`, "deny"],
    [`docker compose ${E} down --volumes`, "deny"],
    // the device key
    [`docker volume rm lares-surface_lares-pulama-device`, "deny"],
    [`docker volume prune -f`, "deny"],
    [`docker system prune --volumes`, "deny"],
    [`docker system prune`, "deny"],
    // the rollback image
    [`docker image prune -a`, "deny"],
    [`docker image prune --all -f`, "deny"],
    [`docker image prune -af`, "deny"],
    // loosened: cache prunes and stateless containers
    [`docker builder prune`, "allow"],
    [`docker builder prune -af`, "allow"],
    [`docker image prune`, "allow"],
    [`docker image prune -f`, "allow"],
    [`docker stop lares-surface-forge-node-1`, "allow"],
    [`docker stop -t 10 lares-surface-herm-1`, "allow"],
    [`docker rm -f lares-surface-forge-node-1`, "allow"],
    [`docker rm lares-surface-zone-owner-1`, "allow"],
    [`docker restart lares-surface-lares-1`, "allow"],
    [`docker restart lares-surface-forge-node-1`, "allow"],
    [`docker stop lares-surface-forge-1`, "none"],
    [`docker ps -a`, "allow"],
    [`docker logs --tail 50 lares-surface-lares-1`, "allow"],
    [`docker inspect lares-surface-lares-1`, "allow"],
    [`docker stats --no-stream`, "allow"],
    // a gap a prefix leaves stands unruled in both bodies
    [`docker exec lares-surface-lares-1 ls`, "none"],
  ];
  for (const [cmd, want] of cases) {
    it(`${want}: ${cmd}`, () => {
      expect(claudeVerdict(cmd)).toBe(want);
      expect(codexVerdict(cmd)).toBe(want);
    });
  }
});

it("the law expands to the same prefixes in both bodies", () => {
  const prefixes = (d: "allow" | "forbidden"): string[] => dockerLaw(WHERE).filter((r) => r.decision === d).flatMap((r) => expand(r.argv).map((p) => p.join(" "))).sort();
  const claude = claudeDockerRules(WHERE);
  expect(claude.allow.map((r) => r.slice(5, -3)).sort()).toEqual(prefixes("allow"));
  expect(claude.deny.map((r) => r.slice(5, -3)).sort()).toEqual(prefixes("forbidden"));
});
