/**
 * content-key-seat — the content-key holder seated beside one island's Keyhive identities, and the roll it
 * subscribes to the vessel's seat rolls.
 *
 * THE HOLDER LIVES WHERE THE KEYS' SEAT LIVES. A vessel's Keyhive identities stand in its daemon island, so the
 * holder stands there too: a bare content key never crosses the island's port. The vessel hands a body in and
 * takes a sealed value back.
 *
 * THIS MODULE SUPPLIES THE VESSEL'S OWN READINGS, and holds none of its own:
 *   · WHOM A WRAP SERVES. The readers of a bag read as the seats the face's key group holds on this replica,
 *     each one still seated, less every party whose edge this vessel reads as set aside or as owing a roll. A
 *     vessel with no face names no key group: its keys wrap for its own identities alone.
 *   · WHICH BAGS A SCOPE REACHES. A seat roll names a scope (a fleet root); the bags that scope reaches read
 *     as the bags this vessel holds under that face.
 *   · WHICH RAISES COUNT. A raise counts where this island's own count of the fleet's acts answered it (every
 *     roll this seat took, and every kept roll the vessel handed back under its own receipt), or where the
 *     vessel's ledger reading says so.
 *   · WHERE THIS VESSEL SITS. Its own seat reads as the one of its identities the face's key group holds and
 *     still seats on this replica. A vessel with no face, or whose identities hold no seat there, names none, and
 *     an import of a bundle's memory section then refuses: it would wrap a key for no seat.
 *   · WHO SIGNS. The session whose act asks. No session proof composed: every mint refuses by name, and this
 *     vessel reads no writer as capable, so it counts no record. No vessel key and no daemon key signs in a
 *     session's place.
 *
 * ONE SUBSCRIPTION. `seatContentKeys` subscribes the content-key roll to this island's seat rolls
 * (`subscribeSeatRolls`), the one seam kapae#/keys names. A roll it could not finish rejects, the raises stay
 * unmarked, and the same roll comes again.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store · lar:///ha.ka.ba/lares/api/pono/kapae#/keys
 */
import {
  ContentKeyHolder,
  REALM_ADMISSION_ACT,
  REALM_STATE_ROLL_ACT,
  type AdmissionEvidence,
  type ContentKeyHolderPorts,
  type HolderRefusal,
} from "@lararium/mesh/content-key-holder";
import { SealedStore, type SealedStoreRest } from "@lararium/mesh/sealed-store-rest";
import { contentKeyRollSink, type RollOutcome } from "@lararium/mesh/content-key-lineage";
import { readsAsFreshBase } from "@lararium/mesh/sealed-doc-store";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { verifiedSeatRoll, type SeatRoll, type SeatRollSink } from "@lararium/mesh/seat-duties";
import { type EdgeStanding } from "@lararium/mesh/edge-kapae";
import { type RecordSigner, type WriterStanding } from "@lararium/mesh/sealed-records";
import { keyhiveLockboxShore, type LockboxProvider } from "./keyhive-lockbox.js";
import { WAIT_FOR_OWNER_CURE, realmWorkingLayerFounding, type RealmRestPort } from "./realm-rest.js";
import { subscribeSeatRolls } from "./seat-duty-executor.js";

/** The slice of a `KeyhiveProvider` a content-key seat rides. */
export interface ContentKeyProvider extends LockboxProvider {
  groupMembers(groupId: string): Promise<string[]>;
  verifyGroupMembership(agentIdentifierHex: string, groupId: string): Promise<{ ok: boolean }>;
}

/** What a session's open hands the holder: the signer of the session that acts, and this vessel's own reading
 *  of who may write a bag (the face proof's chain check). */
export interface SessionProof {
  /** The signer of the session whose act asks now, or null where none stands. */
  signer(): RecordSigner | null;
  readonly standing: WriterStanding;
  readonly apart?: NonNullable<ContentKeyHolderPorts["apart"]>;
}

/** With no session proof composed, this vessel reads no writer as capable: it counts no record and mints none. */
const NO_PROOF: SessionProof = Object.freeze({ signer: () => null, standing: Object.freeze({ holdsWrite: () => false }) });

export interface ContentKeySeatInput {
  /** This island's identities, in wrap order: the identity that holds the face's key group first. */
  readonly providers: readonly ContentKeyProvider[];
  /** Durable rest for lockboxes, records and index entries (the node answers it over files). */
  readonly rest: SealedStoreRest;
  /** The sealed values' own rest: bytes by address. */
  readonly values: ContentKeyHolderPorts["values"];
  /** Rest one identity's Archive under the vessel key. It resolves before a wrap answers. */
  restArchive(provider: ContentKeyProvider): Promise<void>;
  /** The face's key group (a Keyhive group's id) and the scope its edge acts ride. Null: no face stands here. */
  readonly group: { readonly groupId: string; readonly scope: string } | null;
  /** The bags this vessel holds under the face's key group. */
  bags(): readonly string[];
  /** What one seat's edge reads on this vessel's own fold. Absent: no reader stands composed, and every other
   *  seat reads as set aside. */
  readonly standingOf?: (member: string) => EdgeStanding | Promise<EdgeStanding>;
  /** Does this vessel read a shadow over its own edge in the face's scope? Absent: it reads none. */
  readonly ownEdgeShadowed?: () => boolean | Promise<boolean>;
  /** Raises the vessel's own ledger counts on the face's scope, beyond the rolls this seat itself took. */
  readonly countedRaises?: () => ReadonlySet<string> | Promise<ReadonlySet<string>>;
  /** The raises the vessel counts in the face's scope that no subscriber has taken yet: its ledger holds no mark for
   *  them. Durable, so an island restart forgets no owed roll. Absent: only the rolls this seat saw arrive stand owed. */
  readonly unansweredRaises?: () => readonly string[] | Promise<readonly string[]>;
  /** Admission acts this vessel verified. */
  readonly verifiedAdmissions?: () => ReadonlySet<string> | Promise<ReadonlySet<string>>;
  /** The document store's cut of a from-now admission's fresh base (`@lararium/mesh` `freshBasePort`). Absent: no hand
   *  here cuts one, and every from-now admission refuses `fresh-base-unavailable`. */
  readonly freshBase?: ContentKeyHolderPorts["freshBase"];
  readonly session?: SessionProof;
  /** What each founding of each bag did with a roll: for a door, a log line or a vector. It names no key. */
  readonly report?: (outcome: RollOutcome) => void;
  /**
   * THE REALM PORT (cabal-realm#/the-working-layer): a bag that rests in a realm working layer reads its readers off the realm's
   * roster, and founds only under the realm owner's seat. Absent: every bag reads the face's key group, as before.
   */
  readonly realm?: RealmRestPort;
  /**
   * Hand a wrap's public operations on to the readers that stand on this same vessel (a lit sibling face's hive), so a
   * lockbox one face's holder wraps for another opens there with no member lane. Absent: the parcels carry them.
   */
  readonly handOn?: (served: readonly string[], wrapper: ContentKeyProvider) => Promise<void>;
  /** Where the roll subscribes. Absent: this island's own seat rolls (`subscribeSeatRolls`), the production
   *  seam. A vector that stands several vessels in one process hands each its own. */
  readonly subscribe?: (sink: SeatRollSink) => () => void;
}

export interface ContentKeySeat {
  readonly holder: ContentKeyHolder;
  /** The subscriber this seat stood on the vessel's seat rolls. */
  readonly sink: SeatRollSink;
  /**
   * Hand the seat the rolls the vessel kept (`keptSeatRolls`), each under the vessel's own receipt. A roll
   * whose receipt fails under `vesselKey` moves nothing. A roll already answered settles as not owed; a
   * founding or a head that arrived since still takes its roll. Answers how many it took and what stays owed.
   */
  catchUp(rolls: readonly unknown[], vesselKey: string): Promise<{ readonly taken: number; readonly refused: number; readonly owed: readonly string[] }>;
  /**
   * Seal one private body as a session's act: first settle every roll still owed with that session's own signer,
   * then seal under a head that follows every raise still owed in the bag's scope, or refuse `roll-owed`.
   */
  seal(args: Omit<Parameters<ContentKeyHolder["sealBlob"]>[0], "owedActs">): ReturnType<ContentKeyHolder["sealBlob"]>;
  /** Seal one write batch of document values as a session's act, under the same settle and owed-roll law as `seal`. */
  sealValues(args: Omit<Parameters<ContentKeyHolder["sealValues"]>[0], "owedActs">): ReturnType<ContentKeyHolder["sealValues"]>;
  /** Settle the rolls still owed with `signer`, the signer of the session whose act runs now. */
  settle(signer: RecordSigner | null): Promise<void>;
  /**
   * HAND A SEATED READER THE WORKING LAYER'S KEY, under the realm owner's seat and `signer` (the share door's landing, under a
   * person's hand): the head's one chained box. A realm bag whose head span reads `closed` (its owner founded it before the realm
   * bound it) hands no past: the owner's holder first admits from now (`admitRealmFromNow`), and the reader takes the new
   * span's box. The closed span stays closed to it; the bytes already sealed there stay as they rest.
   */
  handOverRealm(bagId: string, reader: string, signer: RecordSigner | null): Promise<Awaited<ReturnType<ContentKeyHolder["handOver"]>>>;
  /**
   * A REALM BAG FOUNDED CLOSED OPENS FROM NOW: where the realm this seat OWNS keeps `bagId` and the head span reads `closed`, the
   * holder mints a from-now admission (`admitFromNow`) whose span declares `shareable`, wrapped for the realm's roster now, on a
   * fresh base of the current document. Its act derives from the closed heads it follows (`REALM_ADMISSION_ACT`), so the same
   * landing entered again mints nothing more; a head span such an admission opened re-enters under its own act, which cuts a
   * base a stop left uncut (sealed-store#/the-store's repair). Null: nothing owed (no realm, not the owner, no head span either
   * reads).
   */
  admitRealmFromNow(bagId: string, signer: RecordSigner | null): Promise<Awaited<ReturnType<ContentKeyHolder["admitFromNow"]>> | null>;
  /** ROLL NOW: the roll a realm's roster owes one bag's head, at once, under `signer` (the revoke's own act). */
  rollNow(bagId: string, signer: RecordSigner | null): ReturnType<ContentKeyHolder["rollRoster"]>;
  /** The raises still owed in one bag's scope, as last read (a vector reads it). */
  owedFor(bagId: string): readonly string[];
  /** The same, after reading the vessel's durable unanswered raises afresh. */
  owedNow(bagId: string): Promise<readonly string[]>;
  /** Unsubscribe, overwrite every key and forget every reading. */
  lock(): void;
}

const bare = (id: string): string => id.trim().toLowerCase().replace(/^0x/, "");
/** The act a realm's from-now admission names: the realm's prefix over the closed heads it follows, ascending (no clock). */
const realmAdmissionAct = (parents: readonly string[]): string => `${REALM_ADMISSION_ACT}${sha256HexBytesSync(utf8Bytes([...parents].sort().join("\n")))}`;

/** Seat the holder beside these identities and subscribe its roll. */
export function seatContentKeys(input: ContentKeySeatInput): ContentKeySeat {
  const session = input.session ?? NO_PROOF;
  let wrapper: ContentKeyProvider = input.providers[0]!;
  const keyShore = keyhiveLockboxShore(input.providers, { restArchive: async (provider) => { wrapper = provider as ContentKeyProvider; await input.restArchive(provider as ContentKeyProvider); } });
  // A wrap's operations reach the readers on this vessel before the lockbox rests: a sibling face opens it at its next read.
  const shore: typeof keyShore = input.handOn === undefined ? keyShore : {
    ...keyShore,
    async wrap(args) {
      const wrapped = await keyShore.wrap(args);
      if (wrapped.served.length > 0) await input.handOn!(wrapped.served, wrapper);
      return wrapped;
    },
  };
  /** Raises this island's own count answered: every roll the sink took, and every kept roll under a receipt. */
  const answered = new Set<string>();

  const readersOf = async (bagId: string): Promise<readonly string[]> => {
    // READERS FOLLOW THE ROSTER: a realm working layer bag wraps for every hive its realm seats now, never the face's devices.
    const realm = input.realm === undefined ? null : await input.realm.of(bagId);
    if (realm !== null) {
      const own = new Set((await shore.self()).map(bare));
      return (await realm.readers()).map(bare).filter((id) => !own.has(id));
    }
    if (input.group === null) return [];
    const own = new Set((await shore.self()).map(bare));
    for (const provider of input.providers) {
      let members: string[];
      try { members = await provider.groupMembers(input.group.groupId); } catch { continue; }   // this identity holds no replica of the group
      const readers: string[] = [];
      for (const member of members) {
        if (own.has(bare(member))) continue;                         // the wrap seats this vessel's own identities itself
        if (!(await provider.verifyGroupMembership(member, input.group.groupId)).ok) continue;
        const standing = input.standingOf === undefined ? "aside" : await input.standingOf(member);
        // A seat that owes its roll leaves first; a party set aside holds no standing. Neither receives a key.
        if (standing === "clear" || standing === "returned") readers.push(bare(member));
      }
      return readers;
    }
    return [];
  };

  /** Does a version citing a realm admission act stand: owner-signed, shareable, its act derived from its own parents? */
  const realmAdmissionStands = (bagId: string, act: string, by: AdmissionEvidence): boolean =>
    by.history === "shareable"
    && act === realmAdmissionAct(by.parents)
    && session.standing.signedByRealmOwner?.({ certificate: by.certificate, bagId }) === true;

  const holder = new ContentKeyHolder({
    store: new SealedStore(input.rest),
    shore,
    readersOf,
    standing: session.standing,
    // ONE FOUNDER PER REALM BAG: the realm owner's seat founds the working layer's key; a seated face waits for its lockbox.
    ...(input.realm ? {
      foundingOwnedElsewhere: async (bagId: string) => {
        const realm = await input.realm!.of(bagId);
        // A bag the ledger binds to a realm that this face's reading names none of (seated in two, or in none) founds nothing either.
        if (realm === null) return (await input.realm!.bound?.(bagId)) === true ? WAIT_FOR_OWNER_CURE : null;
        return realm.owner ? null : (input.realm!.ownerCure?.(realm) ?? WAIT_FOR_OWNER_CURE);
      },
      chainsKeys: async (bagId: string) => (await input.realm!.of(bagId)) !== null,
      realmRemovals: async (bagId: string) => { const realm = await input.realm!.of(bagId); return realm === null ? null : realm.removals(); },
    } : {}),
    evidenceOf: async (bagId) => {
      const counted = input.countedRaises === undefined ? new Set<string>() : await input.countedRaises();
      const admitted = input.verifiedAdmissions === undefined ? new Set<string>() : await input.verifiedAdmissions();
      // A REALM'S REMOVAL COUNTS on the vessel's own ledger (the roster's projection noted it): the evidence its roll counts by.
      const realm = input.realm === undefined ? null : await input.realm.of(bagId);
      const removed = new Set(realm === null ? [] : (await realm.removals()).map((r) => r.act));
      // A REALM'S FROM-NOW ADMISSION verifies from the realm and the version itself: the realm's OWNER signed it, its span
      // declares `shareable`, and its act derives from the very parents it cites. A member's own admission counts nowhere.
      return {
        // A ROLL THE REALM DERIVES FROM STATE counts only under its owner's hand, as the owner's holder alone derives one: the
        // prefix reads first, so no count path (answered, counted, removed) admits a member's roll under it, and it never
        // becomes a head the owner holds no key for.
        raiseCounts: (act, by) => act.startsWith(REALM_STATE_ROLL_ACT)
          ? realm !== null && by !== undefined && session.standing.signedByRealmOwner?.({ certificate: by.certificate, bagId }) === true
          : answered.has(act) || counted.has(act) || removed.has(act),
        admissionVerifies: (act, by) => admitted.has(act) || (realm !== null && by !== undefined && realmAdmissionStands(bagId, act, by)),
      };
    },
    // A face the realm seats nowhere performs no key act in its working layer's bag (the roster's own shadow).
    ownEdgeShadowed: async (bagId) => (input.ownEdgeShadowed !== undefined && (await input.ownEdgeShadowed()) === true) || (await input.realm?.shadowed?.(bagId)) === true,
    ownSeat: async () => {
      if (input.group === null) return null;
      const own = (await shore.self()).map(bare);
      for (const provider of input.providers) {
        let members: string[];
        try { members = (await provider.groupMembers(input.group.groupId)).map(bare); } catch { continue; }   // this identity holds no replica of the group
        for (const id of own) {
          if (members.includes(id) && (await provider.verifyGroupMembership(id, input.group.groupId)).ok) return id;
        }
        return null;
      }
      return null;
    },
    values: input.values,
    ...(input.freshBase ? { freshBase: input.freshBase, readsAsFreshBase } : {}),
    ...(session.apart ? { apart: session.apart } : {}),
  });

  // THE SIGNER OF THE ACT THAT SETTLES A ROLL. A seat roll arrives with no session behind it, so it takes the
  // session proof's own signer (none in production) and, failing that, stays owed here. The next session act settles
  // it with THAT session's signer (`settle`), before its seal; a seal ahead of an owed roll refuses `roll-owed`.
  let actSigner: RecordSigner | null = null;
  const roll = contentKeyRollSink(holder.rollerPorts({
    bagsOf: (scope) => (input.group !== null && bare(scope) === bare(input.group.scope) ? input.bags() : []),
    signer: () => actSigner ?? session.signer(),
    ...(input.report ? { report: input.report } : {}),
  }));
  /** The rolls that did not finish, by their scope and raises: each stays owed until a session act settles it. The
   *  executor also leaves each raise unmarked, so the roll comes again on its next run, a restart included. */
  const owed = new Map<string, SeatRoll>();
  const owedKey = (r: SeatRoll): string => JSON.stringify([bare(r.scope), [...r.raiseCids].sort()]);
  const sink: SeatRollSink = async (seatRoll: SeatRoll) => {
    // This island's own count of the fleet's acts answered these raises (`answerFleetSeatDuties`), so the
    // version a roll mints for them verifies against this seat's own evidence.
    for (const cid of seatRoll.raiseCids) answered.add(cid);
    // OWED FROM THE MOMENT IT ARRIVES: a seal that reads the owed raises while this roll runs refuses ahead of it.
    owed.set(owedKey(seatRoll), seatRoll);
    await roll(seatRoll);
    owed.delete(owedKey(seatRoll));
  };
  let settling: Promise<unknown> = Promise.resolve();
  const settle = (signer: RecordSigner | null): Promise<void> => {
    const run = settling.then(async () => {
      if (signer === null || owed.size === 0) return;
      actSigner = signer;
      try {
        for (const [key, seatRoll] of [...owed]) {
          try { await roll(seatRoll); owed.delete(key); } catch { /* it stays owed; the seal reads it below */ }
        }
      } finally { actSigner = null; }
    });
    settling = run.catch(() => undefined);
    return run;
  };
  /** The vessel's durable reading of the unanswered raises, as last read (`refreshOwed`). */
  let unanswered: readonly string[] = [];
  const refreshOwed = async (): Promise<void> => { unanswered = input.unansweredRaises ? [...await input.unansweredRaises()] : []; };
  /** The raises still owed in `bagId`'s scope: each roll seen arrive and not yet taken, and each raise the vessel
   *  counts that no subscriber has taken (its durable reading, so a restart forgets none). */
  const owedActs = (bagId: string): string[] => {
    if (input.group === null || !input.bags().includes(bagId)) return [];
    const scope = bare(input.group.scope);
    return [...new Set([...[...owed.values()].filter((r) => bare(r.scope) === scope).flatMap((r) => [...r.raiseCids]), ...unanswered])].sort();
  };
  const unsubscribe = (input.subscribe ?? subscribeSeatRolls)(sink);
  /** A FACE THE REALM SEATS NOWHERE seals nothing into its working layer, under any head it still holds: its earlier writes
   *  keep standing by the lineage (u2), and nothing it signs after the revoke joins them. */
  const realmShadow = async (bagId: string): Promise<{ readonly refusal: "own-edge-shadowed"; readonly cause: string } | null> =>
    ((await input.realm?.shadowed?.(bagId)) === true
      ? { refusal: "own-edge-shadowed", cause: "this face holds no seat in the working layer's realm now; the realm's owner seats it again (`lares wiki share <wiki> write=<this face's name>`)" }
      : null);
  /** A realm working layer bag founds with the realm's declared history (`realmWorkingLayerFounding`); every other bag as asked. */
  const foundingOf = async (bagId: string): Promise<{ readonly founding: { readonly history: "shareable" | "closed" } } | Record<string, never>> =>
    (input.realm !== undefined && (await input.realm.of(bagId)) !== null ? { founding: realmWorkingLayerFounding() } : {});

  const admitRealmFromNow = async (bagId: string, signer: RecordSigner | null): Promise<Awaited<ReturnType<ContentKeyHolder["admitFromNow"]>> | null> => {
    const realm = input.realm === undefined ? null : await input.realm.of(bagId);
    // OWNER-ONLY: the realm's owner founds its key, so its holder alone opens the key's next span.
    if (realm === null || !realm.owner) return null;
    const reading = await holder.reading(bagId);
    if ("refusal" in reading) return reading;
    const standing = reading.foundings.filter((f) => f.heads.length > 0);
    if (standing.length === 0) return null;
    if (standing.length > 1) return { refusal: "founding-forked" };
    const [f] = standing as [typeof standing[number]];
    // A SPAN AN ADMISSION OPENED re-enters under its own act: where a stop left it without its fresh base, the base cuts now;
    // where the base stands, the holder answers the version that act opened and mints nothing.
    if (f.history === "shareable" && f.openedBy?.startsWith(REALM_ADMISSION_ACT) === true) return holder.admitFromNow({ bagId, act: f.openedBy, history: "shareable", signer });
    if (f.history !== "closed") return null;
    const parents = f.heads.filter((head) => f.held.includes(head));
    return holder.admitFromNow({ bagId, act: realmAdmissionAct(parents), history: "shareable", signer });
  };

  return {
    holder, sink,
    admitRealmFromNow,
    async handOverRealm(bagId, reader, signer) {
      // THE OWNER'S SPAN OPENS FIRST: a closed head admits from now, and an admission a stop left baseless cuts its base.
      const admitted = await admitRealmFromNow(bagId, signer);
      if (admitted !== null && "refusal" in admitted) return admitted as HolderRefusal;
      return holder.handOver({ bagId, reader, signer, chained: true });
    },
    async seal(args) {
      const shadow = await realmShadow(args.bagId);
      if (shadow !== null) return shadow;
      await refreshOwed();
      await settle(args.signer);
      // The holder reads the owed raises inside its own turn, so a roll that arrives after the settle still binds it.
      return holder.sealBlob({ ...(await foundingOf(args.bagId)), ...args, owedActs: () => owedActs(args.bagId) });
    },
    async sealValues(args) {
      const shadow = await realmShadow(args.bagId);
      if (shadow !== null) return shadow;
      await refreshOwed();
      await settle(args.signer);
      return holder.sealValues({ ...(await foundingOf(args.bagId)), ...args, owedActs: () => owedActs(args.bagId) });
    },
    settle,
    rollNow: (bagId, signer) => holder.rollRoster({ bagId, signer }),
    owedFor: (bagId) => owedActs(bagId),
    async owedNow(bagId) { await refreshOwed(); return owedActs(bagId); },
    async catchUp(rolls, vesselKey) {
      let taken = 0, refused = 0;
      const owed: string[] = [];
      for (const raw of rolls) {
        const kept = verifiedSeatRoll(raw, vesselKey);
        if (kept === null) { refused += 1; continue; }
        try { await sink(kept); taken += 1; }
        catch (err) { owed.push(err instanceof Error ? err.message : String(err)); }
      }
      return { taken, refused, owed };
    },
    lock() { unsubscribe(); holder.lock(); },
  };
}
