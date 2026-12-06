/**
 * home-docker-rules — `lares home tend` seats the house's docker law in every body it tends: Claude's `permissions.allow` and
 * `permissions.deny` (Bash rule syntax) and Codex's execpolicy rules file, both rendered from the one list in
 * src/reality-tunnel/docker-law.ts. Every red plants against a scratch clone and a scratch HOME; nothing here reads or writes a real
 * home, and no docker runs.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Ledger, read, tend } from "../src/reality-tunnel/engine.js";
import { CARRIER, declared, homeItems } from "../src/reality-tunnel/catalog.js";
import { headPointer } from "../src/reality-tunnel/kinds.js";
import { claudeDockerRules, codexDockerRuleSet } from "../src/reality-tunnel/docker-law.js";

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
    // reads
    for (const r of ["Bash(docker ps:*)", "Bash(docker logs:*)", "Bash(docker inspect:*)", "Bash(docker stats:*)"]) expect(perms.allow).toContain(r);
    // the house project's tending, scoped by project name and by compose file, never a bare wildcard
    for (const r of [
      "Bash(docker compose -p lares-surface ps*)", "Bash(docker compose -p lares-surface up*)", "Bash(docker compose -p lares-surface restart*)",
      "Bash(docker compose *docker-compose.surface.yml restart*)", "Bash(docker compose *docker-compose.surface.yml up*)", "Bash(docker compose *docker-compose.surface.yml build*)",
      "Bash(docker restart lares-surface-*)",
    ]) expect(perms.allow).toContain(r);
    expect(perms.allow).not.toContain("Bash(docker:*)");
    expect(perms.allow.filter((r) => /^Bash\(docker /.test(r) && /^Bash\(docker compose \*/.test(r) && !r.includes("docker-compose.surface.yml"))).toEqual([]);
    // what destroys house state, and the stop that locks the rite
    for (const r of [
      "Bash(docker system prune:*)", "Bash(docker volume prune:*)", "Bash(docker volume rm:*)", "Bash(docker image prune:*)",
      "Bash(docker compose -p lares-surface *down*)", "Bash(docker compose *docker-compose.surface.yml *down*)",
      "Bash(docker stop lares-surface-*)", "Bash(docker rm *lares-surface-*)",
    ]) expect(perms.deny).toContain(r);
    // the prior rows stand beside it
    expect(perms.allow).toContain("Bash(lares:*)");

    const rules = readFileSync(join(native, ".codex/rules/lares-docker.rules"), "utf8");
    expect(rules).toContain('decision = "allow"');
    expect(rules).toContain('decision = "forbidden"');
    expect(rules).toContain('"lares-surface"');
    expect(rules).toContain('"docker-compose.surface.yml"');
    expect(rules).toContain('"prune"');

    expect((await tend(items(), l)).wrote).toEqual([]);
    const rows = read(items(), l).filter((r) => /docker/.test(r.id));
    expect(rows.map((r) => r.id).sort()).toEqual(["claude.docker-allow", "claude.docker-deny", "codex.docker-rules"]);
    expect(rows.every((r) => r.state === "aligned")).toBe(true);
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

describe("the memory pointer reads with or without its quote mark", () => {
  const LINE = "> **Memory lives in the Lararium.** Each face's daemon wiki holds a memory stage (`lar:///ha.ka.ba/memory/…`): read it.";
  it("a file whose first line carries the pointer minus its `> ` stands byte for byte, never doubled", () => {
    const bare = LINE.slice(2);
    const file = `${bare}\n\n- one\n`;
    expect(headPointer(LINE)(file)).toBe(file);
  });
  it("an older pointer line (old stage root) lifts for the new one, with or without its `> `", () => {
    const old = "**Memory lives in the Lararium.** Each face's daemon wiki holds a memory stage (`lar:///ha.ka.ba/kahua/memory/…`): read it.";
    expect(headPointer(LINE)(`${old}\n\n- one\n`)).toBe(`${LINE}\n\n- one\n`);
    expect(headPointer(LINE)(`> ${old}\n\n- one\n`)).toBe(`${LINE}\n\n- one\n`);
  });
  it("the carrier's pointer names the memory root lar:///ha.ka.ba/memory/, never the kahua title path", () => {
    const line = String(declared(REPO).home.find((s) => s.id === "claude.memory-pointer")!["line"]);
    expect(line).toContain("`lar:///ha.ka.ba/memory/…`");
    expect(line).not.toContain("kahua/memory");
  });
});


/** Claude's rule match: `prefix:*` reads a word-bounded prefix, any other `*` a glob over the whole command; deny reads before allow. */
function claudeVerdict(cmd: string): "allow" | "deny" | "none" {
  const { allow, deny } = claudeDockerRules();
  const hit = (rules: string[]): boolean => rules.some((r) => {
    const body = r.slice("Bash(".length, -1);
    if (body.endsWith(":*")) { const p = body.slice(0, -2); return cmd === p || cmd.startsWith(`${p} `); }
    return new RegExp(`^${body.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`).test(cmd);
  });
  return hit(deny) ? "deny" : hit(allow) ? "allow" : "none";
}
/** Codex's rule match: an argv prefix whose tokens each name one word or a list; the strictest verdict wins. */
function codexVerdict(cmd: string): "allow" | "deny" | "none" {
  const argv = cmd.split(" ");
  const rules = codexDockerRuleSet({ home: "/h", clone: "/clone" }).filter((r) =>
    r.pattern.length <= argv.length && r.pattern.every((t, i) => (typeof t === "string" ? t === argv[i] : t.includes(argv[i]!))));
  return rules.some((r) => r.decision === "forbidden") ? "deny" : rules.length > 0 ? "allow" : "none";
}

describe("the argv the shim and the tools build meets the law, in both bodies", () => {
  const E = "--env-file /h/.lares/lares-surface.env -f /clone/docker-compose.surface.yml";
  const N = "--env-file /dev/null -f /clone/docker-compose.surface.yml";
  const cases: Array<[string, "allow" | "deny" | "none"]> = [
    [`docker compose ${E} up -d --wait lares forge`, "allow"],
    [`docker compose ${E} --profile pulama up -d --no-recreate pulama`, "allow"],
    [`docker compose ${E} ps -q --status running lares`, "allow"],
    [`docker compose ${N} restart lares`, "allow"],
    [`docker compose ${N} build lares`, "allow"],
    [`docker compose -f docker-compose.surface.yml config --hash lares,forge`, "allow"],
    [`docker compose -p lares-surface logs lares`, "allow"],
    [`docker compose ${E} down`, "deny"],
    [`docker compose ${N} stop lares`, "deny"],
    [`docker compose ${E} --profile pulama rm -f pulama`, "deny"],
    [`docker compose -p lares-surface down -v`, "deny"],
    [`docker restart lares-surface-lares-1`, "allow"],
    [`docker rm lares-surface-lares-1`, "deny"],
    [`docker rm -f lares-surface-lares-1`, "deny"],
    [`docker rm --force lares-surface-forge-1`, "deny"],
    [`docker rm -f -v lares-surface-pulama-1`, "deny"],
    [`docker rm -fv lares-surface-lares-1`, "deny"],
    [`docker stop lares-surface-lares-1`, "deny"],
    [`docker stop -t 10 lares-surface-pulama-1`, "deny"],
    [`docker kill -s KILL lares-surface-lares-1`, "deny"],
    [`docker system prune -af`, "deny"],
    [`docker volume rm lares-surface_data`, "deny"],
    [`docker image prune -f`, "deny"],
    [`docker ps -a`, "allow"],
    [`docker logs --tail 50 lares-surface-lares-1`, "allow"],
    [`docker inspect lares-surface-lares-1`, "allow"],
    [`docker stats --no-stream`, "allow"],
  ];
  for (const [cmd, want] of cases) {
    it(`${want}: ${cmd}`, () => {
      expect(claudeVerdict(cmd)).toBe(want);
      expect(codexVerdict(cmd)).toBe(want);
    });
  }
});
