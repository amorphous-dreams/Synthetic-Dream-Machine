/**
 * A disk a test really fills. `unshare -rm` lets a user mount a small tmpfs seen by one process tree alone, so a test file runs itself
 * again on it and fills it to the last page. A cloud runner forbids that mount and grants `sudo`, so there root mounts the disk in a
 * namespace of its own and hands the run back to the person. A host that grants neither reads `mounts() === false`.
 */
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync, statfsSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "vitest";

const MOUNT = `mount -t tmpfs -o size="$2" full "$1"`;
/** Whether this run already stands on the small disk. */
export const REAL_DISK = process.env["LARES_TEST_REAL_DISK"] === "1";
const smallDisk = <T>(use: (at: string) => T): T => { const at = mkdtempSync(join(tmpdir(), "a-small-disk-")); try { return use(at); } finally { rmSync(at, { recursive: true, force: true }); } };
/** How this host stands a small disk: as the person, or, in the cloud alone, through root and back to the person. */
const me = `${process.getuid?.() ?? 0}`, mine = `${process.getgid?.() ?? 0}`;
const own = ["unshare", "-rm", "sh", "-c"], lent = ["sudo", "-n", "unshare", "-m", "env", `PATH=${process.env["PATH"] ?? ""}`, `HOME=${process.env["HOME"] ?? ""}`, "CI=true", "sh", "-c"];
const probe = (by: readonly string[]): boolean => smallDisk((at) => spawnSync(by[0]!, [...by.slice(1), MOUNT, "sh", at, "1m"]).status === 0);
let found: "own" | "lent" | "none" | null = null;
const road = (): "own" | "lent" | "none" => (found ??= probe(own) ? "own" : process.env["CI"] && probe(lent) ? "lent" : "none");
export const mounts = (): boolean => road() !== "none";
/** Run one e2e file again on a small tmpfs, and hold it to green. */
export const runOnSmallDisk = (file: string): void => smallDisk((at) => {
  const byRoot = road() === "lent", by = byRoot ? lent : own, back = byRoot ? `chown ${me}:${mine} "$1" && exec setpriv --reuid ${me} --regid ${mine} --init-groups ` : "exec ";
  const ran = spawnSync(by[0]!, [...by.slice(1), `${MOUNT} && export TMPDIR="$1" LARES_TEST_REAL_DISK=1 && ${back}npx vitest run --config vitest.e2e.config.ts --maxWorkers=1 --reporter=verbose ${file}`, "sh", at, "700m"], { cwd: join(import.meta.dirname, "..", ".."), stdio: "inherit" });
  expect(ran.status, "the run on the full tmpfs, printed above").toBe(0);
});
/** Take every free page under `root`; answers how to give them back. */
export function fillDisk(root: string): () => void {
  const filler = join(root, "filler"), file = openSync(filler, "w");
  try { for (const size of [1 << 20, 1 << 16, 4096]) try { for (;;) writeSync(file, Buffer.alloc(size, 1)); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOSPC") throw error; } } finally { closeSync(file); }
  expect(statfsSync(root).bavail, "no page left").toBe(0);
  return () => { rmSync(filler, { force: true }); };
}
