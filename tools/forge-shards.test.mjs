// forge-shards can fail — the refusals the sanded walker owes, and the shard fields that hold the harness honest.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { FORGE_WIKI, PROJECT, land, landingOf, manifestText, niOf, plan, readsOf, shardOf, walk, wordsOf } from "./forge-shards.mjs";
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = { directories: [{ path: ".", filesRegExp: "\\.mjs$", searchSubdirectories: true, fields: { title: { source: "filepath", prefix: "p/", suffix: "!" }, tags: "forge" } }] };

test("the walker refuses write-back and stat-derived fields by name", () => {
  assert.throws(() => walk({ directories: [{ path: ".", isEditableFile: true }] }, ["a.mjs"]), /isEditableFile refused/);
  assert.throws(() => walk({ directories: [{ path: ".", fields: { modified: "x" } }] }, ["a.mjs"]), /field modified refused/);
  assert.throws(() => walk({ directories: [{ path: ".", fields: { title: { source: "mtime" } } }] }, ["a.mjs"]), /field source mtime refused/);
});

test("the walker reads the regexp, the subdirectory switch and the templates, sorted", () => {
  const tiddlers = walk(spec, ["z.mjs", "a.mjs", "d/b.mjs", "c.sh"]);
  assert.deepEqual(tiddlers.map((r) => r.rel), ["a.mjs", "d/b.mjs", "z.mjs"]);
  assert.equal(tiddlers[1].fields.title, "p/d/b.mjs!");
  const flat = walk({ directories: [{ ...spec.directories[0], searchSubdirectories: false }] }, ["a.mjs", "d/b.mjs"]);
  assert.deepEqual(flat.map((r) => r.rel), ["a.mjs"]);
});

test("a shard names its bytes by the ni address and counts its lines", () => {
  const bytes = Buffer.from("// header words here\nline two\n");
  const f = shardOf({ tiddler: { rel: "tools/x.mjs", fields: {} }, bytes, tracked: new Set(), tendsOf: () => [] });
  assert.equal(f.cid, `ni:///sha-256;${createHash("sha256").update(bytes).digest("base64url")}`);
  assert.equal(f._canonical_uri, f.cid);
  assert.equal(f._integrity, f.cid);
  assert.equal(f.textCid, createHash("sha256").update(bytes).digest("hex"));
  assert.ok(!("_lar_cas" in f) && !("text" in f), "a shard names its bytes and stages none");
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

test("reads resolve relative imports against the file's own directory", () => {
  const tracked = new Set(["tools/d/self.mjs", "tools/d/sib.mjs", "tools/d/lazy.mjs", "tools/up.cjs", "tools/d/run.mjs", "tools/d/side.mjs", "packages/a/x.ts"]);
  const text = [
    'import { a } from "./sib.mjs";',
    "await import('./lazy.mjs');",
    'require("../up.cjs");',
    'new URL("./run.mjs", import.meta.url);',
    'import "./side.mjs";',
    'export * from "../../packages/a/x.ts";',
    'import "./self.mjs"; import "./ghost.mjs"; import "../../../outside.mjs"; const loose = "./unimported";',
  ].join("\n");
  assert.deepEqual(readsOf(text, tracked, "tools/d/self.mjs"), ["packages/a/x.ts", "tools/d/lazy.mjs", "tools/d/run.mjs", "tools/d/sib.mjs", "tools/d/side.mjs", "tools/up.cjs"]);
});

const title = (path) => `${PROJECT}/shard/${path}`;
const shard = (path, over = {}) => ({ path, fields: { title: title(path), cid: "c1", size: "1", lines: "1", reads: "", tends: "", words: "", ...over } });
const tiddler = (path, over = {}) => ({ title: title(path), fields: { cid: "c1", size: "1", lines: "1", reads: "", tends: "", words: "", ...over } });

test("a land owes the new, the moved and the departed, and leaves the rest", () => {
  const shards = [shard("tools/new.mjs"), shard("tools/same.mjs"), shard("tools/moved.mjs", { cid: "c2" }), shard("tools/rereads.mjs", { reads: "tools/same.mjs" }), shard("tools/staged.mjs")];
  const tiddlers = [tiddler("tools/same.mjs"), tiddler("tools/staged.mjs", { _lar_cas: "yes" }), tiddler("tools/moved.mjs"), tiddler("tools/rereads.mjs"), tiddler("tools/gone.mjs"), tiddler("tools/unwalked.mjs")];
  const due = landingOf(shards, tiddlers, (path) => path === "tools/unwalked.mjs");
  assert.deepEqual(due.create.map((s) => s.path), ["tools/new.mjs"]);
  assert.deepEqual(due.refresh.map((s) => s.path), ["tools/moved.mjs", "tools/rereads.mjs", "tools/staged.mjs"]);
  assert.deepEqual(due.remove, [title("tools/gone.mjs")]);
});


const planOf = (shards) => ({ head: "h", shards, manifest: { title: `${PROJECT}/manifest`, text: "m\n", cid: "cm" } });
const house = (tiddlers, answer = () => ({ status: 0 })) => {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    if (args[0] === "get") return { status: 0, stdout: JSON.stringify({ data: { entries: tiddlers, next: null } }), stderr: "" };
    return { stdout: "", stderr: "", ...answer(args) };
  };
  return { calls, run };
};

test("land creates, patches without create, and deletes through lares, every call in the forge realm's own wiki", () => {
  const h = house([tiddler("tools/moved.mjs"), tiddler("tools/gone.mjs")]);
  const told = land("/r", planOf([shard("tools/new.mjs"), shard("tools/moved.mjs", { cid: "c2" })]), h.run, () => false);
  assert.deepEqual(told, { created: 1, refreshed: 1, removed: 1 });
  assert.equal(FORGE_WIKI, "forge");
  assert.ok(h.calls.every((args) => args.some((a) => a.startsWith(`title=lar://${FORGE_WIKI}/`)) && !args.some((a) => a.startsWith("recipe="))));
  assert.equal(h.calls.filter((args) => args[0] === "get").length, 1);
  const [, manifest, created, patched, removed] = h.calls;
  assert.ok(!h.calls.some((args) => args.some((a) => a.startsWith("file="))), "no body travels");
  assert.ok(!manifest.includes("create=true") && manifest.includes(`title=${wikiTitle(FORGE_WIKI, `${PROJECT}/manifest`)}`));
  assert.ok(created.includes("create=true") && created.includes(`title=${wikiTitle(FORGE_WIKI, title("tools/new.mjs"))}`));
  assert.ok(patched.includes("unset=text,_lar_cas") && !created.some((a) => a.startsWith("unset=")));
  assert.ok(!patched.includes("create=true") && patched.includes(`title=${wikiTitle(FORGE_WIKI, title("tools/moved.mjs"))}`));
  assert.deepEqual(removed, ["delete", `title=${wikiTitle(FORGE_WIKI, title("tools/gone.mjs"))}`]);
});

test("a refusal stops the land", () => {
  const shut = house([tiddler("tools/gone.mjs")], (args) => (args[0] === "delete" ? { status: 4, stderr: "delete-mode-needed" } : { status: 0 }));
  assert.throws(() => land("/r", planOf([shard("tools/a.mjs")]), shut.run, () => false), /delete refused: delete-mode-needed/);
});

test("land writes nothing over an unread house or an empty plan", () => {
  const calls = [];
  const dark = (args) => { calls.push(args); return { status: 4, stdout: "", stderr: "wiki-unreached" }; };
  assert.throws(() => land("/r", planOf([shard("tools/a.mjs")]), dark), /stayed unread/);
  assert.equal(calls.length, 1);
  assert.throws(() => land("/r", planOf([]), dark), /empty plan/);
  assert.equal(calls.length, 1);
});

test("a tool's own seam never counts as care", () => {
  const f = shardOf({ tiddler: { rel: "tools/x.mjs", fields: {} }, bytes: Buffer.from('"packages/a/b.ts"'), tracked: new Set(["packages/a/b.ts"]), tendsOf: () => ["floor-ci-tools", "disk-shore"] });
  assert.equal(f.tends, "disk-shore");
});

test("one commit plans one set of bytes, a shard for each tracked tool", async () => {
  const [a, b] = [await plan(ROOT), await plan(ROOT)];
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const tracked = execFileSync("git", ["-C", ROOT, "ls-tree", "-r", "--name-only", "HEAD", "tools"], { encoding: "utf8" }).split("\n").filter(Boolean);
  assert.equal(a.count, tracked.length);
  assert.equal(new Set(a.shards.map((s) => s.fields.title)).size, a.count);
  assert.equal(a.manifest.cid, niOf(Buffer.from(manifestText(a.shards))));
  assert.ok(a.shards.every((s) => !("modified" in s.fields) && !("created" in s.fields)));
});

test("words keep to the leading comment", () => {
  assert.equal(wordsOf("#!/bin/sh\n# alpha bravo charlie\ncode delta\n"), "alpha bravo charlie");
});
