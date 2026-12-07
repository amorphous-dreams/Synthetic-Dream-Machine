/**
 * L3 · A REFUSAL POINTS AT THE HELP YOUR WIKI RENDERS: a door that refuses an unknown verb exits 2 and ends on its usage line and
 * the `lares help <door>` line (`helpLines`); `lares help <door>` renders, through the worn face's wiki, every carrier whose cli
 * spelling starts with the door's words.
 *
 * The refusals run through the real dispatcher, under a scratch LAR_ROOT and HOME, so a door that reads an unknown word as an
 * argument reaches nothing of the operator's; the refusing doors read from the command sources, plus the tunnel doors. Help
 * here proves the terminal's half alone: the span it sends and what it prints of the answer. Whether the carriers render whole
 * rides the contact walk's `help` door against the live house (lar:///engine.house.answers), never a wiki a test composes.
 * A scratch house stands dark, so its `lares help` names the door that stands one.
 * Control: a refusal that drops its lines or exits clean reads red.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L3
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doorHelpSpan, helpLines, seatHelpRenderer } from "../../src/command-help.js";
import { commands, door, UNKNOWN, verbTables } from "./harness.js";

const SRC = join(import.meta.dirname, "..", "..", "src", "commands");

/** The doors whose source refuses with `helpLines`, read from the command sources. */
function refusingDoors(): string[] {
  const found = new Set<string>();
  for (const f of readdirSync(SRC)) {
    if (!f.endsWith(".ts")) continue;
    for (const m of readFileSync(join(SRC, f), "utf8").matchAll(/refuseUsage\(args, "([a-z -]+)", helpLines\("\1"\)/g)) found.add(m[1]!);
  }
  // A pass-through door hands an unknown word to another program's grammar, whose own parser refuses it.
  const passes = new Set(commands().filter((c) => c.passesThrough !== undefined).map((c) => c.name));
  for (const { door: d } of verbTables()) if (d !== "vessel" && !passes.has(d.split(" ")[0]!)) found.add(d);
  return [...found].sort();
}

/** A refusal reads true when it exits 2 and its stderr ends with the door's lines. */
const refusalCarries = (r: { code: number; err: string }, key: string): boolean =>
  r.code === 2 && r.err.trimEnd().endsWith(helpLines(key).join("\n").trimEnd());

const saved: Record<string, string | undefined> = {};
let scratch = "";
beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), "law-l3-"));
  for (const k of ["LAR_ROOT", "HOME", "XDG_STATE_HOME"]) saved[k] = process.env[k];
  process.env["LAR_ROOT"] = join(scratch, "root");
  process.env["HOME"] = join(scratch, "home");
  process.env["XDG_STATE_HOME"] = join(scratch, "state");
});
afterAll(() => {
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  rmSync(scratch, { recursive: true, force: true });
});

describe("L3 · a refusal points at the help your wiki renders", () => {
  // A sub-door that takes a positional where a sub-verb would stand (`persona raise-sign <challenge-json>`) holds no verb for an
  // unknown name to miss: its refusal rides a missing argument, which `tests/fewer-front-doors.test.ts` walks.
  const TAKES_A_POSITIONAL = new Set(["persona raise-sign"]);
  test.each(refusingDoors().filter((k) => !TAKES_A_POSITIONAL.has(k)).map((k) => [k]))("`%s` refuses an unknown verb with its lines, exit 2", async (key) => {
    const r = await door([...key.split(" "), UNKNOWN, "json=false"]);
    expect(refusalCarries(r, key)).toBe(true);
  });

  test("each refusal's lines name its usage and the help that renders the rest", () => {
    expect(helpLines("library")).toEqual(["usage: lares library …", "  lares help library  renders its carriers through your wiki"]);
  });

  test("a door's help asks the wiki for every carrier its words spell, through the cli skin, and prints what renders", async () => {
    const span = doorHelpSpan(["vessel", "stand"]);
    expect(span).toContain('re="^lares vessel stand( |$)"');
    expect(span).toContain("afford:cli[spells]");
    expect(span).toContain("afford:cli[also]");
    expect(span).toContain('$tiddler="lar:///ha.ka.ba/lararium/tw5/afford/skin/cli"');
    const asked: string[] = [];
    const was = seatHelpRenderer((sent) => { asked.push(sent); return { ok: true, text: "usage: lares vessel stand …\n" }; });
    try {
      const r = await door(["help", "vessel", "stand"]);
      expect(r.code).toBe(0);
      expect(r.out).toContain("usage: lares vessel stand …");
      expect(asked).toEqual([span]);
    } finally { seatHelpRenderer(was); }
  });

  test("a name no door answers refuses from the door table; a door's words no carrier spells refuse by the wiki, exit 2", async () => {
    let asked = 0;
    const was = seatHelpRenderer(() => { asked++; return { ok: true, text: "" }; });
    try {
      const unknown = await door(["help", UNKNOWN]);
      expect(unknown.code).toBe(2);
      expect(unknown.err).toContain(`unknown command "${UNKNOWN}"`);
      expect(asked).toBe(0);
      const unspelled = await door(["help", "vessel", UNKNOWN]);
      expect(unspelled.code).toBe(2);
      expect(unspelled.err).toContain(`no carrier in your wiki spells "lares vessel ${UNKNOWN}"`);
      expect(asked).toBe(1);
    } finally { seatHelpRenderer(was); }
  });

  test("a dark house's help names the door that stands one; bare `lares` speaks the house", async () => {
    const was = seatHelpRenderer(() => ({ ok: false, reason: "the house stands down" }));
    try {
      const asked = await door(["help", "library"]);
      expect(asked.code).toBe(0);
      expect(asked.err).toContain("lares vessel stand");
    } finally { seatHelpRenderer(was); }
    const bare = await door([]);
    expect(bare.code).toBe(0);
    expect(bare.out).toContain("lar:///lares.lararium.status");
    expect(bare.out).toContain("the house stands dark");
    expect(bare.out).toContain("keys: get=");
  });

  test("the source scan finds the refusing doors", () => {
    expect(refusingDoors().length).toBeGreaterThan(10);
  });

  test("CONTROL: a refusal that drops its lines, or exits clean, reads red", () => {
    const lines = helpLines("library").join("\n");
    expect(refusalCarries({ code: 2, err: `lares library: unknown sub-verb "x"\n${lines}` }, "library")).toBe(true);
    expect(refusalCarries({ code: 2, err: 'lares library: unknown sub-verb "x"' }, "library")).toBe(false);
    expect(refusalCarries({ code: 0, err: lines }, "library")).toBe(false);
  });
});
