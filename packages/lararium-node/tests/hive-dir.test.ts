import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { hiveDir } from "../src/hive-files.js";
import { carrierCensus } from "../src/vault-carriers.js";

test("place and face keys name separate hive directories without exposing either key", () => {
  const place = "place-public-verifying-key", face = "face-atom-public-key";
  const pathFor = (key: string) => join("vessel", "hives", createHash("sha256").update("lares-hive\n").update(key).digest("hex").slice(0, 32));
  const paths = [hiveDir("vessel", place), hiveDir("vessel", face)];
  expect(paths).toEqual([pathFor(place), pathFor(face)]);
  expect(paths[0]).not.toEqual(paths[1]);
  for (const path of paths) { expect(path).not.toContain(place); expect(path).not.toContain(face); }
});

test("census finds every nested hive file", () => {
  const root = mkdtempSync(join(tmpdir(), "hive-census-"));
  try {
    const dir = join(hiveDir(root, "place"), "pieces", "abcd");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "1234"), Buffer.from([0, 255]));
    const entries = carrierCensus({ identity: join(root, "identity"), storage: root, seal: join(root, "seal") });
    expect(entries.filter((entry) => entry.record === "hive-files").map((entry) => entry.path)).toEqual([join(dir, "1234")]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
