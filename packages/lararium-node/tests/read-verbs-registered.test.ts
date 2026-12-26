/** A read leaves no ledger entry (`ridesAnswerRing`), so a stale or misspelt name on that list would hide a write. */
import { expect, test } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { READ_VERBS } from "@lararium/mesh/call-touches";

const ROOT = new URL("../../", import.meta.url).pathname;
const SOURCES = ["lararium-tw5/src", "lararium-node/src", "lararium-keyhive/src"];

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path);
    return /\.ts$/.test(name) && !/\.generated\.ts$/.test(name) ? [path] : [];
  });
}

/** Every verb a source registers by a literal name. */
function registeredVerbs(): string[] {
  const names = new Set<string>();
  for (const dir of SOURCES) for (const file of filesUnder(join(ROOT, dir))) {
    for (const m of readFileSync(file, "utf8").matchAll(/\.register\(\s*"([a-zA-Z][a-zA-Z0-9:_-]*)"/g)) names.add(m[1]!);
  }
  return [...names].sort();
}

test("each verb the house names as a read stands registered under that name", () => {
  const verbs = registeredVerbs();
  expect(verbs).toContain("tiddler-put");
  expect([...READ_VERBS].filter((verb) => !verbs.includes(verb))).toEqual([]);
});
