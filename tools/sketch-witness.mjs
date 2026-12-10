#!/usr/bin/env node
/**
 * sketch-witness.mjs — every unwired module names the design it holds ahead, or this reader names it as residue.
 *
 * WHY. Designs that await a stable house keep their code in the tree (operator 2026-12-10: "no need to burn our
 * sketches"), and residue of a burned model reads the same from outside: a module no production source loads. One
 * header line tells them apart, beside the `Meme:` line of the doc comment:
 *
 *     Sketch: lar:///ha.ka.ba/<design meme> · awaits <course>
 *
 * The reader lists every `packages/<pkg>/src/**` module no production source loads. Tests, fixtures, an exports-map
 * row and another sketch never count as readers (counting tests and the exports map caused the K2b misread); a
 * package barrel (`src/index.ts`) counts only where some package's production src loads that barrel (a debug
 * script or a witness reading the built barrel wires nothing). Production reaches a
 * module by an import (static, `import()`, `require()`, `new URL(…, import.meta.url)`), by a build or deploy text
 * naming its path (package scripts and bins, compose files, Dockerfiles, shell shims), or by the TW5 plugin build,
 * which packs every src file opening on a `/*\` header with a title. Each module left unwired carries `Sketch:`, so
 * THE RED LIST NAMES THE RESIDUE. Wiring ends a sketch: a tagged module that gains a production reader reads red
 * until its tag leaves. The home resolves to a title under `bags/`, and the course names one road in COURSES.
 *
 *   node tools/sketch-witness.mjs      prints the residue list, then the sketches by course
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The courses a sketch may await: each names a road the house walks once it stands. */
export const COURSES = new Set(["sensorium", "dreamnet", "nexus", "kumu", "offering", "browser-keeper", "security-wave", "carrier-act", "dreamdom"]);

/**
 * Modules read close as neither sketch nor residue yet: the reader that walked the mesh and K2b orphans
 * (held-leaves road/sketches.md, 2026-12-10) never reached these. Each waits on that close read, which tags it a
 * sketch or burns it; the list only shrinks, and a module that gains a production reader must leave it.
 */
export const UNREAD = new Set([
  "packages/lararium-mesh/src/capture/harvest.ts",
  "packages/lararium-mesh/src/cert-expiry-gauge.ts",
  "packages/lararium-mesh/src/fisher-rao.ts",
  "packages/lararium-mesh/src/floor-announcement.ts",
  "packages/lararium-mesh/src/introduction.ts",
  "packages/lararium-mesh/src/re-anchoring.ts",
  "packages/lararium-mesh/src/replica-rebuild-door.ts",
  "packages/lararium-mesh/src/resolver.ts",
  "packages/lararium-mesh/src/sink-flow.ts",
  "packages/lararium-mesh/src/walker-grant.ts",
  "packages/lararium-tw5/src/meme-ast/blocks-from-widget-tree.ts",
  "packages/lararium-web/src/wiki-coherence-sink.ts",
]);

/**
 * Cross-package test contracts: a module both platform harnesses run, so its readers stand in tests by design.
 * Each keeps its reason; one that gains a production reader leaves the list.
 */
export const TEST_CONTRACTS = new Map([
  ["packages/lararium-mesh/src/conformance-verb-breathing.ts",
    "the verb-event contract lararium-browser browser-verb-breathing and lararium-node m3-breathing both run"],
]);

const SKIP = new Set(["node_modules", "dist", "dist-plugin", "tw5-core", ".git", "coverage", "plugins", ".vite", "scratch", "genesis"]);
const CODE = /\.(?:ts|tsx|mts|cts|mjs|js|cjs|html)$/;
const TEST_PATH = /(?:^|\/)(?:tests?|__tests__|fixtures?|e2e|test-fixtures)\/|\.(?:test|spec|e2e)\.[cm]?[jt]sx?$|^packages\/[^/]+\/src\/testing\.ts$/;
const BARREL = /^packages\/[^/]+\/src\/index\.ts$/;
const SKETCH_LINE = /^[ \t]*(?:\/\*\*|\*|\/\/)?[ \t]*Sketch:[ \t]*(lar:\/\/\/\S+)[ \t]*·[ \t]*awaits[ \t]+([\w-]+)[ \t]*(?:\*\/)?[ \t]*$/m;

function* walk(dir, pick) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, pick);
    else if (pick(e.name)) yield p;
  }
}

/** Every specifier a source text loads: static, side-effect, re-export, `import()`, `require()`, `new URL(…)`. */
export function specifiers(text) {
  const out = [];
  const forms = [
    /\b(?:import|export)\s[^;]*?\bfrom\s*(["'])([^"'\n]+)\1/g,
    /^\s*import\s*(["'])([^"'\n]+)\1/gm,
    /\bimport\(\s*(["'])([^"'\n]+)\1/g,
    /\brequire\(\s*(["'])([^"'\n]+)\1/g,
    /\bnew\s+URL\(\s*(["'])([^"'\n]+)\1\s*,\s*import\.meta\.url/g,
  ];
  for (const re of forms) for (const m of text.matchAll(re)) out.push(m[2]);
  return out;
}

/** A path with its code extension dropped, so `x.js`, `x.ts` and `x` meet. */
const stem = (p) => p.replace(/\.(?:d\.ts|ts|tsx|mts|cts|mjs|js|cjs)$/, "");
/** A built path read back to its source: `dist/src/x.js` and `dist/x.js` both name `src/x`. */
const toSrc = (p) => p.replace(/^dist\/(?:src\/)?/, "src/");

/** Each package-relative module path a build text names: `src/x.ts`, `../dist/src/x.js`, `/src/main.ts`. */
export function pathMentions(text) {
  return [...text.matchAll(/(?:^|["'`(\s=/])((?:src|dist)\/[\w./-]+\.(?:tsx?|mjs|js))\b/g)].map((m) => toSrc(m[1]));
}

/** Each workspace module path a deploy text names in full: `packages/lararium-node/dist/pulama-main.js`. */
export function fullMentions(text) {
  return [...text.matchAll(/\b(packages\/[\w.-]+)\/((?:src|dist)\/[\w./-]+\.(?:tsx?|mjs|js))\b/g)].map((m) => `${m[1]}/${toSrc(m[2])}`);
}

/** A TW5 module tiddler: the plugin build packs every src file whose first line opens a `/*\` header with a title. */
export const isTw5Module = (text) => /^\/\*\\\r?\n\s*title:/.test(text);

/** The sketch tag a module text carries in its head, or null. */
export function sketchTag(text) {
  const m = SKETCH_LINE.exec(text.slice(0, 8000));
  return m ? { home: m[1], course: m[2] } : null;
}

/** Each workspace package's name → { dir, json, exports: subpath → src stem }. */
function packageMap(root) {
  const map = new Map();
  const pkgs = join(root, "packages");
  if (!existsSync(pkgs)) return map;
  for (const e of readdirSync(pkgs, { withFileTypes: true })) {
    const pj = join(pkgs, e.name, "package.json");
    if (!e.isDirectory() || !existsSync(pj)) continue;
    const json = JSON.parse(readFileSync(pj, "utf8"));
    const dir = join("packages", e.name);
    const exports = new Map();
    const entries = typeof json.exports === "string" ? { ".": json.exports } : json.exports ?? {};
    for (const [sub, target] of Object.entries(entries)) {
      const file = typeof target === "string" ? target : target?.import ?? target?.default ?? target?.types;
      if (typeof file === "string") exports.set(sub, stem(join(dir, toSrc(file.replace(/^\.\//, "")))));
    }
    if (json.name) map.set(json.name, { dir, json, exports });
  }
  return map;
}

/** The src stem a specifier loads from `from`, or null for a module outside the workspace. */
function resolveSpec(spec, from, pkgs) {
  if (spec.startsWith(".")) return stem(join(dirname(from), spec.replace(/\?.*$/, "")));
  for (const [name, { dir, exports }] of pkgs) {
    if (spec !== name && !spec.startsWith(name + "/")) continue;
    const sub = spec === name ? "." : "./" + spec.slice(name.length + 1);
    return exports.get(sub) ?? stem(join(dir, "src", spec.slice(name.length + 1)));
  }
  return null;
}

/** Whether a `lar:///…` home resolves to a `.mem` or `.tid` title under some bag of `bags/`. */
function homeStands(root, home) {
  const path = home.replace(/^lar:\/\/\//, "").replace(/#.*$/, "");
  const bags = join(root, "bags");
  if (!existsSync(bags)) return false;
  return readdirSync(bags).some((bag) => [".mem", ".tid"].some((ext) => existsSync(join(bags, bag, path + ext))));
}

/**
 * Read a tree. Returns { orphans, sketches, untagged, wiredSketches, danglingHomes, unknownCourses, healedUnread }:
 * `healedUnread` names an UNREAD or TEST_CONTRACTS entry that gained a production reader or a tag, so it leaves.
 */
export function readTree(root, unread = UNREAD, contracts = TEST_CONTRACTS) {
  const pkgs = packageMap(root);
  const deploy = (n) => /^(?:Dockerfile|docker-compose)|\.(?:ya?ml|sh|ps1)$/.test(n);
  const files = [
    ...walk(join(root, "packages"), (n) => CODE.test(n)),
    ...walk(join(root, "tools"), (n) => CODE.test(n) || deploy(n)),
    ...readdirSync(root, { withFileTypes: true }).filter((e) => e.isFile() && deploy(e.name)).map((e) => join(root, e.name)),
  ].map((p) => relative(root, p));
  const texts = new Map(files.map((f) => [f, readFileSync(join(root, f), "utf8")]));
  const modules = files.filter((f) => /^packages\/[^/]+\/src\/.*\.tsx?$/.test(f) && !f.endsWith(".d.ts") && !TEST_PATH.test(f) && !BARREL.test(f));
  const tags = new Map(modules.map((f) => [f, sketchTag(texts.get(f))]).filter(([, t]) => t));

  const readers = new Map();
  const read = (target, f) => {
    if (!readers.has(target)) readers.set(target, new Set());
    readers.get(target).add(f);
  };
  for (const [name, { dir, json }] of pkgs) {
    const build = JSON.stringify([json.scripts ?? {}, json.bin ?? {}, json.main ?? "", json.module ?? ""]);
    for (const p of pathMentions(build)) read(stem(join(dir, p)), `${dir}/package.json (${name})`);
  }
  const barrelLoads = new Map();
  for (const [f, text] of texts) {
    if (TEST_PATH.test(f) || tags.has(f) || f.startsWith("tools/sketch-witness")) continue;
    for (const p of fullMentions(text)) read(stem(p), f);
    const pkgDir = /^packages\/[^/]+/.exec(f)?.[0];
    if (pkgDir && !f.startsWith(`${pkgDir}/src/`)) for (const p of pathMentions(text)) read(stem(join(pkgDir, p)), f);
    if (modules.includes(f) && isTw5Module(text)) read(stem(f), "the TW5 plugin build (module tiddler)");
    const targets = specifiers(text).map((s) => resolveSpec(s, f, pkgs)).filter(Boolean);
    if (BARREL.test(f)) barrelLoads.set(f, targets);
    else for (const t of targets) read(t, f);
  }
  for (const [barrel, targets] of barrelLoads) {
    const loaders = [...(readers.get(stem(barrel)) ?? [])].filter((r) => /^packages\/[^/]+\/src\//.test(r));
    if (loaders.length) for (const t of targets) read(t, barrel);
  }

  const readersOf = (f) => [...(readers.get(stem(f)) ?? [])].filter((r) => r !== f);
  const orphans = modules.filter((f) => readersOf(f).length === 0);
  return {
    orphans,
    sketches: tags,
    untagged: orphans.filter((f) => !tags.has(f) && !unread.has(f) && !contracts.has(f)),
    wiredSketches: [...tags.keys()].filter((f) => readersOf(f).length > 0).map((f) => `${f} ← ${readersOf(f).join(", ")}`),
    danglingHomes: [...tags].filter(([, t]) => !homeStands(root, t.home)).map(([f, t]) => `${f} → ${t.home}`),
    unknownCourses: [...tags].filter(([, t]) => !COURSES.has(t.course)).map(([f, t]) => `${f} awaits ${t.course}`),
    healedUnread: [...unread, ...contracts.keys()].filter((f) => !orphans.includes(f) || tags.has(f)),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = readTree(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
  console.log(`residue (unwired, untagged): ${r.untagged.length}`);
  for (const f of r.untagged) console.log(`  ${f}`);
  console.log(`unread (awaiting a close read): ${UNREAD.size}`);
  const byCourse = new Map();
  for (const [f, t] of r.sketches) byCourse.set(t.course, [...(byCourse.get(t.course) ?? []), f]);
  for (const [c, fs] of [...byCourse].sort()) console.log(`sketches awaiting ${c}: ${fs.length}\n  ${fs.join("\n  ")}`);
  for (const [label, list] of [["wired sketches", r.wiredSketches], ["dangling homes", r.danglingHomes], ["unknown courses", r.unknownCourses], ["healed unread", r.healedUnread]]) {
    if (list.length) console.log(`${label}:\n  ${list.join("\n  ")}`);
  }
  process.exitCode = r.untagged.length + r.wiredSketches.length + r.danglingHomes.length + r.unknownCourses.length + r.healedUnread.length ? 1 : 0;
}
