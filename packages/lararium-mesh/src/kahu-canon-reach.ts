/**
 * kahu-canon-reach — the ONE house-canon set and the ONE predicate that decides whether a hand may write it, and the helpers every
 * write door calls before it writes.
 *
 * The ruling (`lar:///ha.ka.ba/lares/docs/stable-founding-road` #/rulings, one owner per registry): only each
 * Nexus's Kahu cabal writes the `lararium` bag live, and the house canon widens that to every disk-sourced
 * holding (`houseCanonSlugs`). A hand reaches house canon when
 * `kahuCabalCanonAccess` holds for the group that holds the Kahu realm: a counted seat-quorum admission AND a
 * sentinel membership, read apart. This module is that predicate's production caller. Every door that can land
 * a byte in a house canon bag (the shared residency reactor with every verb it carries, `lares put` and `lares delete` on a bag,
 * draft placement, a realm steward's write) calls `requireKahuReach` with the bag it resolved and the source its
 * vessel handed it. A READ and a copy OUT of canon call nothing: canon stays cheap to read and to shadow.
 *
 * FAIL CLOSED. A door handed no source refuses a house canon bag, and a source that finds no cabal refuses it: a
 * missing source reads as a stranger, never as a pass.
 *
 * THE GROUP SEAM. `kahuRealmGroup` is the one accessor that names the PersonaGroup holding a Nexus's Kahu realm.
 * It reads persona zero's group; the Kahu face's own group (road `P21`) swaps in at this function alone, with no data
 * move, since the realm's storage never keys on the group (`lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane`
 * #/the-seam-owed-to-wave-c).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/kahu#/cabal-admission
 */
import { VerbRefusal } from "./verb-refusal.js";
import { LARARIUM_DOC_URI } from "./lar-uris.js";
import { houseCanonIsHousehold, isHouseCanonBag } from "./house-canon.js";
import { kahuCabalCanonAccess, type KahuCabalAccess } from "./kahu-cabal-admission.js";
import type { KahuQuorumSeats } from "./kapae-antigen.js";
import type { Hand } from "./session-contract.js";

export * from "./house-canon.js";

/** The refusal reason a door raises for a hand outside the Kahu cabal. */
export const KAHU_REACH_REASON = "kahu-reach" as const;

/** The refusal reason a door raises for an edit aimed into the canon bag itself. */
export const CANON_RESTS_IN_GIT = "canon-rests-in-git" as const;

/**
 * The refusal reason a door raises for the AI seat on a house canon bag (reach-mu T4-2). Every seat call acts as the daemon
 * mount, and the mount holds the Kahu chair, so the Kahu predicate alone would let a seat-asked write land in canon; the
 * seat's own road runs through a wiki's working layer and an offer the steward promotes.
 */
export const SEAT_CANON_REACH_REASON = "seat-canon-reach" as const;

/**
 * THE ONE ACCESSOR for the group that holds a Nexus's Kahu realm. A PersonaGroup id spells `0x` + 64 hex; the
 * cabal's acts key on the bare 64 hex. Persona zero's group holds the realm; the Kahu face's own group (road `P21`)
 * swaps in HERE, and no storage key moves.
 */
export function kahuRealmGroup(personaGroupId: string): string {
  const bare = personaGroupId.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(bare)) throw new Error(`kahu-realm-group: "${personaGroupId.slice(0, 18)}…" reads as no PersonaGroup id`);
  return bare;
}

/** The facts the predicate reads for one hand: its group, the Nexus and charter roster, the board's acts, the sentinel read. */
export interface KahuReachFacts {
  readonly group:          string;
  readonly nexus:          string;
  readonly roster:         KahuQuorumSeats;
  readonly acts:           Iterable<unknown>;
  readonly sentinelMember: boolean;
  /**
   * THE HOUSEHOLD EDIT CAP (operator ruling 2026-12-03, work/edit-not-publish): the hand wears a face this vessel lit from its own
   * hearth, so it stands in the household realm (the local operator's one human and many faces) by founding. That realm edits
   * every house canon bag; the Kahu cabal alone shapes canon (`editsCanon`) and cuts what publishes. A realm shared with another
   * human never sets this mark: only the vessel that holds a face's custody names it household.
   */
  readonly household?:     boolean;
}

/** Who asks at a door: the hand as the vessel read it, and the face the ask presents as. A door hands its whole verb context. */
export interface KahuAsker { readonly asker?: Hand; readonly presenter?: string }

/**
 * A vessel's source of those facts for the face that asks, read at ACCESS and never at boot. Each face holds or lacks the chair by its
 * own group and its own hive. Null where the vessel stands in no cabal, and where the ask names no face this vessel lit.
 */
export type KahuReachSource = (presenter: string | undefined) => Promise<KahuReachFacts | null> | KahuReachFacts | null;

/** The charter and board half of the facts: the Nexus, its seated roster and the admission acts its board carries. */
export interface KahuCabalBoard {
  readonly nexus:  string;
  readonly roster: KahuQuorumSeats;
  readonly acts:   Iterable<unknown>;
}

/** A shore's reader of the cabal board (node: the seal home's charter and the carriage board). Null where no charter stands. */
export type KahuCabalBoardReader = () => Promise<KahuCabalBoard | null> | KahuCabalBoard | null;

/**
 * THE KAHU'S SHAPE ACTS: a new bag (`CREATE`) and a removed one (`DROP`). Every other act on an existing house canon bag edits
 * it (an INGEST, a lay, a put, a promotion, a draft), and the household realm holds edit; the floor cut, which publishes, keeps
 * the Kahu at its own door.
 */
export const KAHU_SHAPE_ACTS: readonly string[] = ["CREATE", "DROP"];

/** Publication does not edit canon: it cuts/signs the CID that leaves the household for the DreamNet. */
export const KAHU_PUBLISH_ACTS: readonly string[] = ["PUBLISH", "FLOOR CUT", "CAS CUT", "CID SIGN", "DREAMNET RELAY", "OFFER PROMOTE"];

/** Whether `act` edits an existing house canon bag (the household's cap) rather than shaping canon (the Kahu's). */
export function editsCanon(act: string): boolean {
  const normalized = act.trim().toUpperCase();
  return !KAHU_SHAPE_ACTS.includes(normalized) && !KAHU_PUBLISH_ACTS.includes(normalized);
}

const STRANGER: KahuCabalAccess = { held: false, standing: "absent", reason: "absent" };

/** The hand's access to house canon: `kahuCabalCanonAccess` over the source's facts, or a stranger's refusal. */
export async function kahuReachAccess(source: KahuReachSource | undefined, presenter: string | undefined): Promise<KahuCabalAccess> {
  if (source === undefined) return STRANGER;
  const facts = await source(presenter);
  if (facts === null) return STRANGER;
  return kahuCabalCanonAccess(facts);
}

/** Whether the hand holds the Kahu cabal's reach into house canon. */
export async function holdsKahuReach(source: KahuReachSource | undefined, presenter: string | undefined): Promise<boolean> {
  return (await kahuReachAccess(source, presenter)).held;
}

/**
 * The seat's half of the gate, for a door that clears house canon elsewhere (the routed verb's gate): throws a `VerbRefusal`
 * (reason `seat-canon-reach`) where the asker reads `seat`, `bag` stands in house canon and the act publishes or shapes canon.
 * A seat wearing a household face edits canon (INGEST, a base settle, a lay, a put, a delete, a draft), so such an act returns;
 * the floor or CAS cut, the CID signing, the DreamNet relay and a new or removed bag stay the Kahu's.
 * A vessel with no household reading (a shared tier) keeps every seat act on canon refused.
 */
export function refuseSeatPublish(bag: string, act: string, asker: Hand | undefined, household: boolean = houseCanonIsHousehold()): void {
  if (asker !== "seat" || !isHouseCanonBag(bag)) return;
  if (household && editsCanon(act)) return;
  const cure = household
    ? `${act} publishes or shapes canon, which stays the Kahu face's; a seat edits the existing bag and the Kahu cuts what publishes.`
    : "write the wiki's working layer instead (`recipe=<slug>`, a copy-up), then offer the record toward the canon bag (`act(address='lar:///realm.offer.signs', args={...})` on the seat), and the steward carries it into the checkout.";
  throw new VerbRefusal(SEAT_CANON_REACH_REASON,
    `${SEAT_CANON_REACH_REASON}: ${act} into ${bag} refused — the AI seat never publishes house canon, whatever face it acts as; ${cure}`);
}

/**
 * CANON RESTS IN GIT, AND AN EDIT RESTS IN THE HERM (lar:///ha.ka.ba/memory/rulings/canon-edits-rest-in-the-herm). The house's canon
 * bag serves by content address off the checkout's cut, so no act edits it in place: whoever asks, the edit rests in the herm's
 * working layer, where every face reads it, until residency moves it into the bag and the next cut carries it.
 */
export function refuseCanonEdit(bag: string, act: string): void {
  if (bag !== LARARIUM_DOC_URI || !editsCanon(act)) return;
  throw new VerbRefusal(CANON_RESTS_IN_GIT,
    `${CANON_RESTS_IN_GIT}: ${act} into ${bag} refused — canon serves from git and takes no edit in place; put the page in the herm ` +
    "(`lar://herm/<address>`), where every face reads it at once, and offer it from there: `lares meme offer <uri> bag=lararium`; nothing moved.");
}

/**
 * Every write door's one call. Returns at once for a bag outside house canon; for a house canon bag it throws a
 * `VerbRefusal` (reason `seat-canon-reach`) for an AI seat asker's publish or shape act (or any act on a shared tier), before any Kahu read, and otherwise (reason `kahu-reach`)
 * unless the hand holds the cabal's reach. `act` names the door in the refusal; `who` carries the face that asks, whose chair answers, and the asker's hand as the
 * vessel's door read it (`VerbContext.asker`), absent where no door read one (the tab's record port, the steward's promote).
 */
export async function requireKahuReach(bag: string, source: KahuReachSource | undefined, act: string, who: KahuAsker): Promise<void> {
  if (!isHouseCanonBag(bag)) return;
  const facts = source === undefined ? null : await source(who.presenter);
  // A seat wearing a household face edits existing canon; publishing and shaping stay the Kahu face's.
  const household = houseCanonIsHousehold() || facts?.household === true;
  refuseSeatPublish(bag, act, who.asker, household);
  if (who.asker === "seat" && household) return refuseCanonEdit(bag, act);
  // EDIT PARTS FROM PUBLISH (operator ruling 2026-12-03): a household face edits an existing canon bag; shape stays the Kahu's. A
  // household's checkout wave (ruling 2026-11-28, fork 1) lands through this cap from whichever face the one operator wears.
  if (facts?.household === true && editsCanon(act)) return refuseCanonEdit(bag, act);
  const access = facts === null ? STRANGER : kahuCabalCanonAccess(facts);
  if (access.held) return refuseCanonEdit(bag, act);
  const shape = facts?.household === true
    ? `${act} shapes canon, which stays the Kahu's (a household face edits an existing bag; a new or removed bag takes the steward), so `
    : "";
  throw new VerbRefusal(KAHU_REACH_REASON,
    `${KAHU_REACH_REASON}: ${act} into ${bag} refused — house canon takes a hand in the Kahu cabal (${access.reason}); ${shape}` +
    "the steward's face holds that chair, so wear the steward's face: `lares wear <n>`, the face the Kahu cabal admitted; " +
    "a copy OUT of canon stays open, and an edit copies up into the wiki's own working layer.");
}
