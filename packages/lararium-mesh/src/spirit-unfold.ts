/**
 * spirit-unfold — the pure core of a tasked spirit's progressive unfold: an aperture names a rank, a rank names the slots that
 * read unfolded, and every folded slot names the one command that unfolds it.
 *
 * A spirit reads AS A FOLDED CARRIER: its shrine (the one record `shrine/spirit/<pet>`) in the carrier's own grammar, as the file
 * rests on disk (the declaration, the head, the meta, each slot's `ahu` pair), with a folded slot's body standing as its `has`
 * line and the command that fetches it. The grain widens with the aperture scale:
 *
 *   pulse    the envelope, the meta and every slot folded
 *   beat     the intent slot unfolded
 *   measure  the intent and kulana slots unfolded
 *   arc      measure plus #/streams, the path across turns: a reader sees the streams the spirit breathes through
 *            (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers)
 *   theme    the whole carrier
 *
 * A field-shaped record at the one address (fields, and a text that transcludes the card template) folds the same way: its
 * fields ride the meta, and its body holds the transclusion and the command that renders it.
 *
 * ONE MODULE, TWO CONTEXTS. The lares-lararium skin bundles this core into its fold filter and its `<<spirit-unfold>>` macro, so
 * the wiki VM folds its own records from its loaded plugin; the host door reads the same core for the aperture it names and the
 * one macro call it sends. The core reads no wiki, no clock and no env, and it writes no carrier: the fold itself runs through
 * the house's own recompose and frame writer, in the engine that holds the records.
 *
 */

import { SPIRIT_PREFIX } from "./spirit-stack.js";

/** Where a shrine stands: the one address alone. */
export const SPIRIT_SHRINE_PREFIXES = [SPIRIT_PREFIX] as const;
/** A pet name: lower-case letters, digits and hyphens (the spirit door's own shape). */
const PET = /^[a-z0-9][a-z0-9-]{0,62}$/;
/** A face a command names: `0`, `1`, … or a face handle (`h1`). */
const FACE = /^[a-z0-9][a-z0-9-]{0,31}$/;

/** The macro and the spirit's filter operator the lares-lararium skin registers (the general `meme-fold` operator rides the same module). */
export const UNFOLD_MACRO = "spirit-unfold";
export const FOLD_OPERATOR = "spirit-fold";

/** The aperture ranks, narrowest first. */
export const UNFOLD_RANKS = ["pulse", "beat", "measure", "arc", "theme"] as const;
export type UnfoldRank = (typeof UNFOLD_RANKS)[number];

/** The slots each rank reads unfolded; `null` unfolds every slot. Arc reads measure plus #/streams, the streams the spirit breathes through. */
export const UNFOLD_OPEN: Readonly<Record<UnfoldRank, readonly string[] | null>> = Object.freeze({
  pulse: [], beat: ["#/intent"], measure: ["#/intent", "#/kulana"], arc: ["#/intent", "#/kulana", "#/streams"], theme: null,
});
/** Does a rank read this slot unfolded? */
export const unfoldsSlot = (rank: UnfoldRank, slot: string): boolean => UNFOLD_OPEN[rank]?.includes(slot) ?? true;
/** The rank one grain narrower, or null beneath pulse. */
export function narrowerRank(rank: UnfoldRank): UnfoldRank | null {
  return rank === "theme" ? "arc" : rank === "arc" ? "measure" : rank === "measure" ? "beat" : rank === "beat" ? "pulse" : null;
}

/** The shrines a pet name may stand under. */
export const spiritShrinesOf = (pet: string): string[] => SPIRIT_SHRINE_PREFIXES.map((prefix) => `${prefix}${pet}`);
export const isPetName = (pet: string): boolean => PET.test(pet);
export const isFaceWord = (face: string): boolean => FACE.test(face);

/** The rank a level on the 0..20 aperture scale falls in. */
const rankOfLevel = (n: number): UnfoldRank => (n <= 4 ? "pulse" : n <= 8 ? "beat" : n <= 12 ? "measure" : n <= 16 ? "arc" : "theme");

/**
 * The rank an aperture word names: a rank (`beat`), a level (`10`), or the gauge's own pair (`10/measure`), whose two halves must
 * agree. Null where the word names no rank.
 */
export function unfoldRank(aperture: string | null | undefined): UnfoldRank | null {
  const word = (aperture ?? "").trim().toLowerCase();
  const m = /^(?:([0-9]{1,2})\/)?([a-z]+)$|^([0-9]{1,2})$/.exec(word);
  if (!m) return null;
  const level = m[1] ?? m[3];
  const named = m[2];
  if (level !== undefined && Number(level) > 20) return null;
  if (named !== undefined && !(UNFOLD_RANKS as readonly string[]).includes(named)) return null;
  if (level === undefined) return named as UnfoldRank;
  const banded = rankOfLevel(Number(level));
  return named === undefined || named === banded ? banded : null;
}

// ── THE BUTTONS: the one command each fold names ───────────────────────────────────────────────────────────────────

/**
 * One word of a printed command, safe to paste into a shell: bare where every character reads plain, else single-quoted (a quote
 * inside closes, escapes and reopens). A title holding a space, a `#`, a `$` or any other metacharacter never splits or expands.
 */
export const shellWord = (word: string): string => (/^[A-Za-z0-9_./:@%+=,-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`);

/** The call's own face param: `face=N` rides a call as any other param. */
const faceParam = (face: string | null | undefined): string => (face && FACE.test(face) ? ` face=${face}` : "");
/** The command that reads one slot of a carrier whole. */
export const slotCommand = (uri: string, slot: string, face?: string | null): string => `lares get title=${shellWord(uri)} recipe=default${faceParam(face)} slot=${shellWord(slot)} aperture=arc`;
/** The command that reads a whole carrier. */
export const wholeCommand = (uri: string, face?: string | null): string => `lares get title=${shellWord(uri)} recipe=default${faceParam(face)} aperture=arc`;
/** The command that reads one plain record. */
export const recordCommand = (uri: string, face?: string | null): string => `lares get title=${shellWord(uri)} recipe=default${faceParam(face)}`;
/** The command that renders a card through the template its text transcludes. */
export const cardRenderCommand = (card: string, face?: string | null): string => `lares wiki render ${shellWord(card)} recipe=default${faceParam(face)} form=text`;

/**
 * THE INSTANCE KEEPS NAMING ITS OWN FACE (plan/companion-context #/4): every command a wake hands back binds to the face that
 * answered it, so a turn of the mount leaves the instance's next call home. `face=<N>` joins each `lares spirit <verb> <pet>`
 * after its pet (hum excepted: the hum lands on the stream the forge watches, whatever face the mount wears) and each `recipe=default` that names no face yet; a null face leaves the text as it stands.
 */
export function faceBound(text: string, face: number | null): string {
  if (face === null) return text;
  const param = ` face=${face}`;
  return text
    .replace(/(\blares spirit (?:om|ah|hooili|residue|otakiage) [a-z0-9][a-z0-9-]{0,62})(?![a-z0-9-])(?! face=)/g, `$1${param}`)
    .replace(/(\brecipe=default)(?![\w-])(?! face=)/g, `$1${param}`);
}

// ── THE CALL ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The one macro call a door sends the wiki's render verb. Null where the pet name, the aperture or the face reads malformed. */
export function unfoldCall(pet: string, aperture: string, face?: string | null): string | null {
  const rank = unfoldRank(aperture);
  if (rank === null || !PET.test(pet) || (face != null && face !== "" && !FACE.test(face))) return null;
  return `<<${UNFOLD_MACRO} pet:"${pet}" aperture:"${rank}"${face ? ` face:"${face}"` : ""}>>`;
}

// ── THE WEAVE: the canon meme every wake tells ───────────────────────────────────────────────────────────────────

/** The weave every stream reads at om: the intent drives, two hands, the slots, free layers, hearing, the close. */
export const WEAVE_URI = "lar:///ha.ka.ba/lares/api/pono/weave";
/** The weave's slots each rank reads unfolded, widening as the spirit's own fold widens; `*` opens every slot. */
export const WEAVE_OPEN: Readonly<Record<UnfoldRank, readonly string[]>> = Object.freeze({
  pulse: [], beat: ["#/the-intent-drives"], measure: ["#/the-intent-drives", "#/two-hands", "#/close"],
  arc: ["#/the-intent-drives", "#/two-hands", "#/close", "#/slots", "#/hearing"], theme: ["*"],
});
/**
 * The one render a wake sends for the weave at its rank: the skin's general `meme-fold` operator folds the canon meme, each slot
 * the rank leaves out standing as its `has` line and the command that reads it. The face rides as the fold's second operand.
 */
export function weaveCall(rank: UnfoldRank, face?: string | null): string {
  const named = face != null && FACE.test(face) ? face : "";
  return `<$text text={{{ [[${WEAVE_URI}]meme-fold[${WEAVE_OPEN[rank].join(" ")}],[${named}]] }}}/>`;
}

// ── THE WAKING CARD: the canon template a wake renders ─────────────────────────────────────────────────────────────

/** The canon template that composes a wake's brief from eight pattern integrities. */
export const WAKING_CARD_URI = "lar:///ha.ka.ba/lares/templates/waking-card";
/**
 * The one render a wake sends for its card: an inline transclusion of the template, so each line the card composes rides out as
 * its own line. The stream names the Spirit's pet, by the pet-name grammar; the face rides into the weave's fold.
 * Null where the pet, the stream or the face reads malformed.
 */
export function wakingCardCall(pet: string, rank: UnfoldRank, stream?: string | null, face?: string | null, read?: WakingRead): string | null {
  if (!PET.test(pet)) return null;
  const named = stream == null || stream === "" ? "" : stream;
  if (named !== "" && !PET.test(named)) return null;
  const faced = face == null ? "" : face;
  if (faced !== "" && !FACE.test(faced)) return null;
  const wake = read?.stream ?? null;
  const own = wake === null ? "" : `${field("at", wake.at)}${field("act", wake.act)}${field("note", wake.note)}${field("about", wake.about)}${field("model", wake.model)}${attr("words", wake.words)}`;
  const extra = `${attr("acts", read?.acts)}${attr("scan", read?.scan)}${attr("holders", read?.holders)}${read?.weave != null && read.weave !== rank ? ` weave="${read.weave}"` : ""}${read?.seat === "familiar" ? ` seat="familiar"` : ""}${attr("course", read?.course?.join("\n"))}${own}`;
  return `<$transclude $tiddler="${WAKING_CARD_URI}" $mode="inline" pet="${pet}" aperture="${rank}" stream="${named}" face="${faced}"${extra}/>`;
}

/** What om read beside the template and hands it: the open acts as lines, their whole text for the affordance reader, and the rank its weave folds at. */
/**
 * THE SEAT READS FROM THE WAKE, never from the model or the harness: a summoned stream (an errand, a bench) sits as an ARM; a pet
 * woken in the operator's own chat with no summons sits as THE FAMILIAR, its card carrying the shrine, the course and the seat law.
 */
export type WakingSeat = "arm" | "familiar";
export interface WakingRead { readonly acts?: string | null; readonly scan?: string | null; readonly holders?: string | null; readonly weave?: UnfoldRank | null; readonly stream?: WakingStream | null; readonly seat?: WakingSeat; readonly course?: readonly string[] | null }
/**
 * A summoned stream as its card reads it (the template's `your-stream` integrity): its address as it rests, the act and errand its
 * fields name, the model, and its own words. Each blank field renders no line.
 */
export interface WakingStream { readonly at: string; readonly act?: string; readonly note?: string; readonly about?: string; readonly model?: string; readonly words?: string }
/** A triple-quoted attribute: runs of three quotes inside the value shorten to two, and a closing newline keeps a trailing quote off the delimiter. */
const attr = (name: string, value: string | null | undefined): string => (value == null || value === "" ? "" : ` ${name}="""${value.replace(/"{3,}/g, '""')}\n"""`);
/** A one-line field as a triple-quoted attribute: whitespace runs fold to one space, and only a value closing on a quote takes the newline. */
const field = (name: string, value: string | null | undefined): string => {
  const line = String(value ?? "").replace(/\s+/g, " ").trim().replace(/"{3,}/g, '""');
  return line === "" ? "" : ` ${name}="""${line}${line.endsWith('"') ? "\n" : ""}"""`;
};

const refusal = (line: string): string => `<$text text="""${line}"""/>`;

/**
 * The wikitext the macro hands the engine: one text node whose value the skin's fold filter answers, so the carrier rides out
 * byte for byte and never wikifies. A malformed pet name, aperture or face renders one line naming the shape it reads; with no
 * aperture the macro reads measure, the grain a wake reads.
 */
export function unfoldWikitext(pet: string, aperture: string | null | undefined, face?: string | null): string {
  if (!PET.test(pet)) return refusal(`${UNFOLD_MACRO}: the pet name reads malformed (lower-case letters, digits and hyphens)`);
  const rank = unfoldRank(aperture === undefined || aperture === null || aperture.trim() === "" ? "measure" : aperture);
  if (rank === null) return refusal(`${UNFOLD_MACRO}: the aperture names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure)`);
  const named = face === undefined || face === null ? "" : face.trim();
  if (named !== "" && !FACE.test(named)) return refusal(`${UNFOLD_MACRO}: the face reads malformed (a face number or handle)`);
  return `<$text text={{{ [[${pet}]${FOLD_OPERATOR}[${rank}],[${named}]] }}}/>`;
}
