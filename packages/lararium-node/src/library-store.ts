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
 * ── GIT HEADS SERVE, THE SHELF FILE PROJECTS ─────────────────────────────────────────────────────
 * Each index line pins its body: cid -> (realm, commit, path). Acquire commits the body into the realm's history and
 * names that commit; every body read (`readLibraryBody`, `readLibraryBlob`, the sleeping cast) takes the bytes out of the
 * realm's object store at that commit through `readGitBlobAt`, re-hashes them, and only then answers. The flat file at
 * `shelves/<kind>/<name>` stands as a projection a human reads with `cat`: a hand edit there drifts it, and a verify says
 * so; no read ever answers its bytes (lar:///ha.ka.ba/memory/rulings/library-shelves-project). The reader spawns no git, so
 * a CLI with no vessel standing reads the same way a vessel does (lar:///ha.ka.ba/memory/rulings/no-offline-container).
 *
 * ── VERIFY READS BYTES, NEVER RECORDS ────────────────────────────────────────────────────────────
 * A verify re-digests each body git holds against its index line's anchor: the one record a body cannot re-write by
 * rewriting itself, and then holds the projection to those bytes. A body standing on a shelf with no index line cannot
 * describe itself, and reads as a failure too.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import {
  LIBRARY_INDEX_PREFIX, isShelfKind, isShelfName, libraryIndexTitle, libraryRef, parseLibraryRef, parseShelfTable, renderShelfTable,
  shelfPath, type LibraryEntryMeta, type ShelfRests,
} from "@lararium/mesh/library-tier";
import { mediaTypeFromExt } from "@lararium/mesh/content-handle";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { kv, renderCarrier } from "./carrier-render.js";
import { larLibraryRoot, larRealmsHome } from "./vessel-paths.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { readGitBlobAt, readGitHead } from "./git-tree-reader.js";
import { poolGit } from "./pool-tree.js";

/** The realm the shelves rest in, by its pet name: the first segment of every pin an acquire writes. */
export const LIBRARY_REALM = "library";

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
 * Resolve a `library:` reference to a PATH, for a caller that opens files. `library:<kind>` answers its shelf directory;
 * `library:<kind>/<name>` and `library:<kind>/<cid>` answer one body's projection path, and only after git's bytes at the
 * pinned commit verify AND the projection there holds exactly those bytes: a caller handed a path reads what git serves.
 * Null when the value names no library reference at all.
 *
 * A body reference the index names nothing for, a line no commit pins, or bytes that disagree REFUSE: a caller that
 * resolves nothing MUST NOT fall back to a path of its own — that fallback lands a corpus somewhere nobody chose.
 */
export function resolveLibraryRef(ref: string): string | null {
  const parsed = parseLibraryRef(ref);
  if (parsed === null) return null;
  if (!("name" in parsed) && !("cid" in parsed)) return libraryShelfDir(parsed.kind);
  const read = readLibraryBody(ref);
  if (!existsSync(read.path)) throw new LibraryRefusal(`${ref}: git serves the body, and no projection stands at ${read.path}`);
  const projected = sha256HexBytesSync(readFileSync(read.path));
  if (projected !== read.meta.cid) throw new LibraryRefusal(`${ref}: the projection at ${read.path} digests ${projected}; git at ${read.meta.rests!.commit} carries ${read.meta.cid}`);
  return read.path;
}

/** What a body read answered: the bytes git serves, the index line they answer to, and where their projection rests. */
export interface LibraryBodyRead {
  readonly bytes: Uint8Array;
  readonly meta:  LibraryEntryMeta;
  /** The projection's path: where a human reads the body, never where a read takes it from. */
  readonly path:  string;
}

/**
 * THE COMMIT AT THE REALM'S HEAD, where it carries `cid` at the body's shelf path: read off disk with no git binary, so a
 * sleeping vessel's reader finds it the way a standing one does. Null where the head names no commit or holds other bytes there.
 */
function carriedAtHead(realms: string, kind: string, name: string, cid: string): ShelfRests | null {
  const realm = join(realms, LIBRARY_REALM);
  const commit = readGitHead(realm);
  if (commit === null) return null;
  const path = shelfPath(kind, name);
  try { return sha256HexBytesSync(readGitBlobAt(realm, commit, path)) === cid ? { realm: LIBRARY_REALM, commit, path } : null; }
  catch { return null; }
}

/**
 * Serve one line's bytes out of git: the realm's object store at the commit the line pins, re-hashed against the line's cid
 * before they answer. A line that names no commit reads by scan, at the realm's head, so no read refuses a line whose bytes a
 * commit already carries before a tend pins it. Refuses a line no commit carries (named, never pinned by the read), a store
 * that holds nothing at the pin, and bytes that miss the cid. Answers the pin it served from beside the bytes.
 */
function servePinned(meta: LibraryEntryMeta, ref: string, realms: string = larRealmsHome()): { bytes: Uint8Array; rests: ShelfRests } {
  const rests = meta.rests ?? carriedAtHead(realms, meta.kind, meta.name, meta.cid);
  if (!rests) throw new LibraryRefusal(`${ref}: the ${meta.kind} index line names no commit, and no commit at the library realm's head carries its bytes; \`lares library index\` tends every shelf, commits each body its line names and no commit holds, and pins every line`);
  if (!isShelfKind(rests.realm)) throw new LibraryRefusal(`${ref}: the pin names no realm pet name ("${rests.realm}")`);
  let bytes: Uint8Array;
  try { bytes = readGitBlobAt(join(realms, rests.realm), rests.commit, rests.path); }
  catch (err) { throw new LibraryRefusal(`${ref}: git serves nothing at ${rests.realm}@${rests.commit}:${rests.path} (${err instanceof Error ? err.message : String(err)})`); }
  const actual = sha256HexBytesSync(bytes);
  if (actual !== meta.cid) throw new LibraryRefusal(`${ref}: the bytes git holds at ${rests.commit}:${rests.path} digest ${actual}; the index line claims ${meta.cid}`);
  return { bytes, rests };
}

/** Find one body by its pet-name or cid reference, and serve its bytes from git at the commit its line pins. */
export function readLibraryBody(ref: string): LibraryBodyRead {
  const parsed = parseLibraryRef(ref);
  if (parsed === null || (!("name" in parsed) && !("cid" in parsed))) throw new LibraryRefusal(`${ref} names no body (library:<kind>/<name> or library:<kind>/<cid>)`);
  const entries = listShelf(parsed.kind);
  const meta = "name" in parsed ? entries.find((e) => e.name === parsed.name) : entries.find((e) => e.cid === parsed.cid);
  if (!meta) throw new LibraryRefusal(`${ref}: the ${parsed.kind} index names no such body`);
  const served = servePinned(meta, ref);
  return { bytes: served.bytes, meta: { ...meta, rests: served.rests }, path: join(libraryShelfDir(parsed.kind), meta.name) };
}

/**
 * The CAS face of the shelves, its realms home fixed when the reader forms: the bytes of the body any kind's index pins under
 * `cid`, served from git and re-hashed, or null where no pinned line names it or no pinned read verifies. The vessel hands
 * one to its record's `cas` (`makeNodeCasResolver`), so an island's `cas:want` reaches the same reader the CLI calls; it
 * serves no peer itself (the Pronaos holds that road).
 */
export function libraryBlobReader(realms: string): (cid: string) => Uint8Array | null {
  const indexDir = join(realms, LIBRARY_REALM, "bags", "library", ...LIBRARY_INDEX_PREFIX.slice("lar:///".length).split("/").filter(Boolean));
  return (cid) => {
    const want = cid.toLowerCase();
    let carriers: string[];
    try { carriers = readdirSync(indexDir).filter((n) => n.endsWith(".mem")).sort(); } catch { return null; }
    for (const carrier of carriers) {
      const kind = carrier.slice(0, -".mem".length);
      if (!isShelfKind(kind)) continue;
      let lines: ReturnType<typeof parseShelfTable>;
      try { lines = parseShelfTable(readFileSync(join(indexDir, carrier), "utf8")); } catch { continue; }
      for (const line of lines) {
        if (line.cid !== want) continue;
        const meta = { ...line, kind, mediaType: "" } as LibraryEntryMeta;
        try { return servePinned(meta, libraryRef(kind, line.name), realms).bytes; } catch { /* another line may pin the same bytes */ }
      }
    }
    return null;
  };
}

/** The bytes of the body any kind's index pins under `cid`, read under the house root standing now; null where none verifies. */
export function readLibraryBlob(cid: string): Uint8Array | null {
  return libraryBlobReader(larRealmsHome())(cid);
}

/** The commit that carries `cid` at the body's shelf path: the newest one touching that path whose bytes verify, or null. */
function pinOf(kind: string, name: string, cid: string): ShelfRests | null {
  const path = shelfPath(kind, name);
  const found = poolGit(larLibraryRoot(), ["rev-list", "-1", "HEAD", "--", path]);
  const commit = found.code === 0 ? found.out.trim() : "";
  if (commit === "") return null;
  try {
    return sha256HexBytesSync(readGitBlobAt(larLibraryRoot(), commit, path)) === cid ? { realm: LIBRARY_REALM, commit, path } : null;
  } catch { return null; }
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
 *
 * THE BODY COMMITS, THEN THE LINE PINS IT. The act commits the shelf path alone into the realm's history (the pool's own
 * hooks run), and the line names that commit; the index carrier stays for the realm's keep road to commit, since a carrier
 * cannot name the commit that holds itself. A realm with no git history refuses before anything moves.
 */
export function acquireIntoLibrary(sourcePath: string, opts: AcquireOptions): AcquireOutcome {
  const kind  = assertKind(opts.kind);
  const name  = basename(sourcePath);
  if (!isShelfName(name)) throw new LibraryRefusal(`"${name}" reads as no shelf name (one path segment, no leading dot)`);
  const realm = larLibraryRoot();
  if (!existsSync(join(realm, ".git"))) throw new LibraryRefusal(`the library realm at ${realm} holds no git history, and git serves every body; found it with \`lares surface init realm=${LIBRARY_REALM}\``);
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
  const held = standing === cid;
  if (!held) {
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(sourcePath, path);
  }
  const rel = shelfPath(kind, name);
  const added = poolGit(realm, ["add", "--", rel]);
  if (added.code !== 0) throw new LibraryRefusal(`git add ${rel} in the library realm answered ${added.code}: ${added.err.trim()}`);
  if (poolGit(realm, ["diff", "--cached", "--quiet", "--", rel]).code !== 0) {
    const done = poolGit(realm, ["commit", "-q", "-m", `lar:///library.acquires.a-body/${kind} — ${name} rests on its shelf, and git serves it`, "--", rel]);
    if (done.code !== 0) throw new LibraryRefusal(`the library realm refused the commit of ${rel}: ${(done.err || done.out).trim()}`);
  }
  const rests = pinOf(kind, name, cid);
  if (!rests) throw new LibraryRefusal(`library:${kind}/${name}: no commit in the realm carries these bytes at ${rel}`);
  const meta: LibraryEntryMeta = {
    cid, name, kind, size: bytes.byteLength,
    mediaType: mediaTypeFromExt(ext),
    integrity: niUriSha256FromHex(cid),
    rests,
    ...(origin  ? { origin }  : {}),
    ...(licence ? { licence } : {}),
  };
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
      ...(r.rests ? { rests: r.rests } : {}),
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
 * Serve every body one kind's index names out of git, re-digest it against its line's anchor and byte count, then hold the
 * projection on the shelf to those bytes — and flag every file on the shelf no line describes.
 */
export function verifyShelf(kind: string): LibraryVerdict[] {
  const dir     = libraryShelfDir(kind);
  const entries = listShelf(kind);
  const out: LibraryVerdict[] = [];
  for (const meta of entries) {
    const v = { kind, name: meta.name, cid: meta.cid };
    let bytes: Uint8Array;
    let rests: ShelfRests;
    try { ({ bytes, rests } = servePinned(meta, libraryRef(kind, meta.name))); }
    catch (err) { out.push({ ...v, ok: false, why: err instanceof Error ? err.message : String(err) }); continue; }
    if (bytes.byteLength !== meta.size) { out.push({ ...v, ok: false, why: `${bytes.byteLength} bytes — the index claims ${meta.size}` }); continue; }
    const body = join(dir, meta.name);
    if (!existsSync(body)) { out.push({ ...v, ok: false, why: "git serves the body, and its projection does not stand on the shelf" }); continue; }
    const projected = sha256HexBytesSync(readFileSync(body));
    if (projected !== meta.cid) out.push({ ...v, ok: false, why: `the projection digests ${projected} — git at ${rests.commit} carries ${meta.cid}` });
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
 * folder, or to `out` when the operator names another path. Each UNPINNED line takes the newest commit that carries its
 * bytes at its shelf path, where one stands; a pinned line keeps its commit. Answers the path written.
 */
export function writeLibraryIndex(kind: string, out?: string): string {
  const path = out ?? libraryIndexPath(kind);
  const lines = listShelf(kind).map((e) => {
    if (e.rests) return e;
    const rests = pinOf(kind, e.name, e.cid);
    return rests ? { ...e, rests } : e;
  });
  writeIndexCarrier(kind, lines, path);
  return path;
}

/** What one tend found and did on one shelf. Each list names bodies by their pet-names, ascending. */
export interface ShelfTend {
  readonly kind:      string;
  /** Lines that named no commit and now name the one carrying their bytes. */
  readonly pinned:    readonly string[];
  /** Of those, the bodies no commit carried until the tend's body commit took them in: named, so no line pins silently. */
  readonly bodied:    readonly string[];
  /** Bodies git serves whose projection had left the shelf, written back from git. */
  readonly projected: readonly string[];
  /** Projections a hand changed: left as the hand left them, named so a person acquires or restores. */
  readonly drift:     readonly string[];
  /** Files on the shelf no line describes. */
  readonly unindexed: readonly string[];
  /** Lines whose body neither git nor the shelf holds. */
  readonly orphans:   readonly string[];
  /** Lines that stay unpinned: the tend's body commit refused, so their bytes rest on the shelf in no commit. */
  readonly unpinned:  readonly string[];
  /** Pinned lines git serves no verified bytes for, each with what disagreed. */
  readonly broken:    readonly { readonly name: string; readonly why: string }[];
}

export interface LibraryTendReading {
  readonly kinds:     readonly ShelfTend[];
  /** The last commit the tend made (the index, after any body commit), or null where nothing moved. */
  readonly committed: string | null;
  /** Why the tend did nothing at all, where it did nothing by name. */
  readonly why?:      string;
}

/**
 * TEND THE LIBRARY: scan every shelf the realm holds (each `shelves/<kind>/` dir and each kind's index carrier, read off the
 * disk and never off a list in code), and for each kind pin the lines that name no commit to the commit carrying their bytes,
 * verify every pinned line against the bytes git serves, project back each body whose shelf file left, and name what no
 * act may decide alone: a hand-edited projection, a file no line describes, a line no body answers. A body its line names and
 * no commit holds commits first, named in `bodied` so no line pins silently; the index carriers it re-renders then commit once, under the realm's own hooks, and only
 * where a byte moved; a second tend over a tended realm moves nothing and commits nothing. The vessel runs it at each stand beside the pools' heal, so a raise tends the live library
 * with no hand.
 */
export function tendLibrary(): LibraryTendReading {
  const realm = larLibraryRoot();
  if (!existsSync(join(realm, ".git"))) return { kinds: [], committed: null, why: `the library realm at ${realm} holds no git history; the pools' heal founds it` };
  const kinds: ShelfTend[] = [];
  const moved: string[] = [];
  const shelves = listShelves();
  // THE BODIES COMMIT FIRST: a line whose bytes rest on the shelf and in no commit takes its body into one commit under the
  // realm's hooks, so the index pass below pins it. A line cannot name the commit that holds itself, so where a body moved the
  // tend makes two commits, the bodies then the index; where none did, the index commit stands alone.
  const looseByKind = new Map(shelves.map((kind) => [kind, listShelf(kind).filter((meta) => {
    if (meta.rests || pinOf(kind, meta.name, meta.cid)) return false;
    const body = join(libraryShelfDir(kind), meta.name);
    return existsSync(body) && sha256HexBytesSync(readFileSync(body)) === meta.cid;
  }).map((meta) => meta.name)]));
  const loose = shelves.flatMap((kind) => looseByKind.get(kind)!.map((name) => shelfPath(kind, name)));
  let bodies: string | null = null;
  if (loose.length > 0) {
    const added = poolGit(realm, ["add", "--", ...loose]);
    if (added.code !== 0) return { kinds: [], committed: null, why: `git add of the loose bodies answered ${added.code}: ${added.err.trim()}` };
    const done = poolGit(realm, ["commit", "-q", "-m", "lar:///library.tends.its-shelves/bodies — each body its index names and no commit held rests in the realm's history", "--", ...loose]);
    if (done.code !== 0) return { kinds: [], committed: null, why: `the library realm refused the tend's body commit: ${(done.err || done.out).trim()}` };
    bodies = poolGit(realm, ["rev-parse", "HEAD"]).out.trim();
  }
  for (const kind of shelves) {
    const dir = libraryShelfDir(kind);
    const t = { pinned: [] as string[], bodied: [] as string[], projected: [] as string[], drift: [] as string[], unindexed: [] as string[], orphans: [] as string[], unpinned: [] as string[], broken: [] as { name: string; why: string }[] };
    const lines = listShelf(kind).map((meta) => {
      const body = join(dir, meta.name);
      const rests = meta.rests ?? pinOf(kind, meta.name, meta.cid);
      if (!rests) {
        (existsSync(body) && sha256HexBytesSync(readFileSync(body)) === meta.cid ? t.unpinned : t.orphans).push(meta.name);
        return meta;
      }
      if (!meta.rests) t.pinned.push(meta.name);
      if (!meta.rests && looseByKind.get(kind)!.includes(meta.name)) t.bodied.push(meta.name);
      const pinned = { ...meta, rests };
      let bytes: Uint8Array;
      try { bytes = servePinned(pinned, libraryRef(kind, meta.name)).bytes; }
      catch (err) { t.broken.push({ name: meta.name, why: err instanceof Error ? err.message : String(err) }); return pinned; }
      if (!existsSync(body)) {
        mkdirSync(dir, { recursive: true });
        atomicWriteFileSync(body, bytes);
        t.projected.push(meta.name);
      } else if (sha256HexBytesSync(readFileSync(body)) !== meta.cid) t.drift.push(meta.name);
      return pinned;
    });
    if (existsSync(dir)) {
      const named = new Set(lines.map((e) => e.name));
      for (const n of readdirSync(dir).sort()) if (!named.has(n) && statSync(join(dir, n)).isFile()) t.unindexed.push(n);
    }
    const path = libraryIndexPath(kind);
    const was = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (lines.length > 0 || was !== null) {
      const now = renderLibraryIndex(kind, lines);
      if (now !== was) { writeIndexCarrier(kind, lines, path); moved.push(path); }
    }
    kinds.push({ kind, ...t });
  }
  if (moved.length === 0) return { kinds, committed: bodies };
  const rel = moved.map((p) => relative(realm, p));
  const added = poolGit(realm, ["add", "--", ...rel]);
  if (added.code !== 0) return { kinds, committed: bodies, why: `git add in the library realm answered ${added.code}: ${added.err.trim()}` };
  if (poolGit(realm, ["diff", "--cached", "--quiet", "--", ...rel]).code === 0) return { kinds, committed: bodies };
  const done = poolGit(realm, ["commit", "-q", "-m", "lar:///library.tends.its-shelves/index — each shelf's index pins its bodies to the commits that carry them", "--", ...rel]);
  if (done.code !== 0) return { kinds, committed: bodies, why: `the library realm refused the tend's commit: ${(done.err || done.out).trim()}` };
  return { kinds, committed: poolGit(realm, ["rev-parse", "HEAD"]).out.trim() };
}
