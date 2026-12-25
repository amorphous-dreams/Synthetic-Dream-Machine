/** face-folders — two hats never write one folder, by its name or through a link; a hat that leaves frees its folder. */
import { afterEach, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { faceFolders } from "../src/face-folders.js";

let house = "";
afterEach(() => { rmSync(house, { recursive: true, force: true }); });

test("RED: each folder answers one face; a shared name, a root beneath it and a link into it all refuse, and leaving frees it", () => {
  house = mkdtempSync(join(tmpdir(), "lar-face-folders-"));
  // A house whose own path holds a folder named `faces` still reads each face by its own.
  const faces = join(house, "faces", "faces"), at = (name: string, ...under: string[]) => join(faces, name, "wikis", ...under);
  mkdirSync(at("zero"), { recursive: true });
  symlinkSync(join(faces, "zero"), join(faces, "alias"));
  const book = faceFolders(faces);
  expect(book.take(0, [at("zero", "daemon")])).toBeNull();
  expect(book.take(1, [at("one", "daemon")]), "CONTROL").toBeNull();
  expect(book.take(0, [at("zero", "daemon")]), "a face meets itself").toBeNull();
  expect(book.take(2, [at("two", "daemon"), at("one", "kahua")])).toMatchObject({ holder: 1 });
  expect(book.take(2, [at("alias", "daemon")])).toMatchObject({ holder: 0 });
  book.leave(1);
  expect(book.take(2, [at("one", "daemon")])).toBeNull();
});
