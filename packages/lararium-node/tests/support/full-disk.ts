/**
 * A disk a test really fills. `unshare -rm` lets a user mount a small tmpfs seen by one process tree alone, so a test file runs itself
 * again on it and fills it to the last page. A host that grants no such mount reads `mounts() === false`.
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
export const mounts = (): boolean => smallDisk((at) => spawnSync("unshare", ["-rm", "sh", "-c", MOUNT, "sh", at, "1m"]).status === 0);
/** Run one e2e file again on a small tmpfs, and hold it to green. */
export const runOnSmallDisk = (file: string): void => smallDisk((at) => {
  const ran = spawnSync("unshare", ["-rm", "sh", "-c", `${MOUNT} && TMPDIR="$1" LARES_TEST_REAL_DISK=1 exec npx vitest run --config vitest.e2e.config.ts --maxWorkers=1 --reporter=verbose ${file}`, "sh", at, "700m"], { cwd: join(import.meta.dirname, "..", ".."), stdio: "inherit" });
  expect(ran.status, "the run on the full tmpfs, printed above").toBe(0);
});
/** Take every free page under `root`; answers how to give them back. */
export function fillDisk(root: string): () => void {
  const filler = join(root, "filler"), file = openSync(filler, "w");
  try { for (const size of [1 << 20, 1 << 16, 4096]) try { for (;;) writeSync(file, Buffer.alloc(size, 1)); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOSPC") throw error; } } finally { closeSync(file); }
  expect(statfsSync(root).bavail, "no page left").toBe(0);
  return () => { rmSync(filler, { force: true }); };
}
