import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { hiveDir } from "../src/hive-files.js";

test("place and face keys name separate hive directories without exposing either key", () => {
  const place = "place-public-verifying-key", face = "face-atom-public-key";
  const pathFor = (key: string) => join("vessel", "hives", createHash("sha256").update("lares-hive\n").update(key).digest("hex").slice(0, 32));
  const paths = [hiveDir("vessel", place), hiveDir("vessel", face)];
  expect(paths).toEqual([pathFor(place), pathFor(face)]);
  expect(paths[0]).not.toEqual(paths[1]);
  for (const path of paths) { expect(path).not.toContain(place); expect(path).not.toContain(face); }
});
