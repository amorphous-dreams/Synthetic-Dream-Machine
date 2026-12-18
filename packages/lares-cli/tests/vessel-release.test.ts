/**
 * THE RELEASE OF A QUARANTINED ID HOLDS A DOOR OF ITS OWN: `lares vessel release <documentId> [keep=true|fresh=true]`.
 *
 * `read` inspects and starts nothing, so the hand's write that ends a hold rides its own sub-door, never a flag on the
 * read. The release keeps only the hand's word: it rests the ask beside the store and moves no byte; the vessel acts it at its
 * next stand, under its own claim.
 *
 *   R1  a release with no id refuses with its usage.
 *   R2  keep=true and fresh=true together refuse: one act at a time.
 *   R3  an id no hold names refuses by name.
 *   R5  a release rests the ask on Iris's owed band and moves no store byte: the bytes stay aside and the hold stands.
 *   R6  `vessel read vessel release*=true` meets the plain unknown-param refusal, exit 2, and reads nothing.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dispatch } from "../src/bin/lares.js";
import { quarantineDoc, quarantineHolds, readReleaseAsks } from "@lararium/node";

const roots: string[] = [];
const savedRoot = process.env["LAR_ROOT"];
afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  if (savedRoot === undefined) delete process.env["LAR_ROOT"];
  else process.env["LAR_ROOT"] = savedRoot;
});

const DOC = "4NMNnkMhL8jXrdJ9jamS2rUEaQDq";

function house(): { root: string; storageDir: string } {
  const root = mkdtempSync(join(tmpdir(), "lares-release-"));
  roots.push(root);
  const storageDir = join(root, "hearth", "vessel");
  mkdirSync(storageDir, { recursive: true });
  process.env["LAR_ROOT"] = root;
  return { root, storageDir };
}

/** Plant one document's bytes and quarantine them, as a boot's condemn would. */
function held(storageDir: string): void {
  const live = join(storageDir, "replica", DOC.slice(0, 2), DOC.slice(2), "snapshot");
  mkdirSync(live, { recursive: true });
  writeFileSync(join(live, "chunk"), "torn bytes");
  quarantineDoc(storageDir, { documentId: DOC, status: "torn", reason: "planted" }, { bagId: "lar:///ha.ka.ba/bags/daemon" });
}

function said(): { err: string[]; out: string[] } {
  const err: string[] = [];
  const out: string[] = [];
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { err.push(a.join(" ")); });
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { out.push(a.join(" ")); });
  return { err, out };
}

describe("lares vessel release <documentId> [keep=true|fresh=true]", () => {
  test("R1 — a release with no id refuses with its usage", async () => {
    const { root } = house();
    const s = said();
    expect(await dispatch(["vessel", "release", `root=${root}`, "skip-build=true"])).toBe(2);
    expect(s.err.join("\n")).toMatch(/lares vessel release <documentId> \[keep=true\|fresh=true\]/);
  });

  test("R2 — --keep and --fresh together refuse: one act at a time", async () => {
    const { root } = house();
    const s = said();
    expect(await dispatch(["vessel", "release", DOC, "keep=true", "fresh=true", `root=${root}`, "skip-build=true"])).toBe(2);
    expect(s.err.join("\n")).toMatch(/one act/);
  });

  test("R3 — an id no hold names refuses by name", async () => {
    const { root } = house();
    const s = said();
    expect(await dispatch(["vessel", "release", DOC, "keep=true", `root=${root}`, "skip-build=true"])).toBe(2);
    expect(s.err.join("\n")).toMatch(/no quarantine hold names this id/);
  });

  test("R5 — the release rests the ask and moves no store byte; the vessel acts it at its next stand", async () => {
    const { root, storageDir } = house();
    held(storageDir);
    const live = join(storageDir, "replica", DOC.slice(0, 2), DOC.slice(2), "snapshot", "chunk");
    const s = said();
    expect(await dispatch(["vessel", "release", DOC, `root=${root}`, "skip-build=true"])).toBe(0);
    expect(s.out.join("\n")).toMatch(new RegExp(`<<~ has name=\`${DOC}\` params=\`band/owed act/restored ~ `));
    expect(existsSync(live)).toBe(false);
    expect(quarantineHolds(storageDir).map((h) => h.manifest.documentId)).toEqual([DOC]);
    expect(readReleaseAsks(storageDir)).toEqual([{ documentId: DOC, act: "restored" }]);
  });
});
