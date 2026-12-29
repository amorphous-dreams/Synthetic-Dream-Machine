/** A read leaves no ledger entry (`ridesAnswerRing`), so a stale or misspelt name on that list would hide a write. */
import { expect, test } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { READ_VERBS } from "@lararium/mesh/call-touches";

const ROOT = new URL("../../", import.meta.url).pathname;
const SOURCES = ["lararium-tw5/src", "lararium-node/src", "lararium-browser/src", "lararium-keyhive/src"];

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path);
    return /\.ts$/.test(name) && !/\.generated\.ts$/.test(name) ? [path] : [];
  });
}

/** Every verb a source registers, by a literal name or by the constant that holds one. */
function registeredVerbs(): string[] {
  const names = new Set<string>(), sources = SOURCES.flatMap((dir) => filesUnder(join(ROOT, dir))).map((file) => readFileSync(file, "utf8"));
  const held = new Map(sources.flatMap((source) => [...source.matchAll(/\bexport const ([A-Z][A-Z0-9_]*)\s*=\s*"([^"]+)"/g)].map((m) => [m[1]!, m[2]!] as const)));
  for (const source of sources) {
    for (const m of source.matchAll(/\bregister\(\s*(?:"([a-zA-Z][a-zA-Z0-9:_-]*)"|([A-Z][A-Z0-9_]*)\b)/g)) { const name = m[1] ?? held.get(m[2]!); if (name) names.add(name); }
  }
  return [...names].sort();
}

test("each verb the house names as a read stands registered under that name", () => {
  const verbs = registeredVerbs();
  expect(verbs).toContain("tiddler-put");
  expect([...READ_VERBS].filter((verb) => !verbs.includes(verb))).toEqual([]);
});
