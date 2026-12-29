/**
 * admit-bundle — the CARRIED admit: a joinee's quorum-signed admit, delivered by hand, kept per face at each Nexus, and
 * presented at the hearth that issued it.
 *
 * ── WHY IT TRAVELS BY HAND ────────────────────────────────────────────────────────────────────────
 * A dialer presents an admit it can read. Under a PRIVATE Nexus no board crosses to a stranger, so a joinee
 * whose admit was just written cannot read it off her own replica. The admit instead travels as the charter
 * and the contract token travel: out of band, as a file. `runNexusContract` emits the BUNDLE, and the joinee's
 * `lares nexus admit-take <file>` verifies and keeps it.
 *
 * ── WHAT A BUNDLE HOLDS — public bytes only ───────────────────────────────────────────────────────
 *   · `admit`      — the quorum-signed admit entry (the board's admit head for the nym, just written);
 *   · `lineage`    — its closed, tight causal lineage (`presentationFromBoardDoc`), with the roll anchors
 *                    that carry it to the head when its epoch has rolled;
 *   · `aid`        — the Nexus the admit belongs to (the charter's genesis epoch);
 *   · `gatePubKey` — the gate key of the hearth that wrote it: the key the joinee's dial commits its proof to.
 *                    It must equal the gate pin the bundle's `opening` carries;
 *   · `opening`    — the carriage (that gate pin and the canon documents the hearth names) under the salt whose
 *                    commitment the quorum SIGNED inside the admit. The board carries the commitment alone; the
 *                    opening rides to the subject's hands here, and the take hands out neither value any other
 *                    way (`verifySignedAdmitBundle`, face-proof#/the-gate-exchange step 5).
 * Every byte already stands on the Nexus's board or on the wire at that hearth's challenge. No key travels.
 *
 * ── THE TAKE ──────────────────────────────────────────────────────────────────────────────────────
 * `takeAdmitBundle` refuses, writing nothing, unless all of these hold:
 *   · the bundle parses whole (`isPresentedAdmit` over admit + lineage, a path-safe AID, a 64-hex gate key);
 *   · this vessel holds a charter for the AID, and `verifySignedAdmitBundle` reads the admit HELD against that
 *     charter's head roster and epoch lineage with an EMPTY deny board and antigen — the admit counts, its
 *     lineage chains, and it roots on the head epoch or on an ancestor its roll anchors carry to the head
 *     (offline: it consults no board) — its opening hashes to the commitment the quorum signed, and the
 *     bundle's gate key equals the opened pin;
 *   · the admit's nym is one of this vessel's OWN leaves for that AID.
 * It then writes the bundle atomically at `<sealHome>/nexus/carriage-admit/<aid>.<nym>.json`, beside the kept
 * consent. Each face keeps its own there, so one face's landing leaves another's admit whole. The write touches no sealed carrier.
 *
 * ── THE DIALED NEXUS (F2) ─────────────────────────────────────────────────────────────────────────
 * A dial presents an admit only for the Nexus POSITIVELY tied to the gate key it dials (`dialedNexusAid`).
 * Two records tie a gate key to an AID, and both are the operator's own out-of-band act:
 *   · a KEPT BUNDLE whose opening names the dialed gate key as its pin, opens its admit's signed commitment,
 *     and names it as `gatePubKey`;
 *   · the HEARTH PIN, when it names the dialed gate key and a `charter` island whose scope is the AID.
 * The AID must name a charter this vessel holds. No tie, or ties naming two Nexuses → no Nexus, and the dial
 * presents no admit. The primary charter is never assumed: a vessel whose primary is P that dials Q's hearth
 * presents P's leaf to nobody.
 *
 * Nothing here grants capability. The take reads this vessel's own charters and leaves, and the gate that
 * receives a presentation judges it against its own deny board.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/two-maps
 */

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { admitCarriageCommit, carriageEntryActCid } from "@lararium/mesh/carriage-registry";
import { admittedKeyOf } from "@lararium/mesh/nexus-key-line";
import { AdmitBundleError, judgeAdmitBundle, namesANexus, readAdmitBundleText, type AdmitBundle } from "@lararium/keyhive/nexus-papers";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { readNexusDoc } from "./nexus-doc.js";
import { charterHomeFor, readKeyLine } from "./carried-set.js";
import { heldNexusLeaves, type NexusLeaf } from "./nexus-leaf.js";
import { readHearthDialPin } from "./hearth-dial-pin.js";
import { larBootstrapPath } from "./vessel-paths.js";

const KEY_RE = /^[0-9a-f]{64}$/;
const keptIn = (sealHome: string): string => join(sealHome, "nexus", "carriage-admit");

/** Where one face's bundle at one Nexus is kept: `<sealHome>/nexus/carriage-admit/<aid>.<nym>.json`, beside the consent. */
export function admitBundlePathFor(sealHome: string, aid: string, nym: string): string {
  if (!namesANexus(aid)) {
    throw new AdmitBundleError(`"${aid}" cannot name a Nexus here — an AID is a single path-safe token.`);
  }
  if (!KEY_RE.test(nym)) throw new AdmitBundleError("the admit names no face key, so no file keeps it.");
  return join(keptIn(sealHome), `${aid}.${nym}.json`);
}

const admitKey = (b: AdmitBundle): string => `${b.aid}.${b.admit.nym.toLowerCase()}`;

/**
 * Every kept bundle that reads whole, one for each face at each Nexus. The bytes name the face, so a file kept under its Nexus alone
 * answers for the face it names until that face's next take writes its own. Shape only — `admitBundleHolds` judges it.
 */
export function readKeptAdmitBundles(sealHome: string): readonly AdmitBundle[] {
  let names: string[];
  try { names = readdirSync(keptIn(sealHome)); } catch { return []; }
  const out = new Map<string, AdmitBundle>();
  for (const name of names.sort()) {
    let kept: AdmitBundle | null = null;
    try { kept = readAdmitBundleText(readFileSync(join(keptIn(sealHome), name), "utf8")); } catch { continue; }
    if (kept === null) continue;
    const key = admitKey(kept);
    if (name === `${key}.json` || (name === `${kept.aid}.json` && !out.has(key))) out.set(key, kept);
  }
  return [...out.values()];
}

/** The bundles this vessel's faces keep at one Nexus. */
export function readKeptAdmitsAt(sealHome: string, aid: string): readonly AdmitBundle[] {
  return readKeptAdmitBundles(sealHome).filter((kept) => kept.aid === aid);
}

/** The bundle the face `nym` keeps at one Nexus, or null when none reads whole. */
export function readKeptAdmitBundle(sealHome: string, aid: string, nym: string): AdmitBundle | null {
  return readKeptAdmitsAt(sealHome, aid).find((kept) => kept.admit.nym.toLowerCase() === nym.toLowerCase()) ?? null;
}

export interface AdmitTakeResult {
  readonly aid:        string;
  readonly nym:        string;
  readonly admitCid:   string;
  readonly gatePubKey: string;
  /** The canon documents the issuing hearth names, as the admit's quorum signed them. */
  readonly canon:      Readonly<Record<string, string>>;
  readonly lineage:    number;
  readonly path:       string;
}

/**
 * Verify a bundle offline and keep it for its face at its Nexus, replacing the one that face kept there. REFUSES,
 * writing nothing, on a malformed bundle, an AID with no charter held, an admit that does not hold at that
 * charter's head, or a nym that is not one of this vessel's own leaves for the AID.
 */
export async function takeAdmitBundle(opts: {
  readonly sealHome: string;
  readonly raw:      string;
  /** The leaves this vessel's held personas present to a Nexus. Defaults to the persona vault's. */
  readonly leaves?:  (aid: string) => Promise<readonly NexusLeaf[]>;
}): Promise<AdmitTakeResult> {
  const leaves = opts.leaves ?? heldNexusLeaves;
  const { bundle, nym, canon } = await judgeAdmitBundle({
    raw: opts.raw,
    charterOf: (aid) => { const home = charterHomeFor(opts.sealHome, aid); return home ? readNexusDoc(home) : null; },
    // A held key answers for the admit where it IS the admitted nym, or where this vessel's own kept hand-overs lead
    // from that nym to it (a re-issued face takes its old admit).
    answers: async (aid, admitted) => {
      const line = readKeyLine(opts.sealHome, aid);
      return (await leaves(aid)).some((leaf) => admittedKeyOf({ nexus: aid, key: leaf.verifyingKey, carried: line }) === admitted);
    },
  });
  const path = admitBundlePathFor(opts.sealHome, bundle.aid, nym);
  try {
    mkdirSync(dirname(path), { recursive: true });
    atomicWriteFileSync(path, JSON.stringify(bundle, null, 2));
  } catch (err) {
    const why = (err as NodeJS.ErrnoException).code ?? (err instanceof Error ? err.message : String(err));
    throw new AdmitBundleError(`the bundle could not be kept (${why}) — nothing landed, and any kept bundle stands unchanged.`);
  }
  return {
    aid: bundle.aid, nym, admitCid: carriageEntryActCid(bundle.admit), gatePubKey: bundle.gatePubKey,
    canon, lineage: bundle.lineage.length, path,
  };
}

/**
 * The Nexus a dial to `gatePubKey` presents for, or null. A kept bundle naming the gate key, or the hearth pin
 * naming the gate key with a `charter` island, ties the gate to an AID; the AID must name a charter this
 * vessel holds. No tie → null; ties to two different Nexuses → null (fail closed).
 */
export function dialedNexusAid(opts: {
  readonly sealHome:       string;
  readonly gatePubKey:     string | null | undefined;
  readonly bootstrapPath?: string;
}): string | null {
  const gate = (opts.gatePubKey ?? "").trim().toLowerCase();
  if (!KEY_RE.test(gate)) return null;
  const tied = new Set<string>();
  for (const kept of readKeptAdmitBundles(opts.sealHome)) {
    // The tie reads the pin the admit signed; its quorum gets read again where the admit gets presented.
    const opening = kept.opening;
    if (kept.gatePubKey === gate && opening?.carriage.gatePin.signingKey === gate && admitCarriageCommit(opening) === kept.admit.carriageCommit) tied.add(kept.aid);
  }
  const pin = readHearthDialPin(opts.bootstrapPath ?? larBootstrapPath());
  if (pin && pin.gatePubKey === gate && pin.islandKind === "charter" && pin.islandScope) tied.add(pin.islandScope);
  const held = [...tied].filter((aid) => charterHomeFor(opts.sealHome, aid) !== null);
  return held.length === 1 ? held[0]! : null;
}
