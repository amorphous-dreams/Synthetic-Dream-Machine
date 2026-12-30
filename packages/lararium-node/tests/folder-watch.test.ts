/** folder-watch: every edit of a file gets heard, however its bytes arrive, and a folder that arrives or returns gets watched whole. */
import { appendFileSync, chmodSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { watchFolders, type TreeWatch } from "../src/folder-watch.js";

let root: string, standing: TreeWatch;
let words: string[] = [], wake: () => void = () => {};
const at = (rel: string): string => join(root, ...rel.split("/"));
/** Run an act and answer once the watch names `rel`. */
const hears = async (rel: string, act: () => void): Promise<true> => {
  words = [];
  act();
  while (!words.includes(rel)) await new Promise<void>((done) => { wake = done; });
  return true;
};
const swap = (rel: string, text: string): void => { writeFileSync(at(".drawn"), text); renameSync(at(".drawn"), at(rel)); };

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lar-folder-watch-"));
  mkdirSync(at("a/b"), { recursive: true });
  mkdirSync(at(".git"));
  writeFileSync(at("a/b/stood.mem"), "one");
  standing = watchFolders(root, (_event, rel) => { words.push(String(rel)); wake(); }, (name) => name === ".git");
});
afterEach(() => { standing.close(); rmSync(root, { recursive: true, force: true }); });

test("a file the house keeps swapping in stays heard, by swap and by hand, and a skipped folder stays silent", async () => {
  for (const text of ["two", "three", "four"]) expect(await hears("a/b/stood.mem", () => swap("a/b/stood.mem", text))).toBe(true);
  expect(await hears("a/b/stood.mem", () => appendFileSync(at("a/b/stood.mem"), " by hand"))).toBe(true);
  expect(await hears("a/b/stood.mem", () => { writeFileSync(at(".git/HEAD"), "ref"); swap("a/b/stood.mem", "five"); })).toBe(true);
  expect(words.filter((rel) => rel.startsWith(".git"))).toEqual([]);
});

test("a folder that arrives full names its files, and one that leaves and returns under its old name still speaks", async () => {
  mkdirSync(at(".away/deep"), { recursive: true });
  writeFileSync(at(".away/deep/brought.mem"), "in");
  expect(await hears("a/new/deep/brought.mem", () => renameSync(at(".away"), at("a/new")))).toBe(true);
  expect(await hears("a/new/deep/brought.mem", () => { rmSync(at("a/new"), { recursive: true }); mkdirSync(at("a/new/deep"), { recursive: true }); writeFileSync(at("a/new/deep/brought.mem"), "again"); })).toBe(true);
  expect(await hears("a/new/deep/brought.mem", () => appendFileSync(at("a/new/deep/brought.mem"), " by hand"))).toBe(true);
});

test("a folder that will not open closes no other, and names what it holds once it opens; a root that will not open faults", async () => {
  mkdirSync(at("a/room/deep"), { recursive: true });
  writeFileSync(at("a/room/deep/kept.mem"), "one");
  chmodSync(at("a/room"), 0);
  const beside: string[] = [];
  let woke: () => void = () => {};
  const watch = watchFolders(root, (_event, rel) => { beside.push(String(rel)); woke(); });
  const until = async (rel: string, act: () => void): Promise<void> => { beside.length = 0; act(); while (!beside.includes(rel)) await new Promise<void>((done) => { woke = done; }); };
  try {
    await until("a/b/stood.mem", () => appendFileSync(at("a/b/stood.mem"), " by hand"));
    await until("a/room/deep/kept.mem", () => chmodSync(at("a/room"), 0o700));
    await until("a/room/deep/kept.mem", () => appendFileSync(at("a/room/deep/kept.mem"), " by hand"));
    // Shut and opened again while the watch stands.
    chmodSync(at("a/room"), 0);
    chmodSync(at("a/room"), 0o700);
    await until("a/room/deep/kept.mem", () => appendFileSync(at("a/room/deep/kept.mem"), " and again"));
    chmodSync(at("a/room"), 0);
    expect(() => watchFolders(at("a/room"), () => {})).toThrow(/EACCES/);
  } finally { chmodSync(at("a/room"), 0o700); watch.close(); }
});
