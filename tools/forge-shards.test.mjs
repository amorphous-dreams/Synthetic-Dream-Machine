// forge-shards can fail — the refusals the sanded walker owes, and the shard fields that hold the harness honest.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { manifestText, niOf, plan, readsOf, shardOf, walk, wordsOf } from "./forge-shards.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = { directories: [{ path: ".", filesRegExp: "\\.mjs$", searchSubdirectories: true, fields: { title: { source: "filepath", prefix: "p/", suffix: "!" }, tags: "forge" } }] };

test("the walker refuses write-back and stat-derived fields by name", () => {
  assert.throws(() => walk({ directories: [{ path: ".", isEditableFile: true }] }, ["a.mjs"]), /isEditableFile refused/);
  assert.throws(() => walk({ directories: [{ path: ".", fields: { modified: "x" } }] }, ["a.mjs"]), /field modified refused/);
  assert.throws(() => walk({ directories: [{ path: ".", fields: { title: { source: "mtime" } } }] }, ["a.mjs"]), /field source mtime refused/);
});

test("the walker reads the regexp, the subdirectory switch and the templates, sorted", () => {
  const rows = walk(spec, ["z.mjs", "a.mjs", "d/b.mjs", "c.sh"]);
  assert.deepEqual(rows.map((r) => r.rel), ["a.mjs", "d/b.mjs", "z.mjs"]);
  assert.equal(rows[1].fields.title, "p/d/b.mjs!");
  const flat = walk({ directories: [{ ...spec.directories[0], searchSubdirectories: false }] }, ["a.mjs", "d/b.mjs"]);
  assert.deepEqual(flat.map((r) => r.rel), ["a.mjs"]);
});

test("a shard names its bytes by the ni address and counts its lines", () => {
  const bytes = Buffer.from("// header words here\nline two\n");
  const f = shardOf({ row: { rel: "tools/x.mjs", fields: {} }, bytes, tracked: new Set(), tendsOf: () => [] });
  assert.equal(f.cid, `ni:///sha-256;${createHash("sha256").update(bytes).digest("base64url")}`);
  assert.equal(f._canonical_uri, f.cid);
  assert.equal(f._integrity, f.cid);
  assert.equal(f.size, String(bytes.length));
  assert.equal(f.lines, "2");
  assert.equal(f.tends, "");
  assert.match(f.words, /header words/);
});

test("reads follow tracked paths only, directories as the directory", () => {
  const tracked = new Set(["packages/a/src/x.ts", "tools/self.mjs"]);
  const text = 'join(ROOT, "packages/a/src/x.ts"); "packages/a/src"; "packages/ghost/y.ts"; "tools/self.mjs"';
  assert.deepEqual(readsOf(text, tracked, "tools/self.mjs"), ["packages/a/src", "packages/a/src/x.ts"]);
});

test("a tool's own seam never counts as care", () => {
  const f = shardOf({ row: { rel: "tools/x.mjs", fields: {} }, bytes: Buffer.from('"packages/a/b.ts"'), tracked: new Set(["packages/a/b.ts"]), tendsOf: () => ["floor-ci-tools", "disk-shore"] });
  assert.equal(f.tends, "disk-shore");
});

test("one commit plans one set of bytes, a shard for each tracked tool", async () => {
  const [a, b] = [await plan(ROOT), await plan(ROOT)];
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const tracked = execFileSync("git", ["-C", ROOT, "ls-files", "tools"], { encoding: "utf8" }).split("\n").filter(Boolean);
  assert.equal(a.count, tracked.length);
  assert.equal(new Set(a.shards.map((s) => s.fields.title)).size, a.count);
  assert.equal(a.manifest.cid, niOf(Buffer.from(manifestText(a.shards))));
  assert.ok(a.shards.every((s) => !("modified" in s.fields) && !("created" in s.fields)));
});

test("words keep to the leading comment", () => {
  assert.equal(wordsOf("#!/bin/sh\n# alpha bravo charlie\ncode delta\n"), "alpha bravo charlie");
});
