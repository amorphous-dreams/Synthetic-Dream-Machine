/**
 * a-locked-file-keeps-its-words — a file the house may not open still stands, with somebody's words in it. The scan names it and
 * calls nothing removed, the pool's commit takes everything beside it, and the file writer draws nothing over it.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { mirrorFiles, scanFiles, workspaceIngestPorts } from "../src/ingest-scan.js";
import { answerShore, shoreCensus } from "../src/shore-verb.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { poolCommitSeam } from "../src/watch-core.js";
import { LarDiskProjector } from "./view-projector.js";

const BAG = "a-bag";
let root = "";
const locked: string[] = [];
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lar-locked-")); });
afterEach(() => {
  for (const path of locked.splice(0)) chmodSync(path, 0o700);
  rmSync(root, { recursive: true, force: true });
});
const put = (rel: string, text: string): string => {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
};
const lock = (path: string): string => { chmodSync(path, 0o000); locked.push(path); return path; };
const open = (path: string): string => { chmodSync(path, 0o700); return readFileSync(path, "utf8"); };
const titleOf = (_root: string, file: string): string => file.slice(root.length + 1);
const tree = (): SyncedTree => new SyncedTree(join(root, "tree.json"));

describe("the scan", () => {
  test("a locked file gets named with its reason, and reads as no removal, with an agreement behind it or without", () => {
    const fresh = lock(put("fresh.tid", "new words")), known = lock(put("known.tid", "agreed words"));
    const left = join(root, "left.tid"), t = tree();
    t.set(syncedTreeKey(BAG, "known.tid"), known, carrierHash("agreed words"));
    t.set(syncedTreeKey(BAG, "left.tid"), left, carrierHash("words that left"));
    const scan = scanFiles(root, [fresh, known, left], BAG, t, titleOf);
    expect(scan.entries.map((e) => [e.uri, e.status])).toEqual([["left.tid", "deleted"]]);
    expect(scan.skipped.map((s) => [s.file, s.left])).toEqual([[fresh, true], [known, true]]);
    for (const s of scan.skipped) expect(s.why).toContain("EACCES");
  });

  test("a body whose .meta stays locked waits with it: no page enters without its own fields", () => {
    const body = put("picture.txt", "a body"), meta = lock(put("picture.txt.meta", "title: picture\ntags: heron\n"));
    const scan = scanFiles(root, [body], BAG, tree(), titleOf);
    expect(scan.entries).toEqual([]);
    expect(scan.skipped).toEqual([expect.objectContaining({ file: meta, left: true })]);
  });

  test("a locked folder gets named, for nobody can say what it holds", () => {
    put("open/a.tid", "a");
    put("shut/b.tid", "b");
    const shut = lock(join(root, "shut"));
    const files = mirrorFiles(root).map((rel) => join(root, rel));
    const scan = scanFiles(root, files, BAG, tree(), titleOf);
    expect(scan.entries.map((e) => e.uri)).toEqual(["open/a.tid"]);
    expect(scan.skipped.map((s) => s.file)).toEqual([shut]);
  });
});

test("the pool's commit takes every file it can open, names the rest, and drops none from history", async () => {
  const git = (...args: string[]): string => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q"); git("config", "user.name", "a pool"); git("config", "user.email", "pool@example.invalid");
  const known = put("bags/daemon/known.tid", "one");
  put("bags/daemon/shut/inner.tid", "one");
  expect((await poolCommitSeam(root, "down")).committed).toBe(true);
  put("bags/daemon/known.tid", "two");
  put("bags/daemon/open.tid", "two");
  const fresh = lock(put("bags/daemon/fresh [1].tid", "two")), shut = join(root, "bags/daemon/shut");
  lock(known); lock(shut);
  const read = await poolCommitSeam(root, "down");
  expect(read).toMatchObject({ committed: true });
  expect(read.left?.map((l) => l.file).sort()).toEqual([fresh, known, shut].sort());
  expect(git("show", "--name-status", "--format=", "HEAD")).toBe("A\tbags/daemon/open.tid");
  expect(git("ls-tree", "-r", "--name-only", "HEAD").split("\n")).toContain("bags/daemon/shut/inner.tid");
  expect(await poolCommitSeam(root, "down")).toMatchObject({ committed: false, why: "nothing-moved", left: expect.any(Array) });
});

test.each([["no agreement stands", false], ["an agreement stands", true]])("the file writer draws nothing over a locked file where %s", async (_case, agreed) => {
  const uri = "lar:///a.b.c/kept", path = put(`${BAG}/a.b.c/kept.tid`, "title: kept\n\na hand's words"), t = tree(), refusals: string[] = [];
  if (agreed) t.set(syncedTreeKey(BAG, uri), path, carrierHash("title: kept\n\nolder words"));
  lock(path);
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: join(root, BAG) }], syncedTree: t,
    carrierFileFn: async () => ({ ext: ".tid", body: "title: kept\n\nthe house's words" }),
    onRefusal: (r: { reason: string }) => { refusals.push(r.reason); },
  } as never);
  await (projector as unknown as { flush(bag: string, uri: string): Promise<void> }).flush(BAG, uri);
  expect(open(path)).toContain("a hand's words");
  expect(refusals.join("\n")).toContain("EACCES");
});

test("a file that locks after its page stood: the answer, the census and the close all say it keeps older words", async () => {
  const uri = "lar:///a.b.c/kept", t = tree();
  let words = "the first words";
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: join(root, BAG) }], syncedTree: t,
    carrierFileFn: async () => ({ ext: ".tid", body: `title: kept\n\n${words}` }),
    renderDigest: () => "one", documentOf: () => "a-doc", viewHeads: () => ["ab".repeat(32)],
  } as never);
  const own = projector as unknown as { flush(bag: string, uri: string): Promise<void>; drawnBy: string };
  own.drawnBy = "one";
  await own.flush(BAG, uri);
  const read = await projector.fileOf(uri);
  expect(read).toEqual({ files: [expect.stringContaining("kept.tid")] });
  expect(projector.settledMarks().map((m) => m.bagId)).toEqual([BAG]);
  const path = lock((read as { files: string[] }).files[0]!);
  words = "the newer words";
  await own.flush(BAG, uri);
  expect(await projector.fileOf(uri)).toEqual({ why: expect.stringMatching(/keeps its older words.*EACCES/) });
  expect((await shoreCensus(projector)).carriers).toEqual([{ state: "refused", uri, bagId: BAG, why: expect.stringContaining("EACCES") }]);
  expect(await answerShore(projector, { op: "list" }, "seat")).toMatchObject({ ok: true, pendingCount: 0, refusedCount: 1, refused: [{ uri, bagId: BAG, path, why: expect.stringContaining("EACCES") }] });
  expect(await answerShore(projector, { op: "list", bag: "another-bag" }, "seat")).not.toHaveProperty("refused");
  expect(projector.settledMarks()).toEqual([]);
  expect(open(path)).toContain("the first words");
  await own.flush(BAG, uri);
  expect(open(path)).toContain("the newer words");
  expect(await projector.fileOf(uri)).toEqual({ files: [path] });
  expect((await shoreCensus(projector)).carriers).toEqual([]);
  expect(projector.settledMarks().map((m) => m.bagId)).toEqual([BAG]);
});

test.each([["a file", false], ["a folder", true]])("%s that opens again goes to the file writer by name, once, though its bytes never moved", async (_case, folder) => {
  const body = put("notes/deep/pond.tid", "title: pond\n\nagreed"), asked: (readonly string[] | undefined)[] = [], t = tree();
  t.set(syncedTreeKey(BAG, "pond"), body, carrierHash("title: pond\n\nagreed"));
  const ports = workspaceIngestPorts({
    workspace: join(root, "notes"), slug: "notes", bag: BAG, did: "0xworn", tree: () => t, log: () => {},
    submit: async () => { throw new Error("nothing moved, so nothing lands"); }, sense: async (uris?: readonly string[]) => { asked.push(uris); },
  } as never);
  const shut = lock(folder ? join(root, "notes/deep") : body);
  await ports.wave([shut]);
  await ports.wave([shut]);
  expect(asked).toEqual([]);
  chmodSync(shut, 0o700);
  await ports.wave([shut]);
  await ports.wave([body]);
  expect(asked).toEqual([[expect.stringContaining("pond")]]);
});

test.each([["no agreement stands", false], ["an agreement stands", true]])("the file writer draws nothing over a damaged file where %s, and the list says what ails it", async (_case, agreed) => {
  const uri = "lar:///a.b.c/hurt", path = put(`${BAG}/a.b.c/hurt.tid`, "title: hurt\n\nolder words"), t = tree(), bytes = Buffer.from([0x74, 0xff, 0xfe, 0x00, 0x80, 0x0a]);
  if (agreed) t.set(syncedTreeKey(BAG, uri), path, carrierHash("title: hurt\n\nolder words"));
  writeFileSync(path, bytes);
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: join(root, BAG) }], syncedTree: t,
    carrierFileFn: async () => ({ ext: ".tid", body: "title: hurt\n\nthe house's words" }),
  } as never);
  await (projector as unknown as { flush(bag: string, uri: string): Promise<void> }).flush(BAG, uri);
  expect(readFileSync(path).equals(bytes)).toBe(true);
  expect(projector.refusals()).toEqual([{ uri, bagId: BAG, path, why: expect.stringContaining("UTF-8") }]);
});
