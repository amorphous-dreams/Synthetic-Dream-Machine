/** A rename asks no leave of the file it replaces, so the house's one durable write asks for it: what will not open stays. */
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { atomicWriteFile, atomicWriteFileSync } from "../src/fs-atomic.js";
import { larCatalogUrlPath, readCatalogPointer } from "../src/vessel-paths.js";

let root = "", path = "";
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lar-swap-")); path = larCatalogUrlPath(root); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

test("both roads of the durable write refuse a locked file by name, keep its bytes and strand no temp", async () => {
  writeFileSync(path, "automerge:first"); chmodSync(path, 0o000);
  expect(() => { atomicWriteFileSync(path, "automerge:second"); }).toThrow(/^locked-file: .*EACCES/);
  await expect(atomicWriteFile(path, "automerge:second")).rejects.toThrow(/^locked-file: .*EACCES/);
  expect(readdirSync(root)).toEqual(["catalog-url"]);
  chmodSync(path, 0o600);
  expect(readFileSync(path, "utf8")).toBe("automerge:first");
  atomicWriteFileSync(path, "automerge:second");
  await atomicWriteFile(path, "automerge:third");
  expect(readFileSync(path, "utf8")).toBe("automerge:third");
});

test("a house whose catalog address will not open says so; only an absent one reads as a first start", () => {
  expect(readCatalogPointer(root)).toBeNull();
  writeFileSync(path, "automerge:first\n");
  expect(readCatalogPointer(root)).toBe("automerge:first");
  chmodSync(path, 0o000);
  expect(() => readCatalogPointer(root)).toThrow(/^locked-file: /);
});
