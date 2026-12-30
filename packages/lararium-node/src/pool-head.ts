/**
 * pool-head — the words a face pool's git history holds for one file, read walled.
 *
 * THE SYNCED TREE OUTLIVES NO RE-FOUND. It rests in `hearth/checkpoints/projection`, which a re-found clears, while the face
 * pools under `faces/<pet name>/` outlive it with their git history. With no base, every edited file would meet a
 * `no-base` conflict. The pool's HEAD names the last sitting's close (`poolCommitSeam`), so where no synced base stands the
 * blob at HEAD hands both gates a base: its bytes the disk side, their canonical render the records side (`baseFromGit` in
 * the projector and the watch core's scan). The four states then resolve as any base resolves them: both at HEAD pins, the
 * records moved alone projects, the disk moved alone goes to capture, and both moved stands the file's words as parallel
 * drafts over HEAD.
 *
 * NO RECORD, NO BASE. HEAD vouches for an agreement only where the house still holds the record. The projector reads HEAD
 * only for records it renders; the scan marks each HEAD base it hands the wave (`headBase`), and the island drops it where
 * the records hold nothing under the carrier, so such a file lands as an arrival and no echo pins a base for it.
 *
 * NO BYTES THE HOUSE NEVER WRITES. A damaged file and one outside NFC rest in the commit beside the rest, and HEAD answers null for them.
 *
 * HEAD READS BY COMMIT. The port places a file off the disk, reads the commit HEAD names off the disk once a pass, lists that
 * commit's files once, and reads blobs in one batch, held by (commit, path) until the pass ends. A commit's files never change,
 * so the list stands until HEAD names another commit: a wave of new pages starts git once, never once a page. The base read (`basePoolText`, below) walks history through `poolPlaceOf` and `blobAt`.
 *
 * Git runs walled (`walledGit`): no caller `GIT_*` crosses, an empty global config, no system config, as `lares surface`
 * runs it. A pool with no `.git` and a file outside every pool spawn no git at all (`poolHeads`).
 */

import { spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR } from "./bag-paths.js";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { readsAsText, splitsLetters } from "./file-stands.js";
import { readGitHead } from "./git-tree-reader.js";
import { contentHash } from "./synced-tree.js";
import type { GitRun } from "./watch-core.js";

/**
 * One git run with the hook env dropped, an empty global config and no system config. A run fed `input` answers its bytes
 * one per character (latin1), so a batch's byte sizes index its answer, and takes an answer past spawnSync's 1 MiB.
 */
export const walledGit: GitRun = (args, cwd, input) => {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
  env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  env["GIT_CONFIG_NOSYSTEM"] = "1";
  const fed = input === undefined ? { encoding: "utf8" as const } : { encoding: "latin1" as const, input, maxBuffer: 1 << 29 };
  const r = spawnSync("git", ["-c", "core.quotepath=off", ...args], { cwd, env, ...fed });
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? r.error.message : "") };
};

/** A file's repository (`top`) and its path inside it (`rel`), or why none names it. */
export type PoolPlace = { readonly top: string; readonly rel: string } | { readonly why: string };

/** Where `file` rests in its git history: the repository's top and the file's path from there. */
export function poolPlaceOf(file: string, git: GitRun = walledGit): PoolPlace {
  const dir = dirname(file);
  const top = git(["rev-parse", "--show-toplevel"], dir);
  if (top.code !== 0) return { why: `the file rests in no git history (no pool .git above ${dir}), so no base's words stand in clear` };
  const prefix = git(["rev-parse", "--show-prefix"], dir);
  if (prefix.code !== 0) return { why: `git could not name the file's place in its history (${prefix.stderr.trim() || "no answer"})` };
  return { top: top.stdout.trim(), rel: `${prefix.stdout.trim()}${basename(file)}` };
}

/** The blob at `rev:rel` in the repository at `top`, or null where that revision holds no such blob. */
export function blobAt(top: string, rev: string, rel: string, git: GitRun = walledGit): string | null {
  const blob = git(["cat-file", "blob", `${rev}:${rel}`], top);
  return blob.code === 0 ? blob.stdout : null;
}

/** The words HEAD holds for one carrier: its body, and its `.meta` sidecar where HEAD holds one. */
export interface PoolHead {
  readonly body: string;
  readonly meta?: string;
}

/**
 * THE PORT BOTH GATES READ: HEAD's words for a file with no synced base, or null where none stand. A PASS resolves each
 * repository's HEAD once: `prime` reads a pass's files in one batch, and `endPass` lets the resolved HEADs go.
 */
export interface BaseFromGit {
  (file: string): PoolHead | null;
  prime?(files: readonly string[]): void;
  endPass?(): void;
}

/** `file`'s nearest repository at or under the pool `root`, and its path there, read off the disk with no git. */
function placeUnder(root: string, file: string): { readonly top: string; readonly rel: string } | null {
  let top = dirname(file);
  while (top !== root && !existsSync(join(top, ".git"))) top = dirname(top);
  try {
    const rel = relative(realpathSync(top), join(realpathSync(dirname(file)), basename(file)));
    return rel.startsWith(`..${sep}`) || rel.includes("\n") ? null : { top, rel };
  } catch { return null; }
}

/**
 * A blob's text, or null for bytes the house never writes: damage, and letters outside NFC. A SITTING'S CLOSE COMMITS A FOLDER AS IT
 * STANDS, a file no page speaks for among the rest, so its blob proves no agreement, and the house draws nothing over such a file.
 */
function houseText(bytes: Buffer): string | null {
  const text = bytes.toString("utf8");
  return readsAsText(bytes) && !splitsLetters(text) ? text : null;
}

/** The blobs `names` call in one `cat-file --batch`, in order (undefined: no such blob; null: bytes the house never writes), or null where git could not run. */
function batchBlobs(top: string, names: readonly string[], git: GitRun): (string | null | undefined)[] | null {
  const r = git(["cat-file", "--batch"], top, names.map((n) => `${n}\n`).join(""));
  if (r.code !== 0) return null;
  let at = 0;
  return names.map(() => {
    const end = r.stdout.indexOf("\n", at);
    const found = /^[0-9a-f]+ (\w+) (\d+)$/.exec(r.stdout.slice(at, end));
    at = end + 1;
    if (found === null) return undefined;
    const body = r.stdout.slice(at, at + Number(found[2]));
    at += body.length + 1;
    return found[1] === "blob" ? houseText(Buffer.from(body, "latin1")) : undefined;
  });
}

/** The port over whichever pool `rootOf` names for a file; a file in no pool with a `.git` spawns no git. */
function headsOver(rootOf: (at: string) => string | null, git: GitRun): BaseFromGit {
  // ONE PASS HOLDS BOTH, AND ITS END LETS BOTH GO: git's own object store keeps every commit's words, so the port holds no
  // window of its own; a pass holds only what its batch read, keyed by (commit, path), until the caller ends it.
  const commits = new Map<string, string | null>();
  const words = new Map<string, PoolHead | null>();
  const commitOf = (top: string): string | null => {
    let commit = commits.get(top);
    if (commit === undefined) {
      commits.set(top, commit = readGitHead(top));
    }
    return commit;
  };
  // One list per repository, for the commit HEAD last named.
  const listed = new Map<string, { readonly commit: string; readonly files: ReadonlySet<string> }>();
  /** Whether `commit` may hold `rel`: false where its list leaves the file out, true where git could not list it. */
  const mayHold = (top: string, commit: string, rel: string): boolean => {
    let list = listed.get(top);
    if (list?.commit !== commit) {
      const r = git(["ls-tree", "-r", "-z", "--name-only", commit], top, "");
      if (r.code !== 0) return true;
      listed.set(top, list = { commit, files: new Set(Buffer.from(r.stdout, "latin1").toString("utf8").split("\0")) });
    }
    return list.files.has(rel);
  };
  const placed = (file: string): { top: string; rel: string; commit: string; key: string } | null => {
    const at = resolve(file);
    const root = rootOf(at);
    if (root === null || !at.startsWith(root + sep) || !existsSync(join(root, ".git"))) return null;
    const place = placeUnder(root, at);
    const commit = place === null ? null : commitOf(place.top);
    return place === null || commit === null ? null : { ...place, commit, key: `${commit}:${place.rel}` };
  };
  const readInto = (top: string, keys: readonly string[]): void => {
    // The batch answers in the order it was asked, body then sidecar per key: a list, never a map keyed by name.
    const answered = batchBlobs(top, keys.flatMap((k) => [k, `${k}.meta`]), git);
    // A batch git could not run holds no verdict: the next read asks again.
    if (answered === null) return;
    keys.forEach((key, i) => {
      const [body, meta] = answered.slice(2 * i, 2 * i + 2);
      // One half nobody can read leaves the whole file unvouched.
      words.set(key, typeof body !== "string" || meta === null ? null : meta === undefined ? { body } : { body, meta });
    });
  };
  const port = (file: string): PoolHead | null => {
    const p = placed(file);
    if (p === null) return null;
    if (!words.has(p.key) && !mayHold(p.top, p.commit, p.rel)) return null;
    if (!words.has(p.key)) readInto(p.top, [p.key]);
    return words.get(p.key) ?? null;
  };
  return Object.assign(port, {
    prime(files: readonly string[]): void {
      const owed = new Map<string, string[]>();
      for (const file of files) {
        const p = placed(file);
        if (p === null || words.has(p.key)) continue;
        const keys = owed.get(p.top);
        if (keys === undefined) owed.set(p.top, [p.key]); else keys.push(p.key);
      }
      for (const [top, keys] of owed) readInto(top, keys);
    },
    endPass(): void { commits.clear(); words.clear(); },
  });
}

/** HEAD's words for files inside ONE pool. A pool with no `.git`, and a file outside it, read null and spawn no git. */
export function poolHeads(pool: string, git: GitRun = walledGit): BaseFromGit {
  const root = resolve(pool);
  return headsOver(() => root, git);
}

/**
 * HEAD's words for files inside ANY owner root of the house: a face's pool (`<root>/faces/<pet name>/`) or a realm's tree
 * (`<root>/realms/<pet name>/`), whose shared wikis rest there. The house root reads at each call (a house with none names no
 * tree); a file outside both reads null and spawns no git.
 */
export function ownerRootHeads(houseRoot: () => string | null, git: GitRun = walledGit): BaseFromGit {
  return headsOver((at) => {
    const root = houseRoot();
    if (root === null) return null;
    const [shelf, owner, ...inside] = relative(resolve(root), at).split(sep);
    return inside.length > 0 && (shelf === FACES_PROJECTION_DIR || shelf === REALMS_PROJECTION_DIR) ? join(resolve(root), shelf, owner!) : null;
  }, git);
}

/** How many commits of one path the base read walks back, newest first, looking for the base's bytes. */
export const POOL_BASE_DEPTH = 64;

export type PoolBase = { readonly text: string; readonly commit: string } | { readonly text: null; readonly why: string };

/**
 * THE BASE'S WORDS FROM THE FILE'S OWN GIT HISTORY: the blob of `file` at the newest commit (within `POOL_BASE_DEPTH`)
 * whose bytes hash to `baseDisk`, the disk side of the base the synced tree pinned. Clear text rests in the live wiki
 * and the operator's projected files alone (the synced tree holds hashes), so the base reads from the history the
 * projected file itself rests in: a face pool, a realm's tree, or any repository a mirror stands inside.
 */
export function basePoolText(file: string, baseDisk: string, git: GitRun = walledGit): PoolBase {
  const place = poolPlaceOf(file, git);
  if ("why" in place) return { text: null, why: place.why };
  const { top, rel } = place;
  const revs = git(["rev-list", "-n", String(POOL_BASE_DEPTH), "HEAD", "--", rel], top);
  const commits = revs.code === 0 ? revs.stdout.split("\n").map((l) => l.trim()).filter(Boolean) : [];
  if (commits.length === 0) return { text: null, why: `the pool's git holds no commit of ${rel}, so no base's words stand in clear` };
  for (const commit of commits) {
    const blob = blobAt(top, commit, rel, git);
    if (blob !== null && digestsEqual(contentHash(blob), baseDisk)) return { text: blob, commit };
  }
  return { text: null, why: `no commit of ${rel} in the pool's git (the newest ${commits.length}) holds the base's bytes` };
}
