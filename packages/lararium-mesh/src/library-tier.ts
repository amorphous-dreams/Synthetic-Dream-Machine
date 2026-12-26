/**
 * library-tier — the ACQUIRED shelves: bodies a human did not author, kept readable, verifiable, and out of
 * every tracked SDM tree. The library names ONE REALM by its pet name (`<root>/realms/library/`), a git pool the
 * house's own keep road backs up (lar:///ha.ka.ba/memory/rulings/library-rests-as-a-realm).
 *
 * WHY IT STANDS APART FROM `cas`. The runtime CAS holds DERIVED blobs — engine builds, plugin bundles —
 * which regenerate from the plain-data genesis seed, so `reset` pares them freely. An ACQUIRED body
 * regenerates from nothing, so it rests in a realm pool the house commits and pushes, never in a directory
 * documented as safe to destroy.
 *
 * ── THE LAYOUT, AND WHAT EACH LEVEL BUYS ─────────────────────────────────────────────────────────
 *     <realm>/shelves/<custody>/<content>/<name>                            a BODY, an ordinary tracked file
 *     <realm>/bags/library/ha.ka.ba/lares/library/<custody>/<content>.mem   the shelf's INDEX carrier
 *
 *   · THE KIND READS `<custody>/<content>`, two folders deep: who holds or gathers the bodies, then what they hold
 *     (`oracles/e-jing`, `game-icons/icons`), as the forge's mirrors name `<owner>-<repo>`. Every body lands there. A shelf
 *     standing one folder deep, awaiting the custody its operator names, still READS (`isStandingKind`); nothing lands on it.
 *   · KIND on top so a reference names a WALKABLE root — a pour points at `library:oracles/e-jing` and `os.walk`
 *     finds the readings, with no tooling consulted.
 *   · THE FILE'S OWN NAME beneath it, never a hash-named directory: the realm pool's git content-addresses and
 *     dedupes each body already, and a human browsing the shelf reads what it holds. `cat` and `grep` work.
 *   · THE CID IN THE INDEX. The house cid (sha256 over the raw bytes, RFC-6920) and git's blob oid (a header
 *     hashed with the bytes) stay two identities, never fused: only the index line joins cid → (realm, commit, path),
 *     its Rests cell spelled `<realm>@<commit>:shelves/<custody>/<content>/<name>`. Git heads SERVE the bytes; the flat shelf file
 *     projects them (lar:///ha.ka.ba/memory/rulings/library-shelves-project).
 *   · THE INDEX AS A CARRIER in the realm's bag folder, so the bag-leaf pour brings it into the canon bag
 *     `lar:///ha.ka.ba/bags/library` beside the oracle readings: one table per kind — name · bytes ·
 *     `ni:///sha-256` anchor · rests · origin · licence — which a stranger audits with `sha256sum` and `git cat-file` alone.
 *
 * ── A REFERENCE NAMES, IT NEVER PATHS ────────────────────────────────────────────────────────────
 * `library:<custody>/<content>` names the shelf, `library:<custody>/<content>/<name>` one body by its file pet-name, and
 * `library:<custody>/<content>/<cid>` the same body by its content address (64 hex). A reference travels; a directory does
 * not — the artifact names WHAT, each vessel resolves WHERE. Every segment reads as ONE path segment, so a
 * manifest can never walk a reference out of its shelf.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import { base64UrlDecode, hex } from "./crypto.js";

export const LIBRARY_REF_PREFIX = "library:" as const;

/** The title prefix every kind's index carrier rides under: `lar:///ha.ka.ba/lares/library/<custody>/<content>`. */
export const LIBRARY_INDEX_PREFIX = "lar:///ha.ka.ba/lares/library/" as const;

/** One lowercase path segment — no separators, no traversal, no surprises: a custody, a content, or a realm's pet name. */
const SEGMENT_RE = /^[a-z0-9][a-z0-9._-]*$/;

/** A content address: lowercase hex sha256. */
const CID_RE = /^[0-9a-f]{64}$/;

/** Does a value name a library reference? A narrowing guard so a stray string never widens into a root. */
export function isLibraryRef(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(LIBRARY_REF_PREFIX);
}

/** Does a word read as one safe lowercase path segment? */
export function isShelfSegment(segment: string): boolean {
  return SEGMENT_RE.test(segment);
}

/** Does a kind read as `<custody>/<content>`, the one shape a body lands on? A content spelled as a cid names a body, never a shelf. */
export function isShelfKind(kind: string): boolean {
  const segments = kind.split("/");
  return segments.length === 2 && segments.every(isShelfSegment) && !CID_RE.test(segments[1]!);
}

/** Does a kind name a shelf a read may open: `<custody>/<content>`, or one folder that awaits its custody? */
export function isStandingKind(kind: string): boolean {
  return isShelfKind(kind) || isShelfSegment(kind);
}

/**
 * Does a file pet-name read as ONE path segment a shelf may hold? Real filenames carry spaces and parentheses
 * ("The Fly by Mark Twain.txt"), so the law refuses only what could escape or hide: a separator, a control
 * character, `.`/`..`, a leading dot, or surrounding whitespace.
 */
export function isShelfName(name: string): boolean {
  if (name === "" || name !== name.trim()) return false;
  if (name.startsWith(".")) return false;
  // eslint-disable-next-line no-control-regex
  return !/[/\\\x00-\x1f\x7f]/.test(name);
}

/** What a `library:` reference names: a shelf, one body by name, or one body by cid. */
export type LibraryRef =
  | { readonly kind: string }
  | { readonly kind: string; readonly name: string }
  | { readonly kind: string; readonly cid: string };

/**
 * Read a `library:<custody>/<content>[/<name>|/<cid>]` reference, or null when the value names something else — or names a
 * segment that could escape its shelf. A 64-hex segment past the shelf reads as a cid; anything else as a file
 * pet-name. With a body behind it the kind reads lowercased; the name keeps its own case, as the file does.
 *
 * A one-folder shelf reads too: `library:<one>`, `library:<one>/<cid>`, and `library:<one>/<name>` where the name could be no
 * content segment (a capital, a space). `library:<one>/<lowercase-name>` spells a two-folder shelf, and the store asks the disk
 * which one stands.
 */
export function parseLibraryRef(value: unknown): LibraryRef | null {
  if (!isLibraryRef(value)) return null;
  const rest  = value.slice(LIBRARY_REF_PREFIX.length).trim();
  const [first = "", second, ...more] = rest.split("/");
  const custody = first.toLowerCase();
  if (!isShelfSegment(custody)) return null;
  if (second === undefined) return { kind: custody };
  const content = second.toLowerCase();
  if (more.length === 0 && CID_RE.test(content)) return { kind: custody, cid: content };
  const kind = `${custody}/${content}`;
  if (more.length === 0) return second === content && isShelfKind(kind) ? { kind } : isShelfName(second) ? { kind: custody, name: second } : null;
  const body = more.join("/");
  if (!isShelfKind(kind)) return null;
  if (CID_RE.test(body.toLowerCase())) return { kind, cid: body.toLowerCase() };
  return isShelfName(body) ? { kind, name: body } : null;
}

/** Format a reference: the shelf, or one body on it by name. */
export function libraryRef(kind: string, name?: string): string {
  return name === undefined ? `${LIBRARY_REF_PREFIX}${kind}` : `${LIBRARY_REF_PREFIX}${kind}/${name}`;
}

/** The title of a kind's index carrier. */
export function libraryIndexTitle(kind: string): string {
  return `${LIBRARY_INDEX_PREFIX}${kind}`;
}

/**
 * WHERE GIT HOLDS A BODY: the realm by pet name, the commit that carries it, and its realm-relative path. A line names a
 * commit, never a bare head: the head moves and each island reads it as of its own last sync, while a commit names the same
 * tree everywhere, so `cid -> (realm, commit, path)` resolves alike on every peer that holds the realm's history.
 */
export interface ShelfRests {
  readonly realm:  string;
  readonly commit: string;
  readonly path:   string;
}

/** A commit's object name: 40 hex (SHA-1 history) or 64 hex (SHA-256 history). */
const COMMIT_RE = /^[0-9a-f]{40}$|^[0-9a-f]{64}$/;

/** The realm-relative path every body rests at: `shelves/<custody>/<content>/<name>`. */
export function shelfPath(kind: string, name: string): string {
  return `shelves/${kind}/${name}`;
}

/** Spell a pin as its index cell carries it: `<realm>@<commit>:<path>`, git's own `<commit>:<path>` behind the realm. */
export function renderRests(r: ShelfRests): string {
  return `${r.realm}@${r.commit}:${r.path}`;
}

/** Read a pin back; null where the cell names no realm, no commit, or a path that could leave its realm. */
export function parseRests(cell: string): ShelfRests | null {
  const m = /^([a-z0-9][a-z0-9._-]*)@([0-9a-f]+):(.+)$/.exec(cell.trim());
  if (!m || !COMMIT_RE.test(m[2]!)) return null;
  const path = m[3]!;
  if (path.split("/").some((s) => s === "" || s === "." || s === "..")) return null;
  return { realm: m[1]!, commit: m[2]!, path };
}

/** What one acquired body declares about itself, beside its bytes: one line of its kind's index. */
export interface LibraryEntryMeta {
  /** The content address — hex sha256 over the raw bytes. Never git's blob oid. */
  readonly cid:       string;
  /** The body's own filename, as a human reads it: its pet-name on the shelf. */
  readonly name:      string;
  /** The shelf it rests on, `<custody>/<content>`. */
  readonly kind:      string;
  /** Byte length — cheap to check, and the first thing a mismatch shows. */
  readonly size:      number;
  /** The media dialect, read off the name's extension. */
  readonly mediaType: string;
  /** RFC-6920 `ni:///sha-256;…` — the FOREIGN-legible anchor a stranger verifies without our tooling. */
  readonly integrity: string;
  /** Where the bytes came from. Absent means nobody recorded it, which a survey should say out loud. */
  readonly origin?:   string;
  /** The terms the body travels under. Absent is a question, never a permission. */
  readonly licence?:  string;
  /** Where git holds the bytes. Absent names an UNPINNED line: no commit carries the body yet, so no read serves it. */
  readonly rests?:    ShelfRests;
}

/** The hex cid an RFC-6920 `ni:///sha-256;…` anchor carries, or null when it carries none. */
export function cidFromAnchor(anchor: string): string | null {
  const m = /^ni:\/\/\/sha-256;([A-Za-z0-9_-]{43})$/.exec(anchor.trim());
  if (!m) return null;
  const bytes = base64UrlDecode(m[1]!);
  return bytes.length === 32 ? hex(bytes) : null;
}

/** What a cell renders when nobody recorded the value: said out loud, never left blank. */
const UNRECORDED = "//(unrecorded)//";
/** What the Rests cell renders while no commit carries the body. */
const UNPINNED = "//(unpinned)//";

/** A table cell holds no `|`; it rides as its entity and reads back whole. */
const cell    = (s: string): string => s.replaceAll("|", "&#124;");
const uncell  = (s: string): string => s.replaceAll("&#124;", "|");
const columns = ["Name", "Bytes", "Anchor", "Rests", "Origin", "Licence"] as const;

/**
 * Render a kind's index table — the body of its carrier, one line per body, ascending by name. Pure: the caller
 * wraps it in the carrier frame.
 */
export function renderShelfTable(entries: readonly LibraryEntryMeta[]): string {
  const lines = [...entries].sort((a, b) => a.name.localeCompare(b.name)).map((e) =>
    `| ${cell(e.name)} | ${e.size} | \`${e.integrity}\` | ${e.rests ? `\`${cell(renderRests(e.rests))}\`` : UNPINNED} | ${e.origin ? cell(e.origin) : UNRECORDED} | ${e.licence ? cell(e.licence) : UNRECORDED} |`);
  return [`| ${columns.join(" | ")} |`, `|${columns.map(() => "---").join("|")}|`, ...lines].join("\n");
}

/** One index line as the table carries it, before the shelf's media law reads it. */
export interface ShelfIndexLine {
  readonly name:     string;
  readonly size:     number;
  readonly cid:      string;
  readonly integrity: string;
  readonly origin?:  string;
  readonly licence?: string;
  readonly rests?:   ShelfRests;
}

/**
 * Read a kind's index table back into its lines. Columns read BY HEADER, so a table carrying no Licence column reads
 * every licence absent. A line whose anchor carries no sha-256 digest, or whose name or bytes do not read, reads
 * absent: it cannot describe its body.
 */
export function parseShelfTable(text: string): ShelfIndexLine[] {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|") && l.endsWith("|"));
  const split = (l: string): string[] => l.slice(1, -1).split("|").map((c) => c.trim());
  const headerAt = lines.findIndex((l) => split(l)[0] === "Name");
  if (headerAt < 0) return [];
  const header = split(lines[headerAt]!);
  const at = (k: (typeof columns)[number]): number => header.indexOf(k);
  const out: ShelfIndexLine[] = [];
  for (const line of lines.slice(headerAt + 1)) {
    const cells = split(line);
    if (cells.every((c) => /^-+$/.test(c))) continue;
    const name      = uncell(cells[at("Name")] ?? "");
    const size      = Number(cells[at("Bytes")] ?? "");
    const integrity = (cells[at("Anchor")] ?? "").replace(/^`|`$/g, "");
    const cid       = cidFromAnchor(integrity);
    if (!isShelfName(name) || !Number.isInteger(size) || size < 0 || cid === null) continue;
    const opt = (k: "Origin" | "Licence"): string | undefined => {
      const v = at(k) < 0 ? undefined : cells[at(k)];
      return v === undefined || v === "" || v === UNRECORDED ? undefined : uncell(v);
    };
    const origin = opt("Origin"), licence = opt("Licence");
    // A Rests cell that reads as no pin leaves the line UNPINNED: listed and audited, and served by no read until a commit pins it.
    const rests = at("Rests") < 0 ? null : parseRests(uncell((cells[at("Rests")] ?? "").replace(/^`|`$/g, "")));
    out.push({ name, size, cid, integrity, ...(rests ? { rests } : {}), ...(origin ? { origin } : {}), ...(licence ? { licence } : {}) });
  }
  return out;
}

// Rendering the index CARRIER frame — routed through tw5's own canonical render — lives in `@lararium/node`'s
// `library-store.ts` (via `carrier-render.ts`), beside the fs shore that writes it. Mesh holds no frame grammar.
