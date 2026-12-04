/**
 * kahu-canon-reach — the ONE house-canon set and the ONE predicate that decides whether a hand may write it, and the helpers every
 * write door calls before it writes.
 *
 * The ruling (`lar:///ha.ka.ba/lares/docs/stable-founding-road` #/rulings, one owner per registry): only each
 * Nexus's Kahu cabal writes the `lares` and `lararium` bags live, and the house canon widens that to every disk-sourced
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
import { bagUri } from "./lar-uris.js";
import { VerbRefusal } from "./verb-refusal.js";
import { namesTw5Docs } from "./tw5-docs-name.js";
import { kahuCabalCanonAccess, type KahuCabalAccess } from "./kahu-cabal-admission.js";
import type { KahuQuorumSeats } from "./kapae-antigen.js";
import type { Hand } from "./session-contract.js";

/** The refusal reason a door raises for a hand outside the Kahu cabal. */
export const KAHU_REACH_REASON = "kahu-reach" as const;

/**
 * The refusal reason a door raises for the AI seat on a house canon bag (reach-mu T4-2). Every seat call acts as the daemon
 * mount, and the mount holds the Kahu chair, so the Kahu predicate alone would let a seat-asked write land in canon; the
 * seat's own road runs through a wiki's working layer and an offer the steward promotes.
 */
export const SEAT_CANON_REACH_REASON = "seat-canon-reach" as const;

/**
 * THE HOUSE CANON — ONE SET, DERIVED. Every holding whose canon source stands on disk (the checkout's `bags/<slug>`, read
 * by the vessel at boot) rests in the Kahu realm at CONTRACT, and the Kahu steward alone writes it live. A holding whose own
 * `meta.mem` declares `cap-tier = "public"` also publishes to every DreamNet user as a floor snapshot by CID
 * (`floorCarriesTier`); one declared tighter (a referee's `contract` bag) stays house canon and keys no snapshot. Two names stand apart from the derivation: the system canon (`lares`,
 * `lararium`) belongs to the set on every vessel, a checkout or none, and the Nexus's public board (`crossroads`, a floor
 * row every face reads) never joins it.
 */
export const SYSTEM_CANON_SLUGS: readonly string[] = ["lares", "lararium"];
/** The holdings a checkout carries that stay the Nexus's public board, never house canon. */
export const PUBLIC_BOARD_SLUGS: readonly string[] = ["crossroads"];

/** The house canon's slugs over a vessel's disk-sourced holdings: the system canon, plus every sourced slug but the board. */
export function houseCanonSlugs(sourcedSlugs: Iterable<string> = []): string[] {
  const out = new Set(SYSTEM_CANON_SLUGS);
  for (const slug of sourcedSlugs) if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && !PUBLIC_BOARD_SLUGS.includes(slug) && !namesTw5Docs(slug)) out.add(slug);
  return [...out].sort();
}

/** The house canon's bag URIs over a vessel's disk-sourced holdings. */
export function houseCanonBags(sourcedSlugs: Iterable<string> = []): string[] {
  return houseCanonSlugs(sourcedSlugs).map((slug) => bagUri(slug));
}

const BAG_PREFIX = bagUri("");

/**
 * THE SEATED SET. A vessel seats its house canon ONCE at boot, off its own disk-sourced holdings (`seatHouseCanon`); every
 * door that asks `isHouseCanonBag` reads the seat. A process that seats nothing (a browser vessel, which reads no checkout;
 * a unit test) holds the system canon alone, so the seat only ever WIDENS the set past `lares` and `lararium`.
 */
let SEATED: ReadonlySet<string> = new Set(houseCanonSlugs());

/**
 * THE HOUSEHOLD READING (operator ruling 2026-11-28, fork 1): a vessel whose canon source stands in a checkout keeps a household's
 * canon, which follows that checkout; a vessel seated off no checkout keeps a shared tier. The seat records which it reads.
 */
let HOUSEHOLD = false;

/** The household checkout's canon source dir (its `bags/`), which the seat reads its holdings off; null for a shared tier. */
let HOUSEHOLD_SOURCE: string | null = null;

/**
 * Seat this process's house canon off its disk-sourced holdings, whether those holdings come from a household's checkout, and
 * that checkout's canon source dir. Idempotent; returns the seated bag URIs.
 */
export function seatHouseCanon(sourcedSlugs: Iterable<string>, opts: { readonly household?: boolean; readonly source?: string | null } = {}): string[] {
  SEATED = new Set(houseCanonSlugs(sourcedSlugs));
  HOUSEHOLD = opts.household === true;
  HOUSEHOLD_SOURCE = HOUSEHOLD && typeof opts.source === "string" && opts.source.length > 0 ? opts.source : null;
  return houseCanonBagsSeated();
}

/** Whether the seated house canon follows a household's checkout (`seatHouseCanon`'s `household`). */
export function houseCanonIsHousehold(): boolean { return HOUSEHOLD; }

/**
 * The canon source dir a household's seat names (`seatHouseCanon`'s `source`): the vessel grants each holding's disk wave from
 * `<source>/<slug>` into that holding's canon bag. Null where the seat follows no checkout or named no source.
 */
export function houseCanonSource(): string | null { return HOUSEHOLD_SOURCE; }

/** The seated house canon's slugs (sorted). */
export function houseCanonSlugsSeated(): string[] { return [...SEATED].sort(); }

/** The seated house canon's bag URIs (sorted by slug). */
export function houseCanonBagsSeated(): string[] { return houseCanonSlugsSeated().map((slug) => bagUri(slug)); }

/** Whether `bag` names a house canon bag, by its URI or its bare slug, against the seated set. */
export function isHouseCanonBag(bag: string): boolean {
  const slug = bag.startsWith(BAG_PREFIX) ? bag.slice(BAG_PREFIX.length) : bag;
  return SEATED.has(slug);
}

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

/** A vessel's source of those facts, read at ACCESS and never at boot. Null where the vessel stands in no cabal. */
export type KahuReachSource = () => Promise<KahuReachFacts | null> | KahuReachFacts | null;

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
export async function kahuReachAccess(source: KahuReachSource | undefined): Promise<KahuCabalAccess> {
  if (source === undefined) return STRANGER;
  const facts = await source();
  if (facts === null) return STRANGER;
  return kahuCabalCanonAccess(facts);
}

/** Whether the hand holds the Kahu cabal's reach into house canon. */
export async function holdsKahuReach(source: KahuReachSource | undefined): Promise<boolean> {
  return (await kahuReachAccess(source)).held;
}

/**
 * The seat's half of the gate, for a door that clears house canon elsewhere (the routed verb's gate): throws a `VerbRefusal`
 * (reason `seat-canon-reach`) where the asker reads `seat`, `bag` stands in house canon and the act publishes or shapes canon.
 * A seat wearing a household face edits canon (INGEST, a base settle, a lay, a put, a delete, a draft), so such an act returns;
 * the floor or CAS cut, the CID signing, the DreamNet relay, an offer's promotion and a new or removed bag stay the Kahu's.
 * A vessel with no household reading (a shared tier) keeps every seat act on canon refused.
 */
export function refuseSeatPublish(bag: string, act: string, asker: Hand | undefined, household: boolean = HOUSEHOLD): void {
  if (asker !== "seat" || !isHouseCanonBag(bag)) return;
  if (household && editsCanon(act)) return;
  const cure = act === "offer promote"
    ? "the AI seat offers and never promotes; the promotion rides the operator's own hand: `lares meme offer promote <cid>` from the operator's own terminal."
    : household
      ? `${act} publishes or shapes canon, which stays the Kahu face's; a seat edits the existing bag and the Kahu cuts what publishes.`
      : "write the wiki's working layer instead (`recipe=<slug>`, a copy-up), then offer the record toward the canon bag (`act(address='lar:///realm.offer.signs', args={...})` on the seat), and the steward promotes it.";
  throw new VerbRefusal(SEAT_CANON_REACH_REASON,
    `${SEAT_CANON_REACH_REASON}: ${act} into ${bag} refused — the AI seat never publishes house canon, whatever face it acts as; ${cure}`);
}

/**
 * Every write door's one call. Returns at once for a bag outside house canon; for a house canon bag it throws a
 * `VerbRefusal` (reason `seat-canon-reach`) for an AI seat asker's publish or shape act (or any act on a shared tier), before any Kahu read, and otherwise (reason `kahu-reach`)
 * unless the hand holds the cabal's reach. `act` names the door in the refusal; `asker` names the asker's hand as the
 * vessel's door read it (`VerbContext.asker`), absent where no door read one (the tab's record port, the steward's promote).
 */
export async function requireKahuReach(bag: string, source: KahuReachSource | undefined, act: string, asker?: Hand): Promise<void> {
  if (!isHouseCanonBag(bag)) return;
  const facts = source === undefined ? null : await source();
  // A seat wearing a household face edits existing canon; publishing and shaping stay the Kahu face's.
  const household = HOUSEHOLD || facts?.household === true;
  refuseSeatPublish(bag, act, asker, household);
  if (asker === "seat" && household) return;
  // EDIT PARTS FROM PUBLISH (operator ruling 2026-12-03): a household face edits an existing canon bag; shape stays the Kahu's. A
  // household's checkout wave (ruling 2026-11-28, fork 1) lands through this cap from whichever face the one operator wears.
  if (facts?.household === true && editsCanon(act)) return;
  const access = facts === null ? STRANGER : kahuCabalCanonAccess(facts);
  if (access.held) return;
  const shape = facts?.household === true
    ? `${act} shapes canon, which stays the Kahu's (a household face edits an existing bag; a new or removed bag takes the steward), so `
    : "";
  throw new VerbRefusal(KAHU_REACH_REASON,
    `${KAHU_REACH_REASON}: ${act} into ${bag} refused — house canon takes a hand in the Kahu cabal (${access.reason}); ${shape}` +
    "the steward's face holds that chair, so wear the steward's face: `lares vault unlock face=<n>`, the face the Kahu cabal admitted; " +
    "a copy OUT of canon stays open, and an edit copies up into the wiki's own working layer.");
}
