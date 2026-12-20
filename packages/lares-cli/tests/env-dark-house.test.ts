/**
 * env-dark-house — a root with no hearth that shares the house's door says the house stands down, and never names `lares found`;
 * an unfounded root with no door keeps its advice.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rendezvousDir } from "@lararium/mesh/rendezvous-path";
import { HouseStandsDown, VesselKeyAbsent, doorSharedWithoutHearth, noVesselKeyError, vesselDid } from "../src/env.js";

describe("vesselDid with no vessel key", () => {
  let root = "";
  let saved: string | undefined;
  beforeEach(() => { saved = process.env["LAR_ROOT"]; root = mkdtempSync(join(tmpdir(), "dark-house-")); process.env["LAR_ROOT"] = root; });
  afterEach(() => { if (saved === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved; rmSync(root, { recursive: true, force: true }); });

  test("a shared door's directory makes the refusal say the house stands down", async () => {
    mkdirSync(rendezvousDir(process.getuid?.() ?? 0), { recursive: true, mode: 0o700 });
    const err = await vesselDid().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HouseStandsDown);
    expect(err).toBeInstanceOf(VesselKeyAbsent);
    expect((err as Error).message).toMatch(/stands down/);
    expect((err as Error).message).toMatch(/comes back by itself/);
    expect((err as Error).message).not.toMatch(/lares found/);
  });
});

describe("noVesselKeyError", () => {
  test("a shared door reads as the house standing down", () => {
    const err = noVesselKeyError("/lar/hearth/vessel", true);
    expect(err).toBeInstanceOf(HouseStandsDown);
    expect(err.name).toBe("VesselKeyAbsent");
    expect(err.message).not.toMatch(/found/);
  });
  test("no shared door keeps the founding advice", () => {
    const err = noVesselKeyError("/lar/hearth/vessel", false);
    expect(err).not.toBeInstanceOf(HouseStandsDown);
    expect(err.message).toMatch(/lares found/);
  });
  test("the door counts as shared where its directory stands", () => {
    expect(doorSharedWithoutHearth(1000, (p) => p === "/tmp/lares-1000")).toBe(true);
    expect(doorSharedWithoutHearth(1000, () => false)).toBe(false);
  });
});
