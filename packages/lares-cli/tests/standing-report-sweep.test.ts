/**
 * A STANDING REPORT NEVER OUTLIVES ITS CALL (reorg §4 row 24): the shim removes the report it reads, and a call a shim stopped
 * mid-exec left its report unread in config/ (twenty of them stood on the live house). Each write now sweeps every report
 * beside it older than the stale span. Control: a fresh report of another live call stays; a file outside the stem stays.
 */
import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, existsSync, utimesSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sweepStaleReports, STALE_REPORT_MS, STANDING_REPORT_STEM } from "../src/standing-report.js";

let dir: string;
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe("a standing report never outlives its call", () => {
  test("RED: a write sweeps an unread report past the stale span; a fresh one and a foreign file stay", () => {
    dir = mkdtempSync(join(tmpdir(), "standing-sweep-"));
    const at = (tag: string): string => join(dir, `${STANDING_REPORT_STEM}${tag}`);
    const now = Date.now();
    for (const tag of ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb", "cccccccccccccccc"]) writeFileSync(at(tag), "attach\n");
    const old = (now - STALE_REPORT_MS - 60_000) / 1000;
    utimesSync(at("aaaaaaaaaaaaaaaa"), old, old);
    utimesSync(at("cccccccccccccccc"), old, old);
    writeFileSync(join(dir, "kukulu-offer.json"), "{}");
    utimesSync(join(dir, "kukulu-offer.json"), old, old);
    expect(sweepStaleReports(dir, at("cccccccccccccccc"), now)).toEqual([`${STANDING_REPORT_STEM}aaaaaaaaaaaaaaaa`]);
    expect(existsSync(at("aaaaaaaaaaaaaaaa"))).toBe(false);
    expect(existsSync(at("bbbbbbbbbbbbbbbb")), "a fresh report of a live call stays").toBe(true);
    expect(existsSync(at("cccccccccccccccc")), "the call's own report stays").toBe(true);
    expect(existsSync(join(dir, "kukulu-offer.json")), "a file outside the stem stays").toBe(true);
  });
});
