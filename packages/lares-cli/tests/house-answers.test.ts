/**
 * house-answers.test.ts — THE CONTACT WALK (lar:///engine.house.answers) answers one line per door, the revision and a verdict.
 * Each test seats its own door runner, so nothing here reaches a vessel.
 */
import { describe, test, expect } from "vitest";
import { WALK_DOORS, doorsOf, walkHouse, imageRevision, type Ran } from "../src/commands/house-answers.js";

const okEnvelope = (data: Record<string, unknown> = {}): Ran => ({ code: 0, out: `${JSON.stringify({ ok: true, data })}\n` });

/** A house that answers every door, with per-door overrides keyed by the argv's head words. */
function house(over: Record<string, Ran> = {}) {
  const lines: string[][] = [];
  const run = async (argv: readonly string[]): Promise<Ran> => {
    lines.push([...argv]);
    const key = argv[0] === "spirit" ? `spirit ${argv[1]}` : argv[0] === "oracle" ? "oracle" : argv[0]!;
    if (over[key] !== undefined) return over[key]!;
    if (argv[0] === "put" && argv.includes("text=three")) return okEnvelope({ decision: "conflict" });
    if (argv[0] === "get" && argv[1]?.endsWith("-moved")) return { code: 1, out: `${JSON.stringify({ ok: false, error: { code: "not-found" } })}\n` };
    if (argv[0] === "get" && argv[1]?.startsWith("title=")) return okEnvelope({ has: "walked-fixed", tiddler: { hash: "sha256-x" } });
    if (argv[0] === "get") return okEnvelope({ titles: ["lar:///ha.ka.ba/memory/stream/cw-fixed-1"] });
    if (argv[0] === "rename") return okEnvelope({ decision: "renamed" });
    if (argv[0] === "msg") return okEnvelope({ title: "lar:///ha.ka.ba/memory/stream/cw-fixed-1-entry" });
    return okEnvelope();
  };
  return { run, lines };
}

describe("the contact walk", () => {
  test("every door answers ok: eight lines, a revision, the verdict ok, the scratch swept", async () => {
    const h = house();
    const answer = await walkHouse(h.run, { id: "fixed", revision: () => "a".repeat(40) });
    expect(answer.doors.map((d) => d.door)).toEqual([...WALK_DOORS]);
    expect(answer.doors.every((d) => d.ok)).toBe(true);
    expect(answer.verdict).toBe("ok");
    expect(answer.revision).toBe("a".repeat(40));
    const deleted = h.lines.filter((l) => l[0] === "delete").map((l) => l[1]);
    expect(deleted).toContain("title=lar:///ha.ka.ba/shrine/spirit/cw-fixed");
    expect(deleted).toContain("title=lar:///ha.ka.ba/memory/stream/cw-fixed-1-entry");
    expect(h.lines.find((l) => l[0] === "rename")).toContain("mu=_0");
  });

  test("a door that refuses reads red with its own code; the walk goes on and the verdict names it", async () => {
    const refused: Ran = { code: 1, out: `${JSON.stringify({ ok: false, error: { code: "write-refused", message: "no" } })}\n` };
    const answer = await walkHouse(house({ put: refused, oracle: { code: 3, out: "unreachable\n" } }).run, { id: "fixed", revision: () => "unread" });
    expect(answer.doors.find((d) => d.door === "put")).toEqual({ door: "put", ok: false, code: "write-refused" });
    expect(answer.doors.find((d) => d.door === "oracle")).toEqual({ door: "oracle", ok: false, code: "exit3" });
    expect(answer.doors.find((d) => d.door === "hum")?.ok).toBe(true);
    expect(answer.verdict).toBe("red");
    expect(answer.red).toEqual(["put:write-refused", "oracle:exit3", "meme:write-refused"]);
  });

  test("the meme door reads red where a stale base moves the record", async () => {
    const h = house();
    const orig = h.run;
    const answer = await walkHouse(async (argv) => (argv.includes("text=three") ? okEnvelope({ decision: "put" }) : orig(argv)), { id: "fixed", doors: ["meme"], revision: () => "unread" });
    expect(answer.red).toEqual(["meme:stale-base-moved"]);
    expect((await walkHouse(h.run, { id: "fixed", doors: ["meme"], revision: () => "unread" })).verdict).toBe("ok");
  });

  test("a rename preview that lands reads red", async () => {
    const h = house();
    const orig = h.run;
    const answer = await walkHouse(async (argv) => (argv[0] === "get" && argv[1]?.endsWith("-moved") ? okEnvelope() : orig(argv)), { id: "fixed", doors: ["rename"], revision: () => "unread" });
    expect(answer.red).toEqual(["rename:preview-landed"]);
  });

  test("a get that returns other bytes and a rename that lands read red", async () => {
    const h = house({ get: okEnvelope({ has: "other" }), rename: okEnvelope({ decision: "conflict" }) });
    const answer = await walkHouse(h.run, { id: "fixed", revision: () => "unread" });
    expect(answer.red).toEqual(["get:text-unread", "rename:decision-conflict", "meme:base-unread"]);
  });

  test("a subset walks only the named doors, in walk order, and a stray word refuses", async () => {
    expect(doorsOf("delete,put")).toEqual(["put", "delete"]);
    expect(doorsOf(["get", "put"])).toEqual(["put", "get"]);
    expect(doorsOf(undefined)).toBeUndefined();
    expect(() => doorsOf("put,dance")).toThrow(/doors= takes/);
    const answer = await walkHouse(house().run, { id: "fixed", doors: ["put", "get", "delete"], revision: () => "unread" });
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
