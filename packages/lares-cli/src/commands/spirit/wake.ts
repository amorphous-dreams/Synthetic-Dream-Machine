/** DAM: imports wiki door reads, wake laws and spirit render helpers; holds no state. */
import { SPIRIT_RECIPE, redactedText, shq, tiddlersOf } from "@lararium/mesh/spirit-shrine";
import { SHRINE_KIND_FIELDS, streamWordsOf, streamsFilterOf, streamsViewText, type SpiritHold } from "@lararium/mesh/spirit-stack";
import { FOLD_OPERATOR, UNFOLD_RANKS, WEAVE_URI, narrowerRank, unfoldCall, unfoldRank, wakingCardCall, weaveCall, type UnfoldRank, type WakingRead, type WakingSeat, type WakingStream } from "@lararium/mesh/spirit-unfold";
import { DoorUsage, tryDoor, wordOf } from "../door-call.js";
import { actsOf, heardFilter, heardLine, openActLines, openActsLine, streamsOf, streamsReadOf, type WorkAct } from "../../wake-reads.js";
import type { ParsedArgs } from "../../parse-args.js";
const RECIPE = SPIRIT_RECIPE;

// ── THE FOLD ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The module the lares-lararium skin packs the fold operators under. */
const FOLD_MODULE = "lar:///ha.ka.ba/lararium/tw5/filters/meme-fold";
/** The most a fold's render answers in one call (the tiddler door's own ceiling). */
const FOLD_RENDER_BYTES = 262_144;

/** What a fold asks: the rank `aperture=` names (a rank, a level 0..20, or the gauge's pair), else the verb's own, and the face its commands carry. */
export interface FoldAsk { readonly rank: UnfoldRank; readonly named: boolean; readonly face: string | null }
export function foldAsk(args: ParsedArgs, fallback: UnfoldRank): FoldAsk {
  const word = wordOf(args.options["aperture"]);
  const rank = word === null ? fallback : unfoldRank(word);
  if (rank === null) throw new DoorUsage(`aperture= names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure); got "${word}"`);
  const face = wordOf(args.options["face"]);
  if (unfoldCall("pet", rank, face) === null) throw new DoorUsage(`face= names a face number or handle; got "${face}"`);
  return { rank, named: word !== null, face };
}

/**
 * The scale a call speaks at (`span=`), apart from the scale it takes in (`aperture=`): a rank, a level 0..20, or the gauge's pair.
 * Unnamed, it follows the aperture a hand names, else the verb's own `fallback`. Null where neither names one.
 */
export function spanOf(args: ParsedArgs, fallback: UnfoldRank | null): UnfoldRank | null {
  const word = wordOf(args.options["span"]);
  if (word === null) {
    const taken = wordOf(args.options["aperture"]);
    return taken === null ? fallback : unfoldRank(taken);
  }
  const rank = unfoldRank(word);
  if (rank === null) throw new DoorUsage(`span= names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure); got "${word}"`);
  return rank;
}

/**
 * A spirit as the wiki folded it; `rank` names the grain that answered. `carrier` null names why no fold stands: the skin
 * answered nothing (`absent`), the render's door refused (`refused`, its words kept), or the fold ran past the render's ceiling
 * even at pulse (`truncated`).
 */
interface Fold { readonly asked: UnfoldRank; readonly rank: UnfoldRank; readonly carrier: string | null; readonly unfolded?: "absent" | "truncated" | { readonly refused: string } }

/**
 * THE SPIRIT FOLDS IN THE WIKI. This door sends the wiki's render verb ONE macro call and prints what the engine answers: the
 * shrine (or, with no shrine, the card) as a folded carrier, recomposed, cut and stamped inside the wiki that holds the records
 * (the lares-lararium skin's `spirit-fold`). A fold past `room` (a wake's cap) asks one grain narrower, so the carrier always
 * rides whole; a hand naming its aperture names no room. The fold never fails a wake: a wiki whose skin holds no fold, a render
 * door that refuses (a cap, a vessel whose render verb reads other args) and a fold past the ceiling each answer no carrier and say
 * which, and the caller reads as it read before the fold stood.
 */
export async function foldSpirit(args: ParsedArgs, pet: string, ask: FoldAsk, room: number | null): Promise<Fold> {
  let rank = ask.rank;
  for (;;) {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: unfoldCall(pet, rank, ask.face)!, form: "text", maxBytes: FOLD_RENDER_BYTES } });
    if (!answer.ok) return { asked: ask.rank, rank, carrier: null, unfolded: { refused: answer.message } };
    const out = answer.output;
    const carrier = typeof out["text"] === "string" ? out["text"].replace(/\s+$/, "") : "";
    if (carrier === "") return { asked: ask.rank, rank, carrier: null, unfolded: "absent" };
    const cut = out["truncated"] === true;
    const narrower = cut || (room !== null && carrier.length > room) ? narrowerRank(rank) : null;
    if (narrower === null) return cut ? { asked: ask.rank, rank, carrier: null, unfolded: "truncated" } : { asked: ask.rank, rank, carrier };
    rank = narrower;
  }
}
/** What an answer carries of a fold. */
export const foldData = (f: Fold): Record<string, unknown> => ({
  aperture: f.rank, ...(f.rank === f.asked ? {} : { asked: f.asked }), folded: f.carrier !== null,
  ...(f.carrier === null ? { unfolded: typeof f.unfolded === "object" ? "refused" : f.unfolded ?? "absent" } : { carrier: f.carrier }),
});
/** No fold stands: the line names which of the three reasons, and the read that shows or cures it. */
export function unfoldedLine(f: Fold, uri: string): string {
  if (typeof f.unfolded === "object") {
    return `The wiki's render door refused the fold (${redactedText(f.unfolded.refused).replace(/\s+/g, " ").slice(0, 240)}), so this read stands unfolded. Read the carrier itself: lares get title=${shq(uri)} recipe=${RECIPE} aperture=arc`;
  }
  if (f.unfolded === "truncated") {
    return `The fold ran past the render's ${FOLD_RENDER_BYTES}-byte ceiling even with every slot folded (truncated at the cap), so this read stands unfolded. Read the carrier by page: lares get title=${shq(uri)} recipe=${RECIPE} aperture=arc`;
  }
  return `This wiki's lares-lararium skin answered no ${FOLD_OPERATOR} (a house skin adopted before the fold holds none), so this read stands unfolded. Read whether the skin holds it: lares get filter='[[${FOLD_MODULE}]is[shadow]]' recipe=${RECIPE}`;
}

/** The weave as a wake read it: the rank it folded at, and the folded carrier, or the one line that names its read. */
export interface Weave { readonly rank: UnfoldRank; readonly text: string; readonly folded: boolean }
/**
 * OM TELLS EVERY STREAM THE WEAVE (lar:///ha.ka.ba/lares/api/pono/weave): one render folds the canon meme at the wake's own rank,
 * through the skin's general `meme-fold`. Like the spirit's fold, it never fails a wake: a wiki holding no weave, or a render
 * door that refuses, answers one line naming the read that shows it.
 */
export async function weaveOf(args: ParsedArgs, rank: UnfoldRank, face: string | null): Promise<Weave> {
  const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: weaveCall(rank, face), form: "text", maxBytes: FOLD_RENDER_BYTES } });
  const text = answer.ok && typeof answer.output["text"] === "string" && answer.output["truncated"] !== true ? answer.output["text"].replace(/\s+$/, "") : "";
  if (text !== "") return { rank, text, folded: true };
  const why = answer.ok ? "the weave answered nothing in this wiki" : `the render door refused the weave (${redactedText(answer.message).replace(/\s+/g, " ").slice(0, 160)})`;
  return { rank, text: `${why}; read it: lares get title=${WEAVE_URI} recipe=${RECIPE} aperture=arc`, folded: false };
}
export const weaveData = (w: Weave): Record<string, unknown> => ({ weave: { uri: WEAVE_URI, aperture: w.rank, folded: w.folded } });

/**
 * OM RENDERS THE WAKING CARD (lar:///ha.ka.ba/lares/templates/waking-card): one render composes the weave, the seat's identity,
 * the work's open acts, the comms, the landing, the floor, the grant and the close from the house's own records, each folded at
 * the wake's rank. A wiki whose canon holds no template, or a render door that refuses, answers null, and the wake reads those
 * integrities line by line instead; the card never fails a wake. The seat names whose card renders: an arm's (a summoned stream)
 * or the familiar's (no summons), whose course reads the grounds its #/intent names.
 */
export async function cardOfWake(args: ParsedArgs, pet: string, stream: string, rank: UnfoldRank, face: string | null, holders: string | null = null, wake: WakingStream | null = null, seat: WakingSeat = "arm", course: readonly string[] | null = null): Promise<{ readonly text: string; readonly weave: UnfoldRank } | null> {
  // The work slot's acts ride in whole: om reads them off the shrine (one shape reader) and hands the template their lines.
  const acts = openActLines((await workActsOf(args, pet)), rank);
  const read: WakingRead = { acts: acts?.lines ?? null, scan: acts?.scan ?? null, holders, stream: wake, seat, course };
  const call = wakingCardCall(pet, rank, stream === pet ? null : stream, face, read);
  if (call === null) return null;
  try {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: call, form: "text", maxBytes: FOLD_RENDER_BYTES } });
    if (!answer.ok || typeof answer.output["text"] !== "string" || answer.output["truncated"] === true) return null;
    const text = answer.output["text"].replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
    return text === "" ? null : { text, weave: rank };
  } catch {
    return null;
  }
}

/**
 * THE STREAMS VIEW'S WORDS (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): every stream tiddler under the shrine
 * (`[prefix[<shrine>/]]`), each after the last by title; null where the door refuses or no stream stands.
 */
export async function streamsTextOf(args: ParsedArgs, pet: string): Promise<string | null> {
  try {
    const answer = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: streamsFilterOf(pet), fields: [...SHRINE_KIND_FIELDS] } });
    if (!answer.ok) return null;
    // Each stream's words: its head's brief, then its entries in the order they breathed (`<stream>/ah/<h8>`); a msg holds none.
    const streams = streamWordsOf(tiddlersOf(answer.output));
    return streams.length === 0 ? null : streamsViewText(streams);
  } catch {
    return null;
  }
}

/** The shrine's streams' acts as a wake reads them; null where no stream answers. */
async function workActsOf(args: ParsedArgs, pet: string): Promise<WorkAct[] | null> {
  const text = await streamsTextOf(args, pet);
  return text === null ? null : actsOf(text);
}

/** The stack's holders as card entries: each cap's name, who strings it and that it stands set; a value never rides. */
export const holderEntries = (stack: readonly SpiritHold[]): string | null =>
  stack.length === 0 ? null : stack.map((h) => `* ${h.cap.replace(/^lar:\/\/\/(?:spirit\.)?/, "")} (${h.held}) set`).join("\n");
/** The narrowest rank a wake actually rendered at: the asked rank, narrowed by the shrine's fold and the weave's fold where they ran narrower. */
export const spanRendered = (asked: UnfoldRank, ...ran: ReadonlyArray<UnfoldRank | null>): UnfoldRank =>
  ran.reduce<UnfoldRank>((low, r) => (r !== null && UNFOLD_RANKS.indexOf(r) < UNFOLD_RANKS.indexOf(low) ? r : low), asked);

/** The stream's unread partner beats as a wake heard them: the stream, how many stand unread, and the line; null where none answers. */
interface HeardRead { readonly stream: string; readonly unread: number; readonly line: string }
/**
 * OM HEARS THE STREAM'S COMMS VIA TIDDLYWIKI (lar:///ha.ka.ba/lares/api/pono/weave#/hearing): one filter read of `[lares.heard[<stream>]]`, the
 * partner beats past the Spirit's heard cursor at the reader's pace, compact at the wake's rank (`wake-reads`). A wiki whose skin
 * holds no heard operator, or a refusal, leaves the line out: the wake never stops for its hearing.
 */
export async function heardOfWake(args: ParsedArgs, stream: string, seat: string | null, rank: UnfoldRank): Promise<HeardRead | null> {
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: heardFilter(stream, seat), fields: ["title", "note", "writer", "stream", "seat"] } });
    if (!listed.ok) return null;
    const entries = tiddlersOf(listed.output);
    const line = heardLine(stream, entries, rank, seat);
    return line === null ? null : { stream, unread: entries.length, line };
  } catch {
    return null;
  }
}

/** The streams' open acts as a wake read them: the view, how many acts stand open, and the line; null where none answers. */
interface WorkRead { readonly uri: string; readonly open: number; readonly line: string }
/**
 * OM NAMES THE STREAMS' OPEN ACTS (lar:///ha.ka.ba/lares/api/pono/weave#/the-intent-drives): the intent drives, so a waking body reads
 * the acts its Spirit's streams hold open (the `#/streams` view over `<shrine>/<stream>`), compact at the wake's rank (`wake-reads`).
 * Like the weave, it never fails a wake: streams that stand nowhere, or a door that refuses, leave the line out.
 */
export async function workOfWake(args: ParsedArgs, pet: string, rank: UnfoldRank): Promise<WorkRead | null> {
  const uri = streamsOf(pet);
  const text = await streamsTextOf(args, pet);
  if (text === null) return null;
  const acts = actsOf(text);
  const line = openActsLine(uri, acts, rank, streamsReadOf(pet));
  return line === null ? null : { uri, open: acts.filter((a) => a.open).length, line };
}

/** A wake around a folded carrier: the lead above the declaration, the carrier whole, the testimony, the weave and the doors past its release. */
export function foldedWake(pet: string, fold: Fold & { carrier: string }, parts: { lead: string | null; testimony: readonly string[]; attention: string | null; weave: string }, cap: number | null): string {
  const doors = `True a slot: lares spirit ah ${pet} slot='#/<name>' file=<path> (or add=<line>) · fold a line to ash: lares spirit hum ${pet} · widen or narrow this read: lares spirit om ${pet} aperture=<${UNFOLD_RANKS.join("|")}>`;
  const narrowed = fold.rank === fold.asked ? [] : [`This wake folds to ${fold.rank} to ride whole under the wake cap; the wider read: lares spirit om ${pet} aperture=${fold.asked}`];
  const head = `${parts.lead === null ? "" : `${parts.lead}\n\n`}${fold.carrier}\n\n${[...narrowed, ...parts.testimony].join("\n")}`;
  const tail = `\n\n${parts.weave}\n\n${doors}`;
  const left = cap === null ? Infinity : cap - head.length - tail.length - 1;
  const attention = parts.attention === null || left <= 0 ? "" : `\n${parts.attention.length <= left ? parts.attention : `${parts.attention.slice(0, Math.max(0, left - 40))}\n… the attention unfold cut at the wake cap`}`;
  return `${head}${attention}${tail}`;
}

