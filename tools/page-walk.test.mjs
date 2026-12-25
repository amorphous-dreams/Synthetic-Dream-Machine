import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LINE, verdictOf } from "./page-walk.mjs";

test("a painted page exits 0; a fault exits 1 and prints its line; a splash that stays exits 2", () => {
  assert.deepEqual(verdictOf({ painted: true }), { exit: 0, line: "painted" });
  assert.deepEqual(verdictOf({ fault: { wiki: "lar:///ha.ka.ba/wikis/herm", error: "manifest handler threw: boom" } }), { exit: 1, line: "fault lar:///ha.ka.ba/wikis/herm: manifest handler threw: boom" });
  assert.equal(verdictOf(null).exit, 2);
  assert.match(verdictOf({ splash: "warming causal islands" }).line, /the splash stays: warming causal islands/);
});

test("the console filter keeps the lines a keeper reads", () => {
  for (const line of ["[seed follow] nothing waits", "[vessel-pool] island fault for herm", "floor-envelope-pending", "the boot refused"]) assert.ok(LINE.test(line), line);
  assert.equal(LINE.test("hello world"), false);
});

test("playwright resolves from the repository, never a bench path", () => {
  const source = readFileSync(new URL("./page-walk.mjs", import.meta.url), "utf8");
  assert.match(source, /createRequire\(import\.meta\.url\)/);
  assert.doesNotMatch(source, /\/benches\/|\.lares\/forge/);
});
