/**
 * rite-tend — `lares rite tend` over a fake home and a fake checkout. Every entry plants in scratch directories: no real home,
 * no real clone, no claude CLI. Law: lar:///ha.ka.ba/lares/cli/reality-tunnel
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CARRIER, declared } from "../src/reality-tunnel/catalog.js";
import { riteTend, tendReport, type TendPorts } from "../src/commands/rite-tend.js";
import { guestConfigPath, modelDir, type MempalacePorts } from "../src/commands/rite-mempalace.js";
import { Ledger } from "../src/reality-tunnel/engine.js";
import { parseArgs } from "../src/parse-args.js";

const REPO = join(import.meta.dirname, "..", "..", "..");
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "rite-tend-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

/** A scratch checkout carrying the carrier, the seed and the hook scripts the entries aim at, and a scratch home beside it. */
function world(): TendPorts {
  const repo = mkdtempSync(join(dir, "clone-")), native = mkdtempSync(join(dir, "home-"));
  for (const rel of [CARRIER, declared(REPO).seed]) {
    mkdirSync(join(repo, dirname(rel)), { recursive: true });
    writeFileSync(join(repo, rel), readFileSync(join(REPO, rel), "utf8"));
  }
  for (const s of declared(REPO).home) {
    const script = s["script"] ?? s["target"] ?? s["tool"];
    if (typeof script === "string") { mkdirSync(join(repo, dirname(script)), { recursive: true }); writeFileSync(join(repo, script), "#\n"); }
  }
  execFileSync("git", ["init", "-q", repo]);
  mkdirSync(join(native, ".codex"), { recursive: true });
  return { repo, homes: { native, windows: null }, homeLedger: mkdtempSync(join(dir, "hl-")), repoLedger: mkdtempSync(join(dir, "rl-")), claudeCli: false, mcp: { command: "/usr/bin/python3", args: ["/clone/lares_mcp.py"], env: { PYTHONPATH: "/clone/mp" } } };
}

describe("lares rite tend", () => {
  it("a dry read lists every entry by state and writes nothing", async () => {
    const w = world();
    const r = await tendReport(w, { yes: false, force: false, radius: "both" });
    expect(r.wrote).toBe(0);
    expect(r.entries.some((x) => x.state === "would-write")).toBe(true);
    expect(r.entries.every((x) => x.radius === "home" || x.radius === "repo")).toBe(true);
    expect(new Set(r.entries.map((x) => x.host)).has("git")).toBe(true);
    expect(r.code).toBe(1);
    // the second dry read finds the same entries: nothing moved
    expect(JSON.stringify((await tendReport(w, { yes: false, force: false, radius: "both" })).entries)).toBe(JSON.stringify(r.entries));
  });

  it("yes writes both radii (exit 3) and a second yes writes nothing (exit 0)", async () => {
    const w = world();
    const first = await tendReport(w, { yes: true, force: false, radius: "both" });
    expect(first.wrote).toBeGreaterThan(0);
    expect(first.code).toBe(3);
    expect(first.entries.some((x) => x.state === "wrote")).toBe(true);
    expect(execFileSync("git", ["-C", w.repo, "config", "--local", "core.hooksPath"], { encoding: "utf8" }).trim()).toBe(".githooks");
    const second = await tendReport(w, { yes: true, force: false, radius: "both" });
    expect(second.wrote).toBe(0);
    expect(second.code).toBe(0);
    expect(second.entries.every((x) => x.state === "aligned" || x.state === "absent")).toBe(true);
  });

  it("marks only entries that drifted before a shared target was written", async () => {
    const w = world();
    mkdirSync(join(w.homes.native, ".claude"), { recursive: true });
    await tendReport(w, { yes: true, force: false, radius: "home" });
    const path = join(w.homes.native, ".claude", "settings.json");
    const config = JSON.parse(readFileSync(path, "utf8"));
    delete config.hooks.Stop;
    writeFileSync(path, JSON.stringify(config));
    const before = await tendReport(w, { yes: false, force: false, radius: "home" });
    const after = await tendReport(w, { yes: true, force: false, radius: "home" });
    const drifted = before.entries.filter((e) => e.path === path && e.state === "would-write").map((e) => e.id).sort();
    expect(drifted.length).toBeGreaterThan(0);
    expect(after.entries.filter((e) => e.path === path && e.state === "wrote").map((e) => e.id).sort()).toEqual(drifted);
    expect(after.entries.some((e) => e.path === path && e.state === "aligned")).toBe(true);
  });

  it("the git guard seats in both radii: the checkout's own settings for every session it hosts, and the home beside it", async () => {
    const w = world();
    await tendReport(w, { yes: true, force: false, radius: "repo" });
    const settings = JSON.parse(readFileSync(join(w.repo, ".claude", "settings.json"), "utf8")) as { hooks?: { PreToolUse?: Array<{ matcher?: string; hooks?: Array<{ command?: string }> }> } };
    const seated = (settings.hooks?.PreToolUse ?? []).filter((g) => g.matcher === "Bash").flatMap((g) => g.hooks ?? []);
    expect(seated.some((c) => c.command === 'node "$CLAUDE_PROJECT_DIR/tools/git-guard.mjs"')).toBe(true);
    const home = await tendReport(w, { yes: false, force: false, radius: "home" });
    expect(home.entries.some((x) => x.id === "claude.git-guard-hook")).toBe(true);
  });

  it("radius narrows the pass to one radius", async () => {
    const w = world();
    const r = await tendReport(w, { yes: false, force: false, radius: "repo" });
    expect(r.entries.length).toBeGreaterThan(0);
    expect(r.entries.every((x) => x.radius === "repo")).toBe(true);
  });

  it("a refused entry names its cure and the exit stays non-zero", async () => {
    const w = world();
    await tendReport(w, { yes: true, force: false, radius: "both" });
    writeFileSync(join(w.repo, ".claude/agents/Plan.md"), "my own Plan agent\n");
    const r = await tendReport(w, { yes: true, force: false, radius: "both" });
    const refused = r.entries.find((x) => x.id === "claude.scout-plan")!;
    expect(refused.state).toBe("refused");
    expect(refused.cure).toContain("force=true");
    expect(r.refusal?.code).toBe("rite-tend-refused");
    expect(r.refusal?.message).toContain("cure:");
    expect(r.code).toBe(1);
    expect(readFileSync(join(w.repo, ".claude/agents/Plan.md"), "utf8")).toBe("my own Plan agent\n");
  });

  it("the door answers one json envelope listing every entry, and a bad radius is a usage refusal", async () => {
    const w = world();
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((c) => { out.push(String(c)); return true; });
    const code = await riteTend(parseArgs(["rite", "tend", "json=true"]), () => w);
    expect(code).toBe(1);
    const env = JSON.parse(out.join("").trim().split("\n")[0]!);
    expect(env.data.rite).toBe("tend");
    expect(env.data.mode).toBe("dry");
    expect(env.data.entries.length).toBeGreaterThan(0);
    out.length = 0;
    expect(await riteTend(parseArgs(["rite", "tend", "radius=moon", "json=true"]), () => w)).toBe(2);
    expect(JSON.parse(out.join("").trim()).error.code).toBe("usage");
  });
});

/** A guest over a scratch home: a stub console script answering the pinned version, a model fetch that plants two files, and
 *  an install that makes the stub stand. No test reaches a real home, a real pip or the network. */
function guestWorld(w: TendPorts, standing: boolean, housed = true): { ports: () => MempalacePorts; installs: () => number } {
  const home = mkdtempSync(join(dir, "guest-home-"));
  const house = housed ? { LAR_ROOT: mkdtempSync(join(dir, "guest-house-")) } : {};
  mkdirSync(join(w.repo, "mempalace", "mempalace"), { recursive: true });
  writeFileSync(join(w.repo, "mempalace", "pyproject.toml"), '[project.scripts]\nmempalace-light-mcp = "stub:main"\n');
  writeFileSync(join(dir, "mempalace-light-mcp"), "stub");
  writeFileSync(join(w.repo, "mempalace", "mempalace", "version.py"), '__version__ = "9.8.7"\n');
  const exe = join(dir, "mempalace-stub");
  const plant = (): void => { writeFileSync(exe, '#!/bin/sh\necho "MemPalace 9.8.7"\n'); chmodSync(exe, 0o755); };
  if (standing) plant();
  let installs = 0;
  const ledger = mkdtempSync(join(dir, "gl-"));
  const ports = (): MempalacePorts => ({
    home, repo: w.repo, env: { PATH: process.env["PATH"] ?? "", HOME: home, ...house }, exe,
    hooks: () => ({ items: [], ledger: new Ledger(ledger) }),
    fetchModel: () => { mkdirSync(modelDir(home), { recursive: true }); for (const f of ["model.onnx", "tokenizer.json"]) writeFileSync(join(modelDir(home), f), "x"); return { ok: true, detail: "" }; },
    install: () => { installs++; plant(); return { ok: true, detail: "", exe }; },
  });
  return { ports, installs: () => installs };
}

describe("lares rite tend seats the guest MemPalace", () => {
  const guestStates = (entries: readonly { id: string; state: string }[]): Record<string, string> =>
    Object.fromEntries(entries.filter((e) => e.id.startsWith("mempalace.")).map((e) => [e.id, e.state]));

  it("a dry read lists the guest's entries and writes none of them", async () => {
    const w = world(), g = guestWorld(w, true);
    const r = await tendReport({ ...w, guest: g.ports }, { yes: false, force: false, radius: "guest" });
    expect(guestStates(r.entries)).toEqual({ "mempalace.library": "aligned", "mempalace.place": "aligned", "mempalace.settings": "would-write", "mempalace.names": "would-write", "mempalace.seed": "would-write", "mempalace.model": "would-write" });
    expect(r.code).toBe(1);
    expect(existsSync(guestConfigPath(g.ports().home))).toBe(false);
  });

  it("a dry read names an absent library as a write the run would make", async () => {
    const w = world(), g = guestWorld(w, false);
    const r = await tendReport({ ...w, guest: g.ports }, { yes: false, force: false, radius: "guest" });
    expect(guestStates(r.entries)["mempalace.library"]).toBe("would-write");
    expect(g.installs()).toBe(0);
  });

  it("a write installs an absent library, stands the settings and the model, and a second run writes nothing", async () => {
    const w = world(), g = guestWorld(w, false);
    const first = await tendReport({ ...w, guest: g.ports }, { yes: true, force: false, radius: "guest" });
    expect(guestStates(first.entries)).toEqual({ "mempalace.library": "wrote", "mempalace.place": "aligned", "mempalace.settings": "wrote", "mempalace.names": "wrote", "mempalace.seed": "wrote", "mempalace.model": "wrote" });
    expect(first.wrote).toBe(5);
    expect(g.installs()).toBe(1);
    const second = await tendReport({ ...w, guest: g.ports }, { yes: true, force: false, radius: "guest" });
    expect(new Set(Object.values(guestStates(second.entries)))).toEqual(new Set(["aligned"]));
    expect(second.wrote).toBe(0);
    expect(g.installs()).toBe(1);
  });

  it("a guest with no house root still takes its library, settings, names and model; only the staged seed waits", async () => {
    const w = world(), g = guestWorld(w, false, false);
    const r = await tendReport({ ...w, guest: g.ports }, { yes: true, force: false, radius: "guest" });
    expect(guestStates(r.entries)).toEqual({ "mempalace.library": "wrote", "mempalace.place": "aligned", "mempalace.settings": "wrote", "mempalace.names": "wrote", "mempalace.seed": "unreachable", "mempalace.model": "wrote" });
    expect(existsSync(guestConfigPath(g.ports().home))).toBe(true);
  });

  it("a run that names no guest leaves the guest out", async () => {
    const r = await tendReport(world(), { yes: false, force: false, radius: "both" });
    expect(Object.keys(guestStates(r.entries))).toEqual([]);
  });
});
