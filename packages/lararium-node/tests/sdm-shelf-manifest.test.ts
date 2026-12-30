import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, test } from "vitest";

const script = resolve(import.meta.dirname, "../../../tools/sdm-shelf-manifest.mjs");
let root = "";
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); });

test("the manifest selects Markdown bodies and preserves the sidecar's identity and terms", () => {
  root = mkdtempSync(join(tmpdir(), "sdm-shelf-manifest-"));
  mkdirSync(join(root, "book"));
  writeFileSync(join(root, "book", "chapter.md"), "Chapter words");
  writeFileSync(join(root, "book", "chapter.md.meta"), "title: lar:///story/chapter\nbook: lar:///story\norder: 1\ntype: text/x-markdown\nauthor: Someone\ncaption: One\nlicence: CC0\nsubtitle: First\n");
  writeFileSync(join(root, "book", "page.mem"), "not a chapter");
  const entries = JSON.parse(execFileSync(process.execPath, [script, root], { encoding: "utf8" }));
  // A page someone already wrote at the old title stays as it stands.
  writeFileSync(join(root, "book", "chapter.mem"), "a hand's own words");
  expect(() => execFileSync(process.execPath, [script, root, `pointers=${root}`], { stdio: "pipe" })).toThrow("already holds other words");
  expect(readFileSync(join(root, "book", "chapter.mem"), "utf8")).toBe("a hand's own words");
  expect(entries).toEqual([{ name: "book-chapter.md", "original-title": "lar:///story/chapter", book: "lar:///story", order: "1", author: "Someone", caption: "One", licence: "CC0", subtitle: "First" }]);
});
