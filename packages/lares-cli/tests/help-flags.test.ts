/**
 * ONE HELP SPELLING: `lares help` lists every door and exits 0; `lares help <door>` prints that door's own help; an unknown
 * name still refuses by name.
 */
import { seatHelpRenderer } from "../src/command-help.js";
import { describe, test, expect, vi, afterEach } from "vitest";
import { flattenVerbs } from "../src/verb-table.js";
import { dispatch, COMMANDS } from "../src/bin/lares.js";

async function run(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  try { const code = await dispatch(argv); return { code, out: out.join("\n"), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

describe("help flags", () => {
  test("a bare sub-verb door renders exactly its help, across the command table", async () => {
    for (const c of COMMANDS.filter((command) => command.verbs !== null)) {
      const help = await run(["help", c.name]);
      const bare = await run([c.name]);
      expect(bare, c.name).toEqual(help);
    }
  });

  test("★ `lares <door> help` renders exactly `lares help <door>` at every door, so `put help` writes nothing ★", async () => {
    const asked = { command: null, positional: ["help"], flags: {}, options: {} };
    const doors = COMMANDS.filter((c) => c.verbs !== null || c.passesThrough?.(asked as never) !== true);
    expect(doors.map((c) => c.name)).toEqual(expect.arrayContaining(["put", "get", "delete", "msg"]));
    for (const c of doors) expect(await run([c.name, "help"]), c.name).toEqual(await run(["help", c.name]));
  });

  test("RED: `lares <door> <verb> help` renders that verb's card at every door, so `vault lock help` locks nothing", async () => {
    const asked = (name: string, verb: string) => ({ command: name, positional: [verb, "help"], flags: {}, options: {} });
    const pairs = COMMANDS.flatMap((c) => c.verbs === null ? [] : flattenVerbs(c.name, c.verbs).filter((table) => table.door === c.name).flatMap((table) => table.verbs.filter((verb) => verb !== "help" && c.passesThrough?.(asked(c.name, verb) as never) !== true).map((verb) => [c.name, verb] as const)));
    expect(pairs).toEqual(expect.arrayContaining([["vault", "lock"], ["wiki", "share"]]));
    for (const pair of pairs) expect(await run([...pair, "help"]), pair.join(" ")).toEqual(await run(["help", ...pair]));
  });

  test("a sub-verb still reaches validation", async () => {
    const unknownVerb = await run(["library", "not-a-verb"]);
    expect(unknownVerb.code).toBe(2);
  });
  test("★ `help` prints the door list and exits 0 ★", async () => {
    const was = seatHelpRenderer(() => ({ ok: true, text: "lar:///library.oracle.speaks  Cast the I Ching by three coins" }));
    let base: Awaited<ReturnType<typeof run>>;
    try { base = await run(["help"]); } finally { seatHelpRenderer(was); }
    expect(base.code).toBe(0);
    expect(base.err).toBe("");
    expect(base.out).toContain("lar:///library.oracle.speaks");
  });
  test("`lares help <door>` prints its own help", async () => {
    const own = await run(["help", "bag"]);
    expect(own.code).toBe(0);
    expect(own.out).not.toContain("Commands:");
  });
  test("CONTROL: an unknown command still refuses by name, through the help door too", async () => {
    for (const argv of [["nope"], ["help", "nope"]]) {
      const r = await run(argv);
      expect(r.code).toBe(2);
      expect(r.err).toContain('unknown command "nope"');
    }
  });

  test("★ the top-level list reads as the first rung of progressive display: one line per door, every verb named once ★", async () => {
    // The width law lives at the carrier (a role holds 72 characters or fewer, api/pono/affordance), and depth unfolds per door
    // (`lares help <door>`, then a slot, then the whole), so the list names each door on one line and caps no terminal width.
    const r = await run(["help"]);
    for (const c of COMMANDS) {
      const entries = r.out.split("\n").filter((l) => new RegExp(`^\\s+(✍ )?${c.name}\\s`).test(l));
      expect(entries.length, c.name).toBe(1);
    }
  });


  test("★ the footer promise holds: every door's `lares help <door>` exits 0 and carries its long account ★", async () => {
    for (const c of COMMANDS) {
      const long = await run(["help", c.name]);
      expect(long.code, `${c.name}: ${long.err}`).toBe(0);
      expect(long.out.replace(/\s+/g, " "), c.name).toContain(c.summary.replace(/\s+/g, " "));
    }
  });
});
