#!/usr/bin/env node
// tests-ratio — a per-package REPORT of test lines to source lines, never a gate: it prints and exits 0.
//
// Each package under packages/ counts the non-blank lines of its .ts, .tsx, .mts, .js and .mjs files: those under `src/` as
// source, those under `tests/` or `test/` as test (fixtures and generated files count where they rest; the ratio reads a
// baseline to watch drift, not a verdict). A package with no source reads its ratio as `-`. Writes nothing.
//
// Usage: node tools/tests-ratio.mjs [<repo-root>]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CODE = /\.(ts|tsx|mts|js|mjs)$/;
const SKIP = new Set(["node_modules", "dist", ".turbo", "coverage"]);

/** The non-blank lines of every code file beneath `dir`, or 0 where it stands absent. */
export function linesUnder(dir) {
  let total = 0;
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const at = join(dir, e.name);
    if (e.isDirectory()) total += linesUnder(at);
    else if (e.isFile() && CODE.test(e.name)) total += readFileSync(at, "utf8").split("\n").filter((l) => l.trim() !== "").length;
  }
  return total;
}

/** One entry per package: its name, source lines, test lines and the ratio (null with no source). */
export function ratios(root) {
  const pkgs = join(root, "packages");
  return readdirSync(pkgs).filter((name) => statSync(join(pkgs, name)).isDirectory()).sort().map((name) => {
    const src = linesUnder(join(pkgs, name, "src"));
    const test = linesUnder(join(pkgs, name, "tests")) + linesUnder(join(pkgs, name, "test"));
    return { name, src, test, ratio: src > 0 ? test / src : null };
  });
}

export function report(entries) {
  const lines = entries.map((r) => `${r.name.padEnd(32)} ${String(r.src).padStart(8)} ${String(r.test).padStart(8)} ${r.ratio === null ? "       -" : r.ratio.toFixed(2).padStart(8)}`);
  const src = entries.reduce((n, r) => n + r.src, 0);
  const test = entries.reduce((n, r) => n + r.test, 0);
  return [`${"package".padEnd(32)} ${"src".padStart(8)} ${"test".padStart(8)} ${"ratio".padStart(8)}`, ...lines,
    `${"all".padEnd(32)} ${String(src).padStart(8)} ${String(test).padStart(8)} ${(src > 0 ? (test / src).toFixed(2) : "-").padStart(8)}`].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(report(ratios(process.argv[2] ?? fileURLToPath(new URL("..", import.meta.url)))));
}
