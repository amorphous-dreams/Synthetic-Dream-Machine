/**
 * kahu-reach-source — the daemon island's source of the Kahu predicate's facts, composed where the sentinel read
 * lives.
 *
 * The predicate (`kahuCabalCanonAccess`) reads two facts apart: the counted admission (authority: the shore's
 * charter roster and the Nexus board's acts) and the sentinel membership (capability: this island's Keyhive
 * provider). The shore hands the first through a `KahuCabalBoardReader`; this module reads the second at ACCESS,
 * never at boot, and names the group through the one accessor (`kahuRealmGroup`). A vessel with no board reader,
 * no face group or no sentinel pin stands as a stranger: it returns no source, and every door refuses a system bag.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/kahu#/cabal-admission
 */
import {
  editsCanon,
  isHouseCanonBag,
  kahuReachAccess,
  kahuRealmGroup,
  requireKahuReach,
  KAHU_REACH_REASON,
  type KahuCabalBoardReader,
  type KahuReachSource,
} from "@lararium/mesh/kahu-canon-reach";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import type { KeyhiveProvider } from "./keyhive-provider.js";

export function kahuReachSourceOf(input: {
  readonly board:             KahuCabalBoardReader | undefined;
  readonly personaGroupId:    string | undefined;
  readonly meshCabalDocIdHex: string | undefined;
  /** The provider that created the sentinel: the face's veil when one stands, else the vessel's. Read at ACCESS. */
  readonly sentinelProvider:  () => Pick<KeyhiveProvider, "verifySentinelMembership"> | null;
  /**
   * Whether the hand wears a face this vessel lit from its own hearth (the household realm by founding, work/edit-not-publish).
   * Read at ACCESS; absent reads false.
   */
  readonly householdFace?:    () => boolean;
}): KahuReachSource | undefined {
  const { board, personaGroupId, meshCabalDocIdHex } = input;
  if (!board || !personaGroupId || !meshCabalDocIdHex) return undefined;
  return async () => {
    const read = await board();
    if (read === null) return null;
    const provider = input.sentinelProvider();
    let sentinelMember = false;
    if (provider !== null) {
      try { sentinelMember = (await provider.verifySentinelMembership(personaGroupId, meshCabalDocIdHex)).ok; }
      catch { sentinelMember = false; }
    }
    const household = input.householdFace?.() === true;
    return { group: kahuRealmGroup(personaGroupId), nexus: read.nexus, roster: read.roster, acts: read.acts, sentinelMember, ...(household ? { household } : {}) };
  };
}

/**
 * THE VERIFY-THEN-DELEGATE GATE. A verb routed into a wiki island (`lares lar:///carriage.* in-wiki=true`) clears the cap at THIS
 * island before main delegates it, and the wiki island answers every later ask by worker trust. So the Kahu
 * predicate stands in the verifier too: an `admin` ask on a house canon bag holds only for a hand the cabal's
 * reach admits or a face of the household realm, and a read asks no Kahu predicate. A read clears here only for a household face
 * that a share entry of that wiki names (the share carries the read grant, founding-runbook#/carry-across-refound: a contract-tier canon reads
 * "through its realm document and a read grant"); every other read reaches the inner verifier, as a public-tier canon's floor read
 * always has. Every other bag falls through to the inner verifier untouched.
 */
export function withKahuReach(
  inner: CapabilityVerifier, source: KahuReachSource | undefined,
  opts: {
    readonly householdFace?: (presenter: string) => boolean;
    /** Whether a share entry of the wiki `bagUrl` canons names the presenter's face (read or write): the read grant. Absent reads none. */
    readonly shareNames?: (bagUrl: string, presenter: string) => Promise<boolean>;
  } = {},
): CapabilityVerifier {
  // THE HOUSEHOLD EDIT CAP (operator ruling 2026-12-03, work/edit-not-publish): a presenter this vessel lit from its own hearth
  // stands in the household realm by founding, and that realm edits every house canon bag. The admin ask clears for it here; an
  // act-named ask clears an edit act for it and sends a shape act (a new bag, a removed bag) on to the Kahu predicate.
  const household = (presenter: string | undefined): boolean => presenter !== undefined && opts.householdFace?.(presenter) === true;
  return {
    kahuReach: (bagUrl, act, presenter) =>
      isHouseCanonBag(bagUrl) && editsCanon(act) && household(presenter) ? Promise.resolve() : requireKahuReach(bagUrl, source, act),
    async verify(args) {
      if (args.access === "admin" && isHouseCanonBag(args.bagUrl) && household(args.presenter)) return { ok: true, reason: "household-edit" };
      // THE SHARE CARRIES THE READ GRANT (founding-runbook#/carry-across-refound): a contract-tier canon carries no floor snapshot, and the face's
      // own hive registers no canon bag outside the Kahu cabal's admission, so a household face that a share entry of the wiki names
      // reads its canon here. A face no share names reads by the inner verifier alone (the floor answers a public-tier canon's read).
      if (args.access !== "admin" && isHouseCanonBag(args.bagUrl) && household(args.presenter) && opts.shareNames !== undefined
        && await opts.shareNames(args.bagUrl, args.presenter)) return { ok: true, reason: "household-read" };
      if (args.access === "admin" && isHouseCanonBag(args.bagUrl)) {
        const access = await kahuReachAccess(source);
        if (!access.held) return { ok: false, reason: `${KAHU_REACH_REASON}: house canon takes a hand in the Kahu cabal (${access.reason})` };
      }
      return inner.verify(args);
    },
  };
}
