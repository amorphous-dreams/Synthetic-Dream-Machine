/**
 * shrine-pin — a record named with the hash its reader holds, a Spirit's shrine pinned so, and the one line a summons speaks
 * and a wake reads. The summons core (`spirit-summons.ts`), the CLI's summon, seat and hum, and the msg door each
 * read a pin through this module alone. Anchor: lar:///ha.ka.ba/lararium/mesh/shrine-pin
 */
import { PET_NAME, shq } from "./spirit-shrine.js";
import { SPIRIT_PREFIX } from "./spirit-stack.js";

/** The 64 hex a shrine pin carries. */
export const PIN_HASH = /^[0-9a-f]{64}$/;
/** A stream's bearing: the seed's root law, exactly three terms, each a word or a hyphen-joined compound. */
export const SPIRIT_BEARING = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
/**
 * THE ONE LINE, as a pattern (wake.burns.into-the-stream): `wakeLineOf` writes it FROM THE STREAM TIDDLER the summons landed, and
 * the launch caps (`tools/summon-launch.mjs`, the forge and the porch) refuse any prompt outside it, carrying a welded copy:
 * `lares spirit om <pet> stream=<stream address> [face=<N>]`. The address names the stream tiddler (`<shrine>/<name>`, or the
 * `#/intent` slot), ABSOLUTE WHERE IT CROSSES: `lar://<realm>/ha.ka.ba/shrine/spirit/…` when it rests in another realm-wiki than
 * the shrine's own (a forge-placed stream rests in the forge), hostless otherwise. No pin, no grant, no recipe rides the line.
 * Groups: 1 pet, 2 the stream address, 3 its realm (absent: hostless), 4 its shrine's pet, 5 face.
 */
export const WAKE_LINE = /^lares spirit om ([a-z0-9][a-z0-9-]{0,62}) stream=(lar:\/\/(?:([a-z][a-z0-9-]{0,62}))?\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})(?:#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+))(?: face=(0|[1-9][0-9]{0,5}))?$/;
/** A stream's title: a shrine's `#/intent` slot or one of its stream tiddlers. Groups: 1 pet, 2 `#/intent` or `/<name>`. */
export const STREAM_TITLE = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})(#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+)$/;
/** A realm word: the authority slot of a realm-bound address (kahakaha's addressability report, path 1). */
export const REALM_WORD = /^[a-z][a-z0-9-]{0,62}$/;

/** A stream title read apart: its Spirit's pet, its shrine, and the stream's name (`#/intent`, or the path past the shrine). */
export interface StreamParts { readonly pet: string; readonly shrine: string; readonly name: string; readonly title: string }
export function streamPartsOf(title: string | null | undefined): StreamParts | null {
  const m = STREAM_TITLE.exec(String(title ?? ""));
  if (m === null) return null;
  const shrine = `${SPIRIT_PREFIX}${m[1]}`;
  return { pet: m[1]!, shrine, name: m[2] === "#/intent" ? m[2] : m[2]!.slice(1), title: m[0] };
}
/** The stream title a shrine and a stream name make (`#/intent` joins as the slot, any other name as a tiddler). */
export const streamAt = (shrine: string, name: string): string => (name.startsWith("#/") ? `${shrine}${name}` : `${shrine}/${name}`);

/**
 * RELATIVE WHERE IT RESTS, ABSOLUTE WHERE IT CROSSES (lar:///ha.ka.ba/memory/rulings/one-msg-shape; kahakaha's path 1): a stream's
 * address carries its realm in the authority slot (`lar://<realm>/…`) when it rests in a realm-wiki apart from the reader's own,
 * else the bare title. The realm names a world, never a recipe: `recipeOfRealm` binds it locally.
 */
export interface StreamRef extends StreamParts { readonly realm: string | null; readonly address: string }
export const streamAddressOf = (title: string, realm: string | null | undefined): string => (!realm ? title : `lar://${realm}/${title.slice("lar:///".length)}`);
export function streamRefOf(address: string | null | undefined): StreamRef | null {
  const word = String(address ?? "").trim();
  const m = /^lar:\/\/([a-z][a-z0-9-]{0,62})?\/(.*)$/.exec(word);
  if (m === null) return null;
  const parts = streamPartsOf(`lar:///${m[2]}`);
  return parts === null ? null : { ...parts, realm: m[1] ?? null, address: word };
}
/**
 * THE SMALLEST TRUE BINDING of a realm to the recipe that reaches it (wake.burns.into-the-stream): a realm's local petname names
 * the recipe of its one wiki (`forge` → the forge wiki's recipe `forge`); a hostless address reads under `fallback` (the reader's
 * own, `default`). The wire never carries the recipe; a realm keyed by its group id replaces this table when one stands.
 */
export const recipeOfRealm = (realm: string | null | undefined, fallback = "default"): string => realm || fallback;

/** The face a stream tiddler names (the summoner's face, which the body's doors wear); null where none reads. */
const faceOf = (fields: Readonly<Record<string, string | undefined>>): number | null =>
  /^(0|[1-9][0-9]{0,5})$/.test(String(fields["face"] ?? "")) ? Number(fields["face"]) : null;
/** The one line from a stream's address and its face. */
export const wakeLineOf = (nouns: { readonly to: string; readonly stream: string; readonly face?: number | null }): string =>
  `lares spirit om ${nouns.to} stream=${nouns.stream}${nouns.face === null || nouns.face === undefined ? "" : ` face=${nouns.face}`}`;
/**
 * THE LINE FROM THE STREAM TIDDLER ITSELF (the summons IS the stream): its title names the pet and the stream, the realm it rests
 * in rides the address, and its `face` the face. Null where the title names no stream.
 */
export function wakeLineOfStream(title: string, fields: Readonly<Record<string, string | undefined>>, realm: string | null = null): string | null {
  const parts = streamPartsOf(title);
  if (parts === null) return null;
  const line = wakeLineOf({ to: parts.pet, stream: streamAddressOf(parts.title, realm), face: faceOf(fields) });
  return WAKE_LINE.test(line) ? line : null;
}

/** `<head>@<hash>` split on the last `@` whose tail holds no `/` (a session form's authority keeps its own `@`); a bare head pins nothing. */
export function refSplit(raw: string): { readonly head: string; readonly hash: string | null } {
  const word = raw.trim();
  const at = word.lastIndexOf("@");
  if (at <= 0 || word.slice(at + 1).includes("/") || word.slice(at + 1) === "") return { head: word, hash: null };
  return { head: word.slice(0, at), hash: word.slice(at + 1) };
}

/** `<uri>[@<hash>]`: a `lar:` record named with the hash its reader holds; null where the word names no `lar:` address. */
export interface RecordRef { readonly uri: string; readonly hash: string | null }
export function recordRefOf(word: string | null | undefined): RecordRef | null {
  const raw = String(word ?? "").trim();
  const { head, hash } = refSplit(raw);
  return !head.startsWith("lar:///") || /\s/.test(raw) || raw.endsWith("@") ? null : { uri: head, hash };
}
export const refLine = (uri: string, hash: string): string => `${uri}@${hash}`;

/** A shrine pinned by its canonical hash: a Spirit's shrine address, then `@` and 64 hex. */
export interface ShrinePin { readonly uri: string; readonly hash: string; readonly pet: string }
/**
 * The 64 hex a pin's hash word names: bare hex, or a form the get door hands (`canonicalHash: sha256:<hex>`, and
 * `card:sha256:<hex>` at beat), so one door's output feeds the next door's input as written. Null where the word names none.
 */
export const pinHexOf = (word: string): string | null => /^(?:card:)?(?:sha256:)?([0-9a-f]{64})$/.exec(word)?.[1] ?? null;
export function shrinePinOf(word: string | null | undefined): ShrinePin | null {
  const ref = recordRefOf(word);
  if (ref === null || ref.hash === null || !ref.uri.startsWith(SPIRIT_PREFIX)) return null;
  const hash = pinHexOf(ref.hash);
  if (hash === null) return null;
  const pet = ref.uri.slice(SPIRIT_PREFIX.length);
  return PET_NAME.test(pet) ? { uri: ref.uri, hash, pet } : null;
}
/**
 * A SHRINE NAMED, NEVER PINNED (wake.speaks.the-nouns): `shrine=<uri>`, a Spirit's shrine address; a hash it still carries rides
 * ignored, since the house reads the shrine live (the `shrine-moved` guard burned). `hash` holds the hex the word named, or "".
 */
export function shrineRefOf(word: string | null | undefined): ShrinePin | null {
  const ref = recordRefOf(word);
  if (ref === null || !ref.uri.startsWith(SPIRIT_PREFIX)) return null;
  const pet = ref.uri.slice(SPIRIT_PREFIX.length);
  return PET_NAME.test(pet) ? { uri: ref.uri, hash: ref.hash === null ? "" : pinHexOf(ref.hash) ?? "", pet } : null;
}
export const pinLine = (pin: Pick<ShrinePin, "uri" | "hash">): string => refLine(pin.uri, pin.hash);
/** The 64 hex of a canonical hash (`sha256:<hex>`, `sha256-<hex>`, or a partial base that ends in one); empty where it names none. */
export const canonicalHex = (base: string): string => /sha256[:-]([0-9a-f]{64})$/.exec(base)?.[1] ?? "";

/** A stream as a line names it: its Spirit's pet and the bearing it takes. */
export interface PinnedStream { readonly pet: string; readonly bearing: string }
/** The msg that wakes a stream (a wake crosses as msg), naming the shrine it reads live, each param after it; a cure names it whole. */
export const summonCall = (tag: PinnedStream, shrine: string, params: Readonly<Record<string, string>> = {}): string =>
  `lares msg to=${tag.pet} shrine=${shrine} bearing=${tag.bearing}${Object.entries(params).map(([k, v]) => ` ${k}=${shq(v)}`).join("")}`;
/** A stream's address: `<pet>:<grant>/<bearing>`, the grant its kind carries (worker → writer, thought → reader). */
export const streamAddress = (tag: PinnedStream & { readonly grant: string }): string => `${tag.pet}:${tag.grant}/${tag.bearing}`;
