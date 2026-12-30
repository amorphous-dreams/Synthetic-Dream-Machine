/**
 * a-damaged-file-stays-as-left — a file whose name says text and whose bytes hold none (a failing disk, a torn copy, an old encoding) lands no
 * page, gets named with its reason, and keeps every byte it held.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { diskCapture } from "../src/disk-capture.js";
import { damagedAt } from "../src/file-stands.js";
import { readCarrierText, scanFiles } from "../src/ingest-scan.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";

const BAG = "a-bag", NOISE = Buffer.from([0x9f, 0x00, 0xff, 0xfe, 0xc3, 0x28, 0x80]);
/** A page of good words with one byte gone wrong, and one an old editor saved in its own encoding. */
const ONE_BYTE = Buffer.concat([Buffer.from("title: pond\n\nherons st"), Buffer.from([0xff]), Buffer.from("nd here")]);
const OLD_EDITOR = Buffer.from("title: caf\u00e9\n\nna\u00efve", "latin1");
let root = "";
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lar-damaged-")); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });
const put = (rel: string, bytes: Buffer | string): string => {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  return path;
};
const titleOf = (_root: string, file: string): string => file.slice(root.length + 1);
const tree = (): SyncedTree => new SyncedTree(join(root, "tree.json"));

test.each([["noise", NOISE], ["one byte gone wrong", ONE_BYTE], ["an old editor's encoding", OLD_EDITOR]])("%s in a page file: named, no page, no removal, with an agreement behind it or without", (_case, bytes) => {
  const files = ["fresh.tid", "a.mem", "list.json", "note.txt", "known.tid"].map((rel) => put(rel, bytes)), t = tree();
  t.set(syncedTreeKey(BAG, "known.tid"), files.at(-1)!, carrierHash("agreed words"));
  const scan = scanFiles(root, files, BAG, t, titleOf);
  expect(scan.entries).toEqual([]);
  expect(scan.skipped.map((s) => [s.file, s.left])).toEqual(files.map((file) => [file, true]));
  for (const s of scan.skipped) expect(s.why).toContain("no UTF-8 text");
  for (const file of files) expect(readFileSync(file).equals(bytes)).toBe(true);
});

test("a damaged .meta holds its body back; a picture, an unknown ending and an empty page read as they always did", () => {
  const body = put("heron.txt", "a body"), meta = put("heron.txt.meta", NOISE);
  const well = [put("heron.png", NOISE), put("heron.heron", NOISE), put("blank.tid", "")];
  const scan = scanFiles(root, [body, ...well], BAG, tree(), titleOf);
  expect(scan.skipped).toEqual([expect.objectContaining({ file: meta, left: true })]);
  expect(scan.entries.map((e) => e.uri)).toEqual(["heron.png", "heron.heron", "blank.tid"]);
  expect(well.map(damagedAt)).toEqual([null, null, null]);
});

test("a file that takes damage after its page stood: the capture refuses with the reason, and asks for no landing", async () => {
  const path = put("pond.tid", ONE_BYTE), asked: string[] = [];
  const reach = (name: string) => (): never => { asked.push(name); throw new Error(name); };
  const capture = diskCapture({ grants: () => true, land: reach("land"), landNative: reach("landNative"), pours: reach("pours"), held: () => undefined } as never);
  const outcome = await capture({ bagId: BAG, uri: "pond", path, disk: carrierHash(readCarrierText(path).text, undefined), base: null } as never);
  expect(outcome).toEqual({ kind: "refused", why: expect.stringContaining("no UTF-8 text") });
  expect(asked).toEqual([]);
  expect(readFileSync(path).equals(ONE_BYTE)).toBe(true);
});

test.each(["pond.tid", "pond.mem", "pond.txt"])("RED a sound %s whose marked letters stand as two characters: every road names the letters, never damage, and the file keeps its bytes", async (name) => {
  const words = Buffer.from("title: pond\n\nhe\u0301ron\n"), path = put(name, words), asked: string[] = [];
  const reach = (door: string) => (): never => { asked.push(door); throw new Error(door); };
  const capture = diskCapture({ grants: () => true, land: reach("land"), landNative: reach("landNative"), pours: reach("pours"), held: () => undefined } as never);
  const outcome = await capture({ bagId: BAG, uri: "pond", path, disk: carrierHash(readCarrierText(path).text, undefined), base: null } as never) as { kind: string; why: string };
  expect(outcome.kind).toBe("refused");
  expect(outcome.why).toContain("two characters");
  expect(outcome.why).not.toContain("UTF-8");
  expect(scanFiles(root, [path], BAG, tree(), titleOf).entries.map((e) => e.status)).toEqual(["non-nfc"]);
  expect(asked).toEqual([]);
  expect(readFileSync(path).equals(words)).toBe(true);
});
