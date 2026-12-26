/**
 * rite-mempalace — `lares rite mempalace` over a scratch HOME, a stub library and invented hook entries.
 *
 *   RMP1  a bare home reads dry: settings and model would write, the hooks would write, nothing lands, exit 1;
 *   RMP2  a variable or config key aiming elsewhere refuses, and an unreadable config refuses without a byte changed;
 *   RMP3  a library off the pin, or absent, reads unreachable, exit 4;
 *   RMP4  the four redirecting variables stand in one list with the hook core's.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PALACE_ENV, guestConfigPath, judge, modelDir, readGuest, type MempalacePorts } from "../src/commands/rite-mempalace.js";
import { Ledger, type Item } from "../src/reality-tunnel/engine.js";
import { claudeHook } from "../src/reality-tunnel/kinds.js";

let scratch: string, home: string, repo: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "lar-rite-mempalace-"));
  home = join(scratch, "home"); repo = join(scratch, "repo");
  mkdirSync(join(home, ".claude"), { recursive: true });
  mkdirSync(join(repo, "mempalace", "mempalace"), { recursive: true });
  writeFileSync(join(repo, "mempalace", "mempalace", "version.py"), '__version__ = "9.8.7"\n');
});
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

const stubExe = (version: string): string => {
  const file = join(scratch, `mempalace-${version}`);
  writeFileSync(file, `#!/bin/sh\necho "MemPalace ${version}"\n`);
  chmodSync(file, 0o755);
  return file;
};

const hookItem = (event: string, script: string): Item => ({
  id: `claude.mempalace-${script}-hook`, radius: "home", host: "claude", path: join(home, ".claude", "settings.json"), what: "invented",
  transform: claudeHook(event, `lares-mempalace-${script}-hook.mjs`, { type: "command", command: "node", args: [`/invented/lares-mempalace-${script}-hook.mjs`], timeout: 10 }),
});

const ports = (over: Partial<MempalacePorts> = {}): MempalacePorts => ({
  home, repo, env: { PATH: process.env["PATH"] ?? "", HOME: home }, exe: stubExe("9.8.7"),
  hooks: () => ({ items: [hookItem("Stop", "stop"), hookItem("SessionEnd", "session-end"), hookItem("PreCompact", "precompact")], ledger: new Ledger(join(scratch, "ledger")) }),
  ...over,
});

const states = (p: MempalacePorts): Record<string, string> => Object.fromEntries(readGuest(p).map((e) => [e.id, e.state]));

describe("the dry read", () => {
  test("RMP1: a bare home would write its settings, model and hooks, and writes none", () => {
    const report = judge(readGuest(ports()), 0);
    expect(states(ports())).toEqual({ library: "aligned", place: "aligned", settings: "would-write", model: "would-write", "claude.mempalace-stop-hook": "would-write", "claude.mempalace-session-end-hook": "would-write", "claude.mempalace-precompact-hook": "would-write", report: "aligned" });
    expect(report.code).toBe(1);
    expect(existsSync(join(home, ".mempalace"))).toBe(false);
    expect(existsSync(join(home, ".claude", "settings.json"))).toBe(false);
  });

  test("RMP1: a catalog that declares no guest hook refuses rather than reading aligned", () => {
    const p = ports({ hooks: () => ({ items: [], ledger: new Ledger(join(scratch, "ledger")) }) });
    expect(states(p)["hooks"]).toBe("refused");
  });

  test("RMP2: each redirecting variable refuses the place, and one aimed at the guest itself holds", () => {
    for (const name of PALACE_ENV) expect(states(ports({ env: { [name]: "/nowhere/else" } }))["place"]).toBe("refused");
    expect(states(ports({ env: { MEMPALACE_CONFIG_DIR: "~/.mempalace", MEMPALACE_PALACE_PATH: join(home, ".mempalace", "palace") } }))["place"]).toBe("aligned");
  });

  test("RMP2: a config naming another palace refuses, and unreadable bytes refuse untouched", () => {
    mkdirSync(join(home, ".mempalace"));
    writeFileSync(guestConfigPath(home), JSON.stringify({ palace_path: "/nowhere/else" }));
    expect(states(ports())["place"]).toBe("refused");
    writeFileSync(guestConfigPath(home), "{ torn");
    expect(states(ports())["settings"]).toBe("refused");
    expect(readFileSync(guestConfigPath(home), "utf8")).toBe("{ torn");
  });

  test("RMP2: a variable overriding the settings refuses them", () => {
    for (const name of ["MEMPALACE_HOOKS_AUTO_SAVE", "MEMPALACE_EMBEDDING_MODEL", "MEMPALACE_EMBEDDING_API_URL"]) {
      expect(states(ports({ env: { [name]: name === "MEMPALACE_HOOKS_AUTO_SAVE" ? "false" : "something-else" } }))["settings"]).toBe("refused");
    }
  });

  test("RMP1: held settings and model files read aligned", () => {
    mkdirSync(join(home, ".mempalace"));
    writeFileSync(guestConfigPath(home), JSON.stringify({ hooks: { auto_save: true, silent_save: true }, embedding_model: "minilm", kept: 1 }));
    mkdirSync(modelDir(home), { recursive: true });
    for (const f of ["model.onnx", "tokenizer.json"]) writeFileSync(join(modelDir(home), f), "invented");
    expect([states(ports())["settings"], states(ports())["model"]]).toEqual(["aligned", "aligned"]);
  });

  test("RMP3: a library off the pin or absent reads unreachable", () => {
    expect(judge(readGuest(ports({ exe: stubExe("1.0.0") })), 0).code).toBe(4);
    expect(judge(readGuest(ports({ exe: join(scratch, "absent") })), 0).code).toBe(4);
  });

  test("RMP4: the hook core drops the same variables", () => {
    const core = readFileSync(join(import.meta.dirname, "..", ".claude-plugin", "hooks", "lares-mempalace-core.mjs"), "utf8");
    expect(JSON.parse(/PALACE_ENV = (\[[^\]]*\])/.exec(core)![1]!)).toEqual([...PALACE_ENV]);
  });
});
