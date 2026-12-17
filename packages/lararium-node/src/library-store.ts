/**
 * library-store — the node-fs shore for the ACQUIRED shelves: take a body in, keep it readable, verify it back,
 * and answer a reference by the file's pet-name or by its cid.
 *
 * The pure half (the layout law, the reference grammar, the index table) lives in `@lararium/mesh`'s
 * library-tier. This is the disk: where the shelves stand, how a body enters one, and what a verify reads.
 *
 * ── THE LIBRARY RESTS AS A REALM ─────────────────────────────────────────────────────────────────
 * `library` names one realm by its pet name: `<root>/realms/library/`, a git pool the house's own keep road
 * commits and pushes (lar:///ha.ka.ba/memory/rulings/library-rests-as-a-realm). Bodies rest on
 * `shelves/<kind>/<name>` as ordinary files; each kind's index carrier rests in the realm's bag folder
 * (`bags/library/ha.ka.ba/lares/library/<kind>.mem`), which the bag-leaf pour brings into the canon bag
 * `lar:///ha.ka.ba/bags/library`. No env override re-sites it: the house root alone names where it stands.
 *
 * ── ACQUIRING MOVES, IT DOES NOT COPY (by default) ───────────────────────────────────────────────
 * The point of the act is to get a body OUT of a tracked SDM tree. A copy leaves the original exactly where it
 * does the harm, so `acquire` MOVES and says so; `keep=true` exists for a source the operator does not own.
 *
 * ── VERIFY READS BYTES, NEVER RECORDS ────────────────────────────────────────────────────────────
 * A verify re-digests each body and checks it against its index line's anchor: the one record a body cannot
 * re-write by being re-written. A body standing on a shelf with no index line cannot describe itself, and
 * reads as a failure too.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import {
  LIBRARY_INDEX_PREFIX, isShelfKind, isShelfName, libraryIndexTitle, libraryRef, parseLibraryRef, parseShelfTable, renderShelfTable,
  type LibraryEntryMeta,
} from "@lararium/mesh/library-tier";
import { mediaTypeFromExt } from "@lararium/mesh/content-handle";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { kv, renderCarrier } from "./carrier-render.js";
import { larLibraryRoot } from "./vessel-paths.js";
import { atomicWriteFileSync } from "./fs-atomic.js";

/** A library act the shelf refuses by name: an unsafe kind or name, a body that disagrees with its index line. */
export class LibraryRefusal extends Error {
  override readonly name = "LibraryRefusal";
}

/** `<realm>/shelves` — every kind's shelf of bodies. */
export function libraryShelvesHome(): string {
  return join(larLibraryRoot(), "shelves");
}

/** `<realm>/bags/library` — the realm's bag folder, poured into the canon bag `lar:///ha.ka.ba/bags/library`. */
export function libraryBagHome(): string {
  return join(larLibraryRoot(), "bags", "library");
}

function assertKind(kind: string): string {
  if (!isShelfKind(kind)) throw new LibraryRefusal(`"${kind}" names no shelf kind (one lowercase segment, no separators)`);
  return kind;
}

/** Where one kind's bodies stand. */
export function libraryShelfDir(kind: string): string {
  return join(libraryShelvesHome(), assertKind(kind));
}

/** Where every kind's index carrier stands: the realm's bag folder at the index titles' own path. */
export function libraryIndexHome(): string {
  return join(libraryBagHome(), ...LIBRARY_INDEX_PREFIX.slice("lar:///".length).split("/").filter(Boolean));
}

/** Where one kind's index carrier stands. */
export function libraryIndexPath(kind: string): string {
  return join(libraryIndexHome(), `${assertKind(kind)}.mem`);
}

/** What a body path read: the body, and the index line it answers to. */
export interface LibraryBodyRead {
  readonly path: string;
  readonly meta: LibraryEntryMeta;
}

/**
 * Resolve a `library:` reference. `library:<kind>` answers its shelf directory; `library:<kind>/<name>` and
 * `library:<kind>/<cid>` answer one body's path, found through the kind's index and re-digested against its
 * index line before the answer goes out. Null when the value names no library reference at all.
 *
 * A body reference the index names nothing for, or whose bytes disagree with their line, REFUSES: a caller that
 * resolves nothing MUST NOT fall back to a path of its own — that fallback is how a corpus ends up somewhere
 * nobody chose.
 */
export function resolveLibraryRef(ref: string): string | null {
  const parsed = parseLibraryRef(ref);
  if (parsed === null) return null;
  if (!("name" in parsed) && !("cid" in parsed)) return libraryShelfDir(parsed.kind);
  return readLibraryBody(ref).path;
}

/** Find and re-check one body by its pet-name or cid reference. */
export function readLibraryBody(ref: string): LibraryBodyRead {
  const parsed = parseLibraryRef(ref);
  if (parsed === null || (!("name" in parsed) && !("cid" in parsed))) throw new LibraryRefusal(`${ref} names no body (library:<kind>/<name> or library:<kind>/<cid>)`);
  const entries = listShelf(parsed.kind);
  const meta = "name" in parsed ? entries.find((e) => e.name === parsed.name) : entries.find((e) => e.cid === parsed.cid);
  if (!meta) throw new LibraryRefusal(`${ref}: the ${parsed.kind} index names no such body`);
  const path = join(libraryShelfDir(parsed.kind), meta.name);
  if (!existsSync(path)) throw new LibraryRefusal(`${ref}: the index names ${meta.name}, and no body stands on the shelf`);
  const actual = sha256HexBytesSync(readFileSync(path));
  if (actual !== meta.cid) throw new LibraryRefusal(`${ref}: the body's bytes digest ${actual}; its index line claims ${meta.cid}`);
  return { path, meta };
}

/** What an acquire did. `moved` names whether the source left its old home — the reason to run this at all. */
export interface AcquireOutcome {
  readonly meta:  LibraryEntryMeta;
  readonly path:  string;
  /** True when the same bytes already stood under this name — a re-acquire the caller should see, not a write. */
  readonly held:  boolean;
  readonly moved: boolean;
}

export interface AcquireOptions {
  readonly kind:     string;
  readonly origin?:  string | undefined;
  readonly licence?: string | undefined;
  /** Leave the source where it stands. Default MOVES, because moving is the point. */
  readonly keep?:    boolean;
}

/**
 * Take one body onto its kind's shelf at `shelves/<kind>/<name>` and upsert its line in the kind's index.
 *
 * IDEMPOTENT BY CONTENT. The same bytes under the same name land nothing new. A DIFFERENT body under a name the
 * shelf already holds refuses: a pet-name answers one body, and a silent overwrite would leave every reference to
 * it reading other bytes.
 */
export function acquireIntoLibrary(sourcePath: string, opts: AcquireOptions): AcquireOutcome {
  const kind  = assertKind(opts.kind);
  const name  = basename(sourcePath);
  if (!isShelfName(name)) throw new LibraryRefusal(`"${name}" reads as no shelf name (one path segment, no leading dot)`);
  const bytes = readFileSync(sourcePath);
  const cid   = sha256HexBytesSync(bytes);
  const ext   = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  const path  = join(libraryShelfDir(kind), name);

  const standing = existsSync(path) ? sha256HexBytesSync(readFileSync(path)) : null;
  if (standing !== null && standing !== cid) {
    throw new LibraryRefusal(`library:${kind}/${name} already holds other bytes (${standing}); acquire this body under its own name`);
  }
  const prior = listShelf(kind).find((e) => e.name === name);
  const origin  = opts.origin  ?? prior?.origin;
  const licence = opts.licence ?? prior?.licence;
  const meta: LibraryEntryMeta = {
    cid, name, kind, size: bytes.byteLength,
    mediaType: mediaTypeFromExt(ext),
    integrity: niUriSha256FromHex(cid),
    ...(origin  ? { origin }  : {}),
    ...(licence ? { licence } : {}),
  };

  const held = standing === cid;
  if (!held) {
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(sourcePath, path);
  }
  const entries = new Map(listShelf(kind).map((e) => [e.name, e]));
  entries.set(name, meta);
  writeIndexCarrier(kind, [...entries.values()], libraryIndexPath(kind));

  // The MOVE completes after the body stands safely on the shelf — never before, so a failure mid-act leaves
  // the operator with the original rather than with neither.
  const moved = opts.keep !== true;
  if (moved) rmSync(sourcePath, { force: true });
  return { meta, path, held, moved };
}

/** Every kind the realm holds — a shelf directory or an index carrier names it — ascending. */
export function listShelves(): string[] {
  const kinds = new Set<string>();
  const shelves = libraryShelvesHome();
  if (existsSync(shelves)) {
    for (const n of readdirSync(shelves)) if (isShelfKind(n) && statSync(join(shelves, n)).isDirectory()) kinds.add(n);
  }
  const indexDir = libraryIndexHome();
  if (existsSync(indexDir)) {
    for (const n of readdirSync(indexDir)) {
      const kind = n.endsWith(".mem") ? n.slice(0, -".mem".length) : "";
      if (isShelfKind(kind) && statSync(join(indexDir, n)).isFile()) kinds.add(kind);
    }
  }
  return [...kinds].sort();
}

/** Every body one kind's index names, ascending by name. An absent index reads an empty shelf. */
export function listShelf(kind: string): LibraryEntryMeta[] {
  const path = libraryIndexPath(kind);
  if (!existsSync(path)) return [];
  return parseShelfTable(readFileSync(path, "utf8")).map((r) => {
    const ext = r.name.includes(".") ? r.name.slice(r.name.lastIndexOf(".")) : "";
    return {
      cid: r.cid, name: r.name, kind, size: r.size, mediaType: mediaTypeFromExt(ext), integrity: r.integrity,
      ...(r.origin ? { origin: r.origin } : {}), ...(r.licence ? { licence: r.licence } : {}),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** What a verify found about one body. */
export interface LibraryVerdict {
  readonly kind: string;
  readonly name: string;
  readonly cid:  string;
  readonly ok:   boolean;
  /** Absent when it verified; otherwise what disagreed. */
  readonly why?: string;
}

/**
 * Re-digest every body one kind's index names against its line's anchor and byte count — and flag every file on
 * the shelf no line describes.
 */
export function verifyShelf(kind: string): LibraryVerdict[] {
  const dir     = libraryShelfDir(kind);
  const entries = listShelf(kind);
  const out: LibraryVerdict[] = [];
  for (const meta of entries) {
    const v = { kind, name: meta.name, cid: meta.cid };
    const body = join(dir, meta.name);
    if (!existsSync(body)) { out.push({ ...v, ok: false, why: "the index names a body that does not stand on the shelf" }); continue; }
    const bytes  = readFileSync(body);
    const actual = sha256HexBytesSync(bytes);
    if (actual !== meta.cid) out.push({ ...v, ok: false, why: `bytes digest ${actual} — the index claims ${meta.cid}` });
    else if (bytes.byteLength !== meta.size) out.push({ ...v, ok: false, why: `${bytes.byteLength} bytes — the index claims ${meta.size}` });
    else out.push({ ...v, ok: true });
  }
  if (existsSync(dir)) {
    const named = new Set(entries.map((e) => e.name));
    for (const n of readdirSync(dir).sort()) {
      if (named.has(n) || !statSync(join(dir, n)).isFile()) continue;
      out.push({ kind, name: n, cid: "", ok: false, why: "no index line describes this body — the body cannot describe itself" });
    }
  }
  return out;
}

/**
 * Render a kind's INDEX carrier — the human-readable table that says what the shelf holds and how to verify it,
 * with no path riding in it — through tw5's own canonical render (`carrier-render.ts`).
 */
function renderLibraryIndex(kind: string, entries: readonly LibraryEntryMeta[]): string {
  const total = entries.reduce((n, e) => n + e.size, 0);
  const body = [
    "```toml meta",
    kv("bytes", String(total)),
    kv("entries", String(entries.length)),
    kv("kind", kind),
    "```",
    "",
    `! Library — ${kind}`,
    "",
    "The ACQUIRED bodies this shelf holds. ''The bytes rest on the library realm's shelf'' —",
    `\`shelves/${kind}/<name>\`, never in a tracked SDM tree — ''and this index travels with them'': a reader`,
    "learns what the shelf holds, and how to verify it, without holding it.",
    "",
    "Each line carries the RFC-6920 anchor a stranger checks with no tooling of ours.",
    "",
    renderShelfTable(entries),
    "",
    `Reference this shelf as \`${libraryRef(kind)}\`, one body as \`${libraryRef(kind, "<name>")}\` or by its cid — a name that travels, never a path.`,
  ].join("\n");
  return renderCarrier(libraryIndexTitle(kind), body);
}

function writeIndexCarrier(kind: string, entries: readonly LibraryEntryMeta[], path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  atomicWriteFileSync(path, renderLibraryIndex(kind, entries));
}

/**
 * Re-render a kind's index carrier through the canonical door, from its own lines — in place in the realm's bag
 * folder, or to `out` when the operator names another path. Answers the path written.
 */
export function writeLibraryIndex(kind: string, out?: string): string {
  const path = out ?? libraryIndexPath(kind);
  writeIndexCarrier(kind, listShelf(kind), path);
  return path;
}
