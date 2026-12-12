#!/usr/bin/env node
/**
 * row-blur-witness.mjs — the word "row" burns out of the house's own words, by a ratchet that only lowers.
 *
 * WHY. Operator ruling, 2026-12-10: "We don't use the word 'rows' in our TW5 based architecture & Ontology (it blurs
 * too many concepts), that's a blur to burn out." The word stood for a tiddler, a custody record, a catalog or ledger
 * entry, a `has` line, a stream entry, a text line and a table line at once, and it imports the database ontology the
 * house never holds. Each of those already carries a house word (tiddler, record, entry, has line, beat, line); the
 * sweep renames by reading each hunk, and this reader keeps the count from climbing back while the slices land.
 *
 * WHAT COUNTS. Every tracked text file outside the exception class. A token reads `row`/`rows` on a word edge or as a
 * camelCase/SCREAMING segment (`catalogRow`, `HAS_ROW`), so `throw`, `browser`, `arrow`, `grow` and `escrow` never
 * count. The exception class holds foreign tokens alone, bytes the house passes through without coining:
 *   · generated or regenerated trees (genesis, plugin bundles, `*.generated.ts`, heleuma tiddlers, the tree-sitter
 *     parser output) follow their sources, so they never count twice;
 *   · vendored and captured bytes (TW5 offerings, sensorium fixtures, third-party, lockfiles);
 *   · the game books (`_osr sdm elyncia wtf ftls`) and the game-fiction bags (`bags/elyncia`, `bags/elyncia-referee`,
 *     `bags/sdm`): each describes a world and its play tables, never the house's own ontology, so the ruling's burn
 *     leaves their words to the fiction (familiar's ruling, 2026-12-10);
 *   · foreign spellings on a line: the DOM/TW5 `rows` attribute of a textarea or edit widget, `editRows`, CSS
 *     `flex-direction: row` and `grid-row`, the DOM `insertRow`/`deleteRow`/`rowIndex`/`rowSpan`, SQLite's
 *     `row_factory` and `sqlite3.Row`, and the third-party names canon cites (Datasette `max_returned_rows`,
 *     cr-sqlite `row_time`).
 *
 * THE RATCHET. `tools/row-blur-floor.json` holds a floor per area (a package, a bag, or a top-level dir). A count above
 * its floor reads NEW BLUR; a count below its floor reads STALE FLOOR, red too, so a slice lowers its floor in the
 * same commit (`node tools/row-blur-witness.mjs lower=true`). The floor also names every PERSISTED NAME still owed:
 * a hyphen- or underscore-joined name carrying the word (a fault code, a field, a CSS class, a lar: fragment), and a
 * tracked path carrying it. A name outside that list reads red at once, whatever the counts say, since a persisted
 * name crosses wires and disks; a listed name the tree lacks reads stale until it leaves the list. The end state
 * reads every floor 0 and the list empty.
 *
 * Usage: node tools/row-blur-witness.mjs [list=<area>] [lower=true]
 *   list=<area>  print every counted line of one area (or `list=all`), file:line and the line
 *   lower=true   rewrite the floor to this walk (lowering only: a rise or a new persisted name refuses; with no
 *                floor file standing, the write seeds it)
 *
 * Law: lar:///ha.ka.ba/memory/claude/feedback/tiddlers-not-rows (records read as tiddlers, entries, never rows).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** The token: `row`/`rows` on a word edge, or a camelCase / SCREAMING segment. */
export const TOKEN = /(?<![A-Za-z])[rR]ows?(?![a-z])|(?<=[a-z0-9])Rows?(?![a-z])|(?<![A-Za-z])ROWS?(?![A-Z])/g;
const HOLDS = new RegExp(TOKEN.source);

/** A persisted name: a hyphen- or underscore-joined lowercase name holding a `row`/`rows` segment. */
const PERSISTED = /(?<![\w.$-])(?:[a-z0-9]+[-_])*rows?(?:[-_][a-z0-9]+)*(?![\w-])/g;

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
  /^packages\/lararium-tw5\/plugins\//,
  /^packages\/lararium-tw5\/tiddlers-lararium\/heleuma-[^/]+\.tid$/,
  /\.generated\.ts$/,
  /(?:^|\/)src\/generated-tw5-version\.ts$/,
  /(?:^|\/)island-protocol-manifest\.mem$/,
  /^packages\/tree-sitter-memetic-wikitext\/src\/(?:parser\.c|grammar\.json|node-types\.json|tree_sitter\/)/,
  /(?:^|\/)pnpm-lock\.yaml$/,
  /^tools\/row-blur-(?:witness\.mjs|witness\.test\.mjs|witness\.sh|floor\.json)$/,
  // held-leaves/ holds the operator's refound walk notes: they quote the vocabulary ruling and its burn by name, and list
  // old-era titles verbatim for o-takiage to find; the whole tree burns after REFOUND step 8 (WALK-MAP: burns with road/).
  /^held-leaves\//,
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
  /\b(?:local_)?row_time\b/g,
  // TiddlyWiki's own table classes, which a camera golden captures as the engine renders them.
  /\b(?:even|odd)Row\b/g,
];
/** The textarea / TW5 edit-widget `rows` attribute, foreign only on a line that opens such an element. */
const EDIT_ROWS = /\brows(?:=(?=["'{<])|: (?="\d))/g;
const EDIT_LINE = /<\$edit|<textarea|"textarea"|\$edit-text|edit-text/;

/** The area a path counts under: `packages/<pkg>`, `bags/<bag>`, or its top-level dir. */
export function areaOf(path) {
  const parts = path.split("/");
  if ((parts[0] === "packages" || parts[0] === "bags") && parts.length > 2) return `${parts[0]}/${parts[1]}`;
  return parts.length > 1 ? parts[0] : ".";
}

export function skipped(path) {
  return SKIP_PATH.some((re) => re.test(path));
}

/** The line with every foreign spelling blanked out. */
export function houseText(line) {
  let out = line;
  for (const re of FOREIGN) out = out.replace(re, (m) => " ".repeat(m.length));
  if (EDIT_LINE.test(out)) out = out.replace(EDIT_ROWS, "    ");
  return out;
}

/** Count one file's text: tokens, counted lines, and the persisted names it holds. */
export function readText(text) {
  let tokens = 0;
  const lines = [];
  const names = new Set();
  const all = text.split("\n");
  for (let i = 0; i < all.length; i++) {
    const line = houseText(all[i]);
    const hits = line.match(TOKEN);
    if (!hits) continue;
    tokens += hits.length;
    lines.push(i + 1);
    for (const m of line.matchAll(PERSISTED)) {
      // A hyphen-joined name persists wherever it stands (a fault code, a field, a CSS class); an underscore-joined
      // one persists only as a quoted key (a stats or JSON key), since a bare one names a local.
      const quoted = /["'`]/.test(line[m.index - 1] ?? "") && /["'`]/.test(line[m.index + m[0].length] ?? "");
      if (m[0].includes("-") || (m[0].includes("_") && quoted)) names.add(m[0]);
    }
    for (const m of line.matchAll(/#\/[\w-]*/g)) if (HOLDS.test(m[0].replace(/[-_]/g, " "))) names.add(m[0]);
  }
  return { tokens, lines, names };
}

/** The tracked text files under root, as paths relative to it (gitlinks and directories never count). */
export function trackedFiles(root) {
  const r = spawnSync("git", ["-C", root, "ls-files", "-z", "-s"], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`row-blur-witness: git ls-files refused (${r.stderr.trim()})`);
  return r.stdout.split("\0").filter(Boolean).filter((e) => !e.startsWith("160000 ")).map((e) => e.slice(e.indexOf("\t") + 1));
}

/** Walk the tree: per-area token counts, every counted line, and every persisted name (paths included). */
export function readTree(root) {
  const areas = {};
  const hits = [];
  const names = new Set();
  for (const path of trackedFiles(root)) {
    if (skipped(path)) continue;
    if (HOLDS.test(path.replace(/[-_.]/g, " "))) names.add(path);
    const abs = join(root, path);
    let text;
    try {
      if (!statSync(abs).isFile()) continue;
      text = readFileSync(abs, "utf8");
    } catch { continue; }
    if (text.includes("\0")) continue;
    const r = readText(text);
    if (!r.tokens) continue;
    const area = areaOf(path);
    areas[area] = (areas[area] ?? 0) + r.tokens;
    for (const n of r.lines) hits.push(`${path}:${n}`);
    for (const n of r.names) names.add(n);
  }
  return { areas, hits, names };
}

/** Judge a walk against the floor: each verdict names its area or name. */
export function judge(walk, floor) {
  const rises = [], stale = [], newNames = [], goneNames = [];
  const floors = floor.floors ?? {};
  for (const area of new Set([...Object.keys(walk.areas), ...Object.keys(floors)])) {
    const n = walk.areas[area] ?? 0, f = floors[area] ?? 0;
    if (n > f) rises.push(`${area}: ${n} over floor ${f}`);
    else if (n < f) stale.push(`${area}: ${n} under floor ${f}`);
  }
  const owed = new Set(floor.persisted ?? []);
  for (const n of walk.names) if (!owed.has(n)) newNames.push(n);
  for (const n of owed) if (!walk.names.has(n)) goneNames.push(n);
  return { rises, stale, newNames: newNames.sort(), goneNames: goneNames.sort() };
}

const NOTE = "Per-area floors of the word row (tools/row-blur-witness.mjs; operator ruling 2026-12-10, a blur to burn out). `floors` holds each area's token count, `persisted` every name (a fault code, field, CSS class, lar: fragment or tracked path) still carrying the word. Both only fall; a count under its floor reads red until the floor lowers to it (`node tools/row-blur-witness.mjs lower=true`). The end state reads every floor 0 and the list empty.";

export function main(argv, root = resolve(import.meta.dirname, "..")) {
  const args = Object.fromEntries(argv.map((a) => {
    const i = a.indexOf("=");
    return i < 0 ? [a, ""] : [a.slice(0, i), a.slice(i + 1)];
  }));
  for (const k of Object.keys(args)) if (k !== "list" && k !== "lower") { console.error(`row-blur-witness: unknown argument ${k}`); return 2; }
  const floorPath = join(root, "tools/row-blur-floor.json");
  const floor = existsSync(floorPath) ? JSON.parse(readFileSync(floorPath, "utf8")) : { floors: {}, persisted: [] };
  const walk = readTree(root);
  if (args.list !== undefined) {
    for (const h of walk.hits) if (args.list === "all" || areaOf(h.slice(0, h.lastIndexOf(":", h.length))) === args.list) console.log(h);
  }
  const v = judge(walk, floor);
  const total = Object.values(walk.areas).reduce((a, b) => a + b, 0);
  if (args.lower === "true") {
    // The first write seeds the floor (no file stands to lower); every later write only lowers.
    if (existsSync(floorPath) && (v.rises.length || v.newNames.length)) {
      console.log("row-blur-witness: the floor only lowers; cure the new blur first.");
      for (const r of v.rises) console.log(`  NEW BLUR   ${r}`);
      for (const n of v.newNames) console.log(`  NEW NAME   ${n}`);
      return 1;
    }
    const floors = Object.fromEntries(Object.entries(walk.areas).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(floorPath, `${JSON.stringify({ note: NOTE, total, floors, persisted: [...walk.names].sort() }, null, 2)}\n`);
    console.log(`row-blur-witness: floor lowered to ${total} tokens, ${walk.names.size} persisted names owed`);
    return 0;
  }
  for (const r of v.rises) console.log(`  NEW BLUR     ${r}`);
  for (const n of v.newNames) console.log(`  NEW NAME     ${n}`);
  for (const s of v.stale) console.log(`  STALE FLOOR  ${s}`);
  for (const n of v.goneNames) console.log(`  STALE NAME   ${n} (the tree no longer holds it; lower the floor)`);
  const red = v.rises.length + v.newNames.length + v.stale.length + v.goneNames.length;
  console.log(`row-blur-witness: ${total} tokens across ${Object.keys(walk.areas).length} areas (floor ${floor.total ?? "unset"}), ${walk.names.size} persisted names owed${red ? " — RED" : ""}`);
  return red ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
