/**
 * wake-line: a stream's title read apart, its address as it crosses, and THE ONE LINE a wake speaks. Every seat reads this one file:
 * the wiki VM packed, the vessel and the CLI built, and the host's launch hands as source (Node strips its types, so its imports
 * name `.ts`). No clock, no state. `shrine-pin` hands these names on. Anchor: lar:///ha.ka.ba/lararium/mesh/shrine-pin
 */
import { WIKI_WORD_SOURCE } from "./realm-prefix.ts";
import { SPIRIT_PREFIX } from "./spirit-stack.ts";

/** A stream's address as a pattern source, its wiki read by the address grammar's own word. Groups: 1 the wiki, 2 the shrine's pet. */
const STREAM_SOURCE = `lar://(?:(${WIKI_WORD_SOURCE}))?/ha\\.ka\\.ba/shrine/spirit/([a-z0-9][a-z0-9-]{0,62})(?:#/intent|(?:/[a-z0-9][a-z0-9._-]*)+)`;
/** A stream's address, whole. */
export const STREAM_ADDRESS = new RegExp(`^${STREAM_SOURCE}$`);

/**
 * THE ONE LINE, as a pattern (wake.burns.into-the-stream): `wakeLineOf` writes it FROM THE STREAM TIDDLER the summons landed, and
 * the launch caps (`tools/summon-launch.mjs`, the forge and the lanai) refuse any prompt outside it:
 * `lares spirit om <pet> stream=<stream address>`. The address names the stream tiddler (`<shrine>/<name>`, or the
 * `#/intent` slot), ABSOLUTE WHERE IT CROSSES (lar:///ha.ka.ba/memory/rulings/who-at-island): `lar://<island>/ha.ka.ba/shrine/spirit/…`
 * when it breathes on another island than the shrine's own (a forge-placed stream breathes on the forge island), hostless
 * otherwise. No pin, no grant, no recipe rides the line. Groups: 1 pet, 2 the stream address, 3 its island (absent: hostless),
 * 4 its shrine's pet. The line names no face: the body reaches the face the house wears.
 */
export const WAKE_LINE = new RegExp(`^lares spirit om ([a-z0-9][a-z0-9-]{0,62}) stream=(${STREAM_SOURCE})$`);
/** A stream's title: a shrine's `#/intent` slot or one of its stream tiddlers. Groups: 1 pet, 2 `#/intent` or `/<name>`. */
export const STREAM_TITLE = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})(#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+)$/;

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

/** THE CARRIAGE ACT: a hostless `lar:///…` absolutizes to `lar://<island>/…` as it crosses; an address already absolute rides as written. */
export const carriedAddress = (address: string, island: string | null | undefined): string =>
  !island || !address.startsWith("lar:///") ? address : `lar://${island}/${address.slice("lar:///".length)}`;
/** A stream title as it crosses from `island` (none: it stays here, hostless). */
export const streamAddressOf = (title: string, island: string | null | undefined): string => carriedAddress(title, island);
/** The one line from a stream's address. */
export const wakeLineOf = (nouns: { readonly to: string; readonly stream: string }): string => `lares spirit om ${nouns.to} stream=${nouns.stream}`;
/**
 * THE LINE FROM THE STREAM TIDDLER ITSELF (the summons IS the stream): its title names the pet and the stream, the island it
 * breathes on rides the address. Null where the title names no stream.
 */
export function wakeLineOfStream(title: string, island: string | null = null): string | null {
  const parts = streamPartsOf(title);
  if (parts === null) return null;
  const line = wakeLineOf({ to: parts.pet, stream: streamAddressOf(parts.title, island) });
  return WAKE_LINE.test(line) ? line : null;
}

/** A line read apart: the pet, the stream's address, title and island, its shrine, its name, and one file-and-branch word for it. */
export interface Wake { readonly pet: string; readonly stream: string; readonly title: string; readonly island: string | null; readonly shrine: string; readonly name: string; readonly word: string }
export function wakeOfLine(line: string | null | undefined): Wake | null {
  const m = WAKE_LINE.exec(String(line ?? ""));
  if (m === null || m[1] !== m[4]) return null;
  const stream = m[2]!, parts = streamPartsOf(`lar:///${stream.replace(/^lar:\/\/[^/]*\//, "")}`);
  return parts === null ? null : { pet: parts.pet, stream, title: parts.title, island: m[3] ?? null, shrine: parts.shrine, name: parts.name, word: parts.name.replace(/^#\//, "").replaceAll("/", "-") };
}
