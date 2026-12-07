/**
 * shrine-pin — a record named with the hash its reader holds, a Spirit's shrine pinned so, and the one line a summons speaks
 * and a wake reads. The summons core (`spirit-summons.ts`), the CLI's summon, seat and hand-back, and the msg door each
 * read a pin through this module alone. Anchor: lar:///ha.ka.ba/lararium/mesh/shrine-pin
 */
import { PET_NAME, SpiritRefusal, shq } from "./spirit-shrine.js";
import { SPIRIT_PREFIX } from "./spirit-stack.js";

/** The 64 hex a shrine pin carries. */
export const PIN_HASH = /^[0-9a-f]{64}$/;
/** THE ONE LINE, as a pattern: `wakeLineOf` writes it; the launch cap (`tools/summon-launch.mjs`) refuses any prompt outside it, carrying a welded copy. */
export const WAKE_LINE = /^wake as ([a-z0-9][a-z0-9-]{0,62})#([A-Za-z0-9_-]{1,128}): lares spirit om ([a-z0-9][a-z0-9-]{0,62}) shrine=(lar:\/\/\/[^\s@]+)@([0-9a-f]{64}) instance=([A-Za-z0-9_-]{1,128})(?: face=(0|[1-9][0-9]{0,5}))?$/;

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
export function shrinePinOf(word: string | null | undefined): ShrinePin | null {
  const ref = recordRefOf(word);
  if (ref === null || ref.hash === null || !PIN_HASH.test(ref.hash) || !ref.uri.startsWith(SPIRIT_PREFIX)) return null;
  const pet = ref.uri.slice(SPIRIT_PREFIX.length);
  return PET_NAME.test(pet) ? { uri: ref.uri, hash: ref.hash, pet } : null;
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

/** An instance as a line names it: its pet and its id. */
export interface PinnedInstance { readonly pet: string; readonly instance: string | number }
/** The line that summons an instance under a pin, each param after it; a cure names it whole. */
export const summonCall = (tag: PinnedInstance, pin: string, params: Readonly<Record<string, string>> = {}): string =>
  `lares spirit summon ${shq(`${tag.pet}#${tag.instance}`)} shrine=${pin}${Object.entries(params).map(([k, v]) => ` ${k}=${shq(v)}`).join("")}`;
/** The om an instance wakes by: the pinned shrine, the instance, the face where one rides. */
export const omLine = (tag: PinnedInstance, pin: string, face: number | null = null): string =>
  `lares spirit om ${tag.pet} shrine=${pin} instance=${tag.instance}${face === null ? "" : ` face=${face}`}`;
/** The one line a launch cap carries: who wakes, then the om that unfolds everything else from the house. */
export const wakeLineOf = (tag: PinnedInstance, pin: string, face: number | null = null): string =>
  `wake as ${tag.pet}#${tag.instance}: ${omLine(tag, pin, face)}`;
