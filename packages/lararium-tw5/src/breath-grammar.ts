/**
 * breath-grammar — THE WORDS AND ADDRESSES A BREATH KEEPS (ah.lands.as-its-own-entry): the grammar `ah`, `hum`, `msg` and a
 * summons read before anything lands. A pet name (lowercase, hyphen-joined, never a `#`: `#` carries the slot), a bearing (a
 * three-term `ha.ka.ba` root, bare or under a `lar:` URI), an address a msg may name (a Spirit, a place by its `lar:` address, a
 * repository's branch), one line of words (`NOTE_MAX`), a slug, and a pointer `<title>@<hash>`. Pure: no wiki, no door, no clock.
 *
 * It once rode inside `stream-entries`, beside the msg door's log graph; the log graph now reads as `msg-log`, and a stream's own
 * breaths land as entries `<stream>/ah/<h8>` (`@lararium/mesh/spirit-stack`).
 */
import { refSplit } from "@lararium/mesh/spirit-summons";
import { HANDLE_WORD, qualifiedLarOf } from "@lararium/mesh/realm-prefix";

/** The longest note an entry carries, in characters: one line, the role law. */
export const NOTE_MAX = 300;

/** One segment of a name: lowercase letters and digits, hyphen-joined (the stage path segment). */
const SEGMENT = "[a-z0-9]+(?:-[a-z0-9]+)*";
const PET_NAME = new RegExp(`^${SEGMENT}$`);
/** A bearing: a three-term `ha.ka.ba` root, bare or under a `lar:` URI (local or session form), a path and a slot past it optional. */
const BEARING = new RegExp(`^(?:lar://[^/\\s]*/)?${SEGMENT}\\.${SEGMENT}\\.${SEGMENT}(?:/[^\\s#]*)?(?:#\\S*)?$`);
/** A repository's branch, named industry-style (a Go module@version): `<host>/<owner>/<repo>@<branch>`, the branch a wave lands
 *  on. The host carries a dot and may carry a port; the path carries two segments or more (a group's subgroup); the branch may
 *  carry slashes (`spirit/x`). */
const REPO_BRANCH = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::[0-9]+)?(?:\/[A-Za-z0-9._-]+){2,}@[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

/** A stream's name read: the pet it names. Null where the name breaks the pet-name grammar (a `#` among it: `#` carries the slot). */
export function readStream(raw: string): { readonly pet: string } | null {
  const word = raw.trim();
  return PET_NAME.test(word) ? { pet: word } : null;
}

/** True where a name reads a bare pet: the Spirit, and the one stream every stream of it writes. */
export const isPetName = (raw: string): boolean => PET_NAME.test(raw.trim());

/** True where a `to` names a repository's branch (`github.com/<owner>/<repo>@develop`): no stream writes as it (talos-gates). */
export const isRepoAddress = (raw: string): boolean => REPO_BRANCH.test(raw);

/**
 * True where a `to` names a PLACE by its `lar:` address (msg.names.another-island): a hostless `lar:///<root>/…` (here), an
 * island's space `lar://<slug>/<root>/…` or `lar://<who>@<slug>/…`, or a realm-prefixed crossing `<realm>:lar://<slug>/…`, its
 * path opening on a three-term bearing root (the parser reads looser ones; a msg's end keeps three), read through the one parser (`@lararium/mesh` `readQualifiedLar`). A speaker's
 * session form (`lar://alias:grant@host/…`) names a turn's speaker, never a place, and reads as none. Kilo's `wire` pass reads the
 * space through the island book when the entry lands; this reads the grammar alone.
 */
export function isPlaceAddress(raw: string): boolean {
  const lar = qualifiedLarOf(raw.trim());
  return lar !== null && lar.rung === "bearing" && lar.grant === null && (lar.who === null || HANDLE_WORD.test(lar.who)) && (lar.slug !== null || lar.owner === null);
}

/** One stream's name, `<pet>/<a.b.c>`, or as a session's title wears it, `<pet>:familiar/<a.b.c>`: the pet and the bearing it names, or null. */
export function readSessionName(raw: string): { readonly pet: string; readonly bearing: string } | null {
  const named = SESSION_NAME.exec(raw.trim());
  return named === null || !PET_NAME.test(named[1]!) ? null : { pet: named[1]!, bearing: named[2]! };
}
const SESSION_NAME = /^(?:lar:\/\/)?([a-z0-9][a-z0-9-]{0,62})(?::familiar(?:@[^\s/]+)?)?\/([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)$/;

/** True where a `to` names a Spirit (`lares-alpha`), a place by its `lar:` address, or a repository's branch. */
export const isAddress = (raw: string): boolean => PET_NAME.test(raw) || isPlaceAddress(raw) || isRepoAddress(raw);

/** True where a word reads a bearing: a three-term `ha.ka.ba` root, bare or under a `lar:` URI (`spirit.names.drop-the-hash`). */
export const isBearing = (raw: string): boolean => BEARING.test(raw.trim());

/** An entry's slug: lowercase words, hyphen-joined, the first few of the source (a given slug, or the note), never empty. */
export function slugOf(source: string): string {
  const words = source.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).slice(0, 6);
  let slug = "";
  for (const word of words) {
    const next = slug === "" ? word : `${slug}-${word}`;
    if (next.length > 48) break;
    slug = next;
  }
  return slug === "" ? "msg" : slug;
}

/** The fault a note carries, or null where it lands: one line, `NOTE_MAX` characters or fewer, never blank. */
export function noteFault(note: string): "note-needed" | "note-one-line" | "note-too-long" | null {
  if (note.trim() === "") return "note-needed";
  if (/[\r\n]/.test(note)) return "note-one-line";
  return [...note].length > NOTE_MAX ? "note-too-long" : null;
}

/** A pointer read: the title it names and the hash it pins, null where the word names no hash. */
export interface Pointer {
  readonly title: string;
  readonly hash: string | null;
}

/** `<title>@<hash>` split on the last `@` whose tail holds no `/` (a session form's authority keeps its own `@`); a bare title pins nothing. */
export function pointerOf(raw: string): Pointer {
  const { head, hash } = refSplit(raw);
  return { title: head, hash };
}
