/**
 * shrine-pin — a stream's address read apart, the one line a wake speaks and reads, and a record named with the hash its reader
 * holds (`refSplit`). The CLI's om and hum, the msg door and the forge each read them through this module alone. DAM: no clock,
 * no state; imports the address reader and the shrine's names. Anchor: lar:///ha.ka.ba/lararium/mesh/shrine-pin
 */
import { SPIRIT_PREFIX } from "./spirit-stack.js";
import { islandWordOf, qualifiedLarOf, titleOfLar } from "./realm-prefix.js";
import type { IslandBook } from "./island.js";

/** The 64 hex a shrine pin carries. */
export const PIN_HASH = /^[0-9a-f]{64}$/;
/** A stream's bearing: the seed's root law, exactly three terms, each a word or a hyphen-joined compound. */
export const SPIRIT_BEARING = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
/**
 * THE ONE LINE, as a pattern (wake.burns.into-the-stream): `wakeLineOf` writes it FROM THE STREAM TIDDLER the summons landed, and
 * the launch caps (`tools/summon-launch.mjs`, the forge and the porch) refuse any prompt outside it, carrying a welded copy:
 * `lares spirit om <pet> stream=<stream address>`. The address names the stream tiddler (`<shrine>/<name>`, or the
 * `#/intent` slot), ABSOLUTE WHERE IT CROSSES (lar:///ha.ka.ba/memory/rulings/who-at-island): `lar://<island>/ha.ka.ba/shrine/spirit/…`
 * when it breathes on another island than the shrine's own (a forge-placed stream breathes on the forge island), hostless
 * otherwise. No pin, no grant, no recipe rides the line. Groups: 1 pet, 2 the stream address, 3 its island (absent: hostless),
 * 4 its shrine's pet. The line names no face: the body reaches the face the house wears.
 */
export const WAKE_LINE = /^lares spirit om ([a-z0-9][a-z0-9-]{0,62}) stream=(lar:\/\/(?:([a-z0-9][a-z0-9_-]{0,62}))?\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})(?:#\/intent|(?:\/[a-z0-9][a-z0-9._-]*)+))$/;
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

/**
 * RELATIVE WHERE IT RESTS, ABSOLUTE WHERE IT CROSSES (lar:///ha.ka.ba/memory/rulings/who-at-island): `lar:///t1.t2.t3/…` names a
 * place HERE, on the reader's own island, as of its last sync; `lar://<island>/t1.t2.t3/…` names it THERE, on the island the reader
 * calls `<island>`. The authority slot names a standpoint (a group holding a space), never a realm, an owner or a recipe: realms
 * keep custody on bags and leave the address. A stream's address carries its island where it breathes apart from the reader's own.
 */
export interface StreamRef extends StreamParts { readonly island: string | null; readonly address: string }
/** THE CARRIAGE ACT: a hostless `lar:///…` absolutizes to `lar://<island>/…` as it crosses; an address already absolute rides as written. */
export const carriedAddress = (address: string, island: string | null | undefined): string =>
  !island || !address.startsWith("lar:///") ? address : `lar://${island}/${address.slice("lar:///".length)}`;
/** A stream title as it crosses from `island` (none: it stays here, hostless). */
export const streamAddressOf = (title: string, island: string | null | undefined): string => carriedAddress(title, island);
/**
 * A stream's address read apart. Its island reads `<space>`, or `<who>@<space>` (who-at-island), the word the reader's book binds. A
 * realm prefix, a session form and a seat with no wiki name no stream a wake line may carry.
 */
export function streamRefOf(address: string | null | undefined): StreamRef | null {
  const word = String(address ?? "").trim();
  const lar = qualifiedLarOf(word);
  if (lar === null || lar.owner !== null || lar.grant !== null || (lar.who !== null && lar.slug === null)) return null;
  const parts = streamPartsOf(titleOfLar(lar));
  return parts === null ? null : { ...parts, island: islandWordOf(lar), address: word };
}
/**
 * THE SPACE'S WORD IS ITS RECIPE NAME (crossing.reads.one-book; the operator, 2026-12-16): the authority of `lar://<word>/…` names
 * a SPACE, a wiki its recipe defines, and the recipe's name serves as its word. `default` names the worn daemon face's memory-stage
 * wiki, read at read time as whichever face the house wears (the recipe follows the worn face); `forge` the forge wiki. A realm never
 * stands in the authority: it keeps custody (bags, repos, keys) and leaves the address (lar:///ha.ka.ba/memory/rulings/who-at-island).
 */
export const HOME_SPACE = "default";
/**
 * THE ONE RESOLVER: every hand that meets `lar://<word>/…` (the CLI's absolute title, the summons' stream
 * address, kilo's `wire` pass crossing in the wiki VM) reads the word through the island book alone (`spaceOfIsland`), never
 * through a realm's index. The book's DATA rests as records in each wiki (`ISLAND_LABEL_PREFIX`, `islandBookOfRecords`): the wiki
 * VM reads its own wiki's records, a Node seat reads the daemon wiki's through the door. No book stands in code.
 */
export { ISLAND_LABEL_PREFIX, ISLAND_RING_TITLE, WORN_OWNER, derivedIslandLabels, islandBookOfRecords, islandLabelOf, islandLabelTitle, islandRingOf, islandRingRecord, type IslandLabel } from "./island.js";
/** The filter a reader runs to read the book's records (the shipped shadows and every authored label). */
export const ISLAND_LABELS_FILTER = "[all[shadows+tiddlers]prefix[lar:///ha.ka.ba/lararium/islands/]sort[title]]";
/**
 * The space (recipe) a reader runs to reach an island: hostless reads `here` (the reader's own space); a petname or a key the book
 * holds reads its space; any other island reads null, OUT OF REACH from this reader.
 */
export const spaceOfIsland = (island: string | null | undefined, here: string, book: IslandBook): string | null =>
  book.spaceOf(island, here);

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

/** `<head>@<hash>` split on the last `@` whose tail holds no `/` (a session form's authority keeps its own `@`); a bare head pins nothing. */
export function refSplit(raw: string): { readonly head: string; readonly hash: string | null } {
  const word = raw.trim();
  const at = word.lastIndexOf("@");
  if (at <= 0 || word.slice(at + 1).includes("/") || word.slice(at + 1) === "") return { head: word, hash: null };
  return { head: word.slice(0, at), hash: word.slice(at + 1) };
}

/** The 64 hex of a canonical hash (`sha256:<hex>`, `sha256-<hex>`, or a partial base that ends in one); empty where it names none. */
export const canonicalHex = (base: string): string => /sha256[:-]([0-9a-f]{64})$/.exec(base)?.[1] ?? "";
