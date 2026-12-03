/**
 * memory-ash.test — the host tool's drill over a fixture pool (working-memory-stage#/ash, wave memory-stage-ash-restore): the
 * drill reads the ash back from its rooted revision and restores it into an isolated target; an unrooted slug refuses by name.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOOL = join(ROOT, "tools/memory-ash.mjs");
const ash = await import(join(ROOT, "packages/lararium-node/dist/src/memory-ash.js"));

function pool() {
  const dir = mkdtempSync(join(tmpdir(), "memory-ash-tool-"));
  for (const args of [["init", "-q"], ["config", "user.email", "ash@lararium.test"], ["config", "user.name", "ash drill"], ["commit", "-q", "--allow-empty", "-m", "seed"]]) {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  }
  return dir;
}

test("the drill restores the fixture's ash into an isolated target and names the revision", () => {
  const dir = pool();
  const title = "lar:///ha.ka.ba/kahua/memory/work/tool-drill";
  const pinned = ash.pinAsh(dir, ash.ashManifest("tool-drill", [{ title, fields: { title, text: "! Drill\n" } }, { title: `${title}#/open`, fields: { title: `${title}#/open`, text: "!! Open\n" } }], ["tools/memory-ash.test.mjs"]));
  assert.equal(pinned.ok, true);
  const run = spawnSync(process.execPath, [TOOL, "drill", "slug=tool-drill", `pool=${dir}`], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, new RegExp(`2 record\\(s\\) restored and verified from ${pinned.sha}`));
});

test("a slug no tag roots refuses ash-unreachable, naming its cure", () => {
  const run = spawnSync(process.execPath, [TOOL, "drill", "slug=never", `pool=${pool()}`], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /ash-unreachable/);
  assert.match(run.stderr, /cure: git -C .* tag -l/);
});

// A process-shaped wiki door: the production tool still crosses get/put/msg/delete, including engine base hashes.
const landedSha = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
const landedDay = spawnSync("git", ["show", "-s", "--format=%cs", landedSha], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
function wikiFixture() {
  const dir = mkdtempSync(join(tmpdir(), "aftermath-cli-"));
  const request = "lar:///ha.ka.ba/kahua/memory/aftermath/ferry";
  const candidate = "lar:///ha.ka.ba/kahua/memory/residue/ferry/old";
  const state = join(dir, "wiki.json");
  const bin = join(dir, "lares.mjs");
  writeFileSync(state, JSON.stringify({ records: {
    [request]: { title: request, lane: "ferry", landing: "invitation", text: "request-v1" },
    [candidate]: { title: candidate, "memory-kind": "log", text: "whole original" },
    source: { title: "source", text: "complete provenance" },
    profile: { title: "profile", text: "adopted profile" },
    invitation: { title: "invitation", landing: "event" },
    event: { title: "event", text: "landed spirit/ferry" },
    "lar:///ha.ka.ba/kahua/memory/lane-head/ferry": { title: "lar:///ha.ka.ba/kahua/memory/lane-head/ferry", about: "spirit/ferry@" + landedSha, ancestry: "in-develop" },
  }, messages: [], deletes: [], offers: [], stops: [], decision: "burn", moveOnDelete: false }));
  writeFileSync(bin, `import { readFileSync, writeFileSync } from 'node:fs';
import { recordHash } from ${JSON.stringify(join(ROOT, "packages/lararium-node/dist/src/memory-ash.js"))};
const path = process.env.TEST_WIKI;
const state = JSON.parse(readFileSync(path, 'utf8'));
const [verb, ...args] = process.argv.slice(2);
const p = Object.fromEntries(args.map(a => [a.slice(0,a.indexOf('=')),a.slice(a.indexOf('=')+1)]));
const save = () => writeFileSync(path, JSON.stringify(state));
const out = data => { save(); console.log(JSON.stringify({ ok: true, data })); };
if (verb === 'get' && p.title) {
  if (!state.records[p.title]) process.exit(3);
  if (p.json !== 'true') { console.log('lane: prose header\\n\\nthe quiet pipe answers prose unless json=true'); process.exit(0); }
  out({ tiddler: { fields: state.records[p.title], hash: recordHash(state.records[p.title]) } });
} else if (verb === 'get') {
  if (p.filter.includes('lares.aftermath')) out({ titles: [JSON.stringify({ lane: 'ferry', lanes: ['ferry'], paperwork: [], request: ${JSON.stringify(request)}, profile: 'profile', profileDigest: 'profile-v1', rows: [{ title: ${JSON.stringify(candidate)}, version: state.records[${JSON.stringify(candidate)}] ? 'wiki-shape-' + recordHash(state.records[${JSON.stringify(candidate)}]) : 'absent', digest: 'digest-v1', action: 'ash', decision: state.decision, reasons: ['test stop'], sources: [{ title: 'source', version: recordHash(state.records.source) }] }], offers: state.offers, stops: state.stops })] });
  else if (p.filter.includes('lares.burn-gate')) out({ titles: [JSON.stringify({ ok: true })] });
  else if (p.filter.includes('lares.retain')) out({ titles: [...p.filter.matchAll(/\\[\\[([^\\]]+)\\]\\]/g)].map(m => 'REVIEW '+m[1]+' · fixture') });
  else { const prefix = /prefix\\[([^\\]]*)\\]/.exec(p.filter)?.[1]; out({ titles: Object.keys(state.records).filter(t => prefix && t.startsWith(prefix)) }); }
} else if (verb === 'put') {
  const current = state.records[p.title];
  if (current && p['create'] === 'true') out({ decision: 'exists' });
  else if (p.base && (!current || recordHash(current) !== p.base)) out({ decision: 'conflict' });
  else { state.records[p.title] = { ...current, ...JSON.parse(p.fields || '{}'), title: p.title, ...(p.file === '-' ? { text: readFileSync(0, 'utf8') } : {}) }; out({ decision: 'put' }); }
} else if (verb === 'delete') {
  if (state.moveOnDelete) { state.records[p.title].text = 'concurrent edit'; out({ decision: 'conflict' }); }
  else if (recordHash(state.records[p.title]) !== p.base) out({ decision: 'conflict' });
  else { state.deletes.push(p.title); delete state.records[p.title]; out({ decision: 'removed' }); }
} else if (verb === 'msg') { if (/\\n/.test(p.note) || p.note.length > 72) process.exit(4); state.messages.push(p); out({ title: 'message-'+state.messages.length }); }
else process.exit(5);
`);
  const read = () => JSON.parse(readFileSync(state, "utf8"));
  const update = fn => { const s = read(); fn(s); writeFileSync(state, JSON.stringify(s)); };
  const run = (verb, extra = []) => spawnSync(process.execPath, [TOOL, verb, `request=${request}`, ...extra], { encoding: "utf8", env: { ...process.env, LARES_BIN: bin, TEST_WIKI: state } });
  return { run, read, update, candidate, request };
}

test("preview never writes; review preserves sourced offers and routes a stop once on normal retry", () => {
  const f = wikiFixture();
  const before = f.read();
  assert.equal(f.run("preview").status, 0);
  assert.deepEqual(f.read(), before);
  f.update(s => {
    s.offers = [{ title: f.candidate, reason: "lesson with source", lift: "Preserve provenance when folding logs", holding: "lar:///ha.ka.ba/kahua/memory/reference/practices", sources: [{ title: f.candidate, version: ash.recordHash(s.records[f.candidate]) }], status: "pending-review" }];
    s.stops = [{ title: f.request+"/stop/1", version: "sha256-stop-v1", resolver: "resolver#1", source: "source", reason: "missing evidence" }];
  });
  for (let i = 0; i < 2; i++) {
    const run = f.run("review", ["stream=ferry#1"]);
    assert.equal(run.status, 0, run.stderr);
  }
  assert.equal(f.read().messages.length, 1);
  assert.deepEqual(f.read().deletes, []);
  assert.ok(f.read().records[f.candidate]);
  const holding = f.read().records[f.request+"/offer/digest-v1"];
  assert.equal(holding.status, "pending-review");
  assert.equal(holding["memory-kind"], "holding");
  assert.equal(holding["offer-into"], "lar:///ha.ka.ba/kahua/memory/reference/practices");
  assert.match(holding.text, /Preserve provenance/);
  assert.match(holding.sources, /sha256-/);
});

test("the CLI drills and CAS-deletes once, retains evidence and repeats its rooted burn harmlessly", () => {
  const f = wikiFixture();
  const dir = pool();
  const args = ["slug=cli-burn", `pool=${dir}`];
  const run = f.run("burn", args);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(f.run("burn", args).status, 0);
  assert.deepEqual(f.read().deletes, [f.candidate]);
  const read = ash.readAsh(dir, "cli-burn");
  assert.equal(read.ok, true);
  assert.ok(read.manifest.evidence.some(r => r.title === "source" && r.fields.text === "complete provenance"));
});

test("a concurrent edit at the engine's delete CAS survives both the burn and its retry", () => {
  const f = wikiFixture();
  f.update(s => { s.moveOnDelete = true; });
  const args = ["slug=cli-conflict", `pool=${pool()}`];
  assert.equal(f.run("burn", args).status, 1);
  assert.equal(f.read().records[f.candidate].text, "concurrent edit");
  assert.equal(f.run("burn", args).status, 1);
  assert.deepEqual(f.read().deletes, []);
});


test("a changed dissent appointment routes the still-open exact stop to its new resolver", () => {
  const f = wikiFixture();
  f.update(s => { s.stops = [{ title: f.request+"/stop/1", version: "sha256-stop-v1", resolver: "resolver#1", source: "source", reason: "hold" }]; });
  assert.equal(f.run("review", ["stream=ferry#1"]).status, 0);
  f.update(s => { s.stops[0].resolver = "resolver#2"; });
  assert.equal(f.run("review", ["stream=ferry#1"]).status, 0);
  assert.deepEqual(f.read().messages.map(m => m.to), ["resolver#1", "resolver#2"]);
  assert.deepEqual(f.read().deletes, []);
});

test("the single confirmed cast previews without writes, burns once and then answers standing", () => {
  const f = wikiFixture();
  const before = f.read();
  const preview = f.run("aftermath", ["json=true"]);
  assert.equal(preview.status, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).data.mu, "_?");
  assert.deepEqual(f.read(), before);
  const args = ["yes=true", "json=true", `pool=${pool()}`];
  const first = f.run("aftermath", args);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(JSON.parse(first.stdout).data.decision, "burned");
  const again = f.run("aftermath", args);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(JSON.parse(again.stdout).data.decision, "standing");
  assert.deepEqual(f.read().deletes, [f.candidate]);
});

// A request shaped like lar:///ha.ka.ba/kahua/memory/aftermath/seat-wake carries lane, memory-kind, title and text, with no stamp.
const burnedDays = f => Object.values(f.read().records).map(r => r.burned).filter(Boolean);
const burnWith = (f, extra = []) => f.run("aftermath", ["yes=true", "json=true", `pool=${pool()}`, ...extra]);

test("a stampless request burns on the day its landing commit names, with no clock and no refusal", () => {
  const f = wikiFixture();
  f.update(s => { s.records[f.request] = { title: f.request, lane: "ferry", "memory-kind": "working", text: "request-v1" }; });
  const run = burnWith(f);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(burnedDays(f), [landedDay]);
});

test("the burn day reads created (TW5 form), else modified, then day=", () => {
  const stamped = (fields, extra) => {
    const f = wikiFixture();
    f.update(s => { Object.assign(s.records[f.request], fields); });
    const run = burnWith(f, extra);
    assert.equal(run.status, 0, run.stderr);
    return burnedDays(f);
  };
  assert.deepEqual(stamped({ created: "20261120101500123", modified: "20261121000000000" }, ["day=2026-11-22"]), ["2026-11-20"]);
  assert.deepEqual(stamped({ modified: "20261121000000000" }, ["day=2026-11-22"]), ["2026-11-21"]);
  assert.deepEqual(stamped({}, ["day=2026-11-22"]), ["2026-11-22"]);
});
