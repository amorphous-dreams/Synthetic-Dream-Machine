/**
 * reality tunnel — one door per radius over one declared reality tunnel (lar:///ha.ka.ba/lares/cli/reality-tunnel). Every
 * red plants against a scratch clone or a scratch home; nothing here writes the live tree or a real
 * home.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync, existsSync, lstatSync, statSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { EXIT, Ledger, exitOf, read, tend, undo, type External, type Item, type Entry } from "../src/reality-tunnel/engine.js";
import { windowsProfile } from "../src/reality-tunnel/homes.js";
import { radiusLock } from "../src/reality-tunnel/lock.js";
import { briefLine, cmdTunnelDoor, externalLines, indexReader, itemsFor, liftedLines } from "../src/commands/tunnel-door.js";
import { parseArgs } from "../src/parse-args.js";
import {
  claudeHook, codexHookCommand, codexHookHash, headLine, headPointer, jsonFloor, tomlHookForeign, jsonForeign, jsonIncludes, jsonListForeign, namesSeed, seedless, tomlHook, tomlHookTrust,
} from "../src/reality-tunnel/kinds.js";
import { CARRIER, declared, homeItems, repoItems } from "../src/reality-tunnel/catalog.js";
import { finalHash, judgeLoads, verifyLoads } from "../src/reality-tunnel/verify.js";

const REPO = join(import.meta.dirname, "..", "..", "..");
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "tunnel-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const MCP = { command: "/usr/bin/python3", args: ["/clone/lares_mcp.py"], env: { PYTHONPATH: "/clone/mp" } };

/** A git clone carrying the carrier, the seed and the hook scripts the home items aim at. */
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

const ledger = (): Ledger => new Ledger(mkdtempSync(join(dir, "ledger-")));

describe("the memory guard never lowers", () => {
  it("raises a low value and keeps a higher one", () => {
    const f = jsonFloor("cleanupPeriodDays", 99999);
    expect(JSON.parse(f('{"cleanupPeriodDays": 30}')!).cleanupPeriodDays).toBe(99999);
    expect(f('{"cleanupPeriodDays": 200000}')).toBe('{"cleanupPeriodDays": 200000}');
  });
});

describe("hooks re-aim at the resolved path rather than standing beside a stale one", () => {
  it("Claude: the stale group yields to the resolved one at its place; a foreign group stays", () => {
    const f = claudeHook("Stop", "hook.sh", { type: "command", command: 'bash "/new/hook.sh"', timeout: 30 });
    const o = JSON.parse(f('{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"bash \\"/old/hook.sh\\""}]},{"hooks":[{"type":"command","command":"other"}]}]}}')!);
    expect(o.hooks.Stop).toEqual([{ hooks: [{ type: "command", command: 'bash "/new/hook.sh"', timeout: 30 }] }, { hooks: [{ type: "command", command: "other" }] }]);
  });
  it("Claude: an operator's own hook and a group's matcher stand beside the house's, untouched", () => {
    const f = claudeHook("SessionStart", "wake.mjs", { type: "command", command: "node", args: ["/new/wake.mjs"], timeout: 15 });
    const mine = { type: "command", command: "echo mine" };
    const o = JSON.parse(f(JSON.stringify({ hooks: { SessionStart: [{ matcher: "startup", hooks: [mine, { type: "command", command: "node", args: ["/old/wake.mjs"] }] }] } }))!);
    expect(o.hooks.SessionStart[0]).toEqual({ matcher: "startup", hooks: [mine, { type: "command", command: "node", args: ["/new/wake.mjs"], timeout: 15 }] });
    expect(f(JSON.stringify(o))).toBe(JSON.stringify(o));
  });
  it("Codex: a block that mixes the house's hook with another reads foreign, never stripped", () => {
    const mixed = "[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = \"command\"\ncommand = \"/old/hook.sh\"\ntimeout = 60\n\n[[hooks.Stop.hooks]]\ntype = \"command\"\ncommand = \"mine.sh\"\n";
    expect(tomlHookForeign("Stop", "hook.sh")(mixed)).toMatch(/shares/);
    expect(tomlHookForeign("Stop", "hook.sh")("[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = \"command\"\ncommand = \"/old/hook.sh\"\n")).toBeNull();
  });
  it("Codex: one block names the resolved path", () => {
    const t = tomlHook("Stop", "hook.sh", "/new/hook.sh", 60)("[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = \"command\"\ncommand = \"/old/hook.sh\"\ntimeout = 60\n")!;
    expect(t).toContain('"/new/hook.sh"');
    expect(t).not.toContain("/old/");
  });
});

describe("pointer lines and prose", () => {
  it("a pointer is a link, an import or a bare path; prose naming the file is not", () => {
    expect(["-> [noosphere-boot.mem](x)", "@.claude/noosphere-boot", "bags/x/noosphere-boot.mem"].every(namesSeed)).toBe(true);
    expect(["- never hand-edit noosphere-boot.mem", "the link `.claude/noosphere-boot`"].some(namesSeed)).toBe(false);
  });
  it("a file whose pointer was all it carried, frontmatter and all, lifts whole", () => {
    expect(seedless()("---\npaths: ['**']\n---\n\n-> [noosphere-boot.mem](x)\n")).toBeNull();
  });
});

describe("the memory pointer heads its files", () => {
  const PTR = "**Memory lives in the Lararium.** points at the stages.";
  const IMP = "@.claude/noosphere-boot";
  it("a head-import entry names the pointer first and the import second; a lower copy moves up, and a second pass moves no byte", () => {
    const t = headLine(IMP, IMP + "\n", PTR);
    expect(t(null)).toBe(`${PTR}\n\n${IMP}\n`);
    const got = t(`${IMP}\n\n## Mine\n${PTR}\n- rule\n`)!;
    expect(got).toBe(`${PTR}\n\n${IMP}\n\n## Mine\n- rule\n`);
    expect(t(got)).toBe(got);
  });
  it("a head-pointer keeps every other line beneath the pointer, moves a lower copy up, and a second pass moves no byte", () => {
    const t = headPointer(PTR);
    expect(t(null)).toBe(PTR + "\n");
    const mine = "> **WAKE** first\n- one\n";
    const got = t(mine)!;
    expect(got).toBe(`${PTR}\n\n${mine}`);
    expect(t(got)).toBe(got);
    expect(t(`${mine}${PTR}\n`)).toBe(`${PTR}\n\n${mine.replace(/\n$/, "")}\n`);
  });
  it("the home entry seats MEMORY.md under the project slug of the main clone, and reads absent where the project holds no memory folder", async () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "home-"));
    mkdirSync(join(native, ".claude"), { recursive: true });
    const items = () => homeItems({ repo: root, homes: { native, windows: mkdtempSync(join(dir, "win-")) }, mcp: MCP, claudeCli: false });
    const l = ledger();
    const id = "claude.memory-pointer";
    expect(read(items(), l).find((r) => r.id === id)!.state).toBe("absent");
    const slug = realpathSync(root).replace(/[^A-Za-z0-9-]/g, "-");
    const file = join(native, ".claude/projects", slug, "memory/MEMORY.md");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "> **WAKE** first\n- one\n");
    await tend(items(), l);
    const pointer = String(declared(REPO).home.find((s) => s.id === id)!["line"]);
    expect(readFileSync(file, "utf8")).toBe(`${pointer}\n\n> **WAKE** first\n- one\n`);
    expect((await tend(items(), l)).wrote).toEqual([]);
  });
});

describe("a seedless file keeps the one line its entry names", () => {
  const LINE = "- hand back with `lares spirit hum <pet> bearing=<ha.ka.ba>`";
  const LEAD = "- hand back with ";
  it("an absent file takes the render, or the line alone where the entry renders none", () => {
    expect(seedless("## Surface\n\n" + LINE + "\n", LINE, LEAD)(null)).toBe("## Surface\n\n" + LINE + "\n");
    expect(seedless("## Surface\n", LINE, LEAD)(null)).toBe("## Surface\n" + LINE + "\n");
    expect(seedless(undefined, LINE, LEAD)(null)).toBe(LINE + "\n");
  });
  it("a file another hand wrote gains the line at its end, every other line standing, and a second pass moves no byte", () => {
    const mine = "## Mine\n\n- my own rule\n";
    const kept = seedless(undefined, LINE, LEAD)(mine)!;
    expect(kept).toBe(mine + LINE + "\n");
    expect(seedless(undefined, LINE, LEAD)(kept)).toBe(kept);
  });
  it("the line counts only whole: prose that quotes it mid-sentence still takes it", () => {
    const quoted = "note: " + LINE + " (quoted)\n";
    expect(seedless(undefined, LINE, LEAD)(quoted)).toBe(quoted + LINE + "\n");
  });
  it("a pointer lifts and the line lands in one pass; an entry naming no line reads as before", () => {
    expect(seedless(undefined, LINE, LEAD)("-> [noosphere-boot.mem](x)\n")).toBe(LINE + "\n");
    expect(seedless(undefined, LINE, LEAD)("## Mine\n-> [noosphere-boot.mem](x)\n")).toBe("## Mine\n" + LINE + "\n");
    expect(seedless()("## Mine\n")).toBe("## Mine\n");
    expect(seedless()(null)).toBeNull();
  });
});

describe("every fire reads the one return door (lar:///ha.ka.ba/lares/cli/reality-tunnel#/the-return-door)", () => {
  const entry = (id: string) => [...declared(REPO).repo, ...declared(REPO).home].find((s) => s.id === id)!;
  const DOOR = "lares spirit hum <pet> bearing=<ha.ka.ba>";

  it("the carrier names the return line where Copilot and Codex read, and the hook that runs it for Claude", async () => {
    // The hooks ship as plain .mjs a harness runs unbuilt; the weld loads the module itself.
    const core = (await import(new URL("../.claude-plugin/hooks/lares-spirit-core.mjs", import.meta.url).href)) as { FILING: { verb: string } };
    expect(DOOR).toContain(`lares spirit ${core.FILING.verb} `);
    expect(entry("copilot.github-seedless")).toMatchObject({ host: "copilot", kind: "seedless", file: ".github/copilot-instructions.md" });
    expect(entry("codex.home-seedless")).toMatchObject({ host: "codex", kind: "seedless", file: ".codex/AGENTS.md" });
    for (const id of ["copilot.github-seedless", "codex.home-seedless"]) expect(String(entry(id)["line"])).toContain(DOOR);
    expect(String(entry("copilot.github-seedless")["render"]).split("\n")).toContain(entry("copilot.github-seedless")["line"]);
    expect(entry("claude.handback-hook")).toMatchObject({ event: "PostToolUse", matcher: "SubagentHandback" });
    expect(String(entry("claude.handback-hook").what)).toContain("lares spirit hum <pet> key=<session:agent>");
    // ONE ROAD (ah.lands.everywhere): no carrier teaches a breath's words in a param.
    for (const id of ["copilot.github-seedless", "codex.home-seedless", "claude.handback-hook", "claude.hum-exit", "claude.hum-compaction"]) expect(JSON.stringify(entry(id)), id).not.toMatch(/spirit hum [^`]*(?:file|text|record)=/);
    // AGENTS.md stays seedless and thin: Copilot's own file carries the line, and Codex never reads AGENTS.md inside the clone.
    expect(entry("agents.seedless")["line"]).toBeUndefined();
  });

  it("the checkout: a bare clone's tend writes Copilot's file holding the line; a file a hand wrote gains it and keeps its own lines", async () => {
    const root = clone();
    const l = ledger();
    await tend(repoItems(root), l);
    const at = join(root, ".github/copilot-instructions.md");
    expect(readFileSync(at, "utf8").split("\n")).toContain(entry("copilot.github-seedless")["line"]);
    writeFileSync(at, "## Copilot\n\n- my own rule\n");
    expect(read(repoItems(root), l).find((x) => x.id === "copilot.github-seedless")!.state).toBe("drift");
    await tend(repoItems(root), l);
    expect(readFileSync(at, "utf8")).toBe(`## Copilot\n\n- my own rule\n${String(entry("copilot.github-seedless")["line"])}\n`);
    expect((await tend(repoItems(root), l)).wrote).toEqual([]);
  });

  it("replaces older house wording in a scratch home and checkout while keeping foreign lines", async () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "home-"));
    mkdirSync(join(native, ".codex"));
    const homeFile = join(native, ".codex/AGENTS.md");
    const repoFile = join(root, ".github/copilot-instructions.md");
    mkdirSync(dirname(repoFile), { recursive: true });
    const foreign = "A foreign instruction stays untouched.";
    const oldHome = "Inside a Lares house (a checkout whose `AGENTS.override.md` seats the boot seed), a tasked spirit hands back with `lares spirit handback <pet> --file -` (the report on stdin; `<pet>#<n>` names one instance).";
    const oldRepo = "- A tasked spirit hands back with `lares spirit handback <pet> --file -` (the report on stdin; `<pet>#<n>` names one instance).";
    writeFileSync(homeFile, `${foreign}\n${oldHome}\n`);
    writeFileSync(repoFile, `${foreign}\n${oldRepo}\n`);
    await tend(homeItems({ repo: root, homes: { native, windows: null }, mcp: MCP, claudeCli: false }).filter((item) => item.id === "codex.home-seedless"), ledger());
    await tend(repoItems(root).filter((item) => item.id === "copilot.github-seedless"), ledger());
    expect(readFileSync(homeFile, "utf8")).toBe(`${foreign}\n${String(entry("codex.home-seedless")["line"])}\n`);
    expect(readFileSync(repoFile, "utf8")).toBe(`${foreign}\n${String(entry("copilot.github-seedless")["line"])}\n`);
  });

  it("the home: Codex's own file takes the line beside whatever the operator keeps there, and a home with no Codex takes nothing", async () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "home-"));
    const bare = mkdtempSync(join(dir, "bare-"));
    mkdirSync(join(native, ".codex"));
    writeFileSync(join(native, ".codex/AGENTS.md"), "my own Codex notes\n");
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: { native, windows: null }, mcp: MCP, claudeCli: false });
    expect(read(items(), l).find((x) => x.id === "codex.home-seedless")!.state).toBe("drift");
    await tend(items(), l);
    expect(readFileSync(join(native, ".codex/AGENTS.md"), "utf8")).toBe(`my own Codex notes\n${String(entry("codex.home-seedless")["line"])}\n`);
    expect(read(items(), l).find((x) => x.id === "codex.home-seedless")!.state).toBe("aligned");
    await tend(homeItems({ repo: root, homes: { native: bare, windows: null }, mcp: MCP, claudeCli: false }), ledger());
    expect(existsSync(join(bare, ".codex"))).toBe(false);
  });
});

describe("the engine", () => {
  const file = (p: string, what: Partial<Item>): Item => ({ id: `t.${p}`, radius: "home", host: "t", path: join(dir, p), what: p, ...what });

  it("tend writes only on difference, records a generation, and a second tend writes nothing", async () => {
    const l = ledger();
    const it1 = file("a.json", { transform: jsonFloor("n", 5), foreign: jsonForeign });
    const r1 = await tend([it1], l);
    expect(r1.wrote).toEqual([join(dir, "a.json")]);
    expect(r1.generation?.gen).toBe(1);
    const r2 = await tend([it1], l);
    expect(r2.wrote).toEqual([]);
    expect(r2.generation).toBeNull();
    expect(exitOf(r2.entries)).toBe(EXIT.aligned);
  });

  it("items on one file compose, and the file writes once", async () => {
    const l = ledger();
    const items = [file("s.json", { transform: jsonFloor("a", 1) }), file("s.json", { transform: jsonFloor("b", 2) })];
    const r = await tend(items, l);
    expect(r.wrote.length).toBe(1);
    expect(JSON.parse(readFileSync(join(dir, "s.json"), "utf8"))).toEqual({ a: 1, b: 2 });
  });

  it("read writes nothing and names drift with exit 1", () => {
    const entries = read([file("absent.json", { transform: jsonFloor("n", 5) })], ledger());
    expect(entries[0]!.state).toBe("drift");
    expect(exitOf(entries)).toBe(EXIT.drift);
    expect(existsSync(join(dir, "absent.json"))).toBe(false);
  });

  it("foreign bytes refuse with exit 3; --force takes them and the ledger keeps them", async () => {
    writeFileSync(join(dir, "bad.json"), "{not json");
    const it1 = file("bad.json", { transform: jsonFloor("n", 5), foreign: jsonForeign });
    const l = ledger();
    const r = await tend([it1], l);
    expect(r.refused.length).toBe(1);
    expect(readFileSync(join(dir, "bad.json"), "utf8")).toBe("{not json");
    expect(exitOf(r.entries)).toBe(EXIT.foreign);
  });

  it("a hand edit after the house wrote reads as touched", async () => {
    const l = ledger();
    const it1 = file("t.json", { transform: jsonFloor("n", 5) });
    await tend([it1], l);
    writeFileSync(join(dir, "t.json"), '{"n": 9, "mine": true}\n');
    const entry = read([it1], l)[0]!;
    expect(entry.touched).toBe(true);
    expect(entry.state).toBe("aligned");
  });

  it("undo restores a generation's prior bytes and records the restore", async () => {
    const l = ledger();
    writeFileSync(join(dir, "u.json"), '{"n": 1}\n');
    await tend([file("u.json", { transform: jsonFloor("n", 5) })], l);
    const g = undo(l).generation!;
    expect(readFileSync(join(dir, "u.json"), "utf8")).toBe('{"n": 1}\n');
    expect(g.act).toBe("undo");
    expect(g.undoes).toBe(1);
    undo(l, g.gen);
    expect(JSON.parse(readFileSync(join(dir, "u.json"), "utf8")).n).toBe(5);
  });

  it("a link item links, a regular file in its place refuses, and undo restores the link's absence", async () => {
    const l = ledger();
    const it1 = file("link", { link: "target" });
    await tend([it1], l);
    expect(readlinkSync(join(dir, "link"))).toBe("target");
    undo(l);
    expect(existsSync(join(dir, "link")) || (() => { try { lstatSync(join(dir, "link")); return true; } catch { return false; } })()).toBe(false);
    writeFileSync(join(dir, "link"), "a file");
    expect(read([it1], l)[0]!.state).toBe("foreign");
  });

  it("an absent host leaves the exit alone; an unreachable piece reads 4", () => {
    expect(exitOf(read([file("x", { absent: "codex stands unset" })], ledger()))).toBe(EXIT.aligned);
    expect(exitOf(read([file("y", { unreachable: "no python" })], ledger()))).toBe(EXIT.unreachable);
  });
});

describe("the repo radius", () => {
  it("CONTROL: a bare clone tends whole, then reads aligned, and a second tend writes nothing", async () => {
    const root = clone();
    const items = repoItems(root);
    const l = ledger();
    const r = await tend(items, l);
    expect(r.refused).toEqual([]);
    expect(exitOf(read(items, l))).toBe(EXIT.aligned);
    expect((await tend(repoItems(root), l)).wrote).toEqual([]);
    expect(readlinkSync(join(root, ".claude/noosphere-boot"))).toBe(`../${declared(REPO).seed}`);
    const head = readFileSync(join(root, "CLAUDE.md"), "utf8").split("\n");
    expect(head.slice(0, 3)).toEqual([String(declared(REPO).repo.find((s) => s.id === "claude.seed-import")!["pointer"]), "", "@.claude/noosphere-boot"]);
    expect(head[0]).toMatch(/^\*\*Memory lives in the Lararium\.\*\*/);
    expect(readFileSync(join(root, ".claude/agents/Explore.md"), "utf8")).toContain("disallowedTools: Agent, Edit, Write");
  });

  it("an arm wakes as a body: SubagentStart opens and oms it through the arm script, SubagentStop hums it through the summoned hum road; the tend seats both and a second tend writes nothing", async () => {
    const arms = declared(REPO).repo.filter((s) => ["claude.om-arm", "claude.hum-arm"].includes(s.id));
    expect(arms.map((s) => [s.id, s["event"], s["script"]]).sort()).toEqual([["claude.hum-arm", "SubagentStop", "lares-hum-hook.mjs"], ["claude.om-arm", "SubagentStart", "lares-arm-hook.mjs"]]);
    const om = 'node "$CLAUDE_PROJECT_DIR/packages/lares-cli/.claude-plugin/hooks/lares-arm-hook.mjs"';
    const hum = 'node "$CLAUDE_PROJECT_DIR/packages/lares-cli/.claude-plugin/hooks/lares-hum-hook.mjs" --summoned';
    const root = clone();
    const l = ledger();
    const items = () => repoItems(root).filter((i) => ["claude.om-arm", "claude.hum-arm"].includes(i.id));
    expect(items()).toHaveLength(2);
    await tend(items(), l);
    const hooks = JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ hooks: Array<{ command: string }> }>>;
    expect(hooks["SubagentStart"]!.flatMap((g) => g.hooks.map((h) => h.command))).toEqual([om]);
    expect(hooks["SubagentStop"]!.flatMap((g) => g.hooks.map((h) => h.command))).toEqual([hum]);
    expect(exitOf(read(items(), l))).toBe(EXIT.aligned);
    expect((await tend(items(), l)).wrote).toEqual([]);
    expect((await tend(repoItems(root), l)).refused).toEqual([]);
    expect((await tend(repoItems(root), l)).wrote).toEqual([]);
  });

  it("a scout edited by hand without its marker refuses; a seed edit moves the projection", async () => {
    const root = clone();
    const l = ledger();
    await tend(repoItems(root), l);
    writeFileSync(join(root, declared(REPO).seed), `${readFileSync(join(root, declared(REPO).seed), "utf8")}\nmore\n`);
    expect(read(repoItems(root), l).filter((x) => /scout/.test(x.id)).every((x) => x.state === "drift")).toBe(true);
    writeFileSync(join(root, ".claude/agents/Plan.md"), "my own Plan agent\n");
    expect(read(repoItems(root), l).find((x) => x.id === "claude.scout-plan")!.state).toBe("foreign");
  });

  it("the live tree's checkout holds its reality tunnel, read without a write", () => {
    const entries = read(repoItems(REPO), new Ledger(join(dir, "never-written")));
    // The clone's git config rests outside the tree, and a lane's runner never tends the operator's clone; the scratch
    // clones below prove the driver's entries.
    expect(entries.filter((r) => r.state !== "aligned" && r.host !== "git")).toEqual([]);
    expect(existsSync(join(dir, "never-written"))).toBe(false);
  });
});

describe("the repo radius seats the seal merge driver in the clone's shared git config", () => {
  const DRIVER = "node tools/mem-merge-driver.mjs %O %A %B %P %L";
  const NAME = "a .mem conflict on its seal alone re-seals";
  const git = (root: string, ...args: string[]): string | null => {
    try { return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
    catch { return null; }
  };
  const sealEntry = (r: { id: string }): boolean => r.id.startsWith("git.merge-driver");
  const sealEntry2 = (id: string): boolean => id.startsWith("git.merge-driver");
  const configBytes = (root: string): string => readFileSync(join(root, ".git", "config"), "utf8");

  it("the carrier declares both driver keys as repo items", () => {
    const entries = declared(REPO).repo.filter((s) => s.kind === "git-config" && String(s["key"]).startsWith("merge.mem-seal."));
    expect(entries.map((s) => [s["key"], s["value"]])).toEqual([["merge.mem-seal.name", NAME], ["merge.mem-seal.driver", DRIVER]]);
  });

  it("seats the generated merge driver through repo tend", async () => {
    const root = clone();
    await tend(repoItems(root), ledger());
    expect(git(root, "config", "--local", "--get", "merge.generated.driver")).toBe("true");
    expect(git(root, "config", "--local", "--get", "merge.generated.name")).toBe("keep one generated output until the gate rebuilds");
  });

  it("a scratch clone reads drift unset; tend sets both keys; a second tend changes nothing", async () => {
    const root = clone();
    const l = ledger();
    const before = read(repoItems(root), l).filter((r) => r.host === "git" && sealEntry(r));
    expect(before.map((r) => r.state)).toEqual(["drift", "drift"]);
    expect(before.every((r) => /unset/.test(r.detail))).toBe(true);
    const r1 = await tend(repoItems(root), l);
    expect(r1.set.filter(sealEntry2).sort()).toEqual(["git.merge-driver", "git.merge-driver-name"]);
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.driver")).toBe(DRIVER);
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.name")).toBe(NAME);
    const bytes = configBytes(root);
    const r2 = await tend(repoItems(root), l);
    expect(r2.wrote).toEqual([]);
    expect(r2.set).toEqual([]);
    expect(r2.generation).toBeNull();
    expect(configBytes(root)).toBe(bytes);
    const after = r2.entries.filter((r) => r.host === "git" && sealEntry(r));
    expect(after.map((r) => [r.state, r.touched])).toEqual([["aligned", false], ["aligned", false]]);
  });

  it("a worktree's tend lands in the clone's shared config, so every worktree of the clone reads it", async () => {
    const root = clone();
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "--no-verify", "-m", "root"]);
    const wt = join(dir, "wt");
    execFileSync("git", ["-C", root, "worktree", "add", "-q", wt]);
    for (const rel of [CARRIER, declared(REPO).seed]) {
      mkdirSync(join(wt, dirname(rel)), { recursive: true });
      writeFileSync(join(wt, rel), readFileSync(join(root, rel), "utf8"));
    }
    await tend(repoItems(wt), ledger());
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.driver")).toBe(DRIVER);
  });

  it("a value set by another hand reads drift naming it, and tend sets the tunnel's", async () => {
    const root = clone();
    execFileSync("git", ["-C", root, "config", "merge.mem-seal.driver", "node elsewhere.mjs"]);
    const entry = read(repoItems(root), ledger()).find((r) => r.id === "git.merge-driver")!;
    expect(entry.state).toBe("drift");
    expect(entry.detail).toContain("node elsewhere.mjs");
    await tend(repoItems(root), ledger());
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.driver")).toBe(DRIVER);
  });

  it("undo puts the keys back unset", async () => {
    const root = clone();
    const l = ledger();
    await tend(repoItems(root), l);
    const items = repoItems(root);
    undo(l, undefined, { externals: new Map(items.filter((i) => i.external).map((i) => [i.id, i.external!] as const)) });
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.driver")).toBeNull();
    expect(git(root, "config", "--local", "--get", "merge.mem-seal.name")).toBeNull();
  });

  it("the commit gate reads the index alone, so an unset driver reads absent there", () => {
    const root = clone();
    const show = (rel: string): string | null => { try { return execFileSync("git", ["-C", root, "show", `:${rel}`], { encoding: "utf8" }); } catch { return null; } };
    execFileSync("git", ["-C", root, "add", "-A"]);
    const entries = read(repoItems(root, declared(root, show), show, { staged: true }), ledger(), indexReader(root)).filter((r) => r.host === "git" && sealEntry(r));
    expect(entries.map((r) => r.state)).toEqual(["absent", "absent"]);
  });

  it("a tree outside any git repository reads the driver absent", () => {
    const root = mkdtempSync(join(dir, "nogit-"));
    for (const rel of [CARRIER, declared(REPO).seed]) {
      mkdirSync(join(root, dirname(rel)), { recursive: true });
      writeFileSync(join(root, rel), readFileSync(join(REPO, rel), "utf8"));
    }
    const entries = read(repoItems(root), ledger()).filter((r) => r.host === "git" && sealEntry(r));
    expect(entries.map((r) => r.state)).toEqual(["absent", "absent"]);
  });

  it("tend's report names what it set and what it found already set, in plain words", async () => {
    const root = clone();
    const l = ledger();
    const first = await tend(repoItems(root), l);
    const set = externalLines(repoItems(root), first);
    expect(set).toContain(`  set merge.mem-seal.driver = ${DRIVER} (git.merge-driver)`);
    const second = await tend(repoItems(root), l);
    expect(externalLines(repoItems(root), second)).toContain(`  already set merge.mem-seal.driver = ${DRIVER} (git.merge-driver)`);
  });
});

describe("the home radius", () => {
  function homes(): { native: string; windows: string } {
    const native = mkdtempSync(join(dir, "home-"));
    const windows = mkdtempSync(join(dir, "win-"));
    for (const d of [".claude", ".codex", ".copilot", ".local/bin"]) mkdirSync(join(native, d), { recursive: true });
    mkdirSync(join(windows, ".claude"));
    return { native, windows };
  }

  it("guest MemPalace hooks rest until the guest config stands, then all three entries tend", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const guestHooks = () => homeItems({ repo: root, homes: { native: h.native, windows: null }, mcp: MCP, claudeCli: false })
      .filter((item) => item.id.startsWith("claude.mempalace-") && item.id.endsWith("-hook"));
    expect(guestHooks()).toHaveLength(3);
    expect(read(guestHooks(), l).map((entry) => entry.state)).toEqual(["absent", "absent", "absent"]);
    expect((await tend(guestHooks(), l)).wrote).toEqual([]);
    expect(existsSync(join(h.native, ".claude/settings.json"))).toBe(false);

    mkdirSync(join(h.native, ".mempalace"));
    writeFileSync(join(h.native, ".mempalace/config.json"), "{}\n");
    expect(read(guestHooks(), l).map((entry) => entry.state)).toEqual(["drift", "drift", "drift"]);
    expect((await tend(guestHooks(), l)).wrote).toHaveLength(1);
    const hooks = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks;
    expect(Object.keys(hooks).sort()).toEqual(["PreCompact", "SessionEnd", "Stop"]);
    expect(JSON.stringify(hooks)).toContain("lares-mempalace-stop-hook.mjs");
    expect(JSON.stringify(hooks)).toContain("lares-mempalace-session-end-hook.mjs");
    expect(JSON.stringify(hooks)).toContain("lares-mempalace-precompact-hook.mjs");
  });

  it("the light seats rest until the guest config stands and keep the house seat independent", async () => {
    const root = clone(), h = homes(), l = ledger();
    mkdirSync(join(h.native, ".config/Code/User"), { recursive: true });
    const seats = () => homeItems({ repo: root, homes: { native: h.native, windows: null }, mcp: null, claudeCli: true })
      .filter((i) => i.id.includes("mempalace-light-seat"));
    expect(read(seats(), l).every((e) => e.state === "absent")).toBe(true);
    mkdirSync(join(h.native, ".mempalace"));
    writeFileSync(join(h.native, ".mempalace/config.json"), "{}\n");
    const active = seats().filter((i) => !i.absent);
    expect(active.map((i) => i.host).sort()).toEqual(["claude", "codex", "copilot", "vscode"]);
    expect(read(active, l).every((e) => e.state === "drift")).toBe(true);
    const claude = active.find((i) => i.host === "claude")!;
    writeFileSync(join(h.native, ".claude.json"), JSON.stringify({ mcpServers: { lares: { command: "own" }, "mempalace-light": { command: "mempalace-light-mcp", args: [], env: {} } } }));
    expect(read([claude], l)[0]!.state).toBe("aligned");
    await tend(active.filter((i) => i.host !== "claude"), l);
    for (const i of active.filter((i) => i.host !== "claude")) {
      const bytes = readFileSync(i.path, "utf8");
      expect(bytes).toContain("mempalace-light-mcp");
      expect(bytes).not.toContain("mempalace-mcp");
    }
  });

  it("every Claude home carries the memory guard, the Windows profile included", async () => {
    const root = clone();
    const h = homes();
    const items = homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
    await tend(items, ledger());
    for (const home of [h.native, h.windows]) {
      expect(JSON.parse(readFileSync(join(home, ".claude/settings.json"), "utf8")).cleanupPeriodDays).toBe(99999);
    }
    expect(existsSync(join(h.windows, ".claude/rules"))).toBe(false);
  });

  it("each harness's retention holds at its maximum: Codex saves all, uncapped; Copilot keeps 1000", async () => {
    const root = clone();
    const h = homes();
    writeFileSync(join(h.native, ".codex/config.toml"), "[history]\npersistence = \"none\"\nmax_bytes = 4096\n");
    writeFileSync(join(h.native, ".copilot/settings.json"), '{"commandHistoryMaxSize": 50, "model": "m"}\n');
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
    const toml = readFileSync(join(h.native, ".codex/config.toml"), "utf8");
    expect(toml).toContain('persistence = "save-all"');
    expect(toml).not.toContain("max_bytes");
    expect(JSON.parse(readFileSync(join(h.native, ".copilot/settings.json"), "utf8"))).toEqual({ commandHistoryMaxSize: 1000, model: "m" });
  });

  it("Codex starts the lares seat with the session: the tend turns the lazy start off in [features], keeps every other feature, and converges", async () => {
    const root = clone();
    const h = homes();
    writeFileSync(join(h.native, ".codex/config.toml"), "model = \"m\"\n\n[features]\nmcp_lazy_stdio_startup = true\nhooks = true\n");
    const l = ledger();
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l);
    const toml = readFileSync(join(h.native, ".codex/config.toml"), "utf8");
    expect(toml).toContain("mcp_lazy_stdio_startup = false");
    expect(toml).not.toContain("mcp_lazy_stdio_startup = true");
    expect(toml).toContain("hooks = true");
    expect(toml).toContain("[mcp_servers.lares]");
    expect((await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => i.host === "codex"), l)).wrote).toEqual([]);
    // A config that holds no [features] table gains one.
    const bare = homes();
    await tend(homeItems({ repo: root, homes: bare, mcp: MCP, claudeCli: false }), ledger());
    expect(readFileSync(join(bare.native, ".codex/config.toml"), "utf8")).toMatch(/\[features\]\nmcp_lazy_stdio_startup = false\n/);
  });

  it("codex.om-hook: the tend seats the SessionStart wake with Codex's own trust record at the native path and the forge's bound path; red before, a second tend writes nothing", async () => {
    const root = clone();
    const h = homes();
    writeFileSync(join(h.native, ".codex/config.toml"), "model = \"m\"\n\n[hooks.state]\n\n[hooks.state.\"/x/config.toml:stop:0:0\"]\ntrusted_hash = \"sha256:keep\"\n");
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => i.id === "codex.om-hook");
    expect(items()).toHaveLength(1);
    expect(read(items(), l)[0]!.state).toBe("drift");
    await tend(items(), l);
    const text = readFileSync(join(h.native, ".codex/config.toml"), "utf8");
    const parsed = (await import("smol-toml")).parse(text) as { model: string; hooks: { SessionStart: Array<{ hooks: Array<{ command: string; timeout: number }> }>; state: Record<string, { trusted_hash: string }> } };
    const hook = parsed.hooks.SessionStart[0]!.hooks[0]!;
    // Portable: the main clone's script first, the one beside `lares` on PATH after it (the forge binds this file where the host's clone stands absent).
    expect(hook.command).toContain(`${realpathSync(root)}/packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs`);
    expect(hook.command).toContain('command -v lares');
    expect(hook.command).toContain('/../.claude-plugin/hooks/lares-om-hook.mjs');
    expect(hook.timeout).toBe(14);
    const hash = codexHookHash("SessionStart", hook.command, 14);
    expect(parsed.hooks.state[`${join(h.native, ".codex/config.toml")}:session_start:0:0`]!.trusted_hash).toBe(hash);
    expect(parsed.hooks.state["/home/forge/.codex/config.toml:session_start:0:0"]!.trusted_hash).toBe(hash);
    expect(parsed.hooks.state["/x/config.toml:stop:0:0"]!.trusted_hash).toBe("sha256:keep");
    expect(parsed.model).toBe("m");
    expect(read(items(), l)[0]!.state).not.toBe("drift");
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("one hook per event, every hand: Claude, Codex and Copilot name the same wake and hearing scripts, and no per-family script stands", () => {
    const d = declared(REPO);
    const all = [...d.home, ...d.repo];
    const scriptsOf = (host: string, name: string) => all.filter((s) => s.host === host && String(s["script"] ?? "").endsWith(name)).map((s) => s.id);
    expect(all.filter((s) => /codex-om-hook/.test(String(s["script"] ?? "")))).toEqual([]);
    expect(existsSync(join(REPO, "packages/lares-cli/.claude-plugin/hooks/lares-codex-om-hook.mjs"))).toBe(false);
    for (const host of ["codex", "copilot"]) expect(scriptsOf(host, "lares-om-hook.mjs").length, host).toBe(1);
    // Claude keeps the one script in two seats (ah.lands.everywhere): the home's familiar wake, and the checkout's `--summoned`
    // wake a forge body reaches through $CLAUDE_PROJECT_DIR (its bound home names the host's clone, absent in the forge).
    expect(scriptsOf("claude", "lares-om-hook.mjs").sort()).toEqual(["claude.om-hook", "claude.om-summoned"]);
    expect(String(all.find((s) => s.id === "claude.om-summoned")!["command"])).toMatch(/\$CLAUDE_PROJECT_DIR\/packages\/lares-cli\/\.claude-plugin\/hooks\/lares-om-hook\.mjs" --summoned$/);
    expect(scriptsOf("claude", "lares-hear-hook.mjs").sort()).toEqual(["claude.hear-prompt", "claude.hear-tool"]);
    expect(scriptsOf("codex", "lares-hear-hook.mjs").sort()).toEqual(["codex.hear-prompt", "codex.hear-tool"]);
    expect(scriptsOf("copilot", "lares-hear-hook.mjs").sort()).toEqual(["copilot.hear-prompt", "copilot.hear-tool"]);
    // The one hum script every host speaks: exit and compaction alike (msg.names.another-island).
    for (const host of ["claude", "codex", "copilot"]) {
      expect(scriptsOf(host, "lares-hum-hook.mjs").filter((id) => id.includes("hum-exit")), host).toEqual([`${host}.hum-exit`]);
      expect(scriptsOf(host, "lares-postcompact-hook.mjs").filter((id) => id.includes("hum-compaction")), host).toEqual([`${host}.hum-compaction`]);
    }
    // Hearing rides after the call, never before it: no hearing item seats under PreToolUse.
    expect(all.filter((s) => String(s["script"] ?? "").endsWith("lares-hear-hook.mjs") && /pre/i.test(String(s["event"])))).toEqual([]);
  });

  it("codex.hear-*: the tend seats the hearing hook under PostToolUse and UserPromptSubmit, each trusted at both paths; a second tend writes nothing", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => /^codex\.hear-/.test(i.id));
    expect(items()).toHaveLength(2);
    await tend(items(), l);
    const parsed = (await import("smol-toml")).parse(readFileSync(join(h.native, ".codex/config.toml"), "utf8")) as { hooks: Record<string, unknown> & { state: Record<string, { trusted_hash: string }> } };
    for (const [event, key] of [["PostToolUse", "post_tool_use"], ["UserPromptSubmit", "user_prompt_submit"]] as const) {
      const hook = (parsed.hooks[event] as Array<{ hooks: Array<{ command: string; timeout: number }> }>)[0]!.hooks[0]!;
      expect(hook.command).toContain("/packages/lares-cli/.claude-plugin/hooks/lares-hear-hook.mjs");
      expect(hook.timeout).toBe(20);
      expect(parsed.hooks.state[`/home/forge/.codex/config.toml:${key}:0:0`]!.trusted_hash).toBe(codexHookHash(event, hook.command, 20));
    }
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("codex.hum-*: a Codex body's exit and compaction seat the summoned hum scripts Claude's repo items name, `--summoned` riding the trusted command; a second tend writes nothing", async () => {
    const d = declared(REPO);
    const all = [...d.home, ...d.repo];
    const twin = (id: string) => all.find((s) => s.id === id)!;
    for (const [codex, claude] of [["codex.hum-exit", "claude.hum-exit"], ["codex.hum-compaction", "claude.hum-compaction"]] as const) {
      expect(String(twin(codex)["script"]).endsWith(`/${String(twin(claude)["script"])}`), codex).toBe(true);
      expect(twin(codex)["event"], codex).toBe(twin(claude)["event"]);
      expect(String(twin(claude)["command"])).toMatch(/ --summoned$/);
    }
    const root = clone();
    const h = homes();
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => /^codex\.hum-/.test(i.id));
    expect(items()).toHaveLength(2);
    expect(read(items(), l).map((x) => x.state), "an unseated hum reads as drift the tend cures").toEqual(["drift", "drift"]);
    await tend(items(), l);
    const parsed = (await import("smol-toml")).parse(readFileSync(join(h.native, ".codex/config.toml"), "utf8")) as { hooks: Record<string, unknown> & { state: Record<string, { trusted_hash: string }> } };
    // Codex clamps a SessionEnd hook to 3 s and hashes the clamped handler: a longer timeout reads untrusted and never runs.
    for (const [event, key, script, timeout] of [["SessionEnd", "session_end", "lares-hum-hook.mjs", 3], ["PostCompact", "post_compact", "lares-postcompact-hook.mjs", 10]] as const) {
      const hook = (parsed.hooks[event] as Array<{ hooks: Array<{ command: string; timeout: number }> }>)[0]!.hooks[0]!;
      expect(hook.command).toContain(`/packages/lares-cli/.claude-plugin/hooks/${script}`);
      expect(hook.command).toMatch(/exec node "\$H" --summoned$/);
      expect(hook.timeout).toBe(timeout);
      const hash = codexHookHash(event, hook.command, timeout);
      expect(parsed.hooks.state[`${join(h.native, ".codex/config.toml")}:${key}:0:0`]!.trusted_hash).toBe(hash);
      expect(parsed.hooks.state[`/home/forge/.codex/config.toml:${key}:0:0`]!.trusted_hash).toBe(hash);
    }
    expect(read(items(), l).map((x) => x.state)).toEqual(["aligned", "aligned"]);
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("toml-hook args ride as plain words: a shell character refuses by name", () => {
    expect(codexHookCommand("/r/h.mjs", "../h.mjs", ["--summoned"])).toMatch(/exec node "\$H" --summoned$/);
    expect(codexHookCommand("/r/h.mjs", "../h.mjs")).toMatch(/exec node "\$H"$/);
    expect(() => codexHookCommand("/r/h.mjs", "../h.mjs", ["--x; rm -rf /"])).toThrow(/shell character/);
  });

  it("copilot hooks: one wake and the hearing seat in Copilot's hook file, each command naming its event since Copilot hands none", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => ["copilot.om-hook", "copilot.hear-tool", "copilot.hear-prompt"].includes(i.id));
    expect(items()).toHaveLength(3);
    await tend(items(), l);
    const file = JSON.parse(readFileSync(join(h.native, ".copilot/hooks/lares.json"), "utf8")) as { version: number; hooks: Record<string, Array<{ type: string; bash: string; timeoutSec: number }>> };
    expect(file.version).toBe(1);
    const hooks = join(realpathSync(root), "packages/lares-cli/.claude-plugin/hooks");
    expect(file.hooks["sessionStart"]).toEqual([{ type: "command", bash: `node "${hooks}/lares-om-hook.mjs" sessionStart`, timeoutSec: 14 }]);
    expect(file.hooks["postToolUse"]).toEqual([{ type: "command", bash: `node "${hooks}/lares-hear-hook.mjs" postToolUse`, timeoutSec: 20 }]);
    expect(file.hooks["userPromptSubmitted"]).toEqual([{ type: "command", bash: `node "${hooks}/lares-hear-hook.mjs" userPromptSubmitted`, timeoutSec: 20 }]);
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("copilot.hum-*: the tend seats the summoned hum scripts under sessionEnd and preCompact, `--summoned` riding before the event; a second tend writes nothing", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).filter((i) => ["copilot.hum-exit", "copilot.hum-compaction"].includes(i.id));
    expect(items()).toHaveLength(2);
    await tend(items(), l);
    const file = JSON.parse(readFileSync(join(h.native, ".copilot/hooks/lares.json"), "utf8")) as { hooks: Record<string, Array<{ type: string; bash: string; timeoutSec: number }>> };
    const hooks = join(realpathSync(root), "packages/lares-cli/.claude-plugin/hooks");
    expect(file.hooks["sessionEnd"]).toEqual([{ type: "command", bash: `node "${hooks}/lares-hum-hook.mjs" --summoned sessionEnd`, timeoutSec: 10 }]);
    expect(file.hooks["preCompact"]).toEqual([{ type: "command", bash: `node "${hooks}/lares-postcompact-hook.mjs" --summoned preCompact`, timeoutSec: 10 }]);
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("codex.om-hook: the portable command runs the clone's script where it stands, else the one beside `lares`, else exits 0 with nothing", () => {
    const root = clone();
    const h = homes();
    const t = homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }).find((i) => i.id === "codex.om-hook")!.transform!(null)!;
    const command = ((/^command = (.*)$/m.exec(t))![1]!);
    const sh = JSON.parse(command) as string;
    const scratch = mkdtempSync(join(dir, "path-"));
    const tree = join(scratch, "tree");
    mkdirSync(join(tree, "packages/lares-cli/bin"), { recursive: true });
    mkdirSync(join(tree, "packages/lares-cli/.claude-plugin/hooks"), { recursive: true });
    writeFileSync(join(tree, "packages/lares-cli/bin/lares.mjs"), "", { mode: 0o755 });
    writeFileSync(join(tree, "packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs"), "process.stdout.write('beside-lares')");
    mkdirSync(join(scratch, "bin"));
    symlinkSync(join(tree, "packages/lares-cli/bin/lares.mjs"), join(scratch, "bin/lares"));
    const env = { PATH: `${join(scratch, "bin")}:${dirname(process.execPath)}:/usr/bin:/bin` };
    writeFileSync(join(root, "packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs"), "process.stdout.write('the-clone')");
    expect(spawnSync("sh", ["-c", sh], { env, encoding: "utf8" }).stdout).toBe("the-clone");
    rmSync(join(root, "packages/lares-cli/.claude-plugin/hooks/lares-om-hook.mjs"));
    expect(spawnSync("sh", ["-c", sh], { env, encoding: "utf8" }).stdout).toBe("beside-lares");
    const none = spawnSync("sh", ["-c", sh], { env: { PATH: `${dirname(process.execPath)}:/usr/bin:/bin` }, encoding: "utf8" });
    expect([none.status, none.stdout]).toEqual([0, ""]);
  });

  it("Codex's trust hash: the house computes the hash Codex 0.178's own hooks/list answered (2026-12-16)", () => {
    expect(codexHookHash("SessionStart", "/x/a.sh", 10)).toBe("sha256:81db81f211784850e92036b0758442835f1b49e960618176431fa6ae23d77784");
    expect(codexHookHash("SessionStart", "/x/a.sh", 11)).toBe("sha256:963235bc009b11fa9aad5b07a4c1074d9b52ea353b211a59dbc9d9a45cf229b0");
    expect(codexHookHash("Stop", "/x/a.sh", 10)).toBe("sha256:d8d082dfb3d2ccdebe66b9b5d21598a5cb15f0f5b3a199234126b448f14fd5c9");
    expect(codexHookHash("SessionStart", "/x/b.sh", 10)).toBe("sha256:c6e64e43cf400179bd938e7526f508321585d8e15da9f5e6f1ec1debc2e5a61c");
  });

  it("Codex's trust re-hashes a changed command in place, and seats nothing where the house's block stands absent", () => {
    const block = (cmd: string) => `[[hooks.SessionStart]]\n\n[[hooks.SessionStart.hooks]]\ntype = "command"\ncommand = ${JSON.stringify(cmd)}\ntimeout = 14\n`;
    const first = tomlHookTrust("SessionStart", "w.mjs", "/old/w.mjs", 14, ["/h/config.toml"])(block("/old/w.mjs"))!;
    expect(first).toContain(`trusted_hash = "${codexHookHash("SessionStart", "/old/w.mjs", 14)}"`);
    const moved = tomlHookTrust("SessionStart", "w.mjs", "/new/w.mjs", 14, ["/h/config.toml"])(first.replace("/old/w.mjs", "/new/w.mjs"))!;
    expect(moved).toContain(`trusted_hash = "${codexHookHash("SessionStart", "/new/w.mjs", 14)}"`);
    expect(moved.match(/\[hooks\.state\./g)).toHaveLength(1);
    expect(tomlHookTrust("SessionStart", "w.mjs", "/new/w.mjs", 14, ["/h/config.toml"])("model = \"m\"\n")).toBe("model = \"m\"\n");
  });

  it("both hands, read from the tunnel itself: every agent host holds a seat naming `lares mcp aho` and the CLI on its home's PATH", () => {
    const d = declared(REPO);
    const ids = new Set(d.home.map((s) => s.id));
    for (const host of ["claude", "codex", "copilot"]) {
      expect(d.home.some((s) => s.host === host && /mcp/.test(s.kind)), `${host} holds the seat`).toBe(true);
    }
    const eager = d.home.find((s) => s.id === "codex.mcp-eager")!;
    expect([eager.kind, eager["table"], eager["key"], eager["value"]]).toEqual(["toml-table-key", "features", "mcp_lazy_stdio_startup", false]);
    expect(ids.has("bin.lares")).toBe(true);
    expect(d.home.find((s) => s.id === "claude.doors-allow")!["values"]).toEqual(expect.arrayContaining(["Bash(lares:*)", "mcp__lares__*"]));
    // The seats the home tend writes name the aho verb alone.
    const root = clone();
    const h = homes();
    const seats = homeItems({ repo: root, homes: h, mcp: { command: "lares", args: ["mcp", "aho"], env: {} }, claudeCli: false }).filter((i) => /mcp-seat/.test(i.id));
    expect(seats.map((i) => i.id).sort()).toEqual(expect.arrayContaining(["claude.mcp-seat", "codex.mcp-seat", "copilot.mcp-seat"]));
    for (const i of seats.filter((x) => x.transform)) expect(i.transform!(null)).toMatch(/"lares"[\s\S]*"mcp",\s*"aho"/);
  });

  it("hooks and the bin link aim at the main clone, and a tend converges", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l);
    const settings = readFileSync(join(h.native, ".claude/settings.json"), "utf8");
    expect(settings).toContain(`${root}/packages/lares-cli/.claude-plugin/hooks/lares-loads-hook.mjs`);
    expect(readlinkSync(join(h.native, ".local/bin/lares"))).toBe(join(root, "packages/lares-cli/bin/lares.mjs"));
    expect((await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l)).wrote).toEqual([]);
  });

  describe("the mana statusline rides the tunnel", () => {
    const WANT = (root: string, home: string): unknown =>
      ({ type: "command", command: `node "${realpathSync(root)}/tools/mana-statusline.mjs" "${home}/.claude/mana-readings.jsonl"` });
    const settingsOf = (home: string): Record<string, unknown> => JSON.parse(readFileSync(join(home, ".claude/settings.json"), "utf8"));

    it("read shows the item off-tunnel, a tend writes it aimed at the main clone, and a second tend writes nothing", async () => {
      const root = clone();
      const h = homes();
      const l = ledger();
      const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
      expect(read(items(), l).find((r) => r.id === "claude.mana-statusline")!.state).toBe("drift");
      await tend(items(), l);
      expect(settingsOf(h.native)["statusLine"]).toEqual(WANT(root, h.native));
      expect(read(items(), l).find((r) => r.id === "claude.mana-statusline")!.state).toBe("aligned");
      expect((await tend(items(), l)).wrote).toEqual([]);
    });

    it("a moved clone re-aims the line, and the operator's other keys stand", async () => {
      const root = clone();
      const h = homes();
      writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify({ model: "m", statusLine: { type: "command", command: "node /gone/tools/mana-statusline.mjs /gone/log", padding: 2 } }));
      await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
      const o = settingsOf(h.native);
      expect(o["statusLine"]).toEqual({ ...(WANT(root, h.native) as object), padding: 2 });
      expect(o["model"]).toBe("m");
    });

    it("a statusLine another hand set reads foreign and a tend refuses it; --force takes it and the ledger keeps the old bytes", async () => {
      const root = clone();
      const h = homes();
      const held = JSON.stringify({ statusLine: { type: "command", command: "~/my-line.sh" } }, null, 2) + "\n";
      writeFileSync(join(h.native, ".claude/settings.json"), held);
      const l = ledger();
      const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
      expect(read(items(), l).find((r) => r.id === "claude.mana-statusline")!.state).toBe("foreign");
      const r = await tend(items(), l);
      expect(r.refused.map((x) => x.id)).toContain("claude.mana-statusline");
      expect(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).toBe(held);
      await tend(items(), l, { force: true });
      expect(settingsOf(h.native)["statusLine"]).toEqual(WANT(root, h.native));
      undo(l);
      expect(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).toBe(held);
    });
  });

  describe("the mana statusline: a forced tend, a shell-read command, a foreign mention", () => {
    const settingsOf = (home: string): Record<string, unknown> => JSON.parse(readFileSync(join(home, ".claude/settings.json"), "utf8"));
    const id = "claude.mana-statusline";

    it("--force over a foreign statusLine replaces that key alone: every other key and hook stands", async () => {
      const root = clone();
      const h = homes();
      const mine = {
        model: "m", permissions: { allow: ["Bash(git:*)"], deny: ["Bash(rm -rf:*)"] }, mcpServers: { x: { command: "x" } },
        hooks: { Stop: [{ hooks: [{ type: "command", command: "mine.sh" }] }] }, statusLine: { type: "command", command: "~/my-line.sh" },
      };
      writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify(mine));
      const l = ledger();
      const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
      await tend(items(), l, { force: true });
      const o = settingsOf(h.native);
      const perms = o["permissions"] as { allow: string[]; deny: string[] };
      expect(o["model"]).toBe("m");
      expect(o["mcpServers"]).toEqual(mine.mcpServers);
      expect(perms.allow[0]).toBe("Bash(git:*)");
      expect(perms.deny[0]).toBe("Bash(rm -rf:*)");
      expect((o["statusLine"] as { command: string }).command).toContain("mana-statusline.mjs");
      expect(JSON.stringify((o["hooks"] as { Stop: unknown[] }).Stop)).toContain("mine.sh");
    });

    it("--force over a permissions.allow that holds another shape replaces that list alone: every other key, permissions.deny and an undeclared hook stand", async () => {
      const root = clone();
      const h = homes();
      const mine = {
        model: "m", permissions: { allow: "Bash(foreign:*)", deny: ["Bash(rm -rf:*)"] }, mcpServers: { x: { command: "x" } },
        hooks: { Stop: [{ hooks: [{ type: "command", command: "mine.sh" }] }] },
      };
      writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify(mine));
      const l = ledger();
      const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
      expect(read(items(), l).find((r) => r.id === "claude.doors-allow")!.state).toBe("foreign");
      await tend(items(), l, { force: true });
      const o = settingsOf(h.native);
      const perms = o["permissions"] as { allow: string[]; deny: string[] };
      expect(o["model"]).toBe("m");
      expect(o["mcpServers"]).toEqual(mine.mcpServers);
      expect(perms.deny[0]).toBe("Bash(rm -rf:*)");
      expect(Array.isArray(perms.allow) && perms.allow.length > 0).toBe(true);
      expect(JSON.stringify((o["hooks"] as { Stop: unknown[] }).Stop)).toContain("mine.sh");
      expect((await tend(items(), l)).wrote).toEqual([]);
    });

    it("--force over a permissions that is no object replaces that key's path alone", async () => {
      const root = clone();
      const h = homes();
      writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify({ model: "m", permissions: "none" }));
      const l = ledger();
      await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l, { force: true });
      const o = settingsOf(h.native);
      expect(o["model"]).toBe("m");
      expect(Array.isArray((o["permissions"] as { allow: unknown }).allow)).toBe(true);
    });

    it("every path rides double-quoted and a path holding a quote, a dollar, a backtick or a backslash reads back whole under a shell", async () => {
      const root = clone();
      const native = join(dir, 'h $x"q`b\\s');
      mkdirSync(join(native, ".claude"), { recursive: true });
      const h = { native, windows: null };
      await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
      const command = (settingsOf(native)["statusLine"] as { command: string }).command;
      const out = execFileSync("sh", ["-c", `set -- ${command.slice("node ".length)}; printf '%s\\n' "$2"`], { encoding: "utf8" }).trim();
      expect(out).toBe(join(native, ".claude/mana-readings.jsonl"));
    });

    it("a foreign command that merely mentions the tool reads foreign", async () => {
      const root = clone();
      const h = homes();
      writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify({ statusLine: { type: "command", command: "sh -c 'echo tools/mana-statusline.mjs'" } }));
      const entries = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
      expect(entries.find((r) => r.id === id)!.state).toBe("foreign");
    });
  });

  it("a tend seats the compaction hook on PreCompact beside the wake on SessionStart (road L35, L43)", async () => {
    const root = clone();
    const h = homes();
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
    const hooks = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ hooks: unknown[] }>>;
    const at = (name: string, timeout = 15, extra = {}) => ({ type: "command", command: "node", args: [`${root}/packages/lares-cli/.claude-plugin/hooks/${name}`], timeout, ...extra });
    expect(hooks["PreCompact"]).toEqual([{ hooks: [at("lares-compact-hook.mjs", 27)] }]);
    expect(hooks["SessionStart"]).toEqual([{ hooks: [at("lares-om-hook.mjs", 14, { statusMessage: "the familiar wakes from its card" })] }, { hooks: [at("lares-wake-hook.mjs")] }]);
  });

  it("a tend with a familiar seats the familiar's hooks, the pet name as each one's default argument: om's group first, the landing async, the true-up, the rename read, the handback async", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const items = (familiar?: string) => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false, ...(familiar ? { familiar } : {}) });
    await tend(items("lares-alpha"), l);
    const hooks = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ matcher?: string; hooks: unknown[] }>>;
    const at = (name: string, timeout: number, args: string[], extra = {}) => ({ type: "command", command: "node", args: [`${root}/packages/lares-cli/.claude-plugin/hooks/${name}`, ...args], timeout, ...extra });
    const pet = ["lares-alpha"];
    expect(hooks["SessionStart"]).toEqual([{ hooks: [at("lares-om-hook.mjs", 14, pet, { statusMessage: "the familiar wakes from its card" })] }, { hooks: [at("lares-wake-hook.mjs", 15, [])] }]);
    expect(hooks["PreCompact"]).toEqual([{ hooks: [at("lares-compact-hook.mjs", 27, pet)] }]);
    expect(hooks["PostCompact"]).toEqual([{ hooks: [at("lares-postcompact-hook.mjs", 33, pet, { async: true, statusMessage: "the hoʻoili lands" })] }]);
    expect(hooks["Stop"]).toEqual([{ hooks: [at("lares-true-up-hook.mjs", 11, pet)] }]);
    expect(hooks["UserPromptSubmit"]).toEqual([{ hooks: [at("lares-rename-hook.mjs", 5, pet)] }]);
    expect(hooks["PostToolUse"]).toEqual([{ matcher: "SubagentHandback", hooks: [at("lares-handback-hook.mjs", 23, pet, { async: true, statusMessage: "the return hums" })] }]);
    // The familiar stays where a tend seated it: a tend that names none writes nothing.
    expect((await tend(items(), l)).wrote).toEqual([]);
    // A tend naming another familiar re-aims each hook in its own place.
    await tend(items("lares-awakens"), l);
    const again = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ hooks: unknown[] }>>;
    expect(again["SessionStart"]).toEqual([{ hooks: [at("lares-om-hook.mjs", 14, ["lares-awakens"], { statusMessage: "the familiar wakes from its card" })] }, { hooks: [at("lares-wake-hook.mjs", 15, [])] }]);
  });

  it("with no familiar named, the familiar's hooks seat bare: each resolves its pet per session, from the session's title", async () => {
    const root = clone();
    const h = homes();
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
    const hooks = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ hooks: Array<{ args: string[] }> }>>;
    for (const event of ["PostCompact", "Stop", "UserPromptSubmit", "PostToolUse"]) expect(hooks[event]![0]!.hooks[0]!.args, event).toHaveLength(1);
  });

  it("a malformed familiar name seats nothing and names the cure", () => {
    const root = clone();
    const h = homes();
    const entries = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false, familiar: "Bad Name" }), ledger());
    expect(entries.find((r) => r.id === "claude.om-hook")!.detail).toContain("reads as no pet name");
  });

  it("a tend seats the keep hook on SessionEnd, so each session's end runs `lares rite keep if-due=true` (cross-and-keep, K11)", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    // The operator's own SessionEnd command stands beside the house's, untouched.
    const mine = { hooks: [{ type: "command", command: "echo mine" }] };
    mkdirSync(join(h.native, ".claude"), { recursive: true });
    writeFileSync(join(h.native, ".claude/settings.json"), `${JSON.stringify({ hooks: { SessionEnd: [mine] } }, null, 2)}\n`);
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l);
    const hooks = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).hooks as Record<string, Array<{ hooks: unknown[] }>>;
    expect(hooks["SessionEnd"]).toEqual([mine, { hooks: [{ type: "command", command: "node", args: [`${root}/packages/lares-cli/.claude-plugin/hooks/lares-keep-hook.mjs`], timeout: 10 }] }, { hooks: [{ type: "command", command: "node", args: [`${root}/packages/lares-cli/.claude-plugin/hooks/lares-hum-hook.mjs`], timeout: 10 }] }]);
    expect((await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l)).wrote).toEqual([]);
    // The entry stands in the carrier, and the script it names stands in the house's hooks folder and runs the due keep.
    const entry = declared(REPO).home.find((s) => s.id === "claude.keep-hook");
    expect(entry).toMatchObject({ host: "claude", kind: "claude-hook", file: ".claude/settings.json", event: "SessionEnd", runner: "node" });
    expect(readFileSync(join(REPO, String(entry!["script"])), "utf8")).toContain('"rite", "keep", "if-due=true"');
  });

  // ── THE HOUSE OWNS ITS HOOKS FOLDER: a hook file names no script there that no entry declares for it ──────────────
  const HOOKS = "packages/lares-cli/.claude-plugin/hooks";
  const STRAY = "lares-stray-hook.sh";
  /**
   * A scratch home whose three hook files name scripts under the house's hooks folder that no entry declares, each beside
   * another hand's command; `lares-unlisted-hook.sh` stands in for any script at all, one no carrier names.
   */
  function plantStrays(native: string, root: string): void {
    const under = (name: string): string => `${root}/${HOOKS}/${name}`;
    writeFileSync(join(native, ".claude/settings.json"), `${JSON.stringify({
      model: "m",
      hooks: {
        Stop: [{ hooks: [{ type: "command", command: `bash "${under(STRAY)}"`, timeout: 30 }, { type: "command", command: "my-own-stop" }] }],
        SessionEnd: [{ hooks: [{ type: "command", command: `bash "${under(STRAY)}"`, timeout: 60 }] }],
        SessionStart: [{ hooks: [{ type: "command", command: `bash /old/clone/${HOOKS}/lares-wake-hook.sh` }] }],
        Notification: [{ matcher: "idle", hooks: [{ type: "command", command: "node", args: [under("lares-unlisted-hook.sh")] }, { type: "command", command: "bash /opt/mine/hooks/lares-notes.sh" }] }],
      },
    }, null, 2)}\n`);
    writeFileSync(join(native, ".codex/config.toml"),
      `model = "m"\n\n[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = ${JSON.stringify(under(STRAY))}\ntimeout = 60\n\n[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = "my-own-stop"\n`);
    mkdirSync(join(native, ".copilot/hooks"), { recursive: true });
    writeFileSync(join(native, ".copilot/hooks/lares.json"),
      `${JSON.stringify({ version: 1, hooks: { sessionEnd: [{ type: "command", bash: under(STRAY), timeoutSec: 60 }, { type: "command", bash: "my-own-end" }] } }, null, 2)}\n`);
  }
  const OWNED = ["claude.hooks-owned", "codex.hooks-owned", "copilot.hooks-owned"];

  it("a hook file that names a house hook script no entry declares reads as drift by script, and the wake's line names the cure", () => {
    const root = clone();
    const h = homes();
    plantStrays(h.native, root);
    const entries = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
    const owned = OWNED.map((id) => entries.find((r) => r.id === id)!);
    expect(owned.map((r) => r?.state)).toEqual(["drift", "drift", "drift"]);
    expect(owned[0]!.lifts).toEqual([STRAY, "lares-unlisted-hook.sh", "lares-wake-hook.sh"]);
    expect(owned[0]!.detail).toBe(`names house hook script(s) no entry declares (${STRAY}, lares-unlisted-hook.sh, lares-wake-hook.sh); tend lifts each`);
    expect(owned[1]!.lifts).toEqual([STRAY]);
    expect(owned[2]!.lifts).toEqual([STRAY]);
    expect(briefLine(entries)).toMatch(/; 3 item\(s\) name a house hook script no entry declares: claude\.hooks-owned, codex\.hooks-owned, copilot\.hooks-owned \(lares home tend lifts each\)$/);
  });

  it("a tend lifts every such command under any event, keeps each other hand's command, and a second tend writes nothing", async () => {
    const root = clone();
    const h = homes();
    plantStrays(h.native, root);
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
    const before = read(items(), l);
    const r = await tend(items(), l);
    const settings = JSON.parse(readFileSync(join(h.native, ".claude/settings.json"), "utf8"));
    for (const gone of [STRAY, "lares-wake-hook.sh", "lares-unlisted-hook.sh"]) expect(JSON.stringify(settings), gone).not.toContain(gone);
    // The other hand's Stop command stays; the house's own true-up seats beside it, bare (it resolves its pet per session).
    expect(settings.hooks.Stop).toEqual([
      { hooks: [{ type: "command", command: "my-own-stop" }] },
      { hooks: [{ type: "command", command: "node", args: [`${root}/packages/lares-cli/.claude-plugin/hooks/lares-true-up-hook.mjs`], timeout: 11 }] },
    ]);
    // The stray leaves SessionEnd, and the house's own keep and hum hooks stand there.
    expect(settings.hooks.SessionEnd).toEqual([{ hooks: [{ type: "command", command: "node", args: [`${root}/${HOOKS}/lares-keep-hook.mjs`], timeout: 10 }] }, { hooks: [{ type: "command", command: "node", args: [`${root}/${HOOKS}/lares-hum-hook.mjs`], timeout: 10 }] }]);
    // CONTROL: a command of another hand that names no script under the house's folder never moves, its matcher with it.
    expect(settings.hooks.Notification).toEqual([{ matcher: "idle", hooks: [{ type: "command", command: "bash /opt/mine/hooks/lares-notes.sh" }] }]);
    expect(settings.model).toBe("m");
    // The entries' own hooks stand: the wake at SessionStart, where the undeclared one stood.
    expect(JSON.stringify(settings.hooks.SessionStart)).toContain(`${root}/${HOOKS}/lares-wake-hook.mjs`);
    const toml = readFileSync(join(h.native, ".codex/config.toml"), "utf8");
    expect(toml).not.toContain(STRAY);
    expect(toml).toContain('command = "my-own-stop"');
    const copilot = JSON.parse(readFileSync(join(h.native, ".copilot/hooks/lares.json"), "utf8"));
    // Another hand's command stands, the house's own hum (copilot.hum-exit) seated beside it.
    expect(copilot.hooks.sessionEnd[0]).toEqual({ type: "command", bash: "my-own-end" });
    expect(copilot.hooks.sessionEnd.slice(1).map((c: { bash: string }) => c.bash)).toEqual([expect.stringMatching(/lares-hum-hook\.mjs" --summoned sessionEnd$/)]);
    expect(liftedLines(before, r.entries)).toEqual([
      `  lifted ${STRAY}, lares-unlisted-hook.sh, lares-wake-hook.sh from ${join(h.native, ".claude/settings.json")} (claude.hooks-owned)`,
      `  lifted ${STRAY} from ${join(h.native, ".codex/config.toml")} (codex.hooks-owned)`,
      `  lifted ${STRAY} from ${join(h.native, ".copilot/hooks/lares.json")} (copilot.hooks-owned)`,
    ]);
    const after = read(items(), l);
    expect(OWNED.map((id) => after.find((x) => x.id === id)!.state)).toEqual(["aligned", "aligned", "aligned"]);
    expect(briefLine(after)).not.toContain("no entry declares");
    const second = await tend(items(), l);
    expect(second.wrote).toEqual([]);
    expect(liftedLines(after, second.entries)).toEqual([]);
  });

  it("a tend lifts a retired seat: a declared script under an event no entry names, keeping each other hand's command, and a second tend writes nothing", async () => {
    const root = clone();
    const h = homes();
    const hear = `${root}/${HOOKS}/lares-hear-hook.mjs`;
    mkdirSync(join(h.native, ".codex"), { recursive: true });
    writeFileSync(join(h.native, ".codex/config.toml"),
      `[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = ${JSON.stringify(`node "${hear}"`)}\ntimeout = 20\n\n[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = "my-own-stop"\n`);
    mkdirSync(join(h.native, ".claude"), { recursive: true });
    writeFileSync(join(h.native, ".claude/settings.json"), JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: `node "${hear}"` }] }] } }));
    const l = ledger();
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
    const owned = () => read(items(), l).filter((r) => r.id === "codex.hooks-owned" || r.id === "claude.hooks-owned");
    expect(owned().map((r) => r.state)).toEqual(["drift", "drift"]);
    await tend(items(), l);
    const toml = readFileSync(join(h.native, ".codex/config.toml"), "utf8");
    const stops = [...toml.matchAll(/^\[\[hooks\.Stop\.hooks\]\]\n(?:[^\[\n].*\n)*/gm)].map((m) => m[0]).join("");
    expect(stops).not.toContain("lares-hear-hook.mjs");
    expect(toml).toContain('command = "my-own-stop"');
    // The hearing still stands under the events an entry names.
    expect(toml).toContain("lares-hear-hook.mjs");
    expect(readFileSync(join(h.native, ".claude/settings.json"), "utf8")).not.toContain("lares-hear-hook.mjs");
    expect(owned().map((r) => r.state)).toEqual(["aligned", "aligned"]);
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("a fresh home takes nothing from the rule: its entries read aligned, and no hook file it lacked appears", async () => {
    const root = clone();
    const h = homes();
    const l = ledger();
    const first = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l);
    expect(OWNED.map((id) => first.find((x) => x.id === id)!.state)).toEqual(["aligned", "aligned", "aligned"]);
    await tend(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), l);
    // Every hand takes the same hospitality: Copilot's hook file holds the declared wake, hearing and hum alone.
    expect(Object.keys(JSON.parse(readFileSync(join(h.native, ".copilot/hooks/lares.json"), "utf8")).hooks).sort()).toEqual(["postToolUse", "preCompact", "sessionEnd", "sessionStart", "userPromptSubmitted"]);
    // Codex takes the declared wake (codex.om-hook), the hearing (codex.hear-*), the hum (codex.hum-*) and their trust records; no
    // other hook appears.
    expect(readFileSync(join(h.native, ".codex/config.toml"), "utf8")).not.toMatch(/hooks\.(?!PreToolUse|SessionStart|PostToolUse|UserPromptSubmit|Stop|SessionEnd|PostCompact|state\.)/);
  });

  it("Codex: a block that shares an undeclared house hook with another command reads foreign, never stripped", () => {
    const root = clone();
    const h = homes();
    const mixed = `[[hooks.Stop]]\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = "${root}/${HOOKS}/${STRAY}"\n\n[[hooks.Stop.hooks]]\ntype = "command"\ncommand = "mine.sh"\n`;
    writeFileSync(join(h.native, ".codex/config.toml"), mixed);
    const entry = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger()).find((r) => r.id === "codex.hooks-owned")!;
    expect(entry.state).toBe("foreign");
    expect(entry.detail).toMatch(/shares a house hook script no entry declares/);
  });

  it("the live carrier names the house's hooks folder, and every script a home entry names stands in the tree under it", () => {
    const d = declared(REPO);
    const missing = d.home.filter((s) => typeof (s["script"] ?? s["target"]) === "string" && !existsSync(join(REPO, String(s["script"] ?? s["target"]))));
    expect(missing.map((s) => s.id)).toEqual([]);
    expect(d.hooks).toBe(HOOKS);
    expect(d.home.filter((s) => typeof s["script"] === "string" && !String(s["script"]).startsWith(`${d.hooks}/`)).map((s) => s.id)).toEqual([]);
    expect(d.home.filter((s) => /-hooks-owned$/.test(s.kind)).map((s) => s.id)).toEqual(OWNED);
  });

  it("every script in the house's hooks folder stands declared by a home or repo entry, or loaded by one an entry declares", () => {
    const d = declared(REPO);
    // A repo entry names its script by its file name alone (`lares-arm-hook.mjs`, the arm's breath the checkout seats).
    const held = [...d.home, ...d.repo].filter((s) => typeof s["script"] === "string").map((s) => String(s["script"]).split("/").at(-1)!).filter((h) => existsSync(join(REPO, d.hooks, h)));
    const loaded = (name: string): boolean => held.some((h) => readFileSync(join(REPO, d.hooks, h), "utf8").includes(name));
    const scripts = readdirSync(join(REPO, d.hooks)).filter((f) => f !== "hooks.json");
    // The guest MemPalace scripts stand undeclared until the operator's own first run of `lares rite mempalace`; once the
    // catalog declares them, this list reads empty of effect.
    const awaiting = ["lares-mempalace-core.mjs", "lares-mempalace-stop-hook.mjs", "lares-mempalace-session-end-hook.mjs", "lares-mempalace-precompact-hook.mjs"];
    expect(scripts.filter((f) => !held.includes(f) && !loaded(f) && !awaiting.includes(f))).toEqual([]);
  });

  it("a host whose home stands absent reads absent; a seat whose MCP pieces stand absent reads unreachable", () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "bare-"));
    const entries = read(homeItems({ repo: root, homes: { native, windows: null }, mcp: null, claudeCli: false }), ledger());
    expect(entries.find((r) => r.id === "codex.mcp-seat")!.state).toBe("absent");
    mkdirSync(join(native, ".copilot"));
    const again = read(homeItems({ repo: root, homes: { native, windows: null }, mcp: null, claudeCli: false }), ledger());
    expect(again.find((r) => r.id === "copilot.mcp-seat")!.state).toBe("unreachable");
  });

  it("the seed rule refuses a same-named file the house never wrote", () => {
    const root = clone();
    symlinkSync(`../${declared(REPO).seed}`, (mkdirSync(join(root, ".claude"), { recursive: true }), join(root, ".claude/noosphere-boot")));
    const h = homes();
    mkdirSync(join(h.native, ".claude/rules"), { recursive: true });
    writeFileSync(join(h.native, ".claude/rules/lares-seed-seat.md"), "the operator's own words\n");
    const entries = read(homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false }), ledger());
    expect(entries.find((r) => r.id === "claude.seed-rule")!.state).toBe("foreign");
  });
});

describe("json-includes keeps every member of a list at a dotted key path, and every other entry stands", () => {
  const ALLOW = ["permissions", "allow"];
  const DOORS = ["Bash(lares:*)", "mcp__lares__*"];

  it("a nested list absent takes every value; a second pass writes nothing", () => {
    const f = jsonIncludes(ALLOW, DOORS);
    const once = f('{"model": "m"}\n')!;
    expect(JSON.parse(once)).toEqual({ model: "m", permissions: { allow: DOORS } });
    expect(f(once)).toBe(once);
    expect(JSON.parse(f(null)!)).toEqual({ permissions: { allow: DOORS } });
  });

  it("an operator's own entries stand in their places, and only the missing values append", () => {
    const f = jsonIncludes(ALLOW, DOORS);
    const held = '{"permissions": {"allow": ["Bash(git:*)", "mcp__lares__*"], "deny": ["Bash(rm:*)"], "defaultMode": "auto"}}';
    const o = JSON.parse(f(held)!);
    expect(o.permissions).toEqual({ allow: ["Bash(git:*)", "mcp__lares__*", "Bash(lares:*)"], deny: ["Bash(rm:*)"], defaultMode: "auto" });
    // CONTROL: every value held already moves no byte.
    const full = '{"permissions":{"allow":["mcp__lares__*","x","Bash(lares:*)"]}}';
    expect(f(full)).toBe(full);
  });

  it("a top-level key reads as a path of one, as the repo's exclude entry names it", () => {
    const f = jsonIncludes(["claudeMdExcludes"], ["**/a.md"]);
    expect(JSON.parse(f('{"claudeMdExcludes": ["b"]}')!)).toEqual({ claudeMdExcludes: ["b", "**/a.md"] });
  });

  it("a foreign shape on the path refuses and moves no byte: a scalar where the object stands, an object where the list stands", () => {
    const foreign = jsonListForeign(ALLOW);
    for (const cur of ['{"permissions": "all"}', '{"permissions": {"allow": "Bash(*)"}}', '{"permissions": []}', "[1]", "{not json"]) {
      expect(foreign(cur), cur).not.toBeNull();
      expect(jsonIncludes(ALLOW, DOORS)(cur), cur).toBe(cur);
    }
    // CONTROL: an absent file, an empty object and an absent list read as the house's to write.
    for (const cur of [null, "{}", '{"permissions": {}}', '{"permissions": {"allow": []}}']) expect(foreign(cur), String(cur)).toBeNull();
  });

  it("the home entries keep Claude's doors open and the host acts the house's gates never see shut, in every home, the Windows profile included", async () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "home-"));
    const windows = mkdtempSync(join(dir, "win-"));
    for (const d of [".claude", ".codex", ".copilot", ".local/bin"]) mkdirSync(join(native, d), { recursive: true });
    mkdirSync(join(windows, ".claude"));
    writeFileSync(join(native, ".claude/settings.json"), '{"permissions": {"allow": ["Bash(git:*)"], "deny": ["Bash(rm -rf:*)"]}, "model": "m"}\n');
    const h = { native, windows };
    const items = () => homeItems({ repo: root, homes: h, mcp: MCP, claudeCli: false });
    const l = ledger();
    const ids = ["claude.doors-allow", "claude.host-acts-deny", "claude.host-acts-ask", "claude.doors-allow@windows", "claude.host-acts-deny@windows", "claude.host-acts-ask@windows"];
    const before = read(items(), l);
    expect(ids.map((id) => before.find((r) => r.id === id)?.state)).toEqual(ids.map(() => "drift"));
    await tend(items(), l);
    const d = declared(REPO);
    const listOf = (id: string): string[] => d.home.find((s) => s.id === id)!["values"] as string[];
    for (const home of [native, windows]) {
      const o = JSON.parse(readFileSync(join(home, ".claude/settings.json"), "utf8"));
      expect(o.permissions.allow).toEqual(expect.arrayContaining(listOf("claude.doors-allow")));
      expect(o.permissions.deny).toEqual(expect.arrayContaining(listOf("claude.host-acts-deny")));
      expect(o.permissions.ask).toEqual(expect.arrayContaining(listOf("claude.host-acts-ask")));
    }
    const o = JSON.parse(readFileSync(join(native, ".claude/settings.json"), "utf8"));
    expect(o.permissions.allow[0]).toBe("Bash(git:*)");
    expect(o.permissions.deny[0]).toBe("Bash(rm -rf:*)");
    expect(o.model).toBe("m");
    const after = read(items(), l);
    expect(ids.map((id) => after.find((r) => r.id === id)?.state)).toEqual(ids.map(() => "aligned"));
    expect((await tend(items(), l)).wrote).toEqual([]);
  });

  it("a home whose permissions hold another shape reads foreign, and a tend leaves it as it stands", async () => {
    const root = clone();
    const native = mkdtempSync(join(dir, "home-"));
    mkdirSync(join(native, ".claude"));
    const held = '{"permissions": {"allow": "everything"}}\n';
    writeFileSync(join(native, ".claude/settings.json"), held);
    const items = homeItems({ repo: root, homes: { native, windows: null }, mcp: MCP, claudeCli: false });
    expect(read(items, ledger()).find((r) => r.id === "claude.doors-allow")!.state).toBe("foreign");
    const r = await tend(items, ledger());
    expect(r.refused.length).toBeGreaterThan(0);
    expect(readFileSync(join(native, ".claude/settings.json"), "utf8")).toBe(held);
  });

  it("the live carrier's deny list holds the two hearth acts, their shim spellings and the undo that would drop them, and the ask list the acts the operator keeps a prompt on", () => {
    const valuesOf = (id: string): string[] => declared(REPO).home.find((s) => s.id === id)!["values"] as string[];
    const deny = valuesOf("claude.host-acts-deny");
    for (const v of [
      "Bash(lares reset:*)", "Bash(lares found:*)",
      "Bash(lares home undo:*)", "Bash(lares home *undo*)", "Bash(tools/lares-container.sh reset:*)", "Bash(./tools/lares-container.sh reset:*)",
      "Bash(*lares-container.sh reset*)", "Bash(*lares-container.sh found*)", "Bash(*lares-container.sh * found*)", "Bash(*lares.mjs reset*)",
      "Bash(*/lares reset*)", "Edit(~/.claude/settings.json)", "Write(~/.claude/settings.json)",
    ]) expect(deny, v).toContain(v);
    const ask = valuesOf("claude.host-acts-ask");
    for (const v of ["Bash(lares home tend force=true*)", "Bash(lares * undo*)", "Bash(lares down*)", "Bash(lares rite down*)", "Bash(lares vessel stop*)", "Bash(lares vessel release*)", "Bash(lares rebuild*)"]) {
      expect(ask, v).toContain(v);
    }
    expect(valuesOf("claude.doors-allow")).toEqual(["Bash(lares:*)", "mcp__lares__*"]);
  });
});

describe("verify reads what the host loaded", () => {
  const seed = "/c/bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem";
  it("one load of one real path holds; two loads red; a compact reload never counts", () => {
    expect(judgeLoads([{ session_id: "s", file_path: seed, load_reason: "include", cwd: "/c" }], "home", "/c").ok).toBe(true);
    expect(judgeLoads([{ session_id: "s", file_path: seed, load_reason: "include" }, { session_id: "s", file_path: "/w/bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", load_reason: "include" }], "home", "/c").ok).toBe(false);
    expect(judgeLoads([{ session_id: "s", file_path: seed, load_reason: "include" }, { session_id: "s", file_path: seed, load_reason: "compact" }], "home", "/c").ok).toBe(true);
  });
  it("no session in the log reads unverified", () => {
    expect(judgeLoads([], "home", "/c").ok).toBe(false);
  });
  it("the repo radius reads the latest session inside the checkout", () => {
    const r = judgeLoads([
      { session_id: "in", file_path: seed, load_reason: "include", cwd: REPO },
      { session_id: "out", file_path: "/x/CLAUDE.md", load_reason: "session_start", cwd: "/elsewhere" },
    ], "repo", REPO);
    expect(r.ok).toBe(true);
  });
  it("the seed's final hash reads off its last block-check line", () => {
    expect(finalHash(readFileSync(join(REPO, declared(REPO).seed), "utf8"))).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });
});

describe("the carrier", () => {
  it("parses whole, and every item names a kind the engine knows", () => {
    const d = declared(REPO);
    expect(d.repo.length).toBeGreaterThan(5);
    expect(d.home.length).toBeGreaterThan(10);
    expect(() => repoItems(REPO, d)).not.toThrow();
    expect(() => homeItems({ repo: REPO, homes: { native: dir, windows: null }, mcp: null, claudeCli: false }, d)).not.toThrow();
  });
});

describe("the brief line", () => {
  it("prints one line with no terminal, the way the wake hook reads it", () => {
    // The exit reads the clone's own state (an untended clone's git config reads drift); the line's shape holds either way.
    const r = spawnSync("node", [join(REPO, "packages/lares-cli/dist/src/bin/lares.js"), "repo", "read", "brief=true"], { encoding: "utf8", cwd: REPO });
    expect([0, 1]).toContain(r.status);
    const out = r.stdout;
    expect(out.trim().split("\n")).toHaveLength(1);
    expect(out).toMatch(/^reality tunnel: /);
    // A cold spawn of the built CLI (two seconds on an idle floor): beside another heavy run the default 5 s clock runs out first.
  });
});

describe("the brief line's count", () => {
  const entry = (id: string, state: Entry["state"], touched = false): Entry => ({ id, state, touched, path: `/h/${id}`, detail: "", radius: "home" } as unknown as Entry);

  it("counts drift alone as off the tunnel; an entry touched since the house wrote it and still aligned reads apart", () => {
    const line = briefLine([entry("a", "aligned", true), entry("b", "aligned", true), entry("c", "aligned")]);
    expect(line).not.toMatch(/off the tunnel/);
    expect(line).toBe("reality tunnel: every item holds (2 aligned item(s) rewritten by another hand since the house wrote them: a, b)");
    // CONTROL: real drift counts, and a touched entry that drifted counts once, as drift.
    expect(briefLine([entry("a", "drift", true), entry("b", "foreign"), entry("c", "unreachable"), entry("d", "aligned", true), entry("e", "aligned")]))
      .toBe("reality tunnel: 3 item(s) off the tunnel — a, b, c (lares home read); 1 aligned item(s) rewritten by another hand since the house wrote them: d");
    expect(briefLine([entry("e", "aligned")])).toBe("reality tunnel: every item holds");
  });

  it("names the read of the radius that printed it: lares repo read for the checkout, lares home read for the home", () => {
    const off = [entry("git.merge-driver", "drift"), entry("c", "aligned")];
    expect(briefLine(off, "repo")).toBe("reality tunnel: 1 item(s) off the tunnel — git.merge-driver (lares repo read)");
    // CONTROL: the home radius, named or left to its default, keeps its own read.
    expect(briefLine(off, "home")).toBe("reality tunnel: 1 item(s) off the tunnel — git.merge-driver (lares home read)");
    expect(briefLine(off)).toBe("reality tunnel: 1 item(s) off the tunnel — git.merge-driver (lares home read)");
  });

  it("names an entry the house once wrote whose host now stands absent here: apart from drift, never dropped from the line", () => {
    const line = briefLine([entry("gone", "absent", true), entry("c", "aligned")]);
    expect(line).toBe("reality tunnel: every item holds (1 item(s) the house once wrote, changed since, on a host now absent here: gone)");
    // Beside real drift and a rewritten aligned entry, each reads in its own clause and the off count holds drift alone.
    expect(briefLine([entry("a", "drift"), entry("d", "aligned", true), entry("gone", "absent", true)]))
      .toBe("reality tunnel: 1 item(s) off the tunnel — a (lares home read); 1 aligned item(s) rewritten by another hand since the house wrote them: d; 1 item(s) the house once wrote, changed since, on a host now absent here: gone");
    // CONTROL: an absent host the house never wrote (or left as it wrote it) draws no word.
    expect(briefLine([entry("never", "absent"), entry("c", "aligned")])).toBe("reality tunnel: every item holds");
  });
});

describe("the cold reader's findings, each a red first", () => {
  const free = { release: async (): Promise<void> => {} };
  const file = (p: string, what: Partial<Item>): Item => ({ id: `t.${p}`, radius: "home", host: "t", path: join(dir, p), what: p, ...what });

  it("tend reads under the lock: a writer that finished while tend waited keeps its change", async () => {
    const p = join(dir, "s.json");
    writeFileSync(p, '{"a": 1}\n');
    const lock = async (path: string) => { writeFileSync(path, '{"a": 1, "theirs": true}\n'); return free; };
    await tend([file("s.json", { transform: jsonFloor("n", 5), foreign: jsonForeign })], ledger(), { lock });
    expect(JSON.parse(readFileSync(p, "utf8"))).toEqual({ a: 1, theirs: true, n: 5 });
  });

  it("a tend that fails midway still records a generation for what it wrote", async () => {
    const l = ledger();
    mkdirSync(join(dir, "adir"));
    const items = [file("ok.json", { transform: jsonFloor("n", 5) }), file("adir", { transform: () => "x" })];
    await expect(tend(items, l)).rejects.toThrow();
    expect(l.generations().at(-1)?.entries.map((e) => e.path)).toEqual([join(dir, "ok.json")]);
  });

  it("undo refuses a target a hand touched after the tend, and --force takes it", async () => {
    const l = ledger();
    const p = join(dir, "u.json");
    writeFileSync(p, '{"n": 1}\n');
    await tend([file("u.json", { transform: jsonFloor("n", 5) })], l);
    writeFileSync(p, '{"n": 9, "mine": true}\n');
    const r = undo(l);
    expect(r.refused).toEqual([p]);
    expect(readFileSync(p, "utf8")).toBe('{"n": 9, "mine": true}\n');
    undo(l, undefined, { force: true });
    expect(readFileSync(p, "utf8")).toBe('{"n": 1}\n');
  });

  it("an external seat records a snapshot, and undo restores it", async () => {
    const l = ledger();
    let seat: string | null = "old";
    const ext: External = {
      observe: () => ({ aligned: seat === "new", detail: String(seat) }),
      apply: () => { seat = "new"; return { ok: true, detail: "" }; },
      snapshot: () => JSON.stringify(seat),
      restore: (s) => { seat = JSON.parse(s) as string | null; return { ok: true, detail: "" }; },
    };
    const it1 = file("seat", { external: ext });
    await tend([it1], l);
    expect(seat).toBe("new");
    undo(l, undefined, { externals: new Map([[it1.id, ext]]) });
    expect(seat).toBe("old");
  });

  it("--force takes bytes that do not parse, and the ledger keeps them", async () => {
    const l = ledger();
    writeFileSync(join(dir, "bad.json"), "{not json");
    await tend([file("bad.json", { transform: jsonFloor("n", 5), foreign: jsonForeign })], l, { force: true });
    expect(JSON.parse(readFileSync(join(dir, "bad.json"), "utf8"))).toEqual({ n: 5 });
    expect(l.generations().at(-1)?.entries[0]?.prior).toMatchObject({ kind: "file", bytes: "{not json" });
  });

  it("an unreachable piece outranks ordinary drift in the exit", () => {
    expect(exitOf(read([file("d", { transform: () => "x" }), file("u", { unreachable: "no script" })], ledger()))).toBe(EXIT.unreachable);
  });

  it("the Windows profile comes from Windows itself; an unverified guess never stands", () => {
    const real = mkdtempSync(join(dir, "real-"));
    const state = mkdtempSync(join(dir, "state-"));
    expect(windowsProfile({ state, ask: () => real, persist: true })).toBe(real);
    expect(windowsProfile({ state: mkdtempSync(join(dir, "s2-")), ask: () => null })).toBeNull();
    expect(windowsProfile({ state, ask: () => { throw new Error("cached, never asked"); } })).toBe(real);
  });

  it("--staged reads the carrier and the seed the commit carries", async () => {
    const root = clone();
    const l = ledger();
    await tend(repoItems(root), l);
    execFileSync("git", ["-C", root, "add", "-A"]);
    const seedRel = declared(REPO).seed;
    writeFileSync(join(root, seedRel), `${readFileSync(join(root, seedRel), "utf8")}\nunstaged\n`);
    await tend(repoItems(root), l);
    execFileSync("git", ["-C", root, "add", ".claude/agents"]);
    const show = (rel: string): string | null => { try { return execFileSync("git", ["-C", root, "show", `:${rel}`], { encoding: "utf8" }); } catch { return null; } };
    const entries = read(repoItems(root, declared(root, show), show), l, indexReader(root));
    const scouts = entries.filter((r) => /scout/.test(r.id));
    expect(scouts.map((r) => r.id).sort()).toEqual(["claude.scout-explore", "claude.scout-plan"]);
    expect(scouts.every((r) => r.state === "drift")).toBe(true);
  });

  it("verify fails when a probe's host does not answer", () => {
    const v = verifyLoads({ door: "repo", repo: REPO, probe: true, entries: [{ session_id: "s", file_path: join(REPO, declared(REPO).seed), load_reason: "include", cwd: REPO }], probes: () => [{ ok: true, line: "claude ✓" }, { ok: false, line: "codex: does not answer" }] });
    expect(v.ok).toBe(false);
  });
});

describe("the second cold reader's findings, each a red first", () => {
  const file = (p: string, what: Partial<Item>): Item => ({ id: `t.${p}`, radius: "home", host: "t", path: join(dir, p), what: p, ...what });

  it("two tends in one radius serialize: neither loses the other's write or its generation", async () => {
    const l = ledger();
    const order: string[] = [];
    let held = false;
    const radiusLock = async () => {
      while (held) await new Promise((r) => setTimeout(r, 5));
      held = true; order.push("in");
      return { release: async () => { order.push("out"); held = false; } };
    };
    await Promise.all([
      tend([file("c.toml", { transform: (c) => `${c ?? ""}a = 1\n` })], l, { radiusLock }),
      tend([file("c.toml", { transform: (c) => (c ?? "").includes("b =") ? c : `${c ?? ""}b = 2\n` })], l, { radiusLock }),
    ]);
    expect(order).toEqual(["in", "out", "in", "out"]);
    expect(l.generations().map((g) => g.gen)).toEqual([1, 2]);
  });

  it("tend keeps a target's mode, and undo puts the prior mode back", async () => {
    const l = ledger();
    const p = join(dir, "secret.json");
    writeFileSync(p, '{"n": 1}\n', { mode: 0o600 });
    chmodSync(p, 0o600);
    await tend([file("secret.json", { transform: jsonFloor("n", 5) })], l);
    expect(statSync(p).mode & 0o777).toBe(0o600);
    undo(l);
    expect(statSync(p).mode & 0o777).toBe(0o600);
  });

  it("an external undo refuses a seat a hand changed after the tend", async () => {
    const l = ledger();
    let seat: string | null = "old";
    const ext: External = {
      observe: () => ({ aligned: seat === "new", detail: "" }),
      apply: () => { seat = "new"; return { ok: true, detail: "" }; },
      snapshot: () => JSON.stringify(seat),
      restore: (s) => { seat = JSON.parse(s) as string | null; return { ok: true, detail: "" }; },
    };
    const it1 = file("seat", { external: ext });
    await tend([it1], l);
    seat = "hand-set";
    expect(undo(l, undefined, { externals: new Map([[it1.id, ext]]) }).refused).toEqual([it1.path]);
    expect(seat).toBe("hand-set");
  });

  it("a host that fails its apply reads unreachable, never drift", async () => {
    const ext: External = {
      observe: () => ({ aligned: false, detail: "" }), apply: () => ({ ok: false, detail: "claude does not answer" }),
      snapshot: () => "null", restore: () => ({ ok: true, detail: "" }),
    };
    const r = await tend([file("seat", { external: ext })], ledger());
    expect(r.failed.map((f) => f.detail)).toEqual(["claude does not answer"]);
  });

  it("reading the homes asks Windows but writes no cache; tending keeps it", () => {
    const state = mkdtempSync(join(dir, "state-"));
    const real = mkdtempSync(join(dir, "real-"));
    expect(windowsProfile({ state, ask: () => real, persist: false })).toBe(real);
    expect(existsSync(join(state, "windows-profile"))).toBe(false);
    windowsProfile({ state, ask: () => real, persist: true });
    expect(existsSync(join(state, "windows-profile"))).toBe(true);
  });

  it("verify judges the newest session, not the one that logged last, and only this tree's seed", () => {
    const seed = join(REPO, declared(REPO).seed);
    const entries = [
      { session_id: "old", file_path: seed, load_reason: "include", cwd: REPO },
      { session_id: "new", file_path: "/elsewhere/bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", load_reason: "include", cwd: REPO },
      { session_id: "old", file_path: join(REPO, "x/CLAUDE.md"), load_reason: "nested_traversal", cwd: REPO },
    ];
    const v = judgeLoads(entries, "repo", REPO, [seed]);
    expect(v.lines[0]).toContain("session new");
    expect(v.ok).toBe(false);
  });
});

describe("the pre-commit gate cannot be staged away", () => {
  it("a commit that stages the gate's deletion beside the carrier refuses", () => {
    const root = mkdtempSync(join(dir, "hook-"));
    execFileSync("git", ["init", "-q", root]);
    mkdirSync(join(root, ".githooks"), { recursive: true });
    writeFileSync(join(root, ".githooks/pre-commit"), readFileSync(join(REPO, ".githooks/pre-commit"), "utf8"), { mode: 0o755 });
    mkdirSync(join(root, dirname(CARRIER)), { recursive: true });
    writeFileSync(join(root, CARRIER), "carrier\n");
    execFileSync("git", ["-C", root, "add", CARRIER]);
    let refused = false;
    try { execFileSync(join(root, ".githooks/pre-commit"), { cwd: root, stdio: "pipe" }); } catch (e) { refused = /reality-tunnel carrier/.test(String((e as { stderr?: Buffer }).stderr)); }
    expect(refused).toBe(true);
  });
  it("CONTROL: a tree that carries neither the carrier nor the gate passes the gate's branch", () => {
    const root = mkdtempSync(join(dir, "hook-"));
    execFileSync("git", ["init", "-q", root]);
    mkdirSync(join(root, ".githooks"), { recursive: true });
    writeFileSync(join(root, ".githooks/pre-commit"), readFileSync(join(REPO, ".githooks/pre-commit"), "utf8"), { mode: 0o755 });
    writeFileSync(join(root, "x.txt"), "x");
    execFileSync("git", ["-C", root, "add", "x.txt"]);
    expect(String(execFileSync(join(root, ".githooks/pre-commit"), { cwd: root, encoding: "utf8" }))).toContain("repo-tunnel-staged.sh — that gate does not apply here");
  });
});

describe("the staged gate asks for a build only when a commit stages the seat", () => {
  /** A scratch repo carrying the real carrier and gate, its staged paths named, read with no CLI built (or the CLI `lares` names). */
  function gate(stage: readonly string[], lares?: string): { code: number; err: string; root: string } {
    const root = mkdtempSync(join(dir, "gate-"));
    execFileSync("git", ["init", "-q", root]);
    mkdirSync(join(root, "tools"), { recursive: true });
    writeFileSync(join(root, "tools/repo-tunnel-staged.sh"), readFileSync(join(REPO, "tools/repo-tunnel-staged.sh"), "utf8"), { mode: 0o755 });
    writeFileSync(join(root, "tools/staged-lares.sh"), readFileSync(join(REPO, "tools/staged-lares.sh"), "utf8"), { mode: 0o755 });
    mkdirSync(join(root, dirname(CARRIER)), { recursive: true });
    writeFileSync(join(root, CARRIER), readFileSync(join(REPO, CARRIER), "utf8"));
    execFileSync("git", ["-C", root, "add", CARRIER]);
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--no-verify", "-m", "carrier"]);
    for (const f of stage) {
      mkdirSync(join(root, dirname(f)), { recursive: true });
      writeFileSync(join(root, f), `${f}\n`);
      execFileSync("git", ["-C", root, "add", f]);
    }
    try {
      execFileSync(join(root, "tools/repo-tunnel-staged.sh"), { cwd: root, stdio: "pipe", env: { ...process.env, LARES_BIN: lares ?? join(root, "no-such-cli.js") } });
      return { code: 0, err: "", root };
    } catch (e) {
      const x = e as { status?: number; stderr?: Buffer };
      return { code: x.status ?? -1, err: String(x.stderr ?? ""), root };
    }
  }

  it("a commit that stages none of the seat's paths passes without a build", () => {
    expect(gate(["docs/notes.md", "packages/x/src/y.ts"]).code).toBe(0);
  });

  it.each([["CLAUDE.md"], [declared(REPO).seed], [".claude/agents/Explore.md"], ["AGENTS.override.md"]])(
    "a commit that stages %s refuses without a build, naming the build", (f) => {
      const r = gate([f]);
      expect(r.code).toBe(1);
      expect(r.err).toMatch(/no CLI could start/);
    });

  it("CONTROL: a commit that edits the carrier itself refuses without a build", () => {
    const r = gate([CARRIER]);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/no CLI could start/);
  });

  it("a CLI that lives in another checkout reads the committing repository, and the refusal names the tree it read", () => {
    // The borrowed CLI stands outside the committing repo; it records its argv and answers drift, judging the root it was handed.
    const elsewhere = mkdtempSync(join(dir, "elsewhere-"));
    const argvAt = join(elsewhere, "argv.json");
    const cli = join(elsewhere, "lares.js");
    writeFileSync(cli, [
      `const fs = require("node:fs");`,
      `const argv = process.argv.slice(2);`,
      `if (argv[0] === "help") process.exit(0);`,
      `fs.writeFileSync(${JSON.stringify(argvAt)}, JSON.stringify(argv));`,
      `const named = argv.find((a) => a.startsWith("root="));`,
      `const root = named === undefined ? ${JSON.stringify(elsewhere)} : named.slice(5);`,
      `process.stdout.write(JSON.stringify({ ok: false, data: { radius: "repo", root, entries: [{ state: "drift", id: "claude.import", detail: "d" }], exit: 1 } }) + "\\n");`,
      `process.exit(1);`,
    ].join("\n"));
    const r = gate(["CLAUDE.md"], cli);
    const top = realpathSync(r.root);
    const argv = JSON.parse(readFileSync(argvAt, "utf8")) as string[];
    expect(argv.slice(0, 3)).toEqual(["repo", "read", "staged=true"]);
    expect(argv).toContain(`root=${top}`);
    expect(r.code).toBe(1);
    expect(r.err).toContain(`read the staged seat of ${top}`);
  });
});

describe("the repo door keeps the checkout --root names", () => {
  /** A second repository whose index carries the carrier and the seed: a checkout this CLI does not live in. */
  function second(): string {
    const root = clone();
    execFileSync("git", ["-C", root, "add", CARRIER, declared(REPO).seed]);
    return root;
  }

  it("the staged items of a named root rest under that root, never under the checkout the CLI lives in", () => {
    const root = second();
    const { items, root: read } = itemsFor("repo", true, false, null, root);
    expect(read).toBe(root);
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) expect(i.path.startsWith(root)).toBe(true);
  });

  it("`repo read --staged --root <dir>` names the root it read in its answer", async () => {
    const root = second();
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { out.push(String(chunk)); return true; });
    try { await cmdTunnelDoor("repo", parseArgs(["repo", "read", "staged=true", `root=${root}`, "json=true"])); }
    finally { vi.restoreAllMocks(); }
    const answer = JSON.parse(out.join("")) as { data: { root: string; entries: Entry[] } };
    expect(answer.data.root).toBe(resolve(root));
    for (const r of answer.data.entries) expect(r.path.startsWith(root)).toBe(true);
  });

  it("CONTROL: no --root keeps the checkout the CLI lives in", () => {
    expect(resolve(itemsFor("repo", true).root)).toBe(resolve(REPO));
  });

  it("--root names no directory: usage, with the cure", async () => {
    const said: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { said.push(a.join(" ")); });
    try { expect(await cmdTunnelDoor("repo", parseArgs(["repo", "read", `root=${join(dir, "no-such-tree")}`]))).toBe(EXIT.usage); }
    finally { vi.restoreAllMocks(); }
    expect(said.join("\n")).toContain("git rev-parse --show-toplevel");
  });
});

describe("the lock holds on any path length", () => {
  it("a target path longer than a socket name allows still locks and releases", async () => {
    const deep = join(dir, "a".repeat(60), "b".repeat(60), "ledger");
    const held = await radiusLock(deep);
    await held.release();
    const again = await radiusLock(deep);
    await again.release();
  });
});

describe("home item selection", () => {
  it("tends and reads only named items, and refuses unknown ids before writing", async () => {
    const home = join(dir, "home");
    mkdirSync(join(home, ".codex"), { recursive: true });
    mkdirSync(join(home, ".claude"), { recursive: true });
    const codex = join(home, ".codex", "AGENTS.md");
    const claude = join(home, ".claude", "settings.json");
    writeFileSync(codex, "my instructions\n");
    writeFileSync(claude, '{"mine":true}\n');
    vi.stubEnv("HOME", home);
    vi.stubEnv("LAR_ROOT", join(home, "house"));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await cmdTunnelDoor("home", parseArgs(["home", "tend", "item=codex.home-seedless,missing.item", "yes=true"]))).toBe(EXIT.usage);
      expect(error.mock.calls.flat().join(" ")).toContain('"missing.item"');
      expect(error.mock.calls.flat().join(" ")).toContain("claude.handback-hook");
      expect(readFileSync(codex, "utf8")).toBe("my instructions\n");
      expect(await cmdTunnelDoor("home", parseArgs(["home", "tend", "item=codex.home-seedless", "yes=true"]))).toBe(EXIT.aligned);
      expect(readFileSync(codex, "utf8")).toContain("lares spirit hum");
      expect(readFileSync(claude, "utf8")).toBe('{"mine":true}\n');
      log.mockClear();
      expect(await cmdTunnelDoor("home", parseArgs(["home", "read", "item=codex.home-seedless"]))).toBe(EXIT.aligned);
      expect(log.mock.calls.flat().join(" ")).toContain("codex.home-seedless");
      expect(log.mock.calls.flat().join(" ")).not.toContain("claude.handback-hook");
    } finally {
      log.mockRestore(); error.mockRestore(); vi.unstubAllEnvs();
    }
  });
});

describe("the tunnel's state rests under the house root (lar:///ink-clerk.state-rests.under-the-root)", () => {
  const places = async () => ({ ...(await import("../src/reality-tunnel/places.js")), ...(await import("../src/reality-tunnel/verify.js")) });

  it("LAR_ROOT leads: the ledger and the load log rest in run/, the Windows answer in cache/; XDG never stands in", async () => {
    vi.stubEnv("LAR_ROOT", join(dir, "root"));
    vi.stubEnv("LARES_HOUSE", join(dir, "house"));
    vi.stubEnv("XDG_STATE_HOME", join(dir, "xdg"));
    try {
      const p = await places();
      expect(p.homeLedgerDir()).toBe(join(dir, "root", "run", "reality-tunnel", "home"));
      expect(p.loadLogPath()).toBe(join(dir, "root", "run", "reality-tunnel", "loads.jsonl"));
      expect(p.tunnelCacheDir()).toBe(join(dir, "root", "cache", "reality-tunnel"));
    } finally { vi.unstubAllEnvs(); }
  });

  it("on the host, the LARES_HOUSE the shim names stands as the root (the environment, else the surface env file)", async () => {
    const home = join(dir, "home");
    mkdirSync(join(home, ".lares"), { recursive: true });
    writeFileSync(join(home, ".lares", "lares-surface.env"), `LARES_HOUSE=${join(dir, "house")}\n`);
    vi.stubEnv("LAR_ROOT", "");
    vi.stubEnv("LARES_HOUSE", "");
    vi.stubEnv("HOME", home);
    try {
      const p = await places();
      expect(p.hostHouseRoot()).toBe(join(dir, "house"));
      expect(p.homeLedgerDir()).toBe(join(dir, "house", "run", "reality-tunnel", "home"));
    } finally { vi.unstubAllEnvs(); }
  });

  it("no root named refuses HouseRootUnnamed, and readLoads writes nothing under the home", async () => {
    const home = join(dir, "home");
    mkdirSync(home, { recursive: true });
    vi.stubEnv("LAR_ROOT", "");
    vi.stubEnv("LARES_HOUSE", "");
    vi.stubEnv("HOME", home);
    vi.stubEnv("XDG_STATE_HOME", join(dir, "xdg"));
    try {
      const p = await places();
      expect(() => p.homeLedgerDir()).toThrow(/LAR_ROOT names no house root/);
      expect(() => p.loadLogPath()).toThrow(/LAR_ROOT names no house root/);
      expect(() => p.tunnelCacheDir()).toThrow(/LAR_ROOT names no house root/);
      expect(existsSync(join(dir, "xdg"))).toBe(false);
      expect(existsSync(join(home, ".local"))).toBe(false);
    } finally { vi.unstubAllEnvs(); }
  });
});
