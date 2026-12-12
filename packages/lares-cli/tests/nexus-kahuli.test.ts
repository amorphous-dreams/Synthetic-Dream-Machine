/**
 * nexus-kahuli — the tier-parameterized OVERTURN verb and its composed rite (the approved command surface).
 *
 *   lares nexus kahuli engine    the SLOW ratchet (engineCid = the engine CID) — HELD: advancing it
 *                                re-binds membership mesh-wide; the graceful forward-rebind span awaits rulings.
 *   lares nexus rite kahuli      the composed overturn, diff-gated + idempotent, the deliberate build's home.
 *
 * The grammar names no tier: it drifts by use and holds no epoch, so `kahuli grammar` refuses as an unknown tier.
 */
import { afterEach, beforeEach, describe, test, expect, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdNexus } from "../src/commands/nexus.js";
import type { ParsedArgs } from "../src/parse-args.js";

const args = (positional: string[], flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "nexus", positional, options: {}, flags } as unknown as ParsedArgs);

describe("lares nexus kahuli — the tier-parameterized overturn", () => {
  let root: string;
  let errs: string[];
  let logs: string[];
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "lares-kahuli-"));
    saved["LAR_ROOT"] = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = root;                 // isolates the genesis-dir read to an empty tree
    errs = []; logs = [];
    vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { errs.push(a.join(" ")); });
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { logs.push(a.join(" ")); });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    if (saved["LAR_ROOT"] === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved["LAR_ROOT"];
    rmSync(root, { recursive: true, force: true });
  });

  test("★ engine is HELD — a deliberate not-yet, distinct from an unknown verb ★", async () => {
    const code = await cmdNexus(args(["kahuli", "engine"]));
    expect(code).not.toBe(0);
    // The message names the HOLD and its reason, never "unknown verb" — the tier is real, its advance withheld.
    const said = [...errs, ...logs].join("\n");
    expect(said).toMatch(/held/i);
    expect(said).not.toMatch(/unknown verb/i);
  });

  test("grammar names no tier — it refuses as an unknown tier, the grammar holds no epoch", async () => {
    const out: string[] = [];
    const w = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => { out.push(String(c)); return true; });
    expect(await cmdNexus(args(["kahuli", "grammar"], { json: true }))).toBe(2);
    w.mockRestore();
    expect(out.join("")).toContain('unknown tier \\"grammar\\"');
  });

  test("no tier / an unknown tier refuses — through the emit choke point, not past it", async () => {
    // The refusal is an EMISSION now. Under json=true `emit` renders the
    // machine payload, so the usage prose reaches a HUMAN and the verdict reaches an AGENT — the reading
    // this door used to withhold under json=true.
    const out: string[] = [];
    const w = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => { out.push(String(c)); return true; });
    expect(await cmdNexus(args(["kahuli"], { json: true }))).toBe(2);
    expect(await cmdNexus(args(["kahuli", "corpus"], { json: true }))).toBe(2);
    const payloads = out.join("").trim().split("\n").map((l) => JSON.parse(l) as { ok: boolean; error?: { code?: string; message?: string } });
    expect(payloads.every((p) => p.ok === false && p.error?.code === "usage")).toBe(true);
    expect(payloads[1]?.error?.message, "the refusal names the tier it refused").toContain("corpus");
    w.mockRestore();

    // CONTROL — at a terminal the same refusal prints the tier menu as prose and emits no payload.
    const wasTty = process.stdout.isTTY;
    Object.defineProperty(process.stdout, "isTTY", { value: true, configurable: true });
    try {
      errs.length = 0;
      expect(await cmdNexus(args(["kahuli"]))).toBe(2);
      expect(errs.join("\n")).toMatch(/kahuli engine/);
    } finally {
      Object.defineProperty(process.stdout, "isTTY", { value: wasTty, configurable: true });
    }
  });

  test("★ the rite table lists `kahuli` — the composed front door is registered ★", async () => {
    const code = await cmdNexus(args(["rite"]));    // no petname → prints the table, returns 0
    expect(code).toBe(0);
    expect(errs.join("\n")).toMatch(/kahuli/);
  });
});
