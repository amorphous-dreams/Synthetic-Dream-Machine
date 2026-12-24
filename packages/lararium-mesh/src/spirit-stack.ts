/**
 * spirit-stack — ONE SPIRIT RECORD AND THE STACK OF WHAT IT HOLDS: the pure core under the spirit door's `#/has` slot.
 *
 * THE ONE RECORD. Every spirit answers at `lar:///ha.ka.ba/shrine/spirit/<pet>`: a nameless entity the house names by its pet
 * name, holding a stack of what it holds, in the seed's own shape (`<<~ has entity=`spirit` name=`<pet>` params=`…`>>`). The three
 * kinds (familiar, tasked, masked) read as PROFILES off the caps a record holds, never as three record shapes; a spirit may hold
 * several at once. No address signs a cap: the stack reads off what the record holds, wherever it stands. The lone cards
 * (`spirit-card/<pet>`, `mask-card/<pet>`) rest in their shrines
 * (work/lone-cards-home), and their seats stand burned.
 *
 * THE STACK, IN TWO GRAINS A FILTER CAN GATHER. A CAP rides as a three-term `lar:///` address in the record's `tags` and, where
 * the table below names one, a value in a field; every other field the record holds rides as plain metadata, so the stack
 * derives from the record and never from a list. TAGS GATHER, OCAPS AUTHORIZE (the affordance map's first law): a cap on the
 * stack names what the spirit holds and grants nothing, so ANY INSTANCE strings one, a profile's cap included (a spirit that reads
 * as a familiar only asks for the operator's attention; operator, 2026-11-25). Authority rides a lei, never a tag.
 *
 * THE SLOT. The stack reads and writes as the slot `#/has`, one cap per line (`<address> <value>`), so the door's own slot
 * verbs carry it: om reads it, `ah add=` strings one cap, a whole `ah` write under the stack's digest unstrings one.
 *
 * A SEALED HOLD NAMES ITSELF AND NOTHING MORE: a field named in `sealed` never rides the stack, its slot body or its line, and
 * a stack write leaves the value home.
 *
 * DAM: no door, no clock, no env; imports the one address reader alone.
 *
 * Ruling: lar:///ha.ka.ba/memory/rulings/2026-11-25-one-spirit-record
 */

import { placelessTitle } from "./realm-prefix.js";

/** Where every spirit's one record stands. */
export const SPIRIT_PREFIX = "lar:///ha.ka.ba/shrine/spirit/";
/** The place a wake breathes at where it names none (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers); the summons and the placement pass share it. */
export const DEFAULT_PLACE = "herm-lanai" as const;
/** The one record a pet name answers at. */
export const spiritOf = (pet: string): string => `${SPIRIT_PREFIX}${pet}`;
/**
 * Where every sprite's shrine stands (lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine): a sprite spends no token, wakes by
 * its kilo pointer and never by a summons, and reads by its bare name beside the spirits (`talos`, `vulcan`, `agathodaemon`,
 * `pulama`, `iris`). Its root rests as canon in the lararium bag; its act streams `<shrine>/<act>` land live in the wiki the act runs in.
 */
export const SPRITE_PREFIX = "lar:///ha.ka.ba/shrine/sprite/";
/** The shrine a sprite's name answers at. */
export const spriteOf = (name: string): string => `${SPRITE_PREFIX}${name}`;
/** The slot the stack reads and writes as. */
export const STACK_SLOT = "#/has";
/**
 * THE SHRINE READS AS ONE SENTENCE (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): a spirit holds an intent
 * (`#/intent`), stands somewhere (`#/kulana`), and breathes through streams (`#/streams`). The streams slot holds no text of its
 * own: it reads as a view over the shrine's stream tiddlers, `<shrine>/<stream>`, each written only by its own stream. Every
 * write lands in a stream tiddler, never in the view.
 */
export const INTENT_SLOT = "#/intent";
export const KULANA_SLOT = "#/kulana";
export const STREAMS_SLOT = "#/streams";
/** The slots a shrine holds, in the order the sentence reads them. */
export const SHRINE_SLOT_NAMES = [INTENT_SLOT, KULANA_SLOT, STREAMS_SLOT] as const;
/** The streams view's address: `shrine/spirit/<pet>#/streams`. */
export const streamsSlotOf = (pet: string): string => `${spiritOf(pet)}${STREAMS_SLOT}`;
/** One stream's own tiddler: `shrine/spirit/<pet>/<stream>`. */
export const streamTitleOf = (pet: string, stream: string): string => `${spiritOf(pet)}/${stream}`;
/** A stream's name: one title segment. */
export const STREAM_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
/** The filter the streams view reads at a shrine's address: every stream tiddler under it, by title. */
export const streamsFilterAt = (shrine: string): string => `[prefix[${shrine}/]sort[title]]`;
/** The filter the streams view reads for a pet. */
export const streamsFilterOf = (pet: string): string => streamsFilterAt(spiritOf(pet));
/**
 * The filter that reads a stream tiddler's crossing: its `msg-to` where that names ANOTHER island (`lar://<island>/…`, the carriage
 * act; lar:///ha.ka.ba/memory/rulings/who-at-island), empty where the stream breathes here.
 */
export const STREAM_CROSSING_FILTER = "[all[current]get[msg-to]prefix[lar://]!prefix[lar:///]]";
/**
 * The streams slot's body: the view itself, a list over the shrine's stream tiddlers, holding no words of its own. A stream that
 * crossed to another island heads by its ABSOLUTE address and reads out of reach (a wiki fetches from no other island; the words it
 * holds here ride below), every other stream by its name.
 */
export const streamsViewBodyAt = (shrine: string): string =>
  `<$let hostre="^lar://[a-z0-9_-]*/">\n` +
  `<$set name="msgs" filter="${shrineMsgsFilterAt(shrine)}">\n\n` +
  `<$list filter="[prefix[${shrine}/]!has[bearing]] -[enlist<msgs>] +[sort[title]]">\n\n` +
  `<$list filter="${STREAM_CROSSING_FILTER}" variable="crossed" emptyMessage="""!!! <$text text={{{ [all[current]removeprefix[${shrine}/]] }}}/>""">\n\n` +
  `!!! <$text text=<<crossed>>/>\n\n''out of reach'': this stream breathes on another island; read it there.\n\n</$list>\n\n` +
  `<$transclude mode="block"/>\n\n` +
  `<$list filter="[all[current]addsuffix[${AH_SEGMENT}]]" variable="ahs"><$list filter="[prefix<ahs>has[bearing]sort[created]]">\n\n<$transclude mode="block"/>\n\n</$list></$list>\n\n` +
  `</$list>\n\n</$set>\n</$let>`;
/**
 * The msgs a shrine holds, as a wikitext filter (`hostre` bound to `^lar://[a-z0-9_-]*\/` by the caller): the one msg shape and
 * no breath, aimed at another title than its own. The same law `shrineKindOf` reads.
 */
export const shrineMsgsFilterAt = (shrine: string): string =>
  `[prefix[${shrine}/]has[msg-to]!has[breath]!has[bearing]] :filter[get[msg-to]search-replace::regexp<hostre>,[lar:///]!match<currentTiddler>]`;
/** The streams slot's body for a pet's shrine. */
export const streamsViewBody = (pet: string): string => streamsViewBodyAt(spiritOf(pet));
/** One stream as the view reads it: its title and its plain words. */
export interface StreamWords { readonly title: string; readonly text: string }
/** The view's words, each stream after the last (by title). */
export const streamsViewText = (streams: readonly StreamWords[]): string =>
  [...streams].sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0)).map((s) => s.text.replace(/\s+$/, "")).filter((t) => t !== "").join("\n\n");

/**
 * EACH AH LANDS AS ITS OWN ENTRY (ah.lands.as-its-own-entry; operator, 2026-12-17): a breath's words land once at
 * `<shrine>/<bearing>/ah/<h8>` and never move again, so a stream costs its words in history and never a whole body per breath.
 * The stream's own tiddler keeps its head (the brief as its text; breath, asked, cap, place as fields) and stops growing. `h8`
 * reads the first eight hex of the SHA-256 over the entry's birth fields (its stream, breath and words), minted once and never
 * recomputed; the stream its title names says who breathed, so no writer field rides. Its fields: `bearing` (the stream it breathes in), `breath` (`ah`, or `hum` for
 * the stream's last entry), `created` (its birth instant, TW5's own date form, so `sort[created]` reads the order).
 */
export const AH_SEGMENT = "/ah/";
/** The breaths an entry lands under: each ah, and the hum that ends the stream. */
export const ENTRY_BREATHS = ["ah", "hum"] as const;
export type EntryBreath = (typeof ENTRY_BREATHS)[number];
/** Where a stream's entries stand: `<stream>/ah/`. */
export const ahPrefixOf = (stream: string): string => `${stream}${AH_SEGMENT}`;
/** One entry's title. */
export const ahTitleOf = (stream: string, h8: string): string => `${ahPrefixOf(stream)}${h8}`;
/** The filter a stream's entries read as, in the order they breathed: the stream's view, its card and its ewer read this group. */
export const streamAhsFilterOf = (stream: string): string => `[prefix[${ahPrefixOf(stream)}]sort[created]]`;
/** The stream an entry breathes in (`<stream>/ah/<h8>` -> `<stream>`); null where the title names no entry. */
export function entryStreamOf(title: string): string | null {
  const at = title.lastIndexOf(AH_SEGMENT);
  return at > 0 && !title.slice(at + AH_SEGMENT.length).includes("/") && title.length > at + AH_SEGMENT.length ? title.slice(0, at) : null;
}
/** A stream's bearing: the one title segment its tiddler holds past its shrine. */
export const bearingOfStream = (stream: string): string => stream.slice(stream.lastIndexOf("/") + 1);
/**
 * The fields an entry's h8 reads, in one canonical line: its stream (who breathed), breath and words, never its instant. A breath
 * retried after a lost answer mints the same title and answers `exists`; different words mint a different title. The local
 * `created` witness rides as a field and orders the stream (`streamAhsFilterOf`), never naming the entry (operator, 2026-12-18).
 */
export const ahBirthLine = (birth: { readonly stream: string; readonly breath: EntryBreath; readonly words: string }): string =>
  JSON.stringify([birth.stream, birth.breath, birth.words]);

/**
 * THE SHRINE'S KINDS READ FROM FIELDS (the shrine index; operator, 2026-12-17), never from a title past the shrine prefix:
 *
 *   ah      holds its parent `bearing`: one breath of a stream
 *   msg     the one msg shape (`msg-to`) and no breath, aimed at another title than its own (rulings/one-msg-shape)
 *   stream  holds a `breath`, or a `msg-to` naming its own title on another island (the home twin of a crossed stream)
 *   other   a note, a plain research page, anything else a shrine holds
 *
 * A stream kilo or a summons laid carries the msg fields too: its breath keeps it a stream.
 */
export type ShrineKind = "ah" | "msg" | "stream" | "other";
/** The fields the kinds read, beside the title and words a view reads. */
export const SHRINE_KIND_FIELDS = ["title", "text", "created", "breath", "bearing", "msg-to"] as const;
const fieldWord = (fields: Readonly<Record<string, unknown>>, key: string): string => (typeof fields[key] === "string" ? (fields[key] as string).trim() : "");
/** One shrine child's kind, read off its fields. */
export function shrineKindOf(title: string, fields: Readonly<Record<string, unknown>>): ShrineKind {
  if (fieldWord(fields, "bearing") !== "") return "ah";
  const to = fieldWord(fields, "msg-to");
  if (fieldWord(fields, "breath") !== "") return "stream";
  if (to !== "") return placelessTitle(to) === title ? "stream" : "msg";
  return "other";
}

/** One shrine child as a filter answered it: its title and the fields it read. */
export interface ShrineChild { readonly title: string; readonly fields: Readonly<Record<string, unknown>> }
/** A TW5 `created` word for ordering: the field as it rests, blank where absent. */
const createdOf = (child: ShrineChild): string => fieldWord(child.fields, "created");
/** A stream's entries among a shrine's children, in the order they breathed (birth instant, then title). */
export function ahsOf(stream: string, children: readonly ShrineChild[]): ShrineChild[] {
  const prefix = ahPrefixOf(stream);
  return children
    .filter((c) => c.title.startsWith(prefix) && shrineKindOf(c.title, c.fields) === "ah")
    .sort((a, b) => (createdOf(a) === createdOf(b) ? (a.title < b.title ? -1 : 1) : createdOf(a) < createdOf(b) ? -1 : 1));
}
/**
 * EVERY CHILD THAT HOLDS WORDS, ITS ENTRIES COMPOSED IN: each shrine child that stands as no entry and no msg, its text the head's
 * words, then each entry's words in the order they breathed. What the act readers, the ewer and the view read as one stream's words.
 */
export function streamWordsOf(children: readonly ShrineChild[]): StreamWords[] {
  return children
    .filter((c) => { const kind = shrineKindOf(c.title, c.fields); return kind === "stream" || kind === "other"; })
    .map((head) => ({
      title: head.title,
      text: [fieldWord(head.fields, "text") === "" ? "" : String(head.fields["text"]).replace(/\s+$/, ""), ...ahsOf(head.title, children).map((a) => String(a.fields["text"] ?? "").replace(/\s+$/, ""))]
        .filter((t) => t !== "").join("\n"),
    }));
}

/** The head a landing names: a git sha, abbreviated or whole (a stream reads `landed <head>` on its own tiddler). */
export const LANDED_HEAD = /^[0-9a-f]{7,40}$/;

export const SPIRIT_PROFILES = ["familiar", "tasked", "masked"] as const;
export type SpiritProfile = (typeof SPIRIT_PROFILES)[number];
/** Any instance strings a cap: a cap names what the spirit holds and grants nothing. */
export type CapHolder = "instance";

export interface SpiritCapKind {
  /** The cap's address: the tag a filter gathers by. */
  readonly cap: string;
  /** The field that carries the cap's value. */
  readonly field: string;
  /** The profile this cap signs, where it signs one. */
  readonly profile: SpiritProfile | null;
  readonly held: CapHolder;
}

/** THE CAPS THE HOUSE NAMES, in the order a stack reads them. Any other three-term address rides as a bare tag (a feed). */
export const SPIRIT_CAPS: readonly SpiritCapKind[] = Object.freeze([
  { cap: "lar:///spirit.face.serves", field: "face", profile: "familiar", held: "instance" },
  { cap: "lar:///spirit.lane.holds", field: "lane", profile: "tasked", held: "instance" },
  { cap: "lar:///spirit.canon.transcludes", field: "canon", profile: "masked", held: "instance" },
  { cap: "lar:///spirit.grant.attenuates", field: "grant", profile: null, held: "instance" },
  { cap: "lar:///spirit.message.receives", field: "inbox", profile: null, held: "instance" },
  { cap: "lar:///spirit.message.sends", field: "outbox", profile: null, held: "instance" },
] as const);

const TERM = "[a-z0-9]+(?:-[a-z0-9]+)*";
/** A cap's address: a three-term root and no path (the root segment law). */
export const CAP_ADDRESS = new RegExp(`^lar:///${TERM}\\.${TERM}\\.${TERM}$`);
const kindOf = (cap: string): SpiritCapKind | undefined => SPIRIT_CAPS.find((k) => k.cap === cap);
/** The fields a record seals (`sealed` names them, as a title list). */
export const sealedOf = (fields: Readonly<Record<string, unknown>>): Set<string> => new Set(tagsOf(typeof fields["sealed"] === "string" ? fields["sealed"] : ""));

// ── the tags ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** A `tags` field read as TiddlyWiki reads a title list: space-joined, a title holding a space double-bracketed. */
export function tagsOf(raw: string | undefined): string[] {
  const out: string[] = [];
  const re = /\[\[([^\]]+)\]\]|(\S+)/g;
  for (let m = re.exec(raw ?? ""); m !== null; m = re.exec(raw ?? "")) {
    const tag = m[1] ?? m[2]!;
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}
/** A title list written back as a `tags` field. */
export const tagsText = (tags: readonly string[]): string => tags.map((t) => (/\s/.test(t) ? `[[${t}]]` : t)).join(" ");

// ── the stack ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SpiritHold {
  readonly cap: string;
  /** The field that carries the value; null for a bare tag. */
  readonly field: string | null;
  /** The cap's value; EMPTY where the record seals its field, so no read of the stack carries a sealed value. */
  readonly value: string;
  /** The record seals this cap's field: the cap names itself and nothing more. */
  readonly sealed: boolean;
  /** Does the cap's address stand in `tags` (so a filter gathers it)? A field alone reads untagged. */
  readonly tagged: boolean;
  readonly held: CapHolder;
  readonly profile: SpiritProfile | null;
}

const oneLine = (value: string): string => value.replace(/\s+/g, " ").trim();

/**
 * THE STACK A RECORD HOLDS, read off its fields: each named cap stands where its tag stands or its field holds a value; every
 * other three-term address in `tags` stands as a bare cap.
 */
export function stackOf(fields: Readonly<Record<string, string>>): SpiritHold[] {
  const tags = tagsOf(fields["tags"]);
  const seals = sealedOf(fields);
  const named = SPIRIT_CAPS.flatMap((k): SpiritHold[] => {
    const value = String(fields[k.field] ?? "");
    const tagged = tags.includes(k.cap);
    const sealed = seals.has(k.field);
    return tagged || value.trim() !== "" ? [{ cap: k.cap, field: k.field, value: sealed ? "" : value, sealed, tagged, held: k.held, profile: k.profile }] : [];
  });
  const bare = tags.filter((t) => CAP_ADDRESS.test(t) && kindOf(t) === undefined)
    .map((cap): SpiritHold => ({ cap, field: null, value: "", sealed: false, tagged: true, held: "instance", profile: null }));
  return [...named, ...bare];
}

/** The profiles a stack signs, in the house's order; a spirit may hold several. */
export const profilesOf = (stack: readonly SpiritHold[]): SpiritProfile[] =>
  SPIRIT_PROFILES.filter((p) => stack.some((h) => h.profile === p));

/** The stack as the `#/has` slot's body: one cap per line, its address and its value on one line. */
export const stackBody = (stack: readonly SpiritHold[]): string =>
  stack.map((h) => (oneLine(h.value) === "" ? h.cap : `${h.cap} ${oneLine(h.value)}`)).join("\n");

/** One `#/has` line read: a cap's address (`lar:///a.b.c`, or bare `a.b.c`) and the value that follows it. Null where it names none. */
export function capLine(line: string): { cap: string; value: string } | null {
  const m = /^(\S+)(?:\s+([\s\S]*))?$/.exec(line.trim());
  if (!m) return null;
  const cap = m[1]!.startsWith("lar:///") ? m[1]! : `lar:///${m[1]!}`;
  return CAP_ADDRESS.test(cap) ? { cap, value: oneLine(m[2] ?? "") } : null;
}

export type StackRefusal = { readonly code: "spirit-cap-malformed" | "spirit-cap-sealed"; readonly why: string };
export interface StackWrite { readonly patch: Record<string, string>; readonly unset: string[] }

/**
 * THE WRITE A `#/has` BODY ASKS over the fields read: each line's cap gains its tag and (a named cap) its field; a cap the
 * body leaves out loses both. A later line for one cap wins, so an `--add` over a standing cap trues its value. Null where the
 * body asks nothing new; a refusal where a line names no cap, a bare cap carries a value, a line carries a value for a field
 * the record seals (a sealed value stays home: the write never reads or moves it).
 */
export function stackWrite(fields: Readonly<Record<string, string>>, body: string): StackWrite | StackRefusal | null {
  const wanted = new Map<string, string>();
  for (const raw of body.split("\n")) {
    if (raw.trim() === "") continue;
    const read = capLine(raw);
    if (read === null) return { code: "spirit-cap-malformed", why: `"${oneLine(raw).slice(0, 80)}" names no cap: a line reads \`<a.b.c> <value>\`, a three-term address then its value` };
    if (kindOf(read.cap) === undefined && read.value !== "") return { code: "spirit-cap-malformed", why: `${read.cap} rides as a bare tag and carries no value; a value rides one of ${SPIRIT_CAPS.map((k) => k.cap).join(" ")}` };
    wanted.set(read.cap, read.value);
  }
  const standing = stackOf(fields);
  const seals = sealedOf(fields);
  const tags = tagsOf(fields["tags"]);
  const next = [...tags];
  const patch: Record<string, string> = {};
  const unset: string[] = [];
  for (const [cap, value] of wanted) {
    const kind = kindOf(cap);
    if (!next.includes(cap)) next.push(cap);
    if (kind !== undefined && seals.has(kind.field)) {
      if (value !== "") return { code: "spirit-cap-sealed", why: `${cap} rides a field the record seals (${kind.field}), so its line carries no value and the stack never writes it` };
      continue;
    }
    if (kind !== undefined && oneLine(String(fields[kind.field] ?? "")) !== value) {
      if (value === "") { if (fields[kind.field] !== undefined) unset.push(kind.field); } else patch[kind.field] = value;
    }
  }
  for (const hold of standing) {
    if (wanted.has(hold.cap)) continue;
    const at = next.indexOf(hold.cap);
    if (at >= 0) next.splice(at, 1);
    if (hold.field !== null && fields[hold.field] !== undefined) unset.push(hold.field);
  }
  if (tagsText(next) !== tagsText(tags)) {
    if (next.length === 0) unset.push("tags"); else patch["tags"] = tagsText(next);
  }
  return Object.keys(patch).length === 0 && unset.length === 0 ? null : { patch, unset };
}

// ── the stack line ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The fields a stack line never carries as metadata: the record's envelope, the door's bookkeeping, and every cap's own field. */
const ENVELOPE: ReadonlySet<string> = new Set([
  "title", "text", "tags", "type", "pet", "description", "role", "created", "modified", "creator", "modifier", "revision", "bag",
  "cacheable", "namespace", "status", "uri-path", "spirit-id", "slot-budget", "record-budget", "true-up-every", "distilled", "aliases", "sealed",
  ...SPIRIT_CAPS.map((k) => k.field),
]);
/** A metadata value past this many characters cuts in the stack line; the record keeps it whole. */
export const STACK_VALUE_CHARS = 72;

const quoted = (value: string): string => (value.includes("`") ? `\`\`\`${value}\`\`\`` : `\`${value}\``);
const cut = (value: string): string => { const v = oneLine(value); return v.length <= STACK_VALUE_CHARS ? v : `${v.slice(0, STACK_VALUE_CHARS - 1)}…`; };
const param = (key: string, value: string): string => { const v = cut(value); return `${key}/${/\s/.test(v) ? `[[${v}]]` : v}`; };
/** A cap's short name in the stack line: its facet and its verb (`spirit.lane.holds` -> `lane.holds`), a foreign domain's whole. */
const capName = (cap: string): string => { const root = cap.slice("lar:///".length); return root.startsWith("spirit.") ? root.slice("spirit.".length) : root; };

/**
 * THE WHOLE STACK AS ONE LINE, in the seed's own shape: `<<~ has entity=`spirit` name=`<pet>` params=`…`>>`. The params read
 * the profiles (`kind/…`), each cap with its value, then every other field the record holds as plain metadata; a field the
 * record seals (`sealed` names them) rides as its name alone, so the line never carries a sealed value.
 */
export function stackLine(pet: string, fields: Readonly<Record<string, string>>): string {
  const stack = stackOf(fields);
  const sealed = sealedOf(fields);
  const profiles = profilesOf(stack);
  const caps = stack.map((h) => (h.sealed ? `${capName(h.cap)}/sealed` : oneLine(h.value) === "" ? capName(h.cap) : param(capName(h.cap), h.value)));
  const meta = Object.keys(fields).filter((k) => !ENVELOPE.has(k) && !k.startsWith("$") && !k.startsWith("writer-") && !sealed.has(k) && String(fields[k] ?? "").trim() !== "")
    .sort().map((k) => param(k, String(fields[k])));
  const tail = oneLine(String(fields["role"] ?? fields["description"] ?? ""));
  const params = [
    ...(profiles.length > 0 ? [`kind/${profiles.join("+")}`] : []), ...caps, ...meta, ...[...sealed].filter((k) => !stack.some((h) => h.sealed && h.field === k)).sort().map((k) => `${k}/sealed`),
    ...(tail === "" ? [] : [`~ ${tail.length > 160 ? `${tail.slice(0, 157)}...` : tail}`]),
  ].join(" ");
  return `<<~ has entity=\`spirit\` name=\`${pet}\` params=${quoted(params)}>>`;
}
