import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its ward acts ask the suite's person (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, test, expect, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdPersona } from "../src/commands/persona.js";
import { cmdFound } from "../src/commands/found.js";
import type { ParsedArgs } from "../src/parse-args.js";
import { makeNodePersonaDeclarationStore } from "@lararium/node";

// The room each test and hook takes, stated where the file loads: a founding derives a key and every seat seals a
// entry, so a case here runs for seconds. A timeout stated inside a hook reaches no case the runner already collected.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const saved: Record<string, string | undefined> = {};
const env = (key: string, value: string | undefined): void => {
  saved[key] = process.env[key];
  if (value === undefined) delete process.env[key]; else process.env[key] = value;
};

const found = (flags: Record<string, boolean>, options: Record<string, string> = { name: "veil-one" }): ParsedArgs =>
  ({ command: "found", positional: [], options, flags: { json: true, ...flags } });

describe("the root split runs at every founding (one route, no option)", () => {
  let root: string;
  const outputs: string[] = [];
  const wire: string[] = [];
  beforeEach(() => {
    vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
    root = mkdtempSync(join(tmpdir(), "lares-split-opt-in-"));
    env("LAR_ROOT", root);
    outputs.length = 0; wire.length = 0;
    vi.spyOn(console, "log").mockImplementation((line) => { outputs.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation((line) => { outputs.push(String(line)); });
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { wire.push(String(chunk)); return true; });
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
    // A STAGED root (the card's read-back stands in).
    writeFileSync(join(root, ".lar-test-scratch"), "");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    rmSync(root, { recursive: true, force: true });
  });

  test("every founding splits persona zero's root under its own route (operator ruling 2026-12-11): both off-device shares print, the device share seals", async () => {
    expect(await cmdFound(found({ hearth: true }))).toBe(0);
    expect(wire.join("\n")).toContain('"rootSplit":"armed"');
    expect(outputs.join("\n")).toContain("SHARES ARE KEYS");
    expect(outputs.some((line) => line.includes("recorded-code"))).toBe(true);
    expect(outputs.some((line) => line.includes("escrow-carrier"))).toBe(true);
  });

  test("each face `faces=` names splits too, and a founding run again splits nothing twice", async () => {
    expect(await cmdFound(found({ hearth: true }, { name: "veil-one", faces: "veil-two" }))).toBe(0);
    expect(outputs.filter((line) => line.includes("recorded-code")).length).toBe(2);
    expect(wire.join("\n")).toMatch(/"rootSplit":"armed"[\s\S]*"rootSplit":"armed"/);
  });

  test("persona new carries no root split: a Handle and a seat land, and its answer names no split", async () => {
    expect(await cmdFound(found({ hearth: true }))).toBe(0);
    wire.length = 0;
    expect(await cmdPersona({ command: "persona", positional: ["new", "0"], options: { name: "veil-one", handle: "outward", chair: "first-chair" }, flags: { json: true, seat: true } })).toBe(0);
    expect(await (await makeNodePersonaDeclarationStore()).get(0)).toMatchObject({ handle: "outward", seat: true, chair: "first-chair" });
    expect(wire.join("\n")).not.toContain("rootSplit");
  });
});
