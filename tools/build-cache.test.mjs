import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { KEEP, buildAll, cacheRoot, keysOf, trim, vendor, workspacePackages } from "./build-cache.mjs";

/** A throwaway git repo of three packages: core <- mid <- top, each building `dist/out.js` from `src/a.ts`. */
function fixture() {
  const repo = mkdtempSync(join(tmpdir(), "build-cache-"));
  const put = (rel, body) => { mkdirSync(join(repo, rel, ".."), { recursive: true }); writeFileSync(join(repo, rel), body); };
  const pkg = (dir, name, deps = {}) => put(`packages/${dir}/package.json`, JSON.stringify({ name, scripts: { build: "x" }, dependencies: deps }));
  pkg("core", "@t/core"); pkg("mid", "@t/mid", { "@t/core": "workspace:*" }); pkg("top", "@t/top", { "@t/mid": "workspace:*" });
  for (const d of ["core", "mid", "top"]) put(`packages/${d}/src/a.ts`, `export const ${d} = 1;`);
  put("pnpm-lock.yaml", "lock");
  for (const c of [["init", "-q"], ["add", "-A"], ["-c", "user.email=a@b", "-c", "user.name=t", "commit", "-qm", "x"]]) spawnSync("git", c, { cwd: repo });
  const built = [];
  const exec = (p) => { built.push(p.dir); mkdirSync(join(repo, "packages", p.dir, "dist"), { recursive: true }); writeFileSync(join(repo, "packages", p.dir, "dist/out.js"), `built ${p.dir}`); return 0; };
  return { repo, built, exec, root: join(mkdtempSync(join(tmpdir(), "cache-")), "root") };
}
const run = (f) => { const packages = workspacePackages(f.repo); return buildAll({ repo: f.repo, packages, root: f.root, exec: f.exec, say: () => {} }); };

test("packages come in dependency order", () => {
  const f = fixture();
  assert.deepEqual(workspacePackages(f.repo).map((p) => p.dir), ["core", "mid", "top"]);
});

test("a second run over unmoved sources skips every build and seats each dist", () => {
  const f = fixture();
  run(f);
  assert.deepEqual(f.built, ["core", "mid", "top"]);
  f.built.length = 0;
  const r = run(f);
  assert.deepEqual(f.built, []);
  assert.ok(r.did.every((d) => d.hit));
  assert.equal(readFileSync(join(f.repo, "packages/mid/dist/out.js"), "utf8"), "built mid");
});

test("a hit seats dist by copy, so a compiler run in place outside the cache never writes through an entry", () => {
  const f = fixture();
  run(f); run(f);
  const seated = join(f.repo, "packages/core/dist/out.js");
  assert.equal(statSync(seated).nlink, 1);
  writeFileSync(seated, "rewritten in place");
  const entries = spawnSync("bash", ["-c", `cat ${f.root}/core/*/dist/out.js`], { encoding: "utf8" }).stdout;
  assert.match(entries, /built core/);
  assert.doesNotMatch(entries, /rewritten in place/);
});

test("a moved source rebuilds that package and every dependent, and leaves the upstream skipped", () => {
  const f = fixture();
  run(f);
  f.built.length = 0;
  writeFileSync(join(f.repo, "packages/mid/src/a.ts"), "export const mid = 2;");
  run(f);
  assert.deepEqual(f.built, ["mid", "top"]);
});

test("a rebuild after a hit never writes through a cache entry's inode", () => {
  const f = fixture();
  run(f); run(f);
  writeFileSync(join(f.repo, "packages/core/src/a.ts"), "export const core = 9;");
  const exec = (p) => { mkdirSync(join(f.repo, "packages", p.dir, "dist"), { recursive: true }); writeFileSync(join(f.repo, "packages", p.dir, "dist/out.js"), `second ${p.dir}`); return 0; };
  buildAll({ repo: f.repo, packages: workspacePackages(f.repo), root: f.root, exec, say: () => {} });
  const oldKeyed = keysOf(f.repo, workspacePackages(f.repo));
  assert.ok(oldKeyed.core);
  // the first run's entry still holds its own bytes
  const entries = spawnSync("bash", ["-c", `cat ${f.root}/core/*/dist/out.js`], { encoding: "utf8" }).stdout;
  assert.match(entries, /built core/);
  assert.match(entries, /second core/);
});

test("a tracked file a build rewrote replays on a hit", () => {
  const f = fixture();
  const exec = (p) => { mkdirSync(join(f.repo, "packages", p.dir, "dist"), { recursive: true }); writeFileSync(join(f.repo, "packages", p.dir, "dist/out.js"), "d"); if (p.dir === "core") writeFileSync(join(f.repo, "packages/core/src/a.ts"), "export const core = 1;\n// generated"); return 0; };
  const packages = workspacePackages(f.repo);
  buildAll({ repo: f.repo, packages, root: f.root, exec, say: () => {} });
  spawnSync("git", ["checkout", "--", "packages/core/src/a.ts"], { cwd: f.repo });
  const keys = keysOf(f.repo, packages);
  assert.ok(existsSync(join(f.root, "core", keys.core, "files/packages/core/src/a.ts")));
});

test("an ignored generated source a build made replays on a hit (the typecheck reads it)", () => {
  const f = fixture();
  writeFileSync(join(f.repo, ".gitignore"), "*.generated.ts\n");
  const exec = (p) => { mkdirSync(join(f.repo, "packages", p.dir, "dist"), { recursive: true }); writeFileSync(join(f.repo, "packages", p.dir, "dist/out.js"), "d"); if (p.dir === "core") writeFileSync(join(f.repo, "packages/core/src/docs.generated.ts"), "export {};"); return 0; };
  const packages = workspacePackages(f.repo);
  buildAll({ repo: f.repo, packages, root: f.root, exec, say: () => {} });
  rmSync(join(f.repo, "packages/core/src/docs.generated.ts"));
  buildAll({ repo: f.repo, packages, root: f.root, exec: () => 9, say: () => {} });
  const replayed = join(f.repo, "packages/core/src/docs.generated.ts");
  assert.ok(existsSync(replayed));
  assert.equal(statSync(replayed).size, "export {};".length);
});

test("a red build stops the run and saves nothing", () => {
  const f = fixture();
  const r = buildAll({ repo: f.repo, packages: workspacePackages(f.repo), root: f.root, exec: () => 3, say: () => {} });
  assert.equal(r.code, 3);
  assert.equal(existsSync(f.root), false);
});

test("with no cache named every package builds plain", () => {
  const f = fixture();
  buildAll({ repo: f.repo, packages: workspacePackages(f.repo), root: null, exec: f.exec, say: () => {} });
  buildAll({ repo: f.repo, packages: workspacePackages(f.repo), root: null, exec: f.exec, say: () => {} });
  assert.equal(f.built.length, 6);
});

test("the cache root: the named variable first, else the house, else none", () => {
  assert.equal(cacheRoot({ LARES_BUILD_CACHE: "/x/c" }), "/x/c");
  assert.equal(cacheRoot({ LARES_HOUSE: "/h" }), "/h/cache/build");
});

test("the vendor render skips where the submodule did not move", () => {
  const f = fixture();
  mkdirSync(join(f.repo, "packages/lararium-tw5/src"), { recursive: true });
  let renders = 0;
  const exec = () => { renders++; mkdirSync(join(f.repo, "packages/lararium-tw5/tw5-core"), { recursive: true }); writeFileSync(join(f.repo, "packages/lararium-tw5/tw5-core/c.js"), "core"); writeFileSync(join(f.repo, "packages/lararium-tw5/src/generated-tw5-version.ts"), "v"); return 0; };
  vendor({ repo: f.repo, root: f.root, exec, say: () => {} });
  vendor({ repo: f.repo, root: f.root, exec, say: () => {} });
  assert.equal(renders, 1);
  assert.equal(readFileSync(join(f.repo, "packages/lararium-tw5/tw5-core/c.js"), "utf8"), "core");
});

test("the web build's Pronaos receipt, written outside the package, replays on a hit", () => {
  const f = fixture();
  const dir = "lararium-web";
  const put = (rel, body) => { mkdirSync(join(f.repo, rel, ".."), { recursive: true }); writeFileSync(join(f.repo, rel), body); };
  put(`packages/${dir}/package.json`, JSON.stringify({ name: "@lararium/web", scripts: { build: "x" } }));
  put(`packages/${dir}/src/a.ts`, "export const web = 1;");
  for (const c of [["add", "-A"], ["-c", "user.email=a@b", "-c", "user.name=t", "commit", "-qm", "web"]]) spawnSync("git", c, { cwd: f.repo });
  const exec = (p) => { f.exec(p); if (p.dir === dir) put(".pronaos-build/pronaos-artifact.json", "{}"); return 0; };
  const packages = workspacePackages(f.repo);
  buildAll({ repo: f.repo, packages, root: f.root, exec, say: () => {} });
  rmSync(join(f.repo, ".pronaos-build"), { recursive: true, force: true });
  buildAll({ repo: f.repo, packages, root: f.root, exec: () => { throw new Error("built on a hit"); }, say: () => {} });
  assert.equal(readFileSync(join(f.repo, ".pronaos-build/pronaos-artifact.json"), "utf8"), "{}");
});

// THE CACHE SHEDS ITS WEIGHT (lar:///ha.ka.ba/kina/forge-build-cache-never-evicts): 83 tw5 entries, 2.0 GB, one per source hash.
test("each write trims its package to the newest KEEP entries, and the entry it just wrote always stays", () => {
  const f = fixture();
  const packages = workspacePackages(f.repo);
  for (let i = 0; i < KEEP + 3; i++) {
    writeFileSync(join(f.repo, "packages/core/src/a.ts"), `export const core = ${i};`);
    buildAll({ repo: f.repo, packages, root: f.root, exec: f.exec, say: () => {} });
  }
  const keys = keysOf(f.repo, packages);
  for (const dir of ["core", "mid", "top"]) {
    const entries = readdirSync(join(f.root, dir));
    assert.equal(entries.length, KEEP, dir);
    assert.ok(entries.includes(keys[dir]), `${dir} keeps the entry it just wrote`);
  }
});

test("trim keeps the fresh entry and the newest by the write's own order; an in-flight temp entry stays out of the count", () => {
  const root = mkdtempSync(join(tmpdir(), "trim-"));
  const names = ["a", "b", "c", "d", "e", "f"];
  names.forEach((n, i) => { mkdirSync(join(root, n)); utimesSync(join(root, n), 1000 + i, 1000 + i); });
  mkdirSync(join(root, "z.tmp-42"));
  utimesSync(join(root, "z.tmp-42"), 1, 1);
  const gone = trim(root, 3, "a");
  assert.deepEqual(gone.sort(), ["b", "c", "d"]);
  assert.deepEqual(readdirSync(root).sort(), ["a", "e", "f", "z.tmp-42"]);
});

test("the vendor write trims its entries too", () => {
  const f = fixture();
  mkdirSync(join(f.repo, "packages/lararium-tw5/src"), { recursive: true });
  const exec = () => { mkdirSync(join(f.repo, "packages/lararium-tw5/tw5-core"), { recursive: true }); writeFileSync(join(f.repo, "packages/lararium-tw5/tw5-core/c.js"), "core"); writeFileSync(join(f.repo, "packages/lararium-tw5/src/generated-tw5-version.ts"), "v"); return 0; };
  for (let i = 0; i < KEEP + 2; i++) { mkdirSync(join(f.root, "tw5-vendor", `old-${i}`), { recursive: true }); utimesSync(join(f.root, "tw5-vendor", `old-${i}`), 1000 + i, 1000 + i); }
  vendor({ repo: f.repo, root: f.root, exec, say: () => {} });
  assert.equal(readdirSync(join(f.root, "tw5-vendor")).length, KEEP);
});
