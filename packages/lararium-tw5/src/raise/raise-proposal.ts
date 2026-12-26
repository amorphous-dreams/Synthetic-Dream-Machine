/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-proposal
type: application/javascript
module-type: library
\*/
/**
 * raise-proposal: A LANDED HEAD THE HOUSE DOES NOT STAND ON ASKS ONE RAISE (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). Two facts
 * make the ask: the trunk's head and the revision the house stands on. The vulcan pass writes it where a wiki stands to hear them,
 * and the raise hand writes the same record where none does.
 */
import { OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, TrunkUnnamed, VULCAN_RAISE, forgeRepoTitle, forgeTrunk, seatOfFields, trunkFactTitle, type ForgeRepo } from "@lararium/mesh/config-defaults";
import { sameRevision } from "./raise-revision.ts";

export type Fields = Readonly<Record<string, string>>;
export interface RaiseWiki { get(title: string): Fields | undefined; put(fields: Fields): void }

/** Each seat's landed trunk as a hand read it (`<root><forge>/<repo>`, @lararium/mesh `trunkFactTitle`), and the revision and
 *  seat the house stands on (host facts a hand lays). */
export const TRUNK_FACTS = "$:/state/lares/vulcan/trunk/";
export const HOUSE_FACT = "$:/state/lares/vulcan/house";
/** The one raise proposal: a stream of Vulcan's shrine, so it rests on the forge's shore where the raise hand hears it. */
export const RAISE = VULCAN_RAISE;
/** Where the raise hand stands: outside the vessel it raises. */
export const RAISE_PLACE = "host-seat";
/** What the proposal asks the house: the hand answers it. */
export const RAISE_TO = "lar:///ha.ka.ba/lararium/house";
const RAISE_FROM = "lar:///ha.ka.ba/lararium/kilo/vulcan";

/**
 * The raise proposal the trunk and house facts ask, or null where they ask none: no trunk head read, no house revision read (an
 * unread house never licenses a raise, nor one naming no seat), or the house already stands on the head. `named` reads the
 * trunk where the fact names no branch (the pass hands it the house seat's entry in its wiki); with none handed, that read
 * refuses (`TrunkUnnamed`). Pure.
 */
export function raiseProposalOf(trunk: Fields | null | undefined, house: Fields | null | undefined, named?: () => string): Record<string, string> | null {
  const head = (trunk?.["head"] ?? "").trim(), revision = (house?.["revision"] ?? "").trim();
  const seat = seatOfFields(house ?? undefined);
  if (!/^[0-9a-f]{7,40}$/i.test(head) || revision === "" || seat === null) return null;
  if (sameRevision(head, revision)) return null;
  return {
    title: RAISE, "msg-to": RAISE_TO, "msg-from": RAISE_FROM, "caused-by": head,
    listenable: "trunk-landed", subscribable: "raise", place: RAISE_PLACE,
    breath: "ask", asked: head, branch: trunk?.["branch"] || (named ?? (() => { throw new TrunkUnnamed(seat); }))(), revision, forge: seat.forge, repo: seat.repo,
    why: `the trunk landed ${head.slice(0, 10)} and the house stands on ${revision.slice(0, 10)}`,
  };
}

export interface OpenRaise { readonly title: string; readonly head: string; readonly asked: string }
/** The raise the hand answers, or null: a proposal breathing `ask` at its place, naming its head. Pure. */
export function raiseAskOf(fields: Fields | null | undefined): OpenRaise | null {
  if (!fields || fields["title"] !== RAISE || fields["breath"] !== "ask" || fields["subscribable"] !== "raise" || fields["place"] !== RAISE_PLACE) return null;
  const head = (fields["caused-by"] ?? "").trim();
  return /^[0-9a-f]{7,40}$/i.test(head) ? { title: RAISE, head, asked: fields["asked"] ?? head } : null;
}

/**
 * THE RAISE ANSWERS ITS HEAD (vulcan.raise.answers-its-head): a proposal breathing `answered` whose answer reads `raised <rev>` at
 * another revision than its `caused-by` holds no answer for the head it asks (an answer for an older head landed over a newer
 * ask), so the pass and the hand ask that head again. A refusal, or `raised` at the head itself (prefix-safe), stands. Pure.
 */
export function raiseAnsweredOff(fields: Fields | null | undefined): boolean {
  if (!fields || fields["breath"] !== "answered") return false;
  const m = /^raised\s+(\S+)/.exec(fields["answer"] ?? "");
  return m !== null && !sameRevision(m[1], fields["caused-by"]);
}

/**
 * AN OWED LIGHT HOLDS EVERY LATER HEAD (vulcan.the-raise.names-the-light-it-needs): a raise that stopped at the pūlama's gate on the
 * operator's light breathes `owed` and names `owes: operator-light`; it holds every later trunk head unasked while the house still
 * stands on the revision it names, so no rite piles up per head behind the light. Once the house moves off that revision (the
 * operator's terminal struck the light and raised), it owes nothing more. Pure.
 */
export function raiseOwesLight(fields: Fields | null | undefined, revision: string | null | undefined): boolean {
  if (!fields || fields["breath"] !== RAISE_OWED_BREATH || fields["owes"] !== OWES_OPERATOR_LIGHT) return false;
  return sameRevision(fields["revision"], revision);
}

/** Whether `want` lands over the record standing now: no light holds it, and the record answers no raise for this head. Pure. */
export const raiseLands = (was: Fields | null | undefined, want: Fields, revision: string | null | undefined): boolean =>
  !raiseOwesLight(was, revision) && (!was || !sameRevision(was["caused-by"], want["caused-by"]) || raiseAnsweredOff(was));

/**
 * The trunk this wiki's entry names for one (forge, repo) (`$:/config/lares/forge/<forge>/repo/<repo>`, its `trunk` field); an
 * absent entry refuses (`TrunkUnnamed`). Pure over the wiki.
 */
export const trunkOf = (wiki: Pick<RaiseWiki, "get">, at: ForgeRepo): string => forgeTrunk(wiki.get(forgeRepoTitle(at)), at);

/** Write the one raise proposal where the facts ask one and none stands answered for that head. Answers whether it wrote. */
export function raisePass(wiki: RaiseWiki): Record<string, string> | null {
  // THE HOUSE'S SEAT picks the trunk fact: the house raises off the repo it builds from, never another seat's landing.
  const house = wiki.get(HOUSE_FACT);
  const seat = seatOfFields(house);
  if (seat === null) return null;
  const want = raiseProposalOf(wiki.get(trunkFactTitle(seat)), house, () => trunkOf(wiki, seat));
  if (want === null || !raiseLands(wiki.get(RAISE), want, house?.["revision"])) return null;
  wiki.put(want);
  return want;
}
