import { execFileSync } from "node:child_process";
import { describe, expect, test } from "vitest";

describe("residue record title guard", () => {
  test("tracked files never name the retired segment", () => {
    // Assemble the retired spelling so this guard does not match itself.
    const retired = ["herm", "residue", "row", ""].join("/");
    let matches = "";
    try {
      matches = execFileSync("git", ["grep", "-Il", "-F", retired, "--"], { encoding: "utf8" });
    } catch (error) {
      if ((error as { status?: number }).status !== 1) throw error;
    }
    expect(matches.trim()).toBe("");
  });
});
