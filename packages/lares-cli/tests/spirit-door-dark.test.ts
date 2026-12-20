/**
 * spirit-door-dark — a summoned body's `spirit om <pet> stream=<address>` that meets a door staying dark hands the same line
 * back and founds nothing.
 */
import { describe, expect, test, vi } from "vitest";
import { cmdSpirit } from "../src/commands/spirit.js";
import type { ParsedArgs } from "../src/parse-args.js";

const LINE = ["spirit", "om", "pueo", "stream=lar://forge/ha.ka.ba/shrine/spirit/pueo/s"];
const args = { command: "spirit", positional: ["om", "pueo"], options: { stream: "lar://forge/ha.ka.ba/shrine/spirit/pueo/s" }, flags: { json: true } } as unknown as ParsedArgs;

describe("cmdSpirit om, door staying dark", () => {
  test("the words say to run the same line again, and never name lares found", async () => {
    const chunks: string[] = [];
    const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
    const err = vi.spyOn(console, "error").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
    let exit = 0;
    try { exit = await cmdSpirit(args, { doorWait: async () => ({ returned: false, looks: 90 }), argv: () => LINE }); }
    finally { out.mockRestore(); err.mockRestore(); }
    const said = chunks.join("");
    expect(exit).not.toBe(0);
    expect(said).toMatch(/run the same line again: lares spirit om pueo stream=/);
    expect(said).not.toMatch(/lares found/);
  });
});
