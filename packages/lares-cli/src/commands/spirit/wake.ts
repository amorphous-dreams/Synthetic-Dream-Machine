/** DAM: imports wiki door reads, wake laws and spirit render helpers; holds no state. */
import { SPIRIT_RECIPE, redactedText, shq, tiddlersOf } from "@lararium/mesh/spirit-shrine";
import { SHRINE_KIND_FIELDS, streamWordsOf, streamsFilterOf, streamsViewText, type SpiritHold } from "@lararium/mesh/spirit-stack";
import { FOLD_OPERATOR, UNFOLD_RANKS, WEAVE_URI, benchCardOf, lightCardOf, narrowerRank, unfoldCall, unfoldRank, wakingCardCall, weaveCall, type UnfoldRank, type WakingRead, type WakingSeat, type WakingStream } from "@lararium/mesh/spirit-unfold";
import { placelessTitle } from "@lararium/mesh/realm-prefix";
import { BENCH_RECIPE, BENCH_SLOT, OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, SPIRIT_ROOT, VULCAN_RAISE } from "@lararium/mesh/config-defaults";
import { DoorUsage, tryDoor, wordOf } from "../door-call.js";
import { actsOf, owedFilter, owedLine, openActLines, openActsLine, streamsOf, streamsReadOf, type WorkAct } from "../../wake-reads.js";
import type { ParsedArgs } from "../../parse-args.js";
const RECIPE = SPIRIT_RECIPE;

// ── THE FOLD ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The module the lares-lararium skin packs the fold operators under. */
const FOLD_MODULE = "lar:///ha.ka.ba/lararium/tw5/filters/meme-fold";
/** The most a fold's render answers in one call (the tiddler door's own ceiling). */
const FOLD_RENDER_BYTES = 262_144;

/** What a fold asks: the rank `aperture=` names (a rank, a level 0..20, or the gauge's pair), else the verb's own. */
export interface FoldAsk { readonly rank: UnfoldRank; readonly named: boolean }
export function foldAsk(args: ParsedArgs, fallback: UnfoldRank): FoldAsk {
  const word = wordOf(args.options["aperture"]);
  const rank = word === null ? fallback : unfoldRank(word);
  if (rank === null) throw new DoorUsage(`aperture= names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure); got "${word}"`);
  return { rank, named: word !== null };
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
export interface Fold { readonly asked: UnfoldRank; readonly rank: UnfoldRank; readonly carrier: string | null; readonly unfolded?: "absent" | "truncated" | "card" | { readonly refused: string } }

/**
 * THE SPIRIT FOLDS IN THE WIKI. This door sends the wiki's render verb ONE macro call and prints what the engine answers: the
 * shrine (or, with no shrine, the card) as a folded carrier, recomposed, cut and stamped inside the wiki that holds the records
 * (the lares-lararium skin's `spirit-fold`). A fold past `room` (a wake's cap) asks one grain narrower, so the carrier always
 * rides whole; a hand naming its aperture names no room. The fold never fails a wake: a wiki whose skin holds no fold, a render
 * door that refuses (a cap, a vessel whose render verb reads other args) and a fold past the ceiling each answer no carrier and say
 * which, and the caller reads as it read before the fold stood.
 */
export async function foldSpirit(args: ParsedArgs, pet: string, ask: FoldAsk, room: number | null, start: UnfoldRank = ask.rank): Promise<Fold> {
  let rank = start;
  for (;;) {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: unfoldCall(pet, rank)!, form: "text", maxBytes: FOLD_RENDER_BYTES } });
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
    return `The wiki's render door refused the fold (${redactedText(f.unfolded.refused).replace(/\s+/g, " ").slice(0, 240)}), so this read stands unfolded. Read the carrier itself: lares get title=${shq(uri)} aperture=arc`;
  }
  if (f.unfolded === "truncated") {
    return `The fold ran past the render's ${FOLD_RENDER_BYTES}-byte ceiling even with every slot folded (truncated at the cap), so this read stands unfolded. Read the carrier by page: lares get title=${shq(uri)} aperture=arc`;
  }
  return `This wiki's lares-lararium skin answered no ${FOLD_OPERATOR} (a house skin adopted before the fold holds none), so this read stands unfolded. Read whether the skin holds it: lares get filter='[[${FOLD_MODULE}]is[shadow]]'`;
}

/** The weave as a wake read it: the rank it folded at, and the folded carrier, or the one line that names its read. */
export interface Weave { readonly rank: UnfoldRank; readonly text: string; readonly folded: boolean }
/**
 * OM TELLS EVERY STREAM THE WEAVE (lar:///ha.ka.ba/lares/api/pono/weave): one render folds the canon meme at the wake's own rank,
 * through the skin's general `meme-fold`. Like the spirit's fold, it never fails a wake: a wiki holding no weave, or a render
 * door that refuses, answers one line naming the read that shows it.
 */
export async function weaveOf(args: ParsedArgs, rank: UnfoldRank): Promise<Weave> {
  const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: weaveCall(rank), form: "text", maxBytes: FOLD_RENDER_BYTES } });
  const text = answer.ok && typeof answer.output["text"] === "string" && answer.output["truncated"] !== true ? answer.output["text"].replace(/\s+$/, "") : "";
  if (text !== "") return { rank, text, folded: true };
  const why = answer.ok ? "the weave answered nothing in this wiki" : `the render door refused the weave (${redactedText(answer.message).replace(/\s+/g, " ").slice(0, 160)})`;
  return { rank, text: `${why}; read it: lares get title=${WEAVE_URI} aperture=arc`, folded: false };
}
export const weaveData = (w: Weave): Record<string, unknown> => ({ weave: { uri: WEAVE_URI, aperture: w.rank, folded: w.folded } });

/** A wake's card, or the one reason none rendered. */
export type WakeCard = { readonly text: string; readonly weave: UnfoldRank; readonly absent?: undefined } | { readonly absent: string };
const oneLine = (words: string): string => redactedText(words).replace(/\s+/g, " ").slice(0, 200);

/**
 * OM RENDERS THE WAKING CARD (lar:///ha.ka.ba/lares/templates/waking-card): one render composes the weave, the seat's identity,
 * the work's open acts, the comms, the landing, the floor, the grant and the close from the house's own records, each folded at
 * the wake's rank. Where no card renders, the answer names why (`absent`): the wake says it aloud and reads those integrities
 * line by line instead; the card never fails a wake, and never goes missing in silence. The seat names whose card renders: an arm's (a summoned stream)
 * or the familiar's (no summons), whose course reads the grounds its #/intent names.
 */
export async function cardOfWake(args: ParsedArgs, pet: string, stream: string, rank: UnfoldRank, holders: string | null = null, wake: WakingStream | null = null, seat: WakingSeat = "arm", course: readonly string[] | null = null, streams?: Promise<string | null>, home: string | null = null): Promise<WakeCard> {
  // The work slot's acts ride in whole: om reads them off the shrine (one shape reader) and hands the template their lines.
  const [work, bench, light] = await Promise.all([
    streams === undefined ? workActsOf(args, pet) : streams.then(actsFromText),
    wake === null ? Promise.resolve(null) : benchOfWake(args, wake.at, rank),
    lightOfWake(args),
  ]);
  const acts = openActLines(work, rank);
  const read: WakingRead = { home, acts: acts?.lines ?? null, scan: acts?.scan ?? null, holders, stream: wake, seat, course, bench, light };
  const call = wakingCardCall(pet, rank, stream === pet ? null : stream, read);
  if (call === null) return { absent: "the pet or stream name reads malformed" };
  try {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: call, form: "text", maxBytes: FOLD_RENDER_BYTES } });
    if (!answer.ok) return { absent: `the render door refused: ${oneLine(answer.message)}` };
    if (answer.output["truncated"] === true) return { absent: `the card ran past the render's ${FOLD_RENDER_BYTES}-byte ceiling` };
    if (typeof answer.output["text"] !== "string") return { absent: "the render door answered no text" };
    const text = answer.output["text"].replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
    return text === "" ? { absent: "the template rendered nothing in this wiki" } : { text, weave: rank };
  } catch (e) {
    return { absent: `the render call failed: ${oneLine(e instanceof Error ? e.message : String(e))}` };
  }
}

/**
 * THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs): one filter read of Vulcan's raise record in the forge
 * wiki, answering only where it breathes owed on the operator's light; the card shows that one line to every face. Null where none
 * stands owed or the door refuses: the wake never stops for it.
 */
export const LIGHT_FILTER = `[title[${VULCAN_RAISE}]field:breath[${RAISE_OWED_BREATH}]field:owes[${OWES_OPERATOR_LIGHT}]]`;
export async function lightOfWake(args: ParsedArgs): Promise<string | null> {
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: BENCH_RECIPE, filter: LIGHT_FILTER, fields: ["title", "breath", "owes", "hand", "why", "caused-by"] } });
    if (!listed.ok) return null;
    return lightCardOf(tiddlersOf(listed.output)[0]?.fields ?? null);
  } catch {
    return null;
  }
}

/** Talos's crest msgs, in the forge wiki: a bench head rides the one whose `caused-by` names it (talos-pass.ts `CREST`). */
const CREST_ROOT = "lar:///ha.ka.ba/shrine/sprite/talos/crest-";
const BENCH_READ_FIELDS = ["title", "seat", "forge", "repo", "branch", "head", "state", "why", "by", "build", "tests", "touches", "tier"] as const;
const CREST_READ_FIELDS = ["title", "breath", "caused-by", "forge", "repo"] as const;
/**
 * THE BENCH RESTS ON ITS BEARING (mantle.holds.intent): the reads that show a woken stream's `#/bench` slots, which rest in the
 * forge wiki (config-defaults.ts `benchTitleOf`): the slots under the stream child, whatever realm its address names, and the
 * crests a slot's head rides. Null where the address names no stream child (the shrine, a slot, a bare pet). Pure.
 */
export function benchReadsOf(at: string): { readonly recipe: string; readonly slots: string; readonly crests: (s: { branch?: string; head?: string }) => string } | null {
  const stream = placelessTitle(String(at));
  const rest = stream.startsWith(SPIRIT_ROOT) ? stream.slice(SPIRIT_ROOT.length) : "";
  if (!/^[a-z0-9][a-z0-9-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(rest)) return null;
  return {
    recipe: BENCH_RECIPE,
    slots: `[prefix[${stream}${BENCH_SLOT}/]]`,
    crests: (s) => `[prefix[${CREST_ROOT}]search:caused-by:literal[${s.branch ?? ""}@${s.head ?? ""}]]`,
  };
}
/**
 * The woken stream's bench lines, folded to the card's band (@lararium/mesh `benchCardOf`): one filter read of its slots across
 * the realm, and at arc and theme one read per slot of the crest its head rides. Null where none stands or the door refuses: the
 * card then names the read that shows one, and the wake never stops for it.
 */
export async function benchOfWake(args: ParsedArgs, at: string, rank: UnfoldRank): Promise<string | null> {
  const reads = benchReadsOf(at);
  if (reads === null) return null;
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: reads.recipe, filter: reads.slots, fields: [...BENCH_READ_FIELDS] } });
    if (!listed.ok) return null;
    const slots = tiddlersOf(listed.output).map((t) => t.fields);
    if (slots.length === 0) return null;
    const crests: Record<string, string>[] = [];
    if (rank === "arc" || rank === "theme") {
      for (const s of slots) {
        const rode = await tryDoor(args, { verb: "wiki-filter", args: { recipe: reads.recipe, filter: reads.crests(s), fields: [...CREST_READ_FIELDS] } });
        if (rode.ok) crests.push(...tiddlersOf(rode.output).map((t) => t.fields));
      }
    }
    return benchCardOf(slots, rank, crests);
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

const actsFromText = (text: string | null): WorkAct[] | null => text === null ? null : actsOf(text);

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

/** The msgs a wake read owed: the reader, how many stand owed, and the line; null where none answers. */
interface OwedRead { readonly reader: string; readonly owed: number; readonly line: string }
/**
 * OM READS WHAT ITS STREAM OWES, OFF THE SHRINE (lar:///ha.ka.ba/lares/api/pono/weave#/hearing): one filter read of
 * `[lares.owed[<reader>]]`, the msgs the shrine holds for the waking stream that no entry it wrote answers, compact at the wake's
 * rank (`wake-reads`). A wiki whose skin holds no owed operator, or a refusal, leaves the line out: the wake never stops for it.
 */
export async function owedOfWake(args: ParsedArgs, reader: string, rank: UnfoldRank): Promise<OwedRead | null> {
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: owedFilter(reader), fields: ["title", "note", "msg-from", "caused-by"] } });
    if (!listed.ok) return null;
    const msgs = tiddlersOf(listed.output);
    const line = owedLine(reader, msgs, rank);
    return line === null ? null : { reader, owed: msgs.length, line };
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
export async function workOfWake(args: ParsedArgs, pet: string, rank: UnfoldRank, streams?: Promise<string | null>): Promise<WorkRead | null> {
  const uri = streamsOf(pet);
  const text = await (streams ?? streamsTextOf(args, pet));
  if (text === null) return null;
  const acts = actsOf(text);
  const line = openActsLine(uri, acts, rank, streamsReadOf(pet));
  return line === null ? null : { uri, open: acts.filter((a) => a.open).length, line };
}

/** A wake around a folded carrier: the lead above the declaration, the carrier whole, the testimony, the weave and the doors past its release. */
export function foldedWake(pet: string, fold: Fold & { carrier: string }, parts: { lead: string | null; testimony: readonly string[]; attention: string | null; weave: string; home?: string | null }, cap: number | null): string {
  const homeArg = parts.home ? ` home=${parts.home}` : "";
  const doors = `True a slot: lares spirit ah ${pet}${homeArg} slot='#/<name>' file=<path> (or add=<line>) · fold a line to ash: lares spirit hum ${pet}${homeArg} · widen or narrow this read: lares spirit om ${pet} aperture=<${UNFOLD_RANKS.join("|")}>`;
  const narrowed = fold.rank === fold.asked ? [] : [`This wake folds to ${fold.rank} to ride whole under the wake cap; the wider read: lares spirit om ${pet} aperture=${fold.asked}`];
  const head = [parts.lead ?? "", fold.carrier, [...narrowed, ...parts.testimony].join("\n")].filter((part) => part !== "").join("\n\n");
  const tail = `\n\n${parts.weave}\n\n${doors}`;
  const left = cap === null ? Infinity : cap - head.length - tail.length - 1;
  const attention = parts.attention === null || left <= 0 ? "" : `\n${parts.attention.length <= left ? parts.attention : `${parts.attention.slice(0, Math.max(0, left - 40))}\n… the attention unfold cut at the wake cap`}`;
  return `${head}${attention}${tail}`;
}

