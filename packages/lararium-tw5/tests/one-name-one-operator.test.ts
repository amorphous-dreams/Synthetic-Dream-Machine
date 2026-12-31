/**
 * one-name-one-operator: TiddlyWiki seats filter operators by name, and a second module that wears a seated name replaces the first with no word.
 *
 * Meme: lar:///ha.ka.ba/lares/api/filters
 */
import { expect, test } from "vitest";
import { houseSkins, wikiSkip } from "./test-wiki.js";

/** Every filter operator a module's text exports, by the names its last `export` or `exports.` lines give. */
const operatorsOf = (text: string): string[] => [...new Set([
  ...[...text.matchAll(/exports\[["']([^"']+)["']\]\s*=/g)].map((m) => m[1]!), ...[...text.matchAll(/(?:^|[;\s])exports\.([A-Za-z_$][\w$]*)\s*=/g)].map((m) => m[1]!),
  ...[...text.matchAll(/Object\.defineProperty\(exports,\s*["']([^"']+)["']/g)].map((m) => m[1]!),
])].filter((name) => name !== "__esModule");

test.skipIf(!!wikiSkip)("no two of the house's modules seat one filter name", () => {
  const seats = new Map<string, string[]>();
  for (const plugin of houseSkins()) {
    const held = (JSON.parse(String(plugin["text"])) as { tiddlers: Record<string, Record<string, string>> }).tiddlers;
    for (const [title, page] of Object.entries(held)) if (page["module-type"] === "filteroperator") for (const name of operatorsOf(page["text"] ?? "")) seats.set(name, [...(seats.get(name) ?? []), title]);
  }
  expect([...seats.keys()], "CONTROL: the read finds the house's names").toEqual(expect.arrayContaining(["lar.book", "lar.place", "lar.thing", "lar.who.ids"]));
  expect([...seats].filter(([, titles]) => titles.length > 1)).toEqual([]);
});
