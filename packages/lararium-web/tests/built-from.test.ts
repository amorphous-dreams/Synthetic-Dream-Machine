/**
 * A page build names the packages it was made of, and a preview turns away one that other code made: it says which package moved. A
 * rebuild that lands the same bytes keeps the page fresh, whatever the files' times read.
 */
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { assertPageFresh, writeBuiltFrom } from "../built-from.js";

let root = "";
afterEach(() => { rmSync(root, { recursive: true, force: true }); });
const put = (at: string, text: string): string => { const full = join(root, at); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, text); return full; };

test("a page built before a package moved gets refused by that package's name", () => {
  root = mkdtempSync(join(tmpdir(), "lar-built-from-"));
  const page = join(root, "lararium-web/dist"), fresh = () => assertPageFresh(root, page);
  put("lararium-web/src/main.ts", "page");
  put("lararium-web/dist/index.html", "<html>");
  const mesh = put("lararium-mesh/dist/deep/list.js", "five plugins");
  put("lararium-tw5/dist/index.js", "engine");
  expect(fresh, "a build that says nothing of its making").toThrow(/preview-page-stale: .*names nothing/);
  writeBuiltFrom(root, page);
  expect(fresh).not.toThrow();

  writeFileSync(mesh, "five plugins");
  utimesSync(mesh, 1, 1);
  put("lararium-mesh/dist/deep/list.js.map", "a map the page never loads");
  expect(fresh, "the same bytes again").not.toThrow();

  writeFileSync(mesh, "six plugins");
  expect(fresh).toThrow(/preview-page-stale: .*built from another lararium-mesh;/);
  writeFileSync(mesh, "five plugins");
  put("lararium-web/src/main.ts", "another page");
  expect(fresh).toThrow(/another lararium-web;/);
});

test("a job that fetched the page alone, with no package built beside it, gets no refusal", () => {
  root = mkdtempSync(join(tmpdir(), "lar-built-from-"));
  const page = join(root, "lararium-web/dist");
  put("lararium-web/src/main.ts", "page");
  put("lararium-web/dist/index.html", "<html>");
  put("lararium-mesh/dist/index.js", "mesh");
  writeBuiltFrom(root, page);
  rmSync(join(root, "lararium-mesh"), { recursive: true });
  expect(() => assertPageFresh(root, page)).not.toThrow();
});
