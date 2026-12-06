#!/usr/bin/env node
// forge-shards — the harness as clear data-shards (lar:///ha.ka.ba/memory/forge/forge-wiki-design#/ingest).
//
//   plan  [--root <checkout>] [--spec <file>]    one JSON plan on stdout: a shard per tracked file, and the manifest
//   land  [--root <checkout>] [--spec <file>]    put each shard through `lares put` (bytes stage into the CAS as pointers)
//
// THE SANDED WALKER. The spec speaks the `tiddlywiki.files` dialect (directories, filesRegExp, searchSubdirectories,
// fields with a `source` of filename or filepath plus prefix and suffix). It honors the deterministic subset only and
// refuses by name `isEditableFile` (write-back) and every stat-derived field (`modified`, `created`, mtime clocks):
// two walks over one commit answer the same bytes. The files come from `git ls-files`, so the walk reads the commit's
// tree and no untracked stray. `walk` and `shardOf` take their reads as arguments and touch no disk or clock, so the
// pair lifts into a wiki VM module without change.
//
// A SHARD carries `cid` (the `ni:///sha-256` form the bcc seal speaks), `size`, `lines`, `reads` (tracked paths its text
// names), `tends` (the seams of the floor seam table those reads land in, folded by the floor-owes fold itself) and
// `words`. Its text stays out: `_canonical_uri` names the CAS bytes. A tool that tends no seam stands ash-ready.
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FOLD = "packages/lararium-tw5/src/floor-owes.ts";
const TABLE = "packages/lararium-tw5/tiddlers-lararium/floor-seams.tid";
export const PROJECT = "lar:///ha.ka.ba/forge/synthetic-dream-machine";
const STAT_FIELDS = new Set(["modified", "created", "mtime", "ctime", "atime", "birthtime"]);
const SOURCES = new Set(["filename", "filepath", "filepathNoExt", "filenameNoExt"]);
const SELF_SEAM = "floor-ci-tools";
const NARROW = 40;

/** The files the spec names, each `{ rel, fields }` under the spec's directory, sorted. `listing` holds tracked paths relative to the spec's directory. */
export function walk(spec, listing) {
  const out = [];
  for (const dir of spec.directories ?? []) {
    for (const key of Object.keys(dir)) {
      if (key === "isEditableFile") throw new Error("forge-shards: isEditableFile refused; a shard never writes back to disk");
    }
    const pattern = new RegExp(dir.filesRegExp ?? "^.+$");
    const fields = dir.fields ?? {};
    for (const name of Object.keys(fields)) {
      if (STAT_FIELDS.has(name)) throw new Error(`forge-shards: field ${name} refused; stat-derived fields make data clock-dependent`);
    }
    const base = dir.path === "." || dir.path === undefined ? "" : `${dir.path.replace(/\/$/, "")}/`;
    for (const rel of listing) {
      if (!rel.startsWith(base)) continue;
      const inner = rel.slice(base.length);
      if (dir.searchSubdirectories !== true && inner.includes("/")) continue;
      if (!pattern.test(posix.basename(inner))) continue;
      const row = { rel, fields: {} };
      for (const [name, tmpl] of Object.entries(fields)) {
        if (typeof tmpl === "string") { row.fields[name] = tmpl; continue; }
        if (!SOURCES.has(tmpl.source)) throw new Error(`forge-shards: field source ${String(tmpl.source)} refused; the walker reads ${[...SOURCES].join(", ")}`);
        const file = posix.basename(inner);
        const noExt = (p) => p.replace(/\.[^./]+$/, "");
        const value = { filename: file, filenameNoExt: noExt(file), filepath: inner, filepathNoExt: noExt(inner) }[tmpl.source];
        row.fields[name] = `${tmpl.prefix ?? ""}${value}${tmpl.suffix ?? ""}`;
      }
      out.push(row);
    }
  }
  return out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

/** The `ni:///sha-256` address of bytes, as the bcc seal spells it. */
export const niOf = (bytes) => `ni:///sha-256;${createHash("sha256").update(bytes).digest("base64url")}`;

const PATHISH = /(?:\.githooks|\.github|\.claude|packages|tools|bags|genesis|tests|scripts|deploy|docs|wikis)\/[A-Za-z0-9_@.*\/-]*/g;

/** The tracked paths a text names, directories read as the tracked files beneath them. */
export function readsOf(text, tracked, self) {
  const found = new Set();
  for (const raw of text.match(PATHISH) ?? []) {
    const cut = raw.split("*")[0].replace(/[.\/-]+$/, "");
    if (cut === "" || cut === self) continue;
    if (tracked.has(cut)) { found.add(cut); continue; }
    const dir = `${cut.replace(/\/$/, "")}/`;
    for (const path of tracked) if (path.startsWith(dir)) { found.add(dir.slice(0, -1)); break; }
  }
  return [...found].sort();
}

/** The leading comment's words (four letters and up, first sixteen distinct): the search handle a shard keeps beside its pointer. */
export function wordsOf(text) {
  const head = text.split("\n").slice(0, 40).filter((l) => /^\s*(\/\/|\/\*|\*|#(?!!))/.test(l)).join(" ");
  const words = new Set();
  for (const w of head.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []) { words.add(w); if (words.size >= 16) break; }
  return [...words].join(" ");
}

/** One shard's fields. `tendsOf(paths)` answers the seams a path set lands in; `tracked` is the set of tracked paths. */
export function shardOf({ row, bytes, tracked, tendsOf }) {
  const text = bytes.toString("utf8");
  const cid = niOf(bytes);
  const reads = readsOf(text, tracked, row.rel);
  // A directory names a seam only where it stays narrow: a package root reads as breadth, never as care.
  const touched = reads.flatMap((p) => {
    if (tracked.has(p)) return [p];
    const under = [...tracked].filter((t) => t.startsWith(`${p}/`));
    return under.length <= NARROW ? under : [];
  });
  const tends = tendsOf(touched).filter((s) => s !== SELF_SEAM);
  const lines = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  return {
    ...row.fields,
    cid, _canonical_uri: cid, _integrity: cid,
    size: String(bytes.length), lines: String(lines),
    reads: reads.join(" "), tends: tends.join(" "), words: wordsOf(text),
  };
}

/** The manifest body: one line per shard, `<path> <cid> <size>`, sorted. Its bytes carry no clock and no host. */
export const manifestText = (shards) => shards.map((s) => `${s.path} ${s.fields.cid} ${s.fields.size}`).join("\n") + "\n";

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });

/** The plan for the checkout at `root`: the head, every shard, and the manifest. */
export async function plan(root, specFile) {
  const specPath = resolve(root, specFile ?? "tools/tiddlywiki.files");
  // A spec read from another checkout (a worktree ahead of the one the plan reads) walks `tools/` all the same.
  const inside = posix.relative(root.split("\\").join("/"), specPath.split("\\").join("/"));
  const specDir = inside.startsWith("..") ? "tools" : posix.dirname(inside);
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  const head = git(root, "rev-parse", "HEAD").trim();
  const tracked = new Set(git(root, "ls-files", "-z").split("\0").filter(Boolean));
  const listing = [...tracked].filter((p) => p.startsWith(`${specDir}/`)).map((p) => p.slice(specDir.length + 1));
  const { floorOwesRows } = await import(pathToFileURL(join(root, FOLD)).href);
  const table = readFileSync(join(root, TABLE), "utf8").split("\n").slice(4).join("\n");
  const memo = new Map();
  const tendsOf = (paths) => {
    const key = paths.join("\n");
    if (!memo.has(key)) memo.set(key, paths.length === 0 ? [] : floorOwesRows(`${table}\n${paths.map((p) => `TOUCH ${p}`).join("\n")}`, "seams"));
    return memo.get(key);
  };
  const shards = walk(spec, listing).map((row) => {
    const path = `${specDir}/${row.rel}`;
    const bytes = readFileSync(join(root, path));
    return { path, fields: shardOf({ row: { rel: path, fields: row.fields }, bytes, tracked, tendsOf }) };
  });
  const body = manifestText(shards);
  const manifest = { title: `${PROJECT}/manifest/${head}`, text: body, cid: niOf(Buffer.from(body)), head };
  const ash = shards.filter((s) => s.fields.tends === "").map((s) => s.path);
  return { head, count: shards.length, bytes: shards.reduce((n, s) => n + Number(s.fields.size), 0), manifest, ash, shards };
}

function land(root, p, lares) {
  const put = (args) => {
    const r = spawnSync(lares, ["put", "recipe=default", "create=true", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const said = r.stdout + r.stderr;
    if (r.status !== 0 && !/exists/.test(said)) return said;
    return "";
  };
  const bare = [];
  for (const s of p.shards) {
    const fields = `fields=${JSON.stringify(s.fields)}`;
    const said = put([`title=${s.fields.title}`, `file=${join(root, s.path)}`, fields]);
    // A file that frames a whole carrier (a fixture) refuses as bytes; its shard lands as fields alone, the cid naming what the checkout holds.
    if (said !== "" && /carrier-speaks-whole/.test(said)) { bare.push(s.path); put([`title=${s.fields.title}`, fields]); }
    else if (said !== "") throw new Error(`forge-shards: put refused: ${said.slice(0, 300)}`);
  }
  put([`title=${p.manifest.title}`, `text=${p.manifest.text}`, `fields=${JSON.stringify({ cid: p.manifest.cid, head: p.head, tags: "forge manifest" })}`]);
  process.stdout.write(JSON.stringify({ landed: p.count, bare }) + "\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [verb, ...rest] = process.argv.slice(2);
  const flag = (name) => { const i = rest.indexOf(`--${name}`); return i < 0 ? undefined : rest[i + 1]; };
  const root = resolve(flag("root") ?? ROOT);
  const p = await plan(root, flag("spec"));
  if (verb === "plan") process.stdout.write(JSON.stringify(p) + "\n");
  else if (verb === "land") land(root, p, process.env.LARES_BIN ?? "lares");
  else { process.stderr.write("usage: forge-shards plan|land [--root <checkout>] [--spec <file>]\n"); process.exit(2); }
}
