/**
 * L2 · A DECLARATION AGREES WITH WHAT THE DOOR ANSWERS: every door a canon carrier spells names a live door.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/the-laws
 */
/**
 * THE TERMINAL'S HALF OF HELP: the shim verbs answer their own entries, an unspelled door refuses by name, and the top-level list
 * marks the signing verbs. Whether every carrier's door names a live command, and every command a carrier spells, rides the contact
 * walk's `help` door against the live house (lar:///engine.house.answers): the house tests its own composition.
 */
import { describe, test, expect, vi } from "vitest";
import { dispatch, COMMANDS } from "../../src/bin/lares.js";
import { seatHelpRenderer } from "../../src/command-help.js";
import { SHIM_VERBS } from "../../src/host-bridge.js";
import { KAHUA_OPERATOR_VERBS } from "@lararium/node";

/** One dispatch's exit and what it printed to each stream. */
async function said(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = [], err: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.join(" ")); });
  const error = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.join(" ")); });
  try { return { code: await dispatch(argv), out: out.join("\n"), err: err.join("\n") }; }
  finally { log.mockRestore(); error.mockRestore(); }
}

describe("the per-command help, rendered by the wiki", () => {
  test("every verb the host shim answers holds a help entry: `lares help <shim verb>` reads it, never `unknown command`", async () => {
    expect([...SHIM_VERBS].sort()).toEqual(["build", "down", "found", "logs", "pulama", "rebuild", "reset", "up"]);
    // `found` stands in the CLI table too: its help reads its carrier through the wiki, as every command's does.
    expect(COMMANDS.some((c) => c.name === "found")).toBe(true);
    for (const verb of [...SHIM_VERBS].filter((v) => !COMMANDS.some((c) => c.name === v))) {
      const r = await said(["help", verb]);
      expect({ verb, code: r.code, err: r.err }).toEqual({ verb, code: 0, err: "" });
      expect(r.out).toContain(`lares ${verb}`);
      expect(r.out).toContain("tools/lares-container.sh");
    }
    // CONTROL: a name neither table holds refuses as unknown.
    const was = seatHelpRenderer(() => ({ ok: true, text: "" }));
    let r: Awaited<ReturnType<typeof said>>;
    try { r = await said(["help", "upp"]); } finally { seatHelpRenderer(was); }
    expect(r.code).toBe(2);
    expect(r.err).toMatch(/unknown command "upp"/);
  });

  test("the top-level ✍ mark says which of kahua's sub-verbs hold a key: the hand-only entries the store door names, no others", async () => {
    const kahua = COMMANDS.find((c) => c.name === "kahua")!;
    expect([...(kahua.signsOnly ?? [])].sort()).toEqual([...KAHUA_OPERATOR_VERBS].map((entry) => entry.replace(/^kahua-/, "")).sort());
    const r = await said(["help"]);
    // The door's line lists kahua's verbs (its verb table), so each signing verb wears its mark in place, and no other verb does.
    const line = r.out.split("\n").find((l) => /^\s+✍ kahua\s/.test(l));
    expect(line, "the top-level list draws a ✍ kahua line").toBeDefined();
    const verbs = line!.replace(/^\s+✍ kahua\s+/, "").split(" · ");
    expect(verbs.filter((v) => v.startsWith("✍ ")).map((v) => v.slice(2)).sort()).toEqual([...(kahua.signsOnly ?? [])].sort());
    // CONTROL: a command that holds a key whole draws no such line.
    expect(r.out).not.toMatch(/^\s+✍ promote\s.*alone\)$/m);
  });
});
