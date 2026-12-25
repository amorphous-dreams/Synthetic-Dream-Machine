/** DAM: imports wiki door reads, wake laws and spirit render helpers; holds no state. */
import { SPIRIT_RECIPE, redactedText, shq, tiddlersOf } from "@lararium/mesh/spirit-shrine";
import { SHRINE_KIND_FIELDS, streamWordsOf, streamsFilterOf, streamsViewText, type SpiritHold } from "@lararium/mesh/spirit-stack";
import { FOLD_OPERATOR, UNFOLD_RANKS, benchCardOf, lightCardOf, hearingCall, narrowerRank, unfoldCall, unfoldRank, wakingCardCall, type UnfoldRank, type WakingRead, type WakingSeat, type WakingStream } from "@lararium/mesh/spirit-unfold";
import { placelessTitle } from "@lararium/mesh/realm-prefix";
import { BENCH_RECIPE, BENCH_SLOT, OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, SPIRIT_ROOT, VULCAN_RAISE } from "@lararium/mesh/config-defaults";
import { DoorUsage, tryDoor, wordOf } from "../door-call.js";
import { actsOf, openActLines } from "../../wake-reads.js";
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
export interface Fold { readonly asked: UnfoldRank; readonly rank: UnfoldRank; readonly carrier: string | null; readonly unfolded?: "absent" | "truncated" | { readonly refused: string } }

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

/** A wake's card, or the one reason none rendered. */
export type WakeCard = { readonly text: string; readonly absent?: undefined } | { readonly absent: string; readonly text?: undefined };
/** What om read beside the card and hands it. */
export interface WakeAsk { readonly wake: WakingStream | null; readonly seat: WakingSeat; readonly holders?: string | null; readonly course?: readonly string[] | null; readonly home?: string | null }
const oneLine = (words: string): string => redactedText(words).replace(/\s+/g, " ").slice(0, 200);

/**
 * OM RENDERS THE WAKING CARD (lar:///ha.ka.ba/lares/templates/waking-card): one render composes the weave, the seat's identity,
 * the work's open acts, the comms, the landing, the floor, the grant and the close from the house's own records, each folded at
 * the wake's rank. Where no card renders, the answer names why (`absent`), and the wake
 * says it aloud. The seat names whose card renders: an arm's (a summoned stream)
 * or the familiar's (no summons), whose course reads the grounds its #/intent names.
 */
export async function cardOfWake(args: ParsedArgs, pet: string, rank: UnfoldRank, { wake, seat, holders = null, course = null, home = null }: WakeAsk): Promise<WakeCard> {
  // The work slot's acts ride in whole: om reads them off the shrine (one shape reader) and hands the template their lines.
  const [words, bench, light] = await Promise.all([streamsTextOf(args, pet), wake === null ? Promise.resolve(null) : benchOfWake(args, wake.at, rank), lightOfWake(args)]);
  const acts = openActLines(words === null ? null : actsOf(words), rank);
  const read: WakingRead = { home, acts: acts?.lines ?? null, scan: acts?.scan ?? null, holders, stream: wake, seat, course, bench, light };
  return shown(args, wakingCardCall(pet, rank, null, read));
}

/** WHAT A PET'S WIKI HEARS for a stream (lar:///ha.ka.ba/lares/templates/hearing): the sibling ahs and the msgs pending, shown by one render. */
export const hearingOf = (args: ParsedArgs, pet: string, own: string, landed?: string): Promise<WakeCard> => shown(args, hearingCall(pet, own, landed));

/**
 * SHOW ONE PAGE: a render lands nothing, so it visits any lit face. `home=` names the face whose wiki shows it; unnamed, the worn
 * face's own. A page that draws nothing answers why.
 */
async function shown(args: ParsedArgs, call: string | null): Promise<WakeCard> {
  if (call === null) return { absent: "the pet or stream name reads malformed" };
  const home = wordOf(args.options["home"]);
  try {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { ...(home === null ? { recipe: RECIPE } : { title: `${home}:lar:///` }), text: call, form: "text", maxBytes: FOLD_RENDER_BYTES } });
    if (!answer.ok) return { absent: `the render door refused: ${oneLine(answer.message)}` };
    if (answer.output["truncated"] === true) return { absent: `the page ran past the render's ${FOLD_RENDER_BYTES}-byte ceiling` };
    if (typeof answer.output["text"] !== "string") return { absent: "the render door answered no text" };
    const text = answer.output["text"].replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
    return text === "" ? { absent: "the template rendered nothing in this wiki" } : { text };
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

/** The stack's holders as card entries: each cap's name, who strings it and that it stands set; a value never rides. */
export const holderEntries = (stack: readonly SpiritHold[]): string | null =>
  stack.length === 0 ? null : stack.map((h) => `* ${h.cap.replace(/^lar:\/\/\/(?:spirit\.)?/, "")} (${h.held}) set`).join("\n");
