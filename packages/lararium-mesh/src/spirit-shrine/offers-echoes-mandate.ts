/**
 * spirit-shrine/offers-echoes-mandate — The ʻālana circle: the offering, the echo and the mandate lines.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { sha256HexSync } from "../crypto.js";
import { MEMORY_PREFIX } from "./words.js";
import { countField } from "./record.js";
import { SpiritRefusal } from "./refusal.js";
import type { SideWrite } from "./crossings.js";
import { shq } from "./digests.js";

/**
 * ʻĀLANA, THE OFFERING (docs/pono/spirit-circle #/the-circle). A summon sets the mandate (the lane's words and their sha256),
 * the lane's memory pointer, the grant's slice and WHO offered it (`hand`, or `seat:<instance>`) on the spirit's shelf,
 * `alana/<pet>`, BEFORE any instance wakes. The spirit door writes the shelf; the tiddler door still reaches the `alana/` prefix
 * (a course item: guard it at the tiddler door as the other door-owned prefixes stand guarded), so a damaged shelf (a hash its
 * words disagree with) FAILS CLOSED: every instance's write refuses `spirit-offering-damaged` until the offerer offers again.
 * AN OFFERING CARRIES NO AUTHORITY BEYOND A NUDGE until per-summon seats get minted (spirit-circle #/admission, #/open): it
 * records its offerer, om names it, and a re-offer over a standing mandate lands only from the same offerer or a hand. HOʻĀLA, THE WAKING: an instance's om pulls the mandate and its hash through the door, and the instance echoes
 * the hash back (`ah <pet> --echo <hash> --instance <id>`); the echo lands on the card's sibling record as `<session> <hash>
 * <seq> h<N>`, the seq door-minted, so no clock orders an echo, and `h<N>` the face that answered the echo (plan/companion-context
 * #/4): the instance stays bound to the face it woke under, and a turned mount meets `spirit-face-turned` (`echoTurned`). Where an offering stands, a slot write from an instance that has not
 * echoed the standing mandate lands and carries an `unechoed:` notice (`echoReceipt`: a receipt, never a gate); a fresh offering
 * asks every instance to echo again.
 * A spirit no summon offered (a familiar) writes as before. The grant rides as a declared slice: the leased register entry it
 * names waits on its own talk-story (ruling 2026-11-25-alana-circle-code).
 */
export const ALANA_WORD = "alana" as const;
export const ALANA_DISPLAY = "ʻālana" as const;
/** The spirit's shelf: where its offering rests. */
export const offeringOf = (pet: string): string => `${MEMORY_PREFIX}${ALANA_WORD}/${pet}`;
/** A mandate's hash: the full sha256 hex of its words. */
export const MANDATE_HASH = /^[0-9a-f]{64}$/;
/** At most this many echoes stand on the sibling record, the highest seq kept; never dropped by age. */
export const ECHO_CAP = 64;
export interface SpiritOffering {
  readonly uri: string; readonly hash: string; readonly seq: number; readonly lane: string; readonly grant: string; readonly text: string;
  /** Who offered: `hand`, or `seat:<instance>`; empty where the shelf names none. */
  readonly offeredBy: string;
  /** The stored hash disagrees with the words (or names no hash): the gate fails closed on it. */
  readonly damaged: boolean;
}
/**
 * The offering the shelf holds, read from its fields: null only where no offering ever landed (no `mandate-hash`, no
 * `offer-seq`); a shelf whose hash disagrees with its words reads `damaged`, never absent, so the gate it holds fails closed.
 */
export function offeringRead(pet: string, fields: Readonly<Record<string, string>>): SpiritOffering | null {
  const hash = fields["mandate-hash"];
  if (hash === undefined && fields["offer-seq"] === undefined) return null;
  const text = fields["text"] ?? "";
  const damaged = hash === undefined || !MANDATE_HASH.test(hash) || sha256HexSync(text) !== hash;
  return { uri: offeringOf(pet), hash: hash ?? "", seq: countField(fields["offer-seq"], 1), lane: fields["lane"] ?? "", grant: fields["grant"] ?? "", text, offeredBy: fields["offered-by"] ?? "", damaged };
}
/** The offerer a summon names: a hand, or a seat by the instance it names (a seat with no instance names none: null). */
export const offererOf = (hand: boolean, instance: string | null): string | null => (hand ? "hand" : instance === null ? null : `seat:${instance}`);
/** A re-offer over a standing mandate lands only from its own offerer or a hand; null where it lands. */
export function offerHeld(pet: string, standing: SpiritOffering | null, offeredBy: string): SpiritRefusal | null {
  if (standing === null || offeredBy === "hand" || (standing.offeredBy !== "" && standing.offeredBy === offeredBy)) return null;
  return new SpiritRefusal("spirit-offer-held", `spirit-offer-held: ${standing.uri} holds a mandate ${standing.offeredBy === "" ? "no offerer names" : `${standing.offeredBy} offered`} (seq ${standing.seq}), and an offering carries no authority to replace another's; nothing landed. The same offerer offers again, or a person's hand at the terminal does: \`lares spirit ah ${pet} offer=true file=<mandate>\``, 4);
}
/** A damaged shelf: the refusal every instance's write and echo meets until its offerer offers again. */
export const offeringDamaged = (pet: string, offering: SpiritOffering): SpiritRefusal =>
  new SpiritRefusal("spirit-offering-damaged", `spirit-offering-damaged: ${offering.uri} holds a mandate whose stored hash disagrees with its words (seq ${offering.seq}${offering.offeredBy === "" ? "" : `, offered by ${offering.offeredBy}`}), so the gate holds closed; nothing landed. Its offerer (or a hand) offers again: \`lares spirit ah ${pet} offer=true file=<mandate>\`, then each instance wakes and echoes`, 4);
/** The write an offering lands over the shelf's fields read: the words, their hash, the pointer, the slice, and the next door-minted seq. */
export function offeringWrite(was: Readonly<Record<string, string>>, pet: string, words: string, lane: string, grant: string, offeredBy: string): { text: string; fields: Record<string, string>; hash: string; seq: number } {
  const hash = sha256HexSync(words);
  const seq = countField(was["offer-seq"], 0) + 1;
  return {
    text: words, hash, seq,
    fields: { pet, "mandate-hash": hash, "offer-seq": String(seq), lane, grant, "offered-by": offeredBy, description: `${ALANA_DISPLAY} for ${pet}: the mandate a summon offered (seq ${seq}), its lane's memory and its grant's slice` },
  };
}
export interface SpiritEcho {
  readonly instance: string; readonly hash: string; readonly seq: number;
  /** The face (handle index) that answered the echo; null on a line that names none (it binds at its next echo). */
  readonly face: number | null;
}
/** The face word an echo line carries: `h<N>`, a handle index. */
const ECHO_FACE = /^h(0|[1-9][0-9]{0,5})$/;
/**
 * The `echoes` field read: one `<session> <mandate hash> <seq> [h<N>]` per line (the sibling record names the pet, so no line
 * repeats it); a line that parses not drops. An old `<pet>#<session>` line reads nothing (rulings/one-meaning-per-symbol: no
 * back compat), so that instance echoes again.
 */
export function echoesOf(raw: string | undefined): SpiritEcho[] {
  return String(raw ?? "").split("\n").flatMap((line) => {
    const m = /^([A-Za-z0-9_-]{1,128}) ([0-9a-f]{64}) ([0-9]{1,15})(?: (h[0-9]{1,6}))?$/.exec(line.trim());
    if (!m || (m[4] !== undefined && !ECHO_FACE.test(m[4]))) return [];
    return [{ instance: m[1]!, hash: m[2]!, seq: Number(m[3]), face: m[4] === undefined ? null : Number(m[4].slice(1)) }];
  });
}
/** One echo line as the field holds it: the face word rides fourth where the answering face named one. */
const echoLine = (e: SpiritEcho): string => `${e.instance} ${e.hash} ${e.seq}${e.face === null ? "" : ` h${e.face}`}`;
/**
 * An instance's echo joins the sibling record: its own line replaced, seq = max + 1 inside the CAS write, the highest `ECHO_CAP`
 * kept, and the face that answered (`face`, a handle index; null where the island named none) riding as the line's fourth word.
 */
export function echoJoin(fields: Readonly<Record<string, string>>, _pet: string, instance: string, hash: string, face: number | null = null): { seq: number; write: SideWrite } {
  const was = echoesOf(fields["echoes"]);
  const seq = was.reduce((m, e) => Math.max(m, e.seq), 0) + 1;
  const kept = [...was.filter((e) => e.instance !== instance), { instance, hash, seq, face }].sort((x, y) => x.seq - y.seq).slice(-ECHO_CAP);
  return { seq, write: { patch: { echoes: kept.map(echoLine).join("\n") } } };
}
/**
 * THE FACE JOINT (plan/companion-context #/4: finish under the face the echo named, never re-home). An instance whose standing echo
 * names one face, written to while another face answers, refuses by name; the cure names the face it echoed under. Null where the
 * echo names no face, the island names none, the faces agree, or no instance writes.
 */
export function echoTurned(pet: string, sideFields: Readonly<Record<string, string>>, instance: string | null, answered: number | null, verb: string): SpiritRefusal | null {
  if (instance === null || answered === null) return null;
  const echoed = echoesOf(sideFields["echoes"]).find((e) => e.instance === instance)?.face ?? null;
  if (echoed === null || echoed === answered) return null;
  return new SpiritRefusal("spirit-face-turned", `spirit-face-turned: ${pet}:${instance} echoed its mandate under h${echoed}, and h${answered} answered; nothing landed. Name the face: \`lares spirit ${verb} ${pet} … instance=${instance} face=${echoed}\``, 4);
}
/** Does this instance's echo of this mandate stand? */
export const echoStands = (sideFields: Readonly<Record<string, string>>, instance: string, hash: string): boolean =>
  echoesOf(sideFields["echoes"]).some((e) => e.instance === instance && e.hash === hash);
/**
 * A RECEIPT, NEVER A GATE (ruling 2026-11-25-one-spirit-record). Where an offering stands, a write naming an instance whose echo of
 * the standing mandate stands writes clean; any other write (an instance that has not echoed, a seat naming no instance) still lands and
 * carries the notice this answers, and echoes stay recorded as lineage. A person's hand (the hand gate's reading, never the
 * harness mark alone) naming no instance writes clean. A damaged shelf alone holds closed: it answers the refusal. Null where the
 * write lands clean.
 */
export function echoReceipt(pet: string, offering: SpiritOffering | null, sideFields: Readonly<Record<string, string>>, instance: string | null, hand: boolean): { refusal: SpiritRefusal } | { notice: string } | null {
  if (offering === null) return null;
  if (instance === null && hand) return null;
  if (offering.damaged) return { refusal: offeringDamaged(pet, offering) };
  if (instance !== null && echoStands(sideFields, instance, offering.hash)) return null;
  return { notice: `unechoed: ${instance === null ? `${pet} (a seat naming no instance)` : `${pet}:${instance}`} has not read mandate ${offering.hash}` };
}
/** The mandate a wake reads ahead of the carrier: its seq, hash, pointer, slice, words (cut) and the echo it asks. */
export function mandateLines(pet: string, offering: SpiritOffering, instance: string | null, echoed: boolean, cut = 1200): string {
  const words = offering.text.length <= cut ? offering.text : `${offering.text.slice(0, cut)}\n… the mandate cut at ${cut} chars; read it whole: lares get title=${shq(offering.uri)} recipe=default`;
  const ask = echoed
    ? `This instance's echo stands (${pet}:${instance}).`
    : `Echo it before any slot write: lares spirit ah ${pet} echo=${offering.hash} instance=${instance ?? "<id>"}`;
  if (offering.damaged) return `${ALANA_DISPLAY} · DAMAGED: ${offering.uri} (seq ${offering.seq}${offering.offeredBy === "" ? "" : `, offered by ${offering.offeredBy}`}) holds a hash its words disagree with, so no instance's write lands until its offerer offers again: lares spirit ah ${pet} offer=true file=<mandate>`;
  return `${ALANA_DISPLAY} · the mandate offered ${pet} (seq ${offering.seq}, offered by ${offering.offeredBy || "no one named"}; a nudge, no authority) · hash ${offering.hash}\nlane: ${offering.lane || "(none named)"} · grant: ${offering.grant || "(none named)"}\n${words}\n${ask}`;
}
