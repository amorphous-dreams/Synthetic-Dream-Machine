/**
 * work-door.test.ts — THE LANAI READER SEES THE CODE (lar:///ha.ka.ba/memory/forge/work-door).
 *
 * The door reads a seat's bench diff against its base, a named file at a path, or a pushed branch through the library
 * mirror. It writes nothing: every git word it runs rides a read-only allow-list, and any write-shaped arg refuses by name
 * before a single read.
 */
import { describe, expect, test } from "vitest";
import { askOf, mirrorNameOf, readWork, seatOf, WORK_ARGS, type WorkPorts } from "../src/work-door.js";
import type { SeatCard } from "../src/seat-card.js";

const card = (over: Partial<SeatCard> = {}): SeatCard => ({
  pet: "ferry", work: "lar:///ha.ka.ba/memory/forge/ferry", body: "agent", model: "unreported", bench: "/b/bench7", branch: "spirit/ferry",
  stream: "ferry", holder: "ferry:writer", shrine: "s", depth: "1", current: "auto",
  bearing: "ferry.seated.carries", session: "lar://ferry@bench7/ferry.seated.carries", gesture: "writer", ...over,
});

interface Rig { ports: WorkPorts; gits: string[][]; reads: string[] }
function rig(opts: { seats?: SeatCard[]; benchStands?: boolean; mirror?: string | null; answers?: Record<string, string> } = {}): Rig {
  const gits: string[][] = [], reads: string[] = [];
  const answers = opts.answers ?? {};
  const ports: WorkPorts = {
    seats: async () => opts.seats ?? [card()],
    benchStands: (dir) => (opts.benchStands ?? true) && dir === "/b/bench7",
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
    readFile: async (bench, path) => { reads.push(`${bench}/${path}`); return "bench file\n"; },
  };
  return { ports, gits, reads };
}

describe("the ask reads only read-shaped args", () => {
  test("RED: every write-shaped arg refuses by name, before any read", async () => {
    for (const key of ["text", "append", "fields", "create", "family", "way", "to", "unset", "tag-add", "file", "base"]) {
      const r = rig();
      expect(() => askOf({ seat: "ferry", [key]: "x" })).toThrow(/work-door-write-shaped/);
      expect(r.gits).toEqual([]);
    }
  });
  test("an arg the door does not take refuses unknown, and the takes list names the read args", () => {
    expect(() => askOf({ seat: "ferry", color: "red" })).toThrow(/work-door-arg-unknown/);
    expect([...WORK_ARGS].sort()).toEqual(["against", "branch", "max-bytes", "path", "seat"]);
  });
  test("one subject only: seat or branch, never both, never neither", () => {
    expect(() => askOf({})).toThrow(/work-door-subject-unnamed/);
    expect(() => askOf({ seat: "a", branch: "spirit/b" })).toThrow(/work-door-subject-doubled/);
  });
  test("a ref or a path that could carry a git option or climb out refuses", () => {
    for (const bad of ["--output=x", "-x", "a..b", "a b", "a@{1}", "a:b", ""]) expect(() => askOf({ branch: bad || " " })).toThrow(/work-door-ref-malformed|work-door-subject-unnamed/);
    for (const bad of ["../x", "a/../b", "/etc/passwd", "-rf", "a\0b"]) expect(() => askOf({ seat: "s", path: bad })).toThrow(/work-door-path-malformed/);
    expect(askOf({ seat: "s", path: "packages/lares-cli/src/a.ts" }).path).toBe("packages/lares-cli/src/a.ts");
  });
});

describe("a seat's bench answers its diff against its base, and a file at a path", () => {
  test("the diff runs merge-base then diff against it, in the bench", async () => {
    const r = rig();
    const a = await readWork(askOf({ seat: "ferry" }), r.ports);
    expect(a).toMatchObject({ kind: "diff", via: "bench", seat: "lar://ferry@bench7/ferry.seated.carries", branch: "spirit/ferry", base: "origin/develop", baseSha: "basesha", text: "diff --git a/x b/x\n+one\n", truncated: false });
    expect(r.gits.map((g) => g.slice(0, 3))).toContainEqual(["/b/bench7", "merge-base", "HEAD"]);
    expect(r.gits.some((g) => g[1] === "diff" && g.includes("basesha") && g.includes("--no-ext-diff") && g.includes("--no-textconv"))).toBe(true);
  });
  test("a seat names itself by its work slug, its session or its pet; a word breaking the pet-name grammar names no seat", async () => {
    expect((await readWork(askOf({ seat: "lar://ferry@bench7/ferry.seated.carries" }), rig().ports)).via).toBe("bench");
    expect((await readWork(askOf({ seat: "ferry" }), rig().ports)).via).toBe("bench");
    expect(seatOf([card()], "ferry#1")).toBeNull();
    expect(seatOf([card(), card({ bearing: "wake.second.carries", session: "lar://ferry@bench8/wake.second.carries", bench: "/b/bench8" })], "lar://ferry@bench8/wake.second.carries")?.bench).toBe("/b/bench8");
  });
  test("a path answers the file's content from the bench, through the file port", async () => {
    const r = rig();
    const a = await readWork(askOf({ seat: "ferry", path: "src/a.ts" }), r.ports);
    expect(a).toMatchObject({ kind: "file", via: "bench", path: "src/a.ts", text: "bench file\n" });
    expect(r.reads).toEqual(["/b/bench7/src/a.ts"]);
  });
  test("a bench the reader cannot reach reads the seat's pushed branch through the mirror, and says so", async () => {
    const r = rig({ benchStands: false });
    const a = await readWork(askOf({ seat: "ferry" }), r.ports);
    expect(a).toMatchObject({ kind: "diff", via: "mirror", branch: "spirit/ferry" });
    expect(r.gits.every((g) => (g[0] ?? "").endsWith(".git"))).toBe(true);
  });
  test("a seat no card names refuses seat-unknown, and a bench with no mirror refuses mirror-absent with its cure", async () => {
    await expect(readWork(askOf({ seat: "nobody" }), rig().ports)).rejects.toThrow(/work-door-seat-unknown/);
    await expect(readWork(askOf({ seat: "ferry" }), rig({ benchStands: false, mirror: null }).ports)).rejects.toThrow(/work-door-mirror-absent/);
  });
});

describe("a pushed branch reads through the library mirror", () => {
  test("the diff reads the branch's remote ref against the mirror's develop, and a path reads `show ref:path`", async () => {
    const r = rig();
    const d = await readWork(askOf({ branch: "spirit/ferry" }), r.ports);
    expect(d).toMatchObject({ kind: "diff", via: "mirror", branch: "spirit/ferry" });
    expect(r.gits.some((g) => g.includes("refs/remotes/origin/spirit/ferry"))).toBe(true);
    const f = await readWork(askOf({ branch: "spirit/ferry", path: "a/b.ts" }), rig().ports);
    expect(f).toMatchObject({ kind: "file", path: "a/b.ts", text: "file body\n" });
  });
  test("a ref the mirror lacks refuses branch-absent naming the cure (push, then ask once the mirror refreshes)", async () => {
    const r = rig();
    const ports: WorkPorts = { ...r.ports, git: async () => ({ code: 128, out: "", err: "fatal: bad revision" }) };
    await expect(readWork(askOf({ branch: "spirit/none" }), ports)).rejects.toThrow(/work-door-branch-absent/);
  });
});

describe("the door writes nothing", () => {
  test("every git word it runs stands in the read-only list, with no output flag and no config override", async () => {
    const r = rig();
    await readWork(askOf({ seat: "ferry" }), r.ports);
    await readWork(askOf({ seat: "ferry", path: "x.ts" }), r.ports);
    await readWork(askOf({ branch: "spirit/ferry" }), r.ports);
    await readWork(askOf({ branch: "spirit/ferry", path: "x.ts" }), r.ports);
    const READ = new Set(["diff", "show", "merge-base", "rev-parse", "cat-file", "ls-files"]);
    for (const g of r.gits) {
      expect(READ.has(g[1]!)).toBe(true);
      expect(g.some((w) => w.startsWith("--output") || w === "-c" || w === "--exec-path")).toBe(false);
    }
  });
  test("an answer past max-bytes truncates and says so", async () => {
    const r = rig({ answers: { diff: "x".repeat(500) } });
    const a = await readWork(askOf({ seat: "ferry", "max-bytes": "100" }), r.ports);
    expect(a.truncated).toBe(true);
    expect(a.text.length).toBe(100);
    expect(a.bytes).toBe(500);
  });
});

describe("the mirror's name follows the forge's own rule", () => {
  test("name and the first 12 hex of the origin's sha256, as tools/forge-launch.mjs mirrorPath spells it", () => {
    expect(mirrorNameOf("https://github.com/amorphous-dreams/Synthetic-Dream-Machine.git")).toMatch(/^Synthetic-Dream-Machine-[0-9a-f]{12}\.git$/);
  });
});
