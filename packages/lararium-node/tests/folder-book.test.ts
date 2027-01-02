/** folder-book: a founding reads whether a face's folder brings its book of names along. */
import { afterEach, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nameThing } from "@lararium/mesh/place-book";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";
import { facePrivateDir } from "../src/bag-paths.js";
import { folderHoldsBook } from "../src/folder-book.js";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
const house = (...pages: ReadonlyArray<Readonly<Record<string, string>>>): string => {
  const root = mkdtempSync(join(tmpdir(), "folder-book-")), dir = facePrivateDir(root, "ana", { realm: "daemon", slug: "daemon", layer: "personal" });
  roots.push(root); mkdirSync(dir, { recursive: true });
  pages.forEach((page, at) => { writeFileSync(join(dir, `page-${at}.tid`), Object.entries(page).map(([name, value]) => `${name}: ${value}\n`).join("") + "\n"); });
  return root;
};
const mine = nameThing({ ...mintFace(), word: "mine", names: "face" }), garden = nameThing({ ...mintThing("x"), word: "garden", names: "wiki" });

test("a folder with the face's own page brings the book; pages of other things, an empty folder and another face's folder bring none", () => {
  expect(folderHoldsBook(house(garden, mine), "ana")).toBe(true);
  expect(folderHoldsBook(house(garden), "ana"), "a book with no page of its own face waits").toBe(false);
  expect(folderHoldsBook(house(), "ana")).toBe(false);
  expect(folderHoldsBook(house(mine), "ben")).toBe(false);
  expect(folderHoldsBook(house({ ...mine, seed: "aaaaaaaaaaaaaaaaaaaaaaaaaa" }), "ana"), "a page whose id grew from another seed speaks for nobody").toBe(false);
});
