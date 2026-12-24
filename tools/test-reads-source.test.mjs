import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isTestFile, ratchet, readsSource } from "./test-reads-source.mjs";

const cli = fileURLToPath(new URL("./test-reads-source.mjs", import.meta.url));
function house(files, allow) {
  const root = mkdtempSync(join(tmpdir(), "test-reads-source-"));
  try {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(join(root, rel, ".."), { recursive: true });
      writeFileSync(join(root, rel), body);
    }
    writeFileSync(join(root, "allow.json"), JSON.stringify(allow));
    return spawnSync(process.execPath, [cli, "--root", root, "--allowlist", join(root, "allow.json")], { encoding: "utf8" });
  } finally { rmSync(root, { recursive: true, force: true }); }
}
// Sample sources spell their calls through these joins, so this file holds no read call of its own.
const RDX = "read" + "FileSync", OP = "op" + "en", RT = "read" + "_text";
const rd = (text) => readsSource(text.replaceAll("RD(", RDX + "(").replaceAll("OP(", OP + "(").replaceAll("RT(", RT + "("));
const reader = "const t = " + RDX + '(join(__dirname, "..", "src", "main.ts"), "utf8");\nexpect(t).toMatch(/wired/);\n';
const lawful = 'import { x } from "../src/main.js";\nexpect(x()).toBe(1);\n';

test("R1 CONTROL: a behaviour test and a listed reader leave the witness green", () => {
  const r = house({ "packages/a/tests/ok.test.ts": lawful, "packages/a/tests/old.test.ts": reader }, ["packages/a/tests/old.test.ts"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /1 test file\(s\) read source, 1 allowlisted/);
});
test("R2 RED: a new test that reads src text outside the allowlist fails by name", () => {
  const r = house({ "packages/a/tests/old.test.ts": reader, "packages/a/tests/fresh.test.ts": reader }, ["packages/a/tests/old.test.ts"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /new-reader\s+packages\/a\/tests\/fresh\.test\.ts/);
});
test("R3 RED: a listed file that stopped reading source must leave the allowlist", () => {
  const r = house({ "packages/a/tests/old.test.ts": lawful }, ["packages/a/tests/old.test.ts"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /stale-allow\s+packages\/a\/tests\/old\.test\.ts/);
});
test("R4 detection: canon prose, identifier arguments and python reads count; imports, fixtures and config reads do not", () => {
  assert.ok(rd('RD(join(ROOT, "bags/lararium/ha.ka.ba/lares/api/x.mem"), "utf8")'));
  assert.ok(rd('const SRC = join(here, "..", "src", "a.ts");\nconst t = RD(SRC, "utf8");'));
  assert.ok(rd('t = OP("../src/a.py").read()'));
  assert.equal(rd('import { f } from "../src/a.js";\nRD(out, "utf8");'), null);
  assert.equal(rd('writeFileSync(join(repo, "packages/a/src/x.ts"), "x"); RD(join(root, "out.txt"), "utf8");'), null);
  assert.equal(rd('RD(join(ROOT, ".github/workflows/ci.yml"), "utf8"); RD("tools/lares-container.sh");'), null);
  assert.equal(rd('RD(join(dir, "npc.mem"), "utf8")'), null);
});
test("R5 file shapes: tests/ dirs, .test.* and test_*.py are test files; production sources are not", () => {
  for (const p of ["packages/a/tests/x.ts", "tools/x.test.mjs", "pkg/test_x.py", "tests/e2e/x.test.ts"]) assert.ok(isTestFile(p), p);
  for (const p of ["packages/a/src/x.ts", "tools/x.mjs"]) assert.ok(!isTestFile(p), p);
  assert.deepEqual(ratchet([{ path: "a" }], ["a", "b"]), { fresh: [], stale: ["b"] });
});
test("R6 helper-wrapped reads: a helper that reads its argument reads at each call, bounded by the call's own arguments", () => {
  assert.ok(rd('const src = (rel) => RD(new URL(rel, import.meta.url), "utf8");\nconst g = src("../src/gate.ts");'));
  assert.ok(rd('function canon(relative) { return RD(join(BAGS, relative), "utf8"); }\ncanon("lares/ha.ka.ba/lares/api/x.mem");'));
  const far = "\n// " + "x".repeat(240) + "\n";
  assert.equal(rd('const load = (p) => JSON.parse(RD(p, "utf8"));' + far + 'load(t.baseline); tree({ "packages/p/src/a.ts": "x" });'), null);
});
test("R7 python pathlib chains: a method read takes its receiver, an identifier receiver its assignment", () => {
  assert.ok(rd('PARSER_C = HERE.parent / "tree-sitter" / "src" / "parser.c"\nabi = PARSER_C.RT(encoding="utf-8")'));
  assert.ok(rd('t = (ROOT / "packages" / "src" / "a.py").RT()'));
  assert.equal(rd('REQ = HERE / "requirements.txt"\nREQ.RT()'), null);
});
test("R8 fixtures: a canon path the test itself writes reads back as its fixture, never as source", () => {
  assert.equal(rd('writeFileSync(join(dev, "bags/lararium/a.mem"), "one");\nRD(join(at, "bags/lararium/a.mem"), "utf8");'), null);
  assert.ok(rd('writeFileSync(join(dev, "bags/lararium/a.mem"), "one");\nRD(join(ROOT, "bags/lararium/b.mem"), "utf8");'));
});
// Padding past every read window, so a call reads only through the helper it names.
const FAR = "\n// " + "x".repeat(240) + "\n";
test("R9 typed helpers: a helper with typed parameters and a typed return reads at each call", () => {
  assert.ok(rd('const canon = (path: string, title: string): Rec[] => des(RD(`${REPO}bags/lararium/${path}`, "utf8"), { title }) as Rec[];' + FAR + 'canon("ha.ka.ba/lares/templates/waking-card.mem", URI);'));
  assert.ok(rd('const canon = async (p: string): Promise<Record<string, string>[]> => des(RD(join(ROOT, p), "utf8"));' + FAR + 'await canon("bags/lararium/a.mem");'));
  assert.ok(rd('const canon = (path: string, title: string): Rec[] => des(RD(`${REPO}bags/lararium/${path}`, "utf8"), { title });' + FAR + 'boot({ tiddlers: [...canon("ha.ka.ba/lares/templates/waking-card.mem", URI)] });'));
  assert.equal(rd('const canon = (p: string): Rec[] => des(RD(join(tmp, p), "utf8"));' + FAR + 'other.canon("bags/lararium/a.mem");'), null);
  assert.equal(rd('const canon = (path: string): Rec[] => des(RD(join(tmp, path), "utf8"));' + FAR + 'canon("npc.mem");'), null);
});
test("R10 helper chains: a helper that hands its argument to a reading helper reads at each of its own calls", () => {
  assert.ok(rd('const raw = (p) => RD(join(ROOT, p), "utf8");' + FAR + 'const card = (rel: string): string => raw(`bags/lararium/${rel}`);\ncard("ha.ka.ba/x.mem");'.replace("`bags/lararium/${rel}`", "rel")));
  assert.ok(rd('function raw(p) { return RD(join(ROOT, p), "utf8"); }\nfunction twice(q) { return raw(q) + raw(q); }' + FAR + 'twice("../src/a.ts");'));
});
test("R11 imported test-local helpers: a call to a reading helper another test-local file exports reads at the call", () => {
  const helper = 'export const canon = (path: string, title: string): Rec[] => des(RD(`${REPO}bags/lararium/${path}`, "utf8"), { title });\nexport function quiet(p) { return p; }\n';
  const files = { "./canon-door.js": helper.replaceAll("RD(", RDX + "(") };
  const imported = (spec) => files[spec] ?? null;
  assert.ok(readsSource('import { canon as c } from "./canon-door.js";' + FAR + 'c("ha.ka.ba/lares/templates/waking-card.mem", URI);', { imported }));
  assert.equal(readsSource('import { quiet } from "./canon-door.js";\nquiet("ha.ka.ba/lares/templates/waking-card.mem");', { imported }), null);
  // The scan resolves the import against the test file's own directory, a `.js` spec landing on its `.ts` twin.
  const r = house({ "packages/a/tests/door.ts": helper.replaceAll("RD(", RDX + "("), "packages/a/tests/card.test.ts": 'import { canon } from "./door.js";\ncanon("ha.ka.ba/lares/templates/waking-card.mem", URI);\n' }, []);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /new-reader\s+packages\/a\/tests\/card\.test\.ts/);
});
test("R12 helper bounds: a lone identifier argument reads through its definition; a helper calling a reader beside its parameter reads nothing", () => {
  assert.ok(rd('const BOOT = join(ROOT, "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem");\nconst edit = (file) => RD(file, "utf8") + "!";' + FAR + 'fed = edit(BOOT);'));
  assert.equal(rd('function readFolder(dir) { return RD(join(dir, "x"), "utf8"); }\nasync function runOnce(files) { plant(files); return readFolder(scratch); }' + FAR + 'runOnce({ "packages/pk/src/a/index.ts": "x" });'), null);
});
