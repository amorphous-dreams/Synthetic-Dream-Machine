/**
 * sketch-witness.test.mjs — every unwired module names the design it holds ahead, or the witness names it as residue.
 *
 * The reader lives in `tools/sketch-witness.mjs` (its header carries the law). This suite holds it to the tree:
 *   · RED: a scratch tree holding an untagged orphan, a tagged module with a production reader, a sketch whose home
 *     resolves to nothing and a sketch naming an unknown course reads each one;
 *   · CONTROL: a module loaded by a relative import, a package subpath, `import()`, `new URL(…, import.meta.url)`, a
 *     package script, a deploy text, a reached barrel or a reader in `tools/` reads wired; a test, an unreached barrel
 *     or another sketch as its only reader leaves it unwired, and a TW5 module tiddler reads wired by the plugin build;
 *   · LIVE: the tree holds no untagged orphan beyond the named entries, every sketch stands unwired, every home
 *     resolves, and every UNREAD or TEST_CONTRACTS entry still reads orphaned and untagged (a healed one leaves).
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { readTree } from "./sketch-witness.mjs";

const ROOT = resolve(import.meta.dirname, "..");

function scratch(files) {
  const root = mkdtempSync(join(tmpdir(), "sketch-witness-"));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), body);
  }
  return root;
}

const PKG_A = JSON.stringify({ name: "@x/a", exports: { ".": "./dist/index.js", "./door": { import: "./dist/door-impl.js" } }, scripts: { start: "node dist/main-entry.js" } });
const PKG_B = JSON.stringify({ name: "@x/b" });
const tag = (home, course) => `/**\n * Sketch: lar:///ha.ka.ba/${home} · awaits ${course}\n */\n`;

test("RED: an untagged orphan, a wired sketch, a dangling home and an unknown course each read", () => {
  const root = scratch({
    "packages/a/package.json": PKG_A,
    "packages/a/src/index.ts": `export * from "./orphan.js";\nexport * from "./wired.js";`,
    "packages/a/src/orphan.ts": `export const x = 1;`,
    "packages/a/src/wired.ts": `${tag("home/stands", "nexus")}export const y = 1;`,
    "packages/a/src/user.ts": `import { y } from "./wired.js";\nexport const z = y;`,
    "packages/a/src/lost.ts": `${tag("home/missing", "someday")}export const w = 1;`,
    "packages/a/tests/orphan.test.ts": `import { x } from "../src/orphan.js";`,
    "bags/one/ha.ka.ba/home/stands.mem": "",
  });
  try {
    const r = readTree(root, new Set(), new Map());
    assert.ok(r.untagged.includes("packages/a/src/orphan.ts"), "a module read only by its test and an unreached barrel reads orphaned");
    assert.ok(r.wiredSketches.some((s) => s.startsWith("packages/a/src/wired.ts ← packages/a/src/user.ts")), "a sketch with a production reader fails");
    assert.deepEqual(r.danglingHomes, ["packages/a/src/lost.ts → lar:///ha.ka.ba/home/missing"]);
    assert.deepEqual(r.unknownCourses, ["packages/a/src/lost.ts awaits someday"]);
    assert.deepEqual(readTree(root, new Set(["packages/a/src/wired.ts"]), new Map()).healedUnread, ["packages/a/src/wired.ts"], "an UNREAD entry with a reader or a tag leaves the list");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("CONTROL: imports, build and deploy texts, a reached barrel and tools wire; a test, a sketch or an unreached barrel wires nothing", () => {
  const root = scratch({
    "packages/a/package.json": PKG_A,
    "packages/a/src/door-impl.ts": `export {};`,
    "packages/a/src/rel.ts": `export {};`,
    "packages/a/src/dyn.ts": `export {};`,
    "packages/a/src/worker.ts": `export {};`,
    "packages/a/src/tooled.ts": `export {};`,
    "packages/a/src/main-entry.ts": `export {};`,
    "packages/a/src/deployed.ts": `export {};`,
    "packages/a/src/barrelled.ts": `export {};`,
    "packages/a/src/index.ts": `export * from "./barrelled.js";`,
    "packages/a/src/tiddler.ts": `/*\\\ntitle: lar:///x/y\ntype: application/javascript\nmodule-type: filteroperator\n\\*/\nexport {};`,
    "packages/a/src/helper.ts": `export {};`,
    "packages/a/src/tested.ts": `export {};`,
    "packages/a/src/sketch.ts": `${tag("h/s", "nexus")}import "./helper.js";`,
    "packages/a/src/main.ts": `import "./rel.js";\nconst m = await import("./dyn.js");\nnew Worker(new URL("./worker.ts", import.meta.url));`,
    "packages/a/tests/t.test.ts": `import "../src/tested.js";`,
    "packages/b/package.json": PKG_B,
    "packages/b/src/use.ts": `import { a } from "@x/a/door";\nimport { b } from "@x/a";`,
    "tools/t.mjs": `import "../packages/a/src/tooled.ts";`,
    "docker-compose.x.yml": `command: node packages/a/dist/deployed.js`,
    "bags/one/ha.ka.ba/h/s.mem": "",
  });
  try {
    const r = readTree(root, new Set(), new Map());
    for (const m of ["door-impl", "rel", "dyn", "worker", "tooled", "main-entry", "deployed", "barrelled", "tiddler"]) {
      assert.ok(!r.orphans.includes(`packages/a/src/${m}.ts`), `${m} reads wired`);
    }
    assert.ok(r.untagged.includes("packages/a/src/helper.ts"), "a sketch's import wires nothing");
    assert.ok(r.untagged.includes("packages/a/src/tested.ts"), "a test's import wires nothing");
    assert.deepEqual(r.wiredSketches, []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("CONTROL: a barrel only a tools script loads leaves its re-exports unwired", () => {
  const root = scratch({
    "packages/a/package.json": PKG_A,
    "packages/a/src/index.ts": `export * from "./only-barrelled.js";`,
    "packages/a/src/only-barrelled.ts": `export {};`,
    "tools/reads-built-barrel.mjs": `import "@x/a";`,
  });
  try {
    assert.ok(readTree(root, new Set(), new Map()).untagged.includes("packages/a/src/only-barrelled.ts"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a sketch the evergreen census excuses stays unwired; CONTROL: another tool naming it, or the census importing it, wires it", () => {
  const sketch = "packages/a/src/gauge.ts";
  const read = (tool, body) => {
    const root = scratch({ "packages/a/package.json": JSON.stringify({ name: "@x/a" }), [sketch]: tag("course/x", "soon") + "export const g = 1;\n", [tool]: body });
    try { return readTree(root, new Map(), new Map()).wiredSketches.length; } finally { rmSync(root, { recursive: true, force: true }); }
  };
  assert.equal(read("tools/evergreen-boundary.mjs", `const t = [{ file: "${sketch}" }];\n`), 0);
  assert.equal(read("tools/other.mjs", `const t = [{ file: "${sketch}" }];\n`), 1);
  assert.equal(read("tools/evergreen-boundary.mjs", 'import { g } from "../packages/a/src/gauge.ts";\n'), 1);
});

test("LIVE: every unwired module carries a Sketch line, every sketch stays unwired, every home stands", () => {
  const r = readTree(ROOT);
  assert.deepEqual(r.untagged, [], `residue (no production reader, no Sketch line):\n  ${r.untagged.join("\n  ")}`);
  assert.deepEqual(r.wiredSketches, [], `wired sketches (wiring ends a sketch: drop the tag):\n  ${r.wiredSketches.join("\n  ")}`);
  assert.deepEqual(r.danglingHomes, [], `sketch homes that resolve to no title under bags/:\n  ${r.danglingHomes.join("\n  ")}`);
  assert.deepEqual(r.unknownCourses, [], `courses outside the ledger:\n  ${r.unknownCourses.join("\n  ")}`);
  assert.deepEqual(r.healedUnread, [], "an UNREAD or TEST_CONTRACTS entry that gained a reader or a tag leaves its list");
});
