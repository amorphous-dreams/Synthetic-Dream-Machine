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
 *     <realm>/catalogues/<custody>/<content>.json                           the shelf's CATALOGUE, one entry per body
 *     <realm>/bags/library/ha.ka.ba/lares/library/<custody>/<content>.mem   the shelf's INDEX carrier, a page that draws it
 *
 *   · THE KIND READS `<custody>/<content>`, two folders deep: who holds or gathers the bodies, then what they hold
 *     (`oracles/e-jing`, `glyphs/game-icons`), as the forge's mirrors name `<owner>-<repo>`. Every body lands there. A shelf
 *     standing one folder deep, awaiting the custody its operator names, still READS (`isStandingKind`); nothing lands on it.
 *   · KIND on top so a reference names a WALKABLE root — a pour points at `library:oracles/e-jing` and `os.walk`
 *     finds the readings, with no tooling consulted.
 *   · THE FILE'S OWN NAME beneath it, never a hash-named directory: the realm pool's git content-addresses and
 *     dedupes each body already, and a human browsing the shelf reads what it holds. `cat` and `grep` work.
 *   · THE CID IN THE CATALOGUE. The house cid (sha256 over the raw bytes, RFC-6920) and git's blob oid (a header
 *     hashed with the bytes) stay two identities, never fused: only the catalogue joins cid → (realm, commit, path). Git heads
 *     SERVE the bytes; the flat shelf file projects them (lar:///ha.ka.ba/memory/rulings/library-shelves-project).
 *   · THE CATALOGUE AS A TIDDLYWIKI PLUGIN (lar:///ha.ka.ba/course/a-shelf-ships-as-a-plugin): the text a plugin tiddler holds,
 *     one line per body, so `grep` and a git diff read it and a TiddlyWiki loads it (its `.meta` sidecar carries the plugin's
 *     fields). It rests outside the bag folder: a new body then syncs one short page, never the whole list again. The index carrier
 *     names the catalogue by its `ni:` anchor, and a wiki draws the bytes by cid (`readShelfIndex`).
 *   · THE INDEX AS A SHORT CARRIER in the realm's bag folder, so the bag-leaf pour brings it into the canon bag
 *     `lar:///ha.ka.ba/bags/library` beside the oracle readings. Its table draws from the catalogue through the shelf's tag.
 *
 * ── A REFERENCE NAMES, IT NEVER PATHS ────────────────────────────────────────────────────────────
 * `library:<custody>/<content>` names the shelf, `library:<custody>/<content>/<name>` one body by its file pet-name, and
 * `library:<custody>/<content>/<cid>` the same body by its content address (64 hex). A reference travels; a directory does
 * not — the artifact names WHAT, each vessel resolves WHERE. Every segment reads as ONE path segment, so a
 * manifest can never walk a reference out of its shelf.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import { mediaTypeFromExt, ridesAsPointer } from "./content-handle.js";
import { base64UrlDecode, hex, niUriSha256FromHex, sha256HexBytesSync, sha256HexSync } from "./crypto.js";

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
  /** What a manifest told of the body beyond the fields above, each under its own field name (an icon's `artist`). */
  readonly fields?:   Readonly<Record<string, string>>;
}

/** The three facts a body should arrive with, spelled as the library's `show` card spells them; `licence` carries its terms. */
export type BodyFact = "maker" | "source" | "licence";

/**
 * WHAT THIS BODY LACKS. A maker reads off `artist`, else `author`; a source off `origin`; terms off `licence`. A blank word
 * records nothing. An acquire answers with this reading, and `library-reads.test.ts` holds the `show` card to it.
 */
export function bodyLacks(entry: Pick<LibraryEntryMeta, "origin" | "licence" | "fields">): readonly BodyFact[] {
  const none = (word: string | undefined): boolean => (word ?? "").trim() === "";
  return [
    ...(none(entry.fields?.["artist"]) && none(entry.fields?.["author"]) ? ["maker" as const] : []),
    ...(none(entry.origin) ? ["source" as const] : []),
    ...(none(entry.licence) ? ["licence" as const] : []),
  ];
}

/** The bodies that lack something, gathered one group to each set of missing facts, every body by its name. */
export function lackingBodies(entries: readonly Pick<LibraryEntryMeta, "name" | "origin" | "licence" | "fields">[]): readonly { readonly lacks: readonly BodyFact[]; readonly names: readonly string[] }[] {
  const groups = new Map<string, { lacks: readonly BodyFact[]; names: string[] }>();
  for (const entry of entries) {
    const lacks = bodyLacks(entry);
    if (lacks.length === 0) continue;
    const key = lacks.join(" ");
    const group = groups.get(key) ?? { lacks, names: [] };
    group.names.push(entry.name);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** The hex cid an RFC-6920 `ni:///sha-256;…` anchor carries, or null when it carries none. */
export function cidFromAnchor(anchor: string): string | null {
  const m = /^ni:\/\/\/sha-256;([A-Za-z0-9_-]{43})$/.exec(anchor.trim());
  if (!m) return null;
  const bytes = base64UrlDecode(m[1]!);
  return bytes.length === 32 ? hex(bytes) : null;
}

// ── The catalogue ────────────────────────────────────────────────────────────

/** The realm-relative path a shelf's catalogue rests at; its plugin fields ride beside it in `<path>.meta`. */
export function cataloguePath(kind: string): string {
  return `catalogues/${kind}.json`;
}

/** The title a shelf's catalogue wears as a plugin. */
export function catalogueTitle(kind: string): string {
  return `${libraryIndexTitle(kind)}/catalogue`;
}

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The fields the catalogue writes itself: no manifest names one of these for a body. */
const OWN_FIELDS: ReadonlySet<string> = new Set([
  "title", "text", "type", "version", "_canonical_uri", "_integrity", "textCid", "size", "anchor", "rests", "name", "source", "origin", "licence", "license",
  "ni", "shelf", "kind", "body", "cid", "pin", "plugin-type", "module-type", "created", "modified",
]);

/** May a manifest's word ride an entry under this field name? */
export function isCatalogueField(field: string): boolean {
  return /^[a-z][a-z0-9-]*$/.test(field) && !OWN_FIELDS.has(field);
}

/** A name's words as one address term: lower case letters and digits, every other run a hyphen. */
const termOf = (words: string): string => words.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * THE TITLE EACH BODY'S ENTRY STANDS AT: ITS LAST THREE FACTS, `lar:///<one>.<two>.<three>`. A body stands under a custody, a content
 * and a name, so `oracles/e-jing/hexagram-01.mem` reads `lar:///oracles.e-jing.hexagram-01`. A body whose entry names an `artist` holds
 * one fact more, between content and name, so `glyphs/game-icons/lorc-quill.svg` reads `lar:///game-icons.lorc.quill`: a glyph and its
 * catalogue entry read as one tiddler. A shelf that awaits its custody spells two terms. The name drops its extension; where two
 * bodies then spell one title each keeps its extension, and where that ties too each adds a digest of its own file name. The answer
 * hangs on the set of bodies alone, never on their order.
 */
export function entryTitles(kind: string, entries: readonly Pick<LibraryEntryMeta, "name" | "fields">[]): ReadonlyMap<string, string> {
  const shelf = kind.split("/").map(termOf);
  const spell = (e: Pick<LibraryEntryMeta, "name" | "fields">, level: number): string => {
    const dot = e.name.lastIndexOf(".");
    const artist = e.fields?.["artist"] ?? "";
    const named = termOf(artist) !== "" && e.name.startsWith(`${artist}-`);
    const lead = named ? artist.length + 1 : 0;
    const digest = sha256HexSync(e.name).slice(0, 8);
    const last = termOf(e.name.slice(lead, level === 0 && dot > lead ? dot : undefined)) || digest;
    return `lar:///${[...shelf, ...(named ? [termOf(artist)] : []), level === 2 ? `${last}-${digest}` : last].slice(-3).join(".")}`;
  };
  const level = new Map(entries.map((e) => [e.name, 0]));
  for (;;) {
    const at = new Map<string, string[]>();
    for (const e of entries) { const t = spell(e, level.get(e.name)!); at.set(t, [...(at.get(t) ?? []), e.name]); }
    const tied = [...at.values()].filter((names) => names.length > 1).flat().filter((name) => level.get(name)! < 2);
    if (tied.length === 0) return new Map(entries.map((e) => [e.name, spell(e, level.get(e.name)!)]));
    for (const name of tied) level.set(name, level.get(name)! + 1);
  }
}

/**
 * RENDER A SHELF'S CATALOGUE: the JSON a plugin tiddler holds as its text, one line per body, ascending by title, every key in one
 * order, so the same bodies always write the same bytes. `realm` and `commit` name once the pin most bodies share; an entry whose
 * pin differs spells its own whole (`<realm>@<commit>:<path>`), and an unpinned one names its file and no `rests`. A body that rides
 * as a pointer (an image) wears the house's own skinny handle, so a wiki draws its bytes by cid on first use. AN ENTRY SPELLS ITS DIGEST
 * ONCE: a pointer in `textCid`, any other body in `anchor`.
 */
export function renderShelfCatalogue(kind: string, entries: readonly LibraryEntryMeta[]): string {
  const pins = new Map<string, number>();
  for (const e of entries) if (e.rests) { const at = `${e.rests.realm}@${e.rests.commit}`; pins.set(at, (pins.get(at) ?? 0) + 1); }
  const shared = [...pins].sort(([a, n], [b, m]) => m - n || byText(a, b))[0]?.[0] ?? "";
  const titles = entryTitles(kind, entries);
  const lines = entries.map((e): readonly [string, Record<string, string>] => {
    const pin = e.rests ? `${e.rests.realm}@${e.rests.commit}` : "";
    const { tags = "", ...told } = e.fields ?? {};
    const pointer = ridesAsPointer(e.mediaType);
    return [titles.get(e.name)!, {
      ...(pointer ? { type: e.mediaType, textCid: e.cid } : { anchor: e.integrity }),
      ...(e.rests?.path.split("/").at(-1) === e.name ? {} : { name: e.name }),
      size: String(e.size),
      ...(e.rests ? { rests: pin === shared ? e.rests.path : renderRests(e.rests) } : {}),
      ...(e.origin ? { source: e.origin } : {}),
      ...(e.licence ? { licence: e.licence } : {}),
      ...Object.fromEntries(Object.entries(told).sort(([a], [b]) => byText(a, b))),
      tags: `${libraryIndexTitle(kind)}${tags ? ` ${tags}` : ""}`,
    }];
  }).sort(([a], [b]) => byText(a, b));
  const [realm = "", commit = ""] = shared.split("@");
  return [
    "{",
    ...(shared ? [`"realm": ${JSON.stringify(realm)},`, `"commit": ${JSON.stringify(commit)},`] : []),
    '"tiddlers": {',
    ...lines.map(([title, fields], i) => `${JSON.stringify(title)}: ${JSON.stringify(fields)}${i < lines.length - 1 ? "," : ""}`),
    "}", "}", "",
  ].join("\n");
}

/**
 * The catalogue's plugin fields, the `.meta` sidecar TiddlyWiki reads beside a `.json` file. NO `version` RIDES HERE: a counting number
 * acts as a hidden clock. The catalogue's own content address names its bytes, and the shelf's pet name names it for people.
 */
export function renderCatalogueMeta(kind: string): string {
  return [
    `description: Every body on the library shelf ${kind}, one tiddler each`,
    `name: library ${kind}`,
    "plugin-type: plugin",
    `title: ${catalogueTitle(kind)}`,
    "type: application/json",
  ].join("\n") + "\n";
}

/** One body as a shelf's index tells it, before the shelf's media law reads it. */
export interface ShelfIndexLine {
  readonly name:      string;
  readonly size:      number;
  readonly cid:       string;
  readonly integrity: string;
  readonly origin?:   string;
  readonly licence?:  string;
  readonly rests?:    ShelfRests;
  readonly fields?:   Readonly<Record<string, string>>;
}

/** What a shelf's index read: its bodies, the entries as a wiki lays them, and whatever would not read. */
export interface ShelfIndexReading {
  readonly lines:    readonly ShelfIndexLine[];
  /** The catalogue's entries as tiddlers, in its own order; none where the index rests as a table. */
  readonly tiddlers: readonly Readonly<Record<string, string>>[];
  /** Each entry or table line that describes no body: no digest, no name a shelf may hold, no byte count. */
  readonly unread:   readonly string[];
}

/** One line, or null where its words describe no body. */
function lineOf(name: string, bytes: string, integrity: string, more: Omit<ShelfIndexLine, "name" | "size" | "cid" | "integrity">): ShelfIndexLine | null {
  const size = Number(bytes), cid = cidFromAnchor(integrity);
  return !isShelfName(name) || bytes === "" || !Number.isInteger(size) || size < 0 || cid === null ? null : { name, size, cid, integrity, ...more };
}

/** Read a catalogue's text back; null where it holds no plugin's JSON at all. */
export function parseShelfCatalogue(text: string): ShelfIndexReading | null {
  let read: { realm?: unknown; commit?: unknown; tiddlers?: unknown };
  try { read = JSON.parse(text) as typeof read; } catch { return null; }
  if (read === null || typeof read !== "object" || read.tiddlers === null || typeof read.tiddlers !== "object") return null;
  const lines: ShelfIndexLine[] = [], tiddlers: Record<string, string>[] = [], unread: string[] = [];
  for (const [title, raw] of Object.entries(read.tiddlers as Record<string, unknown>)) {
    const f = Object.fromEntries(Object.entries((raw ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string"));
    const spelled = f["rests"] ?? "";
    const rests = spelled === "" ? null : parseRests(spelled) ?? parseRests(`${String(read.realm)}@${String(read.commit)}:${spelled}`);
    const [, ...words] = (f["tags"] ?? "").split(" ");
    const told = Object.fromEntries(Object.entries({ ...f, tags: words.join(" ") }).filter(([k, v]) => v !== "" && isCatalogueField(k)));
    const line = lineOf(f["name"] ?? rests?.path.split("/").at(-1) ?? "", f["size"] ?? "", f["anchor"] ?? (/^[0-9a-f]{64}$/.test(f["textCid"] ?? "") ? niUriSha256FromHex(f["textCid"]!) : ""), {
      ...(rests ? { rests } : {}), ...(f["source"] ? { origin: f["source"] } : {}), ...(f["licence"] ? { licence: f["licence"] } : {}),
      ...(Object.keys(told).length > 0 ? { fields: told } : {}),
    });
    // An entry spells its digest once. One a hand gave both spellings reads where they agree; two that disagree describe no one body.
    if (line === null || (f["textCid"] !== undefined && f["textCid"] !== line.cid)) { unread.push(title); continue; }
    lines.push(line);
    // AN ENTRY LAYS WHOLE: beside what the line spells, the body's own name, its cid and its pin with realm and commit, so a filter
    // finds a body by either handle and reads where it rests without the catalogue's header.
    tiddlers.push({ ...f, title, body: line.name, cid: line.cid, ...(line.rests ? { pin: renderRests(line.rests) } : {}) });
  }
  return { lines, tiddlers, unread };
}

/** The words an index page names its catalogue's anchor behind. */
const CATALOGUE_WORDS = "Catalogue anchor: ";

/** The content address of the catalogue an index page names, or null where the page names none (its index rests as a table). */
export function catalogueCidOf(text: string): string | null {
  const at = text.split("\n").find((l) => l.startsWith(CATALOGUE_WORDS));
  return at === undefined ? null : cidFromAnchor(at.slice(CATALOGUE_WORDS.length).replaceAll("`", ""));
}

/**
 * THE PAGE A SHELF'S INDEX CARRIER HOLDS: a few plain sentences, the catalogue's anchor, and a table a `<$list>` draws over the
 * shelf's tag, closed until a reader opens it and two hundred lines at a time.
 */
export function renderIndexPage(kind: string, anchor: string): string {
  const tagged = `all[shadows+tiddlers]tag[${libraryIndexTitle(kind)}]`;
  const find = `$:/state/library/find/${kind}`;
  return [
    `! Library — ${kind}`,
    "",
    "The ACQUIRED bodies this shelf holds. ''The bytes rest on the library realm's shelf'' —",
    `\`shelves/${kind}/<name>\`, never in a tracked SDM tree — ''and this page travels with them'': a reader`,
    "learns what the shelf holds, and how to verify it, without holding it.",
    "",
    `''To check a body with no tooling of ours'', open \`${cataloguePath(kind)}\` in the library realm in any text editor. It holds one line per body, and each line carries the body's byte count, its path and its SHA-256 digest. An image spells the digest as \`textCid\`: run \`sha256sum <file>\` and compare the two. Any other body spells it as \`anchor\`, the same digest in RFC-6920 form (\`ni:///sha-256;…\`, base64url). Where git serves the bytes, the file's own \`commit\` names the commit that holds them.`,
    "",
    `${CATALOGUE_WORDS}\`${anchor}\``,
    "",
    `Reference this shelf as \`${libraryRef(kind)}\`, one body as \`${libraryRef(kind, "<name>")}\` or by its cid — a name that travels, never a path.`,
    "",
    `<details><summary>Bodies: <$count filter="[${tagged}]"/></summary>`,
    "",
    `Find: <$edit-text tiddler="${find}" tag="input" default=""/> (the first 200 show)`,
    "",
    "<table><tr><th>Body</th><th>Bytes</th><th>Digest</th><th>Rests</th><th>Source</th><th>Licence</th></tr>",
    `<$list filter="[${tagged}search:title,rests,source,licence,tags{${find}}sort[title]limit[200]]">`,
    `<tr><td><$link/><$list filter="[<currentTiddler>get[body]suffix[.md]]"><$link to={{{ [<currentTiddler>addprefix[${libraryIndexTitle(kind)}/]] }}}> · read</$link></$list></td><td><$text text={{!!size}}/></td><td><code><$text text={{!!textCid}}/><$text text={{!!anchor}}/></code></td><td><$text text={{!!rests}}/></td><td><$text text={{!!source}}/></td><td><$text text={{!!licence}}/></td></tr>`,
    "</$list>",
    "</table>",
    "",
    "</details>",
  ].join("\n");
}

/**
 * READ A SHELF'S INDEX OFF ITS PAGE, wherever the page rests: the catalogue it names arrives through `resolve` by cid and answers
 * only where its bytes hash to that cid. `why` names a missing or unreadable catalogue, and the shelf then reads no line.
 */
export async function readShelfIndex(text: string, resolve: (cid: string) => Promise<Uint8Array | null>): Promise<ShelfIndexReading & { readonly why?: string }> {
  const cid = catalogueCidOf(text);
  const none = (why: string) => ({ lines: [], tiddlers: [], unread: [], why });
  if (cid === null) return none("the page names no catalogue anchor");
  const bytes = await resolve(cid).catch(() => null);
  if (!bytes) return none("the house serves no bytes under its catalogue's anchor");
  if (sha256HexBytesSync(bytes) !== cid) return none("the bytes served for its catalogue miss the anchor its page names");
  return parseShelfCatalogue(new TextDecoder().decode(bytes)) ?? none("its catalogue holds no plugin's JSON");
}

/** The media type a shelf body reads as, off its name's extension. */
export function shelfMediaType(name: string): string {
  return mediaTypeFromExt(name.includes(".") ? name.slice(name.lastIndexOf(".")) : "");
}

// Rendering the index CARRIER frame — routed through tw5's own canonical render — lives in `@lararium/node`'s
// `library-store.ts` (via `carrier-render.ts`), beside the fs shore that writes it. Mesh holds no frame grammar.
