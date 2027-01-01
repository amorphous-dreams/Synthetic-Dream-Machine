/**
 * A LOCK'S HELPER MAY DIE BEFORE THE HOUSE LETS GO: a signal sent to a whole terminal group reaches it first. The release then
 * answers at once, so a shutdown never waits on a process that already left, and it leaves the lock file to whoever holds it now.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { flockOn } from "../src/kernel-lock.js";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const lockFile = (): string => { const dir = mkdtempSync(join(tmpdir(), "dead-helper-")); dirs.push(dir); return join(dir, "lock"); };
/** End the helper and the shell beneath it, and hold until both have left. */
const endHelper = (file: string): void => { spawnSync("sh", ["-c", 'P=$(pgrep -f "$1"); kill -9 $P; while pgrep -f "^flock.*$1" >/dev/null; do :; done', "end", file]); };

test.skipIf(spawnSync("flock", ["--version"]).status !== 0)("a release answers though its helper died first, and the next holder keeps its name on the file", async () => {
  const file = lockFile(), release = (await flockOn(file, false, "first"))!;
  expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({ as: "first" });
  endHelper(file);
  const next = (await flockOn(file, true, "second"))!;
  await release();
  expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({ as: "second" });
  await next();
  expect(readFileSync(file, "utf8")).toBe("");
});

/** A house of one lock in its own process group, as a terminal starts one: on SIGINT it says whether its lock still stood, lets go and leaves. */
const HOUSE = `
const { flockOn } = await import(process.argv[1]);
const { spawnSync } = await import("node:child_process");
const release = await flockOn(process.argv[2], false, "house");
const hold = setInterval(() => {}, 1000);
process.on("SIGINT", () => setTimeout(async () => {
  const held = spawnSync("flock", ["-n", process.argv[2], "true"]).status === 1;
  await release();
  clearInterval(hold);
  console.log(held ? "held" : "lost");
}, 200));
console.log("ready");
`;
const house = (file: string) => spawn(process.execPath, ["--input-type=module", "-e", HOUSE, new URL("../src/kernel-lock.ts", import.meta.url).href, file], { detached: true, stdio: ["ignore", "pipe", "inherit"] });
const free = (file: string): boolean => spawnSync("flock", ["-w", "5", file, "true"]).status === 0;

test.skipIf(spawnSync("flock", ["--version"]).status !== 0)("a Ctrl-C reaches the whole group, and the lock still stands until the house lets go", async () => {
  const file = lockFile(), child = house(file), said: string[] = [];
  child.stdout.on("data", (words: Buffer) => { said.push(String(words).trim()); if (said.length === 1) process.kill(-child.pid!, "SIGINT"); });
  await new Promise((done) => child.once("close", done));
  expect(said).toEqual(["ready", "held"]);
  expect(free(file)).toBe(true);
});

test.skipIf(spawnSync("flock", ["--version"]).status !== 0)("a house killed outright takes its lock with it", async () => {
  const file = lockFile(), child = house(file);
  child.stdout.once("data", () => process.kill(child.pid!, "SIGKILL"));
  await new Promise((done) => child.once("close", done));
  expect(existsSync(file)).toBe(true);
  expect(free(file)).toBe(true);
});
