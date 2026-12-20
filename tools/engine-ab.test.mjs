// engine-ab's own test: the made document carries what it claims, agreeing engines read green, and each kind of
// difference reads red. Every arm stands on the vendored engine or a planted fake over it, so no network is asked.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { pinnedEntry } from "./engine-load.mjs";

const TOOL = fileURLToPath(new URL("./engine-ab.mjs", import.meta.url));
const SMALL = ["span=500", "stale=12", "records=40", "bytes=200"];
let dir, doc, made;

const ab = (...args) => spawnSync(process.execPath, [TOOL, ...args], { encoding: "utf8" });

// An engine that reads like the pin except where `body` overrides it.
function fake(name, body) {
  const file = join(dir, `${name}.mjs`);
  writeFileSync(file, `import * as mod from ${JSON.stringify(pathToFileURL(pinnedEntry()).href)};
const A = mod.default && typeof mod.default.change === "function" ? mod.default : mod;
export default { ...A, ${body} };
`);
  return `${name}=${file}`;
}
const EXTRA_CHANGE = "loadIncremental: (d, b) => A.change(A.loadIncremental(d, b), { time: 0 }, (x) => { x.extra = 1; })";

before(() => {
  dir = mkdtempSync(join(tmpdir(), "engine-ab-test-"));
  doc = join(dir, "dirty.automerge");
  const run = ab("--make", doc, ...SMALL);
  assert.equal(run.status, 0, run.stderr);
  made = JSON.parse(run.stdout);
});
after(() => rmSync(dir, { recursive: true, force: true }));

test("the made document holds a writer of its own for every stale change", () => {
  assert.ok(made.actors > 12, `actors ${made.actors}`);
  assert.ok(made.changes > 12, `changes ${made.changes}`);
});

test("two engines that agree read one table and exit 0", () => {
  const run = ab(doc, "a=vendored", "b=vendored");
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const readings = run.stdout.split("\n").filter((l) => /^[ab] /.test(l)).map((l) => l.split(/\s+/));
  assert.equal(readings.length, 2);
  for (const [, opens, heads, content, peak, edited] of readings) {
    assert.equal(opens, "yes");
    assert.match(heads, /^\d+:[0-9a-f]{12}$/);
    assert.match(content, /^[0-9a-f]{12}$/);
    assert.ok(Number(peak) > 0 && Number(edited) >= Number(peak));
  }
  assert.match(run.stdout, /same heads and content/);
});

test("other content at the same heads reads red", () => {
  const run = ab(doc, "a=vendored", fake("content", "toJS: (d) => ({ ...A.toJS(d), extra: 1 })"));
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /content reads other content than a/);
  assert.doesNotMatch(run.stdout, /other heads/);
});

test("other heads over the same content read red", () => {
  const body = `${EXTRA_CHANGE}, toJS: (d) => { const { extra, ...rest } = A.toJS(d); return rest; }`;
  const run = ab(doc, "a=vendored", fake("heads", body));
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /heads reads other heads than a/);
  assert.doesNotMatch(run.stdout, /other content/);
});

test("an engine that cannot open the document reads red by name", () => {
  const run = ab(doc, "a=vendored", fake("shut", `loadIncremental: () => { throw new Error("planted refusal"); }`));
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /shut\s+NO/);
  assert.match(run.stdout, /shut failed to open it: .*planted refusal/);
});

test("one engine, or a missing document, reads as a usage fault", () => {
  assert.equal(ab(doc, "a=vendored").status, 2);
  assert.equal(ab(join(dir, "absent"), "a=vendored", "b=vendored").status, 2);
});
