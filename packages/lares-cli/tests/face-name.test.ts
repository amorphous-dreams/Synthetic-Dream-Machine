import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { labelledFaceName } from "@lararium/node/door";

let root = "";
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "face-name-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });
/** A face relation by one hex digit, spelled as the shelf spells every relation: a v4 UUID. */
const relation = (digit: string): string => `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const label = (digit: string, petname: string, handleIndex: number, { file = `${relation(digit)}.json`, schema = "lar-face-label" } = {}): void => {
  mkdirSync(join(root, "config", "face-labels"), { recursive: true });
  writeFileSync(join(root, "config", "face-labels", file), JSON.stringify({ schema, relation: relation(digit), petname, handleIndex }));
};

describe("a face's name reads off its label", () => {
  test("the index picks its own label; a file named for no relation and a foreign schema name nothing", () => {
    label("a", "engineer", 0); label("b", "referee", 1);
    label("c", "wrong", 0, { file: `${relation("c")}.other.json` }); label("d", "wrong", 0, { schema: "other" });
    expect(labelledFaceName(0, root)).toBe("engineer");
    expect(labelledFaceName(1, root)).toBe("referee");
    expect(labelledFaceName(2, root)).toBeNull();
  });
  test("two labels that disagree, a torn label and an absent shelf answer null, so the store read speaks", () => {
    expect(labelledFaceName(0, root)).toBeNull();
    label("a", "engineer", 0); label("b", "older-name", 0);
    expect(labelledFaceName(0, root)).toBeNull();
    writeFileSync(join(root, "config", "face-labels", `${relation("b")}.json`), "{torn");
    expect(labelledFaceName(0, root)).toBe("engineer");
  });
});
