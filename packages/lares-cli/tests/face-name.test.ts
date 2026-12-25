import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { labelledFaceName } from "@lararium/node/door";

let root = "";
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "face-name-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });
const label = (file: string, petname: string, handleIndex: number, schema = "lar-face-label"): void => {
  mkdirSync(join(root, "config", "face-labels"), { recursive: true });
  writeFileSync(join(root, "config", "face-labels", file), JSON.stringify({ schema, relation: file, petname, handleIndex }));
};

describe("a face's name reads off its label", () => {
  test("the index picks its own label; a bases sidecar and a foreign schema name nothing", () => {
    label("a.json", "engineer", 0); label("b.json", "referee", 1); label("c.bases.json", "wrong", 0); label("d.json", "wrong", 0, "other");
    expect(labelledFaceName(0, root)).toBe("engineer");
    expect(labelledFaceName(1, root)).toBe("referee");
    expect(labelledFaceName(2, root)).toBeNull();
  });
  test("two labels that disagree, a torn label and an absent shelf answer null, so the store read speaks", () => {
    expect(labelledFaceName(0, root)).toBeNull();
    label("a.json", "engineer", 0); label("b.json", "older-name", 0);
    expect(labelledFaceName(0, root)).toBeNull();
    writeFileSync(join(root, "config", "face-labels", "b.json"), "{torn");
    expect(labelledFaceName(0, root)).toBe("engineer");
  });
});
