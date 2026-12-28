// raw-sources-load: every package source a tool imports straight from `src/` loads under plain node, with no build beside it.
// Such a source reaches its neighbours by their `.ts` names; a built name (`./x.js`) stands in no `src/`, and the tool dies at its start.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const HERE = new URL(".", import.meta.url);
const NAMED = /(?:from|import\()\s*["'](\.\.\/packages\/[^"']+\/src\/[^"']+\.ts)["']/g;
const sources = new Set(readdirSync(HERE).filter((name) => name.endsWith(".mjs") && !name.endsWith(".test.mjs"))
  .flatMap((name) => [...readFileSync(new URL(name, HERE), "utf8").matchAll(NAMED)].map((found) => found[1])));

test("a tool names at least one raw source", () => { assert.ok(sources.size > 0); });
for (const source of [...sources].sort()) {
  test(`${source.slice("../packages/".length)} loads`, async () => { assert.ok(await import(new URL(source, HERE).href)); });
}
