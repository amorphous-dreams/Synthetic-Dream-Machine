/**
 * face-labels-kept — the vessel keeps each face's label true with no CLI door running.
 *
 *   K1  a label writes once, rewrites where the pet-name moved, and refuses no face (never throws)
 *   K2  the label names its shape by what it holds (`lar-face-label`)
 */
import { describe, expect, test, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeFaceLabel, readFaceLabel, faceLabelPath } from "../src/face-labels.js";
const F1 = "11111111-1111-4111-8111-111111111111";
const F3 = "33333333-3333-4333-8333-333333333333";

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lar-face-labels-")); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("the vessel keeps each face's label", () => {
  test("K1 — a label writes once, follows a renamed pet-name, and never throws", () => {
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(true);
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(false);
    expect(readFaceLabel(F1, root)).toMatchObject({ relation: F1, petname: "hearth-one", handleIndex: 0 });
    expect(writeFaceLabel({ relation: F1, petname: "renamed", handleIndex: 0 }, root)).toBe(true);
    expect(readFaceLabel(F1, root)?.petname).toBe("renamed");
    expect(writeFaceLabel({ relation: null, petname: "x", handleIndex: 0 }, root)).toBe(false);
    expect(writeFaceLabel({ relation: "not-a-relation", petname: "x", handleIndex: 0 }, root)).toBe(false);
    expect(writeFaceLabel({ relation: F3, petname: undefined, handleIndex: 1 }, root)).toBe(false);
  });

  test("K2 — the label names what it holds", () => {
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(true);
    expect(JSON.parse(readFileSync(faceLabelPath(F1, root), "utf8")).schema).toBe("lar-face-label");
  });
});
