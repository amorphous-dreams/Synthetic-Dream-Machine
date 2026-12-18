/**
 * THE RELEASE RIDES THE VESSEL'S OWN STAND (operator ruling 2026-12-18: a dark house raises no second hand on the store).
 * The hand's `lares vessel release` keeps only its word: the ask (which id, which act) rests beside the `.engine-falls`
 * record, and no doc dir, quarantine byte or manifest moves. The vessel reads the ask at its next stand, under its own store
 * claim and before it opens any id, acts it, and burns it.
 *
 *   A1  the ask moves no store byte: every file but the ask reads as it stood.
 *   A2  a stand with a bare ask returns the quarantined bytes, marks the hold released, and burns the ask.
 *   A3  a stand with a fresh ask starts the id empty under its own name; the bytes stay aside.
 *   A4  a stand with no ask moves nothing.
 *   A5  an id no hold names refuses at the ask, and nothing rests.
 */
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { actReleaseAsks, askQuarantineRelease, quarantineDoc, quarantineHolds, readReleaseAsks, releaseAsksPath } from "../src/doc-load-probe.js";

const roots: string[] = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

const DOC = "4NMNnkMhL8jXrdJ9jamS2rUEaQDq";
const liveOf = (storageDir: string): string => join(storageDir, "replica", DOC.slice(0, 2), DOC.slice(2));

/** One held id, its bytes moved aside as a boot's condemn moves them. */
function heldStore(): string {
  const storageDir = mkdtempSync(join(tmpdir(), "release-ask-"));
  roots.push(storageDir);
  mkdirSync(join(liveOf(storageDir), "snapshot"), { recursive: true });
  writeFileSync(join(liveOf(storageDir), "snapshot", "chunk"), "torn bytes");
  quarantineDoc(storageDir, { documentId: DOC, status: "torn", reason: "planted" }, { bagId: "lar:///ha.ka.ba/bags/daemon" });
  return storageDir;
}

/** Every file under the store with its bytes, the ask left out. */
function bytesOf(storageDir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p !== releaseAsksPath(storageDir)) out[relative(storageDir, p)] = readFileSync(p, "utf8");
    }
  };
  walk(storageDir);
  return out;
}

describe("the release ask: the hand's word rests, the vessel's stand acts it", () => {
  test("A1 — the ask moves no store byte", () => {
    const storageDir = heldStore();
    const before = bytesOf(storageDir);
    expect(askQuarantineRelease(storageDir, DOC, "restored")).toMatchObject({ ok: true });
    expect(bytesOf(storageDir)).toEqual(before);
    expect(readReleaseAsks(storageDir)).toEqual([{ documentId: DOC, act: "restored" }]);
    expect(quarantineHolds(storageDir).map((h) => h.manifest.documentId)).toEqual([DOC]);
  });

  test("A2 — a stand with a bare ask returns the bytes, releases the hold, and burns the ask", () => {
    const storageDir = heldStore();
    askQuarantineRelease(storageDir, DOC, "restored");
    const acted = actReleaseAsks(storageDir);
    expect(acted).toMatchObject([{ ok: true, documentId: DOC, act: "restored" }]);
    expect(readFileSync(join(liveOf(storageDir), "snapshot", "chunk"), "utf8")).toBe("torn bytes");
    expect(quarantineHolds(storageDir)).toEqual([]);
    expect(existsSync(releaseAsksPath(storageDir))).toBe(false);
  });

  test("A3 — a stand with a fresh ask starts the id empty under its own name", () => {
    const storageDir = heldStore();
    askQuarantineRelease(storageDir, DOC, "fresh");
    expect(actReleaseAsks(storageDir)).toMatchObject([{ ok: true, documentId: DOC, act: "fresh" }]);
    const snaps = readdirSync(join(liveOf(storageDir), "snapshot"));
    expect(snaps).toHaveLength(1);
    expect(snaps[0]).not.toBe("chunk");
    expect(statSync(join(liveOf(storageDir), "snapshot", snaps[0]!)).size).toBeGreaterThan(0);
    expect(quarantineHolds(storageDir)).toEqual([]);
    expect(existsSync(releaseAsksPath(storageDir))).toBe(false);
  });

  test("A4 — a stand with no ask moves nothing", () => {
    const storageDir = heldStore();
    const before = bytesOf(storageDir);
    expect(actReleaseAsks(storageDir)).toEqual([]);
    expect(bytesOf(storageDir)).toEqual(before);
    expect(quarantineHolds(storageDir).map((h) => h.manifest.documentId)).toEqual([DOC]);
  });

  test("A5 — an id no hold names refuses at the ask, and nothing rests", () => {
    const storageDir = mkdtempSync(join(tmpdir(), "release-ask-"));
    roots.push(storageDir);
    expect(askQuarantineRelease(storageDir, DOC, "restored")).toMatchObject({ ok: false, why: expect.stringMatching(/no quarantine hold names this id/) });
    expect(existsSync(releaseAsksPath(storageDir))).toBe(false);
  });
});
