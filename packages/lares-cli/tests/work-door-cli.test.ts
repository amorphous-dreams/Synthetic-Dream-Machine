/**
 * work-door-cli.test.ts — the work door rides its address (`lares lar:///engine.work.reads seat=…`), never a front-door verb:
 * the bin seats it as a host door, which prints the door's answer and refuses a write-shaped param by name before any port
 * answers. The real git and the real mirror ride a scratch repository below.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { COMMANDS } from "../src/bin/lares.js";
import { actHostDoor } from "../src/commands/act.js";
import { cmdWork, paramsOf, WORK_READS, workHostDoor } from "../src/commands/work.js";
import { liveWorkPorts } from "../src/work-door-live.js";
import { askOf, readWork, type WorkPorts } from "../src/work-door.js";
import { cardText } from "../src/seat-card.js";
import type { ParsedArgs } from "../src/parse-args.js";

const argv = (positional: string[], options: Record<string, string> = {}, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "work", positional, options, flags: { json: true, ...flags } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, ports: WorkPorts): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = await cmdWork(args, ports);
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

const sh = (cwd: string, ...a: string[]): string => execFileSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });

describe("the work door rides its address, never a front-door verb", () => {
  test("no `work` row stands in the command table; the bin seats lar:///engine.work.reads as a host door that walks no dry path", () => {
    expect(COMMANDS.map((c) => c.name)).not.toContain("work");
    const door = actHostDoor(WORK_READS);
    expect(door).not.toBeNull();
    expect(door!.dry).toBe(false);
  });
});

describe("a write-shaped line refuses before any port answers", () => {
  const ports: WorkPorts = { seats: async () => { throw new Error("no read"); }, benchStands: () => { throw new Error("no read"); }, mirror: async () => { throw new Error("no read"); }, git: async () => { throw new Error("no read"); }, readFile: async () => { throw new Error("no read"); } };
  test("an option, and a true/false flag, each refuse work-door-write-shaped", async () => {
    const a = await run(argv(["read"], { seat: "ferry", text: "x" }), ports);
    expect((a.printed["error"] as { code: string }).code).toBe("work-door-write-shaped");
    expect(a.exit).toBe(2);
    const b = await run(argv(["read"], { seat: "ferry" }, { create: true }), ports);
    expect((b.printed["error"] as { code: string }).code).toBe("work-door-write-shaped");
    expect(paramsOf(argv(["read"], { seat: "s" }, { create: true }))).toEqual({ seat: "s", create: true });
  });
  test("the host door hands the vessel's bound params to the read, so a write-shaped one refuses there too", async () => {
    const chunks: string[] = [];
    const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
    const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const exit = await workHostDoor(ports).run(argv([]), { seat: "ferry", text: "x", mu: "*0", recipe: "default" }, null);
      expect(exit).toBe(2);
      const printed = JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as { error: { code: string } };
      expect(printed.error.code).toBe("work-door-write-shaped");
    } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
  });
});

describe("the real git reads a scratch repository and moves nothing", () => {
  test("a bench diff, an untracked file, a file by path, a branch through a mirror; the symlink out refuses", async () => {
    const root = mkdtempSync(join(tmpdir(), "work-door-"));
    const origin = join(root, "origin");
    mkdirSync(origin);
    sh(origin, "init", "-q", "-b", "develop");
    writeFileSync(join(origin, "a.txt"), "one\n");
    sh(origin, "add", "."); sh(origin, "commit", "-q", "-m", "base");
    const bench = join(root, "bench");
    sh(root, "clone", "-q", origin, bench);
    sh(bench, "checkout", "-q", "-b", "spirit/ferry");
    writeFileSync(join(bench, "a.txt"), "one\ntwo\n");
    sh(bench, "commit", "-q", "-am", "two");
    writeFileSync(join(bench, "a.txt"), "one\ntwo\nthree\n");
    writeFileSync(join(bench, "new.txt"), "n\n");
    symlinkSync("/etc/passwd", join(bench, "out"));
    const mirror = join(root, "mirror.git");
    sh(root, "clone", "-q", "--bare", bench, mirror);
    sh(mirror, "update-ref", "refs/remotes/origin/develop", sh(origin, "rev-parse", "develop").trim());
    sh(mirror, "update-ref", "refs/remotes/origin/spirit/ferry", "refs/heads/spirit/ferry");
    const card = { instance: "ferry#1", pet: "ferry", n: "1", work: "lar:///ha.ka.ba/kahua/memory/work/ferry", body: "agent", bench, branch: "spirit/ferry", stream: "ferry#1", holder: "ferry#1", mandate: "m@h", shrine: "s", mirror: "m", seated: "t", depth: "1", current: "auto", bearing: "ferry.seated.carries", session: "lar://ferry@bench/ferry.seated.carries", gesture: "writer" } as const;
    const live = { ...liveWorkPorts(async () => [cardText(card as never)]), mirror: async () => mirror };
    // refs the bench knows: origin/develop stands as the clone's remote head
    const diff = await readWork(askOf({ seat: "ferry" }), live);
    expect(diff).toMatchObject({ kind: "diff", via: "bench", base: "origin/develop", untracked: ["new.txt", "out"] });
    expect(diff.text).toContain("+three");
    expect(diff.text).toContain("+two");
    const file = await readWork(askOf({ seat: "ferry", path: "a.txt" }), live);
    expect(file.text).toBe("one\ntwo\nthree\n");
    await expect(readWork(askOf({ seat: "ferry", path: "out" }), live)).rejects.toThrow(/work-door-path-malformed/);
    const viaMirror = await readWork(askOf({ branch: "spirit/ferry" }), live);
    expect(viaMirror).toMatchObject({ kind: "diff", via: "mirror" });
    expect(viaMirror.text).toContain("+two");
    expect(viaMirror.text).not.toContain("+three");
    expect((await readWork(askOf({ branch: "spirit/ferry", path: "a.txt" }), live)).text).toBe("one\ntwo\n");
    // nothing moved: the bench's tracked state reads as it stood
    expect(sh(bench, "status", "--porcelain")).toContain(" M a.txt");
    expect(sh(bench, "rev-parse", "HEAD").trim()).toBe(diff.headSha);
  }, 60_000);
});
