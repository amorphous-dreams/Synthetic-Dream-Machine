/**
 * kernel-lock — the floor's lock: the lock directory's rule, the proc stat parse, and the kernel's own flock read off /proc/locks.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { flockOn, kernelLockHolder, lockDirOf, procParentOf } from "@lararium/node/kernel-lock";

describe("the floor's kernel lock", () => {
  it("the lock directory reads LAR_ROOT, else the surface house, and refuses with no house named; the stat parse survives a spaced comm", () => {
    expect(lockDirOf({ LAR_ROOT: "/lar" })).toBe("/lar/lock");
    expect(lockDirOf({}, () => "/h/.lares")).toBe("/h/.lares/lock");
    expect(() => lockDirOf({}, () => "")).toThrow(/no house names the lock directory/);
    expect(procParentOf("12 (my (odd) comm) S 345 12 12 0")).toBe(345);
    expect(procParentOf("garbage")).toBeNull();
  });

  it("on the real kernel: a held flock answers its holder off /proc/locks, the file's text never; a second try finds it held", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "kl-")), "floor.lock");
    expect(kernelLockHolder(file)).toBeNull();
    const release = await flockOn(file, false, "a test");
    expect(release).not.toBeNull();
    writeFileSync(file, JSON.stringify({ pid: 1234567 }));
    expect(kernelLockHolder(file)?.pid).toBe(process.pid);
    expect(await flockOn(file, false, "a second try")).toBeNull();
    await release!();
    expect(kernelLockHolder(file)).toBeNull();
    const again = await flockOn(file, false, "a test");
    expect(again).not.toBeNull();
    await again!();
  });
});
