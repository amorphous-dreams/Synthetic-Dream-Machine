/**
 * work-door-cli.test.ts — `lares get work=<pushed branch>` carries the work read (no top-level `work` verb stands), prints the door's answer,
 * and refuses a write-shaped line by name before any port answers. The real git and the real mirror ride a scratch repository below.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { COMMANDS } from "../src/bin/lares.js";
import { cmdCall, type CallSources } from "../src/commands/call.js";
import { paramsOf } from "../src/commands/work.js";
import { liveWorkPorts, mirrorIn } from "../src/work-door-live.js";
import { askOf, readWork, type WorkPorts } from "../src/work-door.js";
import type { ParsedArgs } from "../src/parse-args.js";

/** A `get` call line as the terminal parses it: its params ride in positional as written; `json` lifts into flags. */
const argv = (params: Record<string, string>, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "get", positional: Object.entries(params).map(([k, v]) => `${k}=${v}`), options: {}, flags: { json: true, ...flags } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, ports: WorkPorts): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const sources: CallSources = { read: () => { throw new Error("no file"); }, stdin: async () => { throw new Error("no stdin"); }, work: ports };
    const exit = await cmdCall(args, sources);
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

const sh = (cwd: string, ...a: string[]): string => execFileSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });

describe("the work read folds into get", () => {
  test("no top-level work verb stands, and get still rides the call head", () => {
    expect(COMMANDS.find((c) => c.name === "work")).toBeUndefined();
    expect(COMMANDS.find((c) => c.name === "get")).toBeDefined();
  });
  test("work=<branch> reads through the ports", async () => {
    const seen: unknown[] = [];
    const ports: WorkPorts = { mirror: async () => { seen.push("mirror"); return null; }, git: async () => { throw new Error("no"); } };
    const out = await run(argv({ work: "bench/ferry/ferry.crosses.east", path: "a.txt" }), ports);
    expect(seen).toContain("mirror");
    expect((out.printed["error"] as { code: string }).code).toBe("work-door-mirror-absent");
  });
});

describe("a write-shaped line refuses before any port answers", () => {
  const ports: WorkPorts = { mirror: async () => { throw new Error("no read"); }, git: async () => { throw new Error("no read"); } };
  test("an option, and a true/false flag, each refuse work-door-write-shaped", async () => {
    const a = await run(argv({ work: "ferry", text: "x" }), ports);
    expect((a.printed["error"] as { code: string }).code).toBe("work-door-write-shaped");
    expect(a.exit).toBe(2);
    const b = await run(argv({ work: "ferry" }, { create: true }), ports);
    expect((b.printed["error"] as { code: string }).code).toBe("work-door-write-shaped");
    expect(paramsOf({ work: "b", path: "p" }, { create: true })).toEqual({ branch: "b", path: "p", create: true });
  });
});

describe("the real git reads a scratch repository and moves nothing", () => {
  test("a pushed branch's diff and a file by path read through a mirror", async () => {
    const root = mkdtempSync(join(tmpdir(), "work-door-"));
    const origin = join(root, "origin");
    mkdirSync(origin);
    sh(origin, "init", "-q", "-b", "develop");
    writeFileSync(join(origin, "a.txt"), "one\n");
    sh(origin, "add", "."); sh(origin, "commit", "-q", "-m", "base");
    const bench = join(root, "bench");
    sh(root, "clone", "-q", origin, bench);
    sh(bench, "checkout", "-q", "-b", "bench/ferry/ferry.crosses.east");
    writeFileSync(join(bench, "a.txt"), "one\ntwo\n");
    sh(bench, "commit", "-q", "-am", "two");
    writeFileSync(join(bench, "a.txt"), "one\ntwo\nthree\n");
    const mirror = join(root, "mirror.git");
    sh(root, "clone", "-q", "--bare", bench, mirror);
    sh(mirror, "update-ref", "refs/remotes/origin/develop", sh(origin, "rev-parse", "develop").trim());
    sh(mirror, "update-ref", "refs/remotes/origin/bench/ferry/ferry.crosses.east", "refs/heads/bench/ferry/ferry.crosses.east");
    const live = { ...liveWorkPorts(), mirror: async () => mirror };
    const viaMirror = await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east" }), live);
    expect(viaMirror).toMatchObject({ kind: "diff", via: "mirror" });
    expect(viaMirror.text).toContain("+two");
    expect(viaMirror.text).not.toContain("+three");
    expect((await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east", path: "a.txt" }), live)).text).toBe("one\ntwo\n");
    // nothing moved: the bench's tracked state reads as it stood
    expect(sh(bench, "status", "--porcelain")).toContain(" M a.txt");
  });

  test("RED: a realm holding several mirrors, read by a door with no checkout origin, answers from the one holding the branch", async () => {
    // RED before: no origin and two mirrors answered null, so a lanai reader's `work=` refused work-door-mirror-absent.
    const repos = mkdtempSync(join(tmpdir(), "work-repos-"));
    const origin = join(repos, "seed");
    mkdirSync(origin);
    sh(origin, "init", "-q", "-b", "develop");
    sh(origin, "commit", "-q", "--allow-empty", "-m", "base");
    sh(repos, "clone", "-q", "--bare", origin, join(repos, "a-one.git"));
    sh(origin, "checkout", "-q", "-b", "bench/ferry/ferry.crosses.east");
    sh(repos, "clone", "-q", "--bare", origin, join(repos, "b-two.git"));
    expect(await mirrorIn(repos, null, "bench/ferry/ferry.crosses.east")).toBe(join(repos, "b-two.git"));
    expect(await mirrorIn(repos, null, "develop"), "two hold it: their names, no guess").toEqual(["a-one", "b-two"]);
    expect(await mirrorIn(repos, null, "develop", "b-two")).toBe(join(repos, "b-two.git"));
    expect(await mirrorIn(repos, "git@host:a/one.git", "develop", "c-none"), "a named repo the realm lacks answers no other").toBeNull();
    const live = { ...liveWorkPorts(), mirror: (branch: string, repo?: string) => mirrorIn(repos, null, branch, repo) };
    const forked = await readWork(askOf({ branch: "develop" }), live).catch((e: Error) => e.message);
    expect(forked).toMatch(/^work-door-mirror-unnamed: 2 repos hold develop; name one: repo=a-one · repo=b-two/);
    expect(await readWork(askOf({ branch: "develop", repo: "a-one" }), live), "the cure runs as written").toMatchObject({ kind: "diff", text: "" });
    expect(await mirrorIn(repos, null, "bench/no/such.branch")).toBeNull();
    expect(await mirrorIn(repos, "git@host:a/one.git", "develop"), "a named origin wins").toBe(join(repos, "a-one.git"));
  });
});
