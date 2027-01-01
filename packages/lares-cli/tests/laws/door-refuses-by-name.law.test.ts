/**
 * L1 · AN UNKNOWN DOOR, VERB OR FLAG REFUSES BY NAME, EXIT 2, BEFORE ANY HANDLER RUNS.
 *
 * Inputs: every live command crossed with a dash flag; every declared verb table crossed with an
 * unknown verb; an unknown top-level name, bare and through `lares help`. Seeds: the literal cases fixed bugs
 * left (a retired door, a retired sub-door). A param binds where its carrier lives (`line-bind.ts`): the vessel's `call` binds
 * the line alone, so the law seats a binder that answers as the vessel answers an unknown param and a retired posture, and
 * proves the line stops by name before its handler runs. Whether the live carriers bind each line rides the contact walk.
 * Control: a line the binder passes reaches its handler, and a live door never refuses.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { describe, expect, test } from "vitest";
import { seatLineBinder } from "../../src/line-bind.js";
import { UNKNOWN, commands, door, flagReadingCommands, verbTables } from "./harness.js";

describe("L1 · an unknown door, verb or flag refuses by name, exit 2", () => {
  test.each(flagReadingCommands().map((c) => [c.name]))("`%s --unknown` refuses `dash-flag-refused`, naming the door's help", async (name) => {
    const r = await door([name, `--${UNKNOWN}`]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("dash-flag-refused");
    expect(r.err).toContain(`lares help ${name}`);
  });

  // A pass-through door hands an unknown word to another program's grammar, whose own parser owns that exit (`mempalace`).
  const passes = new Set(commands().filter((c) => c.passesThrough !== undefined).map((c) => c.name));
  test.each(verbTables().filter((t) => !passes.has(t.door.split(" ")[0]!)).map((t) => [t.door]))("`%s <unknown verb>` refuses with exit 2", async (name) => {
    expect((await door([name, UNKNOWN])).code).toBe(2);
  });

  test("an unknown top-level name refuses, bare and through `lares help`", async () => {
    expect((await door([UNKNOWN])).code).toBe(2);
    expect((await door(["help", UNKNOWN])).code).toBe(2);
  });

  describe("seeds: the literal cases fixed bugs left", () => {
    test.each([
      ["a retired door", ["cleanup-days"]],
      ["a retired sub-door", ["vessel", "wire"]],
      ["a sub-verb a read never answers", ["vessel", "read", "sensorium"]],
    ])("%s refuses with exit 2, naming what it refused", async (_why, argv) => {
      const r = await door(argv);
      expect(r.code).toBe(2);
      expect(`${r.err}\n${r.out}`).toContain(argv.at(-1)!.replace(/=.*$/, ""));
    });
  });

  describe("a param the carrier takes nowhere stops the line by name, before its handler runs", () => {
    // The binder answers as the vessel's `call` answers (`bindCall`'s `param-unknown`), so no handler may run after it.
    const vessel = async (words: readonly string[], params: Readonly<Record<string, unknown>>) => {
      const stray = Object.keys(params).find((n) => n === UNKNOWN || n === "install");
      return stray === undefined ? null : { code: "param-unknown", message: `param-unknown: ${words.slice(0, 2).join(".")} takes no param "${stray}"` };
    };
    test.each([
      ["an unknown param", ["repo", "read", `${UNKNOWN}=1`]],
      ["a retired posture", ["vessel", "stand", "install=true"]],
    ])("%s refuses with exit 2, naming the param", async (_why, argv) => {
      const asked: string[][] = [];
      const was = seatLineBinder(async (words, params) => { asked.push([...words]); return vessel(words, params); });
      try {
        const r = await door(argv);
        expect(r.code).toBe(2);
        expect(r.err).toContain(`param-unknown`);
        expect(r.err).toContain(argv.at(-1)!.replace(/=.*$/, ""));
        expect(asked).toEqual([argv.filter((w) => !w.includes("="))]);
      } finally { seatLineBinder(was); }
    });
    test("CONTROL: a line with no params and no word past its verb asks no binder", async () => {
      let asked = 0;
      const was = seatLineBinder(async () => { asked++; return null; });
      try { await door(["repo", "read"]); } finally { seatLineBinder(was); }
      expect(asked).toBe(0);
    });
  });

  describe("CONTROL: a live door answers, so the law can tell a refusal from a door", () => {
    test("a live door's help asks the wiki and returns 0", async () => {
      expect((await door(["help", "vessel"])).code).toBe(0);
      expect((await door(["help", "repo"])).code).toBe(0);
    });
    test("a declared param never reads as unknown", async () => {
      const r = await door(["repo", "read", "brief=true"]);
      expect(r.err).not.toMatch(/unknown param/i);
    });
  });
});
