/**
 * a-dropped-lock-gets-taken-back.test: a hive whose lock fell while it stood, its helper process killed.
 *
 *   D1  RED: the next write takes the lock back, so a second opener finds the folder held again.
 *   D2  RED: where another opener holds the folder by then, every kind of write refuses and the files stay as that one left them;
 *       once it leaves, the same write lands.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { pieceName } from "@lararium/mesh/piece-trade";
import { openHiveFiles } from "../src/hive-files.js";

const undo: (() => Promise<void> | void)[] = [];
afterEach(async () => { vi.restoreAllMocks(); for (const back of undo.splice(0).reverse()) await back(); });
const bytes = (n: number): Uint8Array => new Uint8Array([n]);

async function open(dir: string) { const files = await openHiveFiles(dir); undo.push(() => files.close()); return files; }
/** Kill the helpers that hold `dir`'s lock for this process, and wait until the kernel let it go. */
function killHelpers(dir: string): void {
  const file = join(dir, "lock");
  const pids = execFileSync("pgrep", ["-P", String(process.pid), "-f", file], { encoding: "utf8" }).trim().split("\n").filter(Boolean).map(Number);
  expect(pids.length, "the control: a helper holds this folder").toBeGreaterThan(0);
  for (const pid of pids) process.kill(-pid, "SIGKILL");
  execFileSync("flock", [file, "true"]);
}
async function stands() {
  const dir = mkdtempSync(join(tmpdir(), "dropped-lock-")); undo.push(() => rmSync(dir, { recursive: true, force: true }));
  const files = await open(dir);
  await files.archive.read(); await files.archive.swap(bytes(1));
  await expect(openHiveFiles(dir), "the control: the folder stands held").rejects.toThrow("hive-files-held");
  return { dir, files };
}

test("D1 RED: the next write takes a dropped lock back", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { dir, files } = await stands();
  killHelpers(dir);
  await vi.waitFor(async () => { await files.locks.add("aa", "ff"); expect(console.warn).toHaveBeenCalledTimes(1); });
  await expect(openHiveFiles(dir)).rejects.toThrow("hive-files-held");
  await files.archive.swap(bytes(3));
  expect([...readFileSync(join(dir, "archive"))]).toEqual([3]);
});

test("D2 RED: a folder another opener holds takes no write from here, and takes it once that one left", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { dir, files } = await stands();
  killHelpers(dir);
  const other = await open(dir);
  await vi.waitFor(async () => { await expect(files.locks.add("aa", "ff")).rejects.toThrow("hive-files-held"); });
  await expect(files.archive.swap(bytes(4))).rejects.toThrow("hive-files-held");
  await expect(files.pieces.write("aa", pieceName(bytes(4)), bytes(4))).rejects.toThrow("hive-files-held");
  await expect(files.pieces.drop("aa")).rejects.toThrow("hive-files-held");
  await expect(files.folds.write("aa", { name: pieceName(bytes(4)), over: [], holds: [] })).rejects.toThrow("hive-files-held");
  await expect(files.folds.drop("aa")).rejects.toThrow("hive-files-held");
  expect([...(await other.archive.read())!]).toEqual([1]);
  await other.close();
  await files.archive.swap(bytes(4));
  expect([...readFileSync(join(dir, "archive"))]).toEqual([4]);
});
