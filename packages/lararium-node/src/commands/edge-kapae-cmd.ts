/**
 * runEdgeKapae — set a relationship aside, or take the marker back down.
 *
 * TWO HANDS, TWO BOARDS (kapae#/edge-hands · #/four-edges).
 *   · The HOLDER hand on a realm's edge board signs with the key the acting face presents at the Nexus the realm
 *     stands under: a voucher over their own vouch, the same key that signed it. No option names a persona
 *     index there (cabal-realm#/the-steward-signer). On a fleet's edge board the holder signs with one persona
 *     root this vessel holds, over a device of its fleet: the dyad's hands stay the fleet root's.
 *   · The QUORUM hand signs with the seats this vessel holds of the charter the realm stands under, at that
 *     charter's head epoch, on the realm's edge board: a vouch struck, or a member's whole relation to the
 *     realm set aside. Fewer held seats than the threshold refuses before any write.
 *
 * A REALM STANDS UNDER ONE NEXUS (kapae#/edge-hands): the act reads it off the vessel's own ledger, or names it
 * (`nexusAid`, default the primary charter's) where no act came before, and the ledger keeps the first word.
 *
 * THE DOOR READS AUTHORITY THE WAY EVERY READER DOES. On a realm's board the holder of a vouch edge reads off
 * the verified vouches this vessel holds (`realmEdgeAuthority`): its voucher, and no other key. A root that
 * holds no vouch under the edge it names meets a refusal and writes nothing, so the door never reports a shadow
 * no reader would count. On a fleet's board the signing root holds every edge. Whether an act counts still gets
 * decided at each reader's own fold; this door only declines to write one it can already see dropping.
 *
 * THE ACT CITES THE LINE'S OWN HEADS, read through the counting fold, at whatever epoch each head roots on. A
 * lift after a seal roll therefore cites the raise it lifts by id (kapae#/rolls). No scalar stands in for
 * causality, and no caller types an epoch: the charter's head names it.
 *
 * RAISING AND LOWERING STAY SYMMETRIC IN SHAPE AND ASYMMETRIC IN FORCE: both write one signed act, and only
 * the fold knows that a raise wins a tie. So a lower may LAND and the shadow still stand, and the result says
 * so (`shadowStands`, `verdict`) rather than reporting the gesture.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae
 */

import { wardRootSession } from "../ward-signer.js";
import { wardCardOf, type WardCredential } from "../ward-credential.js";
import type { Repo } from "@automerge/automerge-repo";
import {
  signEdgeKapae,
  landEdgeKapae,
  edgeLineHeads,
  type EdgeAuthority,
  type EdgeHand,
  type EdgeKapaeVerdict,
  type EdgeSigner,
} from "@lararium/mesh/edge-kapae";
import { nextFleetFrontier, landFleetFrontier, fleetRaiseCids } from "@lararium/mesh/fleet-frontier";
import { realmRaiseCids, prepareHolderFrontier, holderRaiseCids, registerHandFrontierInto } from "@lararium/mesh/realm-frontier";
import { realmEdgeBoardDocUrl, fleetEdgeBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { memberEdgeId, realmEdgeAuthority } from "@lararium/mesh/realm-edges";
import { deviceEdgeId } from "@lararium/mesh/dyad";
import { readLedgeredVouches } from "@lararium/mesh/edge-ledger";
import { withdrawForRemoval, type DeviceCertificateHeld, type DeviceWithdrawalReport } from "@lararium/mesh/device-removal";
import { vouchEdgeId } from "@lararium/mesh/vouch-board";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { type FaceWithdrawal } from "@lararium/mesh/face-proof-subjects";
import {
  listPersonaRoots, loadPersonaGroupRootVerifyingKey,
} from "../node-vessel-identity.js";
import { loadIdentityAnchors } from "../identity-anchors.js";
import { loadFaceAtomOfGroup } from "../face-atom-store.js";
import { selectHeldQuorumSigners } from "../held-quorum.js";
import { actingRealmNexus, noteVesselRealm, readVesselEdgeBoard, vesselEdgeCharter } from "../edge-board.js";
import { faceNexusLeaf } from "../nexus-leaf.js";
import { fleetLineageForVessel } from "../fleet-lineage.js";
import { leaseCharterOf } from "../lease-charter.js";
import { prepareRealmFrontier, registerRealmFrontierInto } from "../realm-frontier-door.js";

import { resolveFace } from "../face-selector.js";
export class EdgeKapaeError extends Error {}

const HEX64 = /^[0-9a-f]{64}$/;

export interface EdgeKapaeOptions {
  /** The face's ward route for this act (seat-harness#/the-ward): the root signs only under a fresh ward unlock. */
  readonly ward?: WardCredential;
  /** The relationship to act on, by id — a vouch edge id, a member edge id, a device edge id. */
  readonly edgeId?:      string;
  /** Or by its far end: a MEMBER's key, naming that member's whole relation to `realm` (the quorum's edge). */
  readonly member?:      string;
  /** Or a DEVICE's key, naming that device's relation to the signing root's fleet (the fleet root's edge). */
  readonly device?:      string;
  /** true → raise the shadow (set aside); false → lower it (a deliberate re-admission). */
  readonly raised:       boolean;
  /** Which hand signs. Absent → the holder. */
  readonly hand?:        EdgeHand;
  /** The realm whose edge board carries the act. Absent → the fleet's own board, under the signing root. */
  readonly realm?:       string;
  /** The holder hand on a FLEET's board: WHICH held persona root signs. Absent → the first held root. A realm's
   *  board takes none: its holder hand signs with the acting face's key at the realm's Nexus. */
  readonly handleIndex?: number;
  /** The face whose hand acts on a REALM's board (`face=N`); absent, the one face standing open. */
  readonly face?:        number;
  /** The Nexus a realm stands under, for a vessel's first act there. Absent → the primary charter's. */
  readonly nexusAid?:    string;
  /** Explicit causal parents; absent means the line's own heads as this vessel counts them. */
  readonly parents?:     readonly string[];
  /** The charter DOC's authority home (the door supplies `larSealHome()`). */
  readonly sealHome:     string;
  /** The store's one holder: the standing vessel's own Repo, or the direct holder's (`ownedStore`). */
  readonly repo:         Repo;
  /**
   * THE DEVICE'S FACE CERTIFICATES, as this vessel's own private state holds them: for a device raise, the door
   * signs one certificate withdrawal for each (`withdrawForRemoval`), beside the dyad marker. `keep` rests each
   * signed event and its history where the face's own causal state lives. Absent: no reader of that state
   * stands composed, the door signs the marker alone, and its result says so by name.
   */
  readonly faceCertificates?: {
    readonly held: (fleetRoot: string, deviceKey: string) => Promise<readonly DeviceCertificateHeld[]>;
    readonly keep: (signed: DeviceWithdrawalReport["signed"][number]) => Promise<void>;
  };
}

/** What a device raise did about the device's face certificates (face-proof#/the-withdrawal-proof). */
export interface DeviceWithdrawals {
  /** How many withdrawals this call signed, and how many scopes already denied the key. */
  readonly signed:   number;
  readonly standing: number;
  /** Each withdrawal this vessel could not sign, by face key, Nexus and reason. */
  readonly unsigned: readonly { readonly faceKey: string; readonly nexus: string; readonly why: string }[];
  /** Every withdrawal event this call signed, kept or not: the caller holds them for a retry. */
  readonly events:   readonly FaceWithdrawal[];
  /** Set where this vessel reads no record of the device's certificates at all: nothing got signed. */
  readonly unread?:  string;
}

export interface EdgeKapaeResult {
  readonly edgeId:    string;
  readonly raised:    boolean;
  readonly hand:      EdgeHand;
  readonly actCid:    string;
  readonly parents:   readonly string[];
  /** The seal epoch a quorum act names; a holder act names none. */
  readonly epochCid?: string;
  /** Every key that signed: one for the holder hand, the held seats for the quorum hand. */
  readonly signers:   readonly string[];
  /** Which board carries the act: one realm's, or one fleet's. */
  readonly board:     "realm" | "fleet";
  readonly boardUrl:  string;
  /** Whether the shadow STANDS after this act, read back through the counting fold under this hand. */
  readonly shadowStands: boolean;
  /**
   * Why — the reading for this edge after the act. `unsettled` names a FORK: a raise and a lower stand with no
   * causal order between them, the shadow stays up, and a later act citing both heads settles it. Absent when
   * the act did not survive the counting fold.
   */
  readonly verdict?: EdgeKapaeVerdict;
  /** A device RAISE alone: the second act of the removal, signed or reported by name. */
  readonly withdrawals?: DeviceWithdrawals;
}

/** Land one kāpae act on its board. `now` never enters — an act carries an order, never an instant. */
export async function runEdgeKapae(opts: EdgeKapaeOptions): Promise<EdgeKapaeResult> {
  // THE HOLDER'S ROOT LIVES FOR THIS ONE ACT: its seed zeroes when the act settles (seat-harness#/the-ward).
  let closeRoot: (() => void) | undefined;
  try {
  const hand: EdgeHand = opts.hand ?? "holder";
  const realm = opts.realm?.trim().toLowerCase();
  const bareKey = (v: string): string => v.trim().toLowerCase().replace(/^0x/, "");
  const member = opts.member !== undefined ? bareKey(opts.member) : undefined;
  const device = opts.device !== undefined ? bareKey(opts.device) : undefined;

  if ([opts.edgeId, member, device].filter((v) => v !== undefined).length !== 1) {
    throw new EdgeKapaeError("name ONE relationship: an edge id, a member's key (with a realm), or a device's key.");
  }
  if (realm !== undefined && !HEX64.test(realm)) throw new EdgeKapaeError(`realm= expects a 64-hex realm id, got "${opts.realm}".`);
  if (member !== undefined && (!HEX64.test(member) || realm === undefined)) {
    throw new EdgeKapaeError("a member's edge takes the member's 64-hex key and the realm it stands in.");
  }
  if (device !== undefined && (!HEX64.test(device) || realm !== undefined || hand !== "holder")) {
    throw new EdgeKapaeError("a device's edge takes the device's 64-hex key and the fleet root's own hand; it rides no realm's board.");
  }
  let edgeId = member !== undefined ? memberEdgeId(realm!, member) : (opts.edgeId ?? "").trim().toLowerCase();
  if (device === undefined && !HEX64.test(edgeId)) throw new EdgeKapaeError("an edge id names the relationship to act on — expected 64 hex.");
  if (hand === "quorum" && realm === undefined) {
    throw new EdgeKapaeError("the quorum hand acts on a realm's edge board — name the realm. A fleet's edge answers to its root alone.");
  }

  const faceIndex = realm !== undefined ? await resolveFace(opts.face) : await resolveFace(opts.handleIndex);
  const anchors = faceIndex === undefined ? null : await loadIdentityAnchors(faceIndex);
  const atomSeed = anchors ? await loadFaceAtomOfGroup(anchors.personaGroupId) : null;
  if (!anchors || !atomSeed) throw new EdgeKapaeError("this face holds no atom; re-found or re-admit it");
  const vesselKey = faceAtomKeyFromSeed(atomSeed!, anchors!.personaGroupId).key;
  if (realm !== undefined && opts.handleIndex !== undefined) {
    throw new EdgeKapaeError("a realm's holder hand signs with the key the acting face presents at the realm's Nexus (face=N) — `as=` names a fleet root, on a fleet's board alone.");
  }
  if (realm === undefined && opts.nexusAid !== undefined) throw new EdgeKapaeError("a fleet's board stands under no Nexus — `nexus=` names a realm's.");
  const realmNexus = realm !== undefined
    ? await actingRealmNexus({ repo: opts.repo, vesselKey, realm, sealHome: opts.sealHome, ...(opts.nexusAid !== undefined ? { named: opts.nexusAid } : {}), refuse: (m) => new EdgeKapaeError(m) })
    : null;
  const charter = realm !== undefined ? vesselEdgeCharter(realm, opts.sealHome, realmNexus) : null;

  let signers: EdgeSigner[];
  let authority: EdgeAuthority;
  let scope: string;
  let boardUrl: ReturnType<typeof realmEdgeBoardDocUrl>;
  let epochCid: string | undefined;

  const leaseCharter = realm !== undefined && hand === "quorum"
    ? await leaseCharterOf({ repo: opts.repo, vesselKey, sealHome: opts.sealHome, resource: realm, named: realmNexus! })
    : null;
  if (hand === "quorum") {
    if (!charter) throw new EdgeKapaeError("no seated charter of the Nexus this realm stands under stands on this vessel — the quorum hand has no seats to sign with.");
    const selected = await selectHeldQuorumSigners(charter.head, (held, k) => new EdgeKapaeError(
      `REFUSED (fail-closed): this vessel holds ${held} seat(s) of the charter's quorum and the act takes ${k}. ` +
      "A quorum act never lands short of its threshold.",
    ));
    signers = selected.map((s) => ({ signer: s.verifyingKey, sign: s.sign }));
    authority = { quorum: true };
    scope = realm!;
    boardUrl = realmEdgeBoardDocUrl(realm!);
    epochCid = charter.head.sealEpochCid;
  } else if (realm !== undefined) {
    // THE ACTING FACE'S HAND. The key that made a vouch withdraws it: the acting face's key at the realm's Nexus.
    // A read never mints, so a face that holds no key there holds no vouch there either. A member's edge answers
    // to the seat quorum alone, whatever face acts.
    if (member !== undefined) {
      throw new EdgeKapaeError("REFUSED: no single key holds a member's edge on this realm's board — it answers to the seat quorum (quorum=true).");
    }
    const leaf = await faceNexusLeaf(realmNexus!, faceIndex);
    if (!leaf) {
      throw new EdgeKapaeError("the acting face holds no key at the Nexus this realm stands under, so it holds no vouch here — name the face that vouched (face=N).");
    }
    const signerDid = leaf.verifyingKey.toLowerCase();
    signers = [{ signer: signerDid, sign: ed25519SignerFromSeed(leaf.seed) }];
    authority = { holder: signerDid };
    scope = realm;
    boardUrl = realmEdgeBoardDocUrl(realm);
    // A holder act names no epoch: its hand holds no roster (kapae#/rolls).
    epochCid = undefined;
  } else {
    const byCard = wardCardOf(opts.ward) !== null, held = byCard ? [faceIndex] : await listPersonaRoots();
    if (held.length === 0) {
      throw new EdgeKapaeError("no persona root held on this vessel — an act carries a signature, and this vessel signs with none.");
    }
    const handleIndex = faceIndex;   // the face the command resolved above (named, or the one standing open); never the first root held
    if (!held.includes(handleIndex)) {
      throw new EdgeKapaeError(`persona root ${handleIndex} is not held here (held: ${held.join(", ")}).`);
    }
    // The card grows the root on a device that keeps none; the face's own anchors name the key it must derive.
    const signerDid = (byCard ? anchors.signerDid : await loadPersonaGroupRootVerifyingKey(handleIndex))?.toLowerCase();
    if (!signerDid) {
      throw new EdgeKapaeError(`persona root ${handleIndex} surfaces no usable verifying key — nothing to sign with.`);
    }
    // The holder's root signs this one act under the ward, its seed opened fresh for the signature and zeroed after it.
    const root = await wardRootSession(handleIndex, opts.ward, "a holder's edge kāpae");
    closeRoot = () => root.close();
    if (byCard && bareKey(root.key) !== bareKey(signerDid)) throw new EdgeKapaeError("REFUSED: this card grows another root than the one this face signs by; nothing was written.");
    signers = [{ signer: signerDid, sign: (bytes: Uint8Array) => root.sign(bytes) }];
    authority = { holder: signerDid };
    if (device !== undefined) edgeId = deviceEdgeId(signerDid, device);   // the fleet root and the device key name it
    scope = signerDid;
    boardUrl = fleetEdgeBoardDocUrl(signerDid);
    // A holder act names no epoch: its hand holds no roster (kapae#/rolls).
    epochCid = undefined;
  }

  const repo = opts.repo;
  const acted = edgeId;
  // WHO HOLDS THE EDGE, as any reader would find it. A realm's board: the verified vouches name each vouch
  // edge's voucher, and the seat quorum holds every edge. A fleet's board: the signing root holds every edge.
  let authorityFor: (id: string) => EdgeAuthority | undefined;
  let voucherEdges = new Set<string>();
  if (realm !== undefined) {
    const vouches = await readLedgeredVouches({ repo, realm, vesselKey });
    authorityFor = realmEdgeAuthority(vouches.invites);
    if (hand === "holder") voucherEdges = new Set(vouches.invites.filter((i) => i.voucherDid === signers[0]!.signer).map(vouchEdgeId));
    if (hand === "holder") {
      const holder = authorityFor(acted)?.holder?.toLowerCase().replace(/^0x/, "");
      if (holder !== authority.holder) {
        throw new EdgeKapaeError(
          holder === undefined
            ? "REFUSED: no single key holds that edge on this realm's board. A voucher holds their own vouch " +
              "(name its edge id, as `lares cabal vouch` printed it); a member's edge answers to the seat quorum (quorum=true)."
            : "REFUSED: that vouch belongs to another voucher. Only the face key that made a vouch withdraws it; the seat quorum may strike it (quorum=true).",
        );
      }
    }
  } else {
    authorityFor = () => authority;
  }
  try {
    const kind = realm !== undefined ? "realm" as const : "fleet" as const;
    const before = await readVesselEdgeBoard({
      repo, scope, kind, boardUrl, label: "board:edge-kapae", vesselKey, authorityFor, charter,
    });
    const heads = edgeLineHeads(before.counted.acts, edgeId, hand);
    const parents = [...(opts.parents ?? heads)].sort();
    if (opts.parents && opts.parents.some((p) => !heads.includes(p))) {
      throw new EdgeKapaeError("refusing raw or non-frontier parent: parents name heads of this edge's own line, as this vessel counts them.");
    }

    const act = await signEdgeKapae({ edgeId, raised: opts.raised, hand, parents, ...(epochCid === undefined ? {} : { epochCid }) }, signers);
    // A FLEET RAISE REGISTERS INTO THE ROOT'S NEXT FRONTIER (K17). The root signs the successor of its verified head
    // counting every raise it issued, this one included, and the act and the frontier land together. A fleet whose board
    // carries no signed genesis was never founded: the raise refuses before any byte lands.
    let registered: Awaited<ReturnType<typeof nextFleetFrontier>> = null;
    if (realm === undefined && hand === "holder" && opts.raised) {
      const lineage = await fleetLineageForVessel(repo, scope);
      if (!lineage) throw new EdgeKapaeError("this vessel reads no verified persona-KEL lineage for that fleet root — a raise registers into the root's signed frontier, and none can sign without it.");
      registered = await nextFleetFrontier({ fleetRoot: scope, board: before.handle.doc(), lineage,
        counted: [...fleetRaiseCids(before.counted.acts), act.actCid], signer: { key: scope, sign: signers[0]!.sign } });
      if (!registered) throw new EdgeKapaeError("this fleet's board carries no verified signed frontier to extend — found the face first; nothing was written.");
    }
    // The charter quorum commits its act and the realm head in one board change. A holder vouch hand
    // owes its own frontier; it registers no quorum head here.
    const realmHead = realm !== undefined && hand === "quorum" && leaseCharter
      ? await prepareRealmFrontier({ realm, board: before.handle.doc(), lineage: leaseCharter.lineage,
        counted: [...realmRaiseCids(before.counted.acts), ...(opts.raised ? [act.actCid] : [])],
        signers: signers.map((s) => ({ key: s.signer, sign: s.sign })) }) : null;
    const holderHead = realm !== undefined && hand === "holder"
      ? await prepareHolderFrontier({ realm, board: before.handle.doc(), voucher: signers[0]!.signer,
        counted: [...holderRaiseCids(before.counted.acts, voucherEdges), ...(opts.raised ? [act.actCid] : [])],
        signer: { key: signers[0]!.signer, sign: signers[0]!.sign } }) : null;
    await landEdgeKapae(before.handle, [act], (d) => {
      if (registered) landFleetFrontier(d, registered);
      if (realmHead) registerRealmFrontierInto(d, realmHead);
      if (holderHead) registerHandFrontierInto(d, holderHead);
    });
    // AN ACT STANDS THE REALM UNDER ITS NEXUS, once it landed: the ledger keeps the first act's word
    // (kapae#/edge-hands), and an act refused before its write pins nothing.
    if (realm !== undefined) await noteVesselRealm(repo, vesselKey, realm, realmNexus!);
    await repo.flush();

    // Read the act BACK through the counting fold. A caller learns whether the shadow now STANDS rather than
    // merely whether a tiddler landed, and the read keeps the act in this vessel's own ledger.
    const after = await readVesselEdgeBoard({
      repo, scope, kind, boardUrl, label: "board:edge-kapae", vesselKey, authorityFor, charter,
    });
    await repo.flush();
    const reading = after.readings.get(edgeId);
    // THE SECOND ACT (kapae#/reach). A dyad marker closes nothing at a Nexus gate, so a device raise signs one
    // certificate withdrawal for each face key the device holds a certificate under, or reports by name each
    // one it could not sign. The marker stands either way: a withdrawal this vessel cannot sign never holds
    // the fleet's own removal back.
    let withdrawals: DeviceWithdrawals | undefined;
    if (device !== undefined && opts.raised) {
      if (!opts.faceCertificates) {
        withdrawals = { signed: 0, standing: 0, unsigned: [], events: [], unread: "this vessel reads no record of that device's face certificates, so it signed no withdrawal: a gate that holds no denial still accepts a certificate the device holds" };
      } else {
        // The marker already landed. Nothing below may lose it or hide what got signed: a read that fails and a
        // save that fails each land in the report by name, and every signed event rides out for a retry.
        let held: readonly DeviceCertificateHeld[] | null = null, unread: string | undefined;
        try { held = await opts.faceCertificates.held(scope, device); }
        catch (err) { unread = `this vessel could not read that device's face certificates (${err instanceof Error ? err.message : String(err)}), so it signed no withdrawal`; }
        if (held === null) withdrawals = { signed: 0, standing: 0, unsigned: [], events: [], unread: unread! };
        else {
          const report = await withdrawForRemoval(held);
          const unsigned = report.unsigned.map((u) => ({ faceKey: u.scope.faceKey, nexus: u.scope.nexus, why: u.why }));
          for (const s of report.signed) {
            try { await opts.faceCertificates.keep(s); }
            catch (err) { unsigned.push({ faceKey: s.scope.faceKey, nexus: s.scope.nexus, why: `signed-and-not-kept: ${err instanceof Error ? err.message : String(err)}` }); }
          }
          withdrawals = { signed: report.signed.length, standing: report.standing.length, unsigned, events: report.signed.map((s) => s.event) };
        }
      }
    }
    return {
      ...(withdrawals ? { withdrawals } : {}),
      edgeId, raised: opts.raised, hand, actCid: act.actCid, parents, ...(epochCid === undefined ? {} : { epochCid }),
      signers: signers.map((s) => s.signer), board: realm !== undefined ? "realm" : "fleet", boardUrl,
      shadowStands: reading?.stands ?? false, ...(reading !== undefined ? { verdict: reading.verdict } : {}),
    };
  } finally {
    await repo.flush().catch(() => { /* best-effort final flush */ });
  }
  } finally { closeRoot?.(); }
}

