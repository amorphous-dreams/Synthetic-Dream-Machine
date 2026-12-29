/**
 * git-tree-reader — a head's tree, read out of a checkout's object store with no git binary.
 *
 * The vessel's image carries no git (its serve stage installs shared libraries alone), and a rite's return rests on the
 * receipt standing for the head's TREE, which the vessel derives itself. So the vessel opens the store directly:
 *
 *   the store      `<checkout>/.git/objects`; a linked worktree's `.git` file names its git dir, whose `commondir` names the
 *                  store it shares; `objects/info/alternates` adds the stores it borrows from
 *   a loose object `objects/<2>/<rest>`, zlib-deflated `<type> <size>\0<bytes>`
 *   a packed one   found through a version-2 pack index (`pack/*.idx`), read at its offset in the pack; an offset delta or a
 *                  reference delta resolves against its base, however deep the chain within the bound
 *
 * EVERY OBJECT HASHES BACK TO ITS NAME. The reader hashes `<type> <size>\0<bytes>` under the name's own algorithm (SHA-1 for
 * a 40-digit name, SHA-256 for a 64-digit one) and refuses bytes that hash to another name, so a store that holds the wrong
 * bytes under a head answers nothing. It reads; it writes nothing, spawns nothing and trusts no ref: the caller names the head.
 */
import { createHash } from "node:crypto";
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { constants, inflateSync } from "node:zlib";
import { HandStoreRefused } from "@lararium/mesh/hand-store-refused";

export interface GitObject { readonly type: string; readonly data: Buffer; /** How many deltas the read crossed to reach these bytes. */ readonly deltas: number }

const NAME = /^[0-9a-f]{40}$|^[0-9a-f]{64}$/;
const TYPES: Readonly<Record<number, string>> = { 1: "commit", 2: "tree", 3: "blob", 4: "tag" };
const MAX_DELTA_CHAIN = 512;
class Unreadable extends Error {}
const fail = (why: string): never => { throw new Unreadable(why); };

/** The object stores a git dir reads from: its own (through `commondir` for a linked worktree), then each alternate. */
function objectStores(gitDir: string): string[] {
  let common = gitDir;
  const commondir = join(gitDir, "commondir");
  if (existsSync(commondir)) common = resolve(gitDir, readFileSync(commondir, "utf8").trim());
  const stores = [join(common, "objects")];
  const alternates = join(stores[0]!, "info", "alternates");
  if (existsSync(alternates)) {
    for (const line of readFileSync(alternates, "utf8").split("\n")) {
      const path = line.trim();
      if (path !== "" && !path.startsWith("#")) stores.push(isAbsolute(path) ? path : resolve(stores[0]!, path));
    }
  }
  return stores;
}

/** A checkout's git dir: `.git` as a directory, or the dir a linked worktree's `.git` file names. */
function gitDirOf(checkout: string): string | null {
  const dot = join(checkout, ".git");
  if (!existsSync(dot)) return null;
  if (statSync(dot).isDirectory()) return dot;
  const named = /^gitdir:\s*(.+)\s*$/m.exec(readFileSync(dot, "utf8"))?.[1];
  return named === undefined ? null : resolve(checkout, named.trim());
}

/** Inflate one zlib stream that starts at `at` in a pack and holds `size` bytes, reading wider until the whole stream fits. */
function inflateAt(fd: number, at: number, size: number): Buffer {
  for (let span = Math.max(256, size + 64); span <= 1 << 30; span *= 2) {
    const chunk = Buffer.alloc(span);
    const got = readSync(fd, chunk, 0, span, at);
    const out = inflateSync(chunk.subarray(0, got), { finishFlush: constants.Z_SYNC_FLUSH });
    if (out.length === size) return out;
    if (out.length > size) fail("a packed object inflates past its stated size");
    if (got < span) fail("a packed object ends before its stated size");
  }
  return fail("a packed object reads as too large");
}

/** Apply one git delta to its base. */
function applyDelta(base: Buffer, delta: Buffer): Buffer {
  let at = 0;
  const varint = (): number => {
    let value = 0, shift = 0, byte: number;
    do { byte = delta[at++] ?? fail("a delta ends inside its header"); value += (byte & 0x7f) * 2 ** shift; shift += 7; } while (byte & 0x80);
    return value;
  };
  if (varint() !== base.length) fail("a delta names another base size");
  const out = Buffer.alloc(varint());
  let to = 0;
  while (at < delta.length) {
    const op = delta[at++]!;
    if (op & 0x80) {
      let offset = 0, size = 0;
      for (let i = 0; i < 4; i++) if (op & (1 << i)) offset += (delta[at++] ?? fail("a delta copy ends early")) * 2 ** (8 * i);
      for (let i = 0; i < 3; i++) if (op & (0x10 << i)) size += (delta[at++] ?? fail("a delta copy ends early")) * 2 ** (8 * i);
      if (size === 0) size = 0x10000;
      if (offset + size > base.length || to + size > out.length) fail("a delta copies outside its base or its result");
      base.copy(out, to, offset, offset + size); to += size;
    } else if (op !== 0) {
      if (at + op > delta.length || to + op > out.length) fail("a delta inserts outside its bounds");
      delta.copy(out, to, at, at + op); at += op; to += op;
    } else fail("a delta holds a reserved instruction");
  }
  if (to !== out.length) fail("a delta fills less than its stated result");
  return out;
}

/**
 * Where a version-2 pack index holds `name`, as an offset into its pack; null where it holds none. A big store's index runs to
 * megabytes, and a floor asks for thousands of bodies, so the ask reads the fan-out and the one bucket its first byte names.
 */
function indexOffset(file: string, name: Buffer): number | null {
  const fd = openSync(file, "r");
  try {
    const read = (at: number, size: number): Buffer => {
      const out = Buffer.allocUnsafe(size);
      return readSync(fd, out, 0, size, at) === size ? out : fail("a pack index ends early");
    };
    if (fstatSync(fd).size < 1032) return null;
    const head = read(0, 1032);
    if (head.readUInt32BE(0) !== 0xff744f63 || head.readUInt32BE(4) !== 2) return null;
    const width = name.length, names = 1032, count = head.readUInt32BE(8 + 255 * 4);
    const first = name[0] === 0 ? 0 : head.readUInt32BE(8 + (name[0]! - 1) * 4), past = head.readUInt32BE(8 + name[0]! * 4);
    if (past <= first) return null;
    const bucket = read(names + first * width, (past - first) * width);
    let low = 0, high = past - first;
    while (low < high) {
      const mid = (low + high) >>> 1, order = bucket.compare(name, 0, width, mid * width, (mid + 1) * width);
      if (order === 0) {
        const small = read(names + count * width + count * 4 + (first + mid) * 4, 4).readUInt32BE(0);
        if ((small & 0x80000000) === 0) return small;
        return Number(read(names + count * width + count * 8 + (small & 0x7fffffff) * 8, 8).readBigUInt64BE(0));
      }
      // `compare` orders the index's entry against the name asked for: an entry that sorts before it sends the search up.
      if (order < 0) low = mid + 1; else high = mid;
    }
    return null;
  } finally { closeSync(fd); }
}

/** One entry of a pack, at its offset: its type and bytes, deltas resolved. */
function packEntry(stores: readonly string[], pack: string, fd: number, offset: number, width: number, depth: number): GitObject {
  if (depth > MAX_DELTA_CHAIN) fail("a delta chain runs past its bound");
  const head = Buffer.alloc(64);
  readSync(fd, head, 0, 64, offset);
  let at = 0, byte = head[at++]!;
  const kind = (byte >> 4) & 7;
  let size = byte & 0x0f, shift = 4;
  while (byte & 0x80) { byte = head[at++]!; size += (byte & 0x7f) * 2 ** shift; shift += 7; }
  if (kind === 6) {
    // An offset delta names its base by a distance back in this same pack.
    byte = head[at++]!;
    let back = byte & 0x7f;
    while (byte & 0x80) { byte = head[at++]!; back = (back + 1) * 128 + (byte & 0x7f); }
    const base = packEntry(stores, pack, fd, offset - back, width, depth + 1);
    return { type: base.type, data: applyDelta(base.data, inflateAt(fd, offset + at, size)), deltas: base.deltas + 1 };
  }
  if (kind === 7) {
    const base = objectIn(stores, head.subarray(at, at + width).toString("hex"), depth + 1);
    return { type: base.type, data: applyDelta(base.data, inflateAt(fd, offset + at + width, size)), deltas: base.deltas + 1 };
  }
  const type = TYPES[kind] ?? fail("a packed object carries an unknown type");
  return { type, data: inflateAt(fd, offset + at, size), deltas: 0 };
}

/** One object by name, out of the first store that holds it: loose, else packed. */
function objectIn(stores: readonly string[], name: string, depth: number): GitObject {
  const width = name.length / 2, want = Buffer.from(name, "hex");
  for (const store of stores) {
    const loose = join(store, name.slice(0, 2), name.slice(2));
    if (existsSync(loose)) {
      const raw = inflateSync(readFileSync(loose));
      const nul = raw.indexOf(0);
      const header = /^([a-z]+) (\d+)$/.exec(raw.subarray(0, nul < 0 ? 0 : nul).toString("latin1")) ?? fail("a loose object carries no header");
      const data = raw.subarray(nul + 1);
      if (data.length !== Number(header[2])) fail("a loose object's size differs from its header");
      return { type: header[1]!, data, deltas: 0 };
    }
    const packs = join(store, "pack");
    if (!existsSync(packs)) continue;
    for (const file of readdirSync(packs).filter((n) => n.endsWith(".idx")).sort()) {
      const offset = indexOffset(join(packs, file), want);
      if (offset === null) continue;
      const pack = join(packs, `${file.slice(0, -4)}.pack`);
      const fd = openSync(pack, "r");
      try { return packEntry(stores, pack, fd, offset, width, depth); } finally { closeSync(fd); }
    }
  }
  return fail(`no store holds ${name}`);
}

/** Read one object by name from a git dir, and hold its bytes to that name; the synchronous core every read shares. */
function readGitObjectSync(gitDir: string, name: string): GitObject {
  if (!NAME.test(name)) throw new Unreadable("an object name reads as 40 or 64 hex digits");
  const object = objectIn(objectStores(gitDir), name, 0);
  const hashed = createHash(name.length === 40 ? "sha1" : "sha256").update(`${object.type} ${object.data.length}\0`).update(object.data).digest("hex");
  if (hashed !== name) throw new Unreadable(`the bytes under ${name} hash to another name`);
  return object;
}

/** Read one object by name from a git dir, and hold its bytes to that name. */
export async function readGitObject(gitDir: string, name: string): Promise<GitObject> {
  return readGitObjectSync(gitDir, name);
}

interface TreeEntry { readonly mode: string; readonly oid: string }
/** Each tree's entries by name, held as long as its object: a walk over one wide folder scans its tree once, never once a body. */
const treeEntries = new WeakMap<GitObject, ReadonlyMap<string, TreeEntry>>();

/** The entry a tree names, or null where it names none. */
function treeEntry(object: GitObject, want: string, width: number): TreeEntry | null {
  let entries = treeEntries.get(object);
  if (!entries) {
    const read = new Map<string, TreeEntry>(), tree = object.data;
    for (let at = 0; at < tree.length;) {
      const space = tree.indexOf(0x20, at), nul = tree.indexOf(0, space);
      if (space < 0 || nul < 0 || nul + 1 + width > tree.length) fail("a tree entry ends early");
      const name = tree.toString("utf8", space + 1, nul);
      if (!read.has(name)) read.set(name, { mode: tree.toString("latin1", at, space), oid: tree.toString("hex", nul + 1, nul + 1 + width) });
      at = nul + 1 + width;
    }
    treeEntries.set(object, entries = read);
  }
  return entries.get(want) ?? null;
}

/**
 * THE BLOB A COMMIT HOLDS AT A PATH, read out of the checkout's object store: commit -> its tree -> each segment's entry -> the
 * blob, every object hashed back to its name on the way. The path reads as realm-relative segments: an empty one, `.`, `..` or a
 * leading `/` refuses, and so does an entry the path reaches that holds no regular blob (a tree, a link, a submodule). Like the
 * rest of this module it spawns nothing, so a vessel with no git binary and a CLI with no vessel read alike.
 */
export function readGitBlobAt(checkout: string, commit: string, path: string): Buffer {
  return blobAt(checkout, commit, path, (gitDir, name) => readGitObjectSync(gitDir, name));
}

/** Read a blob by checkout, commit and path. */
export type GitBlobAt = (checkout: string, commit: string, path: string) => Buffer;

/**
 * `readGitBlobAt` for a walk over many paths: each commit and tree reads and hashes once and stays for the walk, so a folder of
 * thousands of bodies costs one tree read. An object's name fixes its bytes, so nothing here goes stale; the caller drops the
 * reader with its walk.
 */
export function gitBlobWalker(): GitBlobAt {
  const kept = new Map<string, GitObject>();
  return (checkout, commit, path) => blobAt(checkout, commit, path, (gitDir, name) => {
    const key = `${gitDir}\0${name}`;
    const held = kept.get(key);
    if (held) return held;
    const object = readGitObjectSync(gitDir, name);
    if (object.type !== "blob") kept.set(key, object);
    return object;
  });
}

function blobAt(checkout: string, commit: string, path: string, read: (gitDir: string, name: string) => GitObject): Buffer {
  const segments = path.split("/");
  if (path === "" || segments.some((s) => s === "" || s === "." || s === "..")) throw new Unreadable(`"${path}" reads as no path inside a tree`);
  const gitDir = gitDirOf(checkout) ?? fail(`no git dir stands at ${checkout}`);
  const head = read(gitDir, commit);
  if (head.type !== "commit") fail(`${commit} names a ${head.type}, never a commit`);
  let oid = /^tree ([0-9a-f]+)\n/.exec(head.data.subarray(0, 80).toString("latin1"))?.[1] ?? fail("the commit names no tree");
  const width = commit.length / 2;
  for (const [i, segment] of segments.entries()) {
    const tree = read(gitDir, oid);
    if (tree.type !== "tree") fail(`${segments.slice(0, i).join("/")} names a ${tree.type}, never a tree`);
    const entry = treeEntry(tree, segment, width) ?? fail(`${commit} holds nothing at ${segments.slice(0, i + 1).join("/")}`);
    const last = i === segments.length - 1;
    if (last ? !/^100(644|755)$/.test(entry.mode) : entry.mode !== "40000") fail(`${commit} holds no ${last ? "regular blob" : "tree"} at ${segments.slice(0, i + 1).join("/")} (mode ${entry.mode})`);
    oid = entry.oid;
  }
  const blob = read(gitDir, oid);
  if (blob.type !== "blob") fail(`${path} at ${commit} names a ${blob.type}, never a blob`);
  return blob.data;
}

/**
 * The tree a head names, read out of the first checkout whose store holds that commit. A head that reads as no object name,
 * a checkout with no store, a head no store holds, and bytes that hash to another name each refuse `rite-tree-unreadable`.
 * Rite callers share HandStoreRefused with the signed store that carries their lei and tessera records.
 */
export async function treeOfHead(head: string, checkouts: readonly string[]): Promise<string> {
  let why = "no checkout named";
  if (!NAME.test(head)) why = "the head reads as no object name";
  else for (const checkout of checkouts) {
    try {
      const gitDir = gitDirOf(checkout);
      if (gitDir === null) { why = `no git dir stands at ${checkout}`; continue; }
      const commit = await readGitObject(gitDir, head);
      if (commit.type !== "commit") { why = `${head} names a ${commit.type}, never a commit`; continue; }
      const tree = /^tree ([0-9a-f]+)\n/.exec(commit.data.subarray(0, 80).toString("latin1"))?.[1];
      if (tree !== undefined && NAME.test(tree)) return tree;
      why = "the commit names no tree";
    } catch (err) {
      why = err instanceof Error ? err.message : String(err);
    }
  }
  throw new HandStoreRefused("rite-tree-unreadable", `no checkout this vessel reaches yields a tree for the head ${head.slice(0, 64)} (${why})`);
}

/**
 * THE OID A REF NAMES in a checkout's git dir, read off disk with no git binary: the loose ref file first, then `packed-refs`.
 * A ref resting nowhere answers null; so does a checkout with no git dir. A symbolic ref answers null too: the offering refs
 * (`refs/offered/<cid>`) and the fold ref each name an object directly.
 */
export function readGitRef(checkout: string, ref: string): string | null {
  const gitDir = gitDirOf(checkout);
  if (gitDir === null || ref.split("/").some((s) => s === "" || s === "." || s === "..")) return null;
  const commondir = join(gitDir, "commondir");
  const common = existsSync(commondir) ? resolve(gitDir, readFileSync(commondir, "utf8").trim()) : gitDir;
  for (const dir of common === gitDir ? [gitDir] : [gitDir, common]) {
    try {
      const loose = readFileSync(join(dir, ref), "utf8").trim();
      if (NAME.test(loose)) return loose;
    } catch { /* the ref rests packed, or nowhere */ }
    try {
      for (const line of readFileSync(join(dir, "packed-refs"), "utf8").split("\n")) {
        const [oid, name] = line.split(" ");
        if (name === ref && oid !== undefined && NAME.test(oid)) return oid;
      }
    } catch { /* no packed refs stand */ }
  }
  return null;
}

/**
 * THE COMMIT A CHECKOUT'S HEAD NAMES, read off disk with no git binary: a symbolic HEAD (`ref: refs/heads/<b>`) follows its ref
 * through `readGitRef`, a detached HEAD answers its own oid. A checkout with no git dir, or a branch with no commit yet, answers null.
 */
export function readGitHead(checkout: string): string | null {
  const gitDir = gitDirOf(checkout);
  if (gitDir === null) return null;
  let head: string;
  try { head = readFileSync(join(gitDir, "HEAD"), "utf8").trim(); } catch { return null; }
  if (NAME.test(head)) return head;
  const ref = /^ref:\s*(\S+)$/.exec(head)?.[1];
  return ref === undefined ? null : readGitRef(checkout, ref);
}

/** The bytes of the blob an oid names in a checkout's store, hashed back to that oid; refuses an oid that names no blob. */
export function readGitBlobByOid(checkout: string, oid: string): Buffer {
  const gitDir = gitDirOf(checkout) ?? fail(`no git dir stands at ${checkout}`);
  const blob = readGitObjectSync(gitDir, oid);
  if (blob.type !== "blob") fail(`${oid} names a ${blob.type}, never a blob`);
  return blob.data;
}

/**
 * THE TOP-LEVEL ENTRIES A COMMIT'S TREE HOLDS, as `name -> blob oid`, read with no git binary and each object hashed back to its
 * name. Only regular blobs answer; a sub-tree, a link or a submodule entry stays out. A holding ref's commit (`held-git.ts`)
 * names each body flat at its cid, so one read answers every cid the ref holds.
 */
export function readGitTreeBlobs(checkout: string, commit: string): Map<string, string> {
  const gitDir = gitDirOf(checkout) ?? fail(`no git dir stands at ${checkout}`);
  const head = readGitObjectSync(gitDir, commit);
  if (head.type !== "commit") fail(`${commit} names a ${head.type}, never a commit`);
  const treeOid = /^tree ([0-9a-f]+)\n/.exec(head.data.subarray(0, 80).toString("latin1"))?.[1] ?? fail("the commit names no tree");
  const tree = readGitObjectSync(gitDir, treeOid);
  if (tree.type !== "tree") fail(`${treeOid} names a ${tree.type}, never a tree`);
  const width = commit.length / 2, out = new Map<string, string>();
  let at = 0;
  while (at < tree.data.length) {
    const space = tree.data.indexOf(0x20, at), nul = tree.data.indexOf(0, space);
    if (space < 0 || nul < 0 || nul + 1 + width > tree.data.length) fail("a tree entry ends early");
    const mode = tree.data.subarray(at, space).toString("latin1");
    const name = tree.data.subarray(space + 1, nul).toString("utf8");
    if (/^100(644|755)$/.test(mode)) out.set(name, tree.data.subarray(nul + 1, nul + 1 + width).toString("hex"));
    at = nul + 1 + width;
  }
  return out;
}

/**
 * EVERY REF UNDER A PREFIX in a checkout's git dir, as `ref -> oid`, read off disk with no git binary: `packed-refs` first, then
 * each loose ref file beneath the prefix, a loose ref outranking its packed twin as git reads it. No git dir answers none.
 */
export function listGitRefs(checkout: string, prefix: string): Map<string, string> {
  const out = new Map<string, string>();
  const gitDir = gitDirOf(checkout);
  if (gitDir === null || prefix.split("/").some((s) => s === "" || s === "." || s === "..")) return out;
  const commondir = join(gitDir, "commondir");
  const common = existsSync(commondir) ? resolve(gitDir, readFileSync(commondir, "utf8").trim()) : gitDir;
  try {
    for (const line of readFileSync(join(common, "packed-refs"), "utf8").split("\n")) {
      const [oid, name] = line.split(" ");
      if (name !== undefined && name.startsWith(`${prefix}/`) && oid !== undefined && NAME.test(oid)) out.set(name, oid);
    }
  } catch { /* no packed refs stand */ }
  const walk = (dir: string, ref: string): void => {
    let names: string[];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const path = join(dir, name), at = `${ref}/${name}`;
      if (statSync(path).isDirectory()) { walk(path, at); continue; }
      try { const oid = readFileSync(path, "utf8").trim(); if (NAME.test(oid)) out.set(at, oid); } catch { /* a ref mid-write reads as none */ }
    }
  };
  walk(join(common, prefix), prefix);
  return out;
}
