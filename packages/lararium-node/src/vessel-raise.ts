/**
 * vessel-raise — the live door: what a vessel currently STANDS as, and how a recogniser moves it.
 *
 * ── WHY THIS HOLDS NOTHING ON DISK ──────────────────────────────────────────────────────────────
 * A raise is PRESENCE. It lives exactly as long as the process holding it, and a reboot drops the vessel
 * back to its floor with nothing to resume. That is what keeps `SEATED ⊥ RAISED` true at rest: the
 * vessel's at-rest state never changes, so a stolen disk yields nothing of anybody's person. Writing a
 * standing raise anywhere would re-open the bearer-credential hole the challenge nonce exists to close.
 *
 * So this module holds two things in memory and offers no persistence shore at all — not as an omission,
 * as the ruling.
 *
 * ── THE LIVE CHALLENGE DROPS AFTER ONE ANSWER, WHICHEVER WAY IT WENT ────────────────────────────
 * A challenge that survived a refusal would let an attacker grind against one nonce. A challenge that
 * survived a SUCCESS would let the same grant raise the vessel twice. Both readings end at the same rule:
 * one challenge, one answer, then gone — and asking again mints a fresh nonce.
 *
 * ── AND THE FENCE STAYS READ LIVE, NEVER CACHED ─────────────────────────────────────────────────
 * `standing()` re-reads the lease epoch every time rather than remembering what it read. A raise ends by
 * NON-RENEWAL, so a cached epoch would keep a vessel raised past the roll that should have dropped it —
 * the one failure mode this fence exists to prevent. Nobody performs a lowering act here; the reading
 * simply stops coming back raised.
 *
 * ── ONE CHALLENGE PER BOOT, UNTIL THE ASK VERB STANDS ──────────────────────────────────────────
 * The Herm emits a challenge in its boot output, which is the whole of the vessel's half today. So a
 * refused answer burns the only challenge that boot carried, and a second attempt waits for a restart.
 * That reads as INCONVENIENT rather than unsafe — the burn is the property, not the cost — and it lifts
 * the moment `raise ask` stands as a daemon verb and a recogniser can provoke a fresh nonce on demand.
 *
 * ── AND IT STANDS ON THE HERM BRANCH ALONE, WHICH IS A RULING ──────────────────────────────────
 * A hearth already carries its caps: its operator opened its archive, which is the ① act itself. A raise
 * adds nothing there — `standingClass` on a `hearth` floor answers `hearth` either way. The door belongs
 * where a vessel stands at the floor and someone else arrives: the crossroads.
 *
 * ── RECOGNITION IS THE VERIFIER'S, READ FRESH ON EVERY ANSWER ─────────────────────────────────
 * The door holds no roster. A grant carries its recogniser's presented admit and is signed by that admit's
 * LEAF; `answer` re-reads the Nexuses this vessel carries (`readings`) and hands them to `verifyRaiseGrant`,
 * which raises only on a `held` admit for the Nexus the challenge names. A revoke reaching this replica by
 * sync closes the next answer, because nothing here remembers a reading.
 *
 * WHICH NEXUS A HERM CARRIES. A herm holds no persona, so the persona-gated carried set
 * (`readCarriedNexuses`: a kept consent or a seated chair) reads empty on it by class. A PLACE carries for a
 * Nexus by its own carrier seal: `placeCarriedNexuses` reads every charter this vessel holds whose carriage
 * board counts a `carry` for this vessel's own key. The carrier fold answers WHICH Nexus's board the door
 * reads and nothing else — no member is seated from it, and the admit is still judged by the verifier.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/waking-floor · lar:///ha.ka.ba/lararium/mesh/epoch-binding-surfaces
 */


import {
  mintRaiseChallenge,
  verifyRaiseGrant,
  type RaiseChallenge,
  type RaiseGrant,
  type RaiseRefused,
  type RaiseNexusReading,
} from "@lararium/mesh/raise-challenge";
import { raiseStands, standingClass, type RaisedCaps, type VesselClass } from "@lararium/mesh/vessel-standing";
import { quorumLeaseEpochOnBoard } from "@lararium/mesh/quorum-lease";
import { type HandLineage } from "@lararium/mesh/hand-lineage";
import { foundingRoster, federationPostureFromDoc } from "@lararium/mesh/nexus-seal-seed";
import { foldCarrierSet } from "@lararium/mesh/carriage-registry";
import { carriageAncestryFromBoard, carriageEntriesFromBoard } from "@lararium/mesh/carriage-board";
import { antigenEntriesFromBoard } from "@lararium/mesh/antigen-board";
import { heldNexusRoot } from "@lararium/mesh/held-nexus-root";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { carriageDocUrl, kapaeAntigenDocUrl } from "@lararium/mesh/deterministic-doc";
import { type LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@automerge/automerge-repo";
import { keyLineAt, type BoardOpener, type CarriedNexusReading } from "./nexus-carriage.js";
import { charterHomeFor, primaryNexusAid, readCarriedCharters } from "./carried-set.js";
import { readNexusDoc } from "./nexus-doc.js";
import { nodeNexusIsland } from "./nexus-standing.js";
import { verifyEd25519 } from "@lararium/mesh/ed25519-door";

export interface RaiseDoorOptions {
  /** This vessel's own verifying key — a grant for any other vessel answers nothing here. */
  readonly vesselId:   string;
  /** The AID of the Nexus whose admit counts — what every challenge names. A raise crosses no Nexus boundary. */
  readonly nexus:      string;
  /** What this vessel stands as with no raise — from `standAs`, never guessed here. */
  readonly floor:      VesselClass;
  /** The Nexus's effective lease epoch, read FRESH on every call. The fence, live. */
  readonly leaseEpoch: () => number | null | Promise<number | null>;
  /** The Nexuses this vessel carries for, read off its own replica — re-read on EVERY answer, so a revoke
   *  that reached this replica closes the next one. A grant's presented admit is judged against these. */
  readonly readings:   () => readonly RaiseNexusReading[] | Promise<readonly RaiseNexusReading[]>;
  /** Verify a signature by a nym over bytes. Supplied so this module binds to no one crypto surface. */
  readonly verify:     (nym: string, bytes: Uint8Array, sig: string) => boolean | Promise<boolean>;
  /** Fresh random hex. MUST be cryptographically random — the nonce IS the freshness. */
  readonly nonce:      () => string;
}

export interface RaiseDoor {
  /** Mint and hold a fresh challenge, replacing any outstanding one. What the vessel emits. */
  ask(): Promise<RaiseChallenge>;
  /** Read a grant against the live challenge. Drops that challenge either way. */
  answer(grant: RaiseGrant): Promise<{ ok: true; caps: RaisedCaps } | RaiseRefused>;
  /** What this vessel stands as RIGHT NOW — floor, plus any raise the fence still carries. */
  standing(): Promise<VesselClass>;
  /** The raise currently standing, or null. Read-only; nothing here lowers it. */
  raised(): Promise<RaisedCaps | null>;
}

/**
 * Stand the door. Holds one live challenge and at most one standing raise, both in memory only.
 */
export function standRaiseDoor(opts: RaiseDoorOptions): RaiseDoor {
  let live:  RaiseChallenge | null = null;
  let raise: RaisedCaps | null     = null;

  /** The raise the fence still carries — re-read live, so a rolled epoch simply stops answering raised. */
  async function current(): Promise<RaisedCaps | null> {
    if (!raise) return null;
    const effective = await opts.leaseEpoch();
    if (effective === null) return null;
    return raiseStands(raise, { nexus: opts.nexus, effective }) ? raise : null;
  }

  return {
    async ask(): Promise<RaiseChallenge> {
      live = mintRaiseChallenge({
        vesselId: opts.vesselId, nexus: opts.nexus, epoch: (await opts.leaseEpoch()) ?? 0, nonce: opts.nonce(),
      });
      return live;
    },

    async answer(grant) {
      const asked = live;
      live = null;                    // one challenge, one answer — before the verdict, so no path keeps it
      const r = await verifyRaiseGrant({
        grant, live: asked, readings: asked ? await opts.readings() : [], verify: opts.verify,
      });
      if (!r.ok) return r;

      // THE CONSENT VERIFIED — NOW ASK WHETHER IT STILL BUYS ANYTHING. `verifyRaiseGrant` answers one
      // question honestly: did this recogniser consent to this exact challenge. The fence is a SECOND
      // question, and the epoch may have rolled between the ask and the answer. Reporting `ok` for caps
      // that do not stand would hand the caller a verdict the system does not honour — the vessel would
      // read floor while its operator believed it raised, which is worse than a refusal because nothing
      // surfaces. So the door refuses, and the recogniser asks again under the fence that now stands.
      const effective = await opts.leaseEpoch();
      if (effective === null) return { ok: false, why: "stale-challenge", detail: "lease-fence-unreadable" };
      if (!raiseStands(r.caps, { nexus: opts.nexus, effective })) {
        return { ok: false, why: "stale-challenge", detail: "lease-epoch-rolled-before-the-answer" };
      }
      raise = r.caps;
      return r;
    },

    async standing(): Promise<VesselClass> {
      const effective = await opts.leaseEpoch();
      if (effective === null) return opts.floor;
      return standingClass(opts.floor, raise, { nexus: opts.nexus, effective });
    },

    async raised(): Promise<RaisedCaps | null> {
      return current();
    },
  };
}

// ── THE THREE READINGS THE DOOR NEEDS, each borrowed rather than invented ────────────────────────────

/**
 * Read only signed quorum advances under the charter lineage this vessel verified.
 */
export function leaseEpochOnBoard(handle: DocHandle<LarDoc> | null, resource: string, lineage: HandLineage | null): number | null {
  // The lease slots rest in the vessel's fixed-title state (its secret home): a vessel whose state did not open (the key
  // shut, or no face) holds no epoch, so the fence reads unread, never genesis 0.
  return lineage === null || handle === null ? null : quorumLeaseEpochOnBoard(handle.doc(), resource, lineage);
}

/**
 * The Nexuses this vessel carries for AS A PLACE: every charter it holds (primary first, then carried
 * charters in AID order) whose carriage board, read through `open`, counts a `carry` for `ownVesselKey`
 * at that charter's head. Each is read exactly as `readCarriedNexuses` reads a carried Nexus — the island
 * through `nodeNexusIsland` over the charter's home, the carriage board as a deny board, the antigen with
 * the charter roster as its quorum roster, the charter's epoch lineage beside it. Each reading names `via`
 * `carrier-seal`. A charter that reads unseated, or whose island will not resolve, is left out. Never throws;
 * an unreadable charter set reads empty.
 */
export async function placeCarriedNexuses(opts: {
  readonly sealHome:     string;
  readonly ownVesselKey: string;
  readonly open:         BoardOpener;
}): Promise<readonly CarriedNexusReading[]> {
  const aids: string[] = [];
  try {
    const primary = primaryNexusAid(opts.sealHome);
    if (primary) aids.push(primary);
    for (const aid of [...readCarriedCharters(opts.sealHome).keys()].sort()) if (aid !== primary) aids.push(aid);
  } catch { return []; }
  const self = opts.ownVesselKey.toLowerCase();
  const out: CarriedNexusReading[] = [];
  for (const aid of aids) {
    try {
      const home = charterHomeFor(opts.sealHome, aid);
      if (!home) continue;
      const doc = readNexusDoc(home);
      const roster = foundingRoster(doc);
      if (roster.sealEpochCid.length === 0) continue;
      const island    = nodeNexusIsland({ ownVesselKey: opts.ownVesselKey, sealHome: home });
      const carriage  = await opts.open(carriageDocUrl(island), "board:carriage-contracts");
      const denyBoard = carriageEntriesFromBoard(carriage);
      const antigen = antigenEntriesFromBoard(await opts.open(kapaeAntigenDocUrl(island), "board:kapae-antigen"));
      const root = heldNexusRoot({ nexus: aid, charter: doc, denyBoard, antigen, antigenVerifier: makeMultiSigQuorumVerifier(),
        handOvers: keyLineAt(opts.sealHome, aid, carriage) });
      if ("absent" in root) continue;
      if (!(await foldCarrierSet(root.denyBoard, root.roster, carriageAncestryFromBoard(root.sealLineage, carriage))).has(self)) continue;
      out.push({ ...root, sealLineage: root.sealLineage ?? [], aid, via: "carrier-seal", island, posture: federationPostureFromDoc(doc) });
    } catch { continue; }
  }
  return out;
}

/** Two reading sets as one, first-seen per AID — a Nexus carried both ways reads once, and keeps the `via` of
 *  the set that named it first. */
export function unionReadings(...sets: ReadonlyArray<readonly CarriedNexusReading[]>): readonly CarriedNexusReading[] {
  const seen = new Set<string>();
  const out: CarriedNexusReading[] = [];
  for (const set of sets) for (const r of set) if (!seen.has(r.aid)) { seen.add(r.aid); out.push(r); }
  return out;
}

/** Verify an ed25519 signature by a nym over bytes. Never throws — untrusted input crosses this shore. */
export async function verifyNymSignature(nym: string, bytes: Uint8Array, sig: string): Promise<boolean> {
  try { return verifyEd25519(sig, bytes, nym.replace(/^0x/, "")); }
  catch { return false; }
}
