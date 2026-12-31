/**
 * house-answers.test.ts — THE CONTACT WALK (lar:///engine.house.answers) answers one line per door, the revision and a verdict.
 * Each test seats its own door runner, so nothing here reaches a vessel.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test, expect } from "vitest";
import { WALK_DOORS, childRun, doorsOf, helpCoherence, walkHouse, imageRevision, type DoorTable, type Ran } from "../src/commands/house-answers.js";

/** The door table a test seats: two doors, one verb table, the call words and a shim verb. */
const TABLE: DoorTable = { names: ["oracle", "spirit"], calls: ["get", "put"], shim: ["up"], verbs: [{ door: "oracle", verbs: ["cast", "help"] }] };
/** The spellings the fake house's wiki renders for TABLE: every door spelled, every verb routed. */
const SPELLED = ["lares oracle cast", "lares spirit om", "lares get", "lares put", "lares lar:///engine.house.answers"];
/** Walk with the seated table, so no test reads this CLI's own entries. */
const walk = (run: Parameters<typeof walkHouse>[0], opts: Parameters<typeof walkHouse>[1] = {}) => walkHouse(run, { table: async () => TABLE, ...opts });

const okEnvelope = (data: Record<string, unknown> = {}): Ran => ({ code: 0, out: `${JSON.stringify({ ok: true, data })}\n` });

/** A house that answers every door, with per-door overrides keyed by the argv's head words. */
function house(over: Record<string, Ran> = {}) {
  const lines: string[][] = [];
  const run = async (argv: readonly string[], words?: string): Promise<Ran> => {
    lines.push([...argv, ...(words === undefined ? [] : [`<${words}`])]);
    const key = argv[0] === "spirit" ? `spirit ${argv[1]}` : argv[0] === "oracle" ? "oracle" : argv[0]!;
    if (over[key] !== undefined) return over[key]!;
    if (argv[0] === "put" && argv.includes("text=three")) return okEnvelope({ decision: "put", covered: { named: [{}] } });
    if (argv[0] === "get" && argv[1]?.endsWith("-moved")) return { code: 1, out: `${JSON.stringify({ ok: false, error: { code: "not-found" } })}\n` };
    if (argv[0] === "get" && argv[1]?.startsWith("title=")) return okEnvelope({ has: "walked-fixed", tiddler: { base: "heads:x" } });
    if (argv[0] === "get") return okEnvelope({ titles: ["lar:///ha.ka.ba/shrine/spirit/cw-fixed", "Draft of 'lar:///ha.ka.ba/memory/state/contact-walk/fixed-base' by x"] });
    if (argv[0] === "rename") return okEnvelope({ decision: "renamed" });
    if (argv[0] === "msg") return okEnvelope({ title: "lar:///ha.ka.ba/shrine/spirit/cw-fixed/msg/hear/1" });
    if (argv[0] === "wiki") return okEnvelope({ text: `${SPELLED.join("\n")}\n` });
    return okEnvelope();
  };
  return { run, lines };
}

describe("the contact walk", () => {
  test("every door answers ok: one line per door, a revision, the verdict ok, the scratch swept", async () => {
    const h = house();
    const answer = await walk(h.run, { id: "fixed", revision: () => "a".repeat(40) });
    expect(answer.doors.map((d) => d.door)).toEqual([...WALK_DOORS]);
    expect(answer.doors.every((d) => d.ok)).toBe(true);
    expect(answer.verdict).toBe("ok");
    expect(answer.revision).toBe("a".repeat(40));
    const deleted = h.lines.filter((l) => l[0] === "delete").map((l) => l[1]);
    expect(deleted).toContain("title=lar:///ha.ka.ba/shrine/spirit/cw-fixed");
    expect(h.lines.find((l) => l[1] === "title=lar:///ha.ka.ba/shrine/spirit/cw-fixed")).toContain("family=true");
    expect(deleted).toContain("title=lar:///ha.ka.ba/shrine/spirit/cw-fixed/msg/hear/1");
    expect(deleted).toContain("title=Draft of 'lar:///ha.ka.ba/memory/state/contact-walk/fixed-base' by x");
    expect(h.lines.find((l) => l[0] === "rename")).toContain("mu=_0");
    // A stream wakes on its bearing with an intent, and rests with words.
    expect(h.lines.find((l) => l[1] === "om")!.join(" ")).toMatch(/bearing=\S+ intent=/);
    expect(h.lines.find((l) => l[1] === "hum")!.join(" ")).toMatch(/bearing=\S+ .*<the contact walk rests/);
  });

  test("a walk somebody stops asks no further door and still sweeps what it wrote", async () => {
    const h = house();
    const answer = await walk(h.run, { id: "fixed", revision: () => "unread", stopped: () => h.lines.some((l) => l[0] === "msg") });
    expect(answer.doors.filter((d) => d.ok).map((d) => d.door)).toEqual(["om", "msg"]);
    expect(new Set(answer.doors.filter((d) => !d.ok).map((d) => d.code))).toEqual(new Set(["stopped"]));
    expect(answer.verdict).toBe("red");
    expect(h.lines.map((l) => l[0])).not.toContain("put");
    expect(h.lines.filter((l) => l[0] === "delete").map((l) => l[1])).toContain("title=lar:///ha.ka.ba/shrine/spirit/cw-fixed");
  });

  test("a child hears its words, and answers its exit and both its streams", async () => {
    const dir = mkdtempSync(join(tmpdir(), "walk-child-"));
    try {
      const bin = join(dir, "door.mjs");
      writeFileSync(bin, 'let w = ""; for await (const c of process.stdin) w += c; console.log(process.argv[2], w); console.error("beside"); process.exit(3);');
      expect(await childRun(bin)(["hum"], "rests")).toEqual({ code: 3, out: "hum rests\nbeside\n" });
      expect(await childRun(bin)(["get"])).toEqual({ code: 3, out: "get \nbeside\n" });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("a door that refuses reads red with its own code; the walk goes on and the verdict names it", async () => {
    const refused: Ran = { code: 1, out: `${JSON.stringify({ ok: false, error: { code: "write-refused", message: "no" } })}\n` };
    const answer = await walk(house({ put: refused, oracle: { code: 3, out: "unreachable\n" } }).run, { id: "fixed", revision: () => "unread" });
    expect(answer.doors.find((d) => d.door === "put")).toEqual({ door: "put", ok: false, code: "write-refused" });
    expect(answer.doors.find((d) => d.door === "oracle")).toEqual({ door: "oracle", ok: false, code: "exit3" });
    expect(answer.doors.find((d) => d.door === "hum")?.ok).toBe(true);
    expect(answer.verdict).toBe("red");
    expect(answer.red).toEqual(["put:write-refused", "oracle:exit3", "meme:write-refused"]);
  });

  test("the meme door reads red where a late save covers newer words and never says so", async () => {
    const h = house();
    const orig = h.run;
    const answer = await walk(async (argv) => (argv.includes("text=three") ? okEnvelope({ decision: "put" }) : orig(argv)), { id: "fixed", doors: ["meme"], revision: () => "unread" });
    expect(answer.red).toEqual(["meme:covered-words-unsaid"]);
    expect((await walk(h.run, { id: "fixed", doors: ["meme"], revision: () => "unread" })).verdict).toBe("ok");
  });

  test("a rename preview that lands reads red", async () => {
    const h = house();
    const orig = h.run;
    const answer = await walk(async (argv) => (argv[0] === "get" && argv[1]?.endsWith("-moved") ? okEnvelope() : orig(argv)), { id: "fixed", doors: ["rename"], revision: () => "unread" });
    expect(answer.red).toEqual(["rename:preview-landed"]);
  });

  test("a get that returns other bytes and a rename that lands read red", async () => {
    const h = house({ get: okEnvelope({ has: "other" }), rename: okEnvelope({ decision: "conflict" }) });
    const answer = await walk(h.run, { id: "fixed", revision: () => "unread" });
    expect(answer.red).toEqual(["get:text-unread", "rename:decision-conflict", "meme:base-unread"]);
  });

  test("a subset walks only the named doors, in walk order, and a stray word refuses", async () => {
    expect(doorsOf("delete,put")).toEqual(["put", "delete"]);
    expect(doorsOf(["get", "put"])).toEqual(["put", "get"]);
    expect(doorsOf(undefined)).toBeUndefined();
    expect(() => doorsOf("put,dance")).toThrow(/doors= takes/);
    const answer = await walk(house().run, { id: "fixed", doors: ["put", "get", "delete"], revision: () => "unread" });
    expect(answer.doors.map((d) => d.door)).toEqual(["put", "get", "delete"]);
  });

  test("the revision reads the running container's image label, else unread", () => {
    const rev = "b".repeat(40);
    const sh = (_c: string, args: string[]) => (args[0] === "ps" ? { status: 0, stdout: "abc\n" } : { status: 0, stdout: `${rev}\n` });
    expect(imageRevision(sh)).toBe(rev);
    expect(imageRevision(() => ({ status: 1, stdout: "" }))).toBe("unread");
    expect(imageRevision((_c, args) => (args[0] === "ps" ? { status: 0, stdout: "a b\n" } : { status: 0, stdout: rev }))).toBe("unread");
  });
});

describe("the help door: the terminal's door table agrees with the spellings its wiki renders", () => {
  test("every door spelled, every verb routed: no red", () => {
    expect(helpCoherence(SPELLED, TABLE)).toEqual([]);
  });
  test("a door no command answers, a command no carrier spells, and a verb no carrier routes each read red by name", () => {
    expect(helpCoherence([...SPELLED, "lares ghost walk"], TABLE)).toEqual(["orphan:ghost"]);
    expect(helpCoherence(SPELLED.filter((s) => !s.startsWith("lares spirit")), TABLE)).toEqual(["unspelled:spirit"]);
    expect(helpCoherence(SPELLED.filter((s) => s !== "lares oracle cast"), TABLE)).toEqual(["unspelled:oracle", "unrouted:oracle cast"]);
  });
  test("the walk's help door reads red with the names, and red where the wiki renders nothing", async () => {
    const h = house({ wiki: okEnvelope({ text: "lares ghost walk\n" }) });
    const red = (await walk(h.run, { id: "fixed", doors: ["help"], revision: () => "unread" })).doors[0]!;
    expect(red).toMatchObject({ door: "help", ok: false });
    expect(red.code).toContain("orphan:ghost");
    const dark = (await walk(house({ wiki: { code: 1, out: `${JSON.stringify({ ok: false, error: { code: "afford-view-unknown" } })}\n` } }).run, { id: "fixed", doors: ["help"], revision: () => "unread" })).doors[0]!;
    expect(dark).toEqual({ door: "help", ok: false, code: "afford-view-unknown" });
    const asked = house();
    await walk(asked.run, { id: "fixed", doors: ["help"], revision: () => "unread" });
    expect(asked.lines.some((l) => l[0] === "wiki" && l[1] === "render" && l[2] === "title=herm:lar:///" && l[3]!.includes("afford:cli[spells]") && l[3]!.includes("afford:cli[also]"))).toBe(true);
  });
});
