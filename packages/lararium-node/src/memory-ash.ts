/**
 * memory-ash — THE ASH BEFORE ANY BURN (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/ash, backlog wave
 * `memory-stage-ash-restore`).
 *
 * THE PIN: a disposal first writes its manifest (each record's title, whole fields and content hash, the slug and the tests that
 * prove the restore) into the face's projection git as one commit under `lar:///memory.ash.pins/<slug>`, its body naming every
 * TITLE and TEST, and tags that revision `ash/<slug>`. The tag holds the revision as a retention root: ordinary cleanup keeps it
 * reachable, where a branch moves and a bare object hash proves nothing. The pin refuses where the projection holds uncommitted
 * changes, since the ash commit would sweep them in under a disposal's name; a sitting's close commits them first.
 *
 * ISLAND AND CAPABILITY: the pin runs where the projection git stands, on the host that holds the pool (a git run in the face's
 * pool root). The records it captures come off the engine's read; the restore writes back through the engine. No organ here
 * places itself by TW5's node/browser axis.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runGit, type GitRun } from "./watch-core.js";

/** The subject every ash pin commits under: it names the slug, never a face. */
export const ASH_SUBJECT_PREFIX = "lar:///memory.ash.pins/";
/** The pool-relative folder the manifests stand in, outside every watched plane (no ingest reads them back as records). */
export const ASH_DIR = "ash";
/** The tag namespace that roots each ash revision. */
export const ASH_TAG_PREFIX = "ash/";

type Fields = Readonly<Record<string, unknown>>;

export interface AshRecord {
  readonly title: string;
  readonly fields: Fields;
  /** sha256 over the record's canonical fields (`recordHash`). */
  readonly hash: string;
}

export interface AshManifest {
  readonly slug: string;
  readonly tests: readonly string[];
  readonly records: readonly AshRecord[];
}

export type AshFault = { readonly ok: false; readonly code: string; readonly detail: string; readonly cure: string };
export type PinReading = { readonly ok: true; readonly sha: string; readonly path: string; readonly tag: string } | AshFault;

const SLUG = /^[a-z0-9][a-z0-9.-]{0,79}$/;

/** The canonical byte form of a field set: keys sorted, values as they stand. */
export function canonicalFields(fields: Fields): string {
  return JSON.stringify(Object.keys(fields).sort().map((key) => [key, fields[key]]));
}

/** The content hash a record carries into its ash and back out of it. */
export const recordHash = (fields: Fields): string => `sha256-${createHash("sha256").update(canonicalFields(fields)).digest("hex")}`;

/** The manifest a disposal pins: a slug, the tests that prove its restore, and each record whole with its hash. */
export function ashManifest(slug: string, records: ReadonlyArray<{ title: string; fields: Fields }>, tests: readonly string[]): AshManifest {
  if (!SLUG.test(slug)) throw new Error(`ash-slug-malformed: "${slug}" (a slug reads lowercase letters, digits, dots and hyphens, 80 at most)`);
  if (tests.length === 0) throw new Error("ash-untested: an ash names the tests that prove its restore (tests=<path>…)");
  if (records.length === 0) throw new Error("ash-empty: an ash names one record at least");
  return { slug, tests: [...tests], records: records.map(({ title, fields }) => ({ title, fields: { ...fields }, hash: recordHash(fields) })) };
}

/** The manifest's pool-relative path. */
export const ashPath = (slug: string): string => `${ASH_DIR}/${slug}.json`;

const fault = (code: string, detail: string, cure: string): AshFault => ({ ok: false, code, detail, cure });
const firstLine = (s: string): string => s.split("\n").find((l) => l.trim() !== "")?.trim() ?? "git answered nothing";

/**
 * THE PIN BEFORE THE ASH: refuse an unhistoried pool, a taken slug, or a projection holding uncommitted changes; else write the
 * manifest, commit it alone under the ash subject (the pool's own hooks run, never skipped) and tag the revision.
 */
export function pinAsh(pool: string, manifest: AshManifest, git: GitRun = runGit): PinReading {
  if (!existsSync(join(pool, ".git"))) return fault("no-pool-history", `${pool} holds no git history`, "lares surface init (it founds the pool's history)");
  const tag = `${ASH_TAG_PREFIX}${manifest.slug}`;
  if (git(["rev-parse", "-q", "--verify", `refs/tags/${tag}`], pool).code === 0) {
    return fault("ash-slug-taken", `the tag ${tag} already roots an ash`, `name a fresh slug, or restore from that one (restoreAsh slug=${manifest.slug})`);
  }
  const status = git(["status", "--porcelain", "--untracked-files=all"], pool);
  if (status.code !== 0) return fault("pool-unread", firstLine(status.stderr), `git -C ${pool} status`);
  const moved = status.stdout.split("\n").filter((l) => l.trim() !== "").map((l) => l.slice(3));
  if (moved.length > 0) {
    return fault("projection-uncommitted", `${moved.length} uncommitted path(s) the ash would sweep in: ${moved.slice(0, 5).join(", ")}${moved.length > 5 ? ", …" : ""}`,
      "close the sitting first (vault lock commits the watched planes), then pin the ash");
  }
  const path = ashPath(manifest.slug);
  mkdirSync(join(pool, ASH_DIR), { recursive: true });
  writeFileSync(join(pool, path), `${JSON.stringify(manifest, null, 1)}\n`);
  const added = git(["add", "--", path], pool);
  if (added.code !== 0) return fault("ash-commit-refused", firstLine(added.stderr), `git -C ${pool} add ${path}`);
  const body = [
    ...manifest.records.map((r) => `TITLE ${r.title} ${r.hash}`),
    ...manifest.tests.map((t) => `TEST ${t}`),
  ].join("\n");
  const subject = `${ASH_SUBJECT_PREFIX}${manifest.slug} — the ash of ${manifest.records.length} record(s), pinned before any burn`;
  const done = git(["commit", "-q", "-m", subject, "-m", body, "--", path], pool);
  if (done.code !== 0) return fault("ash-commit-refused", firstLine(done.stderr || done.stdout), `git -C ${pool} commit (the pool's hooks named the refusal)`);
  const sha = git(["rev-parse", "HEAD"], pool).stdout.trim();
  const tagged = git(["tag", tag, sha], pool);
  if (tagged.code !== 0) return fault("ash-root-refused", firstLine(tagged.stderr), `git -C ${pool} tag ${tag} ${sha}`);
  return { ok: true, sha, path, tag };
}
