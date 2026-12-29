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
import { isPresentedAdmit } from "@lararium/mesh/leaf-presentation";
import { makeMultiSigQuorumVerifier } from "@lararium/mesh/kapae-antigen";
import { NEXUS_AID_PATTERN } from "@lararium/mesh/wax-stamp";
import {
  carriageEntryActCid,
  readAdmitOpening,
  admitCarriageCommit,
  type AdmitOpening,
  type CarriageEntry,
  type PresentedLineageAct,
} from "@lararium/mesh/carriage-registry";
import { heldNexusRoot, readAdmitAtHeldRoot, verifySignedAdmitBundle } from "@lararium/mesh/held-nexus-root";
import { admittedKeyOf } from "@lararium/mesh/nexus-key-line";
import { type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { readNexusAdmission } from "@lararium/keyhive/nexus-home";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { readNexusDoc } from "./nexus-doc.js";
import { charterHomeFor, readKeyLine } from "./carried-set.js";
import { heldNexusLeaves, type NexusLeaf } from "./nexus-leaf.js";
import { readHearthDialPin } from "./hearth-dial-pin.js";
import { larBootstrapPath } from "./vessel-paths.js";

/** A refusal the CLI renders as a clean message. Nothing was written when one is thrown. */
export class AdmitBundleError extends Error {}

/** One Nexus's admit, carried by hand from the hearth that wrote it. Public bytes only. */
export interface AdmitBundle {
  readonly aid:        string;
  readonly gatePubKey: string;
  readonly admit:      CarriageEntry;
  readonly lineage:    readonly PresentedLineageAct[];
  /** The opening of the admit's carriage commitment; a bundle without one takes nowhere. */
  readonly opening?:   AdmitOpening;
  /**
   * Where the issuing hearth LISTENS (`ws://` or `wss://`): the address the taker dials. It rides beside the admit and
   * is signed by nothing, and it needs no signature: the dial pins the hearth's keys (the pin the opening carries), so a
   * wrong address reaches a gate that cannot answer, never a gate that passes for the hearth.
   */
  readonly syncUrl?:   string;
  /**
   * The keeper's answer to the joiner's card (`nexus-seats`): whose circle keeps the register, its locks, and the records that open
   * it. Unsigned, as the address is: a hive counts the records by their own signatures, and a false lock opens nothing.
   */
  readonly seat?:      string;
}

/** An AID addresses a file, so only a Nexus AID passes (`NEXUS_AID_PATTERN`): no separator, no dot-segment, no other name. */
const AID_RE = NEXUS_AID_PATTERN;
const KEY_RE = /^[0-9a-f]{64}$/;

/** Shape only: a path-safe AID, a 64-hex gate key, and an admit with a lineage `isPresentedAdmit` accepts. */
export function isAdmitBundle(v: unknown): v is AdmitBundle {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const x = v as Record<string, unknown>;
  return typeof x["aid"] === "string" && AID_RE.test(x["aid"]) && !x["aid"].includes("..") &&
    typeof x["gatePubKey"] === "string" && KEY_RE.test(x["gatePubKey"].toLowerCase()) &&
    isPresentedAdmit({ admit: x["admit"], lineage: x["lineage"] }) &&
    (x["opening"] === undefined || readAdmitOpening(x["opening"]) !== null) &&
    (x["syncUrl"] === undefined || (typeof x["syncUrl"] === "string" && /^wss?:\/\/[^\s]+$/.test(x["syncUrl"]))) &&
    (x["seat"] === undefined || (typeof x["seat"] === "string" && readNexusAdmission(x["seat"]) !== null));
}

const keptIn = (sealHome: string): string => join(sealHome, "nexus", "carriage-admit");

/** Where one face's bundle at one Nexus is kept: `<sealHome>/nexus/carriage-admit/<aid>.<nym>.json`, beside the consent. */
export function admitBundlePathFor(sealHome: string, aid: string, nym: string): string {
  if (!AID_RE.test(aid) || aid.includes("..")) {
    throw new AdmitBundleError(`"${aid}" cannot name a Nexus here — an AID is a single path-safe token.`);
  }
  if (!KEY_RE.test(nym)) throw new AdmitBundleError("the admit names no face key, so no file keeps it.");
  return join(keptIn(sealHome), `${aid}.${nym}.json`);
}

/** A bundle off its text, or null where it reads torn. Shape only. */
export function readAdmitBundleText(text: string): AdmitBundle | null {
  try { const raw = JSON.parse(text) as unknown; return isAdmitBundle(raw) ? normalized(raw) : null; } catch { return null; }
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

function normalized(b: AdmitBundle): AdmitBundle {
  return { aid: b.aid, gatePubKey: b.gatePubKey.toLowerCase(), admit: b.admit, lineage: b.lineage, ...(b.opening ? { opening: b.opening } : {}), ...(b.syncUrl ? { syncUrl: b.syncUrl } : {}), ...(b.seat ? { seat: b.seat } : {}) };
}

/**
 * Does the bundle's admit hold under an offline root built from `charter` alone? The charter must name the
 * bundle's own Nexus. This checks the act itself, never any standing. Never throws.
 */
export async function admitBundleHolds(
  bundle: AdmitBundle, charter: NexusDoc | null | undefined,
): Promise<boolean> {
  try {
    const root = heldNexusRoot({ nexus: bundle.aid, charter, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
    if ("absent" in root) return false;
    const read = await readAdmitAtHeldRoot({ admit: bundle.admit, lineage: bundle.lineage }, root);
    return "verdict" in read && read.verdict.state === "held";
  } catch { return false; }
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
  let parsed: unknown;
  try { parsed = JSON.parse(opts.raw); } catch {
    throw new AdmitBundleError("the bundle does not parse as JSON — take the file `lares nexus contract json=true` wrote, whole.");
  }
  if (!isAdmitBundle(parsed)) {
    throw new AdmitBundleError("the bundle is malformed — it needs an `aid`, the issuing hearth's 64-hex `gatePubKey`, an admit entry and its lineage.");
  }
  const bundle = normalized(parsed);
  const home = charterHomeFor(opts.sealHome, bundle.aid);
  const doc = home ? readNexusDoc(home) : null;
  const root = heldNexusRoot({ nexus: bundle.aid, charter: doc, denyBoard: [], antigen: [], antigenVerifier: makeMultiSigQuorumVerifier() });
  if ("absent" in root) {
    throw new AdmitBundleError(`no-held-root (${root.absent}): this vessel holds no charter for ${bundle.aid.slice(0, 18)}… — import it (\`lares nexus seal import\`) before taking its admit.`);
  }
  const signed = await verifySignedAdmitBundle(bundle, root);
  if ("refusal" in signed) {
    if (signed.refusal === "admit-carries-no-pin") {
      throw new AdmitBundleError("the admit's quorum signed no gate pin and no canon list, or the bundle opens none — a bundle carries only an admit that names its hearth. This vessel kept nothing.");
    }
    if (signed.refusal === "pin-other-nexus") {
      throw new AdmitBundleError("the admit's gate pin stands at another Nexus than the bundle names — a pin is the hearth's key for one Nexus. This vessel kept nothing.");
    }
    if (signed.refusal === "pin-differs") {
      throw new AdmitBundleError("the bundle's gate key differs from the pin its opening carries — the file names another hearth than its admit. This vessel kept nothing.");
    }
    if (signed.refusal === "opening-differs") {
      throw new AdmitBundleError("the bundle's opening does not answer the commitment the admit's quorum signed — its pin, canon list or salt moved. This vessel kept nothing.");
    }
    throw new AdmitBundleError(
      `the admit does not hold at the charter this vessel holds (${signed.refusal}${signed.state ? `: ${signed.state}` : ""}) — it does not count ` +
      "under the seated quorum, its carriage commitment moved, its lineage does not chain, or it roots on an epoch no roll anchor it carries " +
      "reaches the head from. This vessel kept nothing.",
    );
  }
  const nym = bundle.admit.nym.toLowerCase();
  const leaves = await (opts.leaves ?? heldNexusLeaves)(bundle.aid);
  // A held key answers for the admit where it IS the admitted nym, or where this vessel's own kept hand-overs lead
  // from that nym to it (a re-issued face takes its old admit).
  const line = readKeyLine(opts.sealHome, bundle.aid);
  if (!leaves.some((leaf) => admittedKeyOf({ nexus: bundle.aid, key: leaf.verifyingKey, carried: line }) === nym)) {
    throw new AdmitBundleError(
      `the admit names ${nym.slice(0, 16)}…, which is not a leaf any persona this vessel holds presents to ${bundle.aid.slice(0, 18)}… — ` +
      "another vessel's admit grants this one nothing. Nothing was kept.",
    );
  }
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
    canon: signed.carriage.canon, lineage: bundle.lineage.length, path,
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
