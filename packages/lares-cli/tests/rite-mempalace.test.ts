/**
 * rite-mempalace — `lares rite mempalace` over a scratch HOME, a stub library and invented hook entries.
 *
 *   RMP1  a bare home reads dry: settings and model would write, the hooks would write, nothing lands, exit 1;
 *   RMP2  a variable or config key aiming elsewhere refuses, and an unreadable config refuses without a byte changed;
 *   RMP3  a library off the pin, or absent, reads unreachable, exit 4;
 *   RMP4  the redirecting variables stand in one list with the hook core's;
 *   RMP5  a write stands each differing entry once, keeping the config's other keys, and a second changes nothing;
 *   RMP6  a refused place or an unreachable library holds every write;
 *   RMP7  the model fetch runs the library's own interpreter under this home;
 *   RMP8  fresh moves the old guest aside and stands it again, holding one aside at most; a fresh that fails restores the guest and every aside;
 *   RMP9  backfill chooses session files by their own last entry time and mines one file a call;
 *   RMP10 kūkulu's one pending line reads and writes nothing.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AIM_ENV, PALACE_ENV, backfill, fetchModel, freshGuest, guestConfigPath, guestPendingLine, judge, lastEntryTime, liveQuiet, modelDir, readGuest, recentSessions, riteMempalace, writeGuest, type MempalacePorts } from "../src/commands/rite-mempalace.js";
import { Ledger, type Item } from "../src/reality-tunnel/engine.js";
import { claudeHook } from "../src/reality-tunnel/kinds.js";
import type { ParsedArgs } from "../src/parse-args.js";

let scratch: string, home: string, repo: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "lar-rite-mempalace-"));
  home = join(scratch, "home"); repo = join(scratch, "repo");
  mkdirSync(join(home, ".claude"), { recursive: true });
  mkdirSync(join(repo, "mempalace", "mempalace"), { recursive: true });
  writeFileSync(join(repo, "mempalace", "pyproject.toml"), '[project.scripts]\nmempalace-light-mcp = "stub:main"\n');
  writeFileSync(join(scratch, "mempalace-light-mcp"), "stub");
  writeFileSync(join(repo, "mempalace", "mempalace", "version.py"), '__version__ = "9.8.7"\n');
  mkdirSync(join(repo, "bags", "lararium", "ha.ka.ba", "lares", "api"), { recursive: true });
  writeFileSync(join(repo, "bags", "lararium", "ha.ka.ba", "lares", "api", "noosphere-boot.mem"), readFileSync(join(process.cwd(), "..", "..", "bags", "lararium", "ha.ka.ba", "lares", "api", "noosphere-boot.mem")));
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
  home, repo, env: { PATH: process.env["PATH"] ?? "", HOME: home, LAR_ROOT: join(scratch, "house") }, exe: stubExe("9.8.7"),
  hooks: () => ({ items: [hookItem("Stop", "stop"), hookItem("SessionEnd", "session-end"), hookItem("PreCompact", "precompact")], ledger: new Ledger(join(scratch, "ledger")) }),
  ...over,
});

const states = (p: MempalacePorts): Record<string, string> => Object.fromEntries(readGuest(p).map((e) => [e.id, e.state]));

describe("the dry read", () => {
  test("a missing pinned console script makes the library unreachable", () => {
    rmSync(join(scratch, "mempalace-light-mcp"));
    const entry = readGuest(ports()).find((e) => e.id === "library")!;
    expect(entry.state).toBe("unreachable");
    expect(entry.detail).toContain("mempalace-light-mcp");
    expect(entry.cure).toBe("lares mempalace install");
  });
  test("RMP1: a bare home would write its settings, model and hooks, and writes none", () => {
    const report = judge(readGuest(ports()), 0);
    expect(states(ports())).toEqual({ library: "aligned", place: "aligned", settings: "would-write", names: "would-write", seed: "would-write", model: "would-write", "claude.mempalace-stop-hook": "would-write", "claude.mempalace-session-end-hook": "would-write", "claude.mempalace-precompact-hook": "would-write", report: "aligned" });
    expect(report.code).toBe(1);
    expect(existsSync(join(home, ".mempalace"))).toBe(false);
    expect(existsSync(join(home, ".claude", "settings.json"))).toBe(false);
  });

  test("RMP1: a catalog that declares no guest hook refuses rather than reading aligned", () => {
    const p = ports({ hooks: () => ({ items: [], ledger: new Ledger(join(scratch, "ledger")) }) });
    expect(states(p)["hooks"]).toBe("refused");
  });

  test("RMP11: names merge seed Personas and topics additively, and seed stages byte-for-byte", async () => {
    const source = join(repo, "bags", "lararium", "ha.ka.ba", "lares", "api", "noosphere-boot.mem");
    const bytes = readFileSync(source);
    mkdirSync(join(home, ".mempalace"), { recursive: true });
    const names = join(home, ".mempalace", "known_entities.json");
    writeFileSync(names, JSON.stringify({ kept: { hand: true }, agent_personas: ["HandName"], topics_by_wing: { other: ["held"], lararium_canon: ["hand topic"] } }));
    const p = ports({ fetchModel: () => ({ ok: true, detail: "" }) });
    const done = await writeGuest(p);
    expect(done.entries.find((e) => e.id === "names")?.state).toBe("wrote");
    expect(done.entries.find((e) => e.id === "seed")?.state).toBe("wrote");
    const result = JSON.parse(readFileSync(names, "utf8"));
    expect(result.kept).toEqual({ hand: true });
    expect(result.agent_personas).toContain("HandName");
    expect(result.agent_personas).toContain("Ink-Clerk");
    expect(result.agent_personas).not.toContain("Default");
    expect(result.topics_by_wing.other).toEqual(["held"]);
    expect(result.topics_by_wing.lararium_canon).toContain("hand topic");
    expect(readFileSync(join(scratch, "house", "cache", "guest-wings", "lararium-canon", "noosphere-boot.md"))).toEqual(bytes);
    const again = await writeGuest(p);
    expect(again.entries.filter((e) => ["names", "seed"].includes(e.id)).map((e) => e.state)).toEqual(["aligned", "aligned"]);
  });

  test("RMP11: broken names JSON refuses without changing bytes", async () => {
    mkdirSync(join(home, ".mempalace"), { recursive: true });
    const path = join(home, ".mempalace", "known_entities.json");
    writeFileSync(path, "{broken");
    const done = await writeGuest(ports({ fetchModel: () => ({ ok: true, detail: "" }) }));
    expect(done.entries.find((e) => e.id === "names")?.state).toBe("refused");
    expect(readFileSync(path, "utf8")).toBe("{broken");
  });

  test("RMP11: no named house root makes staging unreachable and stops the staged seed alone", async () => {
    const p = ports({ env: { HOME: home, PATH: process.env["PATH"] ?? "" }, fetchModel: () => ({ ok: true, detail: "" }) });
    const done = await writeGuest(p);
    const state = (id: string): string | undefined => done.entries.find((e) => e.id === id)?.state;
    expect(state("seed")).toBe("unreachable");
    expect(state("settings")).toBe("wrote");
    expect(state("names")).toBe("wrote");
    expect(done.wrote).toBeGreaterThan(0);
    expect(existsSync(guestConfigPath(home))).toBe(true);
  });

  test("RMP1: declared hooks resting on an absent guest file do not refuse the dry read", async () => {
    const p = ports({ hooks: () => ({
      items: [hookItem("Stop", "stop"), hookItem("SessionEnd", "session-end"), hookItem("PreCompact", "precompact")]
        .map((item) => ({ ...item, absent: `${guestConfigPath(home)} absent; hook rests until the guest stands` })),
      ledger: new Ledger(join(scratch, "ledger")),
    }) });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(await riteMempalace({ flags: {}, options: {} } as ParsedArgs, () => p)).toBe(1);
      expect(error).not.toHaveBeenCalled();
      expect(states(p)).toMatchObject({
        "claude.mempalace-stop-hook": "absent",
        "claude.mempalace-session-end-hook": "absent",
        "claude.mempalace-precompact-hook": "absent",
      });
    } finally { error.mockRestore(); }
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

  const fakeModel = (): { ok: boolean; detail: string } => {
    mkdirSync(modelDir(home), { recursive: true });
    for (const f of ["model.onnx", "tokenizer.json"]) writeFileSync(join(modelDir(home), f), "invented");
    return { ok: true, detail: "" };
  };

  test("RMP5: a write stands config, model and hooks once, keeping other keys, and a second write changes nothing", async () => {
    mkdirSync(join(home, ".mempalace"));
    writeFileSync(guestConfigPath(home), JSON.stringify({ kept: "invented", hooks: { auto_save: false }, embedding_api_url: "http://nowhere" }));
    const p = ports({ fetchModel: fakeModel });
    const first = await writeGuest(p);
    expect(judge(first.entries, first.wrote).code).toBe(3);
    expect(first.wrote).toBe(7);
    expect(JSON.parse(readFileSync(guestConfigPath(home), "utf8"))).toEqual({ kept: "invented", hooks: { auto_save: true, silent_save: true }, embedding_model: "minilm" });
    const settings = readFileSync(join(home, ".claude", "settings.json"), "utf8");
    for (const event of ["Stop", "SessionEnd", "PreCompact"]) expect(JSON.parse(settings).hooks[event]).toHaveLength(1);
    const again = await writeGuest(p);
    expect([again.wrote, judge(again.entries, again.wrote).code]).toEqual([0, 0]);
    expect(readFileSync(join(home, ".claude", "settings.json"), "utf8")).toBe(settings);
  });

  test("RMP6: a refusing place or library holds every write", async () => {
    for (const over of [{ env: { MEMPALACE_PALACE_PATH: "/nowhere" } }, { exe: stubExe("1.0.0") }] as const) {
      const done = await writeGuest(ports({ ...over, fetchModel: fakeModel }));
      expect(done.wrote).toBe(0);
    }
    expect(existsSync(join(home, ".mempalace"))).toBe(false);
    expect(existsSync(modelDir(home))).toBe(false);
  });

  test("RMP7: the model fetch runs the console script's own python under this home, and a failure reads unreachable", async () => {
    const python = join(scratch, "python3"), seen = join(scratch, "seen");
    writeFileSync(python, `#!/bin/sh\nprintf '%s\\n' "$HOME" "$@" > ${seen}\necho "no route to host" >&2\nexit 1\n`);
    chmodSync(python, 0o755);
    const exe = join(scratch, "console");
    writeFileSync(exe, `#!${python}\n`);
    expect(fetchModel(ports({ exe }))).toEqual({ ok: false, detail: "no route to host" });
    expect(readFileSync(seen, "utf8").split("\n").slice(0, 2)).toEqual([home, "-c"]);
    const done = await writeGuest(ports({ fetchModel: () => ({ ok: false, detail: "no route to host" }) }));
    expect(judge(done.entries, done.wrote).code).toBe(4);
  });

  test("RMP8: fresh moves the old guest aside whole, stands a new one and gives the hold back", async () => {
    mkdirSync(join(home, ".mempalace"));
    writeFileSync(join(home, ".mempalace", "old.txt"), "invented drawer");
    let released = 0;
    const done = await freshGuest(ports({ fetchModel: fakeModel, quiet: async () => ({ release: () => { released++; } }), now: () => new Date("2030-01-02T03:04:05.000Z") }));
    expect(readFileSync(join(home, ".mempalace.aside-2030-01-02T03-04-05-000Z", "old.txt"), "utf8")).toBe("invented drawer");
    expect(existsSync(guestConfigPath(home))).toBe(true);
    expect([released, done.entries[0]!.id, done.entries[0]!.state]).toEqual([1, "fresh", "wrote"]);
  });

  test("RMP8: a held guest and an overriding variable leave the old tree where it stands", async () => {
    mkdirSync(join(home, ".mempalace"));
    writeFileSync(join(home, ".mempalace", "old.txt"), "invented");
    const held = await freshGuest(ports({ quiet: async () => ({ held: "pid 7 still holds the guest" }) }));
    expect(judge(held.entries, held.wrote).code).toBe(4);
    await freshGuest(ports({ env: { MEMPALACE_HOOKS_AUTO_SAVE: "0" }, quiet: async () => { throw new Error("never asked"); } }));
    expect(existsSync(join(home, ".mempalace", "old.txt"))).toBe(true);
  });

  const hand = (over: Partial<MempalacePorts> = {}): MempalacePorts =>
    ports({ fetchModel: fakeModel, quiet: async () => ({ release: () => {} }), now: () => new Date("2030-01-02T03:04:05.000Z"), ...over });
  const older = ["2029-01-01T00-00-00-000Z", "2029-06-01T00-00-00-000Z"].map((stamp) => `.mempalace.aside-${stamp}`);
  const seed = (): void => {
    for (const name of [".mempalace", ...older, ".mempalace.aside-by-hand"]) { mkdirSync(join(home, name)); writeFileSync(join(home, name, "old.txt"), name); }
  };
  const trees = (): string[] => readdirSync(home).filter((n) => n.startsWith(".mempalace")).sort();

  test("RMP8: a fresh that stands keeps only the newest aside, and leaves a tree a hand named", async () => {
    seed();
    const done = await freshGuest(hand());
    expect(trees()).toEqual([".mempalace", ".mempalace.aside-2030-01-02T03-04-05-000Z", ".mempalace.aside-by-hand"]);
    expect(done.entries[0]!.detail).toContain("removed 2 older");
  });

  test("RMP8: a catalog holding no guest hook still lets the new guest stand", async () => {
    seed();
    await freshGuest(hand({ hooks: () => ({ items: [], ledger: new Ledger(join(scratch, "ledger")) }) }));
    expect(trees()).toEqual([".mempalace", ".mempalace.aside-2030-01-02T03-04-05-000Z", ".mempalace.aside-by-hand"]);
    expect(existsSync(guestConfigPath(home))).toBe(true);
  });

  test.each([
    ["answers a failure", () => ({ ok: false, detail: "no route to host" })],
    ["throws", (): never => { throw new Error("no route to host"); }],
  ])("RMP8: a fresh whose model fetch %s leaves the guest and every aside as it found them", async (_name, fetch) => {
    seed();
    const before = trees();
    const done = await freshGuest(hand({ fetchModel: fetch })).catch(() => null);
    expect(trees()).toEqual(before);
    expect(readFileSync(join(home, ".mempalace", "old.txt"), "utf8")).toBe(".mempalace");
    expect(existsSync(guestConfigPath(home))).toBe(false);
    if (done !== null) expect([done.wrote, judge(done.entries, done.wrote).code, done.entries.find((e) => e.id === "settings")!.state]).toEqual([5, 4, "would-write"]);
  });

  test("RMP8: a failed fresh over a bare home leaves it bare", async () => {
    await freshGuest(hand({ fetchModel: () => ({ ok: false, detail: "no route to host" }) }));
    expect(trees()).toEqual([]);
  });

  const session = (project: string, name: string, stamps: Array<string | null>): string => {
    const dir = join(home, ".claude", "projects", project);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, name);
    writeFileSync(file, stamps.map((timestamp) => JSON.stringify({ invented: true, ...(timestamp === null ? {} : { timestamp }) })).join("\n") + "\n");
    return file;
  };
  const now = (): Date => new Date("2030-01-10T00:00:00.000Z");

  test("RMP9: backfill picks files by their own last entry time, never their mtime, and mines one file a call", () => {
    const recent = session("-p", "recent.jsonl", ["2029-01-01T00:00:00Z", "2030-01-09T00:00:00Z", null]);
    session("-p", "old.jsonl", ["2029-01-01T00:00:00Z"]);
    session("-p", "undated.jsonl", [null]);
    session("-p/s1/subagents", "agent.jsonl", ["2030-01-09T00:00:00Z"]);
    const calls = join(scratch, "calls"), exe = join(scratch, "mine-stub");
    writeFileSync(exe, `#!/bin/sh\necho "$@" >> ${calls}\necho "  Drawers filed: 3"\n`);
    chmodSync(exe, 0o755);
    const p = ports({ exe, now });
    expect(recentSessions(home, p.env, 7, now())).toEqual({ files: [realpathSync(recent)], undated: 1 });
    expect(backfill(p, 7, false)).toMatchObject({ state: "would-write" });
    expect(existsSync(calls)).toBe(false);
    expect(backfill(p, 7, true)).toMatchObject({ state: "wrote", detail: expect.stringContaining("3 drawer(s)") });
    expect(readFileSync(calls, "utf8")).toBe(`mine ${realpathSync(recent)} --mode convos\n`);
  });

  test("RMP9: a catalog holding no guest hook still lets the backfill mine", async () => {
    session("-p", "recent.jsonl", ["2030-01-09T00:00:00Z"]);
    const calls = join(scratch, "calls"), exe = join(scratch, "mine-stub-bare");
    writeFileSync(exe, `#!/bin/sh\n[ "$1" = --version ] && { echo "MemPalace 9.8.7"; exit 0; }\necho "$@" >> ${calls}\necho "  Drawers filed: 1"\n`);
    chmodSync(exe, 0o755);
    const p = ports({ exe, now, fetchModel: fakeModel, hooks: () => ({ items: [], ledger: new Ledger(join(scratch, "ledger")) }) });
    const log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await riteMempalace({ flags: { yes: true }, options: { backfill: "7" } } as unknown as ParsedArgs, () => p)).toBe(1);
    } finally { log.mockRestore(); err.mockRestore(); }
    expect(readFileSync(calls, "utf8")).toContain("--mode convos");
  });

  test("RMP9: a last entry far above a long tail still reads", () => {
    const file = session("-p", "long.jsonl", ["2030-01-09T00:00:00Z"]);
    writeFileSync(file, readFileSync(file, "utf8") + `{"invented":"${"x".repeat(200_000)}"}\n`);
    expect(lastEntryTime(file)).toBe(Date.parse("2030-01-09T00:00:00Z"));
  });

  test("RMP10: the pending line speaks only for a guest that would write, and writes nothing", () => {
    expect(guestPendingLine(() => ports())).toMatch(/reads pending: 7 entry/);
    expect(guestPendingLine(() => ports({ exe: join(scratch, "absent") }))).toBeNull();
    expect(guestPendingLine(() => { throw new Error("no house"); })).toBeNull();
    expect(existsSync(join(home, ".mempalace"))).toBe(false);
  });

  test("RMP8: the live hold raises and lowers the lever under the shim's house where LAR_ROOT stands unnamed", async () => {
    const house = join(scratch, "house"), saved = { LAR_ROOT: process.env["LAR_ROOT"], LARES_HOUSE: process.env["LARES_HOUSE"] };
    delete process.env["LAR_ROOT"];
    process.env["LARES_HOUSE"] = house;
    try {
      const hold = await liveQuiet(home);
      expect(existsSync(join(house, "run", "hooks.paused"))).toBe(true);
      if ("release" in hold) hold.release();
      expect(existsSync(join(house, "run", "hooks.paused"))).toBe(false);
    } finally {
      for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });

  test("RMP4: the hook core drops the same variables", () => {
    const core = readFileSync(join(import.meta.dirname, "..", ".claude-plugin", "hooks", "lares-mempalace-core.mjs"), "utf8");
    const list = (name: string): unknown => JSON.parse(/\[[^\]]*\]/.exec(core.slice(core.indexOf(`export const ${name} =`)))![0].replace(/,\s*\]/, "]"));
    expect(list("PALACE_ENV")).toEqual([...PALACE_ENV]);
    expect(list("AIM_ENV")).toEqual([...AIM_ENV]);
  });
});
