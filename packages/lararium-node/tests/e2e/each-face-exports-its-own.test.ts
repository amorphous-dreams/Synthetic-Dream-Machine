/** An export to files (`lares wiki render output=workspace`) reads the asking face's own wiki and lands in that wiki's folder, whoever wears. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

/** Every file under the two owner roots that holds `words`. */
const filesSaying = (words: string, name: RegExp): string[] => ["faces", "realms"].flatMap((root) => {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.name === ".git" ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  try { statSync(join(two.root, root)); } catch { return []; }
  return walk(join(two.root, root)).filter((f) => name.test(f) && readFileSync(f, "utf8").includes(words));
});

test.each([0, 1])("h%i exports its own wiki's page into that wiki's folder while the other face wears", async (face) => {
  const other = 1 - face;
  await two.wear(other);
  const made = JSON.parse(await two.place("init-wiki", { face, slug: `export-${face}` })) as { status: string; results?: { summary?: { output?: { slug?: string } } } };
  const wiki = made.results?.summary?.output?.slug ?? "";
  expect(wiki, JSON.stringify(made)).toMatch(/^id-/);
  const words = `the words of h${face}`;
  expect(await two.call({ title: `lar://${wiki}/ha.ka.ba/export/page`, text: words }, "put", face)).toContain('"status":"done"');
  const ask = (asker: number): Promise<string> => two.place("wiki-render-out", { face: asker, recipe: wiki, filter: "[[lar:///ha.ka.ba/export/page]]", output: "workspace", filename: "page.html", type: "text/html" });
  const said = await ask(face);
  expect(said, "the maker's export").toContain('"status":"done"');
  expect(filesSaying(words, /page\.html$/), "one exported file holds the words").toHaveLength(1);
  const theirs = await ask(other);
  console.log(`[measured] the other face's ask answers ${theirs.slice(0, 400)}`);
  expect(theirs, "another face exports nothing of it").not.toContain('"status":"done"');
}, 120_000);
