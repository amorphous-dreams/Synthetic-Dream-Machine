#!/usr/bin/env node
// The road of bags/sdm's Markdown chapters to the library shelf `books/sdm`: a manifest of what each `.md.meta` tells, and a small
// page at each chapter's old title that links to the chapter on the shelf. It opens no library realm and removes no book. The tool
// serves this one move: once the books stand on the shelf, it leaves with its tests.
//
//   node tools/sdm-shelf-manifest.mjs bags/sdm > /tmp/sdm-shelf-manifest.json      describe the chapters
//   node tools/sdm-shelf-manifest.mjs bags/sdm pointers=bags/sdm                   write the pages (reads the packages' dist)
//
// THE MOVE, the operator's hand alone, in this order:
//   node tools/sdm-shelf-manifest.mjs bags/sdm > /tmp/sdm-shelf-manifest.json
//   lares library acquire bags/sdm to=books/sdm manifest=/tmp/sdm-shelf-manifest.json keep=true
//   lares library verify books/sdm
//   node tools/sdm-shelf-manifest.mjs bags/sdm pointers=bags/sdm
//   git rm 'bags/sdm/*.md' 'bags/sdm/*.md.meta'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, sep } from "node:path";

/** TiddlyWiki's own reader of a `.meta` file, the one its boot code carries. */
const { parseFields } = createRequire(new URL("../packages/lararium-tw5/package.json", import.meta.url))("tiddlywiki").TiddlyWiki().utils;

const KIND = "books/sdm";
const [root, out, ...rest] = process.argv.slice(2);
if (!root || rest.length > 0 || (out !== undefined && !/^pointers=./.test(out))) throw new Error("usage: node tools/sdm-shelf-manifest.mjs <bags/sdm> [pointers=<dir>]");
const chapters = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile() && entry.name.endsWith(".md")) chapters.push(path);
  }
}
walk(root);
const names = new Set();
const manifest = chapters.sort().map((path) => {
  const name = relative(root, path).split(sep).join("-");
  if (names.has(name)) throw new Error(`two chapters fold to ${name}`);
  names.add(name);
  const fields = parseFields(readFileSync(`${path}.meta`, "utf8"));
  for (const key of ["title", "book", "order", "type"]) if (!fields[key]) throw new Error(`${path}.meta: missing ${key}`);
  return { name, "original-title": fields.title, book: fields.book, order: fields.order,
    ...(fields.author ? { author: fields.author } : {}), ...(fields.licence ? { licence: fields.licence } : {}) };
});
if (out === undefined) process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
else await writePointers(out.slice("pointers=".length));

/** One carrier at each chapter's old title, beside where its file stood. A page that already stands with other words refuses the run. */
async function writePointers(dir) {
  const dist = (path) => import(new URL(`../packages/${path}`, import.meta.url).href);
  const { frameCarrier } = await dist("lararium-memetic-frame/dist/index.js");
  const { canonicalizeCarrierText } = await dist("lararium-tw5/dist/carrier-canonical.js");
  const { libraryIndexTitle } = await dist("lararium-mesh/dist/library-tier.js");
  const pages = manifest.map((entry, i) => {
    const title = entry["original-title"], shelved = `${libraryIndexTitle(KIND)}/${entry.name}`.replace("lar:///", "lar://library/");
    const text = canonicalizeCarrierText(title, frameCarrier({ head: { uri: title }, body: [
      "```toml meta", ...Object.entries({ title, type: "text/memetic-wikitext+tiddlywiki", book: entry.book, order: entry.order }).map(([k, v]) => `${k} = ${JSON.stringify(v)}`), "```", "",
      `This chapter rests on the library's shelf \`${KIND}\`: [[read it whole|${shelved}]].`,
    ].join("\n") }));
    if (text === null) throw new Error(`${title}: the page would not read back`);
    const path = join(dir, relative(root, chapters[i]).replace(/\.md$/, ".mem"));
    if (existsSync(path) && readFileSync(path, "utf8") !== text) throw new Error(`${path} already holds other words`);
    return [path, text];
  });
  for (const [path, text] of pages) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); }
  process.stderr.write(`${pages.length} pages stand at the chapters' old titles under ${dir}\n`);
}
