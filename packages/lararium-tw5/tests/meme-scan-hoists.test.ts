// vm-grammar-boundary: exempt — a scanner parity test: it compares the cached scan table against a fresh one, so it drives collectEvents directly.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, vi } from "vitest";
import { buildMemeAst } from "../src/meme-ast/builder.js";
import { edgesFromMemeAst } from "../src/meme-ast/edges.js";
import { parseMemeEdges } from "../src/meme-ast/parse.js";
import { collectEvents, collectEventsUncached } from "../src/meme-ast/scanner.js";
import type { GrammarRules } from "../src/meme-ast/types.js";

const bags = resolve(dirname(fileURLToPath(import.meta.url)), "../../../bags");

function carriers(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? carriers(path) : entry.isFile() && path.endsWith(".mem") ? [path] : [];
  });
}

test("cached scans match fresh scans across bag carriers", () => {
  const files = carriers(bags).sort();
  expect(files.length).toBeGreaterThan(300);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const uri = "lar:///test.scan.reads";
    const fresh = edgesFromMemeAst(buildMemeAst(collectEventsUncached(text), uri, undefined, text), uri);
    expect(parseMemeEdges(uri, text), file).toEqual(fresh);
  }
});

test("opener-free text avoids scan construction", () => {
  const grammar: GrammarRules = { sigils: [], families: [] };
  const NativeRegExp = RegExp;
  const constructor = vi.fn(function (this: unknown, pattern: string, flags?: string) {
    return new NativeRegExp(pattern, flags);
  });
  vi.stubGlobal("RegExp", constructor);
  try {
    expect(collectEvents("plain text without a sigil", grammar)).toEqual([]);
    expect(constructor).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("reused scans reset their regex positions and uncertain prefixes scan", () => {
  const text = '<<~ pranala from=`lar:///one.two.three` to=`lar:///four.five.six`>>';
  expect(collectEvents(text).length).toBeGreaterThan(0);
  expect(collectEvents(text)).toEqual(collectEvents(text));
  const grammar: GrammarRules = { sigils: [{ name: "custom", kind: "leaf", pattern: "(?:needle)" }], families: [] };
  expect(collectEvents("needle", grammar)).toEqual(collectEventsUncached("needle", grammar));
  expect(collectEvents("needle", grammar).some((event) => event.sigilName === "custom")).toBe(true);
});
