/**
 * shrine-pin — a record named with the hash its reader holds, a Spirit's shrine pinned so, and the one line a summons speaks
 * and a wake reads. The summons core (`spirit-summons.ts`), the CLI's summon, seat and hum, and the msg door each
 * read a pin through this module alone. Anchor: lar:///ha.ka.ba/lararium/mesh/shrine-pin
 */
import { PET_NAME, SpiritRefusal, shq } from "./spirit-shrine.js";
import { SPIRIT_PREFIX } from "./spirit-stack.js";

/** The 64 hex a shrine pin carries. */
export const PIN_HASH = /^[0-9a-f]{64}$/;
/** A stream's bearing: the seed's root law, exactly three terms, each a word or a hyphen-joined compound. */
export const SPIRIT_BEARING = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
/**
 * THE ONE LINE, as a pattern: `wakeLineOf` writes it; the launch cap (`tools/summon-launch.mjs`) refuses any prompt outside it,
 * carrying a welded copy: `wake as <pet> (<pet>:<grant>/<bearing>): lares spirit om <pet> shrine=<uri>@<hash> bearing=<bearing>
 * [face=<N>] [act=<slug>]`. A pet name holds no `#`, which carries the slot (lar:///ha.ka.ba/memory/rulings/one-meaning-per-symbol); the bearing tells streams apart.
 */
export const WAKE_LINE = /^wake as ([a-z0-9][a-z0-9-]{0,62}) \(([a-z0-9][a-z0-9-]{0,62}):(writer|reader|surveyor)\/([a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*)\): lares spirit om ([a-z0-9][a-z0-9-]{0,62}) shrine=(lar:\/\/\/[^\s@]+)@([0-9a-f]{64}) bearing=([a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*)(?: face=(0|[1-9][0-9]{0,5}))?(?: act=([a-z0-9]+(?:-[a-z0-9]+){0,15}))?$/;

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
export const pinLine = (pin: Pick<ShrinePin, "uri" | "hash">): string => refLine(pin.uri, pin.hash);
/** The 64 hex of a canonical hash (`sha256:<hex>`, `sha256-<hex>`, or a partial base that ends in one); empty where it names none. */
export const canonicalHex = (base: string): string => /sha256[:-]([0-9a-f]{64})$/.exec(base)?.[1] ?? "";

/**
 * THE PIN HOLDS OR REFUSES. `live` carries the canonical hash the whole-meme door answered for the pin's address (null: no
 * carrier answered). A missing shrine refuses `shrine-unknown`; a shrine whose hash moved since the pin refuses `shrine-moved`,
 * so a summons and a wake never act on intent the offerer never pinned.
 */
export function shrineHolds(pin: ShrinePin, live: string | null, line: string): SpiritRefusal | null {
  if (live === null || !PIN_HASH.test(live)) {
    return new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${pin.uri} under the face that answered; nothing started. Read it: \`lares get title=${shq(pin.uri)} aperture=measure\``, 4);
  }
  if (live === pin.hash) return null;
  return new SpiritRefusal("shrine-moved", `shrine-moved: ${pin.uri} reads ${live.slice(0, 12)} now, and the line pins ${pin.hash.slice(0, 12)}; nothing started. Read the shrine again, then pin what it holds: \`${line.replace(pin.hash, live)}\``, 4);
}

/** A stream as a line names it: its Spirit's pet and the bearing it takes. */
export interface PinnedStream { readonly pet: string; readonly bearing: string }
/** The msg that wakes a stream under a pin (a wake crosses as msg), each param after it; a cure names it whole. */
export const summonCall = (tag: PinnedStream, pin: string, params: Readonly<Record<string, string>> = {}): string =>
  `lares msg to=${tag.pet} shrine=${pin} bearing=${tag.bearing}${Object.entries(params).map(([k, v]) => ` ${k}=${shq(v)}`).join("")}`;
/** The om a summoned stream wakes by: the pinned shrine, the bearing it takes, the face where one rides. */
export const omLine = (tag: PinnedStream, pin: string, face: number | null = null, act: string | null = null): string =>
  `lares spirit om ${tag.pet} shrine=${pin} bearing=${tag.bearing}${face === null ? "" : ` face=${face}`}${act === null ? "" : ` act=${act}`}`;
/** A stream's address: `<pet>:<grant>/<bearing>`, the grant its kind carries (worker → writer, thought → reader). */
export const streamAddress = (tag: PinnedStream & { readonly grant: string }): string => `${tag.pet}:${tag.grant}/${tag.bearing}`;
/** The one line a launch cap carries: who wakes and the address it takes, then the om that unfolds everything else from the house. */
export const wakeLineOf = (tag: PinnedStream & { readonly grant: string }, pin: string, face: number | null = null, act: string | null = null): string =>
  `wake as ${tag.pet} (${streamAddress(tag)}): ${omLine(tag, pin, face, act)}`;
