/**
 * offering-records — THE RECORDS AN OFFERING LEAVES IN THE HERM, shared by the vessel that lays them and kilo's `offering` pass
 * that hears them (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5: the fold rides the VM engines).
 *
 * A body arriving with no git head to carry it rests in its receiving realm's git as `refs/offered/<cid>` before its put answers
 * (`@lararium/node` `offering.ts`). The hot layer carries a pointer to it, never the body: one small `offered` record per body.
 * Kilo hears those records and the kairos the vessel names, and at kairos asks the vessel's fold hand for ONE commit carrying
 * every body offered since the last fold. No clock decides anywhere on this road.
 *
 * Records (each in the herm wiki):
 *   `lar:///ha.ka.ba/herm/offered/<realm>/<cid>` THE OFFERED RECORD, hot: `cid`, `realm` (the realm whose git holds the body),
 *       `bag` (the bag the body waits to join; empty where its arrival named none), `size`, `origin` (the writer that offered it,
 *       `OfferingOrigin`). YIN: the fold hand removes it once a fold carries the body, a bag took it, or it returned.
 *   `$:/state/lares/offering/kairos/<realm>` THE KAIROS FACT, temp/state: `kind` (`freeze` · `keep`), `caused-by` (what moved:
 *       the commit a bag froze into, the keep's cut), `on-offer` (bodies the realm holds on offer, folded or not, as the vessel read
 *       its git). YIN: the next kairos of the realm overwrites it in place.
 *   `$:/state/lares/offering/fold/<realm>` THE FOLD MSG, temp/state, in the one msg shape: `msg-to` (the realm), `msg-from`
 *       (the pass), `caused-by` (the kairos that moved), `listenable` (`kairos`), `subscribable` (`fold`), `place` (`vessel`),
 *       `breath` (`ask` while a fold waits, `rest` once answered or with nothing to ask), `heard` (the kairos keys the pass heard
 *       last, a title list), `cids` (the offered records it saw). The hand lays `answer` (`folded wave <n> <commit>` · `held
 *       <why>`). YIN: overwritten in place, one per realm.
 *
 * Pure and dependency-free, so a TW5 module reaches it by subpath alone.
 */

/** The hot root each offered record rests under: `<root><realm>/<cid>`. */
export const OFFERED = "lar:///ha.ka.ba/herm/offered/";
/** The kairos fact's root: `<root><realm>`, one per realm. */
export const OFFERING_KAIROS = "$:/state/lares/offering/kairos/";
/** The fold msg's root: `<root><realm>`, one per realm. */
export const OFFERING_FOLD = "$:/state/lares/offering/fold/";
/** The pass word a kilo pointer names to wake the offering pass (the herm's). */
export const OFFERING_PASS = "offering";
/** The listenable the pass fires a fold ask on: the vessel's fold hand hears it. */
export const OFFERING_FOLD_EVENT = "offering-fold";
/** The pass's own address: every fold msg names it `msg-from`. */
export const OFFERING_FROM = "lar:///ha.ka.ba/lararium/kilo/offering";

/** The writers that offer a body on arrival. `recovered` names the stand's recovery read re-laying a record a crash dropped. */
export type OfferingOrigin = "shore" | "stage" | "upload" | "chunk" | "generated" | "recovered";
/** The kairos the vessel names itself; a wave's crest the pass reads off the wave records the herm already holds. */
export type OfferingKairos = "freeze" | "keep";

const CID = /^[0-9a-f]{64}$/;
const PET = /^[a-z0-9][a-z0-9._-]{0,79}$/;

/** The offered record's title, or null where the realm or the cid reads malformed. Pure. */
export function offeredTitle(realm: string, cid: string): string | null {
  return PET.test(realm) && CID.test(cid) ? `${OFFERED}${realm}/${cid}` : null;
}

/** The realm and cid an offered record's title names, or null where the title names none. Pure. */
export function offeredOf(title: string): { readonly realm: string; readonly cid: string } | null {
  if (!title.startsWith(OFFERED)) return null;
  const [realm, cid, ...rest] = title.slice(OFFERED.length).split("/");
  return rest.length === 0 && realm !== undefined && cid !== undefined && PET.test(realm) && CID.test(cid) ? { realm, cid } : null;
}

/** One offered record's fields, or null where the title reads malformed. Pure. */
export function offeredRecord(o: { readonly realm: string; readonly cid: string; readonly size: number; readonly origin: OfferingOrigin; readonly bag?: string | null }): Record<string, string> | null {
  const title = offeredTitle(o.realm, o.cid);
  if (title === null) return null;
  return { title, cid: o.cid, realm: o.realm, bag: o.bag ?? "", size: String(o.size), origin: o.origin };
}

/** One kairos fact's fields, or null where the realm reads malformed. Pure. */
export function kairosFact(k: { readonly realm: string; readonly kind: OfferingKairos; readonly causedBy: string; readonly onOffer: number }): Record<string, string> | null {
  if (!PET.test(k.realm)) return null;
  return { title: `${OFFERING_KAIROS}${k.realm}`, realm: k.realm, kind: k.kind, "caused-by": k.causedBy, "on-offer": String(k.onOffer) };
}

/** The realm a fold msg's title names, or null. Pure. */
export function foldRealmOf(title: string): string | null {
  if (!title.startsWith(OFFERING_FOLD)) return null;
  const realm = title.slice(OFFERING_FOLD.length);
  return PET.test(realm) ? realm : null;
}
