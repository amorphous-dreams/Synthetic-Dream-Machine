/**
 * cas-stage-offers — a body the stager receives rests in the receiving realm's git before the stage answers, so the replica
 * cache may drop whole and the body still reads (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5).
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readOffered } from "@lararium/node/door";
import { stageBodyToCas } from "../src/cas-stage.js";

let root: string;
const saved = { root: process.env["LAR_ROOT"], cas: process.env["LAR_CAS"], house: process.env["LARES_HOUSE"] };

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cas-stage-offers-"));
  process.env["LAR_ROOT"] = root;
  delete process.env["LAR_CAS"];
  delete process.env["LARES_HOUSE"];
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  if (saved.root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved.root;
  if (saved.cas === undefined) delete process.env["LAR_CAS"]; else process.env["LAR_CAS"] = saved.cas;
  if (saved.house === undefined) delete process.env["LARES_HOUSE"]; else process.env["LARES_HOUSE"] = saved.house;
});

describe("the stager offers each staged body to the receiving realm", () => {
  test("RED: a host shell that names the house alone stages into it, and names no root after", () => {
    delete process.env["LAR_ROOT"];
    process.env["LARES_HOUSE"] = root;
    const staged = stageBodyToCas("a host's picture", { type: "image/png" });
    expect(process.env["LAR_ROOT"]).toBeUndefined();
    expect(existsSync(join(root, "hearth", "vessel", "replica", "cas", staged.cid))).toBe(true);
    expect(Buffer.from(readOffered(join(root, "realms", "library"), staged.cid)!).toString("utf8")).toBe("a host's picture");
  });

  test("CONTROL: no root and no house still refuses by name", () => {
    delete process.env["LAR_ROOT"];
    expect(() => stageBodyToCas("nowhere", { type: "image/png" })).toThrow(/names no house root/);
  });

  test("a staged pointer body rests as refs/offered/<cid> in the library realm, and the cache drops whole", () => {
    const realm = join(root, "realms", "library");
    mkdirSync(realm, { recursive: true });
    execFileSync("git", ["init", "-q"], { cwd: realm });
    const staged = stageBodyToCas("an uploaded picture's bytes", { type: "image/png" });
    expect(staged.staged).toBe(true);
    rmSync(join(root, "hearth", "vessel", "replica", "cas"), { recursive: true, force: true });
    expect(Buffer.from(readOffered(realm, staged.cid)!).toString("utf8")).toBe("an uploaded picture's bytes");
  });

  test("a house whose realm holds no git yet founds it, so the body rests on offer and the cache drops whole", () => {
    const staged = stageBodyToCas("no realm stands", { type: "image/png" });
    expect(staged.staged).toBe(true);
    rmSync(join(root, "hearth", "vessel", "replica", "cas"), { recursive: true, force: true });
    expect(Buffer.from(readOffered(join(root, "realms", "library"), staged.cid)!).toString("utf8")).toBe("no realm stands");
  });
});
