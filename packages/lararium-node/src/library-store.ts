/**
 * library-store — the node-fs shore for the ACQUIRED shelves: take a body in, keep it readable, verify it back,
 * and answer a reference by the file's pet-name or by its cid.
 *
 * The pure half (the layout law, the reference grammar, the catalogue) lives in `@lararium/mesh`'s
 * library-tier. This is the disk: where the shelves stand, how a body enters one, and what a verify reads.
 *
 * ── THE LIBRARY RESTS AS A REALM ─────────────────────────────────────────────────────────────────
 * `library` names one realm by its pet name: `<root>/realms/library/`, a git pool the house's own keep road
 * commits and pushes (lar:///ha.ka.ba/memory/rulings/library-rests-as-a-realm). Bodies rest on
 * `shelves/<custody>/<content>/<name>` as ordinary files; each shelf's catalogue, one entry per body, rests at
 * `catalogues/<custody>/<content>.json`; and its index carrier, a short page naming that catalogue by its anchor, rests in the
 * realm's bag folder (`bags/library/ha.ka.ba/lares/library/<custody>/<content>.mem`), which the bag-leaf pour brings into the canon
 * bag `lar:///ha.ka.ba/bags/library`. No env override re-sites it: the house root alone names where it stands.
 *
 * ── ACQUIRING MOVES, IT DOES NOT COPY (by default) ───────────────────────────────────────────────
 * The point of the act is to get a body OUT of a tracked SDM tree. A copy leaves the original exactly where it
 * does the harm, so `acquire` MOVES and says so; `keep=true` exists for a source the operator does not own.
 *
 * ── GIT HEADS SERVE, THE SHELF FILE PROJECTS ─────────────────────────────────────────────────────
 * Each index line pins its body: cid -> (realm, commit, path). Acquire commits the body into the realm's history and
 * names that commit; every body read (`readLibraryBody`, `readLibraryBlob`, the sleeping cast) takes the bytes out of the
 * realm's object store at that commit through `readGitBlobAt`, re-hashes them, and only then answers. The flat file at
 * `shelves/<custody>/<content>/<name>` stands as a projection a human reads with `cat`: a hand edit there drifts it, and a verify says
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

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import {
  LIBRARY_INDEX_PREFIX, catalogueCidOf, cataloguePath, cidFromAnchor, isCatalogueField, isShelfKind, isShelfName, isShelfSegment, isStandingKind, libraryIndexTitle, libraryRef,
  parseLibraryRef, parseShelfCatalogue, renderCatalogueMeta, renderIndexPage, renderShelfCatalogue, shelfMediaType, shelfPath,
  type LibraryEntryMeta, type LibraryRef, type ShelfIndexLine, type ShelfIndexReading, type ShelfRests,
} from "@lararium/mesh/library-tier";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { kv, renderCarrier } from "./carrier-render.js";
import { larLibraryRoot, larRealmsHome } from "./vessel-paths.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { gitBlobWalker, readGitBlobAt, readGitHead, type GitBlobAt } from "./git-tree-reader.js";
import { poolGit } from "./pool-tree.js";

/** The realm the shelves rest in, by its pet name: the first segment of every pin an acquire writes. */
export const LIBRARY_REALM = "library";

/** A library act the shelf refuses by name: an unsafe kind or name, a body that disagrees with its index line. */
export class LibraryRefusal extends Error {
  override readonly name = "LibraryRefusal";
  constructor(readonly code: string, message: string) { super(message); }
}

/** `<realm>/shelves` — every kind's shelf of bodies. */
export function libraryShelvesHome(): string {
  return join(larLibraryRoot(), "shelves");
}

/** `<realm>/bags/library` — the realm's bag folder, poured into the canon bag `lar:///ha.ka.ba/bags/library`. */
export function libraryBagHome(): string {
  return join(larLibraryRoot(), "bags", "library");
}

/** The kind a body may land on: `<custody>/<content>`. */
function assertKind(kind: string): string {
  if (!isShelfKind(kind)) throw new LibraryRefusal("library-kind-malformed", `"${kind}" names no shelf a body lands on: a shelf reads <custody>/<content>, two lowercase path segments (oracles/e-jing, glyphs/game-icons)`);
  return kind;
}

/** The kind a read may open: a landing kind, or one folder that awaits its custody. */
function assertStanding(kind: string): string {
  if (!isStandingKind(kind)) throw new LibraryRefusal("library-kind-malformed", `"${kind}" names no shelf: a shelf reads <custody>/<content>, two lowercase path segments`);
  return kind;
}

/** Where one shelf's bodies stand. */
export function libraryShelfDir(kind: string): string {
  return join(libraryShelvesHome(), ...assertStanding(kind).split("/"));
}

/** Where every kind's index carrier stands: the realm's bag folder at the index titles' own path. */
export function libraryIndexHome(): string {
  return join(libraryBagHome(), ...LIBRARY_INDEX_PREFIX.slice("lar:///".length).split("/").filter(Boolean));
}

/** Where one kind's index carrier stands. */
export function libraryIndexPath(kind: string): string {
  return join(libraryIndexHome(), `${assertStanding(kind)}.mem`);
}

/** Where one kind's catalogue stands. */
export function libraryCataloguePath(kind: string): string {
  return join(larLibraryRoot(), cataloguePath(assertStanding(kind)));
}

/** Every file a kind's index rests as: its page, its catalogue, and the plugin fields beside that. */
const indexFiles = (kind: string): readonly string[] => [libraryIndexPath(kind), libraryCataloguePath(kind), `${libraryCataloguePath(kind)}.meta`];

/** Read a shelf's catalogue off disk; a page without its catalogue refuses. */
function readIndexFiles(page: string, catalogue: string, kind: string): ShelfIndexReading | null {
  if (existsSync(catalogue)) {
    const read = parseShelfCatalogue(readFileSync(catalogue, "utf8"));
    if (!read) throw new LibraryRefusal("library-catalogue-unread", `the ${kind} catalogue at ${catalogue} holds no plugin's JSON; the realm's git holds the one it committed`);
    return read;
  }
  if (!existsSync(page)) return null;
  throw new LibraryRefusal("library-catalogue-absent", `the ${kind} index has no catalogue at ${catalogue}; the realm's git holds the one it committed`);
}

/**
 * THE DISK SETTLES THE ONE REFERENCE TWO SHELVES COULD SPELL: `library:<one>/<lowercase-name>` reads as the shelf
 * `<one>/<lowercase-name>`, unless no such shelf stands and the one-folder shelf `<one>` indexes a body by that name.
 */
function readRef(ref: string): LibraryRef | null {
  const parsed = parseLibraryRef(ref);
  if (parsed === null || "name" in parsed || "cid" in parsed || !isShelfKind(parsed.kind)) return parsed;
  if (existsSync(libraryIndexPath(parsed.kind)) || existsSync(libraryShelfDir(parsed.kind))) {
    if (!statOrNull(libraryShelfDir(parsed.kind))?.isFile()) return parsed;
  }
  const [one = "", name = ""] = parsed.kind.split("/");
  return listShelf(one).some((e) => e.name === name) ? { kind: one, name } : parsed;
}

/**
 * Resolve a `library:` reference to a PATH, for a caller that opens files. `library:<custody>/<content>` answers its shelf directory;
 * a `/<name>` or `/<cid>` behind it answers one body's projection path, and only after git's bytes at the
 * pinned commit verify AND the projection there holds exactly those bytes: a caller handed a path reads what git serves.
 * Null when the value names no library reference at all.
 *
 * A body reference the index names nothing for, a line no commit pins, or bytes that disagree REFUSE: a caller that
 * resolves nothing MUST NOT fall back to a path of its own — that fallback lands a corpus somewhere nobody chose.
 */
export function resolveLibraryRef(ref: string): string | null {
  const parsed = readRef(ref);
  if (parsed === null) return null;
  if (!("name" in parsed) && !("cid" in parsed)) return libraryShelfDir(parsed.kind);
  const read = readLibraryBody(ref);
  if (!existsSync(read.path)) throw new LibraryRefusal("library-projection-absent", `${ref}: git serves the body, and no projection stands at ${read.path}`);
  const projected = sha256HexBytesSync(readFileSync(read.path));
  if (projected !== read.meta.cid) throw new LibraryRefusal("library-projection-drifts", `${ref}: the projection at ${read.path} digests ${projected}; git at ${read.meta.rests!.commit} carries ${read.meta.cid}`);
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
function servePinned(meta: LibraryEntryMeta, ref: string, realms: string = larRealmsHome(), blobAt: GitBlobAt = readGitBlobAt): { bytes: Uint8Array; rests: ShelfRests } {
  const rests = meta.rests ?? carriedAtHead(realms, meta.kind, meta.name, meta.cid);
  if (!rests) throw new LibraryRefusal("library-line-unpinned", `${ref}: the ${meta.kind} index line names no commit, and no commit at the library realm's head carries its bytes; \`lares library index\` tends every shelf, commits each body its line names and no commit holds, and pins every line`);
  if (!isShelfSegment(rests.realm)) throw new LibraryRefusal("library-pin-malformed", `${ref}: the pin names no realm pet name ("${rests.realm}")`);
  let bytes: Uint8Array;
  try { bytes = blobAt(join(realms, rests.realm), rests.commit, rests.path); }
  catch (err) { throw new LibraryRefusal("library-body-unserved", `${ref}: git serves nothing at ${rests.realm}@${rests.commit}:${rests.path} (${err instanceof Error ? err.message : String(err)})`); }
  const actual = sha256HexBytesSync(bytes);
  if (actual !== meta.cid) throw new LibraryRefusal("library-body-differs", `${ref}: the bytes git holds at ${rests.commit}:${rests.path} digest ${actual}; the index line claims ${meta.cid}`);
  return { bytes, rests };
}

const statOrNull = (path: string): ReturnType<typeof statSync> | null => { try { return statSync(path); } catch { return null; } };

/** Each kind whose index carrier (or catalogue, by `ext`) stands under `home`, two folders deep or one, ascending. */
function indexedKinds(home: string, ext = ".mem"): string[] {
  const names = (dir: string): string[] => { try { return readdirSync(dir).sort(); } catch { return []; } };
  const carriers = (dir: string, lead: string): string[] => names(dir).filter((n) => n.endsWith(ext)).map((n) => `${lead}${n.slice(0, -ext.length)}`);
  return [...carriers(home, ""), ...names(home).filter((n) => isShelfSegment(n) && statOrNull(join(home, n))?.isDirectory()).flatMap((n) => carriers(join(home, n), `${n}/`))]
    .filter(isStandingKind).sort();
}

/** Find one body by its pet-name or cid reference, and serve its bytes from git at the commit its line pins. */
export function readLibraryBody(ref: string): LibraryBodyRead {
  const parsed = readRef(ref);
  if (parsed === null || (!("name" in parsed) && !("cid" in parsed))) throw new LibraryRefusal("library-ref-malformed", `${ref} names no body (library:<custody>/<content>/<name>, or its cid in the name's place)`);
  const entries = listShelf(parsed.kind);
  const meta = "name" in parsed ? entries.find((e) => e.name === parsed.name) : entries.find((e) => e.cid === parsed.cid);
  if (!meta) throw new LibraryRefusal("library-body-absent", `${ref}: the ${parsed.kind} index names no such body`);
  const served = servePinned(meta, ref);
  return { bytes: served.bytes, meta: { ...meta, rests: served.rests }, path: join(libraryShelfDir(parsed.kind), meta.name) };
}

/**
 * The CAS face of the shelves, its realms home fixed when the reader forms: the bytes of the body any kind's index pins under
 * `cid`, served from git and re-hashed, or null where no pinned line names it or no pinned read verifies. The vessel hands
 * one to its record's `cas` (`makeNodeCasResolver`), so an island's `cas:want` reaches the same reader the CLI calls; it
 * serves no peer itself (the Pronaos holds that road). Each index parses once per standing file (its inode, size and mtime name
 * it): an index of thousands of lines never re-reads for a cid it lacks. A catalogue answers by its own cid too, its file's bytes
 * hashed as they leave: its page names it that way, and the wiki that draws the shelf asks for it here.
 */
export function libraryBlobReader(realms: string): (cid: string) => Uint8Array | null {
  /** The catalogue lands first and its page after, so either one names the shelf. */
  const kindsNow = (): ReadonlySet<string> => new Set([...indexedKinds(indexDir), ...indexedKinds(join(realms, LIBRARY_REALM, "catalogues"), ".json")]);
  const indexDir = join(realms, LIBRARY_REALM, "bags", "library", ...LIBRARY_INDEX_PREFIX.slice("lar:///".length).split("/").filter(Boolean));
  interface Held { readonly stamp: string; readonly catalogue: string | null; readonly byCid: ReadonlyMap<string, readonly ShelfIndexLine[]> }
  const parsed = new Map<string, Held>();
  const catalogueAt = (kind: string): string => join(realms, LIBRARY_REALM, cataloguePath(kind));
  const heldOf = (kind: string): Held => {
    const page = join(indexDir, `${kind}.mem`), catalogue = catalogueAt(kind), standing = existsSync(catalogue);
    const s = statSync(standing ? catalogue : page, { bigint: true });
    const stamp = `${standing}:${s.ino}:${s.size}:${s.mtimeNs}`;
    const held = parsed.get(kind);
    if (held?.stamp === stamp) return held;
    const byCid = new Map<string, ShelfIndexLine[]>();
    for (const line of readIndexFiles(page, catalogue, kind)?.lines ?? []) byCid.set(line.cid, [...(byCid.get(line.cid) ?? []), line]);
    const now: Held = { stamp, catalogue: standing ? sha256HexBytesSync(readFileSync(catalogue)) : null, byCid };
    parsed.set(kind, now);
    return now;
  };
  return (cid) => {
    const want = cid.toLowerCase();
    for (const kind of kindsNow()) {
      let lines: readonly ShelfIndexLine[];
      try {
        const held = heldOf(kind);
        if (held.catalogue === want) {
          const bytes = readFileSync(catalogueAt(kind));
          if (sha256HexBytesSync(bytes) === want) return bytes;
        }
        lines = held.byCid.get(want) ?? [];
      } catch { continue; }
      for (const line of lines) {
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
  /** Leave the page projection for the caller's record door. */
  readonly writePage?: boolean;
}

/** One body a wave takes in: where it stands, the name it lands under, and what its manifest claims about it. */
export interface FolderBody {
  readonly path:     string;
  readonly name:     string;
  readonly origin?:  string;
  readonly licence?: string;
  /** The RFC-6920 anchor and the byte count a manifest claims; the bytes must answer both. */
  readonly ni?:      string;
  readonly size?:    number;
  /** Every other word the manifest tells of the body, each under its own field name (`artist`). */
  readonly fields?:  Readonly<Record<string, string>>;
}

/** One entry of a folder's manifest: the name a body lands under, and what the shelf's index line says of it. */
export type FolderManifestEntry = Omit<FolderBody, "path">;

/**
 * Read a manifest file: a JSON list whose entries each name a body (`name`, and optionally `origin`, `licence`, `ni`, `size`). Any
 * other word under a name a catalogue entry may carry (`isCatalogueField`: an icon's `artist`) rides into the body's entry.
 */
export function readFolderManifest(path: string): FolderManifestEntry[] {
  const refuse = (why: string): never => { throw new LibraryRefusal("library-manifest-malformed", `${path} reads as no manifest: ${why}`); };
  let list: unknown;
  try { list = JSON.parse(readFileSync(path, "utf8")); } catch (err) { return refuse(err instanceof Error ? err.message : String(err)); }
  if (!Array.isArray(list)) return refuse("it holds no list of entries");
  return list.map((entry: unknown, i) => {
    const e = (entry ?? {}) as Record<string, unknown>;
    const word = (key: string): string | undefined => {
      const v = e[key];
      return v === undefined ? undefined : typeof v === "string" && v.trim() !== "" ? v : refuse(`entry ${i} carries no words under \`${key}\``);
    };
    const name = word("name") ?? refuse(`entry ${i} names no body`);
    const size = e["size"];
    if (size !== undefined && !(Number.isInteger(size) && (size as number) >= 0)) refuse(`entry ${i} (${name}) carries no byte count under \`size\``);
    const origin = word("origin"), licence = word("licence") ?? word("license"), ni = word("ni");
    const fields = Object.fromEntries(Object.keys(e).filter((k) => isCatalogueField(k) && typeof e[k] === "string").map((k) => [k, word(k)!.trim()]));
    return { name, ...(Object.keys(fields).length > 0 ? { fields } : {}), ...(origin ? { origin } : {}), ...(licence ? { licence } : {}), ...(ni ? { ni } : {}), ...(size !== undefined ? { size: size as number } : {}) };
  });
}

/**
 * THE BODIES A FOLDER HOLDS, each named by its path inside the folder with its separators folded to `-`
 * (`lorc/anvil.svg` lands as `lorc-anvil.svg`). Regular files alone read: a dot-entry and a link stay out. With a manifest, the
 * bodies it names enter and `unnamed` lists each file it names none of, by its path; with none, every file enters. Two files
 * that fold to one name, a name listed twice, and a listed name no file folds to refuse.
 */
export function folderBodies(folder: string, manifest?: readonly FolderManifestEntry[]): { readonly bodies: readonly FolderBody[]; readonly unnamed: readonly string[] } {
  const files = new Map<string, string>();
  const walk = (dir: string, lead: readonly string[]): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith(".")) continue;
      const at = [...lead, e.name];
      if (e.isDirectory()) { walk(join(dir, e.name), at); continue; }
      if (!e.isFile()) continue;
      const name = at.join("-"), rel = at.join("/"), other = files.get(name);
      if (other !== undefined) throw new LibraryRefusal("library-names-collide", `${other} and ${rel} both fold to ${name}, and a shelf name answers one body`);
      files.set(name, rel);
    }
  };
  walk(folder, []);
  if (!manifest) return { bodies: [...files].map(([name, rel]) => ({ name, path: join(folder, rel) })), unnamed: [] };
  const named = new Set<string>();
  const bodies = manifest.map((entry) => {
    if (named.has(entry.name)) throw new LibraryRefusal("library-names-collide", `the manifest names ${entry.name} twice`);
    named.add(entry.name);
    const rel = files.get(entry.name);
    if (rel === undefined) throw new LibraryRefusal("library-manifest-file-absent", `the manifest names ${entry.name}, and no file under ${folder} folds to it`);
    return { ...entry, path: join(folder, rel) };
  });
  return { bodies, unnamed: [...files].filter(([name]) => !named.has(name)).map(([, rel]) => rel).sort() };
}

/** Run a git act over named paths, handed on stdin so no count of bodies overruns an argument list, each read as the path it spells. */
function gitOver(act: readonly string[], paths: readonly string[]): ReturnType<typeof poolGit> {
  return poolGit(larLibraryRoot(), ["--literal-pathspecs", ...act, "--pathspec-from-file=-", "--pathspec-file-nul"], paths.join("\0"));
}

/** Commit the named paths alone into the realm's history under its own hooks; answers the commit. */
function commitPaths(paths: readonly string[], message: string): string {
  const added = gitOver(["add", "-A"], paths);
  if (added.code !== 0) throw new LibraryRefusal("library-commit-refused", `git add in the library realm answered ${added.code}: ${added.err.trim()}`);
  const done = gitOver(["commit", "-q", "-m", message], paths);
  if (done.code !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused the commit: ${(done.err || done.out).trim()}`);
  return poolGit(larLibraryRoot(), ["rev-parse", "HEAD"]).out.trim();
}

function assertHistory(): string {
  const realm = larLibraryRoot();
  if (!existsSync(join(realm, ".git"))) throw new LibraryRefusal("library-history-absent", `the library realm at ${realm} holds no git history, and git serves every body; found it with \`lares surface init realm=${LIBRARY_REALM}\``);
  return realm;
}

/** Take one body onto its shelf under its own filename: a wave of one (`acquireAllIntoLibrary`). */
export function acquireIntoLibrary(sourcePath: string, opts: AcquireOptions): AcquireOutcome {
  return acquireAllIntoLibrary([{ path: sourcePath, name: basename(sourcePath) }], opts)[0]!;
}

/**
 * Take a wave of bodies onto one shelf at `shelves/<custody>/<content>/<name>` and write their lines in its index.
 *
 * THE WHOLE WAVE READS BEFORE A BYTE MOVES. A name no shelf may hold, two bodies under one name, a DIFFERENT body under a name the
 * shelf already holds, and bytes that miss their manifest's anchor or size each refuse the wave and leave shelf and sources alone.
 *
 * IDEMPOTENT BY CONTENT. The same bytes under the same name land nothing new, and keep their line's words where the wave brings
 * none. A body's own origin and licence outrank the wave's.
 *
 * THE BODIES COMMIT ONCE, THEN EACH LINE PINS THAT COMMIT. The act commits the new shelf paths alone into the realm's history (the
 * pool's own hooks run), and each line names that commit; the index carrier stays for the realm's keep road to commit, since a
 * carrier cannot name the commit that holds itself. A realm with no git history refuses before anything moves.
 */
export function acquireAllIntoLibrary(bodies: readonly FolderBody[], opts: AcquireOptions): AcquireOutcome[] {
  const kind  = assertKind(opts.kind);
  const realm = assertHistory();
  const dir   = libraryShelfDir(kind);
  const lines = new Map(listShelf(kind).map((e) => [e.name, e]));
  const names = new Set<string>();
  const wave = [...bodies].sort((a, b) => a.name.localeCompare(b.name)).map((body) => {
    const { name } = body;
    if (!isShelfName(name)) throw new LibraryRefusal("library-name-malformed", `"${name}" reads as no shelf name (one path segment, no leading dot)`);
    if (names.has(name)) throw new LibraryRefusal("library-names-collide", `the wave carries two bodies named ${name}, and a shelf name answers one`);
    names.add(name);
    const bytes = readFileSync(body.path);
    const cid = sha256HexBytesSync(bytes);
    if (body.size !== undefined && body.size !== bytes.byteLength) throw new LibraryRefusal("library-manifest-differs", `${body.path} holds ${bytes.byteLength} bytes, and its manifest claims ${body.size}`);
    if (body.ni !== undefined && cidFromAnchor(body.ni) !== cid) throw new LibraryRefusal("library-manifest-differs", `${body.path} digests ${niUriSha256FromHex(cid)}, and its manifest claims ${body.ni}`);
    const path = join(dir, name);
    const standing = existsSync(path) ? sha256HexBytesSync(readFileSync(path)) : null;
    const prior = lines.get(name);
    const other = standing !== null && standing !== cid ? standing : prior && prior.cid !== cid ? prior.cid : null;
    if (other !== null) throw new LibraryRefusal("library-name-held", `${libraryRef(kind, name)} already holds other bytes (${other}); acquire this body under its own name`);
    return { body, name, cid, size: bytes.byteLength, path, held: standing === cid, prior };
  });
  for (const w of wave) {
    if (w.held) continue;
    mkdirSync(dir, { recursive: true });
    copyFileSync(w.body.path, w.path);
  }
  // A line that already serves its body keeps its pin; every other body asks git which commit carries it.
  const blobAt = gitBlobWalker();
  const pinned = new Map<string, ShelfRests>();
  for (const w of wave) {
    if (!w.held || !w.prior?.rests || w.prior.rests.path !== shelfPath(kind, w.name)) continue;
    try { pinned.set(w.name, servePinned(w.prior, libraryRef(kind, w.name), larRealmsHome(), blobAt).rests); } catch { /* the commit below, or the pin search, answers it */ }
  }
  const loose = wave.filter((w) => !pinned.has(w.name));
  if (loose.length > 0) {
    const rel = loose.map((w) => shelfPath(kind, w.name));
    const added = gitOver(["add"], rel);
    if (added.code !== 0) throw new LibraryRefusal("library-commit-refused", `git add in the library realm answered ${added.code}: ${added.err.trim()}`);
    const staged = poolGit(realm, ["diff", "--cached", "--name-only", "-z", "--no-renames", "--", `shelves/${kind}`]).out.split("\0");
    const fresh = rel.filter((path) => staged.includes(path));
    if (fresh.length > 0) {
      const what = loose.length === 1 ? `${loose[0]!.name} rests on its shelf` : `${fresh.length} bodies rest on their shelf in one wave`;
      const commit = commitPaths(fresh, `lar:///library.acquires.a-body/${kind} — ${what}, and git serves ${loose.length === 1 ? "it" : "them"}`);
      const landed = new Set(fresh);
      for (const w of loose) {
        const path = shelfPath(kind, w.name);
        if (landed.has(path) && sha256HexBytesSync(blobAt(realm, commit, path)) === w.cid) pinned.set(w.name, { realm: LIBRARY_REALM, commit, path });
      }
    }
  }
  const out = wave.map((w): AcquireOutcome => {
    const rests = pinned.get(w.name) ?? pinOf(kind, w.name, w.cid);
    if (!rests) throw new LibraryRefusal("library-body-unserved", `${libraryRef(kind, w.name)}: no commit in the realm carries these bytes at ${shelfPath(kind, w.name)}`);
    const origin  = w.body.origin  ?? opts.origin  ?? w.prior?.origin;
    const licence = w.body.licence ?? opts.licence ?? w.prior?.licence;
    const fields  = { ...w.prior?.fields, ...w.body.fields };
    const meta: LibraryEntryMeta = {
      cid: w.cid, name: w.name, kind, size: w.size,
      mediaType: shelfMediaType(w.name),
      integrity: niUriSha256FromHex(w.cid),
      rests,
      ...(origin  ? { origin }  : {}),
      ...(licence ? { licence } : {}),
      ...(Object.keys(fields).length > 0 ? { fields } : {}),
    };
    return { meta, path: w.path, held: w.held, moved: opts.keep !== true };
  });
  for (const { meta } of out) lines.set(meta.name, meta);
  writeIndex(kind, [...lines.values()], opts.writePage !== false);

  // The MOVE completes after the bodies stand safely on the shelf — never before, so a failure mid-act leaves
  // the operator with the originals rather than with neither.
  if (opts.keep !== true) for (const w of wave) rmSync(w.body.path, { force: true });
  return out;
}

/** What a move did: the shelf the bodies left, the one they stand on, their names, and its commits: the bodies, then the indexes where the move wrote the pages. */
export interface ShelfMove {
  readonly from:    string;
  readonly to:      string;
  readonly bodies:  readonly string[];
  readonly commits: readonly string[];
}

/**
 * MOVE A SHELF, or the named bodies of one, to `<custody>/<content>`: the road a one-folder shelf takes under its custody, and a
 * shelf holding two makers' bodies takes to split. The bytes stay, and so do each line's cid, size, origin and licence; the path
 * and its pin follow. The realm's history keeps every older path, so a pin written before the move still serves.
 *
 * NOTHING MOVES UNTIL EVERY BODY ANSWERS: git must serve each one under its anchor, the shelf must hold no uncommitted change,
 * and the target must hold none of the names. The renames then commit once, each line pins that commit once the bytes there answer
 * its cid, and the two indexes commit once. A refused body commit puts every file back.
 *
 * `writePage: false` leaves both pages, and the commit that names the indexes, to the caller's record door: the catalogues stand
 * written, and a shelf the move emptied keeps its page alone (`shelfLeft`) until the door takes its record.
 */
export function moveShelf(from: string, to: string, only?: readonly string[], as?: string, opts: { readonly writePage?: boolean } = {}): ShelfMove {
  assertStanding(from); assertKind(to);
  const realm = assertHistory();
  const lines = listShelf(from);
  if (as !== undefined && !isShelfName(as)) throw new LibraryRefusal("library-name-malformed", `"${as}" reads as no shelf name (one path segment, no leading dot)`);
  if (as !== undefined && only?.length !== 1) throw new LibraryRefusal("library-name-malformed", "a rename names exactly one body");
  if (lines.length === 0 || (from === to && as === undefined)) throw new LibraryRefusal("library-shelf-absent", from === to ? `${libraryRef(from)} already stands there` : `no index names a body on ${libraryRef(from)}`);
  const wanted = new Set(only ?? lines.map((e) => e.name));
  for (const name of wanted) if (!lines.some((e) => e.name === name)) throw new LibraryRefusal("library-body-absent", `the ${from} index names no body ${name}`);
  const going = lines.filter((e) => wanted.has(e.name)), staying = lines.filter((e) => !wanted.has(e.name));
  const fromDir = libraryShelfDir(from), toDir = libraryShelfDir(to);
  const dirty = poolGit(realm, ["status", "--porcelain", "--untracked-files=all", "--", `shelves/${from}`, `shelves/${to}`]);
  if (dirty.code !== 0 || dirty.out.trim() !== "") {
    throw new LibraryRefusal("library-shelf-unsettled", `the shelves hold changes no commit carries, and a move carries committed bytes alone:\n${(dirty.out || dirty.err).trimEnd()}`);
  }
  // A file no line describes stays behind only where a shelf stays with it: a whole move leaves none unnamed.
  const files = (dir: string): string[] => { try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name); } catch { return []; } };
  const strays = staying.length === 0 ? files(fromDir).filter((n) => !lines.some((e) => e.name === n)) : [];
  if (strays.length > 0) throw new LibraryRefusal("library-shelf-unsettled", `no index line describes ${strays.join(", ")} on ${libraryRef(from)}; acquire or remove each before the shelf moves`);
  const standing = listShelf(to);
  const taken = new Set([...standing.map((e) => e.name), ...files(toDir)]);
  const blobAt = gitBlobWalker();
  for (const e of going) {
    const name = as ?? e.name;
    if (taken.has(name)) throw new LibraryRefusal("library-name-held", `${libraryRef(to, name)} already stands`);
    servePinned(e, libraryRef(from, e.name), larRealmsHome(), blobAt);
    if (!existsSync(join(fromDir, e.name))) throw new LibraryRefusal("library-projection-absent", `${libraryRef(from, e.name)} holds no file on its shelf; \`lares library index\` projects it from git`);
  }
  const paths = going.flatMap((e) => [shelfPath(from, e.name), shelfPath(to, as ?? e.name)]);
  let commit: string;
  mkdirSync(toDir, { recursive: true });
  const renamed: typeof going = [];
  try {
    for (const e of going) {
      const result = poolGit(realm, ["mv", "--", shelfPath(from, e.name), shelfPath(to, as ?? e.name)]);
      if (result.code !== 0) throw new LibraryRefusal("library-commit-refused", `git mv refused: ${(result.err || result.out).trim()}`);
      renamed.push(e);
    }
    const done = gitOver(["commit", "-q", "-m", `lar:///library.moves.a-shelf/${to} — ${going.length} ${going.length === 1 ? "body leaves" : "bodies leave"} ${from}, every byte as it stood`], paths);
    if (done.code !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused the commit: ${(done.err || done.out).trim()}`);
    commit = poolGit(realm, ["rev-parse", "HEAD"]).out.trim();
  } catch (err) {
    mkdirSync(fromDir, { recursive: true });
    for (const e of renamed) renameSync(join(toDir, as ?? e.name), join(fromDir, e.name));
    gitOver(["reset", "-q"], paths);
    sweepEmpty(toDir);
    throw err;
  }
  const moved = going.map((e): LibraryEntryMeta => {
    const name = as ?? e.name;
    const path = shelfPath(to, name);
    const have = sha256HexBytesSync(blobAt(realm, commit, path));
    if (have !== e.cid) throw new LibraryRefusal("library-body-differs", `${libraryRef(to, e.name)}: commit ${commit} holds ${have}, and its line names ${e.cid}; the ${from} index still pins the older commit`);
    return { ...e, name, kind: to, rests: { realm: LIBRARY_REALM, commit, path } };
  });
  const writePage = opts.writePage !== false, bodies = going.map((e) => as ?? e.name);
  if (from === to) {
    writeIndex(to, [...staying, ...moved], writePage);
  } else {
    writeIndex(to, [...standing, ...moved], writePage);
    if (staying.length > 0) writeIndex(from, staying, writePage);
    else for (const file of indexFiles(from)) if (writePage || file !== libraryIndexPath(from)) rmSync(file, { force: true });
    sweepEmpty(fromDir);
    for (const file of indexFiles(from)) sweepEmpty(dirname(file));
  }
  if (!writePage) return { from, to, bodies, commits: [commit] };
  // A file no commit ever held leaves nothing for git to remove.
  const known = [...indexFiles(to), ...indexFiles(from)].filter((file) => existsSync(file) || poolGit(realm, ["ls-files", "--", relative(realm, file)]).out.trim() !== "");
  const indexed = commitPaths(known.map((file) => relative(realm, file)), `lar:///library.moves.a-shelf/${to}/index — each moved line pins the commit that holds its new path`);
  return { from, to, bodies, commits: [commit, indexed] };
}

/** Remove a folder a move emptied, and its custody folder where that stands empty too; never the homes above. */
function sweepEmpty(dir: string): void {
  const homes = new Set([libraryShelvesHome(), libraryIndexHome(), join(larLibraryRoot(), "catalogues")]);
  for (let at = dir; !homes.has(at) && at !== dirname(at); at = dirname(at)) {
    try { rmdirSync(at); } catch { return; }
  }
}

/**
 * True where a shelf left and its page alone stays: no catalogue, no file on the shelf, and no body at the realm's head. A page whose
 * catalogue went missing while the head still holds a body reads false: that catalogue comes back from git.
 */
export function shelfLeft(kind: string): boolean {
  if (!existsSync(libraryIndexPath(kind)) || existsSync(libraryCataloguePath(kind))) return false;
  try { if (direntsOf(libraryShelfDir(kind)).some((e) => e.isFile())) return false; } catch { /* no folder stands */ }
  // A custody folder's own shelves rest one level deeper: only a file directly on this shelf counts.
  const held = poolGit(larLibraryRoot(), ["ls-tree", "HEAD", "--", `shelves/${kind}/`]);
  return held.code === 0 && !held.out.split("\n").some((line) => line.split(" ")[1] === "blob");
}

/** Every shelf the realm holds — a folder of files under `shelves/`, or an index carrier, names it — ascending. */
export function listShelves(): string[] {
  const kinds = new Set(indexedKinds(libraryIndexHome()));
  const walk = (dir: string, kind: string): void => {
    let entries: ReturnType<typeof direntsOf>;
    try { entries = direntsOf(dir); } catch { return; }
    if (kind !== "" && entries.some((e) => e.isFile())) kinds.add(kind);
    for (const e of entries) {
      const next = kind === "" ? e.name : `${kind}/${e.name}`;
      if (e.isDirectory() && isStandingKind(next)) walk(join(dir, e.name), next);
    }
  };
  walk(libraryShelvesHome(), "");
  return [...kinds].sort();
}

const direntsOf = (dir: string) => readdirSync(dir, { withFileTypes: true });

/** One kind's index as it reads off the disk, or null where none stands. */
const readIndex = (kind: string): ReturnType<typeof readIndexFiles> => readIndexFiles(libraryIndexPath(kind), libraryCataloguePath(kind), kind);

/** Every body one kind's index names, ascending by name. An absent index reads an empty shelf. */
export function listShelf(kind: string): LibraryEntryMeta[] {
  return (readIndex(kind)?.lines ?? []).map((line) => ({ ...line, kind, mediaType: shelfMediaType(line.name) })).sort((a, b) => a.name.localeCompare(b.name));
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
  const blobAt  = gitBlobWalker();
  const out: LibraryVerdict[] = [];
  // THE INDEX ANSWERS FOR ITSELF FIRST: an entry that describes no body, and a page naming a catalogue that stands nowhere.
  for (const line of readIndex(kind)?.unread ?? []) out.push({ kind, name: line, cid: "", ok: false, why: "this index entry describes no body: its name, byte count or anchor does not read" });
  const catalogue = libraryCataloguePath(kind);
  if (existsSync(catalogue)) {
    const cid = sha256HexBytesSync(readFileSync(catalogue));
    const named = existsSync(libraryIndexPath(kind)) ? catalogueCidOf(readFileSync(libraryIndexPath(kind), "utf8")) : null;
    if (named !== cid) out.push({ kind, name: cataloguePath(kind), cid, ok: false, why: `the shelf's page names ${named ?? "no catalogue"}, and the catalogue digests ${cid}; \`lares library index\` writes the page again` });
  }
  for (const meta of entries) {
    const v = { kind, name: meta.name, cid: meta.cid };
    let bytes: Uint8Array;
    let rests: ShelfRests;
    try { ({ bytes, rests } = servePinned(meta, libraryRef(kind, meta.name), larRealmsHome(), blobAt)); }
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

/** Render the page text the catalogue anchor names, ready to travel through a record door. */
export function renderLibraryIndexPage(kind: string, entries: readonly LibraryEntryMeta[]): string {
  assertStanding(kind);
  const catalogue = renderShelfCatalogue(kind, entries);
  return [
    "```toml meta",
    kv("bytes", String(entries.reduce((n, e) => n + e.size, 0))),
    kv("entries", String(entries.length)),
    kv("kind", kind),
    "```",
    "",
    renderIndexPage(kind, niUriSha256FromHex(sha256HexBytesSync(Buffer.from(catalogue, "utf8")))),
  ].join("\n");
}

/** Render the catalogue before the page that names its anchor. */
function renderIndex(kind: string, entries: readonly LibraryEntryMeta[]): ReadonlyArray<readonly [string, string]> {
  const catalogue = renderShelfCatalogue(kind, entries);
  return [
    [libraryCataloguePath(kind), catalogue],
    [`${libraryCataloguePath(kind)}.meta`, renderCatalogueMeta(kind)],
    [libraryIndexPath(kind), renderCarrier(libraryIndexTitle(kind), renderLibraryIndexPage(kind, entries))],
  ];
}

/** What two readings of one body must share: everything its line told. */
const toldOf = (e: ShelfIndexLine): string => JSON.stringify([e.name, e.size, e.cid, e.rests?.realm, e.rests?.commit, e.rests?.path, e.origin, e.licence,
  Object.entries(e.fields ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))]);

/**
 * WRITE A KIND'S INDEX: the catalogue, its plugin fields and the page; answers the files that moved. NOTHING A LINE TOLD GETS LOST: an
 * index holding an entry that would not read refuses before a byte moves, and so does a catalogue that reads back other than the
 * lines it renders.
 */
function writeIndex(kind: string, entries: readonly LibraryEntryMeta[], writePage = true): string[] {
  const unread = readIndex(kind)?.unread ?? [];
  if (unread.length > 0) throw new LibraryRefusal("library-index-unread", `the ${kind} index holds ${unread.length} ${unread.length === 1 ? "entry" : "entries"} that would not read, and a rewrite would lose them: ${unread.slice(0, 3).join(" · ")}`);
  const files = renderIndex(kind, entries).filter(([path]) => writePage || path !== libraryIndexPath(kind));
  const back = new Set((parseShelfCatalogue(files[0]![1])?.lines ?? []).map(toldOf));
  const lost = entries.filter((e) => !back.has(toldOf(e)));
  if (lost.length > 0 || back.size !== entries.length) throw new LibraryRefusal("library-catalogue-differs", `the ${kind} catalogue reads back other than its lines: ${lost.slice(0, 3).map((e) => e.name).join(", ")}`);
  const moved = files.filter(([path, text]) => !existsSync(path) || readFileSync(path, "utf8") !== text);
  for (const [path, text] of moved) {
    mkdirSync(dirname(path), { recursive: true });
    atomicWriteFileSync(path, text);
  }
  return moved.map(([path]) => path);
}

export interface WriteIndexOptions {
  /** Write the catalogue's text at this path instead, and leave the realm as it stands. */
  readonly out?:      string | undefined;
  /** Hand the page to the caller instead of writing its projection. */
  readonly writePage?: boolean | undefined;
  /** What a manifest tells of bodies the shelf already holds: its words join each entry, and its claims must answer the entry. */
  readonly manifest?: readonly FolderManifestEntry[] | undefined;
}

/**
 * WRITE ONE SHELF'S INDEX AGAIN FROM ITS OWN LINES, no body touched. Each
 * UNPINNED line takes the newest commit that carries its bytes at its shelf path, where one stands; a pinned line keeps its commit. A
 * second run over a written index moves nothing. Answers the catalogue's path.
 */
export function writeLibraryIndex(kind: string, opts: WriteIndexOptions = {}): string {
  const told = new Map((opts.manifest ?? []).map((m) => [m.name, m]));
  const lines = listShelf(kind).map((e): LibraryEntryMeta => {
    const rests = e.rests ?? pinOf(kind, e.name, e.cid);
    const m = told.get(e.name);
    told.delete(e.name);
    if ((m?.ni !== undefined && cidFromAnchor(m.ni) !== e.cid) || (m?.size !== undefined && m.size !== e.size)) {
      throw new LibraryRefusal("library-manifest-differs", `${libraryRef(kind, e.name)} rests as ${e.integrity} (${e.size} bytes), and the manifest claims ${m.ni ?? "no anchor"} (${m.size ?? "no"} bytes)`);
    }
    const origin = e.origin ?? m?.origin, licence = e.licence ?? m?.licence, fields = { ...e.fields, ...m?.fields };
    return { ...e, ...(rests ? { rests } : {}), ...(origin ? { origin } : {}), ...(licence ? { licence } : {}), ...(Object.keys(fields).length > 0 ? { fields } : {}) };
  });
  if (told.size > 0) throw new LibraryRefusal("library-body-absent", `the manifest names ${told.size} ${told.size === 1 ? "body" : "bodies"} the ${kind} index holds none of: ${[...told.keys()].slice(0, 3).join(", ")}`);
  if (lines.length === 0) throw new LibraryRefusal("library-shelf-absent", `no index names a body on ${libraryRef(kind)}`);
  if (opts.out !== undefined) { atomicWriteFileSync(opts.out, renderShelfCatalogue(kind, lines)); return opts.out; }
  writeIndex(kind, lines, opts.writePage !== false);
  return libraryCataloguePath(kind);
}

/** What one tend found and did on one shelf. Each list names bodies by their pet-names, ascending. */
export interface ShelfTend {
  readonly kind:      string;
  /** Lines that name no commit, where a commit carries their bytes: the index written next pins each. */
  readonly pinned:    readonly string[];
  /** Of those, the bodies no commit carried until this tend took them in: named, so no line pins silently. */
  readonly bodied:    readonly string[];
  /** Bodies git serves whose projection had left the shelf, written back from git. */
  readonly projected: readonly string[];
  /** Projections a hand changed: left as the hand left them, named so a person acquires or restores. */
  readonly drift:     readonly string[];
  /** Files on the shelf no line describes. */
  readonly unindexed: readonly string[];
  /** Lines whose body neither git nor the shelf holds. */
  readonly orphans:   readonly string[];
  /** Lines no commit can pin: their bytes rest on the shelf and in no commit. */
  readonly unpinned:  readonly string[];
  /** Pinned lines git serves no verified bytes for, each with what disagreed. */
  readonly broken:    readonly { readonly name: string; readonly why: string }[];
}

export interface LibraryTendReading {
  readonly kinds:     readonly ShelfTend[];
  /** The commit that took in the bodies no commit held, or null where nothing moved. */
  readonly committed: string | null;
  /** Shelves whose catalogue or page stands behind their lines, or whose page outlived its shelf: `lares library index` carries each through the house's door. */
  readonly owed:      readonly string[];
  /** Why the tend stopped, or what it leaves to the door. */
  readonly why?:      string;
}

/**
 * TEND THE LIBRARY: scan every shelf the realm holds (each shelf folder and each index carrier, read off the
 * disk and never off a list in code), and for each kind find the commit that carries each unpinned line's bytes,
 * verify every line against the bytes git serves, project back each body whose shelf file left, and name what no
 * act may decide alone: a hand-edited projection, a file no line describes, a line no body answers. A body its line names and
 * no commit holds commits, named in `bodied` so no line pins silently.
 *
 * THE TEND WRITES NO INDEX. A shelf's page draws from a record, so a page or catalogue the tend wrote would stand against the
 * house's own words. Each shelf whose index stands behind reads in `owed`, and `lares library index` carries it through the door; an
 * unpinned line still serves by scan at the head meanwhile. The vessel runs the tend at each stand beside the pools' heal.
 */
export function tendLibrary(): LibraryTendReading {
  const realm = larLibraryRoot();
  if (!existsSync(join(realm, ".git"))) return { kinds: [], committed: null, owed: [], why: `the library realm at ${realm} holds no git history; the pools' heal founds it` };
  const kinds: ShelfTend[] = [];
  const owed: string[] = [];
  // One shelf whose index would not read keeps no other from its tend: it stands named, and nothing writes over it.
  const shelves = listShelves().filter((kind) => {
    if (shelfLeft(kind)) { owed.push(kind); return false; }
    try { readIndex(kind); return true; }
    catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      kinds.push({ kind, pinned: [], bodied: [], projected: [], drift: [], unindexed: [], orphans: [], unpinned: [], broken: [{ name: cataloguePath(kind), why }] });
      return false;
    }
  });
  // A line whose bytes rest on the shelf and in no commit takes its body into one commit under the realm's hooks, so the index that
  // follows through the door can pin it.
  const looseByKind = new Map(shelves.map((kind) => [kind, listShelf(kind).filter((meta) => {
    if (meta.rests || pinOf(kind, meta.name, meta.cid)) return false;
    const body = join(libraryShelfDir(kind), meta.name);
    return existsSync(body) && sha256HexBytesSync(readFileSync(body)) === meta.cid;
  }).map((meta) => meta.name)]));
  const loose = shelves.flatMap((kind) => looseByKind.get(kind)!.map((name) => shelfPath(kind, name)));
  let bodies: string | null = null;
  const blobAt = gitBlobWalker();
  if (loose.length > 0) {
    try { bodies = commitPaths(loose, "lar:///library.tends.its-shelves/bodies — each body its index names and no commit held rests in the realm's history"); }
    catch (err) { return { kinds: [], committed: null, owed: [], why: err instanceof Error ? err.message : String(err) }; }
  }
  for (const kind of shelves) {
    const dir = libraryShelfDir(kind);
    const t = { pinned: [] as string[], bodied: [] as string[], projected: [] as string[], drift: [] as string[], unindexed: [] as string[], orphans: [] as string[], unpinned: [] as string[], broken: [] as { name: string; why: string }[] };
    const standing = readIndex(kind);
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
      try { bytes = servePinned(pinned, libraryRef(kind, meta.name), larRealmsHome(), blobAt).bytes; }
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
    if (standing !== null && standing.unread.length === 0 && lines.length > 0 && indexBehind(kind, lines)) owed.push(kind);
    for (const line of standing?.unread ?? []) t.broken.push({ name: line, why: "this index entry describes no body, so the tend writes nothing over it" });
    kinds.push({ kind, ...t });
  }
  owed.sort();
  return { kinds, committed: bodies, owed, ...(owed.length > 0 ? { why: `the index of ${owed.map((kind) => libraryRef(kind)).join(", ")} stands behind its shelf; \`lares library index\` carries it through the house's door` } : {}) };
}

/** True where the catalogue on disk holds other bytes than these lines render, or the page names another catalogue. */
function indexBehind(kind: string, lines: readonly LibraryEntryMeta[]): boolean {
  const files = renderIndex(kind, lines).filter(([path]) => path !== libraryIndexPath(kind));
  if (files.some(([path, text]) => !existsSync(path) || readFileSync(path, "utf8") !== text)) return true;
  const page = libraryIndexPath(kind);
  return !existsSync(page) || catalogueCidOf(readFileSync(page, "utf8")) !== sha256HexBytesSync(Buffer.from(files[0]![1], "utf8"));
}
