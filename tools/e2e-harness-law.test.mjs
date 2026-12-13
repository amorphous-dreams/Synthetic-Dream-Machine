// e2e-harness-law — every e2e file and every witness script can run beside any other, because none of them
// holds a resource that a second copy of itself would also reach for.
//
// THREE SHARED RESOURCES, EACH READ HERE AGAINST ITS KNOWN POSITIVE:
//
//   1. A LITERAL PORT. Two copies of one file that binds `:8299` refuse each other, and the second reads as a
//      boot fault. A port comes from the OS (`freePort()`, or a `listen(0)` in a witness). A literal below 1024
//      stays lawful: an unprivileged run can never bind it, so it names an address that never answers (the
//      `:9` discard peer) and never a seat the run holds.
//   2. A GATED DOOR WITHOUT `skip-build=true`. The root `found` and every `vessel` sub-door outside the gate's
//      stated exceptions rebuild the whole workspace when source moved since the last stamp, rewriting the `dist/`
//      every other run executes. A test or witness measures the dist that stands, and builds nothing. The gated
//      set is DERIVED from the CLI's own tables (`GATED_ROOTS`, and `SUBS` less `NEVER_STALE`), so a door added
//      later is gated here the day it lands.
//   3. A SCRATCH PROBE COLLECTED BY EVERYONE. A `zz-*` or `__probe-*` file dropped into `tests/e2e` joins every
//      other run's whole set while it exists. The e2e config excludes them; a live `vitest list` proves it.
//
//   4. A VACUOUS VECTOR. A test whose first statement is `if (lar.mode !== "staged") return;` (or any early-return
//      guard) reads GREEN in the mode it skips while asserting nothing: a silent zero across the set. A vector
//      that means something in one mode only declares it (`describe.skipIf(!stagedTarget)`), so another mode reads
//      SKIPPED; a vector that can assert in every mode asserts.
//
//   5. A BURNED ROAD. A suite that walks a road the house burned reads red for the burn, never for its own claim: the
//      `<root>/projections/` tree (d33650f86: its classes stand at the house root), the `kahua stage` verb (fe0f5bd62: the
//      wiki's own put stages), and custody seeded before a founding (eb185f0db: a host founding over a sealed tree refuses
//      FoundingResumeRefused; the founding seals its own custody at birth through the harness route).
//
// Each scanner runs first over a planted positive, so a scanner that matches nothing reads red rather than
// reading the tree as clean.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => relative(ROOT, p);

/** Every file under `dir` whose name passes `keep`, walked in a stable order. */
function walk(dir, keep) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, keep));
    else if (keep(e.name)) out.push(p);
  }
  return out;
}

/** The surfaces this law reads: the e2e set, its harness, and every witness script. */
function surfaces() {
  const ts = [...walk(join(ROOT, "tests", "e2e"), (n) => n.endsWith(".ts")), ...walk(join(ROOT, "tests", "harness"), (n) => n.endsWith(".ts"))];
  const sh = readdirSync(join(ROOT, "tools")).filter((n) => /witness.*\.sh$/.test(n)).sort().map((n) => join(ROOT, "tools", n));
  return { ts, sh };
}

// ── 1. LITERAL PORTS ────────────────────────────────────────────────────────────────────────────────────────

/** The lowest port an unprivileged run can bind. Below it, a literal names an address and never a seat. */
const FIRST_BINDABLE = 1024;
const PORT_FORMS = [
  /(?:127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1?\]):(\d+)/g,                           // an address with its port
  /(?:127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1?\]):\$\{(\d+)\}/g,                     // a template-literal address: `…:${8098}`
  // Any case, bare (`port`) or underscore-compound (`LAR_PORT` · `lar_port`) — never a bare substring match
  // (an English word like "support" or "export" carries no standalone "port" token, so it never qualifies).
  /\b(?:[A-Za-z]+_)?port(?:_[A-Za-z]+)?\b\s*[:=]\s*["'`]?(\d+)\b/gi,                  // PORT=8097 · port: 8231 · lar_port: "7000"
  /\b(?:[A-Za-z]+_)?port(?:_[A-Za-z]+)?\b\s*[:=]\s*String\(\s*(\d+)\s*\)/gi,          // PORT: String(8080)
  /--port[\s=]+["'`]?(\d+)/g,                                                         // --port 8080
  /["'`]--port["'`]\s*,\s*["'`]?(\d+)/g,                                              // "--port", "8080"
  /\.listen\(\s*(\d+)/g,                                                              // server.listen(8080)
];

/** Each literal, bindable port in `text`, with its line. A line that is a comment carries no seat. */
export function literalPorts(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    if (/^\s*(#|\/\/|\*|\/\*)/.test(line)) return;
    for (const form of PORT_FORMS) {
      for (const m of line.matchAll(form)) {
        if (Number(m[1]) >= FIRST_BINDABLE) hits.push({ line: i + 1, port: Number(m[1]), text: line.trim() });
      }
    }
  });
  return hits;
}

// ── 2. GATED VESSEL DOORS ───────────────────────────────────────────────────────────────────────────────────

/** The vessel sub-doors the CLI's freshness gate rebuilds for — read off the CLI's own two tables. */
export function gatedVesselSubs() {
  const vessel = readFileSync(join(ROOT, "packages/lares-cli/src/commands/vessel.ts"), "utf8");
  const table = /const SUBS\b[^=]*=\s*\{([\s\S]*?)\n\};/.exec(vessel)?.[1] ?? "";
  const subs = [...table.matchAll(/^\s{2}(\w+):\s*\{\s*run\b/gm)].map((m) => m[1]);
  const gate = readFileSync(join(ROOT, "packages/lares-cli/src/build-freshness.ts"), "utf8");
  const never = new Set([...(/NEVER_STALE[^=]*=\s*new Set\(\[([^\]]*)\]/.exec(gate)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
  return subs.filter((s) => !never.has(s));
}

/** The root doors the CLI's freshness gate rebuilds for (`GATED_ROOTS` in build-freshness.ts). */
export function gatedRoots() {
  const gate = readFileSync(join(ROOT, "packages/lares-cli/src/build-freshness.ts"), "utf8");
  return [...(/GATED_ROOTS[^=]*=\s*new Set\(\[([^\]]*)\]/.exec(gate)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
}

/** The array literal enclosing `at` in `text` — from its `[` to the matching `]`. */
function enclosingArray(text, at) {
  let depth = 0, start = -1;
  for (let i = at; i >= 0; i--) {
    if (text[i] === "]") depth++;
    else if (text[i] === "[") { if (depth === 0) { start = i; break; } depth--; }
  }
  if (start < 0) return text.slice(at, at + 200);
  depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "[") depth++;
    else if (text[i] === "]" && --depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

/** Local TS vars bound to one literal gated-door name: `const sub = "stand";` — so `[…, sub]` is a door too. */
function gatedTsVarBindings(text, gated) {
  const map = new Map();
  const bind = new RegExp(`\\b(?:const|let|var)\\s+(\\w+)\\s*=\\s*["'\`](${gated.join("|")})["'\`]`, "g");
  for (const m of text.matchAll(bind)) map.set(m[1], m[2]);
  return map;
}

/** Every gated vessel door a TypeScript file invokes as an argv array without `skip-build=true`. */
export function ungatedTs(text, gated, roots = gatedRoots()) {
  const hits = [];
  const push = (index, snippet) =>
    hits.push({ line: text.slice(0, index).split("\n").length, text: snippet.replace(/\s+/g, " ").slice(0, 160) });

  // a root door as an argv element: ["found", …] · [CLI, "found", …]
  if (roots.length) {
    const rootDoor = new RegExp(`(?:\\[|,)\\s*["'\`](${roots.join("|")})["'\`]\\s*[,\\]]`, "g");
    for (const m of text.matchAll(rootDoor)) {
      const argv = enclosingArray(text, m.index + 1);
      if (!/["'`]skip-build=true["'`]/.test(argv)) push(m.index, argv);
    }
  }

  // a literal second element: ["vessel", "stand"]
  const door = new RegExp(`["'\`]vessel["'\`]\\s*,\\s*["'\`](${gated.join("|")})["'\`]`, "g");
  for (const m of text.matchAll(door)) {
    const argv = enclosingArray(text, m.index);
    if (!/["'`]skip-build=true["'`]/.test(argv)) push(m.index, argv);
  }

  // a var bound to a literal gated name, substituted for the literal: `const sub = "stand"; […, sub]`
  const bindings = gatedTsVarBindings(text, gated);
  if (bindings.size) {
    const varDoor = /["'`]vessel["'`]\s*,\s*(\w+)\b/g;
    for (const m of text.matchAll(varDoor)) {
      if (!bindings.has(m[1])) continue;
      const argv = enclosingArray(text, m.index);
      if (!/["'`]skip-build=true["'`]/.test(argv)) push(m.index, argv);
    }
  }

  // a one-string argv split apart at runtime: `"vessel stand".split(" ")`
  const splitDoor = new RegExp(`["'\`]vessel\\s+(${gated.join("|")})["'\`]\\s*\\.split\\(`, "g");
  for (const m of text.matchAll(splitDoor)) {
    const lineStart = text.lastIndexOf("\n", m.index) + 1;
    const lineEndAt = text.indexOf("\n", m.index);
    const line = text.slice(lineStart, lineEndAt < 0 ? text.length : lineEndAt);
    if (!/skip-build=true/.test(line)) push(m.index, line);
  }

  return hits;
}

/** Shell vars bound to one literal gated-door name: `SUB=stand` or `export SUB="stand"`. */
function gatedShVarBindings(text, gated) {
  const map = new Map();
  const bind = new RegExp(`^\\s*(?:export\\s+)?(\\w+)=["']?(${gated.join("|")})["']?\\s*$`, "gm");
  for (const m of text.matchAll(bind)) map.set(m[1], m[2]);
  return map;
}

/** The raw line up to (but not including) a `#` that stands outside any quote — a trailing comment
 *  carries no bytes a shell ever runs, so a `skip-build=true` written only there satisfies nothing. */
function stripTrailingComment(line) {
  let inSingle = false, inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" && !inDouble) inSingle = !inSingle;
    else if (c === '"' && !inSingle && line[i - 1] !== "\\") inDouble = !inDouble;
    else if (c === "#" && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

/** Every gated vessel door a shell line runs without `skip-build=true`. Comments and quoted prose carry no
 *  door; a `-c "…"` / `eval "…"` command string, and a `$VAR` substituted for a bound literal, both do. */
export function ungatedSh(text, gated, roots = gatedRoots()) {
  const hits = [];
  // A vessel sub-door, or a root door after the CLI's own name (`lares`, `lares.mjs`, `lares.js`), a witness's CLI
  // wrapper (`as_a`), a quoted span blanked to `""` (`run_b "…"`, `node "$REPO/bin/lares.mjs"`) or the offline service.
  const vesselDoor = new RegExp(`\\bvessel\\s+(${gated.join("|")})\\b`);
  const rootDoor = roots.length ? new RegExp(`(?:\\blares(?:\\.mjs|\\.js)?|\\bas_[ab]|""|''|\\boffline)\\s+(${roots.join("|")})\\b`) : null;
  const door = { test: (s) => vesselDoor.test(s) || (rootDoor !== null && rootDoor.test(s)) };
  const varNames = [...gatedShVarBindings(text, gated).keys()];
  const varDoor = varNames.length ? new RegExp(`\\bvessel\\s+["']?\\$\\{?(${varNames.join("|")})\\}?["']?`) : null;

  text.split("\n").forEach((line, i) => {
    if (/^\s*#/.test(line)) return;
    const rawNoComment = stripTrailingComment(line);

    // a `-c "…"` / `eval "…"` command string really runs — scan its own contents like a shell line.
    const quotedCmds = [...rawNoComment.matchAll(/(?:-c|eval)\s+"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);

    // blank quoted PROSE spans — a door named in an echoed sentence carries no seat.
    const bare = rawNoComment.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'[^']*'/g, "''");

    const matched =
      (door.test(bare) && !/\bskip-build=true\b/.test(bare)) ||
      (varDoor !== null && varDoor.test(rawNoComment) && !/\bskip-build=true\b/.test(rawNoComment)) ||
      quotedCmds.some((c) => door.test(c) && !/\bskip-build=true\b/.test(c));
    if (matched) hits.push({ line: i + 1, text: line.trim() });
  });
  return hits;
}

// ── THE KNOWN POSITIVES ─────────────────────────────────────────────────────────────────────────────────────

test("CONTROL: the port scanner reads each planted literal port, and lets an unbindable one stand", () => {
  const planted = [
    `env: { LAR_PORT: "8299" },`,
    `const PORT = 8231;`,
    `as_a() { ( export LAR_ROOT="$A_ROOT" LAR_PORT=8097; node x ); }`,
    `fetch("http://127.0.0.1:8098/x")`,
    `spawn(node, [main, "--port", "8080"])`,
    `srv.listen(4000)`,
  ].join("\n");
  assert.deepEqual(literalPorts(planted).map((h) => h.port), [8299, 8231, 8097, 8098, 8080, 4000]);
  assert.deepEqual(literalPorts(`LAR_PEERS: \`http://127.0.0.1:9/never-stands\`\nsrv.listen(0, "127.0.0.1")\nLAR_PORT: String(port)`), []);
  assert.deepEqual(literalPorts(`// a comment naming :8299 holds no seat`), []);
});

test("CONTROL: the port scanner also reads the lowercase, compound, templated and String()-wrapped forms", () => {
  const planted = [
    `openStaged({ port: 8299 })`,                        // the harness's own API — a lowercase object key
    `const port = 8231;`,                                 // a lowercase local, no LAR_ prefix
    `port: String(8080)`,                                 // a String()-wrapped literal
    "fetch(`http://127.0.0.1:${8098}/x`)",                // a template-literal address
    `srv.listen({ port: 9090 })`,                          // an object form to .listen
    `env: { lar_port: "7000" }`,                           // a lowercase, underscore-compound env key
  ].join("\n");
  assert.deepEqual(literalPorts(planted).map((h) => h.port), [8299, 8231, 8080, 8098, 9090, 7000]);
  // CONTROL: an English word that merely contains the substring "port" names no seat.
  assert.deepEqual(literalPorts(`support: 8080\nexport const transport = 8080;`), []);
});

test("CONTROL: the gated set is derived from the CLI's own tables, and names the founding and booting doors", () => {
  const gated = gatedVesselSubs();
  assert.deepEqual(gatedRoots(), ["found"]);
  for (const door of ["stand", "floor"]) assert.ok(gated.includes(door), `${door} missing from ${gated}`);
  for (const free of ["read", "stop"]) assert.ok(!gated.includes(free), `${free} is the gate's own exception`);
});

test("CONTROL: the door scanners read each planted bare door, and pass a gated one", () => {
  const gated = gatedVesselSubs();
  const ts = [
    `lares(["found"]);`,                                                     // 1
    `await cliB(["found", "genesis=/g"]);`,                                  // 2
    `spawn(process.execPath, [CLI, "vessel", "stand",\n  "json=true"])`,        // 3-4
    `cli(["found", "root=/r", "skip-build=true"]);`,                         // 5
    `lares(["vessel", "stop"]);`,                                            // 6
    `const sub = "stand";`,                                                  // 7
    `cli(["vessel", sub]);`,                                                 // 8 — a var standing in for the literal
    `"vessel stand".split(" ").forEach((x) => x);`,                         // 9 — a one-string argv split apart
  ].join("\n");
  assert.deepEqual(ungatedTs(ts, gated).map((h) => h.line), [1, 2, 3, 8, 9]);
  const sh = [
    `run_a "A founds"   vessel stand init=true`,                  // 1
    `if ! LAR_ROOT="$TB" node "$REPO/bin/lares.mjs" found >"$TB/init.log" 2>&1; then`, // 2
    `run_b "B founds"   vessel stand init=true skip-build=true`,     // 3
    `# lares found resolves the true-name`,                       // 4
    `say "① vessel stand — the Nexus founds"`,                    // 5
    `as_a vessel stop`,                                           // 6
    `bash -c "lares found"`,                                      // 7 — a door inside a quoted bash -c
    `eval "vessel stand init=true"`,                              // 8 — a door inside a quoted eval
    `SUB=stand`,                                                   // 9 — a binding, not itself a door
    `vessel "$SUB"`,                                               // 10 — the bound var standing in for the literal
    `lares found # skip-build=true`,                                 // 11 — a skip-build=true a comment alone carries
  ].join("\n");
  assert.deepEqual(ungatedSh(sh, gated).map((h) => h.line), [1, 2, 7, 8, 10, 11]);
});

// ── THE LAW, OVER THE TREE ──────────────────────────────────────────────────────────────────────────────────

test("no e2e file, harness module or witness script binds a literal port", () => {
  const { ts, sh } = surfaces();
  assert.ok(ts.length > 20 && sh.length > 20, `the walk found ${ts.length} ts and ${sh.length} sh files — a silent zero`);
  const found = [...ts, ...sh].flatMap((f) => literalPorts(readFileSync(f, "utf8")).map((h) => `${rel(f)}:${h.line} :${h.port}  ${h.text}`));
  assert.deepEqual(found, [], `a literal port refuses a second copy of its own run — ask the OS (freePort / listen(0)):\n${found.join("\n")}`);
});

test("no e2e file, harness module or witness script opens a gated door without skip-build=true", () => {
  const gated = gatedVesselSubs();
  const { ts, sh } = surfaces();
  const found = [
    ...ts.flatMap((f) => ungatedTs(readFileSync(f, "utf8"), gated).map((h) => `${rel(f)}:${h.line}  ${h.text}`)),
    ...sh.flatMap((f) => ungatedSh(readFileSync(f, "utf8"), gated).map((h) => `${rel(f)}:${h.line}  ${h.text}`)),
  ];
  assert.deepEqual(found, [], `a gated door rebuilds the shared dist mid-run — pass skip-build=true:\n${found.join("\n")}`);
});

// ── 3. SCRATCH PROBES ───────────────────────────────────────────────────────────────────────────────────────

test("the e2e config never collects a zz-* or __probe-* scratch file, and still collects an ordinary one", () => {
  // A scratch base outside the config's own `e2e/**` include, so no concurrent run of the real set meets it.
  const base = join(ROOT, "tests", `.scratch-harness-law-${process.pid}`);
  const body = `import { test } from "vitest";\ntest("probe", () => {});\n`;
  try {
    mkdirSync(join(base, "e2e"), { recursive: true });
    for (const name of ["kept-probe.test.ts", "zz-probe.test.ts", "__probe-x.test.ts"]) writeFileSync(join(base, "e2e", name), body);
    const r = spawnSync(join(ROOT, "tests", "node_modules", ".bin", "vitest"), ["list", "--dir", base, "--filesOnly"], {
      cwd: join(ROOT, "tests"), encoding: "utf8", timeout: 60_000, env: { ...process.env, LAR_E2E_RUN_DIR: join(base, "run") },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /kept-probe\.test\.ts/, `the ordinary file was not collected — the list measures nothing:\n${r.stdout}`);
    assert.doesNotMatch(r.stdout, /zz-probe|__probe-x/, `a scratch probe joins every run's whole set:\n${r.stdout}`);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

// ── 4. VACUOUS VECTORS ──────────────────────────────────────────────────────────────────────────────────────

/** `text` with its leading whitespace and comments dropped — what the first statement of a body begins with. */
function afterLeadingTrivia(text) {
  let rest = text;
  for (;;) {
    const next = rest.replace(/^\s+/, "").replace(/^\/\/[^\n]*/, "").replace(/^\/\*[\s\S]*?\*\//, "");
    if (next === rest) return rest;
    rest = next;
  }
}

/**
 * Each test (`test(` / `it(` and their modifiers) whose body opens on an early-return guard, with its line. The body
 * is the first `=> {` or `function (...) {` after the call opens, found before the next test or describe opens.
 */
export function vacuousVectors(text) {
  const hits = [];
  for (const m of text.matchAll(/(?<![\w.])(?:test|it)(?:\.\w+(?:\([^)]*\))?)*\(/g)) {
    const after = text.slice(m.index + m[0].length);
    const next = after.search(/\n\s*(?:test|it|describe)(?:\.\w+)*\(/);
    const window = next < 0 ? after : after.slice(0, next);
    const body = /(?:=>|function\s*\w*\s*\([^)]*\))\s*\{/.exec(window);
    if (!body) continue;
    const first = afterLeadingTrivia(window.slice(body.index + body[0].length));
    if (/^if\s*\([^\n]*\)\s*(?:\{\s*)?return\b/.test(first)) {
      const at = text.slice(0, m.index).split("\n").length;
      hits.push({ line: at, text: first.split("\n")[0].trim() });
    }
  }
  return hits;
}

test("CONTROL: the vacuous-vector scanner reads each planted early-return guard, and lets an honest vector stand", () => {
  const planted = [
    'test("a", async () => {\n  if (lar.mode !== "staged") return;\n  expect(1).toBe(1);\n});',
    'it("b", () => {\n  // staged only\n  if (lar.mode !== "staged") { return; }\n});',
    'test("c", async function () {\n  /* why */\n  if (!ready) return;   // skip\n});',
    'test.concurrent("d", async () => {\n\n  if (process.env.LAR_TARGET === "live") return;\n});',
  ];
  for (const src of planted) assert.equal(vacuousVectors(src).length, 1, `the scanner missed:\n${src}`);
  const honest = [
    'describe.skipIf(!stagedTarget)("x", () => {\n  test("a", async () => {\n    expect(1).toBe(1);\n  });\n});',
    'test("b", () => {\n  const x = 1;\n  if (x) return;\n});',
    'beforeAll(async () => {\n  if (!stagedTarget) return;\n});\ntest("c", () => { expect(1).toBe(1); });',
  ];
  for (const src of honest) assert.deepEqual(vacuousVectors(src), [], `the scanner flagged an honest vector:\n${src}`);
  const two = 'test("a", () => {\n  if (x) return;\n});\n\ntest("b", () => {\n  expect(1).toBe(1);\n});\n';
  assert.equal(vacuousVectors(two).length, 1, "a guard in one test must not leak into its neighbour");
});

test("no e2e vector opens on an early-return guard — a mode a vector cannot run in reads SKIPPED, never green", () => {
  const { ts } = surfaces();
  assert.ok(ts.length > 20, `the walk found ${ts.length} ts files — a silent zero`);
  const found = ts.flatMap((f) => vacuousVectors(readFileSync(f, "utf8")).map((h) => `${rel(f)}:${h.line}  ${h.text}`));
  assert.deepEqual(found, [], `a vector that returns before asserting reads green having proven nothing — declare it with describe.skipIf, or assert:\n${found.join("\n")}`);
});

// ── 5. BURNED ROADS ─────────────────────────────────────────────────────────────────────────────────────────

/** The roads the house burned, each with the cure its refusal names. `test-door.ts` defines the seed for in-process reads. */
const BURNED_ROADS = [
  { name: "projections/", form: /["'`]projections["'`/]/, cure: "the plaintext classes stand at the house root: <root>/bags, wikis, faces, realms" },
  { name: "kahua stage", form: /["'`]kahua["'`]\s*,\s*["'`]stage["'`]/, cure: "stage through `put recipe=default bag=daemon-<F> because=canon-copy-up`" },
  { name: "custody seeded", form: /(?<![\w.])seedTestCustody\(/, cure: "markTestScratch: the founding seals its own custody at birth" },
];

/** Each burned road `text` walks, with its line. */
export function burnedRoads(text) {
  const hits = [];
  text.split("\n").forEach((line, i) => {
    for (const road of BURNED_ROADS) if (road.form.test(line)) hits.push({ line: i + 1, road: road.name, cure: road.cure });
  });
  return hits;
}

test("CONTROL: the burned-road scanner reads each planted road, and lets the house-root classes stand", () => {
  const planted = [
    'const dir = join(lar.root, "projections/bags/lares");',
    'walk(join(root, "projections", "wikis"));',
    'await hearth.cli(["kahua", "stage", title, `text=${body}`]);',
    '    seedTestCustody(root, "ignore");',
  ];
  for (const src of planted) assert.equal(burnedRoads(src).length, 1, `the scanner missed:\n${src}`);
  const honest = [
    'const dir = join(lar.root, "bags/lares");',
    'const projections = walk.root;',
    'await hearth.cli(["kahua", "lift", title, "taint=none"]);',
    'markTestScratch(root, "ignore");',
    '// the face\'s private projections carry its name',
  ];
  for (const src of honest) assert.deepEqual(burnedRoads(src), [], `the scanner flagged an honest line:\n${src}`);
});

/** A suite another bench holds the cure for, by name: face-lit-stays-bootable rides faces-builder-3's merge (F5). The merge drops it. */
const HELD_SUITES = new Set([join("tests", "e2e", "face-lit-stays-bootable.test.ts")]);

test("no e2e file or harness module walks a burned road", () => {
  const { ts } = surfaces();
  assert.ok(ts.length > 20, `the walk found ${ts.length} ts files — a silent zero`);
  const found = ts.filter((f) => !f.endsWith(join("harness", "test-door.ts")) && !HELD_SUITES.has(rel(f)))
    .flatMap((f) => burnedRoads(readFileSync(f, "utf8")).map((h) => `${rel(f)}:${h.line}  ${h.road} — ${h.cure}`));
  assert.deepEqual(found, [], `a suite walks a road the house burned:\n${found.join("\n")}`);
});
