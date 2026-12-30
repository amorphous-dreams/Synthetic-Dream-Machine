// THE WORKFLOW LAW. A job with no `timeout-minutes` runs under the runner's 360-minute default, so a
// hung step holds a runner for six hours and reports nothing about the code. A `playwright install`
// downloads engines and runs apt for their system libraries; with no step timeout a CDN stall there
// stays uncapped, and with no version-keyed cache before it every run pays the download again.
//
// The reader works on the workflow text by indentation (jobs at two spaces, a job's keys at four, its
// steps at six), the shape every workflow under `.github/workflows/` holds. A job that calls a reusable
// workflow (`uses:` at job level) takes no `timeout-minutes`; its called jobs carry their own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WORKFLOWS = join(import.meta.dirname, "..", ".github", "workflows");

/** Each job of one workflow text: its name, its job-level lines and its steps (each a list of lines). */
export function jobsOf(text) {
  const lines = text.split("\n");
  const jobs = [];
  let inJobs = false;
  let job = null;
  let step = null;
  for (const line of lines) {
    if (/^\S/.test(line)) {
      inJobs = /^jobs:\s*$/.test(line);
      job = null;
      step = null;
      continue;
    }
    if (!inJobs) continue;
    const jobHead = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (jobHead) {
      job = { name: jobHead[1], keys: [], steps: [] };
      jobs.push(job);
      step = null;
      continue;
    }
    if (!job) continue;
    if (/^ {4}\S/.test(line)) {
      job.keys.push(line.trim());
      step = null;
      continue;
    }
    if (/^ {6}- /.test(line)) {
      step = [line.slice(8)];
      job.steps.push(step);
      continue;
    }
    if (step && /^ {8}\S/.test(line)) step.push(line.trim());
    else if (step && /^ {10,}\S/.test(line)) step.push(line.trim());
  }
  return jobs;
}

/** The breaches of the law in one workflow text, each named by its job. */
export function breaches(file, text) {
  const out = [];
  for (const job of jobsOf(text)) {
    const reusable = job.keys.some((k) => k.startsWith("uses:"));
    if (!reusable && !job.keys.some((k) => k.startsWith("timeout-minutes:"))) {
      out.push(`${file}: job ${job.name} carries no timeout-minutes`);
    }
    let cached = false;
    for (const step of job.steps) {
      const body = step.join("\n");
      // The key must name the Playwright version, a step output or a literal release, so a bump re-downloads.
      if (/actions\/cache@/.test(body) && /key:\s*playwright-[^\n]*(?:outputs\.version|-\d+\.\d+\.\d+)/.test(body)) cached = true;
      if (!/playwright install/.test(body)) continue;
      const name = (/^name:\s*(.*)$/m.exec(body) ?? [, "an install step"])[1];
      if (!/^timeout-minutes:/m.test(body)) out.push(`${file}: job ${job.name} step "${name}" carries no timeout-minutes`);
      if (!cached) out.push(`${file}: job ${job.name} step "${name}" runs before any version-keyed Playwright cache`);
    }
  }
  return out;
}

test("WL1 RED: every job in .github/workflows carries timeout-minutes, and every Playwright install a cache before it and its own timeout", () => {
  const found = [];
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    found.push(...breaches(file, readFileSync(join(WORKFLOWS, file), "utf8")));
  }
  assert.deepEqual(found, []);
});

test("WL2 CONTROL: a planted workflow without the caps reads every breach, and a lawful one reads none", () => {
  const planted = [
    "on: push",
    "jobs:",
    "  bare:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - name: Install Playwright",
    "        run: pnpm exec playwright install --with-deps chromium",
    "  called:",
    "    uses: ./.github/workflows/other.yml",
  ].join("\n");
  assert.deepEqual(breaches("planted.yml", planted), [
    "planted.yml: job bare carries no timeout-minutes",
    'planted.yml: job bare step "Install Playwright" carries no timeout-minutes',
    'planted.yml: job bare step "Install Playwright" runs before any version-keyed Playwright cache',
  ]);
  const lawful = [
    "jobs:",
    "  capped:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 20",
    "    steps:",
    "      - name: Cache the Playwright engines",
    "        uses: actions/cache@0000000000000000000000000000000000000000 # v0",
    "        with:",
    "          path: ~/.cache/ms-playwright",
    "          key: playwright-${{ runner.os }}-1.0.0-chromium",
    "      - name: Install Playwright",
    "        timeout-minutes: 10",
    "        run: pnpm exec playwright install --with-deps chromium",
  ].join("\n");
  assert.deepEqual(breaches("lawful.yml", lawful), []);
  // A cache keyed with no version restores engines a Playwright bump does not run: it reads as no cache.
  const unversioned = lawful.replace("key: playwright-${{ runner.os }}-1.0.0-chromium", "key: playwright-${{ runner.os }}-chromium");
  assert.deepEqual(breaches("unversioned.yml", unversioned), ['unversioned.yml: job capped step "Install Playwright" runs before any version-keyed Playwright cache']);
  const fromStep = lawful.replace("key: playwright-${{ runner.os }}-1.0.0-chromium", "key: playwright-${{ runner.os }}-${{ steps.pw-version.outputs.version }}-chromium");
  assert.deepEqual(breaches("from-step.yml", fromStep), []);
});

// THE NEEDS LAW. Actions hands a job the `needs` context of its DIRECT dependencies alone: a job that reads
// `needs.<id>.outputs` (or `.result`) off a job its own `needs:` does not name reads null, quietly, and a guard built on it
// reads the wrong way on every run. Each reference must name a job the reading job lists.

/** The breaches of the needs law in one workflow text, comments dropped: each `needs.<id>` a job reads but does not list. */
export function needsBreaches(file, text) {
  const out = [];
  const lines = text.split("\n").map((l) => l.replace(/^\s*#.*$/, "").replace(/\s+#\s.*$/, ""));
  const at = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  if (at === -1) return out;
  let job = null;
  const close = () => {
    if (!job) return;
    for (const id of job.reads) if (!job.needs.includes(id)) out.push(`${file}: job ${job.name} reads needs.${id} but does not list ${id} in its needs`);
  };
  for (const line of lines.slice(at + 1)) {
    if (/^\S/.test(line)) break;
    const head = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (head) { close(); job = { name: head[1], needs: [], reads: new Set() }; continue; }
    if (!job) continue;
    const needs = /^ {4}needs:\s*(.+?)\s*$/.exec(line);
    if (needs) job.needs = needs[1].replace(/^\[|\]$/g, "").split(",").map((s) => s.trim()).filter(Boolean);
    for (const m of line.matchAll(/\bneeds\.([A-Za-z0-9_-]+)\./g)) job.reads.add(m[1]);
  }
  close();
  return out;
}

test("WL6 RED: every job that reads needs.<id> lists <id> in its own needs, in every workflow", () => {
  const found = [];
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort()) found.push(...needsBreaches(file, readFileSync(join(WORKFLOWS, file), "utf8")));
  assert.deepEqual(found, []);
});

test("WL6b CONTROL: a planted read of an unlisted job's outputs breaches; a listed one, a block and a comment read clean", () => {
  const planted = [
    "jobs:",
    "  s:",
    "    runs-on: ubuntu-latest",
    "  a:",
    "    needs: [s]",
    "    if: ${{ needs.s.outputs.canon != 'true' }}",
    "  b:",
    "    if: ${{ needs.s.outputs.canon != 'true' }}",
    "    # needs.q.result in a comment never counts",
    "  c:",
    "    needs: s",
    "    with:",
    "      flag: ${{ needs.s.outputs.canon == 'true' }}",
  ].join("\n");
  assert.deepEqual(needsBreaches("planted.yml", planted), ["planted.yml: job b reads needs.s but does not list s in its needs"]);
});

test("WL7 RED: the canon doorstep reads ci.yml's scope job in every job a canon-only push skips, and in the e2e doorstep input", () => {
  const text = readFileSync(join(WORKFLOWS, "ci.yml"), "utf8");
  const jobs = new Map(jobsOf(text).map((j) => [j.name, j]));
  assert.ok(jobs.has("scope"), "ci.yml carries no scope job");
  const scope = jobs.get("scope");
  assert.ok(scope.keys.some((k) => /^if: \$\{\{ github\.event_name != 'pull_request' \|\| github\.event\.pull_request\.head\.repo\.fork \}\}$/.test(k)), "the scope job stands on other events than the cells it feeds");
  assert.ok(!scope.keys.some((k) => k.startsWith("needs:")), "the scope job waits on another job: it must stand first");
  for (const id of ["test-cells", "test", "witness-cells", "witnesses", "e2e"]) {
    const job = jobs.get(id);
    assert.ok(job, `ci.yml lost the ${id} job`);
    const needs = job.keys.find((k) => k.startsWith("needs:")) ?? "";
    assert.match(needs, /\bscope\b/, `${id} does not list scope in its needs`);
    // The cells and gates read it in their `if:`; the e2e caller runs on every push and hands it on as its `doorstep` input.
    const head = text.indexOf(`\n  ${id}:\n`) + 1;
    const block = text.slice(head).split(/\n(?=  [a-z][\w-]*:\n)/)[0];
    const reads = id === "e2e" ? /^ {6}doorstep: (.*)$/m.exec(block)?.[1] ?? "" : job.keys.find((k) => k.startsWith("if:")) ?? "";
    assert.match(reads, /github\.event_name == 'push' && \(.*\bneeds\.scope\.outputs\.canon == 'true'.*\)\)/, `${id} reads no canon doorstep off the scope job, or reads it off another event than a push`);    // A gated push stands every heavy job aside: each reads the scope job's one `aside` answer in its own `if:` (the e2e caller's
    // `if:`, as the cells' and gates'), never a branch name of its own.
    assert.match(job.keys.find((k) => k.startsWith("if:")) ?? "", /&& needs\.scope\.outputs\.aside != 'true' \}\}$/, `${id} stands up on a gated push: it reads no aside answer off the scope job`);
  }
  assert.ok(!jobs.get("quick").keys.some((k) => /aside/.test(k)), "the quick job stands aside on a gated push: it must run, or the ask has nothing to read");
  assert.match(scope.keys.join("\n") + text.slice(text.indexOf("\n  scope:\n"), text.indexOf("\n  quick:\n")), /^ {6}aside: \$\{\{ github\.event_name == 'push' && \(github\.ref == 'refs\/heads\/develop' \|\| startsWith\(github\.ref, 'refs\/heads\/gate-proof\/'\)\) \}\}$/m, "the scope job's aside output reads something besides the event and the gated ref");
  // The quick job stands beside the scope read, never behind it: the doorstep's one heavy job does not wait on a diff.
  assert.ok(!(jobs.get("quick").keys.find((k) => k.startsWith("needs:")) ?? "").includes("scope"), "the quick job waits on the scope read");
});

// THE BROWSER LIBRARIES COME IN THE IMAGE. `playwright install-deps` is an apt step; on a hosted runner it timed out at its five
// minutes in the browser cells at least six times in one day. The pinned official image carries the libraries and the engines,
// so no workflow runs the install, a browser step enters the image through tools/pw-container.sh, and EVERY image-bearing field in every workflow EQUALS the one pin the capability probe holds,
// at the version the repo's `playwright` package resolves to. The check reads fields, never a lucky string shape: an unpinned tag,
// a changed digest or a second image has no shape to match and still fails.
const PIN = /mcr\.microsoft\.com\/playwright:v([0-9.]+)-noble@sha256:[0-9a-f]{64}/;
// The values a field may carry instead of the literal: each one names a field this same law reads (the workflow `env`, or a
// shell variable the step set from it).
const BY_REFERENCE = /^(\$\{?(PW_IMAGE|WELD_PW_IMAGE)\}?|"\$\{?(PW_IMAGE|WELD_PW_IMAGE|image)\}?"|\$\(tools\/pw-container\.sh --pin\)|"\$\(tools\/pw-container\.sh --pin\)")$/;
const unquote = (v) => v.trim().replace(/^(["'])(.*)\1$/, "$2");

/** Every image-bearing field of one workflow text, comments dropped: `{ line, field, value }`. */
export function imageFields(text) {
  const fields = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/(^|\s)#.*$/, "");
    if (line.trim() === "") return;
    const add = (field, value) => fields.push({ line: i + 1, field, value: unquote(value) });
    for (const m of line.matchAll(/\bimage:\s*("[^"]*"|'[^']*'|[^\s,}]+)/g)) add("image", m[1]);
    const scalar = /^\s*container:\s*(?!\{)(\S.*)$/.exec(line);
    if (scalar) add("container", scalar[1]);
    for (const m of line.matchAll(/\b(PW_IMAGE|WELD_PW_IMAGE)[:=]\s*("[^"]*"|\$\{\{[^}]*\}\}|"\$\([^)]*\)"|[^\s"']+)/g)) add(m[1], m[2]);
    for (const m of line.matchAll(/\bdocker\s+(?:run|pull|create)\b[^\n]*/g)) {
      const named = [...m[0].matchAll(/mcr\.microsoft\.com\/\S+|"\$\{?\w*IMAGE\w*\}?"|\$\{?\w*IMAGE\w*\}?|\$image\b/g)].map((x) => x[0]);
      if (named.length === 0) add("docker", m[0]); else for (const v of named) add("docker", v);
    }
    for (const m of line.matchAll(/mcr\.microsoft\.com\/[^\s"'`,}]+/g)) {
      if (!fields.some((f) => f.line === i + 1 && f.value === m[0])) add("registry", m[0]);
    }
  });
  return fields;
}

/** The breaches of the image law in one workflow text, against the capability probe's pin. */
export function imageBreaches(file, text, pin) {
  const out = [];
  for (const f of imageFields(text)) {
    if (f.value === pin || BY_REFERENCE.test(f.value)) continue;
    out.push(`${file}:${f.line} ${f.field} names ${JSON.stringify(f.value)}, which is not the capability probe's pin`);
  }
  for (const line of text.split("\n")) {
    if (!/^\s*#/.test(line) && /playwright (install|install-deps)\b|--with-deps/.test(line)) out.push(`${file}: a Playwright install runs apt again: ${line.trim()}`);
  }
  return out;
}

const readPin = (root) => {
  const m = PIN.exec(readFileSync(join(root, "docker-compose.capability-probe.yml"), "utf8"));
  assert.ok(m, "CONTROL: the capability probe pins the image by tag and digest");
  return m;
};

test("WL3 RED: no workflow installs Playwright, and every image field of every workflow equals the capability probe's pin", () => {
  const root = join(import.meta.dirname, "..");
  const pin = readPin(root);
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(pin[1], pkg.devDependencies?.playwright ?? pkg.dependencies?.playwright, "the image tag names the release the repo's playwright package pins");
  assert.match(readFileSync(join(root, "pnpm-lock.yaml"), "utf8"), new RegExp(`playwright@${pin[1].replaceAll(".", "\\.")}`), "CONTROL: the lockfile resolves that same release");
  let literal = 0;
  const entries = [];
  const found = [];
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const text = readFileSync(join(WORKFLOWS, file), "utf8");
    found.push(...imageBreaches(file, text, pin[0]));
    literal += imageFields(text).filter((f) => f.value === pin[0]).length;
    for (const l of text.split("\n")) if (!/^\s*#/.test(l) && l.includes("pw-container.sh")) entries.push(`${file}: ${l.trim().split(" ")[0]}`);
  }
  assert.deepEqual(found, []);
  assert.equal(literal, 0, "no workflow restates the pin: the capability probe holds it alone");
  assert.deepEqual(entries, ["ci.yml: run:", "ci.yml: run:", "ci.yml: ../../tools/pw-container.sh", "ci.yml: ../../tools/pw-container.sh", "held-out.yml: run_logged", "held-out.yml: run_logged"], "CONTROL: six steps enter the image, the lit vessel suites, the web vessel host fences, the page walk, the two-tab walk, the held vessel suites and the node-and-page walks (tools/ci-cells.mjs BROWSER_LIT, BROWSER_DIM `lit`, BROWSER_HELD), each through the wrapper that holds the pin");
});

test("WL4 CONTROL: an unpinned reference, a changed digest, a second image, a docker run and an install each fail; comments never count", () => {
  const pin = "mcr.microsoft.com/playwright:v1.64.1-noble@sha256:" + "a".repeat(64);
  const lawful = ["jobs:", "  a:", "    container: { image: \"" + pin + "\", options: \"--init\" }", "    steps:", "      - run: docker run --rm \"$PW_IMAGE\" node -v"].join("\n");
  assert.deepEqual(imageBreaches("lawful.yml", lawful, pin), [], "CONTROL: the lawful workflow reads clean");
  const swap = (from, to) => lawful.replace(from, to);
  const unpinned = swap(pin, "mcr.microsoft.com/playwright:v1.64.1-noble");
  assert.equal(imageBreaches("unpinned.yml", unpinned, pin).length, 1, "an unpinned tag has no digest shape and still fails");
  assert.equal(imageBreaches("digest.yml", swap(pin, pin.replace("a".repeat(64), "b".repeat(64))), pin).length, 1, "a changed digest fails");
  assert.equal(imageBreaches("second.yml", swap("      - run:", "    services:\n      redis:\n        image: redis:7\n      - run:"), pin).length, 1, "a second image fails");
  assert.equal(imageBreaches("scalar.yml", swap("container: { image: \"" + pin + "\", options: \"--init\" }", "container: node:24"), pin).length, 1, "a scalar container fails");
  assert.equal(imageBreaches("run.yml", swap('"$PW_IMAGE"', "ubuntu:24.04 echo mcr.microsoft.com/playwright:v9"), pin).length >= 1, true, "a docker run of another image fails");
  assert.equal(imageBreaches("install.yml", swap("node -v", "pnpm exec playwright install-deps chromium"), pin).length, 1, "an install fails");
  assert.deepEqual(imageBreaches("comment.yml", lawful + "\n      # image: redis:7 and docker run ubuntu and playwright install-deps", pin), [], "a comment never counts");
});

test("WL5 RED: pw-container.sh refuses every image but the capability probe's pin, before docker runs", async () => {
  const root = join(import.meta.dirname, "..");
  const pin = readPin(root)[0];
  const run = (image) => spawnSync("bash", [join(root, "tools", "pw-container.sh"), "true"], { cwd: root, env: { PATH: process.env.PATH, PW_IMAGE: image }, encoding: "utf8" });
  const asked = spawnSync("bash", [join(root, "tools", "pw-container.sh"), "--pin"], { cwd: root, env: { PATH: process.env.PATH }, encoding: "utf8" });
  assert.equal(asked.stdout.trim(), pin, "--pin answers the capability probe's pin and runs nothing");
  for (const bad of [pin.split("@")[0], pin.replace(/[0-9a-f]$/, (c) => (c === "0" ? "1" : "0")), "ubuntu:24.04"]) {
    const r = run(bad);
    assert.equal(r.status, 2, `${bad} refuses`);
    assert.match(r.stderr, /refusing PW_IMAGE/);
  }
});

// THE GATED BRANCH LIVES IN FEW PLACES. `gate-proof/` names the branches that take the gate: the scope job's `aside` output, and
// the concurrency block's two expressions (the group and the cancel flag), which GitHub reads before any job exists and so cannot
// borrow from the scope job. Every other file reads the gate through those, so turning another branch over edits these three
// lines and nothing else (develop joined so, after a live proof on `gate-proof/takes-turns`, 2026-12-20).
const GATED_LITERAL = /gate-proof\//;
const codeOf = (text) => text.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

test("WL8 RED: the gated branch's name stands in exactly three expressions of ci.yml, and in no other workflow", () => {
  const found = {};
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const lines = codeOf(readFileSync(join(WORKFLOWS, file), "utf8")).split("\n").filter((l) => GATED_LITERAL.test(l));
    if (lines.length) found[file] = lines.map((l) => l.trim().split(":")[0]);
  }
  assert.deepEqual(found, { "ci.yml": ["group", "cancel-in-progress", "aside"] });
});

test("WL8b CONTROL: the counter reads a planted workflow's expressions, and a comment never counts", () => {
  const planted = ["# gate-proof/ in a comment", "concurrency:", "  group: a-${{ startsWith(github.ref, 'refs/heads/gate-proof/') }}", "    aside: ${{ startsWith(github.ref, 'refs/heads/gate-proof/') }}"].join("\n");
  assert.equal(codeOf(planted).split("\n").filter((l) => /gate-proof\//.test(l)).length, 2);
});

test("WL9 RED: the ask job asks only where a gated push answered code, waits on every heavy job, and the verdict reader names no branch", () => {
  const text = readFileSync(join(WORKFLOWS, "ci.yml"), "utf8");
  const ask = jobsOf(text).find((j) => j.name === "ask-full-run");
  assert.ok(ask, "ci.yml carries no ask job");
  const cond = ask.keys.find((k) => k.startsWith("if:")) ?? "";
  for (const want of ["needs.scope.outputs.aside == 'true'", "needs.scope.outputs.canon != 'true'", "needs.quick.result == 'success'", "needs.scope.result == 'success'", "!cancelled()"]) assert.ok(cond.includes(want), `the ask job's if: lacks ${want}`);
  assert.match(ask.keys.find((k) => k.startsWith("needs:")) ?? "", /^needs: \[scope, quick, test, witnesses, e2e\]$/);
  for (const tool of ["ci-verdict.mjs", "ci-graph.mjs", "talos-land.mjs"]) assert.doesNotMatch(readFileSync(join(WORKFLOWS, "..", "..", "tools", tool), "utf8"), /gate-proof/, `${tool} names the gated branch: the gate stands in ci.yml alone`);
});

/** `tools/pw-container.sh`'s own docker line, one word a line, from a docker that writes what it gets asked. */
function askedOfDocker(env, script = "pw-container.sh", args = ["true"]) {
  const root = join(import.meta.dirname, ".."), bin = mkdtempSync(join(tmpdir(), "pw-docker-"));
  try {
    writeFileSync(join(bin, "docker"), '#!/bin/sh\ncase "$1" in run) printf "%s\\n" "$@"; for w in "$@"; do case "$w" in PATH=*) h="${w#PATH=}"; "${h%%:*}/ss" -h >/dev/null && echo "ss runs";; esac; done;; esac\n', { mode: 0o755 });
    const ran = spawnSync("bash", [join(root, "tools", script), ...args], { cwd: root, env: { PATH: `${bin}:${process.env.PATH}`, HOME: process.env.HOME, ...env }, encoding: "utf8" });
    return { code: ran.status, err: ran.stderr, words: ran.stdout.split("\n") };
  } finally { rmSync(bin, { recursive: true, force: true }); }
}

test("WL10: a step that stands a house takes this machine's node and ss into the image, ahead of the image's own; CONTROL: any other step takes neither", () => {
  const house = askedOfDocker({ PW_HOUSE: "1" }), plain = askedOfDocker({});
  assert.equal(house.code, 0, house.err);
  const path = house.words.find((w) => w.startsWith("PATH="));
  assert.ok(path, "the image's PATH leads with the house's tools");
  const at = path.slice(5).split(":")[0];
  assert.ok(house.words.some((w) => w.endsWith(`:${at}/node:ro`)), "node rides in read-only");
  assert.ok(house.words.includes("ss runs"), "the ss beside it answers with its own libraries");
  assert.equal(plain.code, 0, plain.err);
  assert.ok(!plain.words.some((w) => w.startsWith("PATH=")), "CONTROL: a plain step keeps the image's own tools");
});

test("WL11: every held-out walk of a page that stands beside a house asks for the house's tools", () => {
  const cell = readFileSync(join(WORKFLOWS, "held-out.yml"), "utf8").split("\n").find((l) => l.includes("vitest.crossing.config.ts"));
  assert.match(cell ?? "", /PW_HOUSE=1/);
});

test("WL12: a forge bench walks at the paths the forge gives it, its history read-only; a folder with no bench refuses", () => {
  const house = mkdtempSync(join(tmpdir(), "bench-walk-house-"));
  try {
    const gits = "realms/forge/repos/a.git";
    mkdirSync(join(house, "forge/benches/kai/packages/lararium-web"), { recursive: true });
    mkdirSync(join(house, gits), { recursive: true });
    writeFileSync(join(house, "forge/benches/kai/.git"), `gitdir: /lar/${gits}/worktrees/kai\n`);
    const pin = spawnSync("bash", [join(import.meta.dirname, "pw-container.sh"), "--pin"], { encoding: "utf8" }).stdout.trim();
    writeFileSync(join(house, "forge/benches/kai/docker-compose.capability-probe.yml"), `image: ${pin}\n`);
    const walk = askedOfDocker({ LARES_HOUSE: house }, "bench-walk.sh", ["kai", "tests/e2e/a.e2e.test.ts"]);
    assert.equal(walk.code, 0, walk.err);
    assert.ok(walk.words.includes(`${house}/forge/benches/kai:/forge/benches/kai`), walk.words.join(" "));
    assert.ok(walk.words.includes(`${house}/${gits}:/lar/${gits}:ro`));
    assert.equal(walk.words[walk.words.indexOf("-w") + 1], "/forge/benches/kai/packages/lararium-web");
    assert.notEqual(askedOfDocker({ LARES_HOUSE: house }, "bench-walk.sh", ["nobody", "x"]).code, 0, "CONTROL: no bench, no walk");
  } finally { rmSync(house, { recursive: true, force: true }); }
});
