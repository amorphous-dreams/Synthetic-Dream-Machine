import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { scanText, scanAll, scanTestLimits, scanTestText, scanUpgradeText, scanCanonText, scanCanonDatedText, scanCanonMetaText, scanCanonNarrationText, scanRetiredNames, scanConfigText, isConfigFile, blindClasses, classify, RULES, COUNTED_ONLY, EXCEPTIONS, CEILINGS } from "./evergreen-boundary.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const cli = join(repo, "tools/evergreen-boundary.mjs");
function fixture(files, extra = []) {
  const root = mkdtempSync(join(tmpdir(), "evergreen-boundary-"));
  try {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(join(root, rel, ".."), { recursive: true });
      writeFileSync(join(root, rel), body);
    }
    return spawnSync(process.execPath, [cli, "--root", root, "--ceilings", "version=0,clock-decides=0,clock-age=0,clock-count=0,clock-bound=0,narration=0,old-shape=0,retired-test=0,upgrade-delete=0,canon-history=0,canon-dated-history=0,canon-dated-meta=0,canon-narration=0", "--no-exceptions", ...extra], { encoding: "utf8" });
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const one = (body) => fixture({ "packages/example/src/a.ts": body });

test("E1 CONTROL: lawful source reads files and no findings", () => {
  const r = one('// This holder waits for its own tick.\nconst started = Date.now();\nconst protocolVersion = "2025-11-25";\nconst cid = "bafybeigd";\n');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\[evergreen-boundary\] [1-9]\d* file\(s\) read/);
  assert.deepEqual(scanText("a.ts", "// This holder waits.\nconst started = Date.now();"), []);
  assert.deepEqual(scanText("a.ts", 'const word = "schemaVersion"; const sample = "Date.now() > deadline";'), []);
});
test("E1b old-shape names and readings fail while current refusals read clean", () => {
  for (const body of ['class LegacyXRefused extends Error {}', 'const reading = "old-shape";', 'const reading = "old-shape-inception";', '// retired spelling refuses here']) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "old-shape").length, 1, body);
    const red = one(body); assert.equal(red.status, 1); assert.match(red.stdout, /old-shape +packages\/example\/src\/a\.ts:1/);
  }
  const lawful = 'class FacelessKeyhiveRefused extends Error {}\nconst reading = "face-locked";';
  assert.equal(scanText("a.ts", lawful).filter(f => f.rule === "old-shape").length, 0);
  const green = one(lawful); assert.equal(green.status, 0, green.stdout + green.stderr);
});
test("E1c old-shape: a parse, refusal or comment that names an older peer's build reads; present readings of age do not", () => {
  for (const body of [
    'throw new PulamaRefused("pulama-lit-unnamed", `the pūlama answered a session that names no lit set: it runs an older build, so rebuild it`);',
    '// A session frame that names no lit set comes from a pūlama on an older build: it refuses by name.',
    '/** Absent on payloads from older vessels; treated as null. */',
    '// Additive: an older daemon build that never sends it reads exactly as before.',
    'const why = "a frame from an older pūlama names one face";',
  ]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "old-shape").length, 1, body);
    const red = one(body); assert.equal(red.status, 1); assert.match(red.stdout, /old-shape +packages\/example\/src\/a\.ts:1/);
  }
  const lawful = [
    'throw new PulamaRefused(set.refusal, `the session frame names no lit set this vessel reads (${set.message})`);',
    '/** Every status that counts as a run in flight; the newest five runs say nothing of an older one still running. */',
    'console.warn("another tab holds an older version of this store open; the open waits until it closes.");',
    '// a browser, a worker, an older Node',
    '/** The pluggable search leg (defaults to the read-only holder client). */',
    'throw new Error("stale build: dist was not built from the current source");',
  ].join("\n");
  assert.equal(scanText("a.ts", lawful).filter(f => f.rule === "old-shape").length, 0);
  const green = one(lawful); assert.equal(green.status, 0, green.stdout + green.stderr);
});
test("E1d old-shape: a reading or comment that names an earlier shape reads; a prior revision of data does not", () => {
  for (const body of [
    'export type CharterShape = "absent" | "whole" | "torn" | "earlier-shape";',
    '// THE EARLIER SHAPES, each by its own mark: one commitment per epoch.',
    '// The previous charter shape had one commitment for the whole successor set.',
    '// The earlier link shape named one `prevEpochCid`.',
    '// A record that stands and does not open (torn, bare, an earlier shape) refuses.',
    'const why = "a pre-cut shape reads by name";',
  ]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "old-shape").length, 1, body);
    const red = one(body); assert.equal(red.status, 1); assert.match(red.stdout, /old-shape +packages\/example\/src\/a\.ts:1/);
  }
  const lawful = [
    '// tombstone: the aside path map alone holds a pack\'s prior membership.',
    '// the previous frame\'s posterior is this frame\'s prior.',
    '// A source already gone (a re-entered founding recovered its seed from an earlier group record) keeps the destination.',
    'const shape = "torn";',
  ].join("\n");
  assert.equal(scanText("a.ts", lawful).filter(f => f.rule === "old-shape").length, 0);
  const green = one(lawful); assert.equal(green.status, 0, green.stdout + green.stderr);
});

test("E1e old-shape: a comment or reading that carries a shape forward reads, one planted line per word; a present order of acts does not", () => {
  for (const body of [
    '// A roster of bare indices predates the ward: it refuses by name.',
    'const why = "this doc predates the veil-born founding";',
    '// The reader keeps the prior shape of the record beside the new one.',
    '// A pre-face-root store names its face at the top of the record.',
    'const cure = "this face was founded before the secret minted, and re-founds";',
    '/** The ward-key record from before the key moved under its own ward: the next ask sweeps it. */',
  ]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "old-shape").length, 1, body);
    const red = one(body); assert.equal(red.status, 1, body); assert.match(red.stdout, /old-shape +packages\/example\/src\/a\.ts:1/);
  }
  const lawful = [
    '// The last fold may precede the very act that set this one off.',
    '// A founding checkpoint rests before the Repo reads a byte of it.',
    '// The seat returns and receives no key minted while it stood away.',
    'const predator = "the wordlist keeps its own words";',
    '// The face founds, and before the ward binds its route reads twice.',
  ].join("\n");
  assert.equal(scanText("a.ts", lawful).filter(f => f.rule === "old-shape").length, 0);
  const green = one(lawful); assert.equal(green.status, 0, green.stdout + green.stderr);
});
test("E2 schema field is a version finding", () => {
  const body = "const record = { schemaVersion: 1 };";
  assert.equal(scanText("a.ts", body).filter(f => f.rule === "version").length, 1);
  const r = one(body); assert.equal(r.status, 1); assert.match(r.stdout, /a\.ts:1/);
});
test("E3 clock identity is a clock-decides finding", () => {
  const body = "const id = `req-${Date.now()}`;";
  assert.equal(scanText("a.ts", body).filter(f => f.rule === "clock-decides").length, 1);
  for (const shape of ["const id = String(Date.now());", "const id =\n  `req-${Date.now()}`;"]) {
    assert.equal(scanText("a.ts", shape).filter(f => f.rule === "clock-decides").length, 1, shape);
  }
  const r = one(body); assert.equal(r.status, 1); assert.match(r.stdout, /a\.ts:1/);
});
test("E3b a stamp written into a record field is clock-witness, counted and never red", () => {
  const shape = "const record = {\n  createdAt:\n    new Date().toISOString(),\n};";
  assert.deepEqual(scanText("a.ts", shape).map(f => f.rule), ["clock-witness"]);
  const r = one(shape);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /clock-decides 0\/0 · clock-decides-excepted 0 · clock-witness 1 /);
});
test("E3c a stamp the record names turns red once a reader compares by it", () => {
  const body = "const stale = Date.now() - record.createdAt > limit;";
  assert.deepEqual(scanText("a.ts", body).map(f => f.rule), ["clock-decides"]);
});
test("E4 a historical comment is narration", () => {
  const body = "// this used to read the old shape";
  assert.equal(scanText("a.ts", body).filter(f => f.rule === "narration").length, 1);
  const r = one(body); assert.equal(r.status, 1); assert.match(r.stdout, /a\.ts:1/);
});
test("E5 comparison and radix identity decide; a durable field testifies", () => {
  for (const body of ["if (Date.now() > expiresAt) return;", "const suffix = Date.now().toString(36);", "const ms = Date.now().toString(32);"]) {
    assert.deepEqual(scanText("a.ts", body).filter(f => f.rule === "clock-decides").map(f => f.rule), ["clock-decides"], body);
  }
  for (const body of ["retiredAt: new Date().toISOString()", '"requested-at": new Date().toISOString(),', "emit({ ts: Date.now() });", "const now = new Date().toISOString();"]) {
    assert.deepEqual(scanText("a.ts", body).map(f => f.rule), ["clock-witness"], body);
  }
});
test("E6 numbered formats and numeric version fields read; string version does not", () => {
  for (const body of ['const format = "lararium-genesis-seed/v1";', 'const format = `canon/v${gen}`;', "const record = { version: 3 }; ",
    "const cid = digest(`engine/v1\\ncore:${sha}`);", "const D = `${ROOT}/${name}/v1`;", "export const FRAME_VERSION = 0x80;", "const SESSION_SCHEMA_VERSION = 1;"]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "version").length, 1, body);
  }
  assert.equal(scanText("a.ts", 'const record = { version: "1.2.3" };').length, 0);
  assert.equal(scanText("a.ts", 'const url = "https://example.org/version";').length, 0);
});
test("E6b a minted tag that ends in a bare number reads; paths, urls, dates and ratios do not", () => {
  for (const body of ['export const FACE_LABEL_SCHEMA = "lar-face-label/1";', "const PENDING_SCHEMA = 'lar-pending/1';",
    'emit({ schema: "lar-carry-census/12" });', "const tag = `lararium-seed/3`;"]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "version").length, 1, body);
  }
  for (const body of ['const schema = "lar-face-label";', 'const url = "https://example.org/lar-face/1";', 'const file = "a/b/1";',
    'const rel = "fixtures/case/2";', 'const day = "2026/11/18";', 'const ratio = "1/2";', 'const aspect = "16/9";', 'const http = "HTTP/1";',
    'const route = "/api/items/1";', 'const glob = "**/1";', 'const label = "page 3/4";']) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "version").length, 0, body);
  }
});
test("E7 stale and empty-reason exceptions fail classification", () => {
  const findings = scanText("a.ts", "schemaVersion: 1");
  assert.equal(classify(findings, [{ rule: "version", file: "a.ts", match: "absent", reason: "This names an external format." }]).stale.length, 1);
  assert.equal(classify(findings, [{ rule: "version", file: "a.ts", match: "schemaVersion", reason: "" }]).stale.length, 1);
  // An exception allows the lines it counts and no more: a second line with the same substring reads open.
  const two = scanText("a.ts", "const a = { schemaVersion: 1 };\nconst b = { schemaVersion: 2 };");
  const once = classify(two, [{ rule: "version", file: "a.ts", match: "schemaVersion", reason: "This names an external format." }]);
  assert.deepEqual([once.excepted.length, once.open.length, once.stale.length], [1, 1, 0]);
  const twice = classify(two, [{ rule: "version", file: "a.ts", match: "schemaVersion", count: 2, reason: "This names an external format." }]);
  assert.deepEqual([twice.excepted.length, twice.open.length, twice.stale.length], [2, 0, 0]);
  assert.equal(classify(findings, [{ rule: "version", file: "a.ts", match: "schemaVersion", count: 2, reason: "This names an external format." }]).stale.length, 1);
});
test("E8 ceiling over, under, and at", () => {
  const files = { "tools/a.mjs": "const x = { schemaVersion: 1 };" };
  assert.equal(fixture(files).status, 1);
  const root = mkdtempSync(join(tmpdir(), "evergreen-ceiling-"));
  try {
    mkdirSync(join(root, "tools")); writeFileSync(join(root, "tools/a.mjs"), files["tools/a.mjs"]);
    const run = (n) => spawnSync(process.execPath, [cli, "--root", root, "--ceilings", `version=${n},clock-decides=0,narration=0`, "--no-exceptions"], { encoding: "utf8" });
    const under = run(2); assert.equal(under.status, 0); assert.match(under.stdout, /Lower CEILINGS in tools\/evergreen-boundary\.mjs.*version/);
    const at = run(1); assert.equal(at.status, 0); assert.doesNotMatch(at.stdout, /Lower CEILINGS/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("E9 real corpus holds under its ceilings, each rule reads a known positive, and every exception has a finding", () => {
  const r = spawnSync(process.execPath, [cli], { cwd: repo, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // A SHRINK PASSES here as it does in the witness: another hand's cleanup never reddens this test. The planted reds
  // above prove each rule reads; here the whole tree must still read SOME debt while any ceiling stands above zero.
  let total = 0;
  for (const rule of RULES.filter(rule => !COUNTED_ONLY.has(rule))) {
    const [, open, cap] = r.stdout.match(new RegExp(`${rule} (\\d+)/(\\d+)`)) ?? [];
    assert.equal(Number(cap), CEILINGS[rule]);
    assert.ok(Number(open) <= CEILINGS[rule], `${rule} ${open} over ${CEILINGS[rule]}`);
    total += Number(open);
  }
  assert.match(r.stdout, /clock-witness \d+ /);
  assert.match(r.stdout, /clock-timer-marked [1-9]\d*/);
  assert.ok(total > 0 || RULES.filter(rule => !COUNTED_ONLY.has(rule)).every(rule => CEILINGS[rule] === 0), "the tree read no debt under standing ceilings");
  // Each new class reads a known positive in the real tree too, while its ceiling stands above zero.
  for (const rule of ["retired-test", "upgrade-delete", "canon-history", "canon-dated-history", "canon-dated-meta", "canon-narration"]) {
    const [, open] = r.stdout.match(new RegExp(`${rule} (\\d+)/`)) ?? [];
    assert.ok(Number(open) > 0 || CEILINGS[rule] === 0, `${rule} read nothing under a standing ceiling`);
  }
  assert.equal(new Set(EXCEPTIONS.map(e => `${e.rule}|${e.file}|${e.match}`)).size, EXCEPTIONS.length);
  const findings = EXCEPTIONS.flatMap(e => scanAll(e.file, readFileSync(join(repo, e.file), "utf8")));
  assert.deepEqual(classify(findings, EXCEPTIONS).stale, []);
});
test("E10 empty corpus fails visibly", () => {
  const r = fixture({}); assert.equal(r.status, 1); assert.match(r.stdout + r.stderr, /the corpus read nothing/);
});

const canon = (body) => fixture({ "bags/lararium/ha.ka.ba/lares/api/pono/a.mem": body });
const tests = (body) => fixture({ "packages/example/tests/a.test.ts": body });
const upgrade = (body) => fixture({ "packages/example/src/a.ts": body });
test("E11 retired-test: a retired-name title, a mutation comment and a retired-name list read; present tests do not", () => {
  const positives = [
    'test("the old shape refuses before any write", () => {',
    'it("RED: the retired command refuses", () => {',
    'expect(await dispatch(["carrier"])).toBe(2); // the old spelling answers nothing',
    "const RETIRED = [\"init\", \"wake\"];",
  ];
  for (const body of positives) assert.equal(scanTestText("a.test.ts", body).length, 1, body);
  const r = tests(positives[0]); assert.equal(r.status, 1); assert.match(r.stdout, /retired-test +packages\/example\/tests\/a\.test\.ts:1/);
  // CONTROL: present-tense tests, a domain term and a hyphenated refusal code read nothing, and the fixture still reads its file.
  const lawful = 'test("a root rotation signs under the new key", () => {\n  expect(verify(old, c1).ok).toBe(true); // the previous key still verifies\n  expect(code).toBe("bag-retired names its cure");\n});\nconst RETIRED = "aa".repeat(32);';
  assert.deepEqual(scanTestText("a.test.ts", lawful), []);
  const c = tests(lawful); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /retired-test 0\/0/); assert.match(c.stdout, /[1-9]\d* file\(s\) read/);
});
test("E20 test-limit: a limit after the function, in the options or in the runner's config reads; a poll, a timer, a 0 and a string do not", () => {
  const reds = ['test("a", async () => {}, 60_000);', 'it.each([1])("a", () => {\n}, SLOW);', 'beforeAll(async () => {}, 2 * MINUTE);', 'test("a", { timeout: 5_000 }, () => {});', "vi.setConfig({ testTimeout: 1, hookTimeout: 0 });"];
  for (const body of reds) assert.equal(scanTestLimits("a.test.ts", body).length, 1, body);
  const r = tests(reds[0]); assert.equal(r.status, 1); assert.match(r.stdout, /test-limit +packages\/example\/tests\/a\.test\.ts:1/);
  const lawful = 'test("a", async () => { await vi.waitFor(() => {}, 5_000); setTimeout(() => {}, 100); });\ntest("b", () => {}, 0);\nconst planted = "test(1, () => {}, 60_000)";';
  assert.deepEqual(scanTestLimits("a.test.ts", lawful), []);
});
test("E12 upgrade-delete: an upgrade handler that deletes a store or a record reads; one that creates stores does not", () => {
  const red = 'req.onupgradeneeded = (e) => {\n  const db = e.target.result;\n  if (db.objectStoreNames.contains("old")) db.deleteObjectStore("old");\n};';
  assert.equal(scanUpgradeText("a.ts", red).length, 1);
  const records = 'req.onupgradeneeded = (e) => {\n  cursor.onsuccess = () => {\n    if (at.key === "x") at.delete();\n  };\n};';
  assert.equal(scanUpgradeText("a.ts", records).length, 1);
  const r = upgrade(red); assert.equal(r.status, 1); assert.match(r.stdout, /upgrade-delete +packages\/example\/src\/a\.ts:3/);
  // CONTROL: creation alone, and a delete outside the upgrade body, read nothing.
  const lawful = 'req.onupgradeneeded = (e) => {\n  const db = e.target.result;\n  if (!db.objectStoreNames.contains("keystore")) db.createObjectStore("keystore");\n};\nfunction forget(db) { db.deleteObjectStore("keystore"); }';
  assert.deepEqual(scanUpgradeText("a.ts", lawful), []);
  const c = upgrade(lawful); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /upgrade-delete 0\/0/);
});
test("E13 canon-history: a history word in live canon reads; present canon and a record carrier do not", () => {
  assert.equal(scanCanonText("a.mem", "The island formerly held its own timer.").length, 1);
  assert.equal(scanCanonText("a.mem", "That route is no longer reachable.").length, 1);
  const r = canon("A line.\nThe gate used to read the old column.\n"); assert.equal(r.status, 1); assert.match(r.stdout, /canon-history +bags\/lararium\/ha\.ka\.ba\/lares\/api\/pono\/a\.mem:2/);
  // CONTROL: present-tense canon and a hyphenated refusal code read nothing; a record carrier under docs/ stays out of the corpus.
  assert.deepEqual(scanCanonText("a.mem", "The island holds its own timer. The refusal code bag-retired names its cure."), []);
  const c = canon("The gate reads the current column.\n"); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /canon-history 0\/0/);
  const record = fixture({ "bags/lararium/ha.ka.ba/lares/docs/pono/a.mem": "The gate used to read the old column.\n", "tools/a.mjs": "const x = 1;" });
  assert.equal(record.status, 0, record.stdout + record.stderr);
});
test("E13b canon-narration: a line in the api canon that tells how the house came to stand reads; the standing relation and a docs record do not", () => {
  for (const body of ["kilo carries the duty in `herm-eyes`'s place.", "The pass replaces `talos-ears`.", "The listener burned into kilo as a pass.", "which the old era burned.", "The earlier model let a miner race behind.", "A rolling window stands STRUCK.", "The regex reader burned whole.", "The arm's own land ask burned.", "The old palaces have been burned."]) {
    assert.equal(scanCanonNarrationText("a.mem", body).length, 1, body);
  }
  const r = canon("A line.\nThe talos pass, folded into kilo from talos-ears, hears runs.\n"); assert.equal(r.status, 1); assert.match(r.stdout, /canon-narration +bags\/lararium\/ha\.ka\.ba\/lares\/api\/pono\/a\.mem:2/);
  // CONTROL: the standing relation reads nothing, a present-law replace reads nothing, and a docs record and a mesh record stay out of the corpus.
  const lawful = "The talos pass hears runs where the forge's pointer names it. A put replaces the record whole. The passphrase relights the struck fire; a later act supersedes a lift at an earlier epoch.\n";
  assert.deepEqual(scanCanonNarrationText("a.mem", lawful), []);
  const c = canon(lawful); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /canon-narration 0\/0/);
  const outside = fixture({ "bags/lararium/ha.ka.ba/lares/api/pono/a.mem": lawful, "bags/lararium/ha.ka.ba/lares/docs/pono/b.mem": "which the old era burned.\n", "bags/lararium/ha.ka.ba/lararium/mesh/c.mem": "kilo carries it in `herm-eyes`'s place.\n" });
  assert.equal(outside.status, 0, outside.stdout + outside.stderr);
});
test("E14 a class whose corpus holds no file reads blind", () => {
  assert.deepEqual(blindClasses(["tools/a.mjs", "packages/x/src/a.ts"]), ["retired-home", "retired-test", "test-limit", "canon-history", "canon-dated-history", "canon-dated-meta", "canon-narration"]);
  assert.deepEqual(blindClasses([]), ["retired-name", "retired-home", "old-shape", "retired-test", "test-limit", "upgrade-delete", "canon-history", "canon-dated-history", "canon-dated-meta", "canon-narration"]);
  assert.deepEqual(blindClasses(["packages/x/tests/a.test.ts", "packages/x/src/a.ts", "bags/lararium/ha.ka.ba/lares/api/a.mem"]), []);
});
test("E15 a comment that names its lane, wave or slice is narration; the lowercase domain words are not", () => {
  for (const body of ["// Wave C swaps the face in here.", "/* the seed (slice 2: genesis is data) */", "// since this lane touches only one file", "// Slice 5 lands the act.", "// This lane runs the e2e sets alone."]) {
    assert.equal(scanText("a.ts", body).filter(f => f.rule === "narration").length, 1, body);
  }
  const r = one("// Wave B carries the holder.\nconst x = 1;"); assert.equal(r.status, 1); assert.match(r.stdout, /narration +packages\/example\/src\/a\.ts:1/);
  // CONTROL: a wave of edits, a byte slice and a string that names a lane read nothing.
  assert.deepEqual(scanText("a.ts", '// a wave a watcher settled; take a slice of the buffer.\nconst s = buf.slice(2);\nconst name = "this lane";'), []);
});
test("E16 workflow, Dockerfile and compose comments join the narration corpus; their code does not", () => {
  assert.equal(isConfigFile(".github/workflows/ci.yml"), true);
  assert.equal(isConfigFile("docker-compose.surface.yml"), true);
  assert.equal(isConfigFile("Dockerfile"), true);
  assert.equal(isConfigFile("Dockerfile.dockerignore"), false);
  assert.equal(isConfigFile("packages/x/docker-compose.yml"), false);
  assert.equal(scanConfigText("ci.yml", "      # A CDN stall used to hold a runner.").length, 1);
  assert.equal(scanConfigText("ci.yml", "    # the red this lane exists to surface").length, 1);
  const r = fixture({ ".github/workflows/ci.yml": "jobs:\n  # the old job ran here\n  test:\n" }); assert.equal(r.status, 1); assert.match(r.stdout, /narration +\.github\/workflows\/ci\.yml:2/);
  // CONTROL: a present comment, and a `#` inside a value (an anchor, a color), read nothing.
  assert.deepEqual(scanConfigText("ci.yml", "      # The engine directory restores by the pinned version.\n        key: a#used to\n"), []);
  const c = fixture({ ".github/workflows/ci.yml": "jobs:\n  # The test job runs every suite.\n  test:\n" }); assert.equal(c.status, 0, c.stdout + c.stderr);
});
test("E17 canon-dated-history: a history verb beside an ISO date reads in live canon; a ruling or correction marker beside the date and a record carrier do not", () => {
  for (const body of ["The engine landed 2026-07-02.", "(collisions removed 2026-06-04)", "the attribute form retired 2026-06-12.", "2026-09-18: the fork was cured."]) {
    assert.equal(scanCanonDatedText("a.mem", body).length, 1, body);
  }
  const r = canon("A line.\nThe engine landed 2026-07-02.\n"); assert.equal(r.status, 1); assert.match(r.stdout, /canon-dated-history +bags\/lararium\/ha\.ka\.ba\/lares\/api\/pono\/a\.mem:2/);
  // THE MARKER EXEMPTION. A date beside a ruling or correction marker (`RULED`, `ruling`, `CORRECTION`, `CORRECTED`)
  // carries provenance, so it reads nothing even where a history verb sits beside it; the same line without the
  // marker reads red. A date far from any history verb, and a record carrier under docs/, read nothing.
  for (const marked of ["RULED (2026-11-02): the old door was retired.", "''Recursive o-takiage'' (operator ruling, 2026-10-16). A witness that catches burned names lives one commit.",
    "CORRECTION (neg-entropy swarm 2026-06-23): the earlier claim was wrong.", "CORRECTED 2026-08-09 against the code, replacing an over-claim that was wrong."]) {
    assert.deepEqual(scanCanonDatedText("a.mem", marked), [], marked);
  }
  for (const bare of ["On 2026-11-02 the old door was retired.", "(swarm 2026-06-23): the earlier claim was wrong."]) {
    assert.equal(scanCanonDatedText("a.mem", bare).length, 1, bare);
  }
  // A marker near ONE date never covers a second, unmarked date on the same line.
  assert.equal(scanCanonDatedText("a.mem", "RULED (2026-09-18). Elsewhere the engine landed 2026-07-02.").length, 1);
  assert.deepEqual(scanCanonDatedText("a.mem", "The lease holds its own causal clock (2026-09-18) and never reads a wall."), []);
  const c = canon("The identity model stands RULED (operator, 2026-06-24).\n"); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /canon-dated-history 0\/0/);
  const record = fixture({ "bags/lararium/ha.ka.ba/lares/docs/pono/a.mem": "The engine landed 2026-07-02.\n", "tools/a.mjs": "const x = 1;" });
  assert.equal(record.status, 0, record.stdout + record.stderr);
});
test("E18 canon-dated-meta: an authored date key in a live canon meta reads; a ruling dated in the body and a record carrier's dated meta do not", () => {
  const meta = (line) => "<<^ code=`&#x0002;`>>\n\n```toml meta\ntitle = \"lar:///ha.ka.ba/lares/api/pono/a\"\n" + line + "\n```\n\nBody.\n";
  for (const line of ['written = "2026-06-12"', 'status-date = "2026-09-08"', 'revised-on = "2026-10-01"', 'date = "x"', 'proposed-on = "2026-11-01"', 'created = "2026-05-01"', 'revision-note = "minted"', 'role = "the plane, cut 2026-06-06"', 'status-why = "open until 2026-11"']) {
    assert.equal(scanCanonMetaText("a.mem", meta(line)).length, 1, line);
  }
  const r = canon(meta('written = "2026-06-12"')); assert.equal(r.status, 1); assert.match(r.stdout, /canon-dated-meta +bags\/lararium\/ha\.ka\.ba\/lares\/api\/pono\/a\.mem:5/);
  // CONTROL: a present meta, a ruling line dated in the body, and a docs record's dated meta read nothing.
  assert.deepEqual(scanCanonMetaText("a.mem", meta('role = "the law holds"') + "Operator ruling 2026-06-12: the law holds.\n"), []);
  const c = canon(meta('role = "the law holds"')); assert.equal(c.status, 0, c.stdout + c.stderr); assert.match(c.stdout, /canon-dated-meta 0\/0/);
  const record = fixture({ "bags/lararium/ha.ka.ba/lares/docs/pono/a.mem": meta('written = "2026-06-12"'), "tools/a.mjs": "const x = 1;" });
  assert.equal(record.status, 0, record.stdout + record.stderr);
});
test("E19 canon corpus reads the cli surface: a history word in a cli meme reads; a docs record beside it does not", () => {
  const r = fixture({ "bags/lararium/ha.ka.ba/lares/cli/door.mem": "A door.\nThe old name was renamed to the new one.\n" });
  assert.equal(r.status, 1); assert.match(r.stdout, /canon-history +bags\/lararium\/ha\.ka\.ba\/lares\/cli\/door\.mem:2/);
  const c = fixture({ "bags/lararium/ha.ka.ba/lares/cli/door.mem": "A door answers its own name.\n" }); assert.equal(c.status, 0, c.stdout + c.stderr);
});

test("E12 clock-timer: an unmarked timer reds, a marked one counts, the ceiling only falls", () => {
  const sites = ["setTimeout(tick, 500);", "const id = setInterval(tick, 5);", "const s = AbortSignal.timeout(9);", "await scheduler.wait(5);", "runner.timeout(40);"];
  for (const site of sites) {
    assert.equal(scanText("a.ts", site).filter(f => f.rule === "clock-timer").length, 1, site);
    const red = one(site); assert.equal(red.status, 1); assert.match(red.stdout, /clock-timer +packages\/example\/src\/a\.ts:1/);
    const same = scanText("a.ts", `${site} // clockless: S — the substrate bounds this call.`);
    assert.deepEqual(same.map(f => f.rule), ["clock-timer-marked"], site);
    const prior = scanText("a.ts", `// clockless: E — the owner speaks first.\n${site}`);
    assert.deepEqual(prior.map(f => f.rule), ["clock-timer-marked"], site);
    const green = one(`// clockless: S — the substrate bounds this call.\n${site}`);
    assert.equal(green.status, 0, green.stdout + green.stderr); assert.match(green.stdout, /clock-timer 0\/0 .*clock-timer-marked 1/);
  }
  // A marker two lines up, an unknown letter, a type, a string and a test file read nothing marked.
  assert.deepEqual(scanText("a.ts", "// clockless: S — far.\n\nsetTimeout(tick, 5);").map(f => f.rule), ["clock-timer"]);
  assert.deepEqual(scanText("a.ts", "// clockless: Z — unknown.\nsetTimeout(tick, 5);").map(f => f.rule), ["clock-timer"]);
  assert.deepEqual(scanText("a.ts", 'type T = ReturnType<typeof setTimeout>; const w = "setTimeout(x)"; // setInterval(y)'), []);
  assert.deepEqual(scanAll("packages/example/tests/a.test.ts", "setTimeout(tick, 5);"), []);
  // The ceiling holds: one unmarked site passes at 1, reds at 0, and asks for a lower ceiling at 2.
  const root = mkdtempSync(join(tmpdir(), "evergreen-timer-"));
  try {
    mkdirSync(join(root, "tools")); writeFileSync(join(root, "tools/a.mjs"), "setTimeout(tick, 5);");
    const run = (n) => spawnSync(process.execPath, [cli, "--root", root, "--ceilings", `clock-timer=${n}`, "--no-exceptions"], { encoding: "utf8" });
    assert.equal(run(0).status, 1);
    const at = run(1); assert.equal(at.status, 0); assert.doesNotMatch(at.stdout, /Lower CEILINGS/);
    const under = run(2); assert.equal(under.status, 0); assert.match(under.stdout, /Lower CEILINGS in tools\/evergreen-boundary\.mjs.*clock-timer/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("E13 the clocks a compare of Date.now never shows: an age that chooses, a deadline dressed as a count, a bound on a call", () => {
  const rules = (body) => scanText("a.ts", body).map((f) => f.rule);
  for (const age of ["if (stat.mtimeMs < cutoff) rm(path);", "if (performance.now() - t0 > 5000) give();", "const win = all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];"]) assert.deepEqual(rules(age), ["clock-age"], age);
  for (const free of ["const spent = performance.now() - t0;", "const at = files.map((f) => f.mtimeMs);", "if (a.mtimeMs === b.mtimeMs) same();"]) assert.deepEqual(rules(free), [], free);
  // The mark vouches for the timer alone: the loop that gives up still reads.
  const counted = "for (let look = 1; look <= LOOKS; look++) {\n  if (await up()) return true;\n  // clockless: P \u2014 the count decides.\n  await sleep(PACE);\n}\nreturn false;";
  assert.deepEqual(rules(counted), ["clock-count"]);
  assert.deepEqual(rules("for (let i = 0; i < n; i++) {\n  act(i);\n}\nawait sleep(PACE);"), [], "a pause past the loop's own braces");
  assert.deepEqual(rules("for (;;) {\n  if (await up()) return true;\n  await sleep(PACE);\n}"), [], "a loop only its event ends");
  for (const bound of ["spawnSync('lares', argv, { timeout: 30000 });", "run(argv, { timeout: BOUND_MS });", "await delay(5000);"]) assert.deepEqual(rules(bound), ["clock-bound"], bound);
  for (const owned of ["// clockless: H \u2014 the harness decides.\n{ type: 'command', timeout: 20 }", "click({ timeout: 10_000 }); // clockless: H \u2014 the driver decides."]) assert.deepEqual(rules(owned), ["clock-harness"], owned);
  for (const open of ["await page.waitForFunction(fn, null, { timeout: 0 });", "interface Opts { timeout: number }"]) assert.deepEqual(rules(open), [], open);
  const red = one(counted); assert.equal(red.status, 1); assert.match(red.stdout, /clock-count +packages\/example\/src\/a\.ts:1/);
});

test("E14 the hooks that run beside every mind stand in the corpus", () => {
  const r = fixture({ "packages/example/.claude-plugin/hooks/a.mjs": "if (Date.now() - held > 5000) take();" });
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /clock-decides +packages\/example\/\.claude-plugin\/hooks\/a\.mjs:1/);
});


test("clock decisions follow readings while elapsed stamps remain witnesses", () => {
  const hits = body => scanText("a.ts", body).filter(f => f.rule === "clock-compare");
  for (const body of [
    "const t = Date.now(); const copy = t; if (copy > deadline) act();",
    "function choose(now) { return entries.filter(r => r.reset > now); }",
    "const current = readers.now(); entries.sort((a, b) => current - a.time);",
    "if (Date.parse(stamp) < Date.now()) act();",
    "const now = (readers.now ?? Date.now)(); entries.filter(w => w.reset * 1000 > now);",
    "if (new Date() > deadline) act();",
    "const elapsed = Date.now() - start; if (elapsed) act();",
    "const expired = Date.now() > end; if (expired) act();",
  ]) assert.ok(hits(body).length, body);
  assert.ok(!scanText("a.ts", "log(Date.now() - start);").some(f => f.rule === "clock-decides"));
  for (const body of [
    "const start = Date.now(); log(Date.now() - start);",
    "function f() { const t = Date.now(); log(t); } function g() { const t = 'x'; if (t === 'x') act(); }",
    "const now = { status: 'ok' }; if (now.status === 'ok') act();",
  ]) assert.equal(hits(body).length, 0, body);
});

test("timer endings that choose count even beside a marked timer", () => {
  const hits = body => scanText("a.ts", body).filter(f => f.rule === "clock-gives-up");
  for (const body of [
    "// clockless: S — the timer only.\nsetTimeout(() => child.kill(), 10);",
    "if (result.timedOut) abandon();",
    "if (err.name === 'AbortError') abandon();",
  ]) assert.ok(hits(body).length, body);
  for (const body of ["log(result.timedOut);", "const label = 'AbortError';", "// clockless: P — pace.\nsetTimeout(tick, 10);"]) assert.equal(hits(body).length, 0, body);
});

test("clock comparison follows a captured injected reading", () => {
  const body = "function choose(readers) { const reading = readers.now(); const copy = reading; return items.filter(item => item.end > copy); }";
  assert.equal(scanText("a.ts", body).filter(f => f.rule === "clock-compare").length, 1);
  assert.equal(scanText("a.ts", "function record(readers) { const reading = readers.now(); log(reading); }").filter(f => f.rule === "clock-compare").length, 0);
});

test("timer outcome chooses even when the timer carries a mark", () => {
  const body = "// clockless: S — the timer bounds the call.\nsetTimeout(expire, 30);\nif (result.timedOut) abandon();";
  assert.equal(scanText("a.ts", body).filter(f => f.rule === "clock-gives-up").length, 1);
  assert.equal(scanText("a.ts", "const signal = AbortSignal.timeout(30); if (signal.aborted) abandon();").filter(f => f.rule === "clock-gives-up").length, 1);
  assert.equal(scanText("a.ts", "if (signal.aborted) abandon();").filter(f => f.rule === "clock-gives-up").length, 0);
  assert.equal(scanText("a.ts", "log(result.timedOut);").filter(f => f.rule === "clock-gives-up").length, 0);
});

test("field age follows wall time but leaves causal counters alone", () => {
  const hits = body => scanText("a.ts", body).filter(f => f.rule === "clock-field-age");
  assert.equal(hits("const stamp = Date.now(); const copy = stamp; const entry = { lastTouched: copy }; ").length, 1);
  assert.equal(hits("const current = Date.now(); entry.idleFor = current - entry.lastTouched;").length, 1);
  assert.equal(hits("function entry(now, state) { return { idleFor: now - state.lastTouched }; }").length, 0);
  assert.equal(hits("entry.lastTouched = causalCounter();").length, 0);
});
test("E17 retired-home: a file under the bag folder no floor cuts from reads; one under the canon bag does not", () => {
  const r = fixture({ "bags/lares/ha.ka.ba/lares/api/a.mem": "words\n", "tools/a.mjs": "const x = 1;" });
  assert.equal(r.status, 1); assert.match(r.stdout, /retired-home +bags\/lares\/ha.*bags\/lararium\/.*one-canon-bag/);
  const c = fixture({ "bags/lararium/ha.ka.ba/lares/api/a.mem": "words\n", "tools/a.mjs": "const x = 1;" }); assert.equal(c.status, 0, c.stdout + c.stderr);
});
test("E16 retired-name: a name the operator ruled out reads in an identifier, a string, a comment and a plugin tiddler; the names that stand do not", () => {
  for (const line of ["const ear = open();", "function parkEar() {}", "const earFilter = 1;", "// the seat's ears", "say(`goes deaf`);", "eared(door)", "ONE EAR PER WIKI"]) assert.equal(scanRetiredNames("a.mjs", line).length, 1, line);
  const lawful = "the year ends; clear the wear; hear the search; learned near the pearl; nuclearFamily; earlier, early, earned; the ewer pours, the watch wakes, lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo";
  assert.deepEqual(scanRetiredNames("a.mjs", lawful), []);
  const packed = `${"AGFzbQEAAAA+".repeat(40)}/ear+`;
  assert.deepEqual(scanRetiredNames("a.mjs", `export const WALK = "${packed}";`), [], "packed bytes name nothing");
  assert.equal(scanRetiredNames("a.mjs", `const ear = "${packed}";`).length, 1, "CONTROL: a name beside them still counts");
  for (const file of ["packages/a/src/a.ts", "packages/a/tests/a.test.ts", "packages/a/tiddlers/a.tid", "packages/a/.claude-plugin/hooks/a.mjs", "bags/a/ha.ka.ba/shrine/sprite/a.mem"]) {
    const r = fixture({ [file]: "the ear hears\n", "tools/a.mjs": "const x = 1;" });
    assert.equal(r.status, 1, file); assert.match(r.stdout, /retired-name +(?:packages|bags)\/a.*ewer, pour, watch.*the-ewer-marks-a-tideline/);
  }
  const c = fixture({ "packages/a/fixtures/a.ts": "// the ear hears\n", "tools/a.mjs": "const x = 1;" }); assert.equal(c.status, 0, c.stdout + c.stderr);
});
