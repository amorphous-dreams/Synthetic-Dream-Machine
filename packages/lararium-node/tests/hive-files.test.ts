import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { openHiveFiles } from "../src/hive-files.js";
import type { HiveRests as HiveFiles } from "@lararium/keyhive/vessel-hives";
import { durableSyncIo } from "../src/fs-atomic.js";
import { endHold, hiveWaits, holdHive, landHiveWaits } from "@lararium/keyhive/hive-waits";
import { flockOn } from "../src/kernel-lock.js";
import { Hive } from "@lararium/keyhive/hive";
import { HiveBackend } from "@lararium/keyhive/hive-backend";
import { pieceName } from "@lararium/mesh/piece-trade";
import { openRepo } from "@lararium/mesh/automerge-repo";

const dirs: string[] = [], opened: HiveFiles[] = [];
async function fresh(): Promise<{ dir: string; files: HiveFiles }> {
  const dir = await mkdtemp(join(tmpdir(), "hive-files-")); dirs.push(dir);
  const files = await openHiveFiles(dir); opened.push(files); return { dir, files };
}
afterEach(async () => { vi.restoreAllMocks(); for (const files of opened.splice(0)) await files.close(); for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }); });
const bytes = (n: number): Uint8Array => new Uint8Array([n]);

test("archive swaps whole and rejects bytes that moved after read", async () => {
  const { dir, files } = await fresh(); expect(await files.archive.read()).toBeNull();
  await files.archive.swap(bytes(1)); expect(await files.archive.read()).toEqual(bytes(1));
  await writeFile(join(dir, "archive"), bytes(2));
  await expect(files.archive.swap(bytes(3))).rejects.toThrow("hive-files-archive-moved");
  expect(await readFile(join(dir, "archive"))).toEqual(Buffer.from([2]));
});

test("pieces, folds, and lock notes survive reopening", async () => {
  const { dir, files } = await fresh();
  const kept = pieceName(bytes(1)), path = join(dir, "pieces", "aa", kept);
  await files.pieces.write("aa", kept, bytes(1)); const { ino } = await stat(path);
  await files.pieces.write("aa", kept, bytes(1)); expect((await stat(path)).ino, "a held piece written again changes nothing").toBe(ino);
  await writeFile(path, bytes(9)); await files.pieces.write("aa", kept, bytes(1)); expect(await files.pieces.read("aa", kept), "true bytes rest over spoiled ones").toEqual(bytes(1));
  await files.pieces.write("aa", "ac", bytes(3));
  const fold = { name: kept, over: ["ac"], holds: ["dd"] };
  await files.folds.write("aa", fold); await files.locks.add("aa", "ff"); await files.locks.add("aa", "ff");
  await files.close(); opened.pop(); const again = await openHiveFiles(dir); opened.push(again);
  expect([...await again.pieces.names("aa")].sort()).toEqual([kept, "ac"].sort());
  expect(await again.pieces.read("aa", kept)).toEqual(bytes(1)); expect(await again.pieces.read("aa", "ff")).toBeNull();
  expect(await again.folds.read("aa")).toEqual([fold]); expect(await again.locks.all()).toEqual([["aa", "ff"]]);
  await again.pieces.drop("aa"); await again.folds.drop("aa");
  expect(await again.pieces.names("aa")).toEqual([]); expect(await again.folds.read("aa")).toEqual([]);
  expect((await stat(dir)).mode & 0o777).toBe(0o700);
  expect((await stat(join(dir, "locks", "aa", "ff"))).mode & 0o777).toBe(0o600);
});

test("a stopped rename keeps old bytes and ignores a stranded temp", async () => {
  const { dir, files } = await fresh(); await files.pieces.write("aa", "ab", bytes(1));
  await writeFile(join(dir, "pieces", "aa", "ab.123.tmp"), bytes(9));
  await files.archive.read(); await files.archive.swap(bytes(2));
  vi.spyOn(durableSyncIo, "renameSync").mockImplementation(() => { throw new Error("crash"); });
  await expect(files.archive.swap(bytes(3))).rejects.toThrow("crash");
  expect(await files.archive.read()).toEqual(bytes(2)); expect(await files.pieces.names("aa")).toEqual(["ab"]);
});

test("a second process refuses the held directory", async () => {
  const { dir } = await fresh();
  const source = new URL("../src/hive-files.ts", import.meta.url).href;
  const child = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `import { openHiveFiles } from ${JSON.stringify(source)}; try { await openHiveFiles(process.argv[1]); process.exit(2); } catch (e) { console.log(e.message); }`, dir], { cwd: process.cwd() });
  let output = ""; child.stdout.on("data", (data: Buffer) => { output += data.toString(); });
  const code = await new Promise<number | null>((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
  expect(code).toBe(0); expect(output).toContain("hive-files-held"); expect(output).toContain(dir);
});

test("bad names refuse before they touch disk", async () => {
  const { dir, files } = await fresh(); const before = await readdir(dir);
  for (const bad of ["../aa", "a/b", "AA", "", "ab.cd"]) {
    await expect(files.pieces.write("aa", bad, bytes(1))).rejects.toThrow("hive-files-bad-name");
    await expect(files.locks.add(bad, "aa")).rejects.toThrow("hive-files-bad-name");
  }
  expect(await readdir(dir)).toEqual(before);
});

test("two restarted hives open the same shared document", async () => {
  const a = await fresh(), b = await fresh();
  const make = async (files: HiveFiles, seed: number) => {
    const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: files.archive });
    const backend = new HiveBackend({ hive, rest: files.pieces, folds: files.folds, locks: files.locks, fault: (_where, error) => { throw error; } });
    return { hive, backend, repo: openRepo({ backend }) };
  };
  let left = await make(a.files, 11), right = await make(b.files, 12);
  await left.hive.meet(await right.hive.card()); await right.hive.meet(await left.hive.card());
  const doc = await left.repo.create<{ word: string }>({ word: "hello" }); await left.repo.flush();
  const store = (await readdir(join(a.dir, "pieces")))[0]!;
  await left.hive.seat(store, right.hive.id, "read");
  await right.hive.hear(await left.hive.eventsFor(right.hive.id));
  for (const name of await a.files.pieces.names(store)) await b.files.pieces.write(store, name, (await a.files.pieces.read(store, name))!);
  const url = doc.url;
  await left.repo.shutdown(); await right.repo.shutdown(); await left.hive.close(); await right.hive.close();
  await a.files.close(); await b.files.close(); opened.length = 0;
  a.files = await openHiveFiles(a.dir); b.files = await openHiveFiles(b.dir); opened.push(a.files, b.files);
  left = await make(a.files, 11); right = await make(b.files, 12);
  expect((await left.repo.find<{ word: string }>(url)).doc()?.word).toBe("hello");
  expect((await right.repo.find<{ word: string }>(url)).doc()?.word).toBe("hello");
  await left.repo.shutdown(); await right.repo.shutdown(); await left.hive.close(); await right.hive.close();
});

describe("a hive that holds keeps, sealed, what the disk refuses", () => {
  const full = (): (() => void) => { const spy = vi.spyOn(durableSyncIo, "sync").mockRejectedValue(new Error("ENOSPC")); return () => { spy.mockRestore(); }; };

  test("a key born on the full disk waits with its word: the archive lands first, and the hive opened later reads both", async () => {
    const { dir, files } = await fresh(), seed = async (): Promise<Uint8Array> => new Uint8Array(32).fill(5), word = new Uint8Array([7, 7]);
    const hive = await Hive.open({ seed, rest: files.archive }), room = full();
    await expect(hive.storeBorn(), "a hive that holds nothing refuses to its caller").rejects.toThrow("ENOSPC");
    holdHive(dir, "ana");
    const store = await hive.storeBorn(), sealed = await hive.seal(store, word), bare = store.replace(/^0x/, "");
    await files.pieces.write(bare, pieceName(sealed.bytes), sealed.bytes);
    await hive.close(); await files.close(); opened.pop();
    expect(hiveWaits()).toEqual([{ who: "ana", files: 2 }]);
    await expect(landHiveWaits(), "still full: both wait on").resolves.toEqual([{ who: "ana", files: 2 }]);

    // Opened while the disk still refuses, it reads what waits.
    const early = await openHiveFiles(dir), reads = await Hive.open({ seed, rest: early.archive });
    expect((await reads.open(store, (await early.pieces.read(bare, pieceName(sealed.bytes)))!))?.plain).toEqual(word);
    expect(await early.pieces.names(bare)).toEqual([pieceName(sealed.bytes)]);
    await reads.close(); await early.close();

    room();
    const names: string[] = [], rename = durableSyncIo.renameSync;
    vi.spyOn(durableSyncIo, "renameSync").mockImplementation((from, to) => { names.push(String(to)); rename(from, to); });
    expect(await landHiveWaits()).toEqual([]);
    expect(names.map((one) => one.endsWith("/archive")), "the archive first").toEqual([true, false]);
    const later = await openHiveFiles(dir); opened.push(later);
    const again = await Hive.open({ seed, rest: later.archive });
    expect((await again.open(store, (await later.pieces.read(bare, pieceName(sealed.bytes)))!))?.plain).toEqual(word);
    await again.storeBorn();   // the archive that landed late reads as this hive's own, so the next key moves over it
    await again.close();
  });

  test("another process stays out while files wait, and another hive's landed write pours them", async () => {
    const one = await fresh(), other = await fresh(), room = full();
    holdHive(one.dir, "ana"); await one.files.pieces.write("aa", "ab", bytes(1)); await one.files.close(); opened.splice(opened.indexOf(one.files), 1);
    const held = await flockOn(join(one.dir, "lock"), false, "another process");
    expect(held, "the lock stands held").toBeNull();
    room();
    await other.files.pieces.write("aa", "cd", bytes(2));
    await vi.waitFor(() => { expect(hiveWaits()).toEqual([]); });
    expect(await readFile(join(one.dir, "pieces", "aa", "ab"))).toEqual(Buffer.from([1]));
    const free = await flockOn(join(one.dir, "lock"), false, "another process"); expect(free).not.toBeNull(); await free!();
  });

  test("a hold that ends refuses the next write, lands what waits ahead of it once there is room, and a store let go takes its waits along", async () => {
    const { dir, files } = await fresh(), room = full();
    holdHive(dir, "ana"); await files.pieces.write("aa", "ab", bytes(1)); await files.pieces.write("bb", "ab", bytes(3)); endHold(dir);
    await expect(files.pieces.write("aa", "cd", bytes(2))).rejects.toThrow("ENOSPC");
    await files.pieces.drop("bb"); expect(await files.pieces.names("bb")).toEqual([]);
    room();
    await files.pieces.write("aa", "cd", bytes(2));
    expect([...await readdir(join(dir, "pieces", "aa"))].sort()).toEqual(["ab", "cd"]); expect(hiveWaits()).toEqual([]);
  });
});
