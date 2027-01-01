/** Which wiki a folder holds: the marks every vessel with folders shares (`wiki-folder.ts`). */
import { expect, test } from "vitest";
import { folderMarksBytes, markTaken, parseFolderMarks } from "../src/wiki-folder.js";

const FACE = "1b1b1b1b-0000-4000-8000-000000000001", A = { id: `id-${"a".repeat(26)}`, word: "garden" }, B = `id-${"b".repeat(26)}`;

test("marks read back whole, and bytes that say anything else read as none", () => {
  expect(parseFolderMarks(folderMarksBytes(FACE, [A]), FACE)).toEqual([A]);
  expect(parseFolderMarks(folderMarksBytes(FACE, []), FACE)).toEqual([]);
  for (const bytes of ["", "{ torn", "{}", folderMarksBytes("another-face", [A]), folderMarksBytes(FACE, [A, { id: "garden", word: "garden" }]), folderMarksBytes(FACE, [{ ...A, word: "../up" }])]) expect(parseFolderMarks(bytes, FACE), bytes).toBeNull();
});

test("a wiki keeps the folder it first took, and a second wiki of a word takes one apart", () => {
  expect(markTaken([], A)).toEqual(A);
  expect(markTaken([A], { id: A.id, word: "orchard" })).toEqual(A);
  expect(markTaken([A], { id: B, word: "garden" })).toEqual({ id: B, word: "garden-2" });
  const long = "g".repeat(63);
  expect(markTaken([{ id: A.id, word: long }], { id: B, word: long })?.word).toHaveLength(63);
});

test("a name that spells no id, and a word that spells one, take no mark", () => {
  expect([markTaken([], { id: "garden", word: "garden" }), markTaken([], { id: A.id, word: B }), markTaken([], { id: A.id, word: "Two Words" })]).toEqual([null, null, null]);
});
