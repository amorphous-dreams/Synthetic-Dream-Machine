/**
 * realm-prefix — a realm prefixes the crossing (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing). One isomorphic read
 * of `[<owner>:]lar://[<who>@][<slug>]/<root>[/<path>][#<fragment>]`, the carriage that prefixes a reference leaving its
 * realm, and the reader's strip of its own realm and wiki. The wiki VM (kilo's crossing) and every Node seat read through here.
 * DAM: no clock, no state; imports nothing. Anchor: lar:///ha.ka.ba/lararium/mesh/lar-uris#/owner-prefix
 *
 *   qualified-lar = [ owner-petname ":" ] lar-uri
 *   owner-petname = %x61-7A *( %x61-7A / DIGIT / "-" )   ; 2..32 lowercase, one petname table for realms and faces
 *   lar-uri       = "lar://" [ [ userinfo "@" ] wiki-word ] "/" [ root [ path ] [ pin ] ] [ "#" fragment ]   ; no path names the wiki itself
 *   userinfo      = who [ ":" grant ]                     ; the first "@" ends it; a grant makes the session form
 *   wiki-word     = %x61-7A|DIGIT *62( %x61-7A / DIGIT / "-" / "_" )   ; may open on a digit; zero dots: no DNS semantics
 *   pin           = "@sha256:" 64( DIGIT / %x61-66 )      ; after the last segment, apart from the path
 */

// ONE NAME LAW (lar:///ha.ka.ba/memory/rulings/local-names-ride-the-fragment): each word an address names reads one grammar, by
// what it names. A WIKI WORD fills the authority's host slot and the label slug a wiki rests under; a HANDLE fills the userinfo's
// who (the part before "@", never the host); an OWNER PETNAME rides the prefix and opens on a letter, as a scheme does.
/** The wiki word as a pattern source: lowercase letters, digits, hyphen, underscore; may open on a digit; zero dots. */
export const WIKI_WORD_SOURCE = "[a-z0-9][a-z0-9_-]{0,62}";
/** A wiki word: the authority's host slot, a wiki's slug, a label's petname. A dot would blur the host into DNS web2. */
export const WIKI_WORD = new RegExp(`^${WIKI_WORD_SOURCE}$`);
/**
 * A ROOM'S ID: `r`, then twenty-six letters of small base32, 130 bits. It says no word and no maker, so no rename touches it, and
 * nobody matches one on purpose. It opens on a letter and reads as a wiki word, so every slot of an address takes it. No name a
 * person gives may wear this shape.
 */
export const roomIdShaped = (word: string): boolean => /^r[a-z2-7]{26}$/.test(word);
/** A handle as a pattern source: one lowercase word, a pet name or a key-id, so it may open on a digit; dots may join its parts, since the userinfo never enters the host. */
export const HANDLE_SOURCE = "[a-z0-9][a-z0-9-]{0,62}(?:\\.[a-z0-9][a-z0-9-]{0,62})*";
/** A handle (the `who` of `<who>@<wiki>`): colon-free; a colon would make the session form's grant. */
export const HANDLE_WORD = new RegExp(`^${HANDLE_SOURCE}$`);

/** An owner petname: a realm's or a face's, one table for both; 2..32 lowercase, opening on a letter. */
export const OWNER_PETNAME = /^[a-z][a-z0-9-]{1,31}$/;
/** A path root: dot-separated terms, each a word or a hyphen-joined compound. */
const PATH_ROOT = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
/**
 * HOW A ROOT READS (lar:///ha.ka.ba/lares/api/pono/here-and-home#/gradient): three terms, the best formed; another count of dotted
 * terms; one word. Every rung names a record. A door that mints a name (a breath, a msg's end) asks for `bearing` itself.
 */
export type RootRung = "bearing" | "partial" | "word";
const rungOf = (root: string): RootRung => ({ 1: "word", 3: "bearing" } as const)[root.split(".").length] ?? "partial";
/**
 * SCHEME-NAMED PREFIXES NAME SHORES: a prefix spelled as another IANA scheme names the SHORE owner bridging to that scheme's world
 * behind a causal-island boundary (`https:lar://…` the web shore's holdings). No ordinary realm or face takes such a name.
 */
export const SHORE_SCHEMES: ReadonlySet<string> = new Set(["https", "http", "did", "tag", "urn", "data", "file", "ipfs", "dns", "mailto"]);

/** Why a word reads as no qualified lar URI. */
export type QualifiedRefusal =
  | "not-lar"         // no `lar://` stands in the word
  | "owner-lar"       // `lar:lar://…`: `lar` never names an owner
  | "stacked-prefix"  // `<a>:<b>:lar://…`: one prefix at most
  | "owner-malformed" // the prefix reads as no owner petname
  | "dotted-slug"     // `lar://<slug>.<realm>/…`: a slug carries zero dots
  | "slug-malformed"  // the slug reads outside the slug grammar
  | "who-malformed"   // an empty `@`-speaker, or a who that reads as no handle
  | "empty-segment"   // `//` inside the path or a trailing `/`
  | "dot-segment"     // a `.` or `..` path segment
  | "no-bearing-root"; // the path opens on no root: a blank term, or a character outside the grammar

/** A qualified lar URI read apart. `inner` holds the untouched `lar://…` the prefix wraps (referential opacity). */
export interface QualifiedLar {
  /** The owner petname the prefix names (null: unprefixed, read in the reader's own realm). */
  readonly owner: string | null;
  /** True where the owner spells an IANA scheme: a shore owner, never an ordinary realm. */
  readonly shore: boolean;
  /** The speaker's handle (`lar://<who>@<slug>/…`), the userinfo before its colon; null where none speaks. */
  readonly who: string | null;
  /** The grant after the userinfo's colon (`lar://<who>:<grant>@<slug>/…`, the session form); null where none stands. */
  readonly grant: string | null;
  /** The content pin (`@sha256:<hex>` after the last segment), kept apart from the path; null where none stands. */
  readonly pin: string | null;
  /** The wiki slug (null: hostless `lar:///…`, here). */
  readonly slug: string | null;
  /** The path's root, best formed as `t1.t2.t3`; empty where the word names the whole wiki (no path). */
  readonly root: string;
  /** How the root reads on the gradient; null where no path stands. */
  readonly rung: RootRung | null;
  /** The path past the authority, opening on the root, without the pin and the fragment: `<root>[/<segments>]`. */
  readonly path: string;
  /** The fragment past `#`, null where none stands. */
  readonly fragment: string | null;
  /** The inner `lar://…`, exactly as written. */
  readonly inner: string;
}

export type QualifiedRead = { readonly ok: true; readonly lar: QualifiedLar } | { readonly ok: false; readonly refusal: QualifiedRefusal };

const SCHEME = "lar://";
const PIN = /@sha256:[0-9a-f]{64}$/;

/**
 * A NAME READS WITHOUT ITS CAPITALS, as `names-at-the-shore` compares it: `Kitchen` and `kitchen` name one realm, one person, one
 * wiki, and the address reads back in small letters. A session form's alias, a path and a fragment read as written.
 */
const asNamed = (word: string): string => word.toLowerCase();

/** Read a word as a qualified lar URI, or name why it reads as none. */
export function readQualifiedLar(word: string | null | undefined): QualifiedRead {
  const raw = String(word ?? "").trim();
  const at = raw.indexOf(SCHEME);
  // A fragment may carry a raw local title (`lar:///#Room 4`); whitespace anywhere before it reads as no address.
  const hashAt = raw.indexOf("#");
  if (at < 0 || /\s/.test(hashAt < 0 ? raw : raw.slice(0, hashAt))) return { ok: false, refusal: "not-lar" };
  let owner: string | null = null;
  if (at > 0) {
    const prefix = raw.slice(0, at);
    if (!prefix.endsWith(":")) return { ok: false, refusal: "not-lar" };
    const name = asNamed(prefix.slice(0, -1));
    if (name.includes(":")) return { ok: false, refusal: "stacked-prefix" };
    if (name === "lar") return { ok: false, refusal: "owner-lar" };
    if (!OWNER_PETNAME.test(name)) return { ok: false, refusal: "owner-malformed" };
    owner = name;
  }
  const inner = raw.slice(at);
  const rest = inner.slice(SCHEME.length);
  const slash = rest.indexOf("/");
  if (slash < 0) return { ok: false, refusal: "no-bearing-root" };
  const authority = rest.slice(0, slash);
  let who: string | null = null;
  let grant: string | null = null;
  let slug: string | null = null;
  if (authority.length > 0) {
    // THE FIRST "@" ENDS THE USERINFO (RFC 3986 §3.2.1); a ":" inside it divides who from grant. The host word stands after it.
    const atSign = authority.indexOf("@");
    const space = asNamed(atSign >= 0 ? authority.slice(atSign + 1) : authority);
    if (atSign >= 0) {
      const userinfo = authority.slice(0, atSign);
      const colon = userinfo.indexOf(":");
      who = colon >= 0 ? userinfo.slice(0, colon) : asNamed(userinfo);
      grant = colon >= 0 ? userinfo.slice(colon + 1) : null;
      if (who.length === 0 || (grant !== null && grant.length === 0)) return { ok: false, refusal: "who-malformed" };
      // A session form's alias reads as written; a plain who reads as a handle, or as none.
      if (grant === null && !HANDLE_WORD.test(who)) return { ok: false, refusal: "who-malformed" };
    }
    if (space.includes(".")) return { ok: false, refusal: "dotted-slug" };
    // A seat may stand with its wiki blank (`lar://<who>@/…`): that face's own daemon wiki. A session speaker names its host.
    if (space !== "" || who === null || grant !== null) {
      if (!WIKI_WORD.test(space)) return { ok: false, refusal: "slug-malformed" };
      slug = space;
    }
  }
  const afterAuthority = rest.slice(slash + 1);
  const hash = afterAuthority.indexOf("#");
  let path = hash < 0 ? afterAuthority : afterAuthority.slice(0, hash);
  const fragment = hash < 0 ? null : afterAuthority.slice(hash + 1);
  // THE PIN RIDES AFTER THE LAST SEGMENT, apart from the path (`…/x@sha256:<64 hex>`).
  let pin: string | null = null;
  const pinned = PIN.exec(path);
  if (pinned !== null) { pin = pinned[0].slice(1); path = path.slice(0, pinned.index); }
  // THE ROOT GOVERNS THE FIRST PATH SEGMENT, NEVER THE AUTHORITY (the operator, 2026-12-19): a word with no path
  // (`lar://forge/`, `lar:///`) carries no segment for a root to fail, and names the wiki itself (`root` and `path` read empty).
  const root = path.split("/")[0] ?? "";
  if (path !== "" && !PATH_ROOT.test(root)) return { ok: false, refusal: "no-bearing-root" };
  if (path !== "") {
    const segments = path.split("/");
    if (segments.some((segment) => segment === "")) return { ok: false, refusal: "empty-segment" };
    if (segments.some((segment) => segment === "." || segment === "..")) return { ok: false, refusal: "dot-segment" };
  }
  return { ok: true, lar: { owner, shore: owner !== null && SHORE_SCHEMES.has(owner), who, grant, pin, slug, root, rung: root === "" ? null : rungOf(root), path, fragment, inner } };
}

/** The qualified URI read apart, or null where it reads as none. */
export const qualifiedLarOf = (word: string | null | undefined): QualifiedLar | null => {
  const read = readQualifiedLar(word);
  return read.ok ? read.lar : null;
};

/** The word an address speaks its wiki by: `<wiki>`, or `<who>@<wiki>` where a seat speaks; null where the wiki stands blank. */
export const islandWordOf = (lar: Pick<QualifiedLar, "who" | "slug">): string | null =>
  lar.slug === null ? null : lar.who === null ? lar.slug : `${lar.who}@${lar.slug}`;

/** The title an address names inside its wiki: its path, pin and fragment with no place named (`lar:///…`). */
export const titleOfLar = (lar: Pick<QualifiedLar, "path" | "pin" | "fragment">): string =>
  qualifiedLarText({ owner: null, who: null, slug: null, path: lar.path, pin: lar.pin, fragment: lar.fragment });

/**
 * THE ISLAND DROPPED ON PURPOSE, for a shrine alone: a stream breathes on one wiki of this realm and rests on another, so
 * `lar://forge/x`, `lar://iris@forge/x` and `lar:///x` read as one title. Another realm and another face's own wiki hold their own
 * shrines, so those answer as written, as a session form and a plain word do. Two places read as two records everywhere else.
 */
export function placelessTitle(word: string): string {
  const lar = qualifiedLarOf(word);
  if (lar === null || lar.owner !== null || lar.grant !== null) return word;
  return lar.who !== null && (lar.slug === null || lar.slug === "default") ? word : titleOfLar(lar);
}

/** Whether a word names a wiki whole: an address with an empty path and no fragment (`lar://notes/`, `forge:lar:///`, `lar:///`). */
export function namesWholeWiki(word: unknown): boolean {
  const lar = typeof word === "string" ? qualifiedLarOf(word) : null;
  return lar !== null && lar.root === "" && lar.fragment === null;
}

/**
 * THE WIKI A WORD NAMES, for an act whose object stands as a wiki (`takes/wiki`): `lar://notes/` and the bare `notes` read as one.
 * An address that names a page, a face's seat, another realm or no wiki answers why; a word that carries no address rides as written.
 */
export function wikiWordOf(said: string): { readonly word: string } | { readonly why: string } {
  const read = readQualifiedLar(said);
  if (!read.ok) return read.refusal === "not-lar" ? { word: said } : { why: `a wiki, lar://<wiki>/ (${read.refusal})` };
  if (!namesWholeWiki(said)) return { why: "a wiki alone, lar://<wiki>/, and this address names a page" };
  if (read.lar.owner !== null || read.lar.who !== null) return { why: "a wiki this face holds, lar://<wiki>/, with no realm and no seat before it" };
  return read.lar.slug === null ? { why: "a wiki by name, lar://<wiki>/" } : { word: read.lar.slug };
}

/** Write a qualified URI back from its parts: the prefix where an owner stands, then the inner URI. */
export function qualifiedLarText(parts: Pick<QualifiedLar, "owner" | "who" | "slug" | "path" | "fragment"> & Partial<Pick<QualifiedLar, "grant" | "pin">>): string {
  const userinfo = parts.who === null ? "" : `${parts.who}${parts.grant == null ? "" : `:${parts.grant}`}@`;
  const authority = `${userinfo}${parts.slug ?? ""}`;
  const inner = `${SCHEME}${authority}/${parts.path}${parts.pin == null ? "" : `@${parts.pin}`}${parts.fragment === null ? "" : `#${parts.fragment}`}`;
  return parts.owner === null ? inner : `${parts.owner}:${inner}`;
}

/**
 * May an ordinary realm or face take this petname? The owner grammar holds, `lar` stays out, and every scheme-spelled name stays
 * reserved for its shore. Null where it may; else the reason, by name.
 */
export function ownerPetnameRefusal(name: string): "owner-lar" | "owner-malformed" | "owner-shore" | null {
  if (name === "lar") return "owner-lar";
  if (!OWNER_PETNAME.test(name)) return "owner-malformed";
  return SHORE_SCHEMES.has(name) ? "owner-shore" : null;
}

/**
 * THE REALM A RECORD READS IN: its `namespace` field (laid by the deserializer from the `.mem` head's `namespace=`, the one field on
 * disk and in memory), where that field names an owner petname. Glyph namespaces (`ॐ ँ`) and an absent field name no realm: the
 * record reads in its reader's realm.
 */
export function realmOfRecord(fields: Readonly<Record<string, unknown>> | null | undefined): string | null {
  const ns = String(fields?.["namespace"] ?? "").trim();
  return ownerPetnameRefusal(ns) === null ? ns : null;
}

/** Where a reference stands or a reader reads: its realm (owner petname) and its wiki slug, either unknown (null). */
export interface Standpoint { readonly realm: string | null; readonly wiki: string | null }

/**
 * THE CARRIAGE: a reference leaving `from` for `to`. Crossing a wiki it absolutizes `lar:///…` to `lar://<from.wiki>/…`; crossing
 * a realm it prefixes `<from.realm>:` onto the untouched inner URI. A prefixed reference rides as written; a word reading as no
 * lar URI rides as written, and so does a hostless one whose wiki stands unknown. Within one wiki and realm nothing changes.
 */
export function carriedRef(ref: string, from: Standpoint, to: Standpoint): string {
  const lar = qualifiedLarOf(ref);
  if (lar === null || lar.owner !== null) return ref;
  const leavesRealm = from.realm !== null && from.realm !== to.realm;
  const leavesWiki = leavesRealm || (from.wiki !== null && from.wiki !== to.wiki);
  if (!leavesWiki) return ref;
  if (lar.slug === null && (from.wiki === null || lar.who !== null)) return ref; // no wiki to name, or a seat's own: the reference rides as written
  return qualifiedLarText({ ...lar, slug: lar.slug ?? from.wiki, owner: leavesRealm ? from.realm : null });
}
