/**
 * surface-help — `lares surface` stands in the command table with its own help entries, one per sub-door, and the
 * top-level list names it on one line, its depth unfolding per door (progressive display; help-flags.test.ts reads every entry).
 */
import { describe, expect, test, vi, afterEach } from "vitest";
import { COMMANDS, dispatch } from "../src/bin/lares.js";

async function run(argv: string[]): Promise<{ code: number; out: string }> {
  const out: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  vi.spyOn(console, "error").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  return { code: await dispatch(argv), out: out.join("\n") };
}
afterEach(() => vi.restoreAllMocks());

describe("lares surface help", () => {
  test("the command table holds `surface`", () => {
    const entry = COMMANDS.find((c) => c.name === "surface");
    expect(entry).toBeDefined();
  });

  // The surface door flipped to its carriers (comms landings 10 + 23): each verb's carrier holds its words, rendered through the
  // wiki; the contact walk's `help` door reads that each verb routes and its examples bind.
  test("★ the top-level list names `surface` on one line; its depth unfolds at `lares help surface` ★", async () => {
    const r = await run(["help"]);
    expect(r.out.split("\n").filter((l) => /^\s+(✍ )?surface\s/.test(l))).toHaveLength(1);
  });
});
