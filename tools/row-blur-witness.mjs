#!/usr/bin/env node
/**
 * row-blur-witness — the house never says "row" for its own things.
 *
 * Operator ruling, 2026-12-10: "We don't use the word 'rows' in our TW5 based architecture & Ontology (it blurs too many
 * concepts), that's a blur to burn out." Each thing carries a house word: tiddler, record, entry, has line, beat, line.
 *
 * A token reads `row`/`rows` on a word edge or as a camelCase/SCREAMING segment, so `throw`, `browser` and `arrow` never
 * count. What passes: generated and vendored bytes, the game books, a database's own rows, and the foreign spellings below.
 *
 * Usage: node tools/row-blur-witness.mjs    names every line that says it; exits 1 where one stands
 * Law: lar:///ha.ka.ba/memory/claude/feedback/tiddlers-not-rows
 */
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const TOKEN = /(?<![A-Za-z])[rR]ows?(?![a-z])|(?<=[a-z0-9])Rows?(?![a-z])|(?<![A-Za-z])ROWS?(?![A-Z])/;

/** Paths outside the count: generated, vendored, captured, or the game books. */
const SKIP_PATH = [
  /^genesis\//,
  /^(?:_osr|sdm|elyncia|wtf|ftls)\//,
  // The game-fiction bags describe a world, never the house ontology (familiar's ruling, 2026-12-10).
  /^bags\/(?:elyncia|elyncia-referee|sdm)\//,
  /^third-party\//,
  /^packages\/lararium-tw5\/offerings\//,
  /^packages\/lararium-sensorium\/fixtures\//,
  // The Kumulipo translations (Beckwith, Liliʻuokalani) row their canoes in a published text the house only quotes.
  /^packages\/lararium-sensorium\/scripts\/fixtures\//,
  // These Python readers query SQLite, whose rows carry their own name.
  /^packages\/lararium-sensorium\/scripts\/[^/]+\.py$/,
  /^packages\/lararium-tw5\/plugins\//,
  /^packages\/lararium-tw5\/tiddlers-lararium\/heleuma-[^/]+\.tid$/,
  /\.generated\.ts$/,
  /(?:^|\/)src\/generated-tw5-version\.ts$/,
  /(?:^|\/)island-protocol-manifest\.mem$/,
  /^packages\/tree-sitter-memetic-wikitext\/src\/(?:parser\.c|grammar\.json|node-types\.json|tree_sitter\/)/,
  /(?:^|\/)pnpm-lock\.yaml$/,
  /^tools\/row-blur-witness\.(?:mjs|test\.mjs|sh)$/,
  /\.(?:png|jpe?g|gif|webp|ico|wasm|woff2?|ttf|otf|gz|tgz|zip|pdf|db|sqlite|bin)$/i,
];

/** Foreign spellings a line may carry: the dependency defines them, the house passes them through. */
const FOREIGN = [
  /setAttribute\(\s*["']rows["']/g,
  /\beditRows\b/g,
  /flex-(?:direction|flow)\s*:\s*row(?:-reverse)?/g,
  /\bgrid-row(?:-start|-end)?\b/g,
  /\b(?:insertRow|deleteRow|rowIndex|rowSpan)\b/g,
  /\brow_factory\b/g,
  /\bsqlite3\.Row\b/g,
  // Third-party symbols canon names while it describes another system: Datasette's limit, cr-sqlite's two clocks.
  /\bmax_returned_rows\b/g,
  // This witness's own name, wherever a roster lists it.
  /\brow-blur-witness\b/g,
  /\b(?:local_)?row_time\b/g,
  // TiddlyWiki's own table classes, which a camera golden captures as the engine renders them.
  /\b(?:even|odd)Row\b/g,
  // A field the Claude Code harness writes on its own session entries; the sender reader quotes its name to read it.
  /\browSource\b/g,
];
/** The textarea / TW5 edit-widget `rows` attribute, foreign only on a line that opens such an element. */
const EDIT_ROWS = /\brows(?:=(?=["'{<])|: (?="\d))/g;
const EDIT_LINE = /<\$edit|<textarea|"textarea"|\$edit-text|edit-text/;

/** The line with every foreign spelling blanked out. */
function houseText(line) {
  let out = line;
  for (const re of FOREIGN) out = out.replace(re, " ");
  return EDIT_LINE.test(out) ? out.replace(EDIT_ROWS, " ") : out;
}

/** The numbers of the lines that say it. */
export const linesSaying = (text) => text.split("\n").flatMap((line, i) => (TOKEN.test(houseText(line)) ? [i + 1] : []));

/** Every tracked place that says it: a path whose own name does, else `path:line`. */
export function readTree(root) {
  const listed = spawnSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (listed.status !== 0) throw new Error(`row-blur-witness: git ls-files refused (${listed.stderr.trim()})`);
  return listed.stdout.split("\0").filter((path) => path && !SKIP_PATH.some((re) => re.test(path))).flatMap((path) => {
    const at = join(root, path), named = TOKEN.test(path.replace(/[-_.]/g, " ")) ? [path] : [];
    if (!statSync(at, { throwIfNoEntry: false })?.isFile()) return named;
    const text = readFileSync(at, "utf8");
    return text.includes("\0") ? named : [...named, ...linesSaying(text).map((n) => `${path}:${n}`)];
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const said = readTree(resolve(import.meta.dirname, ".."));
  for (const place of said) console.log(`  ROW  ${place}`);
  console.log(`row-blur-witness: ${said.length === 0 ? "the house says it nowhere" : `${said.length} place(s) say it — name the tiddler, record, entry or line instead`}`);
  process.exitCode = said.length === 0 ? 0 : 1;
}
