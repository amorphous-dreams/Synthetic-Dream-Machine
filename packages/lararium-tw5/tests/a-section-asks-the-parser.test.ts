/**
 * A SECTION ASKS THE PARSER.
 *
 * ── WHY ──────────────────────────────────────────────────────────────
 * One parser decides what an address means (lar:///ha.ka.ba/lares/api/noosphere-boot#/lar-uri). A draw that splits a
 * title on `#/` or matches it by pattern decides the same thing a second way, and the two drift apart on the first
 * address the pattern never met. The `lar.uri` filter answers a title's section (`fragment`) and its page (`bare`).
 *
 * ── WHAT THIS HOLDS ──────────────────────────────────────────────────────────
 * The CORPUS block walks the house's tiddler sources and names every line that asks a pattern for a section. The
 * sigil carriers stay outside this walk: their bodies compose an address and read none.
 */
import { describe, test, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["../tiddlers/", "../tiddlers-lararium/"].map((r) => new URL(r, import.meta.url).pathname);
const BY_PATTERN = /regexp\[#\/\]|split\[#\/\]/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return e.name.endsWith(".tid") && !e.name.startsWith("sigil-") ? [p] : [];
  });
}

const findings = (text: string): number[] => text.split("\n").flatMap((line, i) => (BY_PATTERN.test(line) ? [i + 1] : []));

describe("CONTROLS: the law names a pattern and passes the parser", () => {
  test("a split and a match on the section mark both read red", () => {
    expect(findings("[<t>split[#/]last[]]\n[<t>prefix[lar:]regexp[#/]]")).toEqual([1, 2]);
  });
  test("the parser's own parts pass", () => {
    expect(findings("[<t>lar.uri:fragment[]]\n[<t>lar.uri:bare[]]")).toEqual([]);
  });
});

describe("CORPUS: no house draw asks a pattern for a section", () => {
  const all = ROOTS.flatMap(sources);
  test("the walk reaches the house's tiddlers", () => {
    expect(all.length).toBeGreaterThan(100);
  });
  test("every draw asks the parser", () => {
    const found = all.flatMap((p) => findings(readFileSync(p, "utf8")).map((n) => `${p.slice(p.indexOf("/tiddlers"))}:${n}`));
    expect(found).toEqual([]);
  });
});
