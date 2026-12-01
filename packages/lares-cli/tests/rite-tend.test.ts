/**
 * rite-tend — `lares rite tend` over a fake home and a fake checkout. Every row plants in scratch directories: no real home,
 * no real clone, no claude CLI. Law: lar:///ha.ka.ba/lares/cli/reality-tunnel
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CARRIER, declared } from "../src/reality-tunnel/catalog.js";
import { riteTend, tendReport, type TendPorts } from "../src/commands/rite-tend.js";
import { parseArgs } from "../src/parse-args.js";

const REPO = join(import.meta.dirname, "..", "..", "..");
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "rite-tend-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

/** A scratch checkout carrying the carrier, the seed and the hook scripts the rows aim at, and a scratch home beside it. */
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
  it("a dry read lists every row by state and writes nothing", async () => {
    const w = world();
    const r = await tendReport(w, { yes: false, force: false, radius: "both" });
    expect(r.wrote).toBe(0);
    expect(r.rows.some((x) => x.state === "would-write")).toBe(true);
    expect(r.rows.every((x) => x.radius === "home" || x.radius === "repo")).toBe(true);
    expect(new Set(r.rows.map((x) => x.host)).has("git")).toBe(true);
    expect(r.code).toBe(1);
    // the second dry read finds the same rows: nothing moved
    expect(JSON.stringify((await tendReport(w, { yes: false, force: false, radius: "both" })).rows)).toBe(JSON.stringify(r.rows));
  });

  it("includes the library step in the full rite and keeps a dry rite dry", async () => {
    const library = vi.fn((yes: boolean) => [{ name: "reader", path: "/library/reader", state: yes ? "wrote" as const : "would-write" as const, detail: "clone" }]);
    const w = { ...world(), library };
    const report = await tendReport(w, { yes: false, force: false, radius: "both" });
    expect(library).toHaveBeenCalledWith(false);
    expect(report.rows.find((row) => row.radius === "library")?.state).toBe("would-write");
    await tendReport(w, { yes: false, force: false, radius: "repo" });
    expect(library).toHaveBeenCalledTimes(1);
  });

  it("yes writes both radii (exit 3) and a second yes writes nothing (exit 0)", async () => {
    const w = world();
    const first = await tendReport(w, { yes: true, force: false, radius: "both" });
    expect(first.wrote).toBeGreaterThan(0);
    expect(first.code).toBe(3);
    expect(first.rows.some((x) => x.state === "wrote")).toBe(true);
    expect(execFileSync("git", ["-C", w.repo, "config", "--local", "core.hooksPath"], { encoding: "utf8" }).trim()).toBe(".githooks");
    const second = await tendReport(w, { yes: true, force: false, radius: "both" });
    expect(second.wrote).toBe(0);
    expect(second.code).toBe(0);
    expect(second.rows.every((x) => x.state === "aligned" || x.state === "absent")).toBe(true);
  });

  it("the home tend seats the stash guard hook beside the bench guard", async () => {
    const w = world();
    const r = await tendReport(w, { yes: false, force: false, radius: "home" });
    expect(r.rows.some((x) => x.id === "claude.stash-guard-hook")).toBe(true);
  });

  it("radius narrows the pass to one radius", async () => {
    const w = world();
    const r = await tendReport(w, { yes: false, force: false, radius: "repo" });
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.every((x) => x.radius === "repo")).toBe(true);
  });

  it("a refused row names its cure and the exit stays non-zero", async () => {
    const w = world();
    await tendReport(w, { yes: true, force: false, radius: "both" });
    writeFileSync(join(w.repo, ".claude/agents/Plan.md"), "my own Plan agent\n");
    const r = await tendReport(w, { yes: true, force: false, radius: "both" });
    const refused = r.rows.find((x) => x.id === "claude.scout-plan")!;
    expect(refused.state).toBe("refused");
    expect(refused.cure).toContain("force=true");
    expect(r.refusal?.code).toBe("rite-tend-refused");
    expect(r.refusal?.message).toContain("cure:");
    expect(r.code).toBe(1);
    expect(readFileSync(join(w.repo, ".claude/agents/Plan.md"), "utf8")).toBe("my own Plan agent\n");
  });

  it("the door answers one json envelope listing every row, and a bad radius is a usage refusal", async () => {
    const w = world();
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((c) => { out.push(String(c)); return true; });
    const code = await riteTend(parseArgs(["rite", "tend", "json=true"]), () => w);
    expect(code).toBe(1);
    const env = JSON.parse(out.join("").trim().split("\n")[0]!);
    expect(env.data.rite).toBe("tend");
    expect(env.data.mode).toBe("dry");
    expect(env.data.rows.length).toBeGreaterThan(0);
    out.length = 0;
    expect(await riteTend(parseArgs(["rite", "tend", "radius=moon", "json=true"]), () => w)).toBe(2);
    expect(JSON.parse(out.join("").trim()).error.code).toBe("usage");
  });
});
