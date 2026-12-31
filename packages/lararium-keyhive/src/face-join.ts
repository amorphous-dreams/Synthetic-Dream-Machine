/**
 * face-join — the keyhive half of joining an operator's own face, run INSIDE the daemon island.
 *
 * THE SPLIT THIS FILE SERVES. A device-admit confers STANDING: the founder's persona root signs an edge naming
 * the joinee's vessel key, the joinee pins the KEL prefix, and its Binding Gate walks to the head. That edge
 * answers *what this vessel counts as*. It confers no CAPABILITY — a joinee holding only an edge reaches the
 * PersonaGroup's plaintext planes (the self-slot fleet-syncs them same-operator) and decrypts nothing sealed,
 * because keyhive knows no such member. This file closes that second half, and keeps the two apart: a human
 * confers standing once, by hand; the machine completes the capability over the wire.
 *
 * WHY THE daemon ISLAND OWNS IT. The island already holds the booted provider (`operator-daemon-behavior`
 * delegates every freshly minted bag through it), and the event store admits ONE writer. A second process
 * opening its own provider over the same store would stand a second holder against a single-owner store. So
 * the join rides the verb surface every other act rides — and rides it toward the HEARTH. The daemon bag stays
 * sovereign-per-vessel (a joinee seeds its own at admission), so a summons written to a joinee's own plane
 * reaches nobody. The joinee writes onto the HEARTH's daemon doc, by the url the admit payload names, and the
 * outcome lands beside it on that same plane for the joinee to read back.
 *
 * WHAT CROSSES, AND WHY IT MAY. The grant carries `Hive.eventsFor` output — PUBLIC membership + CGKA ops,
 * encrypted to the joinee's own prekey. No prekey secret, no archive and no application key rides here (the
 * `eventsForPeer` contract), so the grant may sit in a synced doc without leaking a read-cap. The joinee's own hive
 * hears them once and keeps them in its archive.
 *
 * THE GATE IS A SIGNATURE, NEVER A LIST. A vessel keeps no register of the devices it admitted — a roster IS a
 * global now, and this house holds contracts instead. The joinee therefore PRESENTS its edge, and the gate
 * VERIFIES it: signed by this vessel's own persona root, bound to this hearth, unexpired, and naming the very
 * key the presented ContactCard carries. Nothing is looked up, so nothing can drift or be forged by writing to
 * a list. Three of the four checks read the edge alone and run BEFORE the card enters local state.
 *
 * FRESHNESS READS THE LEASE. The face's verified signed lease epoch, read locally, carries
 * the authority: a grant bound below the current epoch reads stale. Connection replay is handled by the summons
 * transport and its fresh exchange; this gate does not turn a wall clock into authority.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/face-join
 */
import { verifyDeviceDelegation, type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { type EdgeStanding } from "@lararium/mesh/edge-kapae";
import { bareId } from "./bare-id.js";
import { base64ToBytes, bytesToBase64 } from "./bytes-base64.js";
import type { HiveDoor } from "./hive-port.js";

/** The summons a joinee writes: what it holds (the card) and what licenses it (the edge). */
export interface FaceJoinSummons {
  readonly kind: "face-join";
  /** The joinee's OWN self-certifying ContactCard, base64 of its bytes — it carries the prekey the group
   *  path encrypts to, which a raw verifying key cannot supply. */
  readonly contactCard: string;
  /** The signed root→joinee edge the founder issued. The joinee presents it; the gate verifies it. */
  readonly deviceEdge: DeviceDelegationTiddler;
  /** Force a re-key even when the agent already holds a seat — the answer to a suspected-but-unrevoked
   *  device, where the operator wants a fresh CGKA epoch rather than the existing membership handed back. */
  readonly force?: boolean;
}

/** The grant the island returns — everything the joinee needs to reach the group key, nothing secret. */
export interface FaceJoinGrant {
  readonly kind: "face-join-grant";
  readonly joineeAgentIdHex: string;
  /** The founder's own ContactCard — the joinee receives it so its provider can name this vessel as an
   *  audience. Without it a joinee holds membership yet cannot delegate anything back. */
  readonly founderCard: string;
  /** base64 `Hive.eventsFor` output — public membership + CGKA ops. */
  readonly capEvents: readonly string[];
  /** True when this call actually added the member (and so re-keyed the group); false when it handed back an
   *  existing seat. A joinee reads it as "the group moved" vs "you were already here". */
  readonly reKeyed: boolean;
}

export type FaceJoinRefusal = { readonly ok: false; readonly reason: string };
export type FaceJoinOutcome = { readonly ok: true; readonly grant: FaceJoinGrant } | FaceJoinRefusal;

/**
 * What the island supplies: the worn face's own hive, which meets a card, reads the circle's seats and invites. It ends no
 * seat: a device holds `edit` in its circle, and the card's circle key alone ends one (`endSeat`). Structural, so a test
 * stands it without a hive.
 */
export interface FaceJoinProvider {
  receiveContactCard(bytes: Uint8Array): Promise<{ id: string }>;
  verifyGroupMembership(agentIdHex: string, groupId: string): Promise<{ ok: boolean; reason?: string }>;
  addGroupMember(memberIdentifierHex: string, groupId: string): Promise<void>;
  eventsForPeer(peerAgentIdHex: string): Promise<Uint8Array[]>;
  contactCard(): Promise<Uint8Array>;
}

/** A lit face's hive as the join reads it. */
export const hiveJoinProvider = (hive: Pick<HiveDoor, "meet" | "seats" | "seat" | "eventsFor" | "card">): FaceJoinProvider => ({
  receiveContactCard:    async (bytes) => ({ id: await hive.meet(bytes) }),
  verifyGroupMembership: async (who, circle) => ({ ok: (await hive.seats(circle)).has(bareId(who)) }),
  addGroupMember:        (who, circle) => hive.seat(circle, bareId(who), "edit"),
  eventsForPeer:         (who) => hive.eventsFor(bareId(who)),
  contactCard:           () => hive.card(),
});

export interface FaceJoinContext {
  /** This vessel's persona-root DID — the ONLY signer whose edge this gate honours. */
  readonly personaRootDid: string;
  /** The hearth true-name an edge must bind to; an edge for another hearth reads as another place's business. */
  readonly hearthTrueName: string;
  /** The PersonaGroup the joinee joins: a Keyhive group's id, which also names the audience its bags delegate to. */
  readonly personaGroupId: string;
  /**
   * THE LEASE AUTHORITY — this face's verified signed epoch (`signedLeaseEpoch` over its slots).
   * A grant whose `boundEpoch` sits below it reads STALE and the gate refuses. The verified maximum
   * reads locally, so two islands need no shared clock to agree which way it moved; an unadvanced face reads 0
   * and admits the epoch-0 grants a founding issues.
   */
  readonly leaseEpoch: number;
  /**
   * THE DYAD'S READING for the device a summons names, off the fleet's own edge board (kapae#/reach).
   *
   *   · `aside`    — the fleet root set this device aside. The gate answers as though no delegation stood: the
   *                  summons draws the refusal an edge with a false signature draws, word for word, and names
   *                  no cause.
   *   · `returned` — a raise once set the device aside and its lift stands. The seat lands FRESH. Keyhive 0.11
   *                  carries the bags' earlier keys with every seat, so the returned device reads the span it
   *                  missed in a bag sealed through the group's own Keyhive document. Content under a lockbox
   *                  keeps that span shut: each wrap seats its own readers (kapae#/re-admission).
   *   · `owing`    — the same, and the vessel has not yet answered every raise: where the device's earlier seat
   *                  still stands, the join refuses `needs-the-card`, since the card alone ends a seat.
   *   · `clear`    — no raise ever named the device.
   *
   * The caller reads it where the fleet board folds (`edgeStandingOf`), and answers `aside` while that fold has
   * not landed.
   */
  readonly dyad: (deviceVerifyingKey: string) => EdgeStanding;
}

/**
 * The gate, over the EDGE alone. Runs before the card touches local state, so a refused summons leaves the
 * provider exactly as it found it.
 *
 * `cardIdentifierHex` binds the two halves: an edge licenses ONE key, and the card must carry that key, or a
 * holder of somebody else's edge would join under its own identity.
 */
export async function gateFaceJoin(args: {
  readonly edge: DeviceDelegationTiddler;
  readonly ctx: FaceJoinContext;
  /** Absent on the pre-card pass; supplied for the binding check once the card is parsed. */
  readonly cardIdentifierHex?: string;
}): Promise<{ ok: true } | FaceJoinRefusal> {
  const { edge, ctx } = args;

  if (edge?.kind !== "device-delegation") {
    return { ok: false, reason: "the summons carries no device-delegation edge" };
  }
  // The signature check plus the causal lease frontier: the face's verified signed epoch decides authority.
  const verdict = await verifyDeviceDelegation(edge, ctx.personaRootDid, {
    expectedEpoch: ctx.leaseEpoch,
  });
  if (!verdict.ok) {
    return { ok: false, reason: `edge refused: ${verdict.reason ?? "signature or window"}` };
  }
  // THE BINDING GATE READS THE DYAD'S SHADOW. A device the fleet root set aside binds nothing here, whatever its
  // edge proves. It draws Mu: the words an edge with no relation behind it draws, and no cause.
  const standing = ctx.dyad(edge.deviceVerifyingKey);
  if (standing === "aside") {
    return { ok: false, reason: "edge refused: signature mismatch" };
  }
  // ABSENCE IS NOT CLEAR: a fleet whose signed frontier reads unknown vouches for no device, so the gate binds nobody until it does.
  if (standing === "unknown") {
    return { ok: false, reason: "edge refused: no qualifying signed edge frontier" };
  }
  // The binding IS (vessel × hearth) — an edge minted for another place carries no seat at this one.
  if (edge.hearthTrueName !== ctx.hearthTrueName) {
    return { ok: false, reason: "edge binds a different hearth" };
  }
  if (args.cardIdentifierHex !== undefined) {
    // The identifier a card derives ends in the raw verifying key (the relationship the Binding Gate also
    // leans on), so a card presented against somebody else's edge fails here rather than joining.
    if (!args.cardIdentifierHex.toLowerCase().endsWith(edge.deviceVerifyingKey.toLowerCase())) {
      return { ok: false, reason: "the presented card names a different key than the edge licenses" };
    }
  }
  return { ok: true };
}

/**
 * Run the join. Refuses by RETURNING a reason — a summons from an unlicensed vessel names an absent contract,
 * never an attack, and the island keeps serving.
 *
 * The order: ADD, then CAPTURE. Events captured before the add would carry an epoch
 * the joinee stands outside of.
 */
export async function runFaceJoin(
  provider: FaceJoinProvider,
  summons: FaceJoinSummons,
  ctx: FaceJoinContext,
): Promise<FaceJoinOutcome> {
  // Pass one — the edge alone. Nothing has entered local state yet.
  const edgeVerdict = await gateFaceJoin({ edge: summons.deviceEdge, ctx });
  if (!edgeVerdict.ok) return edgeVerdict;

  if (typeof summons.contactCard !== "string" || summons.contactCard.length === 0) {
    return { ok: false, reason: "the summons carries no contact card" };
  }

  let joineeAgentIdHex: string;
  try {
    const received = await provider.receiveContactCard(base64ToBytes(summons.contactCard));
    joineeAgentIdHex = received.id;
  } catch (err) {
    return { ok: false, reason: `contact card unreadable: ${(err as Error)?.message ?? String(err)}` };
  }

  // Pass two — the card now names a key, so bind it to the edge that licensed the summons.
  const boundVerdict = await gateFaceJoin({ edge: summons.deviceEdge, ctx, cardIdentifierHex: joineeAgentIdHex });
  if (!boundVerdict.ok) return boundVerdict;

  // Membership lives FOUNDER-side, so a joinee that lost its own store still reads as seated here and takes the
  // no-re-key path. That returns its membership, NEVER its keys: keyhive mints fresh prekeys per init, and the
  // group's already-sealed material stays keyed to the prekeys that vessel held when it was seated. A wiped
  // store recovers from its ARCHIVE (`keyhive-provider` init: RESTORE-OR-FRESH) and from nothing here — force
  // re-keys the group and still opens none of it. A seat is not a key.
  //
  // A joinee whose group was re-founded holds no seat in the NEW group, so the add genuinely runs.
  const seated = await provider.verifyGroupMembership(joineeAgentIdHex, ctx.personaGroupId);
  const addUnlessRolled = summons.force === true || !seated.ok;
  const dyad = ctx.dyad(summons.deviceEdge.deviceVerifyingKey);
  if (dyad === "unknown") return { ok: false, reason: "no qualifying signed edge frontier" };
  // THE EARLIER SEAT LEAVES FIRST, AND NO DEVICE ENDS IT. A device that returns while a raise still owes its roll may hold
  // the very seat the raise names, and its earlier key epoch with it. This hearth invites and ends nobody's seat, so the
  // join REFUSES by name: the face's card ends the earlier seat, and the join then seats afresh (kapae#/keys).
  if (dyad === "owing" && seated.ok) {
    return { ok: false, reason: "needs-the-card: this device stood set aside and its earlier seat still stands; your recovery card ends it (`lares edge devices` lists your devices, then `lares edge kapae device=<name or key> for-good=true`), and this join then seats it afresh" };
  }
  const mustAdd = addUnlessRolled;
  if (mustAdd) {
    await provider.addGroupMember(joineeAgentIdHex, ctx.personaGroupId);
    // The seat joins the key agreement of every bag the group reaches and carries their earlier root secrets with it,
    // so nothing gets sealed again here. A device that returns after a lift reads the span it missed the same way.
  }

  // CAPTURE LAST — the events must carry the add, or the joinee ingests a membership that names no seat for it
  // (add, then capture).
  const events = await provider.eventsForPeer(joineeAgentIdHex);
  const founderCard = bytesToBase64(await provider.contactCard());

  return {
    ok: true,
    grant: {
      kind: "face-join-grant",
      joineeAgentIdHex,
      founderCard,
      capEvents: events.map(bytesToBase64),
      reKeyed: mustAdd,
    },
  };
}
