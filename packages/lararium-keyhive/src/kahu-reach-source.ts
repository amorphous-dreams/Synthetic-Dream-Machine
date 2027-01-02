/** Whether a face's circle holds a seat on the cabal's sentinel store, as that face's own hive reads it. A hive that never heard of the store throws, and the source reads that as no seat. */
export async function sentinelSeat(hive: { power(store: string, who: string): Promise<unknown> }, personaGroupId: string, meshCabalDocIdHex: string): Promise<boolean> {
  const bare = (id: string): string => id.replace(/^0x/i, "").toLowerCase();
  return (await hive.power(bare(meshCabalDocIdHex), bare(personaGroupId))) !== null;
}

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
  refuseCanonEdit,
  requireKahuReach,
  KAHU_REACH_REASON,
  type KahuCabalBoardReader,
  type KahuReachSource,
} from "@lararium/mesh/kahu-canon-reach";
import { type CapabilityVerifier } from "@lararium/mesh/capability";

export function kahuReachSourceOf(input: {
  readonly board:             KahuCabalBoardReader | undefined;
  readonly personaGroupId:    string | undefined;
  readonly meshCabalDocIdHex: string | undefined;
  /** Whether the face's circle holds a seat on the cabal's sentinel store, read at the worn face's own hive. Read at ACCESS. */
  readonly sentinelMember:    () => Promise<boolean>;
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
    // A hive that never heard of the sentinel answers no seat.
    const sentinelMember = await input.sentinelMember().catch(() => false);
    const household = input.householdFace?.() === true;
    return { group: kahuRealmGroup(personaGroupId), nexus: read.nexus, roster: read.roster, acts: read.acts, sentinelMember, ...(household ? { household } : {}) };
  };
}

/**
 * THE VERIFY-THEN-DELEGATE GATE. A verb routed into a wiki island (`lares lar://<slug>/carriage.*`) clears the cap at THIS
 * island before main delegates it, and the wiki island answers every later ask by worker trust. So the Kahu
 * predicate stands in the verifier too: an `admin` ask on a house canon bag holds only for a hand the cabal's
 * reach admits or a face of the household realm, and a read asks no Kahu predicate. A household face reads every house canon bag
 * here, a contract-tier one included (road (a): every face this vessel lit wears the one human's own hat); a presenter this vessel
 * never lit (another human's face) reaches the inner verifier, where a contract-tier canon reads only by its contract's read grant
 * (road (b), founding-runbook#/carry-across-refound). Every other bag falls through to the inner verifier untouched.
 */
export function withKahuReach(
  inner: CapabilityVerifier, source: KahuReachSource | undefined,
  opts: { readonly householdFace?: (presenter: string) => boolean } = {},
): CapabilityVerifier {
  // THE HOUSEHOLD EDIT CAP (operator ruling 2026-12-03, work/edit-not-publish): a presenter this vessel lit from its own hearth
  // stands in the household realm by founding, and that realm edits every house canon bag. The edit ask clears for it here; an
  // act-named ask clears an edit act for it and sends a shape act (a new bag, a removed bag) on to the Kahu predicate.
  const household = (presenter: string | undefined): boolean => presenter !== undefined && opts.householdFace?.(presenter) === true;
  return {
    kahuReach: async (bagUrl, act, presenter) => {
      if (isHouseCanonBag(bagUrl) && editsCanon(act) && household(presenter)) return refuseCanonEdit(bagUrl, act);
      await requireKahuReach(bagUrl, source, act, presenter === undefined ? {} : { presenter });
    },
    async verify(args) {
      // THE ONE HUMAN'S HATS (the operator, 2026-12-12: "Local-faces belong to one human"): the household realm that edits house canon
      // reads it too, a contract-tier canon included, which carries no floor snapshot. Another human reads a contract-tier canon only
      // through a contract's read grant, which the inner verifier answers.
      if (isHouseCanonBag(args.bagUrl) && household(args.presenter)) return { ok: true, reason: args.access === "edit" ? "household-edit" : "household-read" };
      if (args.access === "edit" && isHouseCanonBag(args.bagUrl)) {
        const access = await kahuReachAccess(source, args.presenter);
        if (!access.held) return { ok: false, reason: `${KAHU_REACH_REASON}: house canon takes a hand in the Kahu cabal (${access.reason})` };
      }
      return inner.verify(args);
    },
  };
}
