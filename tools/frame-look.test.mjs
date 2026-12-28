import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewAddress, shotName } from "./frame-look.mjs";

test("a picture's name keeps letters, digits, dots and dashes, and never climbs out of its folder", () => {
  assert.equal(shotName("1 the toolbar rests"), "1-the-toolbar-rests.png");
  assert.equal(shotName("../../etc/passwd"), "..-..-etc-passwd.png");
  assert.equal(shotName("///"), "shot.png");
});

test("the preview's address reads out of its own words", () => {
  assert.equal(previewAddress("  ➜  Local:   http://127.0.0.1:4173/\n"), "http://127.0.0.1:4173");
  assert.equal(previewAddress("starting"), null);
});

test("a look keeps no profile folder and no scratch house", () => {
  const source = readFileSync(new URL("./frame-look.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /launchPersistentContext|mkdtemp|LAR_ROOT/);
  assert.match(source, /finally \{\s*await browser\?\.close\(\).*\n\s*preview\.kill/);
  assert.doesNotMatch(source, /\/benches\/|\.lares\/forge/);
});
