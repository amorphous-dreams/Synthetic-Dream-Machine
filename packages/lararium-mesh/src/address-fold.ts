/**
 * address-fold — A SHORE SPEAKS THE ADDRESS, THE VESSEL RESOLVES IT ONCE (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address;
 * lar:///ha.ka.ba/memory/forge/plans/address-absorbs-the-recipe, Build C).
 *
 * `<realm?>:lar://<wiki?>/<path>`: a blank realm and a blank wiki name here. One call's `title=` folds into the hostless title
 * and the space (`recipe`) its island word names, through the island book the vessel's own wiki holds (`readQualifiedLar`, the one
 * parser). CLI, MCP, sigil and console share this fold because the call verb runs it before it picks a wiki to read.
 *
 * THE BEARING ROOT GOVERNS THE FIRST PATH SEGMENT, NEVER THE AUTHORITY (the operator, 2026-12-19): `lar://<wiki>/` carries no path
 * and names the wiki whole. Beside a `filter=` it picks that wiki and the title leaves the call; alone it refuses by name.
 *
 * A REALM WITH A BLANK WIKI FOLDS BY NAME (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki): `forge:lar:///x`
 * reads as `forge:lar://forge/x`, since every realm holds a wiki of its own pet name; a face's realm keeps its daemon wiki as its
 * default (`faces` maps the face's pet name to that wiki's space); a realm the book holds no label for refuses by name.
 *
 * THE PREFIX NAMES THE REALM, WHO@ NAMES THE SEAT (lar:///ha.ka.ba/memory/rulings/the-prefix-names-the-realm-who-names-the-seat): in
 * `<realm>:lar://<who>@<wiki>/<path>` the prefix says which realm and never an asker, and who says whose seat and names the ask uses.
 * The worn face's own who folds away; another lit face's seat with its `default` wiki folds to the standing visit (`target=h<N>`); a dark
 * face's refuses `face-not-open`; a who this house holds no face for refuses `address-who-unknown`. Naming a seat grants none.
 *
 * A LOCAL NAME RIDES THE FRAGMENT (lar:///ha.ka.ba/memory/rulings/local-names-ride-the-fragment): on a wiki's empty path the
 * fragment reads as a title, byte for byte after decoding. `lar://herm/#Room%204` and `lar://herm/#Room 4` read `Room 4` in herm.
 * An unescaped colon divides a title from a filter in TiddlyWiki, so it refuses by name and names the `%3A` cure.
 *
 * Refusals by name, never a literal title: address-out-of-reach, island-recipe-crossed, address-never-stands, address-malformed,
 * address-owner-unknown, address-who-unknown, face-not-open, cross-face-wiki-unreached, address-target-crossed, address-names-a-wiki, address-fragment-colon. A speaker's session form (`lar://alias:grant@host/…`)
 * rides untouched. Pure: no IO, no clock.
 */
import { readQualifiedLar } from "./realm-prefix.js";
import type { IslandBook } from "./island.js";

/** The faces a house holds, as the caller sees them: its own ordinal, each other lit face by pet name and ordinal, each dark one by pet name. */
export interface FaceVisits {
  /** The caller's own ordinal, null where the island cannot tell which face calls. */
  readonly self: number | null;
  /** Each other lit face's pet name bound to its ordinal: its realm folds to a visit. */
  readonly lit: Readonly<Record<string, number>>;
  /** The pet names of faces the house holds that stand shut: their realms refuse `face-not-open`. */
  readonly dark: readonly string[];
}

/** What a fold may know beyond the book: the caller's own face and the faces beside it. */
export interface AddressFoldContext {
  /** The caller's own face: its pet name bound to its daemon wiki's space (`recipe=default`). */
  readonly faces?: Readonly<Record<string, string>> | undefined;
  /** The other faces this house holds: a lit one's realm folds to a visit (`target=h<N>`), a dark one's refuses by name. */
  readonly visits?: FaceVisits | undefined;
}
/** A target word as the cross-face reactor reads it: an ordinal, or `h<N>`; any other word names no ordinal here. */
const ordinalOf = (raw: unknown): number | null => {
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) return raw;
  return typeof raw === "string" && /^h?(0|[1-9]\d*)$/.test(raw.trim()) ? Number(raw.trim().replace(/^h/, "")) : null;
};
/** A title that opens on `lar://`, with an optional owner prefix: the authority word captured. */
const LAR_OPENING = /^(?:[a-z][a-z0-9-]*:)*lar:\/\/([^/]*)/;

/** Why a title reads as an address the ruling never stands, by name. */
const NEVER_STANDS: Readonly<Record<string, string>> = {
  "owner-lar": "`lar` never names an owner",
  "stacked-prefix": "one owner prefix at most",
  "dotted-slug": "a wiki slug carries zero dots",
};
/** Refusals of the reader that name an authority-bearing word no wiki can hold. */
const MALFORMED = new Set(["slug-malformed", "who-malformed", "no-bearing-root", "owner-malformed", "empty-segment", "dot-segment"]);

/** A refusal by name: the code, what stands in the way, and the params of the plain call that cures it. */
export interface AddressRefusal { readonly reason: string; readonly detail: string; readonly cure?: Readonly<Record<string, unknown>> }

/** The params a call sends once its address folds, or the refusal that names why it cannot. */
export type AddressFold = { readonly params: Record<string, unknown>; readonly visit?: string; readonly refusal?: undefined } | { readonly refusal: AddressRefusal; readonly params?: undefined };

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

/**
 * Fold `title` into the hostless title and the space the island book binds its word to; every other param passes as given.
 * Hostless titles, titles outside the scheme (`Room 4`, `$:/config/x`) and session forms pass untouched.
 */
export function foldAddressParams(params: Readonly<Record<string, unknown>>, book: IslandBook, ctx: AddressFoldContext = {}): AddressFold {
  const title = params["title"];
  if (typeof title !== "string") return { params: { ...params } };
  const said = title.trim();
  const opening = LAR_OPENING.exec(said);
  if (opening === null) return { params: { ...params } };
  const read = readQualifiedLar(said);
  if (!read.ok) {
    if (read.refusal in NEVER_STANDS) {
      return { refusal: { reason: "address-never-stands", detail: `title=${said} reads ${read.refusal} (${NEVER_STANDS[read.refusal]}) (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing); write <realm>:lar://<wiki>/<path>` } };
    }
    // A hostless word and a session form (`alias:grant@host`) keep their present reading; an authority that names a wiki and fails the grammar never lands as a literal title.
    const authority = opening[1] ?? "";
    if (authority !== "" && !authority.includes(":") && MALFORMED.has(read.refusal)) {
      return { refusal: { reason: "address-malformed", detail: `title=${said} reads ${read.refusal}: an authority names a wiki, and its path opens on a three-term bearing root (lar://<wiki>/t1.t2.t3/…) or stands empty for the wiki whole` } };
    }
    return { params: { ...params } };
  }
  const { owner, who, grant, slug, root, path, pin, fragment } = read.lar;
  // A speaker's session form (`alias:grant@…`) names a turn's speaker, never an island.
  if (grant !== null) return { params: { ...params } };
  const whole = root === "";
  const hostless = `lar:///${path}${pin === null ? "" : `@${pin}`}${fragment === null ? "" : `#${fragment}`}`;
  // A blank wiki under a realm names that realm's own wiki (a face's realm: its daemon wiki).
  let space: string | null = null;
  let word = "";
  // THE PREFIX ALWAYS HOLDS A REALM, and a daemon face reads as a realm inside the house, so its pet name stands in that slot (the operator, 2026-12-19).
  // ANOTHER FACE'S REALM IS A VISIT (lar:///ha.ka.ba/memory/forge/design/lit-faces; faces-are-one-human): every face belongs to one human,
  // a lit face answers and a dark one refuses. The fold hands the standing cross-face reactor its own form (`target=h<N>`), whose laws
  // hold unchanged: the face's own engine answers, its personal and draft layers refuse, a write asks that face.
  const askedTarget = params["target"];
  // WHO@ NAMES THE SEAT (lar:///ha.ka.ba/memory/rulings/the-prefix-names-the-realm-who-names-the-seat): the prefix names a realm and never an
  // asker; who@ names the face whose seat and names the ask uses, and a blank who means the worn face. Naming a seat never grants it: a
  // lit face answers through the standing visit, a dark one refuses, and the house's own check of that seat stands at the door.
  const seatKnown = who !== null && ctx.visits !== undefined && (ctx.faces?.[who] !== undefined || ctx.visits.lit[who] !== undefined || ctx.visits.dark.includes(who));
  const seat = seatKnown ? who : null;
  if (seat === null && who !== null && ctx.visits !== undefined && book.spaceOf(`${owner === null ? "" : `${owner}:`}${who}@${slug}`) === null) {
    return { refusal: { reason: "address-who-unknown", detail: `title=${said} names the seat ${who}, and this house holds no face of that pet name (a who names a face's seat, and a typing slip mints none); drop ${who}@, or name a face this house holds` } };
  }
  // A face named by the prefix (its realm) or by who@ (its seat); the worn face folds away, so its own name beside the other reads as none.
  const face = seat ?? owner;
  const own = face !== null && ctx.faces?.[face] !== undefined;
  if (seat !== null && owner !== null && owner !== seat && (ctx.faces?.[seat] === undefined)) {
    return { refusal: { reason: "address-target-crossed", detail: `title=${said} names the realm ${owner} and the seat of ${seat}, two faces at once; a realm names where the ask stands and who@ whose seat it uses, so name one face`, cure: { title: said } } };
  }
  if (face !== null && ctx.visits !== undefined && !own) {
    const ordinal = ctx.visits.lit[face];
    const how = seat !== null ? `the seat of the face ${face}` : `the realm of the face ${face}`;
    if (ctx.visits.dark.includes(face)) {
      return { refusal: { reason: "face-not-open", detail: `title=${said} names ${how}, which stands shut on this island; a visit reads a lit face alone, and nothing ran` } };
    }
    if (ordinal !== undefined) {
      // A realm with a blank wiki, or a seat's default wiki, names the face's daemon wiki; any other wiki word names that face's
      // NAMED wiki, which the visit composes under the face's own catalog and seat (the island decides: a face that holds no seat
      // in it refuses `cross-face-wiki-unseated`, a wiki the house cannot reach `cross-face-wiki-unreached`).
      const named = slug !== null && !(seat !== null && slug === "default") ? slug : null;
      if (named !== null && !blank(params["recipe"]) && params["recipe"] !== named) {
        return { refusal: { reason: "address-target-crossed", detail: `title=${said} names the wiki ${named} through ${how}, and the call named recipe=${String(params["recipe"])}; drop recipe=, or name the one wiki`, cure: { title: said } } };
      }
      if (!blank(askedTarget) && ordinalOf(askedTarget) !== ordinal) {
        return { refusal: { reason: "address-target-crossed", detail: `title=${said} names ${how} (h${ordinal}), and the call named target=${String(askedTarget)}; drop target=, or name the one face`, cure: { title: said } } };
      }
      const visit = `h${ordinal}`;
      if (whole) {
        const folded = wholeOrFragment(params, said, named ?? undefined, fragment);
        return folded.refusal === undefined ? { params: { ...folded.params, target: visit }, visit: face } : folded;
      }
      return { params: { ...params, title: hostless, target: visit, ...(named !== null ? { recipe: named } : {}) }, visit: face };
    }
  }
  // The caller's own face beside a target that names another face reads two wikis at once, so it refuses by name.
  if (own && !blank(askedTarget) && ctx.visits !== undefined && ordinalOf(askedTarget) !== ctx.visits.self) {
    return { refusal: { reason: "address-target-crossed", detail: `title=${said} names the caller's own face ${face}, and the call named target=${String(askedTarget)}, another face; drop target=, or name that face`, cure: { title: said } } };
  }
  if (slug === null) {
    if (owner === null) {
      if (!whole) return { params: { ...params } };
      return wholeOrFragment(params, said, params["recipe"], fragment);
    }
    const faceSpace = ctx.faces?.[owner];
    if (faceSpace !== undefined) { space = faceSpace; word = owner; }
    else {
      word = `${owner}:${owner}`;
      space = book.spaceOf(word);
      if (space === null) {
        return { refusal: { reason: "address-owner-unknown", detail: `title=${said} names the realm ${owner} and no wiki, and this vessel's island book binds no wiki of that pet name and no face wears it (a realm's default wiki bears its pet name; a typing slip mints no realm); read the hostless title=${hostless}, or name the wiki: ${owner}:lar://<wiki>/…`, cure: { title: hostless } } };
      }
    }
  } else {
    // The worn face's own seat folds away: its names are the ones the book already reads.
    const island = `${who === null || seat !== null ? "" : `${who}@`}${slug}`;
    word = owner === null ? island : `${owner}:${island}`;
    space = book.spaceOf(word);
  }
  if (space === null) {
    const islands = book.petnames();
    return { refusal: { reason: "address-out-of-reach", detail: `title=${said} names the island ${word}, and this vessel's island book binds no space to it (${islands.length > 0 ? `it binds ${islands.join(", ")}` : "it binds none"}; a realm never stands in an authority slot and rides beside it as <realm>:lar://<wiki>/…); read the hostless title=${hostless} with the recipe that holds it`, cure: { title: hostless } } };
  }
  const named = params["recipe"];
  if (!blank(named) && named !== space) {
    return { refusal: { reason: "island-recipe-crossed", detail: `title=${said} names the ${word} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${hostless} recipe=${String(named)}`, cure: { title: said } } };
  }
  if (whole) return wholeOrFragment(params, said, space, fragment);
  return { params: { ...params, title: hostless, recipe: space } };
}

/** A wiki named whole: a fragment there reads as the plain local title (a colon refuses), a bare one as the whole wiki. */
function wholeOrFragment(params: Readonly<Record<string, unknown>>, said: string, space: unknown, fragment: string | null): AddressFold {
  if (fragment === null || fragment === "") return wholeWiki(params, said, space);
  if (fragment.includes(":")) {
    const cure = `${said.slice(0, said.indexOf("#"))}#${fragment.replace(/:/g, "%3A")}`;
    return { refusal: { reason: "address-fragment-colon", detail: `title=${said} carries an unescaped colon in its fragment, where TiddlyWiki divides a title from a filter; write %3A for each colon: ${cure}`, cure: { title: cure } } };
  }
  let title: string;
  try { title = decodeURIComponent(fragment); }
  catch { return { refusal: { reason: "address-malformed", detail: `title=${said} carries a fragment that reads as no percent-encoded title` } }; }
  return { params: blank(space) ? { ...params, title } : { ...params, title, recipe: space } };
}

/** A title naming a wiki whole: beside a filter it picks the wiki and leaves the call; alone it refuses by name. */
function wholeWiki(params: Readonly<Record<string, unknown>>, said: string, space: unknown): AddressFold {
  if (blank(params["filter"])) {
    return { refusal: { reason: "address-names-a-wiki", detail: `title=${said} names a wiki whole and carries no path, so no one record answers; pair it with filter= to read the wiki's records`, cure: { title: said, filter: "[all[tiddlers]limit[20]]" } } };
  }
  const { title: _title, ...rest } = params;
  return { params: blank(space) ? { ...rest } : { ...rest, recipe: space } };
}
