/**
 * `lares shore` — the door's own reading of an act and of the island's answer.
 *
 * The command sends one `wiki-act` line and reads the island's answer back. These vectors pin the two
 * pure halves: which args an act sends, and how an outcome reads. Control: a refusal the island named
 * keeps its name, and a failed verb never reads as an answer.
 */
import { describe, test, expect } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { SHORE_ACTS, shoreArgs } from "../src/commands/shore.js";
import { SHORE_VERB, askMovedUnder, askShore, readShoreAnswer } from "../src/shore-core.js";
import { movedUnderLine } from "../src/commands/census.js";
import type { ParsedArgs } from "../src/parse-args.js";
import type { SubmitResult } from "../src/verb-result.js";
import { COMMANDS } from "../src/bin/lares.js";

const parsed = (positional: string[], options: Record<string, string> = {}, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ positional, options, flags }) as unknown as ParsedArgs;
const done = (output: Record<string, unknown>): SubmitResult =>
  ({ status: "done", requestId: "req-1", results: { [VERB_RESULT_KEY]: { ok: true, output } } });

describe("lares shore reads an act", () => {
  test("list sends the list act", () => {
    expect(shoreArgs("list", parsed([]))).toEqual({ args: { op: "list" } });
  });
});

describe("lares shore reads an answer to a moved-under row (floor-design §18 G5)", () => {
  test("keep and drop name one row by title, bag and the digest the census printed", () => {
    const bag = "lar:///ha.ka.ba/bags/lares";
    expect(shoreArgs("keep", parsed(["keep", "lar:///a.b.c/x"], { bag, base: "d".repeat(64) }))).toEqual({ args: { op: "keep", title: "lar:///a.b.c/x", bag, base: "d".repeat(64) } });
    expect(shoreArgs("drop", parsed(["drop", "lar:///a.b.c/x"], { bag, base: "d".repeat(64) }))).toEqual({ args: { op: "drop", title: "lar:///a.b.c/x", bag, base: "d".repeat(64) } });
    expect(shoreArgs("fold", parsed(["fold", "lar:///a.b.c/x"], { bag, base: "d".repeat(64) }))).toEqual({ args: { op: "fold", title: "lar:///a.b.c/x", bag, base: "d".repeat(64) } });
  });
  test("the list's moved rows read off every island's floor shore, each page, each row once (askMovedUnder)", async () => {
    const row = (title: string) => ({ bag: "lar:///ha.ka.ba/bags/lares", title, base: null, floor: "f".repeat(64), digest: "d".repeat(64) });
    const asked: Array<[string, Record<string, unknown>]> = [];
    const run = (async (verb: string, args: Record<string, unknown>) => {
      const island = verb === "wiki-act" ? "wiki" : "daemon";
      const inner = (verb === "wiki-act" ? args["args"] : args) as Record<string, unknown>;
      asked.push([island, inner]);
      const output = island === "wiki"
        ? (inner["after"] === undefined ? { ok: true, moved: [row("a")], movedCount: 2, next: "k1" } : { ok: true, moved: [row("b")], movedCount: 2 })
        : { ok: true, moved: [row("a")], movedCount: 1 };
      return { status: "done", requestId: "r", results: { [VERB_RESULT_KEY]: { ok: true, output } } };
    }) as never;
    const read = await askMovedUnder("did:x", null, run);
    expect(read.rows.map((r) => `${r.island} ${r.title}`)).toEqual(["wiki a", "wiki b"]);
    expect(read.unanswered).toEqual([]);
    expect(asked.map(([island, a]) => `${island} ${String(a["op"])} ${String(a["after"] ?? "")}`)).toEqual(["wiki moved ", "wiki moved k1", "daemon moved "]);
    expect(movedUnderLine(read.rows[0]!, "  ")).toMatch(/lares shore fold "a" bag=/);
  });
  test("CONTROL: no title, two titles, no bag or no digest each stop at usage", () => {
    const bag = "lar:///ha.ka.ba/bags/lares";
    expect(shoreArgs("keep", parsed(["keep"], { bag, base: "d" }))).toHaveProperty("usage");
    expect(shoreArgs("keep", parsed(["keep", "x", "y"], { bag, base: "d" }))).toHaveProperty("usage");
    expect(shoreArgs("drop", parsed(["drop", "x"], { base: "d" }))).toHaveProperty("usage");
    expect(shoreArgs("drop", parsed(["drop", "x"], { bag }))).toHaveProperty("usage");
  });
});

describe("lares shore reads an answer to a pending removal", () => {
  test("one carrier names itself; the bag rides where a person named it", () => {
    expect(shoreArgs("restore", parsed(["restore", "lar:///a.b.c/x"]))).toEqual({ args: { op: "restore", uris: ["lar:///a.b.c/x"] } });
    expect(shoreArgs("remove", parsed(["remove", "lar:///a.b.c/x"], { bag: "lar:///ha.ka.ba/bags/lares" })))
      .toEqual({ args: { op: "remove", uris: ["lar:///a.b.c/x"], bag: "lar:///ha.ka.ba/bags/lares" } });
  });
  test("an answer over many carries the count its giver read", () => {
    expect(shoreArgs("restore", parsed(["restore"], { count: "7" }, { all: true }))).toEqual({ args: { op: "restore", all: true, count: 7 } });
    expect(shoreArgs("remove", parsed(["remove", "lar:///a.b.c/x", "lar:///a.b.c/y"], { count: "2" })))
      .toEqual({ args: { op: "remove", uris: ["lar:///a.b.c/x", "lar:///a.b.c/y"], count: 2 } });
  });
  test("CONTROL: many with no count, all beside a name, no name at all and a count that names no number each stop at usage", () => {
    expect(shoreArgs("remove", parsed(["remove"], {}, { all: true }))).toHaveProperty("usage");
    expect(shoreArgs("remove", parsed(["remove", "lar:///a.b.c/x", "lar:///a.b.c/y"]))).toHaveProperty("usage");
    expect(shoreArgs("restore", parsed(["restore", "lar:///a.b.c/x"], { count: "1" }, { all: true }))).toHaveProperty("usage");
    expect(shoreArgs("restore", parsed(["restore"]))).toHaveProperty("usage");
    expect(shoreArgs("restore", parsed(["restore"], { count: "some" }, { all: true }))).toHaveProperty("usage");
  });
});

describe("two lines carry every shore act", () => {
  test("askShore wraps the act in `wiki-act` for the active wiki's island, sends the verb itself to the daemon island, and reads both answers", async () => {
    const sent: Array<{ name: string; args: Record<string, unknown> }> = [];
    const answer = await askShore({ op: "sense", uris: ["lar:///a.b.c/x"] }, "did:test", async (name, args) => {
      sent.push({ name, args });
      return done({ ok: true, op: "sense", pendingCount: 1 });
    });
    expect(sent).toEqual([
      { name: "wiki-act", args: { verb: "shore", args: { op: "sense", uris: ["lar:///a.b.c/x"] } } },
      { name: "shore", args: { op: "sense", uris: ["lar:///a.b.c/x"] } },
    ]);
    expect(answer).toMatchObject({ ok: true, output: { pendingCount: 2 } });
  });
});

describe("lares shore reads the island's answer", () => {
  test("an act that ran reads ok with its output", () => {
    const a = readShoreAnswer(done({ ok: true, op: "list", pending: [] }));
    expect(a).toMatchObject({ ok: true, refusal: null, why: null, requestId: "req-1" });
    expect(a.output["pending"]).toEqual([]);
  });
  test("a refusal keeps the island's name and reason", () => {
    expect(readShoreAnswer(done({ ok: false, refusal: "not-pending", why: "nothing pends" })))
      .toMatchObject({ ok: false, refusal: "not-pending", why: "nothing pends" });
  });
  test("CONTROL: a failed verb and an unreadable answer never read as ok", () => {
    expect(readShoreAnswer({ status: "error", requestId: "req-2", errorMessage: "no handler" })).toMatchObject({ ok: false, refusal: "verb-error", why: "no handler" });
    expect(readShoreAnswer(done({ pending: [] }))).toMatchObject({ ok: false, refusal: "shore-answer-unread" });
  });
});

describe("the door stands in the command table", () => {
  test("`shore` names its handler, and the verb it sends reads `shore`", () => {
    expect(COMMANDS.find((c) => c.name === "shore")).toBeDefined();
    expect(SHORE_VERB).toBe("shore");
    expect(SHORE_ACTS).toEqual(["list", "restore", "remove", "settle", "lift-kahua", "flush", "log", "keep", "drop", "fold"]);
  });
});
