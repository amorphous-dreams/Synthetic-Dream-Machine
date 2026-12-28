/**
 * work-door.test.ts — THE LANAI READER SEES THE CODE (lar:///ha.ka.ba/memory/forge/work-door).
 *
 * The door reads a pushed branch through the forge mirror: its diff against its base, or a named file at a path. It writes nothing: every git word it runs rides a read-only allow-list, and any write-shaped arg refuses by name
 * before a single read.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { liveWorkPorts } from "../src/work-door-live.js";
import { readFileSync } from "node:fs";
import { askOf, readWork, type WorkPorts } from "../src/work-door.js";

interface Rig { ports: WorkPorts; gits: string[][] }
function rig(opts: { mirror?: string | null; answers?: Record<string, string> } = {}): Rig {
  const gits: string[][] = [];
  const answers = opts.answers ?? {};
  const ports: WorkPorts = {
    mirror: async () => (opts.mirror === undefined ? "/lar/realms/forge/repos/Synthetic-Dream-Machine-abc123def456.git" : opts.mirror),
    git: async (cwd, args) => {
      gits.push([cwd, ...args]);
      const key = args.join(" ");
      for (const [needle, out] of Object.entries(answers)) if (key.includes(needle)) return { code: 0, out, err: "" };
      if (args[0] === "merge-base") return { code: 0, out: "basesha\n", err: "" };
      if (args[0] === "rev-parse") return { code: 0, out: "headsha\n", err: "" };
      if (args[0] === "diff") return { code: 0, out: "diff --git a/x b/x\n+one\n", err: "" };
      if (args[0] === "show") return { code: 0, out: "file body\n", err: "" };
      return { code: 1, out: "", err: "unexpected" };
    },
  };
  return { ports, gits };
}

describe("the ask reads only read-shaped args", () => {
  test("an arg that shapes a write refuses by name, before any read", async () => {
    for (const key of ["text", "fields", "create", "family", "way", "to", "unset", "tag-add", "file", "base"]) {
      const r = rig();
      expect(() => askOf({ branch: "bench/ferry/ferry.crosses.east", [key]: "x" })).toThrow(new RegExp(`work-door-arg-unknown.*${key}`));
      expect(r.gits).toEqual([]);
    }
  });
  test("an arg the door does not take refuses unknown; CONTROL: every word the carrier's takes names passes", () => {
    expect(() => askOf({ branch: "bench/ferry/ferry.crosses.east", color: "red" })).toThrow(/work-door-arg-unknown/);
    const card = readFileSync(new URL("../../../bags/lararium/engine.work.reads.mem", import.meta.url), "utf8");
    const takes = card.slice(card.indexOf("!! takes"), card.indexOf("<<~/ahu>>", card.indexOf("!! takes")));
    const names = [...takes.matchAll(/entity=`arg` name=`([a-z-]+)`/g)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(() => askOf({ branch: "b", [name]: "1" }), name).not.toThrow();
  });
  test("a seat names no subject: the branch alone does", () => {
    expect(() => askOf({})).toThrow(/work-door-subject-unnamed/);
    expect(() => askOf({ seat: "ferry" })).toThrow(/work-door-arg-unknown/);
  });
  test("a ref or a path that could carry a git option or climb out refuses", () => {
    for (const bad of ["--output=x", "-x", "a..b", "a b", "a@{1}", "a:b", ""]) expect(() => askOf({ branch: bad || " " })).toThrow(/work-door-ref-malformed|work-door-subject-unnamed/);
    for (const bad of ["../x", "a/../b", "/etc/passwd", "-rf", "a\0b"]) expect(() => askOf({ branch: "b", path: bad })).toThrow(/work-door-path-malformed/);
    expect(askOf({ branch: "b", path: "packages/lares-cli/src/a.ts" }).path).toBe("packages/lares-cli/src/a.ts");
  });
});

describe("a pushed branch reads through the forge mirror", () => {
  test("the diff reads the branch's remote ref against the mirror's develop, and a path reads `show ref:path`", async () => {
    const r = rig();
    const d = await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east" }), r.ports);
    expect(d).toMatchObject({ kind: "diff", via: "mirror", branch: "bench/ferry/ferry.crosses.east", baseSha: "basesha" });
    expect(r.gits.some((g) => g.includes("refs/remotes/origin/bench/ferry/ferry.crosses.east"))).toBe(true);
    expect(r.gits.some((g) => g[1] === "diff" && g.includes("basesha") && g.includes("--no-ext-diff") && g.includes("--no-textconv"))).toBe(true);
    const f = await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east", path: "a/b.ts" }), rig().ports);
    expect(f).toMatchObject({ kind: "file", path: "a/b.ts", text: "file body\n" });
  });
  test("a ref the mirror lacks refuses branch-absent naming the cure (push, then ask once the mirror refreshes)", async () => {
    const r = rig();
    const ports: WorkPorts = { ...r.ports, git: async () => ({ code: 128, out: "", err: "fatal: bad revision" }) };
    await expect(readWork(askOf({ branch: "bench/none/none.stands.nowhere" }), ports)).rejects.toThrow(/work-door-branch-absent/);
  });
  test("no mirror refuses mirror-absent with its cure", async () => {
    await expect(readWork(askOf({ branch: "bench/ferry/ferry.crosses.east" }), rig({ mirror: null }).ports)).rejects.toThrow(/work-door-mirror-absent.*forge-launch/);
  });
});

describe("the door writes nothing", () => {
  test("every git word it runs stands in the read-only list, with no output flag and no config override", async () => {
    const r = rig();
    await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east" }), r.ports);
    await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east", path: "x.ts" }), r.ports);
    const READ = new Set(["diff", "show", "merge-base", "rev-parse", "cat-file", "ls-files"]);
    for (const g of r.gits) {
      expect(READ.has(g[1]!)).toBe(true);
      expect(g.some((w) => w.startsWith("--output") || w === "-c" || w === "--exec-path")).toBe(false);
    }
  });
  test("an answer past max-bytes truncates and says so", async () => {
    const r = rig({ answers: { diff: "x".repeat(500) } });
    const a = await readWork(askOf({ branch: "bench/ferry/ferry.crosses.east", "max-bytes": "100" }), r.ports);
    expect(a.truncated).toBe(true);
    expect(a.text.length).toBe(100);
    expect(a.bytes).toBe(500);
  });
});

describe("the live mirror", () => {
  test("★ a host terminal names its house by LARES_HOUSE alone, and the door finds that house's mirror ★", async () => {
    const house = mkdtempSync(join(tmpdir(), "lares-work-door-"));
    try {
      const mirror = join(house, "realms", "forge", "repos", "an-owner-a-repo.git");
      mkdirSync(mirror, { recursive: true });
      vi.stubEnv("LAR_ROOT", undefined);
      vi.stubEnv("LARES_HOUSE", house);
      expect(await liveWorkPorts().mirror("develop")).toBe(mirror);
    } finally { vi.unstubAllEnvs(); rmSync(house, { recursive: true, force: true }); }
  });
});
