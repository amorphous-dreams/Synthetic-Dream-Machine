/**
 * pulama-stands-reads-the-house — the CLI reads whether a pūlama keeps this house from the house itself: inside the vessel
 * `LAR_PULAMA_SOCKET` (compose sets it, empty when off); on the host the pūlama's own record store under
 * `$LAR_ROOT/hearth/pulama/records`. No home directory and no surface env file takes part.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pulamaStands } from "../src/house-config.js";

const KEYS = ["HOME", "LAR_ROOT", "LARES_PULAMA", "LAR_PULAMA_SOCKET"] as const;
let dir: string;
let prior: Record<string, string | undefined>;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "house-config-"));
  prior = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  process.env["LAR_ROOT"] = join(dir, "house");
  delete process.env["LAR_PULAMA_SOCKET"];
});
afterEach(() => {
  for (const k of KEYS) { if (prior[k] === undefined) delete process.env[k]; else process.env[k] = prior[k]; }
  rmSync(dir, { recursive: true, force: true });
});

describe("pulama-stands-reads-the-house", () => {
  it("a house holding no pūlama records reads none", () => {
    expect(pulamaStands()).toBe(false);
    mkdirSync(join(dir, "house", "hearth"), { recursive: true });
    expect(pulamaStands()).toBe(false);
  });

  it("the pūlama's record store under the hearth reads as its custody", () => {
    mkdirSync(join(dir, "house", "hearth", "pulama", "records"), { recursive: true });
    expect(pulamaStands()).toBe(true);
  });

  it("RED the operator's own surface env under HOME decides nothing, and neither does LARES_PULAMA", () => {
    process.env["HOME"] = join(dir, "operator");
    mkdirSync(join(dir, "operator", ".lares"), { recursive: true });
    writeFileSync(join(dir, "operator", ".lares", "lares-surface.env"), "LARES_PULAMA=1\n");
    process.env["LARES_PULAMA"] = "1";
    expect(pulamaStands()).toBe(false);
  });

  it("an unnamed house root refuses by name", () => {
    delete process.env["LAR_ROOT"];
    expect(() => pulamaStands()).toThrow(/LAR_ROOT names no house root/);
  });

  it("inside the vessel the compose-set socket names the pūlama; empty, the house answers", () => {
    process.env["LAR_PULAMA_SOCKET"] = "/pulama/socket/pulama.sock";
    expect(pulamaStands()).toBe(true);
    process.env["LAR_PULAMA_SOCKET"] = "";
    expect(pulamaStands()).toBe(false);
  });
});
