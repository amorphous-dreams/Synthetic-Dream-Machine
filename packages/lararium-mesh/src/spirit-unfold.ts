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
import { OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH } from "./config-defaults.js";

/** Where a shrine stands: the one address alone. */
export const SPIRIT_SHRINE_PREFIXES = [SPIRIT_PREFIX] as const;
/** A pet name: lower-case letters, digits and hyphens (the spirit door's own shape). */
const PET = /^[a-z0-9][a-z0-9-]{0,62}$/;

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

/** The command that reads one slot of a carrier whole, in the worn face's wiki. */
export const slotCommand = (uri: string, slot: string): string => `lares get title=${shellWord(uri)} slot=${shellWord(slot)} aperture=arc`;
/** The command that reads a whole carrier. */
export const wholeCommand = (uri: string): string => `lares get title=${shellWord(uri)} aperture=arc`;
/** The command that reads one plain record. */
export const recordCommand = (uri: string): string => `lares get title=${shellWord(uri)}`;
/** The command that renders a card through the template its text transcludes. */
export const cardRenderCommand = (card: string): string => `lares wiki render ${shellWord(card)} form=text`;

// ── THE CALL ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The one macro call a door sends the wiki's render verb. Null where the pet name or the aperture reads malformed. */
export function unfoldCall(pet: string, aperture: string): string | null {
  const rank = unfoldRank(aperture);
  if (rank === null || !PET.test(pet)) return null;
  return `<<${UNFOLD_MACRO} pet:"${pet}" aperture:"${rank}">>`;
}

// ── THE WEAVE: the canon meme every wake tells ───────────────────────────────────────────────────────────────────

/** The weave every stream reads at om: the intent drives, two hands, the slots, free layers, hearing, the close. */
export const WEAVE_URI = "lar:///ha.ka.ba/lares/api/pono/weave";
/**
 * The weave's slots each rank reads unfolded, widening as the spirit's own fold widens; `*` opens every slot. The #/kuleana
 * rides folded at pulse and beat (its `has` line carries its heading and one-line form) and whole from measure up.
 */
export const WEAVE_OPEN: Readonly<Record<UnfoldRank, readonly string[]>> = Object.freeze({
  pulse: [], beat: ["#/the-intent-drives"], measure: ["#/the-intent-drives", "#/two-hands", "#/kuleana", "#/close"],
  arc: ["#/the-intent-drives", "#/two-hands", "#/kuleana", "#/close", "#/slots", "#/hearing"], theme: ["*"],
});
/**
 * The one render a wake sends for the weave at its rank: the skin's general `meme-fold` operator folds the canon meme, each slot
 * the rank leaves out standing as its `has` line and the command that reads it.
 */
export function weaveCall(rank: UnfoldRank): string {
  return `<$text text={{{ [[${WEAVE_URI}]meme-fold[${WEAVE_OPEN[rank].join(" ")}]] }}}/>`;
}

// ── THE WAKING CARD: the canon template a wake renders ─────────────────────────────────────────────────────────────

/** The canon template that composes a wake's brief from eight pattern integrities. */
export const WAKING_CARD_URI = "lar:///ha.ka.ba/lares/templates/waking-card";
/**
 * The one render a wake sends for its card: an inline transclusion of the template, so each line the card composes rides out as
 * its own line. The stream names the Spirit's pet, by the pet-name grammar. Null where the pet or the stream reads malformed.
 */
export function wakingCardCall(pet: string, rank: UnfoldRank, stream?: string | null, read?: WakingRead): string | null {
  if (!PET.test(pet)) return null;
  const named = stream == null || stream === "" ? "" : stream;
  if (named !== "" && !PET.test(named)) return null;
  const wake = read?.stream ?? null;
  const own = wake === null ? "" : `${field("at", wake.at)}${field("model", wake.model)}${field("setter", wake.setter)}${attr("words", wake.words)}`;
  const extra = `${field("home", read?.home)}${attr("acts", read?.acts)}${attr("scan", read?.scan)}${attr("holders", read?.holders)}${read?.weave != null && read.weave !== rank ? ` weave="${read.weave}"` : ""}${read?.seat === "familiar" ? ` seat="familiar"` : ""}${attr("course", read?.course?.join("\n"))}${attr("bench", read?.bench)}${field("light", read?.light)}${own}`;
  return `<$transclude $tiddler="${WAKING_CARD_URI}" $mode="inline" pet="${pet}" aperture="${rank}" stream="${named}"${extra}/>`;
}

/** What om read beside the template and hands it: the open acts as lines, their whole text for the affordance reader, and the rank its weave folds at. */
/**
 * THE SEAT READS FROM THE WAKE, never from the model or the harness: a summoned stream (a bench, a thought) sits as an ARM; a pet
 * woken in the operator's own chat with no summons sits as THE FAMILIAR, its card carrying the shrine, the course and the seat law.
 */
export type WakingSeat = "arm" | "familiar";
export interface WakingRead { readonly home?: string | null; readonly acts?: string | null; readonly scan?: string | null; readonly holders?: string | null; readonly weave?: UnfoldRank | null; readonly stream?: WakingStream | null; readonly seat?: WakingSeat; readonly course?: readonly string[] | null; readonly bench?: string | null; readonly light?: string | null }
/**
 * A summoned stream as its card reads it (the template's `your-stream` integrity): its address as it rests, the model, and its
 * own words (its title names the work; rulings/an-owed-act-is-a-stream-tiddler). Each blank field renders no line.
 */
export interface WakingStream { readonly at: string; readonly model?: string; readonly words?: string; /** Who set the stream's intent (its `msg-from`), the one an open choice asks. */ readonly setter?: string }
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
 * byte for byte and never wikifies. A malformed pet name or aperture renders one line naming the shape it reads; with no
 * aperture the macro reads measure, the grain a wake reads.
 */
export function unfoldWikitext(pet: string, aperture: string | null | undefined): string {
  if (!PET.test(pet)) return refusal(`${UNFOLD_MACRO}: the pet name reads malformed (lower-case letters, digits and hyphens)`);
  const rank = unfoldRank(aperture === undefined || aperture === null || aperture.trim() === "" ? "measure" : aperture);
  if (rank === null) return refusal(`${UNFOLD_MACRO}: the aperture names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure)`);
  return `<$text text={{{ [[${pet}]${FOLD_OPERATOR}[${rank}]] }}}/>`;
}

/**
 * THE BENCH ON THE CARD (mantle.holds.intent, bench.rests-on-its-bearing): a woken stream's `#/bench` slots, one per seat its bearing
 * works (config-defaults.ts `benchTitleOf`), shown progressively at the card's aperture bands: pulse a state glyph per seat; beat
 * the seat, head, ready or kapae, and why; measure the run (build, tests, touches, tier); arc and theme the crest the head rides
 * (`crests`, the Talos crest msgs whose `caused-by` names `<branch>@<head>`). One line per seat; null where no slot stands. Pure.
 */
type BenchFields = Readonly<Record<string, string | undefined>>;
/** The glyph each bench state shows at pulse. */
export const BENCH_GLYPHS = Object.freeze({ ready: "\u25cf", kapae: "\u2298", other: "\u25cb" });
const benchGlyph = (state: string | undefined): string => (state === "ready" ? BENCH_GLYPHS.ready : state === "kapae" ? BENCH_GLYPHS.kapae : BENCH_GLYPHS.other);
const TOUCHES_SHOWN = 3;
export function benchCardOf(slots: readonly BenchFields[], rank: UnfoldRank, crests: readonly BenchFields[] = []): string | null {
  if (slots.length === 0) return null;
  const sorted = [...slots].sort((a, b) => String(a["seat"] ?? "").localeCompare(String(b["seat"] ?? "")));
  if (rank === "pulse") return `#/bench ${sorted.map((s) => benchGlyph(s["state"])).join(" ")}`;
  return sorted.map((s) => {
    const head = String(s["head"] ?? "").slice(0, 10) || "no head";
    const state = s["state"] || "unnamed";
    const why = s["state"] === "kapae" ? ` · set aside by ${s["by"] || "an unnamed hand"}: ${s["why"] || "no why named"}` : s["why"] ? ` · ${s["why"]}` : "";
    const parts = [`${benchGlyph(s["state"])} ${s["seat"] ?? "?"} @${head} ${state}${why}`];
    if (rank !== "beat") {
      const touches = String(s["touches"] ?? "").split(/\s+/).filter(Boolean);
      const shown = touches.slice(0, TOUCHES_SHOWN).join(" ");
      const tests = String(s["tests"] ?? "").trim();
      parts.push(`build ${s["build"] || "unrun"}`, tests === "" ? "tests owed to CI" : `tests ${tests}`, `touches ${touches.length}${shown ? `: ${shown}${touches.length > TOUCHES_SHOWN ? " …" : ""}` : ""}`, `tier ${s["tier"] || "unnamed"}`);
    }
    if (rank === "arc" || rank === "theme") {
      const about = `${s["branch"] ?? ""}@${s["head"] ?? ""}`;
      const rides = crests.find((c) => String(c["caused-by"] ?? "").split(/\s+/).includes(about) && c["forge"] === s["forge"] && c["repo"] === s["repo"]);
      const key = String(rides?.["title"] ?? "").replace(/^.*\//, "");
      parts.push(rides ? `rides ${key} (${rides["breath"] || "unanswered"})` : "rides no crest yet");
    }
    return parts.join(" · ");
  }).join("\n");
}

/**
 * THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs): Vulcan's raise record breathing `owed` on the
 * operator's light, read off the forge wiki (config-defaults.ts `VULCAN_RAISE`), folds to ONE card line every face reads at every
 * band, arm or familiar: the head it waits on, the rite's own why (its first clause), and the hand that strikes it. One owed record
 * holds every later head, so the line stands once per owed light, never once per head. Null where nothing stands owed. Pure.
 */
const LIGHT_WHY_SHOWN = 240;
export function lightCardOf(fields: Readonly<Record<string, string | undefined>> | null | undefined): string | null {
  if (!fields || fields["breath"] !== RAISE_OWED_BREATH || fields["owes"] !== OWES_OPERATOR_LIGHT) return null;
  const head = String(fields["caused-by"] ?? "").trim().slice(0, 10) || "an unnamed head";
  const hand = String(fields["hand"] ?? "").replace(/\s+/g, " ").trim() || "lares rite kukulu on a terminal";
  // The rite's own why, its parentheses dropped (they carry the law, the record keeps them whole), up to its first clause.
  const whole = String(fields["why"] ?? "").replace(/\s*\([^()]*\)/g, "").replace(/\s+/g, " ").trim();
  const clause = whole.split("; ")[0] ?? "";
  const why = clause.length > LIGHT_WHY_SHOWN ? `${clause.slice(0, LIGHT_WHY_SHOWN - 1)}…` : clause;
  return `The house owes your light: Vulcan's raise for ${head} waits at the pūlama's gate${why ? ` (${why})` : ""}, and every later trunk head waits behind it; your hand: ${hand}`;
}
