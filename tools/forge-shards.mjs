#!/usr/bin/env node
// forge-shards — the harness as clear data-shards (lar:///ha.ka.ba/memory/forge/forge-wiki-design#/ingest).
//
//   plan  [--root <checkout>] [--spec <file>]    one JSON plan on stdout: a shard per tracked file, and the manifest
//   land  [--root <checkout>] [--spec <file>]    bring the house to the plan: put each new or moved shard through `lares put`
//                                                (a pointer; no body travels), delete each record whose file left
//
// THE SANDED WALKER. The spec speaks the `tiddlywiki.files` dialect (directories, filesRegExp, searchSubdirectories,
// fields with a `source` of filename or filepath plus prefix and suffix). It honors the deterministic subset only and
// refuses by name `isEditableFile` (write-back) and every stat-derived field (`modified`, `created`, mtime clocks):
// two walks over one commit answer the same bytes. The files and their bytes come from the tree HEAD names, so the walk
// reads what the commit holds: no untracked stray, and no edit still waiting for its commit. `walk` and `shardOf` take
// their reads as arguments and touch no disk or clock, so the pair lifts into a wiki VM module without change.
//
// A SHARD carries `cid` (the `ni:///sha-256` form the bcc seal speaks), `size`, `lines`, `reads` (tracked paths its text
// names or imports relatively), `tends` (the seams of the floor seam table those reads land in, folded by the floor-owes fold itself) and
// `words`. Its text stays out: `textCid` and `_canonical_uri` name the bytes, and they rest in git alone. THE MANIFEST SERVES
// AS THE INDEX: it pins each path to its cid at `head`, and the vessel reads a shard's text there (packages/lararium-node/src/
// shard-store.ts), so `head` must name a commit the checkout keeps. A tool that tends no seam stands ash-ready. One shard
// stands per file and one manifest per project, each replaced whole: nothing here accrues.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FOLD = "packages/lararium-tw5/src/floor-owes.ts";
const TABLE = "packages/lararium-tw5/tiddlers-lararium/floor-seams.tid";
export const PROJECT = "lar:///ha.ka.ba/forge/synthetic-dream-machine";
/** The forge realm's own wiki (realm `forge`), where the shards and the manifest rest: the house names it by its slug. */
export const FORGE_WIKI = "forge";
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
      const tiddler = { rel, fields: {} };
      for (const [name, tmpl] of Object.entries(fields)) {
        if (typeof tmpl === "string") { tiddler.fields[name] = tmpl; continue; }
        if (!SOURCES.has(tmpl.source)) throw new Error(`forge-shards: field source ${String(tmpl.source)} refused; the walker reads ${[...SOURCES].join(", ")}`);
        const file = posix.basename(inner);
        const noExt = (p) => p.replace(/\.[^./]+$/, "");
        const value = { filename: file, filenameNoExt: noExt(file), filepath: inner, filepathNoExt: noExt(inner) }[tmpl.source];
        tiddler.fields[name] = `${tmpl.prefix ?? ""}${value}${tmpl.suffix ?? ""}`;
      }
      out.push(tiddler);
    }
  }
  return out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

/** The `ni:///sha-256` address of bytes, as the bcc seal spells it. */
export const niOf = (bytes) => `ni:///sha-256;${createHash("sha256").update(bytes).digest("base64url")}`;

const PATHISH = /(?:\.githooks|\.github|\.claude|packages|tools|bags|genesis|tests|scripts|deploy|docs|wikis)\/[A-Za-z0-9_@.*\/-]*/g;

// A relative specifier an import, a require or a `new URL` names: `./sib.mjs`, `../packages/x.js`.
const RELATIVE = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*|\bnew URL\(\s*)(["'])(\.\.?\/[^"'\n]*)\1/g;

/** The tracked paths a text names (directories read as the tracked files beneath them) and the tracked files it imports relatively, resolved against `self`'s directory. */
export function readsOf(text, tracked, self) {
  const found = new Set();
  for (const [, , spec] of text.matchAll(RELATIVE)) {
    const path = posix.join(posix.dirname(self), spec);
    if (path !== self && tracked.has(path)) found.add(path);
  }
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
export function shardOf({ tiddler, bytes, tracked, tendsOf }) {
  const text = bytes.toString("utf8");
  const cid = niOf(bytes);
  const reads = readsOf(text, tracked, tiddler.rel);
  // A directory names a seam only where it stays narrow: a package root reads as breadth, never as care.
  const touched = reads.flatMap((p) => {
    if (tracked.has(p)) return [p];
    const under = [...tracked].filter((t) => t.startsWith(`${p}/`));
    return under.length <= NARROW ? under : [];
  });
  const tends = tendsOf(touched).filter((s) => s !== SELF_SEAM);
  const lines = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  const { fields } = tiddler;
  return {
    ...fields,
    type: "text/plain", cid, _canonical_uri: cid, _integrity: cid, textCid: createHash("sha256").update(bytes).digest("hex"),
    size: String(bytes.length), lines: String(lines),
    reads: reads.join(" "), tends: tends.join(" "), words: wordsOf(text),
  };
}

/** The manifest body: one line per shard, `<path> <cid> <size>`, sorted. Its bytes carry no clock and no host. */
export const manifestText = (shards) => shards.map((s) => `${s.path} ${s.fields.cid} ${s.fields.size}`).join("\n") + "\n";

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });

/** Every path the commit `head` names, as `path -> { mode, oid }`. */
function treeAt(root, head) {
  const entries = git(root, "ls-tree", "-r", "-z", head).split("\0").filter(Boolean).map((line) => line.split("\t"));
  return new Map(entries.map(([meta, path]) => { const [mode, , oid] = meta.split(" "); return [path, { mode, oid }]; }));
}

/** The bytes of each blob `oids` names, in order, through one `git cat-file --batch`. */
function blobsOf(root, oids) {
  const out = execFileSync("git", ["-C", root, "cat-file", "--batch"], { input: oids.map((oid) => `${oid}\n`).join(""), maxBuffer: 1 << 28 });
  let at = 0;
  return oids.map(() => {
    const body = out.indexOf(10, at) + 1;
    const end = body + Number(out.toString("latin1", at, body).split(" ")[2]);
    at = end + 1;
    return out.subarray(body, end);
  });
}

/** The plan for the checkout at `root`: the head, every shard, and the manifest. */
export async function plan(root, specFile) {
  const specPath = resolve(root, specFile ?? "tools/tiddlywiki.files");
  // A spec read from another checkout (a worktree ahead of the one the plan reads) walks `tools/` all the same.
  const inside = posix.relative(root.split("\\").join("/"), specPath.split("\\").join("/"));
  const specDir = inside.startsWith("..") ? "tools" : posix.dirname(inside);
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  const head = git(root, "rev-parse", "HEAD").trim();
  const tree = treeAt(root, head);
  const tracked = new Set(tree.keys());
  // A link or a submodule holds no bytes of its own, so no shard stands for one.
  const listing = [...tracked].filter((p) => p.startsWith(`${specDir}/`) && tree.get(p).mode.startsWith("100")).map((p) => p.slice(specDir.length + 1));
  const { floorOwesEntries } = await import(pathToFileURL(join(root, FOLD)).href);
  const table = readFileSync(join(root, TABLE), "utf8").split("\n").slice(4).join("\n");
  const memo = new Map();
  const tendsOf = (paths) => {
    const key = paths.join("\n");
    if (!memo.has(key)) memo.set(key, paths.length === 0 ? [] : floorOwesEntries(`${table}\n${paths.map((p) => `TOUCH ${p}`).join("\n")}`, "seams"));
    return memo.get(key);
  };
  const walked = walk(spec, listing).map((tiddler) => ({ path: `${specDir}/${tiddler.rel}`, fields: tiddler.fields }));
  const bodies = blobsOf(root, walked.map(({ path }) => tree.get(path).oid));
  const shards = walked.map(({ path, fields }, i) => ({ path, fields: shardOf({ tiddler: { rel: path, fields }, bytes: bodies[i], tracked, tendsOf }) }));
  const body = manifestText(shards);
  const manifest = { title: `${PROJECT}/manifest`, text: body, cid: niOf(Buffer.from(body)), head };
  const ash = shards.filter((s) => s.fields.tends === "").map((s) => s.path);
  return { head, count: shards.length, bytes: shards.reduce((n, s) => n + Number(s.fields.size), 0), manifest, ash, shards };
}

const SHARDS = `${PROJECT}/shard/`;
// The fields the walker derives from bytes and tree, and `_lar_cas`, which no shard carries; a record that differs in any one reads stale.
const DERIVED = ["cid", "size", "lines", "reads", "tends", "words", "_lar_cas"];

/**
 * What a land owes the standing records `tiddlers` (`{ title, fields }`): the shards to create, the shards to refresh and the
 * titles to remove. A record leaves only where the plan omits it AND `present(path)` finds no file.
 */
export function landingOf(shards, tiddlers, present) {
  const standing = new Map(tiddlers.map((r) => [r.title, r.fields]));
  const planned = new Set(shards.map((s) => s.fields.title));
  return {
    create: shards.filter((s) => !standing.has(s.fields.title)),
    refresh: shards.filter((s) => {
      const held = standing.get(s.fields.title);
      return held !== undefined && DERIVED.some((name) => (held[name] ?? "") !== (s.fields[name] ?? ""));
    }),
    remove: [...standing.keys()].filter((t) => t.startsWith(SHARDS) && !planned.has(t) && !present(t.slice(SHARDS.length))).sort(),
  };
}

/** Bring the forge wiki's shard records to the plan. `run(args)` calls `lares` and answers `{ status, stdout, stderr }`. */
export function land(root, p, run, present = (path) => existsSync(join(root, path))) {
  if (p.shards.length === 0) throw new Error("forge-shards: an empty plan lands nothing and removes nothing");
  const call = (args) => {
    const r = run(args);
    return { ok: r.status === 0, said: `${r.stdout ?? ""}${r.stderr ?? ""}`, stdout: r.stdout };
  };
  const standing = (filter, fields) => {
    const listed = call(["get", `title=${wikiTitle(FORGE_WIKI)}`, `filter=${filter}`, `fields=${fields}`, "all=true", "json=true"]);
    if (!listed.ok) throw new Error(`forge-shards: the standing records stayed unread: ${listed.said.slice(0, 300)}`);
    const page = JSON.parse(listed.stdout).data;
    if (!Array.isArray(page.entries) || page.next) throw new Error("forge-shards: the standing records came back partial; nothing landed");
    return page.entries;
  };
  const due = landingOf(p.shards, standing(`[prefix[${SHARDS}]]`, DERIVED.join(",")), present);

  const refused = (verb, said) => new Error(`forge-shards: ${verb} refused: ${said.slice(0, 300)}`);
  const put = (args, create) => {
    const r = call(["put", ...(create ? ["create=true"] : []), ...args]);
    return r.ok || (create && /exists/.test(r.said)) ? "" : r.said;
  };
  const shard = (s, create) => {
    const said = put([`title=${wikiTitle(FORGE_WIKI, s.fields.title)}`, `fields=${JSON.stringify(s.fields)}`, ...(create ? [] : ["unset=text,_lar_cas"])], create);
    if (said !== "") throw refused("put", said);
  };
  // THE MANIFEST LANDS FIRST: each shard put after it names a cid the index already pins, so a land that stops partway
  // leaves no shard it wrote without text.
  const said = put([`title=${wikiTitle(FORGE_WIKI, p.manifest.title)}`, `text=${p.manifest.text}`, `fields=${JSON.stringify({ cid: p.manifest.cid, head: p.head, tags: "forge manifest" })}`], false);
  if (said !== "") throw refused("manifest put", said);
  for (const s of due.create) shard(s, true);
  for (const s of due.refresh) shard(s, false);
  for (const title of due.remove) {
    const r = call(["delete", `title=${wikiTitle(FORGE_WIKI, title)}`]);
    if (!r.ok) throw refused("delete", r.said);
  }
  return { created: due.create.length, refreshed: due.refresh.length, removed: due.remove.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [verb, ...rest] = process.argv.slice(2);
  const flag = (name) => { const i = rest.indexOf(`--${name}`); return i < 0 ? undefined : rest[i + 1]; };
  const root = resolve(flag("root") ?? ROOT);
  const p = await plan(root, flag("spec"));
  if (verb === "plan") process.stdout.write(JSON.stringify(p) + "\n");
  else if (verb === "land") {
    const lares = process.env.LARES_BIN ?? "lares";
    const run = (args) => spawnSync(lares, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
    process.stdout.write(JSON.stringify(land(root, p, run)) + "\n");
  }
  else { process.stderr.write("usage: forge-shards plan|land [--root <checkout>] [--spec <file>]\n"); process.exit(2); }
}
